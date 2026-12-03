import { PAGINATION } from '../../../../common/application/types/pagination';
import { BusinessRuleException } from '../../../../common/domain/errors/business-rule.exception';

export function normalizeTraceabilityPagination(page?: number, limit?: number): {
  readonly page: number;
  readonly limit: number;
} {
  const normalizedPage = page ?? PAGINATION.defaultPage;
  const normalizedLimit = limit ?? PAGINATION.defaultLimit;
  if (
    !Number.isSafeInteger(normalizedPage) || normalizedPage < 1 ||
    !Number.isSafeInteger(normalizedLimit) || normalizedLimit < 1 ||
    normalizedLimit > PAGINATION.maxLimit
  ) {
    throw new BusinessRuleException('INVALID_INPUT', 'Invalid pagination parameters.', {
      field: 'page,limit',
    });
  }
  return { page: normalizedPage, limit: normalizedLimit };
}
