// @ts-check
// Validates every sample form against schemas/form-schema.json. Uses no browser:
// each test only calls the Ajv helper in tests/utils/schema-validator.js.
//
// No sample is deliberately invalid against the schema. The samples that exist
// to fail something else still validate: xss-regression.form.json carries
// malicious HTML the sanitizer must strip, broken-prefill.form.json carries
// pre-filled values that fail the form's own `validation`, and
// contrast-failing.form.json carries brand colors that fail contrast.

const fs = require('fs');
const path = require('path');
const { test, expect } = require('@playwright/test');
const { validateForm } = require('./utils/schema-validator');

const samplesDir = path.join(__dirname, '..', 'renderer', 'samples');
const samples = fs.readdirSync(samplesDir).filter((name) => name.endsWith('.form.json')).sort();

function readSample(name) {
  return JSON.parse(fs.readFileSync(path.join(samplesDir, name), 'utf8'));
}

function formWithField(field) {
  return {
    formTitle: 'Schema probe',
    sections: [
      { sectionId: 'probe', sectionTitle: 'Probe', sectionType: 'standard', fields: [field] },
    ],
  };
}

/** A walkthrough that uses every property its steps may have. */
function walkthrough() {
  return {
    fieldId: 'flow',
    fieldLabel: 'The new flow',
    fieldType: 'walkthrough',
    steps: [
      {
        stepId: 'open',
        title: 'Open the list',
        image: { src: 'media/open.png', alt: 'A list of three requests', sha256: '0123456789abcdef'.repeat(4) },
        caption: 'The newest request is first.',
      },
      { stepId: 'choose', title: 'Choose one', image: { src: 'https://example.com/choose.png', alt: 'One request, open' } },
    ],
  };
}

/** A walkthrough whose one step is a recording that uses every property it may have. */
function videoWalkthrough() {
  return {
    ...walkthrough(),
    steps: [{
      stepId: 'watch',
      title: 'Watch the approval',
      video: {
        src: 'https://example.com/approve.webm',
        contentType: 'video/webm',
        description: 'The manager chooses Approved, then saves.',
        poster: { src: 'media/approve.png', alt: 'The Approval section', sha256: '0123456789abcdef'.repeat(4) },
        sha256: 'fedcba9876543210'.repeat(4),
        captions: { src: 'media/approve.vtt', language: 'en-US' },
      },
      caption: 'It takes a few seconds.',
    }],
  };
}

test.describe('form schema', () => {
  test('compiles and refuses an empty object', () => {
    // Requiring the helper compiles the schema in strict mode; a schema mistake throws here.
    const result = validateForm({});
    expect(result.valid).toBe(false);
  });

  test('accepts a minimal well-formed form', () => {
    const result = validateForm(formWithField({ fieldId: 'name', fieldLabel: 'Name', fieldType: 'text' }));
    expect(result.errors, JSON.stringify(result.errors, null, 2)).toEqual([]);
    expect(result.valid).toBe(true);
  });

  test('has samples to check', () => {
    expect(samples.length).toBeGreaterThan(0);
  });

  for (const name of samples) {
    test(`sample ${name} validates`, () => {
      const result = validateForm(readSample(name));
      expect(result.valid, `${name}:\n${JSON.stringify(result.errors, null, 2)}`).toBe(true);
    });
  }

  test('refuses an unknown property on a field', () => {
    const result = validateForm(
      formWithField({ fieldId: 'name', fieldLabel: 'Name', fieldType: 'text', colour: 'red' }),
    );
    expect(result.valid).toBe(false);
    expect(result.errors).toContainEqual(
      expect.objectContaining({
        keyword: 'unevaluatedProperties',
        params: { unevaluatedProperty: 'colour' },
      }),
    );
  });

  test('accepts HTML autofill token lists and refuses anything else as autocomplete', () => {
    const withAutocomplete = (fieldType, autocomplete) =>
      validateForm(formWithField({ fieldId: 'f', fieldLabel: 'F', fieldType, autocomplete }));

    for (const [fieldType, value] of [
      ['text', 'name'],
      ['text', 'given-name'],
      ['text', 'section-home shipping street-address'],
      ['text', 'off'],
      ['email', 'email'],
      ['email', 'work email'],
      ['phone', 'tel'],
      ['phone', 'billing mobile tel'],
      ['text', 'username webauthn'],
      // Tokens are ASCII case-insensitive and separated by ASCII whitespace.
      ['text', 'NAME'],
      ['text', 'name '],
      ['email', ' Work\tEmail '],
      ['text', 'section-a\nshipping street-address'],
    ]) {
      expect(withAutocomplete(fieldType, value).valid, `${fieldType} "${value}" should validate`).toBe(true);
    }

    for (const [fieldType, value] of [
      ['phone', 'phone'],
      ['text', ' '],
      ['text', ''],
      ['text', 'full-name'],
      ['text', 'work name'],
      ['email', 'email work'],
      ['text', 'on name'],
      // A tab separates tokens, so "phone" is its own (invalid) token here.
      ['text', 'section-home\tphone name'],
    ]) {
      expect(withAutocomplete(fieldType, value).valid, `${fieldType} "${value}" should be refused`).toBe(false);
    }
  });

  test('refuses a followUp missing its note', () => {
    const result = validateForm(
      formWithField({ fieldId: 'name', fieldLabel: 'Name', fieldType: 'text', followUp: { addressed: false } }),
    );
    expect(result.valid).toBe(false);
    expect(result.errors).toContainEqual(
      expect.objectContaining({
        keyword: 'required',
        instancePath: '/sections/0/fields/0/followUp',
        params: { missingProperty: 'note' },
      }),
    );
  });

  test('refuses a value on an html-block', () => {
    const result = validateForm(
      formWithField({
        fieldId: 'intro',
        fieldLabel: 'Intro',
        fieldType: 'html-block',
        questionHtml: '<p>Read this first.</p>',
        value: 'answer',
      }),
    );
    expect(result.valid).toBe(false);
    expect(result.errors).toContainEqual(
      expect.objectContaining({
        keyword: 'additionalProperties',
        instancePath: '/sections/0/fields/0',
        params: { additionalProperty: 'value' },
      }),
    );
  });

  test('accepts a full walkthrough', () => {
    const result = validateForm(formWithField({ ...walkthrough(), visible: true, visibleWhen: { fieldId: 'other', operator: 'notEmpty' } }));
    expect(result.valid, JSON.stringify(result.errors, null, 2)).toBe(true);
  });

  test('refuses a walkthrough with no steps, or a step missing a required property', () => {
    const steps = '/sections/0/fields/0/steps';
    expect(validateForm(formWithField({ ...walkthrough(), steps: [] })).errors).toContainEqual(
      expect.objectContaining({ keyword: 'minItems', instancePath: steps }),
    );

    for (const [path, missingProperty] of [
      [`${steps}/0`, 'stepId'],
      [`${steps}/0`, 'title'],
      [`${steps}/0`, 'image'],
      [`${steps}/0/image`, 'src'],
      [`${steps}/0/image`, 'alt'],
    ]) {
      const field = walkthrough();
      const [step] = field.steps;
      delete (path.endsWith('/image') ? step.image : step)[missingProperty];
      const result = validateForm(formWithField(field));
      expect(result.valid, `no ${missingProperty}`).toBe(false);
      expect(result.errors).toContainEqual(
        expect.objectContaining({ keyword: 'required', instancePath: path, params: { missingProperty } }),
      );
    }
  });

  test('refuses an empty title or alt, and a sha256 that is not 64 lower case hexadecimal digits', () => {
    for (const change of [
      (step) => { step.title = ''; },
      (step) => { step.image.alt = ''; },
      (step) => { step.image.sha256 = 'a'.repeat(63); },
      (step) => { step.image.sha256 = 'A'.repeat(64); },
    ]) {
      const field = walkthrough();
      change(field.steps[0]);
      expect(validateForm(formWithField(field)).valid, change.toString()).toBe(false);
    }
  });

  test('accepts a full video step, and one with only what it requires', () => {
    const field = videoWalkthrough();
    expect(validateForm(formWithField(field)).errors).toEqual([]);

    const { video } = field.steps[0];
    delete video.sha256;
    delete video.captions;
    video.contentType = 'video/mp4';
    expect(validateForm(formWithField(field)).errors).toEqual([]);
  });

  test('refuses a step with both an image and a video, and a step with neither', () => {
    const both = videoWalkthrough();
    both.steps[0].image = walkthrough().steps[0].image;
    const neither = videoWalkthrough();
    delete neither.steps[0].video;
    for (const field of [both, neither]) {
      expect(validateForm(formWithField(field)).errors).toContainEqual(
        expect.objectContaining({ keyword: 'oneOf', instancePath: '/sections/0/fields/0/steps/0' }),
      );
    }
  });

  test('refuses a video missing its src, contentType, description or poster, and captions missing theirs', () => {
    const videoPath = '/sections/0/fields/0/steps/0/video';
    for (const [path, missingProperty] of [
      [videoPath, 'src'],
      [videoPath, 'contentType'],
      [videoPath, 'description'],
      [videoPath, 'poster'],
      [`${videoPath}/captions`, 'src'],
      [`${videoPath}/captions`, 'language'],
    ]) {
      const field = videoWalkthrough();
      const { video } = field.steps[0];
      delete (path === videoPath ? video : video.captions)[missingProperty];
      expect(validateForm(formWithField(field)).errors, `no ${missingProperty}`).toContainEqual(
        expect.objectContaining({ keyword: 'required', instancePath: path, params: { missingProperty } }),
      );
    }
  });

  test('refuses an empty description, another contentType, a language that is no tag, and an unknown property', () => {
    for (const change of [
      (video) => { video.description = ''; },
      (video) => { video.contentType = 'video/ogg'; },
      (video) => { video.sha256 = 'A'.repeat(64); },
      (video) => { video.captions.language = 'English (US)'; },
      (video) => { video.captions.label = 'English'; },
      (video) => { video.autoplay = true; },
    ]) {
      const field = videoWalkthrough();
      change(field.steps[0].video);
      expect(validateForm(formWithField(field)).valid, change.toString()).toBe(false);
    }
  });

  test('refuses two steps of one walkthrough with the same stepId, in a section and in a tab', () => {
    const field = walkthrough();
    field.steps[1].stepId = field.steps[0].stepId;
    const tabbed = {
      formTitle: 'Schema probe',
      sections: [{
        sectionId: 'probe',
        sectionTitle: 'Probe',
        sectionType: 'tabbed',
        tabs: [{ tabId: 'one', tabTitle: 'One', fields: [field] }],
      }],
    };
    for (const [form, path] of [
      [formWithField(field), '/sections/0/fields/0/steps/1/stepId'],
      [tabbed, '/sections/0/tabs/0/fields/0/steps/1/stepId'],
    ]) {
      const result = validateForm(form);
      expect(result.valid).toBe(false);
      expect(result.errors).toEqual([
        expect.objectContaining({ keyword: 'uniqueStepId', instancePath: path, params: { stepId: 'open' } }),
      ]);
    }
  });

  test('refuses an unknown property on a walkthrough, its steps and their images', () => {
    for (const [path, target] of [
      ['', (field) => field],
      ['/steps/0', (field) => field.steps[0]],
      ['/steps/0/image', (field) => field.steps[0].image],
    ]) {
      const field = walkthrough();
      target(field).colour = 'red';
      const result = validateForm(formWithField(field));
      expect(result.valid).toBe(false);
      expect(result.errors).toContainEqual(
        expect.objectContaining({
          keyword: 'additionalProperties',
          instancePath: `/sections/0/fields/0${path}`,
          params: { additionalProperty: 'colour' },
        }),
      );
    }
  });

  test('accepts aboutStep on every field type that takes an answer, and refuses it on the others', () => {
    const aboutStep = { fieldId: 'flow', stepId: 'open' };
    const options = [{ value: 'a', label: 'A' }];
    const answered = ['text', 'textarea', 'number', 'date', 'time', 'datetime', 'checkbox', 'email', 'phone', 'currency', 'richtext']
      .map((fieldType) => ({ fieldType }));
    const chosen = ['checkbox-group', 'radio', 'dropdown'].map((fieldType) => ({ fieldType, options }));
    for (const field of [...answered, ...chosen]) {
      const result = validateForm(formWithField({ fieldId: 'q', fieldLabel: 'Q', ...field, aboutStep }));
      expect(result.valid, `${field.fieldType}: ${JSON.stringify(result.errors, null, 2)}`).toBe(true);
    }

    const label = { fieldId: 'q', fieldLabel: 'Q', fieldType: 'label' };
    for (const field of [label, { ...label, fieldType: 'html-block', questionHtml: '<p>Q</p>' }, walkthrough()]) {
      expect(validateForm(formWithField({ ...field, aboutStep })).valid, field.fieldType).toBe(false);
    }
  });

  test('refuses an aboutStep with no fieldId or stepId, or with an unknown property', () => {
    const aboutStep = { fieldId: 'flow', stepId: 'open' };
    for (const value of [{ fieldId: 'flow' }, { stepId: 'open' }, { ...aboutStep, title: 'Open' }, 'open']) {
      const field = { fieldId: 'q', fieldLabel: 'Q', fieldType: 'text', aboutStep: value };
      expect(validateForm(formWithField(field)).valid, JSON.stringify(value)).toBe(false);
    }
  });

  test('accepts a full assignment and refuses one missing issuedTo or with an unknown property', () => {
    const assignment = { projectId: 3, assignmentId: 41, formId: 7, formVersion: 2, issuedTo: 'Avery Stone' };
    const withAssignment = (value) =>
      validateForm({
        ...formWithField({ fieldId: 'name', fieldLabel: 'Name', fieldType: 'text' }),
        assignment: value,
      });

    const full = withAssignment(assignment);
    expect(full.valid, JSON.stringify(full.errors, null, 2)).toBe(true);

    const { issuedTo, ...withoutIssuedTo } = assignment;
    const missing = withAssignment(withoutIssuedTo);
    expect(missing.valid).toBe(false);
    expect(missing.errors).toContainEqual(
      expect.objectContaining({
        keyword: 'required',
        instancePath: '/assignment',
        params: { missingProperty: 'issuedTo' },
      }),
    );

    const unknown = withAssignment({ ...assignment, role: 'approver' });
    expect(unknown.valid).toBe(false);
    expect(unknown.errors).toContainEqual(
      expect.objectContaining({
        keyword: 'additionalProperties',
        instancePath: '/assignment',
        params: { additionalProperty: 'role' },
      }),
    );
  });

  test('refuses an assignment id or version that is not an integer of at least 1, and an empty issuedTo', () => {
    const assignment = { projectId: 3, assignmentId: 41, formId: 7, formVersion: 2, issuedTo: 'Avery Stone' };
    for (const [property, value] of [
      ['projectId', 0],
      ['assignmentId', '41'],
      ['formId', 1.5],
      ['formVersion', '1.0'],
      ['issuedTo', ''],
    ]) {
      const result = validateForm({
        ...formWithField({ fieldId: 'name', fieldLabel: 'Name', fieldType: 'text' }),
        assignment: { ...assignment, [property]: value },
      });
      expect(result.valid, `${property} ${JSON.stringify(value)} should be refused`).toBe(false);
    }
  });
});
