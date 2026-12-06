import type { IMediaContract } from '../../../media/public/contracts/media.contract';
import type { IWorkshopContract } from '../../../workshops/public/contracts/workshop.contract';

export const MEDIA_CONTRACT_RESOLVER = Symbol('MEDIA_CONTRACT_RESOLVER');
export const WORKSHOP_CONTRACT_RESOLVER = Symbol('WORKSHOP_CONTRACT_RESOLVER');

export interface IMediaContractResolver {
  get(): IMediaContract;
}

export interface IWorkshopContractResolver {
  get(): IWorkshopContract;
}
