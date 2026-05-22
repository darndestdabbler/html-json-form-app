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
    await expect(iframe.locator('#print-button')).toBeHidden();
    await expect(iframe.locator('#export-archive-button')).toBeHidden();
    await expect(iframe.locator('#footer-save-button')).toBeHidden();
    await expect(iframe.locator('#footer-submit-button')).toBeHidden();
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
});
