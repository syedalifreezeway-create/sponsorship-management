import { Injectable } from '@angular/core';
import { AuthService } from './auth.service';

export type UserRole = 'Admin' | 'Data Entry' | 'Viewer';
export interface ManagedUser {
  username: string;
  role: UserRole;
  active: boolean;
  mustChangePassword: boolean;
  createdAt: string;
  updatedAt: string;
  lastLogin: string;
}
export interface UserAction { username: string; message: string; }
export interface TemporaryPassword extends UserAction { temporaryPassword: string; }

@Injectable({ providedIn: 'root' })
export class UsersService {
  constructor(private auth: AuthService) {}
  list() { return this.auth.request<{ users: ManagedUser[] }>('adminListUsers', {}); }
  create(username: string, role: UserRole) {
    return this.auth.request<TemporaryPassword>('adminCreateUser', { username, role });
  }
  update(username: string, changes: { role?: UserRole; active?: boolean }) {
    return this.auth.request<UserAction>('adminUpdateUser', { username, ...changes });
  }
  reset(username: string) {
    return this.auth.request<TemporaryPassword>('adminResetPassword', { username });
  }
}
