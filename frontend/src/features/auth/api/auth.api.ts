import { apiClient } from '@/lib/api-client';
import type {
  ChangePasswordInput,
  ChangePasswordResponse,
  ChangeTempPasswordInput,
  LoginInput,
  LoginResponse,
  RegisterBuyerInput,
  RegisterBuyerResponse,
} from '../types/auth.types';

export function login(input: LoginInput): Promise<LoginResponse> {
  return apiClient.post<LoginResponse>('/auth/login', input, { skipAuthEvents: true });
}

export function registerBuyer(input: RegisterBuyerInput): Promise<RegisterBuyerResponse> {
  return apiClient.post<RegisterBuyerResponse>('/auth/register-buyer', input, {
    skipAuthEvents: true,
  });
}

export function changePassword(input: ChangePasswordInput): Promise<ChangePasswordResponse> {
  return apiClient.post<ChangePasswordResponse>('/auth/change-password', input, {
    skipAuthEvents: true,
  });
}

export function changeTempPassword(
  input: ChangeTempPasswordInput,
): Promise<ChangePasswordResponse> {
  return apiClient.post<ChangePasswordResponse>('/auth/change-temp-password', input, {
    skipAuthEvents: true,
  });
}
