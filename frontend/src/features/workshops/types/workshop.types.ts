export type WorkshopStatus = 'active' | 'suspended';

export interface WorkshopImage {
  readonly id: string;
  readonly thumbnail_url: string;
  readonly display_url: string;
}

export interface WorkshopCertificate {
  readonly id: string;
  readonly name: string;
  readonly image: WorkshopImage;
}

export interface PublicWorkshopSummary {
  readonly id: string;
  readonly name: string;
  readonly address: string;
  readonly avatar_url: string | null;
  readonly latitude: number | null;
  readonly longitude: number | null;
  readonly accepting_visitors: boolean;
}

export interface PublicWorkshopDetail extends PublicWorkshopSummary {
  readonly story: string;
  readonly images: readonly WorkshopImage[];
  readonly certificates: readonly WorkshopCertificate[];
}

export interface OwnWorkshop extends Omit<PublicWorkshopDetail, 'story' | 'address'> {
  readonly story: string | null;
  readonly address: string | null;
  readonly status: WorkshopStatus;
  readonly is_profile_public: boolean;
  readonly missing_public_fields: readonly string[];
  readonly created_at: string;
  readonly updated_at: string;
}

export interface AdminWorkshopAccount {
  readonly id: string;
  readonly username: string;
  readonly display_name: string | null;
  readonly role: string;
  readonly workshop_id: string | null;
}

export interface AdminWorkshop extends OwnWorkshop {
  readonly account: AdminWorkshopAccount;
}

export interface WorkshopStatusEvent {
  readonly id: string;
  readonly prev_status: string | null;
  readonly new_status: string;
  readonly actor: {
    readonly id: string;
    readonly display_name: string | null;
  };
  readonly reason: string | null;
  readonly created_at: string;
}

export interface AdminAccountSummary {
  readonly id: string;
  readonly username: string;
  readonly display_name: string | null;
  readonly phone: string | null;
  readonly role: 'buyer' | 'artisan';
  readonly is_login_locked: boolean;
  readonly workshop_id: string | null;
  readonly created_at: string;
}

export interface PaginationMeta {
  readonly page: number;
  readonly limit: number;
  readonly total_records: number;
  readonly total_pages: number;
}

export interface ListPublicWorkshopsParams {
  readonly page: number;
  readonly limit: number;
  readonly search?: string;
  readonly accepting_visitors?: boolean;
}

export interface ListAdminWorkshopsParams {
  readonly page: number;
  readonly limit: number;
  readonly search?: string;
  readonly status?: WorkshopStatus;
}

export interface ListAdminAccountsParams {
  readonly page: number;
  readonly limit: number;
  readonly search?: string;
  readonly role?: 'buyer' | 'artisan';
}

export interface UpdateWorkshopProfileInput {
  readonly name: string;
  readonly story?: string | null;
  readonly address?: string | null;
  readonly latitude?: number | null;
  readonly longitude?: number | null;
  readonly avatar_image_id?: string | null;
  readonly image_ids: readonly string[];
  readonly certificates: readonly {
    readonly id?: string;
    readonly name: string;
    readonly image_id: string;
  }[];
}

export interface CreateArtisanAccountInput {
  readonly username: string;
  readonly workshop_name: string;
  readonly address?: string | null;
}

export interface CreatedArtisanAccount {
  readonly account_id: string;
  readonly username: string;
  readonly workshop_id: string;
  readonly workshop_name: string;
  readonly temporary_password: string;
  readonly expires_at: string;
  readonly note: string;
}

export interface AdminResetPasswordInput {
  readonly admin_current_password: string;
  readonly reason: string;
  readonly verification_evidence: string;
}

export interface ResetPasswordResult {
  readonly account_id: string;
  readonly temporary_password: string;
  readonly expires_at: string;
  readonly note: string;
}

export interface ChangeWorkshopStatusInput {
  readonly status: WorkshopStatus;
  readonly reason: string;
}

export interface UploadedImage {
  readonly image_id: string;
  readonly context_type: string;
  readonly context_id: string | null;
  readonly thumbnail_url: string;
  readonly display_url: string;
  readonly unattached_expires_at: string;
}

export interface PublicWorkshopsListResponse {
  readonly data: readonly PublicWorkshopSummary[];
  readonly pagination: PaginationMeta;
}

export interface PublicWorkshopDetailResponse {
  readonly data: PublicWorkshopDetail;
}

export interface OwnWorkshopResponse {
  readonly data: OwnWorkshop;
}

export interface UpdateWorkshopVisitorsResponse {
  readonly data: {
    readonly accepting_visitors: boolean;
  };
}

export interface AdminWorkshopsListResponse {
  readonly data: readonly AdminWorkshop[];
  readonly pagination: PaginationMeta;
}

export interface AdminWorkshopDetailResponse {
  readonly data: AdminWorkshop;
}

export interface WorkshopStatusHistoryResponse {
  readonly data: readonly WorkshopStatusEvent[];
  readonly pagination: PaginationMeta;
}

export interface AdminAccountsListResponse {
  readonly data: readonly AdminAccountSummary[];
  readonly pagination: PaginationMeta;
}

export interface CreatedArtisanAccountResponse {
  readonly data: CreatedArtisanAccount;
}

export interface ResetPasswordResponse {
  readonly data: ResetPasswordResult;
}

export interface UploadedImageResponse {
  readonly data: UploadedImage;
}
