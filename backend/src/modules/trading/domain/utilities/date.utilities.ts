import {
  InvalidTradingInputError,
  type TradingErrorDetails,
  type TradingInvariantCode,
} from '../errors/trading-domain.errors';

export const ISO_DATETIME_WITH_OFFSET_REGEX =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

export interface ParseTradingInstantOptions {
  readonly requireTimezoneOffset?: boolean;
  readonly invariant?: TradingInvariantCode;
  readonly missingMessage?: string;
}

export function parseTradingInstant(
  raw: unknown,
  field: string = 'timestamp',
  options?: ParseTradingInstantOptions,
): Date {
  const errorMeta: TradingErrorDetails = {
    field,
    ...(options?.invariant ? { invariant: options.invariant } : {}),
  };

  if (raw === undefined || raw === null) {
    throw new InvalidTradingInputError(
      options?.missingMessage ??
        `${field} must be a valid ISO 8601 UTC datetime.`,
      errorMeta,
    );
  }

  if (raw instanceof Date) {
    if (Number.isNaN(raw.getTime())) {
      throw new InvalidTradingInputError(`${field} must be a valid Date.`, errorMeta);
    }
    return new Date(raw.getTime());
  }

  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (
      trimmed.length === 0 ||
      (options?.requireTimezoneOffset &&
        !ISO_DATETIME_WITH_OFFSET_REGEX.test(trimmed))
    ) {
      throw new InvalidTradingInputError(
        options?.requireTimezoneOffset
          ? `${field} must be a valid ISO 8601 datetime with timezone offset or Z.`
          : `${field} must be a valid ISO 8601 UTC datetime.`,
        errorMeta,
      );
    }
    const parsed = new Date(trimmed);
    if (Number.isNaN(parsed.getTime())) {
      throw new InvalidTradingInputError(
        `${field} must be a valid ISO 8601 UTC datetime.`,
        errorMeta,
      );
    }
    return parsed;
  }

  throw new InvalidTradingInputError(
    `${field} must be a valid ISO 8601 UTC datetime.`,
    errorMeta,
  );
}

export function parseNullableTradingInstant(
  raw: Date | string | null | undefined,
  field: string,
): Date | null | undefined {
  if (raw === undefined) {
    return undefined;
  }
  if (raw === null) {
    return null;
  }
  return parseTradingInstant(raw, field);
}
