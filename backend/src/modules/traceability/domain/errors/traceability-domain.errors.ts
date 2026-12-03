import {
  BusinessRuleException,
  type BusinessRuleCode,
  type BusinessRuleDetails,
} from '../../../../common/domain/errors/business-rule.exception';

export type TraceabilityDomainErrorCode = Extract<
  BusinessRuleCode,
  'INVALID_INPUT' | 'INVALID_STATE' | 'RESOURCE_IN_USE' | 'RESOURCE_NOT_FOUND'
>;

export class TraceabilityDomainError extends BusinessRuleException {
  constructor(
    code: TraceabilityDomainErrorCode,
    message: string = code,
    details: BusinessRuleDetails = {},
  ) {
    super(code, message, details);
  }
}

export class InvalidTraceabilityInputError extends TraceabilityDomainError {
  constructor(message: string, details: BusinessRuleDetails = {}) {
    super('INVALID_INPUT', message, details);
  }
}

export class InvalidTraceabilityStateError extends TraceabilityDomainError {
  constructor(message: string, details: BusinessRuleDetails = {}) {
    super('INVALID_STATE', message, details);
  }
}
