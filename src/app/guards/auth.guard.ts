
import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs';

import { AuthService } from '../services/auth.service';

export const authGuard: CanActivateFn = () => {

  const auth = inject(AuthService);
  const router = inject(Router);

  return auth.verifySession().pipe(
    map(valid => {

      if (!valid) {
        return router.createUrlTree(['/login']);
      }

      if (auth.currentUser()?.mustChangePassword) {
        return router.createUrlTree(['/change-password']);
      }

      return true;
    })
  );
};

export const passwordChangeGuard: CanActivateFn = () => {

  const auth = inject(AuthService);
  const router = inject(Router);

  return auth.verifySession().pipe(
    map(valid => {

      if (!valid) {
        return router.createUrlTree(['/login']);
      }

      return true;
    })
  );
};

export const guestGuard: CanActivateFn = () => {

  const auth = inject(AuthService);
  const router = inject(Router);

  return auth.verifySession().pipe(
    map(valid => {

      if (!valid) {
        return true;
      }

      return router.createUrlTree([
        auth.currentUser()?.mustChangePassword
          ? '/change-password'
          : '/dashboard'
      ]);
    })
  );
};
