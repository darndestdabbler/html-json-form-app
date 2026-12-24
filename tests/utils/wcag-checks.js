// @ts-check
// Helpers for the WCAG 2.1 checks axe-core does not make. Each measurement
// runs in the page and returns plain data, so a spec can print exactly what
// failed.
//
// Public API:
//   SAMPLES                          every renderer/samples/*.form.json name, sorted
//   openSample(page, name)           opens a sample through Open Form, as a person does
//   horizontalOverflow(page)         { page, scrollers } — sideways scroll of the page or any container
//   cutOffControls(page)             visible controls cut off by the viewport or a clipping ancestor
//   applyTextSpacing(page)           applies the four SC 1.4.12 spacing values to every element
//   clippedText(page)                elements whose text is cut off by an overflow-clipping box
//   overlappingText(page)            pairs of text boxes that overlap

const fs = require('fs');
const path = require('path');

const SAMPLES_DIR = path.resolve(__dirname, '..', '..', 'renderer', 'samples');
const SAMPLES = fs.readdirSync(SAMPLES_DIR).filter((name) => name.endsWith('.form.json')).sort();

const CONTROL_SELECTOR = 'input:not([type="hidden"]), select, textarea, button, [contenteditable="true"], [role="textbox"], a[href]';

async function openSample(page, name) {
  await page.addInitScript(() => {
    delete window.showOpenFilePicker;
    delete window.showSaveFilePicker;
  });
  await page.goto('/index.html');
  const chooserPromise = page.waitForEvent('filechooser');
  await page.locator('#open-button').click();
  const chooser = await chooserPromise;
  await chooser.setFiles(path.join(SAMPLES_DIR, name));
  await page.locator('#empty-state').waitFor({ state: 'hidden' });
}

// SC 1.4.10: content reflows without scrolling in two dimensions. The page
// must not scroll sideways, and neither may any container: body clips its
// own overflow, so a too-wide child shows up as a sideways scroller inside it.
async function horizontalOverflow(page) {
  return page.evaluate(() => {
    const root = document.documentElement;
    const pageOverflow = Math.max(root.scrollWidth, document.body.scrollWidth) - root.clientWidth;
    const scrollers = [];
    for (const el of document.querySelectorAll('body *')) {
      if (el.matches('input, select, textarea, [contenteditable="true"], pre, code, table')) continue;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      if (!['auto', 'scroll'].includes(cs.overflowX)) continue;
      const excess = el.scrollWidth - el.clientWidth;
      if (excess > 1) {
        scrollers.push({ element: describe(el), excess });
      }
    }
    return { page: Math.max(0, pageOverflow), scrollers };

    function describe(el) {
      return `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''}${typeof el.className === 'string' && el.className ? `.${el.className.trim().split(/\s+/).join('.')}` : ''}`;
    }
  });
}

// SC 1.4.10 / 1.4.4: no visible control is cut off, either by the viewport's
// width or by an ancestor that clips its overflow.
async function cutOffControls(page, selector = CONTROL_SELECTOR) {
  return page.evaluate((controlSelector) => {
    const viewportWidth = document.documentElement.clientWidth;
    const found = [];
    for (const el of document.querySelectorAll(controlSelector)) {
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === 'hidden') continue;
      // Visually hidden helpers (1px clipped boxes) are not presented.
      if (rect.width <= 1 && rect.height <= 1) continue;
      if (rect.left < -1 || rect.right > viewportWidth + 1) {
        found.push({ element: describe(el), reason: `outside the viewport (${Math.round(rect.left)}..${Math.round(rect.right)} of ${viewportWidth})` });
        continue;
      }
      for (let anc = el.parentElement; anc && anc !== document.body; anc = anc.parentElement) {
        const acs = getComputedStyle(anc);
        if (acs.overflowX === 'visible') continue;
        const ar = anc.getBoundingClientRect();
        // A scroller that scrolls vertically only is fine; sideways is checked
        // by horizontalOverflow. Here: a box that hides what sticks out.
        if (['hidden', 'clip'].includes(acs.overflowX) && (rect.left < ar.left - 1 || rect.right > ar.right + 1)) {
          found.push({ element: describe(el), reason: `cut off by ${describe(anc)}` });
          break;
        }
      }
    }
    return found;

    function describe(el) {
      const label = el.getAttribute('aria-label') || el.id || (el.textContent || '').trim().slice(0, 30);
      return `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''} "${label}"`;
    }
  }, selector);
}

// SC 1.4.12: the four text-spacing values, applied as a user stylesheet would.
async function applyTextSpacing(page) {
  await page.addStyleTag({
    content: `
      * {
        line-height: 1.5 !important;
        letter-spacing: 0.12em !important;
        word-spacing: 0.16em !important;
      }
      p {
        margin-bottom: 2em !important;
      }
    `,
  });
}

// SC 1.4.12: no text is lost. A box that clips its overflow (hidden or clip,
// or an ellipsis) and holds more text than it shows has lost content.
async function clippedText(page) {
  return page.evaluate(() => {
    const found = [];
    for (const el of document.querySelectorAll('body *')) {
      if (el.matches('input, select, textarea, option, script, style')) continue;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 1 || rect.height <= 1) continue;
      const text = (el.textContent || '').trim();
      if (!text) continue;
      const clipsX = ['hidden', 'clip'].includes(cs.overflowX) || cs.textOverflow === 'ellipsis';
      const clipsY = ['hidden', 'clip'].includes(cs.overflowY);
      const lostX = clipsX && el.scrollWidth > el.clientWidth + 1;
      const lostY = clipsY && el.scrollHeight > el.clientHeight + 1;
      if (lostX || lostY) {
        found.push({
          element: `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''}${typeof el.className === 'string' && el.className ? `.${el.className.trim().split(/\s+/).join('.')}` : ''}`,
          text: text.slice(0, 60),
          lost: `${lostX ? `width ${el.scrollWidth}>${el.clientWidth} ` : ''}${lostY ? `height ${el.scrollHeight}>${el.clientHeight}` : ''}`.trim(),
        });
      }
    }
    return found;
  });
}

// SC 1.4.12: no text overlaps other text. Every visible text node's line
// boxes are compared; two that share more than a sliver of area overlap.
async function overlappingText(page) {
  return page.evaluate(() => {
    const boxes = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!(node.textContent || '').trim()) return NodeFilter.FILTER_REJECT;
        const parent = node.parentElement;
        if (!parent || parent.closest('script, style, option, select, [hidden]')) return NodeFilter.FILTER_REJECT;
        const cs = getComputedStyle(parent);
        if (cs.visibility === 'hidden' || cs.opacity === '0') return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    let node;
    while ((node = walker.nextNode())) {
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const r of range.getClientRects()) {
        // Visually hidden text (a 1px clipped box) is not presented.
        if (r.width < 2 || r.height < 2) continue;
        boxes.push({ text: node.textContent.trim().slice(0, 40), left: r.left, right: r.right, top: r.top, bottom: r.bottom });
      }
    }
    const found = [];
    const SLIVER = 2;
    for (let i = 0; i < boxes.length; i += 1) {
      for (let j = i + 1; j < boxes.length; j += 1) {
        const a = boxes[i];
        const b = boxes[j];
        const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
        const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (w > SLIVER && h > SLIVER) {
          found.push(`"${a.text}" overlaps "${b.text}"`);
        }
      }
    }
    return found;
  });
}

// Starts keyboard navigation from the top of the page: focusing the body moves
// the browser's sequential-navigation starting point there (a blur alone
// leaves it on the control last used, such as Open Form).
async function focusTopOfPage(page) {
  await page.evaluate(() => {
    window.scrollTo(0, 0);
    document.body.setAttribute('tabindex', '-1');
    document.body.focus();
    document.body.removeAttribute('tabindex');
  });
}

// Whether this browser puts links on Tab, tried on a link added as the first
// thing on the page and then removed. Safari's default leaves links off, and
// WebKit's builds differ by platform.
async function browserTabsToLinks(page) {
  await page.evaluate(() => {
    const link = document.createElement('a');
    link.id = 'tab-probe-link';
    link.href = '#';
    link.textContent = 'Tab probe';
    document.body.prepend(link);
  });
  await focusTopOfPage(page);
  await page.keyboard.press('Tab');
  return page.evaluate(() => {
    const link = document.getElementById('tab-probe-link');
    const reached = document.activeElement === link;
    link.remove();
    return reached;
  });
}

// SC 2.1.1, 2.1.2, 2.4.3: pressing Tab from the top of the page reaches every
// visible, enabled control in document order and leaves each one.
//
// The controls expected are every visible, enabled element in the tab order
// (tabIndex >= 0), in document order; a radio group is one stop, as the
// browser makes it. A control that keeps focus for more presses than any
// native control has inner parts (a date-time input's segments) is a trap.
// Stops at elements that are not controls (a scroll container the browser
// makes focusable) are allowed and not counted.
const MAX_PRESSES_ON_ONE_CONTROL = 8;
//
// Where the browser leaves links off Tab, links are not expected stops; each
// is returned in `links` with its tabIndex, so a link taken out of the tab
// order is still caught.
async function keyboardWalk(page) {
  const tabsToLinks = await browserTabsToLinks(page);
  const { keys: expected, links } = await page.evaluate((tabsToLinks) => {
    const interactiveRoles = ['button', 'link', 'checkbox', 'radio', 'switch', 'tab', 'textbox', 'combobox', 'listbox', 'slider', 'spinbutton', 'menuitem'];
    // A control made from a role alone (<div role="button">) is a candidate
    // too, with or without a tabindex.
    const selector = ['a[href]', 'button', 'input:not([type="hidden"])', 'select', 'textarea', '[contenteditable="true"]', '[tabindex]',
      ...interactiveRoles.map((role) => `[role="${role}"]`)].join(', ');
    const keys = [];
    const links = [];
    let index = 0;
    for (const el of document.querySelectorAll(selector)) {
      el.removeAttribute('data-kbd-key');
      if (el.disabled || el.closest('[inert]')) continue;
      // A control is expected to be reached even if something has taken it
      // out of the tab order (tabindex="-1"): that is the failure to catch.
      // A non-interactive element with tabindex="-1" is a programmatic focus
      // target (a section heading after an unlock), not a tab stop. An
      // unselected tab is reached with the arrow keys from the selected one
      // (the tablist's roving tabindex), so only the selected tab is a stop.
      const role = el.getAttribute('role');
      const interactive = el.matches('a[href], button, input, select, textarea')
        || el.isContentEditable
        || interactiveRoles.includes(role);
      if (el.tabIndex < 0) {
        if (!interactive) continue;
        if (role === 'tab' && el.getAttribute('aria-selected') !== 'true') continue;
      }
      if (el.getClientRects().length === 0 || getComputedStyle(el).visibility === 'hidden') continue;
      // A 1px visually hidden helper (the file input the Open button opens)
      // is not a visible control.
      const box = el.getBoundingClientRect();
      if (box.width <= 1 && box.height <= 1) continue;
      const isRadio = el instanceof HTMLInputElement && el.type === 'radio' && el.name;
      const key = isRadio ? `radio[name="${el.name}"]` : `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''}@${index}`;
      index += 1;
      el.setAttribute('data-kbd-key', key);
      if (!tabsToLinks && el.matches('a[href]')) links.push({ key, tabIndex: el.tabIndex });
      else if (keys[keys.length - 1] !== key) keys.push(key);
    }
    return { keys, links };
  }, tabsToLinks);
  await focusTopOfPage(page);

  const visited = [];
  const traps = [];
  let lastIdentity = null;
  let pressesOnSame = 0;
  const maxPresses = expected.length * 3 + 40;

  for (let press = 0; press < maxPresses; press += 1) {
    await page.keyboard.press('Tab');
    const focus = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body || el === document.documentElement) return { key: null, identity: 'body' };
      const key = el.getAttribute('data-kbd-key');
      return { key, identity: key || `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''}.${el.className}` };
    });

    if (focus.identity === lastIdentity) {
      pressesOnSame += 1;
      if (pressesOnSame >= MAX_PRESSES_ON_ONE_CONTROL) {
        traps.push(focus.identity);
        break;
      }
    } else {
      lastIdentity = focus.identity;
      pressesOnSame = 0;
    }

    if (focus.key && visited[visited.length - 1] !== focus.key) {
      visited.push(focus.key);
    }
    // Done once the last control has been reached and left: focus has
    // wrapped past the page (body) after every expected stop was seen.
    if (focus.identity === 'body' && visited.length >= expected.length) break;
  }

  const unreached = expected.filter((key) => !visited.includes(key));
  return { expected, visited, unreached, traps, links };
}

module.exports = {
  SAMPLES,
  openSample,
  horizontalOverflow,
  cutOffControls,
  applyTextSpacing,
  clippedText,
  overlappingText,
  keyboardWalk,
};
