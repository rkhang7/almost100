import { expect, type Page } from '@playwright/test';

export interface FailedRequestInfo {
  readonly url: string;
  readonly reason: string;
  readonly isNavigationAbort: boolean;
  readonly isSpeculativePrefetchAbort: boolean;
}

export interface ResponseErrorInfo {
  readonly url: string;
  readonly status: number;
}

export interface RuntimeErrorCollector {
  readonly pageErrors: string[];
  readonly consoleErrors: string[];
  readonly consoleWarnings: string[];
  readonly failedRequests: FailedRequestInfo[];
  readonly errorResponses: ResponseErrorInfo[];
  readonly rscResponses: ResponseErrorInfo[];
  readonly cssResponses: ResponseErrorInfo[];
  readonly jsResponses: ResponseErrorInfo[];
  readonly externalRequests: string[];
  assertNoErrors: (contextLabel?: string) => void;
}

const HYDRATION_PATTERN = /hydration|did not match|text content does not match/i;

export function attachRuntimeErrorCollectors(
  page: Page,
  options: { allowedOrigin?: string } = {},
): RuntimeErrorCollector {
  const pageErrors: string[] = [];
  const consoleErrors: string[] = [];
  const consoleWarnings: string[] = [];
  const failedRequests: FailedRequestInfo[] = [];
  const errorResponses: ResponseErrorInfo[] = [];
  const rscResponses: ResponseErrorInfo[] = [];
  const cssResponses: ResponseErrorInfo[] = [];
  const jsResponses: ResponseErrorInfo[] = [];
  const externalRequests: string[] = [];

  page.on('pageerror', (error) => {
    pageErrors.push(error.message);
  });

  page.on('console', (msg) => {
    const type = msg.type();
    const text = msg.text();
    if (type === 'error') {
      consoleErrors.push(text);
    } else if (type === 'warning' && HYDRATION_PATTERN.test(text)) {
      consoleWarnings.push(text);
    }
  });

  page.on('request', (request) => {
    if (!options.allowedOrigin) {
      return;
    }
    const url = request.url();
    if (
      url.startsWith('http://') ||
      url.startsWith('https://')
    ) {
      const origin = new URL(url).origin;
      if (origin !== options.allowedOrigin) {
        externalRequests.push(url);
      }
    }
  });

  page.on('requestfailed', (request) => {
    const reason = request.failure()?.errorText ?? 'unknown';
    const headers = request.headers();
    const isNavigationAbort =
      request.isNavigationRequest() && reason === 'net::ERR_ABORTED';
    const isSpeculativePrefetchAbort =
      reason === 'net::ERR_ABORTED' &&
      headers['next-router-prefetch'] === '1' &&
      headers['rsc'] === '1';
    failedRequests.push({
      url: request.url(),
      reason,
      isNavigationAbort,
      isSpeculativePrefetchAbort,
    });
  });

  page.on('response', (response) => {
    const url = response.url();
    const status = response.status();
    if (status >= 400) {
      errorResponses.push({ url, status });
    }
    let pathname = url;
    try {
      pathname = new URL(url).pathname;
    } catch {
      // Keep raw string fallback
    }
    if (pathname.includes('__next.') && pathname.endsWith('.txt')) {
      rscResponses.push({ url, status });
    } else if (pathname.includes('/_next/static/css/') && pathname.endsWith('.css')) {
      cssResponses.push({ url, status });
    } else if (pathname.includes('/_next/static/') && pathname.endsWith('.js')) {
      jsResponses.push({ url, status });
    }
  });

  return {
    pageErrors,
    consoleErrors,
    consoleWarnings,
    failedRequests,
    errorResponses,
    rscResponses,
    cssResponses,
    jsResponses,
    externalRequests,
    assertNoErrors(contextLabel = 'runtime') {
      const unexpectedFailures = failedRequests.filter(
        (req) => !req.isNavigationAbort && !req.isSpeculativePrefetchAbort,
      );
      expect(
        pageErrors,
        `${contextLabel}: uncaught page errors: ${pageErrors.join(' | ')}`,
      ).toEqual([]);
      expect(
        consoleErrors,
        `${contextLabel}: console errors: ${consoleErrors.join(' | ')}`,
      ).toEqual([]);
      expect(
        consoleWarnings,
        `${contextLabel}: hydration warnings: ${consoleWarnings.join(' | ')}`,
      ).toEqual([]);
      expect(
        unexpectedFailures,
        `${contextLabel}: unexpected failed requests: ${JSON.stringify(unexpectedFailures)}`,
      ).toEqual([]);
      expect(
        errorResponses,
        `${contextLabel}: HTTP >= 400 responses: ${JSON.stringify(errorResponses)}`,
      ).toEqual([]);
      expect(
        externalRequests,
        `${contextLabel}: unexpected external requests: ${JSON.stringify(externalRequests)}`,
      ).toEqual([]);
    },
  };
}
