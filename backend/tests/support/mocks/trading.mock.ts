import type { ITradingContract } from '../../../src/modules/trading/public/contracts/trading.contract';
import type {
  AcceptanceDto,
  AcceptanceOperationDto,
} from '../../../src/modules/trading/public/dtos/acceptance.dto';
import type { Id } from '../../../src/common/application/types/contract-types';
import { unconfigured } from './unconfigured';

export class MockTradingContract implements ITradingContract {
  readonly findAcceptanceReplay = unconfigured<
    ITradingContract['findAcceptanceReplay']
  >('ITradingContract.findAcceptanceReplay');
  readonly prepareAcceptance = unconfigured<
    ITradingContract['prepareAcceptance']
  >('ITradingContract.prepareAcceptance');
  readonly accept = unconfigured<ITradingContract['accept']>(
    'ITradingContract.accept',
  );
  readonly prepareSendRequest = unconfigured<
    NonNullable<ITradingContract['prepareSendRequest']>
  >('ITradingContract.prepareSendRequest');
  readonly commitSendRequest = unconfigured<
    NonNullable<ITradingContract['commitSendRequest']>
  >('ITradingContract.commitSendRequest');
  readonly prepareLinkBatches = unconfigured<
    NonNullable<ITradingContract['prepareLinkBatches']>
  >('ITradingContract.prepareLinkBatches');
  readonly commitLinkBatches = unconfigured<
    NonNullable<ITradingContract['commitLinkBatches']>
  >('ITradingContract.commitLinkBatches');
  readonly executeIdempotent = unconfigured<
    NonNullable<ITradingContract['executeIdempotent']>
  >('ITradingContract.executeIdempotent');

  givenPreparedWorkshops(...workshopIds: Id[]): this {
    this.prepareAcceptance.mockResolvedValue({ workshopIds: [...workshopIds] });
    return this;
  }

  givenReplay(
    replay: { data: AcceptanceDto; operation: AcceptanceOperationDto } | null,
  ): this {
    this.findAcceptanceReplay.mockResolvedValue(replay);
    return this;
  }

  givenAcceptSuccess(result: {
    data: AcceptanceDto;
    operation: AcceptanceOperationDto;
  }): this {
    this.accept.mockResolvedValue(result);
    return this;
  }
}
