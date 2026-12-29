import { Routes } from '@angular/router';

import { Login } from './pages/login/login.component';

import { DashboardComponent } from './pages/dashboard/dashboard.component';

import { RecordsComponent } from './pages/records/records.component';

import { ChangePasswordComponent } from './pages/change-password/change-password.component';

import { MainLayoutComponent } from './layouts/main-layout/main-layout.component';

import {
  authGuard,
  guestGuard,
  passwordChangeGuard,
} from './guards/auth.guard';
import { ReportsComponent } from './pages/reports/reports.component';
import { UsersComponent } from './pages/users/users.component';
import { adminGuard } from './guards/admin.guard';

export const routes: Routes = [
  {
    path: '',
    redirectTo: 'login',
    pathMatch: 'full',
  },

  {
    path: 'login',
    component: Login,
    canActivate: [guestGuard],
  },

  {
    path: 'change-password',
    component: ChangePasswordComponent,
    canActivate: [passwordChangeGuard],
  },

  {
    path: '',
    component: MainLayoutComponent,
    canActivate: [authGuard],
    canActivateChild: [authGuard],

    children: [
      {
        path: 'dashboard',
        component: DashboardComponent,
      },

      {
        path: 'records',
        component: RecordsComponent,
      },
      {
        path: 'reports',
        component: ReportsComponent,
      },
      {
        path: 'users',
        component: UsersComponent,
        canActivate: [adminGuard],
      },
    ],
  },

  {
    path: '**',
    redirectTo: 'login',
  },
];
