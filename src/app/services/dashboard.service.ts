
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';

import { AuthService } from './auth.service';

export interface DashboardSummary {
  totalRecords: number;
  uniqueEmployees: number;
  sponsorshipTransferCost: number;
  professionChangeCost: number;
  manualTransferFee: number;
  totalSponsorshipTransferCharges: number;
  totalIqamaRenewalCost: number;
  totalMolFees: number;
  totalJawazatFees: number;
  totalJawazatFines: number;
  totalCostCharged: number;
}

export interface MonthlySummary {
  month: string;
  recordsCreated: number;
  totalCostCharged: number;
}

export interface DashboardActivity {
  timestamp: string;
  username: string;
  action: string;
  serialNumber: string;
  details: string;
}

export interface DashboardResponse {
  summary: DashboardSummary;
  monthlySummary: MonthlySummary[];
  recentActivities: DashboardActivity[];
}

@Injectable({
  providedIn: 'root'
})
export class DashboardService {

  constructor(private auth: AuthService) {}

  getDashboard(
    limit = 10
  ): Observable<DashboardResponse> {

    return this.auth.request<DashboardResponse>(
      'getDashboard',
      { limit }
    );
  }
}
