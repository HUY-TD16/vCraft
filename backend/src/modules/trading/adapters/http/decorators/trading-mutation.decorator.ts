import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import {
  InvalidTradingInputError,
  TRADING_INVARIANTS,
} from '../../../domain';
import { validateUuidV4 } from '../../../domain/utilities';

export function extractIdempotencyKeyFromRequest(req: Request): string {
  const rawHeader =
    req.headers?.['x-idempotency-key'] ??
    (typeof req.get === 'function' ? req.get('x-idempotency-key') : undefined);
  const headerVal = Array.isArray(rawHeader) ? rawHeader[0] : rawHeader;

  if (
    typeof headerVal !== 'string' ||
    !validateUuidV4(headerVal, { trim: true })
  ) {
    throw new InvalidTradingInputError(
      'Header X-Idempotency-Key must be a valid UUID v4.',
      {
        field: 'X-Idempotency-Key',
        invariant: TRADING_INVARIANTS.INV_05_CONCURRENCY_AND_IDEMPOTENCY,
      },
    );
  }

  return headerVal.trim().toLowerCase();
}

/**
 * Parameter decorator extracting and validating the X-Idempotency-Key UUID v4 header.
 */
export const IdempotencyKey = createParamDecorator(
  (_data: unknown, context: ExecutionContext): string => {
    const req = context.switchToHttp().getRequest<Request>();
    return extractIdempotencyKeyFromRequest(req);
  },
);
