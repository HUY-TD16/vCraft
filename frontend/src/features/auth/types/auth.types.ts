import type { AuthUser } from '@/app/providers/AuthProvider';

export interface LoginInput {
  readonly username: string;
  readonly password: string;
}

export interface LoginResponse {
  readonly data: {
    readonly user: AuthUser;
    readonly csrf_token: string;
  };
}

export interface RegisterBuyerInput {
  readonly username: string;
  readonly password: string;
  readonly password_confirmation: string;
  readonly display_name: string;
  readonly phone?: string;
}

export interface RegisterBuyerResponse {
  readonly data: {
    readonly id: string;
    readonly username: string;
    readonly display_name: string;
    readonly role: 'buyer';
    readonly created_at: string;
  };
}

export interface ChangePasswordInput {
  readonly current_password: string;
  readonly new_password: string;
  readonly new_password_confirmation: string;
}

export interface ChangeTempPasswordInput {
  readonly current_temp_password: string;
  readonly new_password: string;
  readonly new_password_confirmation: string;
}

export interface ChangePasswordResponse {
  readonly data: {
    readonly reauthentication_required: boolean;
  };
}
