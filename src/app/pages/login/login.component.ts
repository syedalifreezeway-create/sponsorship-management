
import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';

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

  constructor(
    private authService: AuthService,
    private router: Router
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

    this.authService.login(
      this.username,
      this.password,
      this.rememberMe
    ).pipe(
      finalize(() => this.loading = false)
    ).subscribe({

      next: result => {

        this.password = '';
        this.showPassword = false;

        if (result.mustChangePassword) {
          this.router.navigate(['/change-password']);
        } else {
          this.router.navigate(['/dashboard']);
        }

      },

      error: error => {

        this.errorMessage =
          error.status === 0
            ? 'Unable to connect to the server.'
            : error.message || 'Login failed.';

      }

    });
  }
}
