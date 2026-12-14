import { get, post, put } from './axios';
import type { User, LoginCredentials, PasswordChangeData } from '../types/user.types';

/**
 * Session endpoints. The token never touches JavaScript: login sets an
 * httpOnly cookie and every later request carries it automatically.
 */
export const login = async (credentials: LoginCredentials): Promise<{ user: User }> => {
  return post<{ user: User }>('/auth/login', credentials);
};

export const logout = async (): Promise<void> => {
  await post('/auth/logout');
};

export const getCurrentUser = async (): Promise<User> => {
  return get<User>('/auth/me');
};

export const changePassword = async (data: PasswordChangeData): Promise<void> => {
  await put('/auth/change-password', data);
};

export const updateProfile = async (data: Partial<User>): Promise<User> => {
  return put<User>('/auth/profile', data);
};

export default {
  login,
  logout,
  getCurrentUser,
  changePassword,
  updateProfile,
};
