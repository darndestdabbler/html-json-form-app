// @ts-check
const { test, expect } = require('@playwright/test');
const { AxeBuilder } = require('@axe-core/playwright');
const { expectFocusIndicatorContrast } = require('./utils/focus-contrast');
const { horizontalOverflow, cutOffControls, applyTextSpacing, clippedText, overlappingText } = require('./utils/wcag-checks');
const SAMPLE = require('../renderer/samples/walkthrough.form.json');

// The slide show over a walkthrough, and the questions that open it at a step.

const STEPS = SAMPLE.sections[0].fields[0].steps || [];
const LAST = STEPS.length - 1;
/** The one step that is a recording, which is the last. */
const RECORDING = STEPS.findIndex((step) => step.video);
const SAMPLE_URL = '/index.html?sample=samples/walkthrough.form.json';
const PLAY_MS = 5000;

const slideShow = (page) => page.locator('#slide-show');
const control = (page, name) => slideShow(page).getByRole('button', { name, exact: true });
const imageButton = (page, index) => page.locator('.walkthrough-step').nth(index).getByRole('button');
const viewButton = (page) => page.getByRole('button', { name: 'View as slide show' });

/** Waits until the slide show is at the step, counted from 0. */
async function expectStep(page, index) {
  await expect(page.locator('#slide-show-title')).toHaveText(`Step ${index + 1} of ${STEPS.length} ${STEPS[index].title}`);
}

async function openSample(page) {
  await page.goto(SAMPLE_URL);
  await expect(viewButton(page)).toBeVisible();
}

/** Serves a changed copy of the sample in its place. */
async function serveChanged(page, change) {
  const form = structuredClone(SAMPLE);
  change(form);
  await page.route('**/samples/walkthrough.form.json', (route) => route.fulfill({ json: form }));
}

test.describe('slide show', () => {
  test('opens from a step\'s image at that step, with its image or recording and caption', async ({ page }) => {
    await openSample(page);
    for (const [index, { image, video, caption }] of STEPS.entries()) {
      await imageButton(page, index).click();
      await expect(page.getByRole('dialog', { name: `Step ${index + 1} of ${STEPS.length}` })).toBeVisible();
      await expectStep(page, index);
      if (video) await expect(slideShow(page).locator('video')).toBeVisible();
      else await expect(slideShow(page).getByRole('img', { name: image.alt, exact: true })).toBeVisible();
      if (video) await expect(page.locator('#slide-show-description')).toHaveText(video.description, { useInnerText: true });
      else await expect(page.locator('#slide-show-description')).toBeHidden();
      if (caption) await expect(page.locator('#slide-show-caption')).toHaveText(caption);
      else await expect(page.locator('#slide-show-caption')).toBeHidden();
      await control(page, 'Close').click();
      await expect(slideShow(page)).toBeHidden();
    }
  });

  test('View as slide show opens it at the first step, and Previous and Next move it', async ({ page }) => {
    await openSample(page);
    await viewButton(page).click();
    await expectStep(page, 0);
    await expect(control(page, 'Previous')).toHaveAttribute('aria-disabled', 'true');

    for (let index = 1; index <= LAST; index += 1) {
      await control(page, 'Next').click();
      await expectStep(page, index);
    }
    await expect(control(page, 'Next')).toHaveAttribute('aria-disabled', 'true');
    await control(page, 'Previous').click();
    await expectStep(page, LAST - 1);
    await expect(control(page, 'Next')).toHaveAttribute('aria-disabled', 'false');
  });

  test('Left, Right, Home and End move it, stop at either end, and Escape closes it', async ({ page }) => {
    await openSample(page);
    await viewButton(page).click();
    for (const [key, index] of /** @type {const} */ ([
      ['ArrowLeft', 0], ['ArrowRight', 1], ['ArrowRight', 2], ['ArrowLeft', 1],
      ['End', LAST], ['ArrowRight', LAST], ['Home', 0],
    ])) {
      await page.keyboard.press(key);
      await expectStep(page, index);
    }

    // A click on the image leaves focus on no control; the keys still work.
    await page.locator('#slide-show-image').click();
    await page.keyboard.press('ArrowRight');
    await expectStep(page, 1);

    await page.keyboard.press('Escape');
    await expect(slideShow(page)).toBeHidden();
  });

  test('focus moves in, never reaches the page behind, and returns to what opened it', async ({ page }) => {
    await openSample(page);
    for (const opener of [viewButton(page), imageButton(page, 2)]) {
      for (const close of [() => page.keyboard.press('Escape'), () => control(page, 'Close').click()]) {
        await opener.click();
        await expect(control(page, 'Next')).toBeFocused();
        await close();
        await expect(slideShow(page)).toBeHidden();
        await expect(opener).toBeFocused();
      }
    }

    // Tab goes round the buttons in order. Between rounds it may pass through
    // the browser's own controls, which the page sees as the body.
    await viewButton(page).click();
    const visited = [];
    for (let press = 0; press < 16; press += 1) {
      await page.keyboard.press('Tab');
      const stop = await page.evaluate(() => {
        const el = /** @type {Element} */ (document.activeElement);
        if (el === document.body) return null;
        if (!el.closest('#slide-show')) return `outside: ${el.outerHTML.slice(0, 80)}`;
        return el.tagName === 'BUTTON' ? el.id : null;
      });
      if (stop && visited[visited.length - 1] !== stop) visited.push(stop);
    }
    const order = await slideShow(page).locator('button:visible').evaluateAll((buttons) => buttons.map((el) => el.id));
    const first = order.indexOf('slide-show-next') + 1;
    const expected = visited.map((_, index) => order[(first + index) % order.length]);
    expect(visited.length).toBeGreaterThan(order.length);
    expect(visited).toEqual(expected);
  });

  test('the step\'s number and title are a polite live region, read whole', async ({ page }) => {
    await openSample(page);
    await viewButton(page).click();
    const title = page.locator('#slide-show-title');
    await expect(title).toHaveAttribute('aria-live', 'polite');
    await expect(title).toHaveAttribute('aria-atomic', 'true');
  });

  test('an image that cannot be shown has its alt and a message, and no button in the page', async ({ page }) => {
    await serveChanged(page, (form) => { form.sections[0].fields[0].steps[0].image.src = 'http://refused.example/one.png'; });
    await openSample(page);
    await expect(imageButton(page, 0)).toHaveCount(0);
    await viewButton(page).click();
    await expect(slideShow(page)).toContainText(STEPS[0].image.alt);
    await expect(slideShow(page)).toContainText('This image was not loaded');
  });

  test('neither the slide show nor the button that opens it prints', async ({ page }) => {
    await openSample(page);
    await viewButton(page).click();
    await page.emulateMedia({ media: 'print' });
    await expect(slideShow(page)).toBeHidden();
    await expect(page.locator('.walkthrough-view')).toBeHidden();
    await expect(page.locator('.walkthrough-image').first()).toBeVisible();
  });
});

test.describe('slide show: Play', () => {
  test('never starts by itself; moves on, says it is playing, and stops at the last step', async ({ page }) => {
    await page.clock.install();
    await openSample(page);
    await viewButton(page).click();
    await page.clock.runFor(PLAY_MS * 2);
    await expectStep(page, 0);

    await control(page, 'Play').click();
    await expect(control(page, 'Pause')).toBeVisible();
    for (let index = 1; index <= LAST; index += 1) {
      await page.clock.runFor(PLAY_MS);
      await expectStep(page, index);
    }
    await expect(control(page, 'Play')).toBeVisible();
    await page.clock.runFor(PLAY_MS * 2);
    await expectStep(page, LAST);

    // Play at the last step starts again from the first.
    await control(page, 'Play').click();
    await expectStep(page, 0);
  });

  test('is paused by Pause, Previous, Next, each key and Close', async ({ page }) => {
    await page.clock.install();
    await openSample(page);
    for (const [pause, index] of /** @type {[() => Promise<void>, number][]} */ ([
      [() => control(page, 'Pause').click(), 1],
      [() => control(page, 'Previous').click(), 0],
      [() => control(page, 'Next').click(), 2],
      [() => page.keyboard.press('ArrowLeft'), 0],
      [() => page.keyboard.press('ArrowRight'), 2],
      [() => page.keyboard.press('Home'), 0],
      [() => page.keyboard.press('End'), LAST],
    ])) {
      await imageButton(page, 1).click();
      await control(page, 'Play').click();
      await pause();
      await expect(control(page, 'Play')).toBeVisible();
      await page.clock.runFor(PLAY_MS * 2);
      await expectStep(page, index);
      await control(page, 'Close').click();
    }

    await imageButton(page, 1).click();
    await control(page, 'Play').click();
    await control(page, 'Close').click();
    await viewButton(page).click();
    await expect(control(page, 'Play')).toBeVisible();
    await page.clock.runFor(PLAY_MS * 2);
    await expectStep(page, 0);
  });

  test('a step fades in, and does not for a person who asks for reduced motion', async ({ page }) => {
    await openSample(page);
    await viewButton(page).click();
    const image = page.locator('#slide-show-image > *');
    await expect(image).toHaveCSS('animation-name', 'slide-show-step');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(image).toHaveCSS('animation-name', 'none');
  });
});

test.describe('slide show: a recording', () => {
  const player = (page) => slideShow(page).locator('video');
  const isPaused = (video) => video.evaluate((/** @type {HTMLVideoElement} */ el) => el.paused);

  /** Starts the recording. Each engine draws its own play button, out of a test's reach. */
  const start = (video) => video.evaluate((/** @type {HTMLVideoElement} */ el) => { el.play().catch(() => {}); });

  /** Puts the recording second, so that there are steps on both sides of it. */
  const recordingSecond = (form) => {
    const { steps } = form.sections[0].fields[0];
    steps.splice(1, 0, ...steps.splice(RECORDING, 1));
  };
  const expectNumber = (page, number) => expect(page.locator('#slide-show-title')).toContainText(`Step ${number} of ${STEPS.length}`);

  test('has the browser\'s controls, does not start by itself, plays, and is paused on leaving the step', async ({ page }) => {
    await serveChanged(page, recordingSecond);
    await openSample(page);
    for (const leave of [
      () => control(page, 'Next').click(),
      () => control(page, 'Previous').click(),
      () => page.keyboard.press('End'),
      () => control(page, 'Close').click(),
      () => page.keyboard.press('Escape'),
    ]) {
      await imageButton(page, 1).click();
      await expectNumber(page, 2);
      await expect(player(page)).toHaveAttribute('controls');
      await expect(player(page)).toHaveAttribute('preload', 'metadata');
      expect(await player(page).getAttribute('autoplay')).toBe(null);
      const video = await player(page).elementHandle();
      await page.waitForTimeout(300);
      expect(await isPaused(video)).toBe(true);

      await start(video);
      await expect.poll(() => video?.evaluate((/** @type {any} */ el) => !el.paused && el.currentTime > 0)).toBe(true);
      await leave();
      await expect.poll(() => isPaused(video)).toBe(true);
      if (await slideShow(page).isVisible()) await control(page, 'Close').click();
    }
  });

  test('Play stops at it until the person moves on', async ({ page }) => {
    await page.clock.install();
    await serveChanged(page, recordingSecond);
    await openSample(page);
    await viewButton(page).click();
    await control(page, 'Play').click();
    await page.clock.runFor(PLAY_MS);
    await expectNumber(page, 2);
    await expect(control(page, 'Play')).toBeVisible();
    expect(await isPaused(player(page))).toBe(true);
    await page.clock.runFor(PLAY_MS * 2);
    await expectNumber(page, 2);

    // Play again moves on at once, and keeps playing.
    await control(page, 'Play').click();
    await expectNumber(page, 3);
    await expect(control(page, 'Pause')).toBeVisible();
    await page.clock.runFor(PLAY_MS);
    await expectNumber(page, 4);
  });

  test('keeps the arrow, Home and End keys while it has focus', async ({ page }) => {
    await serveChanged(page, recordingSecond);
    await openSample(page);
    await imageButton(page, 1).click();
    for (const key of ['ArrowLeft', 'ArrowRight', 'Home', 'End']) {
      await player(page).press(key);
      await expectNumber(page, 2);
    }
    await control(page, 'Next').focus();
    await page.keyboard.press('ArrowRight');
    await expectNumber(page, 3);
  });

  test('that is refused or fails to load has its poster, its description and a message', async ({ page }) => {
    const { video } = STEPS[RECORDING];
    const requested = [];
    page.on('request', (request) => requested.push(request.url()));
    for (const [src, message] of [
      ['data:video/webm;base64,GkXfow==', 'This recording was not loaded: its address is not one a form may use.'],
      ['samples/media/no-such-recording.webm', 'This recording could not be loaded.'],
    ]) {
      await page.unrouteAll();
      await serveChanged(page, (form) => { form.sections[0].fields[0].steps[RECORDING].video.src = src; });
      await openSample(page);
      await viewButton(page).click();
      await page.keyboard.press('End');
      await expect(slideShow(page)).toContainText(message);
      await expect(slideShow(page).getByRole('img', { name: video?.poster.alt, exact: true })).toBeVisible();
      await expect(page.locator('#slide-show-description')).toBeVisible();
      await expect(player(page)).toHaveCount(0);
    }
    expect(requested.filter((url) => url.startsWith('data:video'))).toEqual([]);
  });

  test('has a captions track where the form names one, and none for a refused address', async ({ page }) => {
    for (const [src, tracks, crossOrigin] of /** @type {const} */ ([
      ['samples/media/captions.vtt', 1, null],
      ['https://captions.example/captions.vtt', 1, 'anonymous'],
      ['data:text/vtt,WEBVTT', 0, null],
    ])) {
      await page.unrouteAll();
      await page.route('**/captions.vtt', (route) => route.fulfill({
        contentType: 'text/vtt',
        headers: { 'access-control-allow-origin': '*' },
        body: 'WEBVTT\n\n00:00.000 --> 00:05.000\nApproved.\n',
      }));
      await serveChanged(page, (form) => { form.sections[0].fields[0].steps[RECORDING].video.captions = { src, language: 'en' }; });
      await openSample(page);
      await imageButton(page, RECORDING).click();
      const track = player(page).locator('track[kind="captions"][srclang="en"]');
      await expect(track, src).toHaveCount(tracks);
      expect(await player(page).getAttribute('crossorigin'), src).toBe(crossOrigin);
      // Playwright's WebKit on Windows decodes no recording, and a player with
      // nothing decoded reads no captions.
      const isDecoded = await player(page).evaluate((/** @type {HTMLVideoElement} */ el) => el.readyState > 0 || Promise.race([
        new Promise((resolve) => { el.addEventListener('loadedmetadata', () => resolve(true)); }),
        new Promise((resolve) => { setTimeout(() => resolve(false), 3000); }),
      ]));
      if (tracks && isDecoded) {
        // As the player's captions menu does: WebKit leaves captions off until
        // the person, or their system's settings, turns them on.
        await track.evaluate((/** @type {HTMLTrackElement} */ el) => { el.track.mode = 'showing'; });
        await expect.poll(() => track.evaluate((/** @type {HTMLTrackElement} */ el) => el.track.cues?.length), src).toBe(1);
      }
    }
  });
});

test.describe('slide show: Full screen', () => {
  test('fills the screen and leaves it, and Close leaves it too', async ({ page }) => {
    await openSample(page);
    const isFull = () => page.evaluate(() => document.fullscreenElement !== null);
    await viewButton(page).click();
    await control(page, 'Full screen').click();
    await expect(control(page, 'Exit full screen')).toBeVisible();
    expect(await isFull()).toBe(true);
    await page.keyboard.press('ArrowRight');
    await expectStep(page, 1);
    await control(page, 'Exit full screen').click();
    await expect(control(page, 'Full screen')).toBeVisible();
    expect(await isFull()).toBe(false);

    await control(page, 'Full screen').click();
    await expect(control(page, 'Exit full screen')).toBeVisible();
    await control(page, 'Close').click();
    await expect(slideShow(page)).toBeHidden();
    await expect.poll(isFull).toBe(false);
  });

  // localhost and 127.0.0.1 are two origins, so the frame needs the host's leave.
  for (const [allow, count] of /** @type {const} */ ([['', 0], ['allow="fullscreen"', 1]])) {
    test(`in another origin's frame ${allow || 'without leave'}, the button is ${count ? 'shown' : 'absent'}`, async ({ page, baseURL }) => {
      await page.goto(`${baseURL}/index.html`.replace('127.0.0.1', 'localhost'));
      await page.evaluate((html) => { document.body.innerHTML = html; },
        `<iframe id="r" width="1000" height="700" src="${baseURL}${SAMPLE_URL}" ${allow}></iframe>`);
      const frame = page.frameLocator('#r');
      await frame.getByRole('button', { name: 'View as slide show' }).click();
      await expect(frame.getByRole('button', { name: 'Close' })).toBeVisible();
      await expect(frame.getByRole('button', { name: 'Full screen' })).toHaveCount(count);
    });
  }
});

test.describe('aboutStep', () => {
  const asked = SAMPLE.sections[0].fields.filter((field) => field.aboutStep);

  test('a button beside the question names the step and opens the slide show there', async ({ page }) => {
    await openSample(page);
    expect(asked).toHaveLength(2);
    for (const { fieldId, aboutStep } of asked) {
      const index = STEPS.findIndex(({ stepId }) => stepId === aboutStep?.stepId);
      const button = page.locator(`[data-field-id="${fieldId}"]`)
        .getByRole('button', { name: `See step ${index + 1}: ${STEPS[index].title}`, exact: true });
      await button.click();
      await expectStep(page, index);
      await page.keyboard.press('Escape');
      await expect(button).toBeFocused();
    }
  });

  test('one that names no walkthrough, or no step of it, shows no button, and the form opens', async ({ page }) => {
    await serveChanged(page, (form) => {
      const fields = form.sections[0].fields.filter((field) => field.aboutStep);
      fields[0].aboutStep.stepId = 'no-such-step';
      fields[1].aboutStep.fieldId = 'flow-is-right';
    });
    await openSample(page);
    for (const { fieldId, fieldLabel } of asked) {
      const field = page.locator(`[data-field-id="${fieldId}"]`);
      await expect(field).toContainText(fieldLabel);
      await expect(field.locator('button')).toHaveCount(0);
    }
  });

  test('one whose walkthrough is hidden by a rule shows its button only while the walkthrough shows', async ({ page }) => {
    await serveChanged(page, (form) => {
      form.sections[0].fields[0].visibleWhen = { fieldId: 'flow-is-right', operator: 'equals', value: 'yes' };
    });
    await page.goto(SAMPLE_URL);
    const button = page.getByRole('button', { name: /^See step 2/ });
    await expect(page.getByRole('radio', { name: 'Yes, as shown' })).toBeVisible();
    await expect(button).toHaveCount(0);
    await page.getByRole('radio', { name: 'Yes, as shown' }).check();
    await expect(button).toBeVisible();
    await page.getByRole('radio', { name: 'No, something should change' }).check();
    await expect(button).toHaveCount(0);
  });

  test('one whose walkthrough is behind an access code shows no button until it is unlocked', async ({ page }) => {
    const gate = require('../renderer/samples/access-coded-sample.form.json').accessCode;
    await serveChanged(page, (form) => {
      const [section] = form.sections;
      const [flow, ...questions] = section.fields;
      form.accessCode = { ...gate, lockedSections: ['flow'] };
      form.sections = [
        { ...section, fields: questions },
        { sectionId: 'flow', sectionTitle: 'Flow', sectionType: 'standard', fields: [flow] },
      ];
    });
    await page.goto(SAMPLE_URL);
    await expect(page.locator('#access-code-gate')).toBeVisible();
    await expect(page.locator('[data-field-id="flow-is-right"]')).toBeVisible();
    await expect(page.locator('.field-about-step')).toHaveCount(0);

    // The code tests/access-code-gate.spec.js uses.
    await page.locator('#access-code-input').fill('b3a8c5f6-2d7e-4f1a-9b0c-5e2d8a1f3b04');
    await page.locator('#access-code-unlock-button').click();
    await page.getByRole('button', { name: /^See step 2/ }).click();
    await expectStep(page, 1);
  });
});

test.describe('open slide show: WCAG checks', () => {
  const viewports = { desktop: { width: 1280, height: 800 }, narrow: { width: 320, height: 500 } };
  const cases = Object.entries(viewports).flatMap(([name, viewport]) => [
    { name, viewport, index: 1 },
    { name: `${name}, a recording`, viewport, index: RECORDING },
  ]);
  for (const { name, viewport, index } of cases) {
    test(`contrast, focus indicator, reflow and text spacing — ${name}`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await openSample(page);
      await imageButton(page, index).click();

      // video-caption asks a person whether a recording with no captions has
      // speech in it. The sample's has no sound.
      const results = await new AxeBuilder({ page }).include('#slide-show').disableRules(['video-caption'])
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      expect(results.violations).toEqual([]);
      expect(results.incomplete).toEqual([]);

      const buttons = slideShow(page).locator('button:visible');
      expect(await buttons.count()).toBeGreaterThanOrEqual(4);
      for (const button of await buttons.all()) await expectFocusIndicatorContrast(page, button);

      expect(await horizontalOverflow(page)).toEqual({ page: 0, scrollers: [] });
      expect(await cutOffControls(page, '#slide-show button')).toEqual([]);

      await applyTextSpacing(page);
      expect(await clippedText(page)).toEqual([]);
      expect(await cutOffControls(page, '#slide-show button')).toEqual([]);
      // The page behind is covered, so its text overlaps nothing a person sees.
      await page.addStyleTag({ content: '.topbar, .workspace { visibility: hidden; }' });
      expect(await overlappingText(page)).toEqual([]);
    });
  }
});
