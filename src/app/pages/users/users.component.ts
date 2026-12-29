import { CommonModule } from '@angular/common';
import { Component, ChangeDetectorRef, DestroyRef, inject, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize, Observable } from 'rxjs';
import { AuthService } from '../../services/auth.service';
import { UsersService, ManagedUser, UserRole, UserAction, TemporaryPassword } from '../../services/users.service';

@Component({ selector: 'app-users', standalone: true, imports: [CommonModule, FormsModule],
  templateUrl: './users.component.html', styleUrl: './users.component.scss' })
export class UsersComponent implements OnInit {
  private destroyRef = inject(DestroyRef);
  private cdr = inject(ChangeDetectorRef);
  readonly roles: UserRole[] = ['Admin', 'Data Entry', 'Viewer'];
  users: ManagedUser[] = [];
  search = ''; roleFilter = ''; statusFilter = '';
  loading = false; saving = false; error = ''; success = ''; formError = '';
  modal: 'create' | 'edit' | null = null;
  target: ManagedUser | null = null;
  username = ''; role: UserRole = 'Data Entry';
  credential: TemporaryPassword | null = null;
  copyMessage = '';
  usernameError = ''; roleError = '';
  submitted = false;
  constructor(public auth: AuthService, private service: UsersService) {}
  ngOnInit() { this.load(); }
  get activeCount() { return this.users.filter(u => u.active).length; }
  get filteredUsers() {
    return this.users.filter(u => u.username.toLowerCase().includes(this.search.trim().toLowerCase()) &&
      (!this.roleFilter || u.role === this.roleFilter) &&
      (!this.statusFilter || u.active === (this.statusFilter === 'active')));
  }
  self(u: ManagedUser) { return u.username.toLowerCase() === this.auth.currentUser()?.username.toLowerCase(); }
  get busy() { return this.loading || this.saving; }
  private message(e: any): string {
    if (e?.status === 0) return 'Unable to connect to the server. Check your internet connection and try again.';
    return e?.error?.message || e?.message || 'Request failed. Please try again.';
  }
  private validateUsername(): string {
    const name = this.username;
    if (!name.trim()) return 'Enter a username.';
    if (/\s/.test(name)) return 'Spaces are not allowed. Use a dot, underscore or hyphen instead (e.g. syed.ali).';
    if (!/^[a-zA-Z0-9._-]+$/.test(name)) return 'Username can contain only letters, numbers, dots, underscores and hyphens.';
    if (name.length < 3) return 'Username must contain at least 3 characters.';
    if (name.length > 40) return 'Username cannot exceed 40 characters.';
    if (this.users.some(u => u.username.toLowerCase() === name.toLowerCase())) return 'This username already exists. Choose a different username.';
    return '';
  }
  onUsernameChange(value: string): void {
    this.username = value;
    this.formError = '';
    if (this.modal === 'create') this.usernameError = this.validateUsername();
  }
  onRoleChange(value: UserRole): void {
    this.role = value;
    this.formError = '';
    this.roleError = this.roles.includes(value) ? '' : 'Select a valid user role.';
  }
  private clearValidation(): void {
    this.usernameError = ''; this.roleError = ''; this.formError = ''; this.submitted = false;
  }
  load() {
    if (!this.auth.isAdmin() || this.loading) return;
    this.loading = true; this.error = '';
    this.service.list().pipe(takeUntilDestroyed(this.destroyRef), finalize(() => { this.loading = false; this.cdr.markForCheck(); })).subscribe({
      next: r => { this.users = r.users; }, error: e => { this.error = this.message(e); this.users = []; }
    });
  }
  openCreate() {
    if (this.busy || !this.auth.isAdmin()) return;
    this.target = null; this.username = ''; this.role = 'Data Entry'; this.clearValidation(); this.modal = 'create';
  }
  openEdit(u: ManagedUser) {
    if (this.busy || this.self(u) || !this.auth.isAdmin()) return;
    this.target = u; this.username = u.username; this.role = u.role; this.clearValidation(); this.modal = 'edit';
  }
  closeModal() { if (!this.saving) { this.modal = null; this.target = null; this.clearValidation(); } }
  save() {
    if (this.busy || !this.auth.isAdmin() || !this.modal) return;
    this.submitted = true;
    this.formError = '';
    this.roleError = this.roles.includes(this.role) ? '' : 'Select a valid user role.';
    this.usernameError = this.modal === 'create' ? this.validateUsername() : '';
    if (this.roleError || this.usernameError) return;
    if (this.modal === 'create') {
      this.perform(this.service.create(this.username.trim(), this.role));
    } else if (this.target && !this.self(this.target)) {
      if (this.role === this.target.role) { this.roleError = 'Choose a different role before saving.'; return; }
      if (window.confirm('Changing the role will sign this user out. Continue?')) this.perform(this.service.update(this.target.username, {role: this.role}));
    }
  }
  toggle(u: ManagedUser) {
    if (this.busy || this.self(u) || !this.auth.isAdmin()) return;
    if (window.confirm(`${u.active ? 'Deactivate' : 'Activate'} ${u.username}?${u.active ? ' Existing sessions will be invalidated.' : ''}`)) this.perform(this.service.update(u.username, {active: !u.active}));
  }
  reset(u: ManagedUser) {
    if (this.busy || this.self(u) || !u.active || !this.auth.isAdmin()) return;
    if (window.confirm(`Reset password for ${u.username}? The old password and existing sessions will stop working.`)) this.perform(this.service.reset(u.username));
  }
  private perform(request: Observable<UserAction>) {
    this.saving = true; this.error = ''; this.success = ''; this.formError = '';
    request.pipe(takeUntilDestroyed(this.destroyRef), finalize(() => { this.saving = false; this.cdr.markForCheck(); })).subscribe({
      next: r => {
        this.modal = null; this.target = null;
        if ('temporaryPassword' in r) { this.credential = r as TemporaryPassword; this.copyMessage = ''; this.success = 'Temporary password generated.'; }
        else this.success = r.message;
        this.load();
      }, error: e => {
        const message = this.message(e);
        if (this.modal === 'create' && /username already exists/i.test(message)) {
          this.usernameError = 'This username already exists. Choose a different username.';
        } else if (this.modal && /valid user role/i.test(message)) {
          this.roleError = 'Select a valid user role.';
        } else if (this.modal) this.formError = message;
        else this.error = message;
      }
    });
  }
  async copyPassword() {
    if (!this.credential) return;
    try { await navigator.clipboard.writeText(this.credential.temporaryPassword); this.copyMessage = 'Copied. Share securely and clear your clipboard afterward.'; }
    catch { this.copyMessage = 'Clipboard unavailable. Select and copy the password manually.'; }
    this.cdr.markForCheck();
  }
  closeCredential() { this.credential = null; this.copyMessage = ''; }
}
