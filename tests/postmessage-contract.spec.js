// @ts-check
const { test, expect } = require('@playwright/test');
const { randomUUID } = require('crypto');

// Tests for the postMessage host-comm contract added in form-portal
// session-set 001 / session 4. The contract spec lives at
// ../form-portal/docs/renderer-coupling.md. The renderer file under
// test is renderer/index.html in this repo; it is served standalone
// at /index.html and embedded into a test host page below.

test.describe('postMessage contract', () => {
  test.beforeEach(async ({ page }) => {
    // Synthesize a tiny host shell that lives at the same origin as
    // /index.html so postMessage works with a concrete targetOrigin
    // (the spec forbids using '*'). The shell embeds the renderer
    // with ?embedded=1 to suppress the toolbar before handshake.
    await page.route('**/__test-host.html', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'text/html',
        body: `<!doctype html><html><body>
          <iframe id="r" src="/index.html?embedded=1"
                  style="width:100%;height:600px;border:none;"></iframe>
        </body></html>`,
      });
    });
  });

  /**
   * @param {import('@playwright/test').Page} page
   * @param {object} message
   */
  function postToRenderer(page, message) {
    return page.evaluate(({ msg, origin }) => {
      const iframe = /** @type {HTMLIFrameElement | null} */ (document.getElementById('r'));
      if (iframe && iframe.contentWindow) {
        iframe.contentWindow.postMessage(msg, origin);
      }
    }, { msg: message, origin: 'http://127.0.0.1:8080' });
  }

  /**
   * @param {import('@playwright/test').Page} page
   * @param {string} type
   * @param {string} [requestId]
   */
  async function waitForMessage(page, type, requestId) {
    const handle = await page.waitForFunction(
      ({ type, requestId }) => {
        // @ts-ignore
        const received = window.__received || [];
        return received.find((m) =>
          m && m.type === type &&
          (requestId === undefined || m.requestId === requestId)
        );
      },
      { type, requestId }
    );
    return handle.jsonValue();
  }

  /**
   * @param {import('@playwright/test').Page} page
   */
  async function setupHostPage(page) {
    await page.goto('/__test-host.html');
    await page.evaluate(() => {
      // @ts-ignore
      window.__received = [];
      window.addEventListener('message', (event) => {
        const iframe = /** @type {HTMLIFrameElement | null} */ (document.getElementById('r'));
        if (iframe && event.source === iframe.contentWindow) {
          // @ts-ignore
          window.__received.push(event.data);
        }
      });
    });
    // Wait until the iframe's script has installed its message
    // listener (i.e. the renderer script has executed). The
    // simplest indicator is the topbar being present.
    await page.frameLocator('#r').locator('#app-name-heading').waitFor();
  }

  test('Handshake: host.hello -> renderer.ready and toolbar is hidden', async ({ page }) => {
    await setupHostPage(page);

    await postToRenderer(page, {
      type: 'host.hello',
      protocolVersion: 1,
      expectedOrigin: 'http://127.0.0.1:8080',
    });

    const readyMessage = await waitForMessage(page, 'renderer.ready');
    expect(readyMessage).toEqual(expect.objectContaining({
      type: 'renderer.ready',
      protocolVersion: 1,
    }));

    const iframe = page.frameLocator('#r');
    await expect(iframe.locator('#open-button')).toBeHidden();
    await expect(iframe.locator('#save-button')).toBeHidden();
    // toBeHidden also passes for a missing element, so pin that the button
    // exists before asserting the embedded mode hides it.
    await expect(iframe.locator('#mark-complete-button')).toHaveCount(1);
    await expect(iframe.locator('#mark-complete-button')).toBeHidden();
  });

  test('Handshake is idempotent: a second host.hello produces another renderer.ready', async ({ page }) => {
    await setupHostPage(page);

    await postToRenderer(page, { type: 'host.hello', protocolVersion: 1 });
    await waitForMessage(page, 'renderer.ready');

    await postToRenderer(page, { type: 'host.hello', protocolVersion: 1 });
    await page.waitForFunction(() => {
      // @ts-ignore
      const received = window.__received || [];
      return received.filter((m) => m && m.type === 'renderer.ready').length >= 2;
    });

    const readyCount = await page.evaluate(() => {
      // @ts-ignore
      return (window.__received || []).filter((m) => m && m.type === 'renderer.ready').length;
    });
    expect(readyCount).toBeGreaterThanOrEqual(2);
  });

  test('Pre-handshake non-hello inbound messages are ignored', async ({ page }) => {
    await setupHostPage(page);

    // Sending host.loadForm BEFORE host.hello must be ignored — the
    // renderer should remain in standalone mode and emit nothing.
    await postToRenderer(page, {
      type: 'host.loadForm',
      protocolVersion: 1,
      definition: { formTitle: 'X', sections: [] },
    });

    // Give the renderer a brief, bounded window to (incorrectly) reply.
    await page.waitForTimeout(250);
    const received = await page.evaluate(() => {
      // @ts-ignore
      return window.__received || [];
    });
    expect(received).toEqual([]);
  });

  test('Load form + ack: host.loadForm -> renderer.formLoaded', async ({ page }) => {
    await setupHostPage(page);
    const iframe = page.frameLocator('#r');
    const requestId = randomUUID();

    await postToRenderer(page, { type: 'host.hello', protocolVersion: 1 });
    await waitForMessage(page, 'renderer.ready');

    const formDefinition = await page.evaluate(async () => {
      const res = await fetch('/samples/simple-contact.form.json');
      return res.json();
    });

    await postToRenderer(page, {
      type: 'host.loadForm',
      protocolVersion: 1,
      requestId,
      definition: formDefinition,
    });

    const loadedMessage = /** @type {any} */ (await waitForMessage(page, 'renderer.formLoaded', requestId));
    expect(loadedMessage).toEqual(expect.objectContaining({
      type: 'renderer.formLoaded',
      protocolVersion: 1,
      requestId,
      formVersion: '1.0',
    }));
    expect(loadedMessage.formId).toBe(formDefinition.formTitle);

    // The form actually rendered inside the iframe.
    await expect(iframe.locator('#section-contact-details')).toBeVisible();
    await expect(iframe.locator('#empty-state')).toBeHidden();
  });

  test('Load form with mismatched draft version surfaces draftVersionMismatch', async ({ page }) => {
    await setupHostPage(page);
    const requestId = randomUUID();

    await postToRenderer(page, { type: 'host.hello', protocolVersion: 1 });
    await waitForMessage(page, 'renderer.ready');

    const formDefinition = await page.evaluate(async () => {
      const res = await fetch('/samples/simple-contact.form.json');
      return res.json();
    });

    await postToRenderer(page, {
      type: 'host.loadForm',
      protocolVersion: 1,
      requestId,
      definition: formDefinition,
      formVersionAtDraftCreation: '0.9',
    });

    const loaded = /** @type {any} */ (await waitForMessage(page, 'renderer.formLoaded', requestId));
    expect(loaded.draftVersionMismatch).toEqual({ current: '1.0', draft: '0.9' });
  });

  test('Save draft round-trip: host.requestSaveDraft -> renderer.draftSaved', async ({ page }) => {
    await setupHostPage(page);
    const loadRequestId = randomUUID();
    const saveRequestId = randomUUID();

    await postToRenderer(page, { type: 'host.hello', protocolVersion: 1 });
    await waitForMessage(page, 'renderer.ready');
    const formDefinition = await page.evaluate(async () => {
      const res = await fetch('/samples/simple-contact.form.json');
      return res.json();
    });
    await postToRenderer(page, {
      type: 'host.loadForm',
      protocolVersion: 1,
      requestId: loadRequestId,
      definition: formDefinition,
    });
    await waitForMessage(page, 'renderer.formLoaded', loadRequestId);

    await postToRenderer(page, {
      type: 'host.requestSaveDraft',
      protocolVersion: 1,
      requestId: saveRequestId,
    });

    const savedMessage = /** @type {any} */ (await waitForMessage(page, 'renderer.draftSaved', saveRequestId));
    expect(savedMessage).toEqual(expect.objectContaining({
      type: 'renderer.draftSaved',
      protocolVersion: 1,
      requestId: saveRequestId,
    }));
    // Sample's status is "submitted"; the renderer preserves it
    // because requestSaveDraft is markSubmitted=false and only
    // bumps "blank" → "in-progress".
    expect(savedMessage.status).toBe('submitted');
    expect(savedMessage.data).toBeDefined();
    expect(savedMessage.data.formVersion).toBe('1.0');
    expect(Array.isArray(savedMessage.data.sections)).toBe(true);
  });

  test('Submit round-trip: host.requestSubmit -> renderer.submitted', async ({ page }) => {
    await setupHostPage(page);
    const loadRequestId = randomUUID();
    const submitRequestId = randomUUID();

    await postToRenderer(page, { type: 'host.hello', protocolVersion: 1 });
    await waitForMessage(page, 'renderer.ready');
    const formDefinition = await page.evaluate(async () => {
      const res = await fetch('/samples/simple-contact.form.json');
      return res.json();
    });
    await postToRenderer(page, {
      type: 'host.loadForm',
      protocolVersion: 1,
      requestId: loadRequestId,
      definition: formDefinition,
    });
    await waitForMessage(page, 'renderer.formLoaded', loadRequestId);

    await postToRenderer(page, {
      type: 'host.requestSubmit',
      protocolVersion: 1,
      requestId: submitRequestId,
    });

    const submittedMessage = /** @type {any} */ (await waitForMessage(page, 'renderer.submitted', submitRequestId));
    expect(submittedMessage).toEqual(expect.objectContaining({
      type: 'renderer.submitted',
      protocolVersion: 1,
      requestId: submitRequestId,
      status: 'submitted',
    }));
    expect(submittedMessage.data).toBeDefined();
    expect(submittedMessage.data.status).toBe('submitted');
  });

  test('An open follow-up does not block host.requestSubmit, and renderer.submitted carries it', async ({ page }) => {
    await setupHostPage(page);
    const loadRequestId = randomUUID();
    const submitRequestId = randomUUID();
    const followUp = { note: 'Which regions do you deliver to?' };

    await postToRenderer(page, { type: 'host.hello', protocolVersion: 1 });
    await waitForMessage(page, 'renderer.ready');
    await postToRenderer(page, {
      type: 'host.loadForm',
      protocolVersion: 1,
      requestId: loadRequestId,
      definition: {
        formTitle: 'Follow-up Submit',
        formVersion: '1.0',
        status: 'in-progress',
        sections: [{
          sectionId: 'main',
          sectionTitle: 'Main',
          sectionType: 'standard',
          fields: [{
            fieldId: 'delivery',
            fieldLabel: 'Delivery',
            fieldType: 'text',
            required: true,
            value: 'Regional delivery',
            followUp,
          }],
        }],
      },
    });
    await waitForMessage(page, 'renderer.formLoaded', loadRequestId);

    const iframe = page.frameLocator('#r');
    await expect(iframe.locator('.field-follow-up-text')).toHaveText(`Follow-up: ${followUp.note}`);

    await postToRenderer(page, {
      type: 'host.requestSubmit',
      protocolVersion: 1,
      requestId: submitRequestId,
    });

    const submittedMessage = /** @type {any} */ (await waitForMessage(page, 'renderer.submitted', submitRequestId));
    expect(submittedMessage.status).toBe('submitted');
    expect(submittedMessage.data.sections[0].fields[0].followUp).toEqual(followUp);

    const blocked = await page.evaluate(() => {
      // @ts-ignore
      return (window.__received || []).some((m) => m.type === 'renderer.validationBlocked');
    });
    expect(blocked).toBe(false);
  });

  test('draftSaved and submitted carry the assignment, and a restored draft takes it from the host form', async ({ page }) => {
    await setupHostPage(page);
    const assignment = { projectId: 3, assignmentId: 41, formId: 7, formVersion: 2, issuedTo: 'Avery Stone' };
    const definition = {
      formTitle: 'Issued form',
      formVersion: '1.0',
      status: 'blank',
      assignment,
      sections: [{
        sectionId: 'main',
        sectionTitle: 'Main',
        sectionType: 'standard',
        fields: [{ fieldId: 'answer', fieldLabel: 'Answer', fieldType: 'text' }],
      }],
    };

    /**
     * @param {object} message
     * @param {string} replyType
     * @returns {Promise<any>}
     */
    async function request(message, replyType) {
      const requestId = randomUUID();
      await postToRenderer(page, { protocolVersion: 1, requestId, ...message });
      return waitForMessage(page, replyType, requestId);
    }

    await postToRenderer(page, { type: 'host.hello', protocolVersion: 1 });
    await waitForMessage(page, 'renderer.ready');

    await request({ type: 'host.loadForm', definition }, 'renderer.formLoaded');
    const firstSave = await request({ type: 'host.requestSaveDraft' }, 'renderer.draftSaved');
    expect(firstSave.data.assignment).toEqual(assignment);

    // The draft's block differs from the host's, and its answer shows the
    // draft really was restored.
    const draftData = structuredClone(firstSave.data);
    draftData.assignment = { projectId: 9, assignmentId: 99, formId: 9, formVersion: 9, issuedTo: 'Someone Else' };
    draftData.sections[0].fields[0].value = 'From the draft';

    await request({ type: 'host.loadForm', definition, draftData }, 'renderer.formLoaded');
    const restoredSave = await request({ type: 'host.requestSaveDraft' }, 'renderer.draftSaved');
    expect(restoredSave.data.sections[0].fields[0].value).toBe('From the draft');
    expect(restoredSave.data.assignment).toEqual(assignment);

    const submitted = await request({ type: 'host.requestSubmit' }, 'renderer.submitted');
    expect(submitted.data.status).toBe('submitted');
    expect(submitted.data.assignment).toEqual(assignment);
  });

  test('Protocol version mismatch on host.loadForm produces renderer.error', async ({ page }) => {
    await setupHostPage(page);
    const requestId = randomUUID();

    await postToRenderer(page, { type: 'host.hello', protocolVersion: 1 });
    await waitForMessage(page, 'renderer.ready');

    await postToRenderer(page, {
      type: 'host.loadForm',
      protocolVersion: 99,
      requestId,
      definition: {},
    });

    const errorMessage = /** @type {any} */ (await waitForMessage(page, 'renderer.error', requestId));
    expect(errorMessage).toEqual(expect.objectContaining({
      type: 'renderer.error',
      protocolVersion: 1,
      requestId,
      code: 'PROTOCOL_VERSION_MISMATCH',
    }));
    expect(errorMessage.message).toContain('version');
  });

  test('Unknown message type after handshake produces renderer.error', async ({ page }) => {
    await setupHostPage(page);
    const requestId = randomUUID();

    await postToRenderer(page, { type: 'host.hello', protocolVersion: 1 });
    await waitForMessage(page, 'renderer.ready');

    await postToRenderer(page, {
      type: 'host.thisIsNotARealCommand',
      protocolVersion: 1,
      requestId,
    });

    const errorMessage = /** @type {any} */ (await waitForMessage(page, 'renderer.error', requestId));
    expect(errorMessage.code).toBe('UNKNOWN_MESSAGE_TYPE');
    expect(errorMessage.requestId).toBe(requestId);
  });

  test('Embedded mode does not write to disk on save-draft or submit', async ({ page }) => {
    // Persistence suppression test: persistFormJson() must short-circuit
    // in embedded mode. If the FSA / download fallback fired, this test
    // would see either a download event or an unhandled dialog.
    const downloads = [];
    page.on('download', (dl) => downloads.push(dl));
    const dialogs = [];
    page.on('dialog', (d) => { dialogs.push(d.message()); d.dismiss(); });

    await setupHostPage(page);
    const loadRequestId = randomUUID();
    const saveRequestId = randomUUID();
    const submitRequestId = randomUUID();

    await postToRenderer(page, { type: 'host.hello', protocolVersion: 1 });
    await waitForMessage(page, 'renderer.ready');

    const formDefinition = await page.evaluate(async () => {
      const res = await fetch('/samples/simple-contact.form.json');
      return res.json();
    });
    await postToRenderer(page, {
      type: 'host.loadForm', protocolVersion: 1,
      requestId: loadRequestId, definition: formDefinition,
    });
    await waitForMessage(page, 'renderer.formLoaded', loadRequestId);

    await postToRenderer(page, {
      type: 'host.requestSaveDraft', protocolVersion: 1, requestId: saveRequestId,
    });
    await waitForMessage(page, 'renderer.draftSaved', saveRequestId);

    await postToRenderer(page, {
      type: 'host.requestSubmit', protocolVersion: 1, requestId: submitRequestId,
    });
    await waitForMessage(page, 'renderer.submitted', submitRequestId);

    // Give any belated FSA / download fallback a brief, bounded window
    // to fire before we assert.
    await page.waitForTimeout(150);
    expect(downloads).toEqual([]);
    expect(dialogs).toEqual([]);
  });

  test('Invalid submit emits renderer.validationBlocked with the request id', async ({ page }) => {
    await setupHostPage(page);
    const iframe = page.frameLocator('#r');
    const loadRequestId = randomUUID();
    const submitRequestId = randomUUID();

    await postToRenderer(page, { type: 'host.hello', protocolVersion: 1 });
    await waitForMessage(page, 'renderer.ready');

    const formDefinition = await page.evaluate(async () => {
      const res = await fetch('/samples/simple-contact.form.json');
      return res.json();
    });
    await postToRenderer(page, {
      type: 'host.loadForm', protocolVersion: 1,
      requestId: loadRequestId, definition: formDefinition,
    });
    await waitForMessage(page, 'renderer.formLoaded', loadRequestId);

    // Clear the required Full Name field so submit must fail validation.
    await iframe.getByLabel('Full Name').fill('');
    await iframe.getByLabel('Full Name').blur();

    await postToRenderer(page, {
      type: 'host.requestSubmit', protocolVersion: 1, requestId: submitRequestId,
    });

    const blocked = /** @type {any} */ (await waitForMessage(page, 'renderer.validationBlocked', submitRequestId));
    expect(blocked.requestId).toBe(submitRequestId);
    expect(blocked.protocolVersion).toBe(1);
    // At least one of the two counters must be nonzero — clearing a
    // required minLength text field can register as either an error
    // (pattern/length) or a missing-required (empty), depending on
    // how the renderer's validator classifies the empty case.
    expect(blocked.errorCount + blocked.missingRequiredCount).toBeGreaterThan(0);

    // And no submit event should have fired.
    const submittedFired = await page.evaluate(({ requestId }) => {
      // @ts-ignore
      return (window.__received || []).some((m) => m.type === 'renderer.submitted' && m.requestId === requestId);
    }, { requestId: submitRequestId });
    expect(submittedFired).toBe(false);
  });

  test('A submit request on a form below minRows is blocked and counted as one error', async ({ page }) => {
    await setupHostPage(page);
    const loadRequestId = randomUUID();
    const submitRequestId = randomUUID();

    await postToRenderer(page, { type: 'host.hello', protocolVersion: 1 });
    await waitForMessage(page, 'renderer.ready');
    await postToRenderer(page, {
      type: 'host.loadForm',
      protocolVersion: 1,
      requestId: loadRequestId,
      definition: {
        formTitle: 'Below minRows',
        formVersion: '1.0',
        status: 'in-progress',
        sections: [{
          sectionId: 'items',
          sectionTitle: 'Items',
          sectionType: 'repeating',
          minRows: 2,
          fields: [{ fieldId: 'item', fieldLabel: 'Item', fieldType: 'text' }],
          rows: [{ item: 'One' }],
        }],
      },
    });
    await waitForMessage(page, 'renderer.formLoaded', loadRequestId);

    await postToRenderer(page, {
      type: 'host.requestSubmit',
      protocolVersion: 1,
      requestId: submitRequestId,
    });

    const blocked = /** @type {any} */ (await waitForMessage(page, 'renderer.validationBlocked', submitRequestId));
    expect(blocked.errorCount).toBe(1);
    expect(blocked.missingRequiredCount).toBe(0);
    await expect(page.frameLocator('#r').locator('.repeat-bounds-error')).toBeInViewport();

    const submitted = await page.evaluate(() => {
      // @ts-ignore
      return (window.__received || []).some((m) => m.type === 'renderer.submitted');
    });
    expect(submitted).toBe(false);
  });

  test('renderer.dirtyChanged emits only on toggle (false→true and true→false)', async ({ page }) => {
    await setupHostPage(page);
    const iframe = page.frameLocator('#r');
    const loadRequestId = randomUUID();
    const saveRequestId = randomUUID();

    await postToRenderer(page, { type: 'host.hello', protocolVersion: 1 });
    await waitForMessage(page, 'renderer.ready');

    const formDefinition = await page.evaluate(async () => {
      const res = await fetch('/samples/simple-contact.form.json');
      return res.json();
    });
    await postToRenderer(page, {
      type: 'host.loadForm', protocolVersion: 1,
      requestId: loadRequestId, definition: formDefinition,
    });
    await waitForMessage(page, 'renderer.formLoaded', loadRequestId);

    // Initial load should NOT have emitted a dirtyChanged (state stays
    // at hasUnsavedChanges=false, embeddedDirtyLast=false).
    const dirtyAtLoad = await page.evaluate(() => {
      // @ts-ignore
      return (window.__received || []).filter((m) => m.type === 'renderer.dirtyChanged').length;
    });
    expect(dirtyAtLoad).toBe(0);

    // Edit a field — should toggle dirty to true and emit once.
    await iframe.getByLabel('Full Name').fill('Different Person');
    await page.waitForFunction(() => {
      // @ts-ignore
      return (window.__received || []).some((m) => m.type === 'renderer.dirtyChanged' && m.isDirty === true);
    });

    // Save the draft — should toggle dirty back to false and emit once more.
    await postToRenderer(page, {
      type: 'host.requestSaveDraft', protocolVersion: 1, requestId: saveRequestId,
    });
    await waitForMessage(page, 'renderer.draftSaved', saveRequestId);
    await page.waitForFunction(() => {
      // @ts-ignore
      return (window.__received || []).some((m) => m.type === 'renderer.dirtyChanged' && m.isDirty === false);
    });

    // Hold for a beat to catch any accidental extra emissions.
    await page.waitForTimeout(150);
    const dirtyEvents = await page.evaluate(() => {
      // @ts-ignore
      return (window.__received || []).filter((m) => m.type === 'renderer.dirtyChanged').map((m) => m.isDirty);
    });
    // The toggle-only contract: exactly one true, exactly one false.
    expect(dirtyEvents).toEqual([true, false]);
  });
});

test.describe('postMessage contract: source/origin binding negative cases', () => {
  // A second host fixture that puts a sibling iframe next to the
  // renderer iframe. The sibling can be commanded to post messages
  // at the renderer, simulating a non-parent / non-bound source.
  test.beforeEach(async ({ page }) => {
    await page.route('**/__test-host-binding.html', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'text/html',
        body: `<!doctype html><html><body>
          <iframe id="r" src="/index.html?embedded=1"
                  style="width:100%;height:300px;border:none;"></iframe>
          <iframe id="other" src="/__test-sibling.html"
                  style="width:100%;height:40px;border:none;"></iframe>
        </body></html>`,
      });
    });
    await page.route('**/__test-sibling.html', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'text/html',
        body: `<!doctype html><html><body><script>
          window.addEventListener('message', function (event) {
            var data = event.data;
            if (!data || data.command !== 'send-hello-to-renderer') return;
            try {
              var r = window.parent.document.getElementById('r');
              if (r && r.contentWindow) {
                r.contentWindow.postMessage(
                  { type: 'host.hello', protocolVersion: 1 },
                  'http://127.0.0.1:8080'
                );
              }
            } catch (_) { /* sibling cannot reach renderer; not fatal */ }
          });
        </script></body></html>`,
      });
    });
  });

  /**
   * @param {import('@playwright/test').Page} page
   */
  async function bindingSetup(page) {
    await page.goto('/__test-host-binding.html');
    await page.evaluate(() => {
      // @ts-ignore
      window.__received = [];
      window.addEventListener('message', (event) => {
        const iframe = /** @type {HTMLIFrameElement | null} */ (document.getElementById('r'));
        if (iframe && event.source === iframe.contentWindow) {
          // @ts-ignore
          window.__received.push(event.data);
        }
      });
    });
    await page.frameLocator('#r').locator('#app-name-heading').waitFor();
  }

  test('Pre-handshake host.hello from a non-parent source is ignored', async ({ page }) => {
    await bindingSetup(page);

    // Tell the sibling iframe to post host.hello to the renderer.
    // Renderer should ignore because event.source !== window.parent.
    await page.evaluate(() => {
      const other = /** @type {HTMLIFrameElement | null} */ (document.getElementById('other'));
      if (other && other.contentWindow) {
        other.contentWindow.postMessage({ command: 'send-hello-to-renderer' }, '*');
      }
    });

    // Bounded wait; the renderer must NOT reply with renderer.ready.
    await page.waitForTimeout(300);
    const received = await page.evaluate(() => {
      // @ts-ignore
      return window.__received || [];
    });
    expect(received).toEqual([]);
  });

  test('Post-handshake messages from a non-bound source are ignored', async ({ page }) => {
    await bindingSetup(page);

    // Normal handshake from window.parent (the host page) first.
    await page.evaluate(() => {
      const r = /** @type {HTMLIFrameElement | null} */ (document.getElementById('r'));
      if (r && r.contentWindow) {
        r.contentWindow.postMessage(
          { type: 'host.hello', protocolVersion: 1 },
          'http://127.0.0.1:8080'
        );
      }
    });
    await page.waitForFunction(() => {
      // @ts-ignore
      return (window.__received || []).some((m) => m.type === 'renderer.ready');
    });
    const before = await page.evaluate(() => {
      // @ts-ignore
      return (window.__received || []).length;
    });

    // Now ask the sibling iframe to fire a hello — bound source is the
    // host page window, not the sibling iframe. Renderer should ignore.
    await page.evaluate(() => {
      const other = /** @type {HTMLIFrameElement | null} */ (document.getElementById('other'));
      if (other && other.contentWindow) {
        other.contentWindow.postMessage({ command: 'send-hello-to-renderer' }, '*');
      }
    });

    await page.waitForTimeout(300);
    const after = await page.evaluate(() => {
      // @ts-ignore
      return (window.__received || []).length;
    });
    expect(after).toBe(before);
  });
});

test.describe('postMessage contract: static guarantees', () => {
  test('Renderer source never uses "*" as a postMessage targetOrigin', async ({ request }) => {
    // Static guard against regressions on the spec's strict targetOrigin
    // rule (§6: "Using '*' is forbidden."). Reads the served renderer
    // file and pattern-matches; any reintroduction fails the suite.
    const response = await request.get('http://127.0.0.1:8080/index.html');
    expect(response.ok()).toBe(true);
    const src = await response.text();
    const wildcardCalls = src.match(/\.postMessage\s*\([^)]*,\s*['"]\*['"]/g);
    expect(wildcardCalls, `Found a postMessage call with '*' targetOrigin: ${wildcardCalls}`).toBeNull();
  });
});

test.describe('postMessage contract: requiresHumanReview payload purge', () => {
  /**
   * @param {import('@playwright/test').Page} page
   */
  async function reviewSetup(page) {
    await page.route('**/__test-host-rh.html', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'text/html',
        body: `<!doctype html><html><body>
          <iframe id="r" src="/index.html?embedded=1"
                  style="width:100%;height:600px;border:none;"></iframe>
        </body></html>`,
      });
    });
    await page.goto('/__test-host-rh.html');
    await page.evaluate(() => {
      // @ts-ignore
      window.__received = [];
      window.addEventListener('message', (event) => {
        const iframe = /** @type {HTMLIFrameElement | null} */ (document.getElementById('r'));
        if (iframe && event.source === iframe.contentWindow) {
          // @ts-ignore
          window.__received.push(event.data);
        }
      });
    });
    await page.frameLocator('#r').locator('#app-name-heading').waitFor();
  }

  test('Draft-save preserves requiresHumanReview; submit purges it from the outbound payload', async ({ page }) => {
    // confirmAllReviewed shows a window.confirm dialog; the test must
    // accept it, otherwise Playwright's default dismiss keeps the
    // review flag set and submit stays blocked.
    page.on('dialog', (dialog) => { void dialog.accept(); });

    await reviewSetup(page);
    const iframe = page.frameLocator('#r');

    const definition = {
      formTitle: 'Review-Flag Test Form',
      formVersion: '1.0',
      status: 'in-progress',
      configuration: { activeTabs: {} },
      sections: [{
        sectionId: 'main',
        sectionTitle: 'Main',
        sectionType: 'standard',
        fields: [{
          fieldId: 'name',
          fieldLabel: 'Name',
          fieldType: 'text',
          required: true,
          value: 'Pat Doe',
          requiresHumanReview: true,
        }],
      }],
    };

    const loadRequestId = randomUUID();
    const saveRequestId = randomUUID();
    const submitRequestId = randomUUID();

    await page.evaluate(({ origin }) => {
      const r = /** @type {HTMLIFrameElement | null} */ (document.getElementById('r'));
      if (r && r.contentWindow) {
        r.contentWindow.postMessage({ type: 'host.hello', protocolVersion: 1 }, origin);
      }
    }, { origin: 'http://127.0.0.1:8080' });
    await page.waitForFunction(() => {
      // @ts-ignore
      return (window.__received || []).some((m) => m.type === 'renderer.ready');
    });

    await page.evaluate(({ msg, origin }) => {
      const r = /** @type {HTMLIFrameElement | null} */ (document.getElementById('r'));
      if (r && r.contentWindow) {
        r.contentWindow.postMessage(msg, origin);
      }
    }, {
      msg: { type: 'host.loadForm', protocolVersion: 1, requestId: loadRequestId, definition },
      origin: 'http://127.0.0.1:8080',
    });
    await page.waitForFunction(({ requestId }) => {
      // @ts-ignore
      return (window.__received || []).some((m) => m.type === 'renderer.formLoaded' && m.requestId === requestId);
    }, { requestId: loadRequestId });

    // Draft-save: outbound payload should KEEP the requiresHumanReview flag
    // (only submit triggers the purge).
    await page.evaluate(({ msg, origin }) => {
      const r = /** @type {HTMLIFrameElement | null} */ (document.getElementById('r'));
      if (r && r.contentWindow) {
        r.contentWindow.postMessage(msg, origin);
      }
    }, {
      msg: { type: 'host.requestSaveDraft', protocolVersion: 1, requestId: saveRequestId },
      origin: 'http://127.0.0.1:8080',
    });
    await page.waitForFunction(({ requestId }) => {
      // @ts-ignore
      return (window.__received || []).some((m) => m.type === 'renderer.draftSaved' && m.requestId === requestId);
    }, { requestId: saveRequestId });
    const draftMsg = /** @type {any} */ (await page.evaluate(({ requestId }) => {
      // @ts-ignore
      return (window.__received || []).find((m) => m.type === 'renderer.draftSaved' && m.requestId === requestId);
    }, { requestId: saveRequestId }));
    expect(draftMsg.data.sections[0].fields[0].requiresHumanReview).toBe(true);

    // Acknowledge the review flag so submit is allowed to proceed.
    // The review badge unhides when count > 0; clicking it clears the
    // flag in state.formData (sets it to false, not deleted).
    await iframe.locator('#confirm-all-button').click();

    await page.evaluate(({ msg, origin }) => {
      const r = /** @type {HTMLIFrameElement | null} */ (document.getElementById('r'));
      if (r && r.contentWindow) {
        r.contentWindow.postMessage(msg, origin);
      }
    }, {
      msg: { type: 'host.requestSubmit', protocolVersion: 1, requestId: submitRequestId },
      origin: 'http://127.0.0.1:8080',
    });
    await page.waitForFunction(({ requestId }) => {
      // @ts-ignore
      return (window.__received || []).some((m) => m.type === 'renderer.submitted' && m.requestId === requestId);
    }, { requestId: submitRequestId });
    const submittedMsg = /** @type {any} */ (await page.evaluate(({ requestId }) => {
      // @ts-ignore
      return (window.__received || []).find((m) => m.type === 'renderer.submitted' && m.requestId === requestId);
    }, { requestId: submitRequestId }));
    // Purge happened — the property must be absent (not just false).
    const submittedField = submittedMsg.data.sections[0].fields[0];
    expect(submittedField.fieldId).toBe('name');
    expect(submittedField.value).toBe('Pat Doe');
    expect(Object.prototype.hasOwnProperty.call(submittedField, 'requiresHumanReview')).toBe(false);
  });
});

test.describe('postMessage contract: pre-handshake protocol-version mismatch', () => {
  test('Pre-handshake host.hello with the wrong protocolVersion gets renderer.error and does not bind', async ({ page }) => {
    await page.route('**/__test-host-prehs.html', async (route) => {
      await route.fulfill({
        status: 200, contentType: 'text/html',
        body: `<!doctype html><html><body>
          <iframe id="r" src="/index.html?embedded=1"
                  style="width:100%;height:200px;border:none;"></iframe>
        </body></html>`,
      });
    });
    await page.goto('/__test-host-prehs.html');
    await page.evaluate(() => {
      // @ts-ignore
      window.__received = [];
      window.addEventListener('message', (event) => {
        const iframe = /** @type {HTMLIFrameElement | null} */ (document.getElementById('r'));
        if (iframe && event.source === iframe.contentWindow) {
          // @ts-ignore
          window.__received.push(event.data);
        }
      });
    });
    await page.frameLocator('#r').locator('#app-name-heading').waitFor();

    // First, send a wrong-version host.hello. The renderer must reply
    // once with renderer.error and must NOT bind.
    await page.evaluate(() => {
      const r = /** @type {HTMLIFrameElement | null} */ (document.getElementById('r'));
      if (r && r.contentWindow) {
        r.contentWindow.postMessage(
          { type: 'host.hello', protocolVersion: 99 },
          'http://127.0.0.1:8080'
        );
      }
    });

    await page.waitForFunction(() => {
      // @ts-ignore
      return (window.__received || []).some((m) => m.type === 'renderer.error');
    });

    const messages = /** @type {any[]} */ (await page.evaluate(() => {
      // @ts-ignore
      return window.__received || [];
    }));
    const errors = messages.filter((m) => m.type === 'renderer.error');
    expect(errors).toHaveLength(1);
    expect(errors[0].code).toBe('PROTOCOL_VERSION_MISMATCH');
    expect(errors[0].protocolVersion).toBe(1);
    expect(messages.some((m) => m.type === 'renderer.ready')).toBe(false);

    // Now send a correctly-versioned host.hello. Binding should still
    // succeed — the prior wrong-version attempt did not poison state.
    await page.evaluate(() => {
      const r = /** @type {HTMLIFrameElement | null} */ (document.getElementById('r'));
      if (r && r.contentWindow) {
        r.contentWindow.postMessage(
          { type: 'host.hello', protocolVersion: 1 },
          'http://127.0.0.1:8080'
        );
      }
    });
    await page.waitForFunction(() => {
      // @ts-ignore
      return (window.__received || []).some((m) => m.type === 'renderer.ready');
    });
  });
});

test.describe('postMessage contract: cross-origin negative case', () => {
  // http-server (npx http-server) binds 0.0.0.0 by default, so the
  // same content is reachable at both 127.0.0.1:8080 and
  // localhost:8080. Playwright treats those as separate origins. We
  // host the test page at localhost:8080 and the renderer iframe
  // at 127.0.0.1:8080 so the bound (source, origin) is the localhost
  // tuple; an "attacker" iframe at 127.0.0.1:8080 (same as renderer)
  // then tries to send post-handshake commands and must be ignored
  // by the renderer's bound-origin check.
  test('Post-handshake messages from a non-bound origin are ignored', async ({ page }) => {
    // Topology: host page + renderer iframe stay at the default origin
    // (http://127.0.0.1:8080). An "attacker" iframe is served at
    // http://localhost:8080 (same web server, different origin). The
    // attacker fires a host.loadForm; the renderer's bound origin is
    // 127.0.0.1, so the message must be ignored.
    await page.route('**/__test-attacker.html', async (route) => {
      await route.fulfill({
        status: 200, contentType: 'text/html',
        body: `<!doctype html><html><body><script>
          window.addEventListener('message', function (event) {
            var data = event.data;
            if (!data || data.command !== 'attack') return;
            try {
              var top = window.top;
              if (!top) return;
              var renderer = top.frames[0];
              if (renderer) {
                renderer.postMessage(
                  { type: 'host.loadForm', protocolVersion: 1,
                    requestId: 'attacker-load',
                    definition: { formTitle: 'PWN', sections: [] } },
                  '*'
                );
              }
            } catch (_) { /* cross-origin access blocked is fine */ }
          });
        </script></body></html>`,
      });
    });
    await page.route('**/__test-host-xorigin.html', async (route) => {
      await route.fulfill({
        status: 200, contentType: 'text/html',
        body: `<!doctype html><html><body>
          <iframe id="r" src="/index.html?embedded=1"
                  style="width:100%;height:300px;border:none;"></iframe>
          <iframe id="att" src="http://localhost:8080/__test-attacker.html"
                  style="width:100%;height:40px;border:none;"></iframe>
        </body></html>`,
      });
    });

    await page.goto('/__test-host-xorigin.html');
    await page.frameLocator('#r').locator('#app-name-heading').waitFor();
    await page.evaluate(() => {
      // @ts-ignore
      window.__received = [];
      window.addEventListener('message', (event) => {
        const iframe = /** @type {HTMLIFrameElement | null} */ (document.getElementById('r'));
        if (iframe && event.source === iframe.contentWindow) {
          // @ts-ignore
          window.__received.push(event.data);
        }
      });
    });

    // Normal handshake from window.parent. Bound origin becomes
    // http://127.0.0.1:8080.
    await page.evaluate(() => {
      const r = /** @type {HTMLIFrameElement | null} */ (document.getElementById('r'));
      if (r && r.contentWindow) {
        r.contentWindow.postMessage(
          { type: 'host.hello', protocolVersion: 1 },
          'http://127.0.0.1:8080'
        );
      }
    });
    await page.waitForFunction(() => {
      // @ts-ignore
      return (window.__received || []).some((m) => m.type === 'renderer.ready');
    });
    const before = /** @type {number} */ (await page.evaluate(() => {
      // @ts-ignore
      return (window.__received || []).length;
    }));

    // The attacker iframe is at http://localhost:8080. Trigger it to
    // post a host.loadForm at the renderer. event.origin from the
    // renderer's side will be http://localhost:8080, NOT the bound
    // http://127.0.0.1:8080 — so the message must be dropped on the
    // origin half of the bound-channel check.
    await page.evaluate(() => {
      const att = /** @type {HTMLIFrameElement | null} */ (document.getElementById('att'));
      if (att && att.contentWindow) {
        att.contentWindow.postMessage({ command: 'attack' }, '*');
      }
    });

    await page.waitForTimeout(400);
    const messages = /** @type {any[]} */ (await page.evaluate(() => {
      // @ts-ignore
      return window.__received || [];
    }));
    const reactionToAttack = messages.filter((m) =>
      m && m.requestId === 'attacker-load'
    );
    expect(reactionToAttack).toEqual([]);
    expect(messages.length).toBe(before);
  });
});

test.describe('postMessage contract: draft restore round-trip', () => {
  /**
   * @param {import('@playwright/test').Page} page
   */
  async function rtSetup(page) {
    await page.route('**/__test-host-rt.html', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'text/html',
        body: `<!doctype html><html><body>
          <iframe id="r" src="/index.html?embedded=1"
                  style="width:100%;height:500px;border:none;"></iframe>
        </body></html>`,
      });
    });
    await page.goto('/__test-host-rt.html');
    await page.evaluate(() => {
      // @ts-ignore
      window.__received = [];
      window.addEventListener('message', (event) => {
        const iframe = /** @type {HTMLIFrameElement | null} */ (document.getElementById('r'));
        if (iframe && event.source === iframe.contentWindow) {
          // @ts-ignore
          window.__received.push(event.data);
        }
      });
    });
    await page.frameLocator('#r').locator('#app-name-heading').waitFor();
  }

  /**
   * @param {import('@playwright/test').Page} page
   * @param {object} msg
   */
  async function send(page, msg) {
    await page.evaluate(({ msg, origin }) => {
      const r = /** @type {HTMLIFrameElement | null} */ (document.getElementById('r'));
      if (r && r.contentWindow) {
        r.contentWindow.postMessage(msg, origin);
      }
    }, { msg, origin: 'http://127.0.0.1:8080' });
  }

  /**
   * @param {import('@playwright/test').Page} page
   * @param {string} type
   * @param {string} requestId
   */
  async function waitFor(page, type, requestId) {
    await page.waitForFunction(({ type, requestId }) => {
      // @ts-ignore
      return (window.__received || []).some((m) => m.type === type && m.requestId === requestId);
    }, { type, requestId });
    return page.evaluate(({ type, requestId }) => {
      // @ts-ignore
      return (window.__received || []).find((m) => m.type === type && m.requestId === requestId);
    }, { type, requestId });
  }

  test('A draft survives a load → save → reload round-trip without losing field runtime state', async ({ page }) => {
    // This proves the spec wording: "draftData = full form data JSON".
    // The bug being guarded against is overlayPlainFields() in
    // mergeDefinitionAndDraft losing field-level runtime state on
    // re-load. The example state used here is `requiresHumanReview`.
    await rtSetup(page);
    const iframe = page.frameLocator('#r');

    const definition = {
      formTitle: 'Round-Trip Test Form',
      formVersion: '1.0',
      status: 'in-progress',
      configuration: { activeTabs: {} },
      sections: [{
        sectionId: 'main',
        sectionTitle: 'Main',
        sectionType: 'standard',
        fields: [{
          fieldId: 'name',
          fieldLabel: 'Name',
          fieldType: 'text',
          required: true,
          value: 'Pat Doe',
          requiresHumanReview: true,
        }],
      }],
    };

    const r1 = randomUUID(), r2 = randomUUID(), r3 = randomUUID(), r4 = randomUUID();

    await send(page, { type: 'host.hello', protocolVersion: 1 });
    await page.waitForFunction(() => {
      // @ts-ignore
      return (window.__received || []).some((m) => m.type === 'renderer.ready');
    });

    // Initial load with the flagged field.
    await send(page, { type: 'host.loadForm', protocolVersion: 1, requestId: r1, definition });
    await waitFor(page, 'renderer.formLoaded', r1);
    // The review badge should be visible because the field is flagged.
    await expect(iframe.locator('#review-badge')).toBeVisible();

    // Save the draft and capture the emitted payload.
    await send(page, { type: 'host.requestSaveDraft', protocolVersion: 1, requestId: r2 });
    const firstSave = /** @type {any} */ (await waitFor(page, 'renderer.draftSaved', r2));
    expect(firstSave.data.sections[0].fields[0].requiresHumanReview).toBe(true);

    // Re-load with the SAME definition but pass the saved data as
    // draftData. This is the resume-a-draft scenario form-portal
    // will exercise once integration begins.
    await send(page, {
      type: 'host.loadForm', protocolVersion: 1,
      requestId: r3, definition, draftData: firstSave.data,
    });
    await waitFor(page, 'renderer.formLoaded', r3);
    // The review badge MUST still be visible — the flag survived the
    // round-trip. Before the fix, overlayPlainFields only copied
    // `value` and dropped `requiresHumanReview`, so the badge hid.
    await expect(iframe.locator('#review-badge')).toBeVisible();

    // And a second save-draft should emit the same flagged state.
    await send(page, { type: 'host.requestSaveDraft', protocolVersion: 1, requestId: r4 });
    const secondSave = /** @type {any} */ (await waitFor(page, 'renderer.draftSaved', r4));
    expect(secondSave.data.sections[0].fields[0].requiresHumanReview).toBe(true);
    expect(secondSave.data.sections[0].fields[0].value).toBe('Pat Doe');
  });
});

test.describe('postMessage contract: handshake-time toolbar suppression', () => {
  // Separate describe block because this fixture intentionally omits
  // `?embedded=1`. The test asserts that the handshake itself is what
  // hides the toolbar, not the URL hint.
  test.beforeEach(async ({ page }) => {
    await page.route('**/__test-host-no-hint.html', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'text/html',
        body: `<!doctype html><html><body>
          <iframe id="r" src="/index.html"
                  style="width:100%;height:600px;border:none;"></iframe>
        </body></html>`,
      });
    });
  });

  test('Toolbar is visible before handshake and hidden after handshake', async ({ page }) => {
    await page.goto('/__test-host-no-hint.html');
    await page.evaluate(() => {
      // @ts-ignore
      window.__received = [];
      window.addEventListener('message', (event) => {
        const iframe = /** @type {HTMLIFrameElement | null} */ (document.getElementById('r'));
        if (iframe && event.source === iframe.contentWindow) {
          // @ts-ignore
          window.__received.push(event.data);
        }
      });
    });
    const iframe = page.frameLocator('#r');
    await iframe.locator('#app-name-heading').waitFor();

    // Before handshake: toolbar is visible (the standalone path).
    await expect(iframe.locator('#open-button')).toBeVisible();

    // Now send hello — this should trigger the handshake-time hide.
    await page.evaluate(({ msg, origin }) => {
      const ifr = /** @type {HTMLIFrameElement | null} */ (document.getElementById('r'));
      if (ifr && ifr.contentWindow) {
        ifr.contentWindow.postMessage(msg, origin);
      }
    }, { msg: { type: 'host.hello', protocolVersion: 1 }, origin: 'http://127.0.0.1:8080' });

    await page.waitForFunction(() => {
      // @ts-ignore
      return (window.__received || []).some((m) => m.type === 'renderer.ready');
    });

    await expect(iframe.locator('#open-button')).toBeHidden();
    await expect(iframe.locator('#save-button')).toBeHidden();
    await expect(iframe.locator('#mark-complete-button')).toHaveCount(1);
    await expect(iframe.locator('#mark-complete-button')).toBeHidden();
  });
});
