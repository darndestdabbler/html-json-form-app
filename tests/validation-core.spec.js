// @ts-check
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { test, expect } = require('@playwright/test');

// The validation core is the text between two marker lines of
// renderer/index.html. A server takes it from the file the same way and runs
// it with no browser objects, so these tests run it in a bare vm context.

const RENDERER_PATH = path.join(__dirname, '..', 'renderer', 'index.html');
const SAMPLES_DIR = path.join(__dirname, '..', 'renderer', 'samples');
const SAMPLE_NAMES = fs.readdirSync(SAMPLES_DIR).filter((name) => name.endsWith('.form.json'));
const BEGIN = '// BEGIN validation core';
const END = '// END validation core';

const html = fs.readFileSync(RENDERER_PATH, 'utf8');

function loadCore() {
  const source = html.slice(html.indexOf(BEGIN), html.indexOf(END));
  const context = vm.createContext({});
  // V8 puts these in every context; the core may not use them.
  vm.runInContext('delete globalThis.console; delete globalThis.Intl; delete globalThis.Date;', context);
  vm.runInContext(source, context);
  return context;
}

const context = loadCore();
const core = context.validationCore;

/** validateForm's result as plain values of this realm. */
function validate(formData, ...rest) {
  return JSON.parse(JSON.stringify(core.validateForm(formData, ...rest)));
}

// ---------------------------------------------------------------
// Form builders. `values` maps a field id to its value; `fields` are
// definitions without values.
// ---------------------------------------------------------------

const field = (fieldId, fieldType, value, extra = {}) =>
  ({ fieldId, fieldLabel: fieldId, fieldType, value, ...extra });

const standard = (sectionId, fields) =>
  ({ sectionId, sectionTitle: sectionId, sectionType: 'standard', fields });

const tabbed = (sectionId, tabs) => ({
  sectionId,
  sectionTitle: sectionId,
  sectionType: 'tabbed',
  tabs: Object.entries(tabs).map(([tabId, fields]) => ({ tabId, tabTitle: tabId, fields })),
});

const repeating = (sectionId, fields, rows, extra = {}) =>
  ({ sectionId, sectionTitle: sectionId, sectionType: 'repeating', fields, rows, ...extra });

const form = (...sections) => ({ formTitle: 'Form', formVersion: '1.0', status: 'in-progress', sections });

/** The same fields in each kind of section, with where the core says they are. */
const PLACEMENTS = {
  standard: {
    build: (fields) => form(standard('s', fields)),
    where: { sectionId: 's', tabId: null, rowIndex: null },
  },
  tabbed: {
    build: (fields) => form(tabbed('s', { one: [], two: fields })),
    where: { sectionId: 's', tabId: 'two', rowIndex: null },
  },
  repeating: {
    build: (fields) => form(repeating(
      's',
      fields.map(({ value, ...definition }) => definition),
      [Object.fromEntries(fields.map((item) => [item.fieldId, item.value]))]
    )),
    where: { sectionId: 's', tabId: null, rowIndex: 0 },
  },
};

test.describe('validation core: extraction', () => {
  test('each marker is on a line of its own, exactly once, and bounds a whole script', () => {
    expect(html.split(BEGIN)).toHaveLength(2);
    expect(html.split(END)).toHaveLength(2);
    expect(html).toMatch(/<script>\s*\/\/ BEGIN validation core\r?\n/);
    expect(html).toMatch(/\n\s*\/\/ END validation core\s*<\/script>/);
  });

  test('it runs with no browser objects and defines one global', () => {
    expect(vm.runInContext('typeof window + typeof document + typeof DOMParser + typeof console + typeof Intl + typeof Date', context))
      .toBe('undefined'.repeat(6));
    expect(Object.keys(context)).toEqual(['validationCore']);
  });
});

test.describe('validation core: rules', () => {
  // [rule, fields that pass, fields that fail, the failing field, kind, message]
  const text = (value, validation) => field('f', 'text', value, { validation });
  const REQUIRED = 'This field is required.';
  const CASES = [
    ['required text', [field('f', 'text', 'x', { required: true })], [field('f', 'text', '', { required: true })], 'required', REQUIRED],
    ['required checkbox', [field('f', 'checkbox', true, { required: true })], [field('f', 'checkbox', false, { required: true })], 'required', REQUIRED],
    ['required checkbox-group', [field('f', 'checkbox-group', ['a'], { required: true })], [field('f', 'checkbox-group', [], { required: true })], 'required', REQUIRED],
    ['required number', [field('f', 'number', 0, { required: true })], [field('f', 'number', null, { required: true })], 'required', REQUIRED],
    ['required richtext', [field('f', 'richtext', '<p>x</p>', { required: true })], [field('f', 'richtext', '<p>&nbsp;<br></p>', { required: true })], 'required', REQUIRED],
    ['minLength', [text('abc', { minLength: 3 })], [text('ab', { minLength: 3 })], 'invalid', 'Please enter at least 3 characters.'],
    ['maxLength', [text('a', { maxLength: 1 })], [text('ab', { maxLength: 1 })], 'invalid', 'Please keep this under 1 character.'],
    ['maxLength richtext', [field('f', 'richtext', '<p>a &amp; b</p>', { validation: { maxLength: 5 } })], [field('f', 'richtext', '<p>a &amp; bc</p>', { validation: { maxLength: 5 } })], 'invalid', 'Please keep this under 5 characters.'],
    ['pattern', [text('12', { pattern: '^\\d+$' })], [text('1x', { pattern: '^\\d+$' })], 'invalid', 'Value does not match the required format.'],
    ['patternMessage', [text('12', { pattern: '^\\d+$', patternMessage: 'Digits.' })], [text('1x', { pattern: '^\\d+$', patternMessage: 'Digits.' })], 'invalid', 'Digits.'],
    ['number min', [field('f', 'number', 2, { validation: { min: 2 } })], [field('f', 'number', 1, { validation: { min: 2 } })], 'invalid', 'Value must be at least 2.'],
    ['currency max', [field('f', 'currency', 2, { validation: { max: 2 } })], [field('f', 'currency', 2.5, { validation: { max: 2 } })], 'invalid', 'Value must be at most 2.'],
    ['date min', [field('f', 'date', '2026-01-02', { validation: { min: '2026-01-02' } })], [field('f', 'date', '2026-01-01', { validation: { min: '2026-01-02' } })], 'invalid', 'Please choose 2026-01-02 or later.'],
    ['time max', [field('f', 'time', '09:00', { validation: { max: '09:00' } })], [field('f', 'time', '09:01', { validation: { max: '09:00' } })], 'invalid', 'Please choose 09:00 or earlier.'],
    ['notIn', [text('ok', { notIn: ['tbd', 7] })], [text('7', { notIn: ['tbd', 7] })], 'invalid', 'This value is not allowed.'],
    ['oneOfFields',
      [text('a', { oneOfFields: ['g', 'h'] }), field('g', 'text', 'b'), field('h', 'text', 'a')],
      [text('a', { oneOfFields: ['g', 'h'] }), field('g', 'text', 'b'), field('h', 'text', '')],
      'invalid', 'Value must match one of the related fields.'],
    ['crossFieldEquals',
      [text('a', { crossFieldEquals: 'g' }), field('g', 'text', 'a')],
      [text('a', { crossFieldEquals: 'g' }), field('g', 'text', 'b')],
      'invalid', 'Value must match the related field.'],
    ['customRule',
      [field('f', 'number', 10, { validation: { customRule: 'field:f > field:g' } }), field('g', 'number', 9)],
      [field('f', 'number', 9, { validation: { customRule: 'field:f > field:g' } }), field('g', 'number', 10)],
      'invalid', 'The value does not satisfy the rule: field:f > field:g.'],
    ['customRules',
      [field('f', 'number', 5, { validation: { customRules: [{ rule: 'field:f >= 1', message: 'Low.' }, { rule: 'field:f != 6', message: 'Not six.' }] } })],
      [field('f', 'number', 6, { validation: { customRules: [{ rule: 'field:f >= 1', message: 'Low.' }, { rule: 'field:f != 6', message: 'Not six.' }] } })],
      'invalid', 'Not six.'],
  ];

  for (const [placement, { build, where }] of Object.entries(PLACEMENTS)) {
    for (const [rule, passing, failing, kind, message] of CASES) {
      test(`${rule}, in a ${placement} section`, () => {
        expect(validate(build(passing))).toEqual({ errors: [], hiddenFields: [] });
        expect(validate(build(failing))).toEqual({
          errors: [{ ...where, fieldId: 'f', kind, message }],
          hiddenFields: [],
        });
      });
    }

    test(`visible and visibleWhen hide a field and its errors, in a ${placement} section`, () => {
      const hidden = (fieldId, extra) => field(fieldId, 'text', '', { required: true, ...extra });
      const when = (operator, value) => ({ visibleWhen: { fieldId: 'g', operator, value } });
      const result = validate(build([
        field('g', 'text', 'yes'),
        hidden('never', { visible: false }),
        hidden('equals', when('equals', 'no')),
        hidden('not-equals', when('notEquals', 'yes')),
        hidden('in', when('in', ['no', 'maybe'])),
        hidden('empty', when('empty')),
        hidden('not-empty', { visibleWhen: { fieldId: 'absent', operator: 'notEmpty' } }),
        hidden('shown', when('in', ['yes', 'maybe'])),
      ]));
      expect(result.hiddenFields).toEqual(
        ['never', 'equals', 'not-equals', 'in', 'empty', 'not-empty'].map((fieldId) => ({ ...where, fieldId }))
      );
      expect(result.errors).toEqual([{ ...where, fieldId: 'shown', kind: 'required', message: REQUIRED }]);
    });
  }

  test('display-only and unsupported field types are skipped', () => {
    const skipped = ['label', 'html-block', 'walkthrough', 'signature'].map((type) =>
      field(type, type, undefined, { required: true, visible: false }));
    expect(validate(form(standard('s', skipped)))).toEqual({ errors: [], hiddenFields: [] });
  });

  test('aboutStep changes nothing, whether or not its step exists', () => {
    const withAbout = (extra) => validate(form(standard('s', [
      field('flow', 'walkthrough', undefined, { steps: [{ stepId: 'one' }] }),
      field('q', 'text', '', { required: true, ...extra }),
    ])));
    const plain = withAbout({});
    expect(plain.errors).toHaveLength(1);
    expect(withAbout({ aboutStep: { fieldId: 'flow', stepId: 'one' } })).toEqual(plain);
    expect(withAbout({ aboutStep: { fieldId: 'gone', stepId: 'gone' } })).toEqual(plain);
  });

  test('findHiddenWalkthroughs lists the walkthroughs a rule hides, and no other field', () => {
    const shownWhen = (value) => ({ visibleWhen: { fieldId: 'choice', operator: 'equals', value } });
    const walkthroughs = [
      field('plain', 'walkthrough', undefined),
      field('never', 'walkthrough', undefined, { visible: false }),
      field('met', 'walkthrough', undefined, shownWhen('yes')),
      field('unmet', 'walkthrough', undefined, shownWhen('no')),
      field('text', 'text', '', shownWhen('no')),
    ];
    const data = form(
      standard('s', [field('choice', 'text', 'yes'), ...walkthroughs]),
      tabbed('t', { one: walkthroughs }),
      repeating('r', [field('choice', 'text'), ...walkthroughs], [{ choice: 'yes' }, { choice: 'no' }]),
    );
    const hidden = (...locked) => JSON.parse(JSON.stringify(core.findHiddenWalkthroughs(data, ...locked)))
      .map((entry) => [entry.sectionId, entry.tabId, entry.rowIndex, entry.fieldId]);
    const outsideRows = [
      ['s', null, null, 'never'],
      ['s', null, null, 'unmet'],
      ['t', 'one', null, 'never'],
      ['t', 'one', null, 'unmet'],
    ];
    expect(hidden()).toEqual([
      ...outsideRows,
      ['r', null, 0, 'never'],
      ['r', null, 0, 'unmet'],
      ['r', null, 1, 'never'],
      ['r', null, 1, 'met'],
    ]);
    expect(hidden(['r'])).toEqual(outsideRows);
  });

  test('minRows and maxRows', () => {
    const withRows = (count) => validate(form(
      repeating('r', [field('f', 'text', undefined)], Array.from({ length: count }, () => ({ f: 'x' })), { minRows: 2, maxRows: 3 })
    )).errors;
    const where = { sectionId: 'r', tabId: null, rowIndex: null, fieldId: null };
    expect(withRows(1)).toEqual([{ ...where, kind: 'below-min', message: 'This section requires at least 2 rows. Add 1 more row.' }]);
    expect(withRows(2)).toEqual([]);
    expect(withRows(3)).toEqual([]);
    expect(withRows(4)).toEqual([{ ...where, kind: 'above-max', message: 'This section allows at most 3 rows. Remove 1 row.' }]);
  });

  test('errors come in form order, a section\'s row limit after its rows', () => {
    const required = (fieldId) => field(fieldId, 'text', '', { required: true });
    const { errors } = validate(form(
      tabbed('t', { one: [required('a')], two: [required('b')] }),
      repeating('r', [required('c')], [{ c: '' }, { c: 'x' }, { c: '' }], { maxRows: 2 }),
      standard('s', [required('d')])
    ));
    expect(errors.map((error) => [error.sectionId, error.tabId, error.rowIndex, error.fieldId, error.kind])).toEqual([
      ['t', 'one', null, 'a', 'required'],
      ['t', 'two', null, 'b', 'required'],
      ['r', null, 0, 'c', 'required'],
      ['r', null, 2, 'c', 'required'],
      ['r', null, null, null, 'above-max'],
      ['s', null, null, 'd', 'required'],
    ]);
  });

  test('a referenced field is the same row\'s, the section\'s, one outside a row, then the first match', () => {
    // `f` passes only when `g` resolves to 'want'.
    const f = field('f', 'text', 'want', { validation: { crossFieldEquals: 'g' } });
    const g = (value) => field('g', 'text', value);
    const passes = (...sections) => validate(form(...sections)).errors.length === 0;

    expect(passes(standard('a', [g('other')]), repeating('r', [f, g()], [{ f: 'want', g: 'want' }]))).toBe(true);
    expect(passes(standard('a', [g('other')]), standard('s', [f, g('want')]))).toBe(true);
    expect(passes(repeating('r', [g()], [{ g: 'other' }]), standard('s', [f]), standard('z', [g('want')]))).toBe(true);
    expect(passes(repeating('r', [g()], [{ g: 'want' }, { g: 'other' }]), standard('s', [f]))).toBe(true);
    expect(passes(standard('a', [g('other')]), standard('s', [f]))).toBe(false);
  });

  test('a locked section is checked unless it is named', () => {
    const required = field('f', 'text', '', { required: true });
    const data = form(
      standard('open', [required]),
      standard('locked', [required]),
      repeating('locked-rows', [required], [], { minRows: 1 })
    );
    data.accessCode = { lockedSections: ['locked', 'locked-rows'] };
    const sections = (...locked) => validate(data, ...locked).errors.map((error) => error.sectionId);
    expect(sections()).toEqual(['open', 'locked', 'locked-rows']);
    expect(sections(['locked', 'locked-rows'])).toEqual(['open']);
  });

  test('the call changes nothing it is given', () => {
    for (const name of SAMPLE_NAMES) {
      const text = fs.readFileSync(path.join(SAMPLES_DIR, name), 'utf8');
      const data = JSON.parse(text);
      const locked = ['x'];
      core.validateForm(data, locked);
      expect(data, name).toEqual(JSON.parse(text));
      expect(locked).toEqual(['x']);
    }
  });
});

test.describe('validation core: extractPlainText', () => {
  const CASES = [
    ['', ''],
    ['<p></p><strong></strong><ul><li></li></ul>', ''],
    ['<p>hello <strong>bold <em>nested</em></strong></p>', 'hello bold nested'],
    ['<p>one</p><p>two</p>', 'onetwo'],
    ['one<br>two<br/>three<BR />four', 'one two three four'],
    ['  a \n\t b&nbsp;&nbsp;c&#160; ', 'a b c'],
    ['a &amp; b &lt;b&gt; &quot;c&quot; &apos;d&apos;', 'a & b <b> "c" \'d\''],
    ['&amp;lt;', '&lt;'],
    ['&#65;&#x42;&#X43;&#128512;', 'ABC\u{1F600}'],
    ['it&#146;s &#0;&#xD800;&#x110000;', 'it\u2019s \ufffd\ufffd\ufffd'],
    ['1 < 2 and 3 > 2 & so on', '1 < 2 and 3 > 2 & so on'],
    ['a<!-- <b>gone</b> -->b', 'ab'],
    ['<a href="x" title="1 > 0">link</a>', 'link'],
    ['text<p class="unclosed', 'text'],
  ];

  test('gives the text of the markup', () => {
    for (const [markup, expected] of CASES) {
      expect(core.extractPlainText(markup), markup).toBe(expected);
    }
    expect(core.extractPlainText(null)).toBe('');
  });

  test('counts any other named entity as written', () => {
    expect(core.extractPlainText('&copy; 2026')).toBe('&copy; 2026');
  });

  test('agrees with the browser\'s own parser', async ({ page }) => {
    const parsed = await page.evaluate((markups) => markups.map((markup) => {
      const doc = new DOMParser().parseFromString(`<!doctype html><body>${markup}`, 'text/html');
      for (const br of doc.body.querySelectorAll('br')) br.replaceWith(' ');
      return (doc.body.textContent || '').replace(/\s+/g, ' ').trim();
    }), CASES.map(([markup]) => markup));
    expect(parsed).toEqual(CASES.map(([, expected]) => expected));
  });
});

test.describe('validation core: the page shows what a server finds', () => {
  const samples = SAMPLE_NAMES
    .map((name) => ({ name, definition: JSON.parse(fs.readFileSync(path.join(SAMPLES_DIR, name), 'utf8')) }))
    .filter(({ definition }) => !definition.accessCode);

  for (const { name, definition } of samples) {
    test(name, async ({ page }) => {
      // A host page asks for the submission: it needs no file picker, and
      // Mark Feedback as Complete is disabled while there are errors.
      await page.route('**/__test-host.html', (route) => route.fulfill({
        contentType: 'text/html',
        body: '<!doctype html><iframe id="r" src="/index.html?embedded=1"></iframe>',
      }));
      await page.goto('/__test-host.html');
      await page.frameLocator('#r').locator('#app-name-heading').waitFor();

      /** Posts to the renderer and resolves with the type of its answer. */
      const ask = (message, ...answers) => page.evaluate(([message, answers]) => new Promise((resolve) => {
        window.addEventListener('message', function onMessage({ data }) {
          if (!answers.includes(data.type)) return;
          window.removeEventListener('message', onMessage);
          resolve(data.type);
        });
        const iframe = /** @type {HTMLIFrameElement} */ (document.getElementById('r'));
        iframe.contentWindow?.postMessage({ protocolVersion: 1, ...message }, window.location.origin);
      }), /** @type {const} */ ([message, answers]));

      await ask({ type: 'host.hello' }, 'renderer.ready');
      await ask({ type: 'host.loadForm', definition }, 'renderer.formLoaded');
      const answer = await ask({ type: 'host.requestSubmit' }, 'renderer.submitted', 'renderer.validationBlocked');

      const frame = page.frames()[1];
      // `state` is the renderer's own: the form with defaults and rows filled in.
      const data = await frame.evaluate('JSON.parse(JSON.stringify(state.formData))');
      const shown = await frame.evaluate(() =>
        [...document.querySelectorAll('.field-error:not([hidden]), .repeat-bounds-error:not([hidden])')].map((element) => {
          const { sectionId, tabId, rowIndex, fieldId } =
            /** @type {HTMLElement} */ (element.closest('.field') || element).dataset;
          return {
            sectionId,
            tabId: tabId ?? null,
            rowIndex: rowIndex === undefined ? null : Number(rowIndex),
            fieldId: fieldId ?? null,
            message: element.textContent,
          };
        }));

      const found = validate(data).errors;
      expect(shown).toEqual(found.map(({ kind, ...error }) => error));
      if (found.length > 0) expect(answer).toBe('renderer.validationBlocked');
    });
  }

  test('some of the samples have errors to compare', () => {
    expect(samples.some(({ definition }) => validate(definition).errors.length > 0)).toBe(true);
  });
});
