
import { Injectable, signal, computed } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map, tap, catchError, of, finalize } from 'rxjs';

const API_URL = 'https://script.google.com/macros/s/AKfycbwdbdyBa7CqH3Uc9yoiHjrwXSgRANychNumtqXX0WH-KeS9qQ3GcKrRDKNo9FooB3c/exec';

const SESSION_KEY = 'sponsorship_session';

export type UserRole = 'Admin' | 'Data Entry' | 'Viewer';

export interface LoginResult {
  token: string;
  username: string;
  role: UserRole;
  mustChangePassword: boolean;
  sessionExpiresInSeconds: number;
}

export interface CurrentUser {
  username: string;
  role: UserRole;
  mustChangePassword: boolean;
}

export interface UserSession extends LoginResult {
  expiresAt: number;
}

interface ApiResponse<T> {
  ok: boolean;
  result?: T;
  message?: string;
}

@Injectable({
  providedIn: 'root'
})
export class AuthService {

  private readonly sessionState = signal<UserSession | null>(
    this.restoreSession()
  );

  readonly session = this.sessionState.asReadonly();

  readonly currentUser = computed(() => {
    const session = this.sessionState();

    if (!session) {
      return null;
    }

    return {
      username: session.username,
      role: session.role,
      mustChangePassword: session.mustChangePassword
    };
  });

  readonly isAuthenticated = computed(
    () => this.sessionState() !== null
  );

  readonly isAdmin = computed(
    () => this.currentUser()?.role === 'Admin'
  );

  readonly canCreateRecords = computed(
    () =>
      this.currentUser()?.role === 'Admin' ||
      this.currentUser()?.role === 'Data Entry'
  );

  readonly canEditRecords = computed(
    () => this.currentUser()?.role === 'Admin'
  );

  constructor(private http: HttpClient) {}

  // LOGIN

  login(
    username: string,
    password: string,
    rememberMe = false
  ): Observable<LoginResult> {

    return this.api<LoginResult>({
      action: 'login',
      username: username.trim(),
      password: password
    }).pipe(
      tap(result => {

        const session: UserSession = {
          ...result,
          expiresAt:
            Date.now() +
            result.sessionExpiresInSeconds * 1000
        };

        this.saveSession(session, rememberMe);

      })
    );
  }

  // VERIFY CURRENT USER

  verifySession(): Observable<boolean> {

    const token = this.getToken();

    if (!token) {
      return of(false);
    }

    return this.api<CurrentUser>({
      action: 'me',
      token: token
    }).pipe(
      tap(user => {

        const existing = this.sessionState();

        if (existing) {

          const updated: UserSession = {
            ...existing,
            ...user,
            expiresAt:
              Date.now() +
              existing.sessionExpiresInSeconds * 1000
          };

          this.saveSession(
            updated,
            this.isPersistentSession()
          );
        }

      }),
      map(() => true),
      catchError(() => {
        this.clearSession();
        return of(false);
      })
    );
  }

  // LOGOUT

  logout(): Observable<boolean> {

    const token = this.getToken();

    if (!token) {
      this.clearSession();
      return of(true);
    }

    return this.api<{ message: string }>({
      action: 'logout',
      token: token
    }).pipe(
      map(() => true),
      catchError(() => of(false)),
      finalize(() => this.clearSession())
    );
  }

  // CHANGE PASSWORD

  changePassword(
    currentPassword: string,
    newPassword: string
  ): Observable<{
    message: string;
    mustChangePassword: boolean;
  }> {

    return this.request<{
      message: string;
      mustChangePassword: boolean;
    }>('changePassword', {
      currentPassword,
      newPassword
    }).pipe(
      tap(result => {

        const session = this.sessionState();

        if (session) {

          this.saveSession(
            {
              ...session,
              mustChangePassword:
                result.mustChangePassword
            },
            this.isPersistentSession()
          );
        }

      })
    );
  }

  // PROTECTED API REQUEST

  request<T>(
    action: string,
    payload: Record<string, unknown> = {}
  ): Observable<T> {

    const token = this.getToken();

    if (!token) {
      return new Observable<T>(subscriber => {
        subscriber.error(
          new Error('Your session has expired. Please log in again.')
        );
      });
    }

    return this.api<T>({
      ...payload,
      action,
      token
    }).pipe(
      tap(() => {

        const session = this.sessionState();

        if (session) {
          this.saveSession(
            {
              ...session,
              expiresAt:
                Date.now() +
                session.sessionExpiresInSeconds * 1000
            },
            this.isPersistentSession()
          );
        }

      }),
      catchError(error => {

        const message = String(error?.message || '');

        if (
          message.includes('Your session has expired') ||
          message.includes('Invalid session') ||
          message.includes('This account is inactive')
        ) {
          this.clearSession();
        }

        throw error;
      })
    );
  }

  // GET SESSION TOKEN

  getToken(): string | null {

    const session = this.sessionState();

    if (!session) {
      return null;
    }

    if (Date.now() >= session.expiresAt) {
      this.clearSession();
      return null;
    }

    return session.token;
  }

  // CENTRAL API HANDLER

  private api<T>(
    request: Record<string, unknown>
  ): Observable<T> {

    return this.http.post<ApiResponse<T>>(
      API_URL,
      JSON.stringify(request),
      {
        headers: {
          'Content-Type': 'text/plain;charset=utf-8'
        }
      }
    ).pipe(
      map(response => {

        if (
          !response.ok ||
          response.result === undefined ||
          response.result === null
        ) {
          throw new Error(
            response.message || 'API request failed.'
          );
        }

        return response.result;

      })
    );
  }

  // SAVE SESSION

  private saveSession(
    session: UserSession,
    rememberMe: boolean
  ): void {

    localStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_KEY);

    const storage = rememberMe
      ? localStorage
      : sessionStorage;

    storage.setItem(
      SESSION_KEY,
      JSON.stringify(session)
    );

    this.sessionState.set(session);
  }

  // RESTORE SESSION

  private restoreSession(): UserSession | null {

    try {

      const raw =
        localStorage.getItem(SESSION_KEY) ||
        sessionStorage.getItem(SESSION_KEY);

      if (!raw) {
        return null;
      }

      const session = JSON.parse(raw) as UserSession;

      if (
        !session.token ||
        !session.expiresAt ||
        Date.now() >= session.expiresAt
      ) {
        localStorage.removeItem(SESSION_KEY);
        sessionStorage.removeItem(SESSION_KEY);
        return null;
      }

      return session;

    } catch {
      return null;
    }
  }

  // CHECK REMEMBER ME

  private isPersistentSession(): boolean {
    return localStorage.getItem(SESSION_KEY) !== null;
  }

  // CLEAR SESSION

  clearSession(): void {

    localStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_KEY);

    this.sessionState.set(null);
  }
}
