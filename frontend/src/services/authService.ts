import apiClient from './apiClient';
import {
  AuthResponse,
  AuthUser,
  LoginPayload,
  RegisterPayload,
} from '../types';

export const authService = {
  async register(payload: RegisterPayload): Promise<AuthResponse> {
    const { data } = await apiClient.post<AuthResponse>('/auth/register', payload);
    return data;
  },

  async login(payload: LoginPayload): Promise<AuthResponse> {
    const { data } = await apiClient.post<AuthResponse>('/auth/login', payload);
    return data;
  },

  async me(): Promise<AuthUser> {
    const { data } = await apiClient.get<AuthUser>('/users/me');
    return data;
  },

  async getProfile(): Promise<AuthUser> {
    const { data } = await apiClient.get<AuthUser>('/users/me');
    return data;
  },

  async updateProfile(payload: { avatarUrl?: string; fcmToken?: string }): Promise<AuthUser> {
    const { data } = await apiClient.patch<AuthUser>('/users/me', payload);
    return data;
  },

  saveToken(token: string): void {
    localStorage.setItem('access_token', token);
  },

  saveUser(user: AuthUser): void {
    localStorage.setItem('user', JSON.stringify(user));
  },

  getStoredUser(): AuthUser | null {
    const raw = localStorage.getItem('user');
    if (!raw) return null;
    try {
      return JSON.parse(raw) as AuthUser;
    } catch {
      return null;
    }
  },

  logout(): void {
    localStorage.removeItem('access_token');
    localStorage.removeItem('user');
  },

  /**
   * Returns true only when a non-expired token is present.
   * Decodes the JWT payload to check the `exp` claim proactively so the app
   * can redirect to /login before making any API call with a stale token.
   */
  isAuthenticated(): boolean {
    const token = localStorage.getItem('access_token');
    if (!token) return false;
    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      // exp is in seconds; Date.now() is in milliseconds
      if (typeof payload.exp === 'number' && payload.exp * 1000 < Date.now()) {
        this.logout(); // proactively clear the stale token
        return false;
      }
      return true;
    } catch {
      // Malformed token — treat as unauthenticated
      this.logout();
      return false;
    }
  },
};
