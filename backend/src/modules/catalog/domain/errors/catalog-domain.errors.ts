import {
  BusinessRuleException,
  type BusinessRuleCode,
  type BusinessRuleDetails,
} from '../../../../common/domain/errors/business-rule.exception';

export type CatalogDomainErrorCode = Extract<
  BusinessRuleCode,
  'INVALID_INPUT' | 'INVALID_STATE' | 'RESOURCE_IN_USE'
>;

export class CatalogDomainError extends BusinessRuleException {
  constructor(
    code: CatalogDomainErrorCode,
    message: string = code,
    details: BusinessRuleDetails = {},
  ) {
    super(code, message, details);
  }
}

export class InvalidCatalogInputError extends CatalogDomainError {
  constructor(message: string, details: BusinessRuleDetails = {}) {
    super('INVALID_INPUT', message, details);
  }
}

export class InvalidCatalogStateError extends CatalogDomainError {
  constructor(message: string, details: BusinessRuleDetails = {}) {
    super('INVALID_STATE', message, details);
  }
}

export class CatalogResourceInUseError extends CatalogDomainError {
  constructor(entity: 'Category' | 'Product') {
    super('RESOURCE_IN_USE', `${entity} is still referenced and cannot be deleted.`, {
      entity,
    });
  }
}
