import type { IMediaContract } from '../../../media/public/contracts/media.contract';
import type { ITraceabilityContract } from '../../../traceability/public/contracts/traceability.contract';

export const MEDIA_CONTRACT_RESOLVER = Symbol('CATALOG_MEDIA_CONTRACT_RESOLVER');
export const TRACEABILITY_CONTRACT_RESOLVER = Symbol('CATALOG_TRACEABILITY_CONTRACT_RESOLVER');

export interface IMediaContractResolver {
  get(): IMediaContract;
}

export interface ITraceabilityContractResolver {
  get(): ITraceabilityContract;
}
