import { describe, expect, it } from 'vitest';
import fixtures from '../../src/mocks/fixtures.json';
import {
  API_ERROR_MESSAGES,
  DEFAULT_ERROR_MESSAGE,
  getErrorMessage,
} from '../../src/lib/error-messages';

describe('error-messages', () => {
  it('covers every error code present in contract fixtures.json', () => {
    const fixtureErrorCodes = new Set<string>();

    for (const item of fixtures) {
      const body = item.response.body;
      if (body && typeof body === 'object' && 'code' in body && typeof body.code === 'string') {
        fixtureErrorCodes.add(body.code);
      }
    }

    expect(fixtureErrorCodes.size).toBeGreaterThan(0);

    const missingCodes = Array.from(fixtureErrorCodes).filter(
      (code) => !(code in API_ERROR_MESSAGES),
    );
    expect(missingCodes).toEqual([]);

    for (const code of fixtureErrorCodes) {
      expect(getErrorMessage(code).trim().length).toBeGreaterThan(0);
    }
  });

  it('falls back safely for unknown or missing error codes', () => {
    expect(getErrorMessage(undefined)).toBe(DEFAULT_ERROR_MESSAGE);
    expect(getErrorMessage('UNKNOWN_FUTURE_CODE')).toBe(DEFAULT_ERROR_MESSAGE);
  });
});
