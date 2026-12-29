import {
  Component,
  OnInit,
  DestroyRef,
  ChangeDetectorRef,
  inject,
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { AuthService } from '../../services/auth.service';
import { RecordFormComponent } from '../../components/record-form/record-form.component';

import {
  RecordsService,
  EmployeeRecord,
  RecordsQuery,
  RecordsExportQuery,
  RecordsResponse,
  RecordColumn,
  RECORD_COLUMNS,
} from '../../services/records.service';

@Component({
  selector: 'app-records',
  standalone: true,
  imports: [CommonModule, FormsModule, RecordFormComponent],
  templateUrl: './records.component.html',
  styleUrl: './records.component.scss',
})
export class RecordsComponent implements OnInit {
  private readonly destroyRef = inject(DestroyRef);
  private readonly cdr = inject(ChangeDetectorRef);

  readonly columns = RECORD_COLUMNS;

  records: EmployeeRecord[] = [];

  report: RecordsResponse | null = null;

  loading = false;
  exporting = false;
  actionLoading = false;

  errorMessage = '';
  successMessage = '';

  selectedRecord: EmployeeRecord | null = null;

  recordFormOpen = false;

editingSerialNumber: string | null = null;

recordSavedDuringForm = false

  search = '';
  client = '';
  clients: string[] = [];
  project = '';
  profession = '';
  jobTitle = '';
  employeeId = '';
  iqamaNumber = '';

  dateField = '';
  dateFrom = '';
  dateTo = '';

  includeDeleted = false;

  page = 1;
  pageSize = 25;

  sortBy = 'Serial Number';

  sortDirection: 'asc' | 'desc' = 'desc';

  readonly pageSizes = [10, 25, 50, 100];

  readonly dateFields = [
    { value: '', label: 'All Dates' },
    { value: 'createdAt', label: 'Record Creation Date' },
    { value: 'iqamaChargedDate', label: 'Iqama Charged Date' },
    { value: 'saudizationChargedDate', label: 'Saudization Charged Date' },
    { value: 'medicalExpiryDate', label: 'Medical Insurance Expiry' },
    { value: 'qiwaExpiryDate', label: 'QIWA Contract Expiry' },
    { value: 'iqamaActualExpiryDate', label: 'Iqama Actual Expiry Date' },
    { value: 'nextIqamaDueDate', label: 'Next Iqama Renewal Charge Date' },
    { value: 'nextSaudizationDueDate', label: 'Next Saudization / GOSI Due' },
  ];

  readonly sortFields = [
    { value: 'Serial Number', label: 'Serial Number' },
    { value: 'Employee Name', label: 'Employee Name' },
    { value: 'Client Name', label: 'Client Name' },
    { value: 'Employee Project', label: 'Project' },
    { value: 'Total Cost Charged to Astra', label: 'Total Cost' },
    { value: 'createdAt', label: 'Creation Date' },
    { value: 'Iqama Renewal Charged Date', label: 'Iqama Charged Date' },
    { value: 'Iqama Actual Expiry Date', label: 'Iqama Actual Expiry Date' },
    { value: 'Next Due Date for Iqama Expiry', label: 'Next Iqama Renewal Charge Date' },
    { value: 'Saudization Charged Date', label: 'Saudization Charged Date' },
  ];

  private readonly defaultColumns = [
    'Serial Number',
    'Client Name',
    'Employee ID of Astra',
    'Employee Name',
    'Employee Iqama Number',
    'Employee Project',
    'Employee Iqama Profession',
    'Employee Total Salary',
    'Total Cost Charged to Astra',
    'Iqama Actual Expiry Date',
    'Next Due Date for Iqama Expiry',
  ];

  selectedColumns = new Set<string>(this.defaultColumns);

  private appliedQuery: RecordsQuery = this.buildQuery();
  private displayedQuery: RecordsQuery | null = null;

  get canExport(): boolean {
    return !!this.displayedQuery && !!this.report && this.totalRecords > 0 &&
      this.visibleColumns.length > 0 && !this.loading && !this.exporting && !this.actionLoading;
  }

  private readonly moneyFormatter = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  constructor(
    public auth: AuthService,
    private recordsService: RecordsService,
    private router: Router,
  ) {}

  ngOnInit(): void {
    this.recordsService.getClients().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({next:r=>{this.clients=r.clients;this.cdr.markForCheck();},error:()=>{}});
    this.restoreColumns();
    this.applyFilters();
  }

  get visibleColumns(): RecordColumn[] {
    return this.columns.filter((column) =>
      this.selectedColumns.has(column.field),
    );
  }

  get totalRecords(): number {
    return this.report?.reportInfo.totalRecords ?? 0;
  }

  get totalPages(): number {
    return this.report?.reportInfo.totalPages ?? 0;
  }

  get uniqueEmployees(): number {
    return this.report?.summary.uniqueEmployees ?? 0;
  }

  get totalCost(): number {
    return this.report?.summary.totalCostCharged ?? 0;
  }

  get startRecord(): number {
    return this.records.length ? (this.page - 1) * this.pageSize + 1 : 0;
  }

  get endRecord(): number {
    return this.records.length ? this.startRecord + this.records.length - 1 : 0;
  }

  // BUILD QUERY

  private buildQuery(): RecordsQuery {
    return {
      page: this.page,
      pageSize: this.pageSize,

      dateField: this.dateField,

      dateFrom: this.dateField ? this.dateFrom : '',

      dateTo: this.dateField ? this.dateTo : '',

      sortBy: this.sortBy,
      sortDirection: this.sortDirection,

      includeDeleted: this.includeDeleted,

      filters: {
        search: this.search.trim(),
        'Client Name': this.client.trim(),
        'Employee Project': this.project.trim(),
        'Employee Iqama Profession': this.profession.trim(),
        'Employee Job Title': this.jobTitle.trim(),
        'Employee ID of Astra': this.employeeId.trim(),
        'Employee Iqama Number': this.iqamaNumber.trim(),
      },
    };
  }

  // LOAD RECORDS

  loadRecords(): void {
    if (this.loading) return;

    this.loading = true;
    this.errorMessage = '';

    const query: RecordsQuery = {
      ...this.appliedQuery,
      page: this.page,
      pageSize: this.pageSize,
    };

    this.recordsService
      .getRecords(query)
      .pipe(
        takeUntilDestroyed(this.destroyRef),

        finalize(() => {
          this.loading = false;
          this.cdr.markForCheck();
        }),
      )
      .subscribe({
        next: (response) => {
          this.report = response;
          this.displayedQuery = { ...query, filters: { ...query.filters } };

          this.records = Array.isArray(response.records)
            ? response.records
            : [];

          this.page = response.reportInfo.page;

          this.cdr.markForCheck();
        },

        error: (error) => {
          this.handleError(error);
          this.cdr.markForCheck();
        },
      });
  }

  // APPLY FILTERS

  applyFilters(): void {
    if (this.loading || this.actionLoading) return;

    this.errorMessage = '';
    this.successMessage = '';

    if (
      this.dateField &&
      this.dateFrom &&
      this.dateTo &&
      this.dateFrom > this.dateTo
    ) {
      this.errorMessage = 'Start date cannot be after end date.';
      return;
    }

    this.page = 1;

    this.appliedQuery = this.buildQuery();

    this.loadRecords();
  }

  clearFilters(): void {
    this.search = '';
    this.client = '';
    this.project = '';
    this.profession = '';
    this.jobTitle = '';
    this.employeeId = '';
    this.iqamaNumber = '';

    this.dateField = '';
    this.dateFrom = '';
    this.dateTo = '';

    this.includeDeleted = false;

    this.sortBy = 'Serial Number';
    this.sortDirection = 'desc';

    this.applyFilters();
  }

  // PAGINATION

  goToPage(page: number): void {
    if (this.loading || page < 1 || page > this.totalPages) return;

    this.page = page;

    this.loadRecords();
  }

  changePageSize(size: number): void {
    this.pageSize = Number(size);
    this.page = 1;

    this.loadRecords();
  }

  // COLUMN VISIBILITY

  toggleColumn(field: string): void {
    if (field === 'Serial Number') return;

    if (this.selectedColumns.has(field)) {
      this.selectedColumns.delete(field);
    } else {
      this.selectedColumns.add(field);
    }

    this.saveColumns();
  }

  showAllColumns(): void {
    this.selectedColumns = new Set(this.columns.map((column) => column.field));

    this.saveColumns();
  }

  resetColumns(): void {
    this.selectedColumns = new Set(this.defaultColumns);

    this.saveColumns();
  }

  private saveColumns(): void {
    try {
      localStorage.setItem(
        'sponsorship_records_columns_v3',
        JSON.stringify([...this.selectedColumns]),
      );
    } catch {
      // Grid remains usable if storage is unavailable.
    }
  }

  private restoreColumns(): void {
    try {
      const current = localStorage.getItem('sponsorship_records_columns_v3');
      const raw = current ?? localStorage.getItem('sponsorship_records_columns_v2') ?? localStorage.getItem('sponsorship_records_columns');

      if (!raw) return;

      const saved = JSON.parse(raw);

      if (!Array.isArray(saved)) return;

      const valid = this.columns
        .map((column) => column.field)
        .filter((field) => saved.includes(field));

      this.selectedColumns = new Set(['Serial Number', ...(!current ? ['Client Name', 'Iqama Actual Expiry Date'] : []), ...valid]);
      if (!current) this.saveColumns();
    } catch {
      this.resetColumns();
    }
  }

  // SORTING

  isSortable(field: string): boolean {
    return this.sortFields.some((item) => item.value === field);
  }

  sortColumn(field: string): void {
    if (!this.isSortable(field) || this.loading) {
      return;
    }

    if (this.appliedQuery.sortBy === field) {
      this.sortDirection =
        this.appliedQuery.sortDirection === 'asc' ? 'desc' : 'asc';
    } else {
      this.sortDirection = 'asc';
    }

    this.sortBy = field;

    this.appliedQuery = {
      ...this.appliedQuery,
      sortBy: this.sortBy,
      sortDirection: this.sortDirection,
    };

    this.page = 1;

    this.loadRecords();
  }

  sortIndicator(field: string): string {
    if (this.appliedQuery.sortBy !== field) {
      return '↕';
    }

    return this.appliedQuery.sortDirection === 'asc' ? '↑' : '↓';
  }

  // VIEW RECORD

  viewRecord(record: EmployeeRecord): void {
    this.selectedRecord = record;
  }

  closeRecord(): void {
    this.selectedRecord = null;
  }

  // FORMAT VALUES

  formatValue(record: EmployeeRecord, column: RecordColumn): string {
    const value = record[column.field];

    if (value === null || value === undefined || value === '') {
      return '—';
    }

    if (column.type === 'currency') {
      const number = Number(value);

      return Number.isFinite(number)
        ? this.moneyFormatter.format(number)
        : String(value);
    }

    if (column.type === 'date') {
      const raw = String(value);

      const date = new Date(raw + 'T12:00:00');

      if (!isNaN(date.getTime())) {
        return date.toLocaleDateString('en-GB', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        });
      }
    }

    return String(value);
  }

  serialNumber(record: EmployeeRecord): string {
    return String(record['Serial Number'] || '');
  }

  // DELETE & RESTORE

  deleteRecord(record: EmployeeRecord): void {
    if (!this.auth.isAdmin() || this.actionLoading) {
      return;
    }

    const serial = this.serialNumber(record);

    const confirmed = window.confirm(
      'Move record ' +
        serial +
        ' to deleted records? It can be restored later.',
    );

    if (!confirmed) return;

    this.actionLoading = true;
    this.errorMessage = '';
    this.successMessage = '';

    this.recordsService
      .deleteRecord(serial)
      .pipe(
        takeUntilDestroyed(this.destroyRef),

        finalize(() => {
          this.actionLoading = false;
        }),
      )
      .subscribe({
        next: (response) => {
          this.successMessage = response.message;

          this.page = 1;
          this.closeRecord();
          this.loadRecords();
        },

        error: (error) => this.handleError(error),
      });
  }

  restoreRecord(record: EmployeeRecord): void {
    if (!this.auth.isAdmin() || this.actionLoading) {
      return;
    }

    const serial = this.serialNumber(record);

    if (!window.confirm('Restore record ' + serial + '?')) {
      return;
    }

    this.actionLoading = true;
    this.errorMessage = '';
    this.successMessage = '';

    this.recordsService
      .restoreRecord(serial)
      .pipe(
        takeUntilDestroyed(this.destroyRef),

        finalize(() => {
          this.actionLoading = false;
        }),
      )
      .subscribe({
        next: (response) => {
          this.successMessage = response.message;

          this.page = 1;
          this.loadRecords();
        },

        error: (error) => this.handleError(error),
      });
  }

  // CSV EXPORT

  exportCsv(): void {
    if (!this.canExport || !this.displayedQuery) return;

    const visible = this.visibleColumns;
    const query: RecordsExportQuery = {
      ...this.displayedQuery,
      filters: { ...this.displayedQuery.filters },
      columns: visible.map(column => column.field),
      columnLabels: Object.fromEntries(
        visible.map(column => [column.field, column.label])
      ),
    };

    this.exporting = true;
    this.errorMessage = '';
    this.successMessage = '';

    this.recordsService
      .exportRecords(query)
      .pipe(
        takeUntilDestroyed(this.destroyRef),

        finalize(() => {
          this.exporting = false;
          this.cdr.markForCheck();
        }),
      )
      .subscribe({
        next: (response) => {
          if (response.totalColumns !== query.columns.length) {
            this.errorMessage = 'Export column count does not match the grid. Check the deployed Reports.gs version.';
            this.cdr.markForCheck();
            return;
          }

          const blob = new Blob([response.csv], { type: response.contentType });

          const url = URL.createObjectURL(blob);

          const link = document.createElement('a');

          link.href = url;

          link.download = response.filename.replace(/^Astra_/i, '');

          document.body.appendChild(link);
          link.click();
          link.remove();

          setTimeout(() => {
            URL.revokeObjectURL(url);
          }, 1000);

          this.successMessage = `${response.totalRecords} records exported with ${response.totalColumns} columns.`;
          this.cdr.markForCheck();
        },

        error: (error) => this.handleError(error),
      });
  }

  // ERROR HANDLING

  private handleError(error: any): void {
    if (!this.auth.getToken()) {
      this.router.navigate(['/login'], {
        replaceUrl: true,
      });

      return;
    }

    this.errorMessage =
      error?.status === 0
        ? 'Unable to connect to the server.'
        : error?.message || 'An unexpected error occurred.';
  }

  trackRecord(index: number, record: EmployeeRecord): string {
    return String(record['Serial Number'] || index);
  }


openAddRecord(): void {

  if (
    !this.auth.canCreateRecords() ||
    this.loading ||
    this.actionLoading
  ) return;

  this.editingSerialNumber = null;
  this.recordSavedDuringForm = false;
  this.recordFormOpen = true;

}

openEditRecord(record: EmployeeRecord): void {

  if (
    !this.auth.isAdmin() ||
    record.isDeleted ||
    this.loading ||
    this.actionLoading
  ) return;

  this.editingSerialNumber =
    this.serialNumber(record);

  this.selectedRecord = null;
  this.recordSavedDuringForm = false;
  this.recordFormOpen = true;

}

onRecordSaved(result: {
  serialNumber: string;
  message: string;
}): void {

  this.recordSavedDuringForm = true;

  this.successMessage =
    result.message + ' Reference: ' +
    result.serialNumber;

}

closeRecordForm(): void {

  this.recordFormOpen = false;
  this.editingSerialNumber = null;

  if (this.recordSavedDuringForm) {

    this.recordSavedDuringForm = false;
    this.page = 1;

    this.loadRecords();

  }

}

showFilters = false;

toggleFilters(): void {
  this.showFilters = !this.showFilters;
}

}
