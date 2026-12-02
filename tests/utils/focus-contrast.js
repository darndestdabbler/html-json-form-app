// @ts-check
// Focus-visibility contrast helper. Measures the focus indicator (outline or
// box-shadow ring) for a focused interactive element and reports its WCAG 2.1
// SC 1.4.11 contrast ratio against the element's effective background.
//
// Public API:
//   measureFocusIndicatorContrast(page, locator) -> { contrast, indicatorColor, backgroundColor, indicatorKind, indicatorWidth }
//   expectFocusIndicatorContrast(page, locator, { minContrast = 3 } = {}) -> Promise<void>
//
// The helper is intentionally outline-first because the renderer's focus
// styles use `outline` with `outline-offset`. If a focus ring switches to
// `box-shadow`, the same `outline-color` read returns `rgba(0,0,0,0)` with
// width 0; the helper then inspects the computed `box-shadow` and uses the
// outermost shadow's color as the indicator color.

const { expect } = require('@playwright/test');

function srgbChannelToLinear(channel) {
  const c = channel / 255;
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function relativeLuminance([r, g, b]) {
  return (
    0.2126 * srgbChannelToLinear(r)
    + 0.7152 * srgbChannelToLinear(g)
    + 0.0722 * srgbChannelToLinear(b)
  );
}

function contrastRatio(rgbA, rgbB) {
  const lumA = relativeLuminance(rgbA);
  const lumB = relativeLuminance(rgbB);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

function parseCssColor(cssColor) {
  if (!cssColor) {
    return null;
  }
  const m = cssColor.match(/rgba?\(([^)]+)\)/i);
  if (!m) {
    return null;
  }
  const parts = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
  const r = Number.isFinite(parts[0]) ? parts[0] : 0;
  const g = Number.isFinite(parts[1]) ? parts[1] : 0;
  const b = Number.isFinite(parts[2]) ? parts[2] : 0;
  const a = parts.length === 4 && Number.isFinite(parts[3]) ? parts[3] : 1;
  return [r, g, b, a];
}

function composite([fr, fg, fb, fa], [br, bg, bb]) {
  return [
    Math.round(fr * fa + br * (1 - fa)),
    Math.round(fg * fa + bg * (1 - fa)),
    Math.round(fb * fa + bb * (1 - fa)),
  ];
}

function pxToNumber(px) {
  const n = parseFloat(px);
  return Number.isFinite(n) ? n : 0;
}

// Returns the outermost box-shadow color when present, otherwise null.
// Box-shadow shorthand: "color offset-x offset-y blur spread", possibly
// multi-valued (comma-separated). We take the LAST shadow declared (CSS
// renders later shadows underneath earlier ones, but the outermost visible
// ring is typically the first declaration; for contrast purposes, the first
// shadow against background is what the user perceives).
function firstBoxShadowColor(boxShadow) {
  if (!boxShadow || boxShadow === 'none') {
    return null;
  }
  // Match rgb()/rgba() before the offsets.
  const m = boxShadow.match(/rgba?\([^)]+\)/i);
  return m ? m[0] : null;
}

async function readFocusIndicatorComputedStyle(page, locator) {
  // Engage Chromium's :focus-visible heuristic. Programmatic `.focus()` alone
  // does NOT set :focus-visible in Chromium — the pseudo-class only matches
  // when the most recent input modality is keyboard. Pressing Tab once on the
  // page first puts the agent in keyboard-input mode so a subsequent
  // `locator.focus()` engages :focus-visible styles. Without this, the
  // helper would consistently see an empty outline on focus-visible-only
  // rings (which is what this renderer uses).
  await page.keyboard.press('Tab');
  await locator.focus();
  const elementHandle = await locator.elementHandle();
  if (!elementHandle) {
    throw new Error('readFocusIndicatorComputedStyle: locator did not resolve');
  }

  return elementHandle.evaluate((el) => {
    const cs = window.getComputedStyle(el);
    const outline = {
      color: cs.outlineColor,
      width: cs.outlineWidth,
      style: cs.outlineStyle,
    };
    const boxShadow = cs.boxShadow;

    // Walk ancestors to find the first sufficiently-opaque background-color.
    // Stop at <html> to avoid running off the tree.
    const backgrounds = [];
    let current = el;
    let opaqueBackground = null;
    while (current) {
      const bg = window.getComputedStyle(current).backgroundColor;
      backgrounds.push({ tag: current.tagName, id: current.id || null, bg });
      const m = bg.match(/rgba?\(([^)]+)\)/i);
      if (m) {
        const parts = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
        const alpha = parts.length === 4 ? parts[3] : 1;
        if (alpha >= 0.95) {
          opaqueBackground = bg;
          break;
        }
      }
      current = current.parentElement;
    }
    // Fall back to white if no opaque background was found anywhere.
    if (!opaqueBackground) {
      opaqueBackground = 'rgb(255, 255, 255)';
    }

    return {
      outline,
      boxShadow,
      backgrounds,
      opaqueBackground,
      tagName: el.tagName,
      id: el.id || null,
      className: el.className || null,
    };
  });
}

async function measureFocusIndicatorContrast(page, locator) {
  const info = await readFocusIndicatorComputedStyle(page, locator);
  const backgroundRgba = parseCssColor(info.opaqueBackground) || [255, 255, 255, 1];
  const backgroundRgb = [backgroundRgba[0], backgroundRgba[1], backgroundRgba[2]];

  const outlineWidthPx = pxToNumber(info.outline.width);
  const hasOutline = outlineWidthPx > 0 && info.outline.style !== 'none';

  let indicatorColorString = null;
  let indicatorKind = 'none';
  let indicatorWidth = 0;

  if (hasOutline) {
    indicatorColorString = info.outline.color;
    indicatorKind = 'outline';
    indicatorWidth = outlineWidthPx;
  } else {
    const shadowColor = firstBoxShadowColor(info.boxShadow);
    if (shadowColor) {
      indicatorColorString = shadowColor;
      indicatorKind = 'box-shadow';
      // We do not parse blur/spread; report 0 width so callers see the kind.
      indicatorWidth = 0;
    }
  }

  if (!indicatorColorString) {
    return {
      contrast: 0,
      indicatorColor: null,
      backgroundColor: info.opaqueBackground,
      indicatorKind: 'none',
      indicatorWidth: 0,
      element: {
        tagName: info.tagName,
        id: info.id,
        className: info.className,
      },
    };
  }

  const indicatorRgba = parseCssColor(indicatorColorString);
  if (!indicatorRgba) {
    return {
      contrast: 0,
      indicatorColor: indicatorColorString,
      backgroundColor: info.opaqueBackground,
      indicatorKind,
      indicatorWidth,
      element: {
        tagName: info.tagName,
        id: info.id,
        className: info.className,
      },
    };
  }

  const compositedIndicator = composite(indicatorRgba, backgroundRgb);
  const contrast = contrastRatio(compositedIndicator, backgroundRgb);

  return {
    contrast,
    indicatorColor: indicatorColorString,
    indicatorColorComposited: `rgb(${compositedIndicator.join(', ')})`,
    backgroundColor: info.opaqueBackground,
    indicatorKind,
    indicatorWidth,
    element: {
      tagName: info.tagName,
      id: info.id,
      className: info.className,
    },
  };
}

async function expectFocusIndicatorContrast(page, locator, options = {}) {
  const minContrast = options.minContrast ?? 3;
  const result = await measureFocusIndicatorContrast(page, locator);
  const elementLabel = result.element.id
    ? `#${result.element.id}`
    : `<${result.element.tagName.toLowerCase()}${result.element.className ? ` class="${result.element.className}"` : ''}>`;

  if (result.indicatorKind === 'none') {
    throw new Error(
      `Focus indicator missing on ${elementLabel}: no outline and no box-shadow. WCAG 2.1 SC 1.4.11 requires a visible non-text indicator.`,
    );
  }

  const message =
    `Focus indicator on ${elementLabel} measured ${result.contrast.toFixed(2)}:1 contrast `
    + `(indicator=${result.indicatorKind} ${result.indicatorColor} composited=${result.indicatorColorComposited} vs background=${result.backgroundColor}); `
    + `WCAG 2.1 SC 1.4.11 requires at least ${minContrast}:1.`;

  expect(result.contrast, message).toBeGreaterThanOrEqual(minContrast);
  return result;
}

module.exports = {
  measureFocusIndicatorContrast,
  expectFocusIndicatorContrast,
  // Exported for unit-style verification if a future test wants to validate
  // the math without going through Playwright.
  _internal: {
    relativeLuminance,
    contrastRatio,
    parseCssColor,
    composite,
  },
};
