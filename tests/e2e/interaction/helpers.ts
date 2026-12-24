import path from 'node:path';
import { expect, type Locator, type Page, type TestInfo } from '@playwright/test';
import { assertTouchTargetSize, getRequiredBox } from '../helpers/responsive';
import { savePrefixedScreenshotFile, saveScreenshotFile } from '../helpers/screenshots';

export const P4021_SCREENSHOT_DIR = path.resolve(
  process.cwd(),
  'docs/screenshots/p4-02-1',
);

export const PRIMARY_BG = 'rgb(100, 52, 220)';
export const PRIMARY_TEXT = 'rgb(255, 255, 255)';
export const SECONDARY_BG = 'rgb(255, 255, 255)';
export const SECONDARY_TEXT = 'rgb(35, 26, 66)';
export const FOCUS_OUTLINE_COLOR = 'rgb(41, 112, 239)';

export const RESPONSIVE_VIEWPORTS_P4021 = [
  { name: '320x568', width: 320, height: 568 },
  { name: '390x844', width: 390, height: 844 },
  { name: '768x1024', width: 768, height: 1024 },
  { name: '1366x768', width: 1366, height: 768 },
  { name: '1920x1080', width: 1920, height: 1080 },
] as const;

export interface ButtonPresentation {
  readonly backgroundColor: string;
  readonly color: string;
  readonly borderColor: string;
  readonly boxShadow: string;
  readonly width: number;
  readonly height: number;
}

export async function saveP4021Screenshot(
  page: Page,
  testInfo: TestInfo,
  name: string,
  options: { fullPage?: boolean } = {},
): Promise<string> {
  return savePrefixedScreenshotFile(page, testInfo, P4021_SCREENSHOT_DIR, name, {
    fullPage: options.fullPage ?? true,
  });
}

export async function saveP4021ViewportScreenshot(
  page: Page,
  fileName: string,
  options: { fullPage?: boolean } = {},
): Promise<string> {
  return saveScreenshotFile(page, P4021_SCREENSHOT_DIR, fileName, {
    fullPage: options.fullPage ?? true,
  });
}

export async function getButtonPresentation(
  locator: Locator,
  label: string,
): Promise<ButtonPresentation> {
  const box = await getRequiredBox(locator, label);
  const styles = await locator.evaluate((el) => {
    const cs = window.getComputedStyle(el);
    return {
      backgroundColor: cs.backgroundColor,
      color: cs.color,
      borderColor: cs.borderColor,
      boxShadow: cs.boxShadow,
    };
  });
  return {
    ...styles,
    width: box.width,
    height: box.height,
  };
}

export async function assertSecondaryCancelPresentation(
  cancelBtn: Locator,
  label: string,
  primaryBtn?: Locator,
): Promise<void> {
  const cancelStyle = await getButtonPresentation(cancelBtn, label);
  expect(cancelStyle.backgroundColor, `${label} background`).toBe(SECONDARY_BG);
  expect(cancelStyle.backgroundColor, `${label} must not be primary purple`).not.toBe(
    PRIMARY_BG,
  );
  expect(cancelStyle.color, `${label} text color`).toBe(SECONDARY_TEXT);
  assertTouchTargetSize(
    { x: 0, y: 0, width: cancelStyle.width, height: cancelStyle.height },
    label,
  );

  if (primaryBtn) {
    const primaryStyle = await getButtonPresentation(primaryBtn, `${label}-primary`);
    expect(primaryStyle.backgroundColor).toBe(PRIMARY_BG);
    expect(primaryStyle.color).toBe(PRIMARY_TEXT);
    expect(cancelStyle.backgroundColor).not.toBe(primaryStyle.backgroundColor);
  }
}

export async function assertPrimaryActionPresentation(
  primaryBtn: Locator,
  label: string,
): Promise<void> {
  const style = await getButtonPresentation(primaryBtn, label);
  expect(style.backgroundColor, `${label} background`).toBe(PRIMARY_BG);
  expect(style.color, `${label} text color`).toBe(PRIMARY_TEXT);
  assertTouchTargetSize(
    { x: 0, y: 0, width: style.width, height: style.height },
    label,
  );
}

export async function tabToLocator(
  page: Page,
  target: Locator,
  label: string,
  maxTabs = 25,
): Promise<void> {
  await expect(target, `${label} should be visible before Tab`).toBeVisible();
  for (let i = 0; i < maxTabs; i += 1) {
    const isTargetFocused = await target.evaluate(
      (el) => document.activeElement === el,
    );
    if (isTargetFocused) {
      await expect(target).toBeFocused();
      return;
    }
    await page.keyboard.press('Tab');
  }
  await expect(target, `${label} should receive keyboard Tab focus`).toBeFocused();
}

export async function assertVisibleFocusIndicator(
  locator: Locator,
  label: string,
): Promise<void> {
  await expect(locator, `${label} should be focused`).toBeFocused();
  const focusInfo = await locator.evaluate((el) => {
    const cs = window.getComputedStyle(el);
    return {
      matchesFocusVisible: el.matches(':focus-visible'),
      outlineStyle: cs.outlineStyle,
      outlineWidth: Number.parseFloat(cs.outlineWidth),
      outlineColor: cs.outlineColor,
    };
  });
  expect(focusInfo.matchesFocusVisible, `${label} :focus-visible`).toBe(true);
  expect(focusInfo.outlineStyle, `${label} outline style`).not.toBe('none');
  expect(focusInfo.outlineWidth, `${label} outline width`).toBeGreaterThanOrEqual(3);
  expect(focusInfo.outlineColor, `${label} outline color`).toBe(
    FOCUS_OUTLINE_COLOR,
  );
}
