import { CommonModule } from '@angular/common';
import { Component, DestroyRef, ChangeDetectorRef, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import { AuthService } from '../../services/auth.service';

type PasswordField = 'current' | 'next' | 'confirm';

@Component({
  selector: 'app-change-password',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './change-password.component.html',
  styleUrl: './change-password.component.scss'
})
export class ChangePasswordComponent {
  private readonly destroyRef = inject(DestroyRef);
  private readonly cdr = inject(ChangeDetectorRef);
  readonly fields: { key: PasswordField; label: string; placeholder: string; autocomplete: string }[] = [
    { key: 'current', label: 'Current password', placeholder: 'Enter current password', autocomplete: 'current-password' },
    { key: 'next', label: 'New password', placeholder: 'Enter new password', autocomplete: 'new-password' },
    { key: 'confirm', label: 'Confirm new password', placeholder: 'Confirm new password', autocomplete: 'new-password' }
  ];
  values: Record<PasswordField, string> = { current: '', next: '', confirm: '' };
  visible: Record<PasswordField, boolean> = { current: false, next: false, confirm: false };
  touched: Record<PasswordField, boolean> = { current: false, next: false, confirm: false };
  submitted = false;
  saving = false;
  completed = false;
  currentError = '';
  errorMessage = '';
  successMessage = '';

  constructor(public auth: AuthService, private router: Router) {}

  get longEnough(): boolean { return this.values.next.length >= 5; }
  get different(): boolean { return !!this.values.current && !!this.values.next && this.values.next !== this.values.current; }
  get matches(): boolean { return !!this.values.next && this.values.confirm === this.values.next; }
  get strength(): number {
    const p = this.values.next;
    if (!p) return 0;
    if (p.length < 12) return 1;
    const variety = [/[a-z]/, /[A-Z]/, /[0-9]/, /[^a-zA-Z0-9]/].filter(r => r.test(p)).length;
    return p.length >= 16 && variety >= 3 ? 4 : p.length >= 14 && variety >= 2 ? 3 : 2;
  }
  get strengthLabel(): string { return ['Not entered', 'Weak', 'Fair', 'Good', 'Strong'][this.strength]; }

  validation(field: PasswordField): string {
    if (field === 'current') return !this.values.current ? 'Enter your current password.' : this.currentError;
    if (field === 'next') {
      if (!this.values.next) return 'Enter a new password.';
      if (!this.longEnough) return 'Password must contain at least 5 characters.';
      if (this.values.next === this.values.current) return 'New password must be different from your current password.';
      return '';
    }
    if (!this.values.confirm) return 'Confirm your new password.';
    return this.matches ? '' : 'The passwords do not match.';
  }
  fieldError(field: PasswordField): string {
    return this.submitted || this.touched[field] ? this.validation(field) : '';
  }
  change(field: PasswordField, value: string): void {
    this.values[field] = value;
    if (field === 'current') this.currentError = '';
    this.errorMessage = '';
  }
  toggle(field: PasswordField): void { this.visible[field] = !this.visible[field]; }
  goBack(): void { if (!this.saving) void this.router.navigate(['/dashboard']); }
  save(): void {
    if (this.saving || this.completed) return;
    this.submitted = true;
    this.errorMessage = '';
    if (this.fields.some(f => !!this.validation(f.key))) return;
    if (!this.auth.getToken()) { void this.router.navigate(['/login'], { replaceUrl: true }); return; }
    this.saving = true;
    this.auth.changePassword(this.values.current, this.values.next).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => { this.saving = false; this.cdr.markForCheck(); })
    ).subscribe({
      next: result => {
        this.successMessage = result.message || 'Password changed successfully.';
        this.completed = true;
        this.values = { current: '', next: '', confirm: '' };
        this.visible = { current: false, next: false, confirm: false };
        this.touched = { current: false, next: false, confirm: false };
        this.submitted = false;
        this.cdr.markForCheck();
      },
      error: error => {
        if (!this.auth.getToken()) { void this.router.navigate(['/login'], { replaceUrl: true }); return; }
        const message = String(error?.message || 'Unable to change password.');
        if (/current password is incorrect/i.test(message)) this.currentError = 'Your current password is incorrect.';
        else this.errorMessage = error?.status === 0 ? 'Unable to connect to the server. Check your connection and try again.' : message;
        this.cdr.markForCheck();
      }
    });
  }
}
