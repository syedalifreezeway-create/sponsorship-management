
import { Component, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';

import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './login.component.html',
  styleUrl: './login.component.scss'
})
export class Login {

  username = '';
  password = '';
  rememberMe = false;
  showPassword = false;
  loading = false;
  errorMessage = '';
  successMessage = '';

  loadingMessage = 'Authenticating your credentials securely.';

  constructor(
    private authService: AuthService,
    private router: Router,
    private cdr: ChangeDetectorRef
  ) {}

  onSubmit(event: Event): void {

    event.preventDefault();

    if (this.loading) return;

    this.errorMessage = '';
    this.successMessage = '';

    if (!this.username.trim() || !this.password) {
      this.errorMessage =
        'Please enter your username and password.';
      return;
    }

    this.loading = true;

    this.loadingMessage =
      'Authenticating your credentials securely.';

    this.authService.login(
      this.username,
      this.password,
      this.rememberMe
    ).subscribe({

      next: async result => {

        this.password = '';
        this.showPassword = false;

        this.loadingMessage =
          'Authentication successful. Preparing your workspace...';

        this.cdr.markForCheck();

        try {

          const destination = result.mustChangePassword
            ? '/change-password'
            : '/dashboard';

          const navigated = await this.router.navigate([
            destination
          ]);

          if (!navigated) {
            this.loading = false;

            this.errorMessage =
              'Unable to open your workspace. Please try again.';

            this.cdr.markForCheck();
          }

        } catch {

          this.loading = false;

          this.errorMessage =
            'Unable to open your workspace. Please try again.';

          this.cdr.markForCheck();

        }

      },

      error: error => {

        this.loading = false;

        this.errorMessage =
          error.status === 0
            ? 'Unable to connect to the server.'
            : error.message || 'Login failed.';

        this.cdr.markForCheck();

      }

    });

  }

}
