import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { AuthService } from './auth.service';

export type RecordValue = string | number | boolean | null;

export interface EmployeeRecord {
  [key: string]: RecordValue;
  isDeleted: boolean;
}

export interface RecordColumn {
  field: string;
  label: string;
  type: 'text' | 'number' | 'currency' | 'date';
}

export const RECORD_COLUMNS: RecordColumn[] = [
  { field: 'Serial Number', label: 'Serial No.', type: 'text' },
  { field: 'Client Name', label: 'Client Name', type: 'text' },
  { field: 'Employee ID of Astra', label: 'Employee ID', type: 'text' },
  { field: 'Employee Project', label: 'Project', type: 'text' },
  { field: 'Employee Name', label: 'Employee Name', type: 'text' },
  { field: 'Employee Iqama Number', label: 'Iqama Number', type: 'text' },
  { field: 'Employee Iqama Profession', label: 'Iqama Profession', type: 'text' },
  { field: 'Employee Job Title', label: 'Job Title', type: 'text' },
  { field: 'Employee Basic Salary', label: 'Basic Salary', type: 'currency' },
  { field: 'Employee Housing Allowance', label: 'Housing Allowance', type: 'currency' },
  { field: 'Employee Transportation Allowance', label: 'Transportation', type: 'currency' },
  { field: 'Employee Food Allowance', label: 'Food Allowance', type: 'currency' },
  { field: 'Employee Mobile Allowance', label: 'Mobile Allowance', type: 'currency' },
  { field: 'Employee Total Salary', label: 'Total Salary', type: 'currency' },
  { field: 'Sponsorship Transfer Number', label: 'Transfer Number', type: 'text' },
  { field: 'Sponsorship Transfer Cost', label: 'Transfer Cost', type: 'currency' },
  { field: 'Profession Change Cost', label: 'Profession Change', type: 'currency' },
  { field: 'QIWA Contract Expiry Date', label: 'QIWA Expiry', type: 'date' },
  { field: 'Iqama Renewal Months Required', label: 'Renewal Months', type: 'number' },
  { field: 'Iqama Renewal Charged Date', label: 'Iqama Charged Date', type: 'date' },
  { field: 'Iqama Actual Expiry Date', label: 'Iqama Actual Expiry Date', type: 'date' },
  { field: 'Iqama Renewal MOL Fees', label: 'MOL Fees', type: 'currency' },
  { field: 'Iqama Renewal Jawazat Fees', label: 'Jawazat Fees', type: 'currency' },
  { field: 'Iqama Renewal Jawazat Fine', label: 'Jawazat Fine', type: 'currency' },
  { field: 'Medical Insurance Cost', label: 'Insurance Cost', type: 'currency' },
  { field: 'Medical Insurance Expiry Date', label: 'Insurance Expiry', type: 'date' },
  { field: 'Saudization Cost per month', label: 'Saudization / Month', type: 'currency' },
  { field: 'Saudization Months to be Charged', label: 'Saudization Months', type: 'number' },
  { field: 'Total Saudization Charged', label: 'Total Saudization', type: 'currency' },
  { field: 'GOSI Per Month Cost @2% of Basic Salary', label: 'GOSI / Month', type: 'currency' },
  { field: 'Total GOSI to be Charged', label: 'Total GOSI', type: 'currency' },
  { field: 'Manual Transfer Fee for Jawazat', label: 'Manual Transfer Fee', type: 'currency' },
  { field: 'Total Cost Charged to Astra', label: 'Total Cost Charged', type: 'currency' },
  { field: 'Saudization Charged Date', label: 'Saudization Charged Date', type: 'date' },
  { field: 'Next Due Date for Saudization and GOSI', label: 'Next Saudization Due', type: 'date' },
  { field: 'Next Due Date for Iqama Expiry', label: 'Next Iqama Renewal Charge Date', type: 'date' }
];

export interface RecordsQuery {
  page: number;
  pageSize: number;
  dateField: string;
  dateFrom: string;
  dateTo: string;
  sortBy: string;
  sortDirection: 'asc' | 'desc';
  includeDeleted: boolean;
  filters: Record<string, string>;
}

export interface RecordsExportQuery extends RecordsQuery {
  columns: string[];
  columnLabels: Record<string, string>;
}

export interface RecordsResponse {
  reportInfo: {
    totalRecords: number;
    totalPages: number;
    page: number;
    pageSize: number;
    dateField: string;
    dateFieldLabel: string;
    dateFrom: string;
    dateTo: string;
    generatedAt: string;
  };
  summary: {
    totalRecords: number;
    uniqueEmployees: number;
    totalCostCharged: number;
    [key: string]: number;
  };
  records: EmployeeRecord[];
}

export interface RecordActionResponse {
  serialNumber: string;
  message: string;
}

export interface ExportResponse {
  filename: string;
  contentType: string;
  totalRecords: number;
  totalColumns?: number;
  csv: string;
}

export interface EmployeeLookupResponse {
  found: boolean;
  employee?: EmployeeRecord;
  message?: string;
}

@Injectable({ providedIn: 'root' })
export class RecordsService {
  constructor(private auth: AuthService) {}

  getRecords(query: RecordsQuery): Observable<RecordsResponse> {
    return this.auth.request<RecordsResponse>('getReport', { ...query });
  }

  getRecord(serialNumber: string): Observable<EmployeeRecord> {
    return this.auth.request<EmployeeRecord>('getRecord', { serialNumber });
  }

  addRecord(record: Record<string, RecordValue>): Observable<RecordActionResponse> {
    return this.auth.request<RecordActionResponse>('addRecord', { record });
  }

  updateRecord(serialNumber: string, record: Record<string, RecordValue>): Observable<RecordActionResponse> {
    return this.auth.request<RecordActionResponse>('updateRecord', { serialNumber, record });
  }

  deleteRecord(serialNumber: string): Observable<RecordActionResponse> {
    return this.auth.request<RecordActionResponse>('deleteRecord', { serialNumber });
  }

  restoreRecord(serialNumber: string): Observable<RecordActionResponse> {
    return this.auth.request<RecordActionResponse>('restoreRecord', { serialNumber });
  }

  getClients(): Observable<{clients:string[]}> { return this.auth.request<{clients:string[]}>('getClients'); }

  lookupEmployee(iqamaNumber: string, clientName: string): Observable<EmployeeLookupResponse> {
    return this.auth.request<EmployeeLookupResponse>('lookupEmployee', { iqamaNumber, clientName });
  }

  exportRecords(query: RecordsExportQuery): Observable<ExportResponse> {
    return this.auth.request<ExportResponse>('exportReport', { ...query });
  }
}
