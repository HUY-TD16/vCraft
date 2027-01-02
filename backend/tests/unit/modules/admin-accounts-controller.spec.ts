import { describe, expect, it, vi, beforeEach } from 'vitest';
import { AdminAccountsController } from '../../../src/modules/identity/adapters/http/controllers/admin-accounts.controller';
import { IdentityService } from '../../../src/modules/identity/application/services/identity.service';
import type { AuthenticatedActor } from '../../../src/common/application/types/contract-types';
import { HttpResult } from '../../../src/common/http/interceptors/response-envelope.interceptor';

describe('AdminAccountsController', () => {
  let controller: AdminAccountsController;
  let identityService: Partial<IdentityService>;

  const adminActor: AuthenticatedActor = {
    accountId: '99',
    role: 'admin',
    workshopId: null,
    authVersion: 1,
    sessionId: 'admin-sess',
    sessionLevel: 'normal',
  };

  beforeEach(() => {
    identityService = {
      listAccounts: vi.fn(),
      resetPassword: vi.fn(),
    };
    controller = new AdminAccountsController(identityService as IdentityService);
  });

  describe('GET /admin/accounts', () => {
    it('delegates to identityService.listAccounts and returns paginated summaries', async () => {
      const query = { search: 'artisan', role: 'artisan' as const, page: 1, limit: 20 };
      const expected = HttpResult.paginated(
        [
          {
            id: '2005',
            username: 'artisan_quang_vinh',
            display_name: null,
            role: 'artisan' as const,
            workshop_id: '305',
          },
        ],
        1,
        query,
      );
      (identityService.listAccounts as any).mockResolvedValueOnce(expected);

      const result = await controller.listAccounts(adminActor, query);
      expect(result).toEqual(expected);
      expect(identityService.listAccounts).toHaveBeenCalledWith(adminActor, query);
    });
  });

  describe('POST /admin/accounts/:id/reset-password', () => {
    it('delegates to identityService.resetPassword and returns reset result', async () => {
      const dto = {
        admin_current_password: 'AdminPassword123!',
        reason: 'Chủ hộ mất quyền truy cập thiết bị cũ',
        verification_evidence: 'Biên bản xác minh giấy tờ hộ kinh doanh',
      };
      const expected = {
        account_id: '2005',
        temporary_password: 'NewTempPassword16!',
        expires_at: '2026-11-22T10:00:00.000Z',
        note: 'Mật khẩu tạm chỉ hiển thị MỘT LẦN DUY NHẤT. Hãy bàn giao an toàn ngoài hệ thống.',
      };
      (identityService.resetPassword as any).mockResolvedValueOnce(expected);

      const result = await controller.resetPassword(adminActor, { id: '2005' }, dto);
      expect(result).toEqual(expected);
      expect(identityService.resetPassword).toHaveBeenCalledWith(adminActor, '2005', dto, undefined);
    });
  });
});
