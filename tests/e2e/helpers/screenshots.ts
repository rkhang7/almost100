import fs from 'node:fs';
import path from 'node:path';
import type { Page, TestInfo } from '@playwright/test';

export function isMobileProject(testInfo: TestInfo): boolean {
  return testInfo.project.name.startsWith('mobile');
}

export function getScreenshotPrefix(testInfo: TestInfo): 'desktop' | 'mobile' {
  return isMobileProject(testInfo) ? 'mobile' : 'desktop';
}

export async function saveScreenshotFile(
  page: Page,
  directory: string,
  fileName: string,
  options: { fullPage?: boolean } = {},
): Promise<string> {
  const resolvedDir = path.isAbsolute(directory)
    ? directory
    : path.resolve(process.cwd(), directory);
  fs.mkdirSync(resolvedDir, { recursive: true });
  const normalizedName = fileName.endsWith('.png') ? fileName : `${fileName}.png`;
  const filePath = path.join(resolvedDir, normalizedName);
  await page.screenshot({
    path: filePath,
    fullPage: options.fullPage ?? true,
    animations: 'disabled',
  });
  return filePath;
}

export async function savePrefixedScreenshotFile(
  page: Page,
  testInfo: TestInfo,
  directory: string,
  name: string,
  options: { fullPage?: boolean } = {},
): Promise<string> {
  return saveScreenshotFile(
    page,
    directory,
    `${getScreenshotPrefix(testInfo)}-${name}`,
    options,
  );
}
