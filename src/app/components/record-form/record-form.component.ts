import { CommonModule } from '@angular/common';
import {
  Component, DestroyRef, EventEmitter, HostListener,
  Input, OnInit, Output, inject
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import { AuthService } from '../../services/auth.service';
import {
  RecordsService, RecordValue, RecordActionResponse
} from '../../services/records.service';

type FieldKind = 'text' | 'amount' | 'months' | 'date';
interface Field {
  key: string;
  label: string;
  kind: FieldKind;
  required?: boolean;
}
interface Section {
  title: string;
  fields: Field[];
}
const IQAMA = 'Employee Iqama Number';
const NAME = 'Employee Name';
const BASIC = 'Employee Basic Salary';
const ALLOWANCES = [
  'Employee Housing Allowance', 'Employee Transportation Allowance',
  'Employee Food Allowance', 'Employee Mobile Allowance'
];
const RENEWAL_MONTHS = 'Iqama Renewal Months Required';
const RENEWAL_DATE = 'Iqama Renewal Charged Date';
const SAUD_MONTHS = 'Saudization Months to be Charged';
const SAUD_DATE = 'Saudization Charged Date';
const SAUD_RATE = 'Saudization Cost per month';
const QIWA = 'QIWA Contract Expiry Date';
const INSURANCE_DATE = 'Medical Insurance Expiry Date';
const CHARGES = [
  'Sponsorship Transfer Cost', 'Profession Change Cost',
  'Manual Transfer Fee for Jawazat', 'Iqama Renewal Jawazat Fine',
  'Medical Insurance Cost'
];
const SECTIONS: Section[] = [
  { title: 'Employee information', fields: [
    { key: 'Client Name', label: 'Client Name', kind: 'text', required: true },
    { key: IQAMA, label: 'Iqama number', kind: 'text', required: true },
    { key: NAME, label: 'Employee name', kind: 'text', required: true },
    { key: 'Employee ID of Astra', label: 'Employee ID', kind: 'text' },
    { key: 'Employee Project', label: 'Project', kind: 'text' },
    { key: 'Employee Iqama Profession', label: 'Iqama profession', kind: 'text' },
    { key: 'Employee Job Title', label: 'Job title', kind: 'text' },
    { key: QIWA, label: 'QIWA contract expiry', kind: 'date' }
  ]},
  { title: 'Salary & allowances · SAR', fields: [
    { key: BASIC, label: 'Basic salary', kind: 'amount' },
    { key: ALLOWANCES[0], label: 'Housing', kind: 'amount' },
    { key: ALLOWANCES[1], label: 'Transportation', kind: 'amount' },
    { key: ALLOWANCES[2], label: 'Food', kind: 'amount' },
    { key: ALLOWANCES[3], label: 'Mobile', kind: 'amount' }
  ]},
  { title: 'Sponsorship transfer · SAR', fields: [
    { key: 'Sponsorship Transfer Number', label: 'Transfer number', kind: 'text' },
    { key: CHARGES[0], label: 'Transfer cost', kind: 'amount' },
    { key: CHARGES[1], label: 'Profession change', kind: 'amount' },
    { key: CHARGES[2], label: 'Manual Jawazat fee', kind: 'amount' }
  ]},
  { title: 'Iqama renewal & medical insurance', fields: [
    { key: RENEWAL_MONTHS, label: 'Renewal months', kind: 'months' },
    { key: RENEWAL_DATE, label: 'Renewal charged date', kind: 'date' },
    { key: 'Iqama Actual Expiry Date', label: 'Iqama Actual Expiry Date', kind: 'date' },
    { key: CHARGES[3], label: 'Jawazat fine (SAR)', kind: 'amount' },
    { key: CHARGES[4], label: 'Insurance cost (SAR)', kind: 'amount' },
    { key: INSURANCE_DATE, label: 'Insurance expiry date', kind: 'date' }
  ]},
  { title: 'Saudization & GOSI', fields: [
    { key: SAUD_RATE, label: 'Monthly cost (SAR)', kind: 'amount' },
    { key: SAUD_MONTHS, label: 'Charged months', kind: 'months' },
    { key: SAUD_DATE, label: 'Charged date', kind: 'date' }
  ]}
];
const FIELDS = SECTIONS.flatMap(section => section.fields);
const LOOKUP_FIELDS = [...SECTIONS[0].fields.filter(f=>f.key!==IQAMA && f.key!=='Client Name'), ...SECTIONS[1].fields];

@Component({
  selector: 'app-record-form',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './record-form.component.html',
  styleUrl: './record-form.component.scss'
})
export class RecordFormComponent implements OnInit {
  @Input() serialNumber: string | null = null;
  @Output() closed = new EventEmitter<void>();
  @Output() saved = new EventEmitter<RecordActionResponse>();

  private readonly destroyRef = inject(DestroyRef);
  readonly sections = SECTIONS;
  readonly iqamaKey = IQAMA;
  values: Record<string, RecordValue> = {};
  errors: Record<string, string> = {};
  loading = false;
  lookingUp = false;
  saving = false;
  ready = false;
  errorMessage = '';
  clients: string[] = [];
  lookupMessage = '';
  successMessage = '';
  private initialSnapshot = '';
  private lastLookup = '';
  private copiedValues: Record<string, RecordValue> = {};
  private copiedIqama = '';

  constructor(private records: RecordsService, public auth: AuthService) {}

  get editing(): boolean { return !!this.serialNumber; }
  get permitted(): boolean {
    return this.editing ? this.auth.isAdmin() : this.auth.canCreateRecords();
  }

  ngOnInit(): void {
    this.records.getClients().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({next:r=>this.clients=r.clients,error:()=>{}});
    if (!this.permitted) {
      this.errorMessage = 'You do not have permission to change records.';
      return;
    }
    if (!this.editing) { this.reset(); return; }
    this.loadExisting();
  }

  loadExisting(): void {
    if (!this.serialNumber || !this.permitted || this.loading || this.saving) return;
    this.loading = true;
    this.ready = false;
    this.errorMessage = '';
    this.records.getRecord(this.serialNumber).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.loading = false)
    ).subscribe({
      next: record => {
        if (record.isDeleted) {
          this.errorMessage = 'Restore this record before editing.';
          return;
        }
        this.values = Object.fromEntries(FIELDS.map(f => [f.key, this.normalize(f, record[f.key])]));
        this.initialSnapshot = JSON.stringify(this.values);
        this.ready = true;
      },
      error: error => this.errorMessage = this.message(error)
    });
  }

  private today(): string {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Riyadh', year: 'numeric', month: '2-digit', day: '2-digit'
    }).formatToParts(new Date());
    const part = (type: string) => parts.find(p => p.type === type)?.value || '';
    return `${part('year')}-${part('month')}-${part('day')}`;
  }

  private defaults(): Record<string, RecordValue> {
    const today = this.today();
    return Object.fromEntries(FIELDS.map(f => [f.key,
      f.kind === 'amount' ? 0 :
      [RENEWAL_DATE, INSURANCE_DATE, SAUD_DATE].includes(f.key) ? today : ''
    ]));
  }

  private reset(): void {
    this.values = this.defaults();
    this.errors = {};
    this.errorMessage = '';
    this.lookupMessage = '';
    this.lastLookup = '';
    this.copiedIqama = '';
    this.copiedValues = {};
    this.initialSnapshot = JSON.stringify(this.values);
    this.ready = true;
  }

  private normalize(field: Field, value: RecordValue | undefined): RecordValue {
    if (value === null || value === undefined || value === '') return '';
    if (field.kind === 'amount' || field.kind === 'months') {
      const n = Number(value);
      return Number.isFinite(n) ? n : String(value);
    }
    return String(value);
  }

  change(field: Field, value: RecordValue): void {
    if (this.saving) return;
    this.values[field.key] = value ?? '';
    delete this.errors[field.key];
    if (field.key === IQAMA || field.key === 'Client Name') {
      const iqama = JSON.stringify([String(this.values['Client Name']??'').trim().toLowerCase(),String(this.values[IQAMA]??'').trim()]);
      if (this.copiedIqama && iqama !== this.copiedIqama) {
        const defaults = this.defaults();
        for (const f of LOOKUP_FIELDS) {
          if (this.values[f.key] === this.copiedValues[f.key]) {
            this.values[f.key] = defaults[f.key];
          }
        }
        this.copiedIqama = '';
        this.copiedValues = {};
        this.lookupMessage = 'Iqama changed. Verify the employee information.';
      }
      if (iqama !== this.lastLookup) this.lastLookup = '';
    }
  }

  lookup(force = false): void {
    if (this.editing || !this.ready || this.saving || this.lookingUp) return;
    const iqama = String(this.values[IQAMA] ?? '').trim();
    const client = String(this.values['Client Name']??'').trim();
    if (!client) { if(force) this.lookupMessage='Enter Client Name before lookup.'; return; }
    const identity = JSON.stringify([client.toLowerCase(),iqama]);
    if (!iqama || (!force && (identity === this.lastLookup || !/^\d{10}$/.test(iqama)))) return;
    this.lastLookup = identity;
    const snapshot = { ...this.values };
    this.lookingUp = true;
    this.lookupMessage = 'Searching previous records…';
    this.records.lookupEmployee(iqama,client).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.lookingUp = false)
    ).subscribe({
      next: result => {
        if (String(this.values[IQAMA] ?? '').trim() !== iqama || String(this.values['Client Name']??'').trim().toLowerCase() !== client.toLowerCase()) {
          this.lookupMessage = 'Iqama changed. Run lookup again.';
          return;
        }
        if (!result.found || !result.employee) {
          this.lookupMessage = 'No saved record with a current QIWA expiry. Enter details manually.';
          return;
        }
        const defaults = this.defaults();
        if (this.copiedIqama !== identity) this.copiedValues = {};
        for (const field of LOOKUP_FIELDS) {
          const previous = result.employee[field.key];
          // Only populate unchanged, empty/default inputs; never overwrite manual edits.
          if (previous !== '' && previous !== null && previous !== undefined &&
              this.values[field.key] === snapshot[field.key] &&
              (this.values[field.key] === '' || this.values[field.key] === defaults[field.key])) {
            const value = this.normalize(field, previous);
            this.values[field.key] = value;
            this.copiedValues[field.key] = value;
            delete this.errors[field.key];
          }
        }
        this.copiedIqama = identity;
        this.lookupMessage = 'Previous employee details loaded into empty/default fields. Review before saving.';
      },
      error: error => {
        this.lastLookup = '';
        this.lookupMessage = 'Lookup failed: ' + this.message(error);
      }
    });
  }

  private numeric(key: string): number | null {
    const value = this.values[key];
    if (value === '' || value === null || value === undefined) return null;
    const n = Number(value);
    return Number.isFinite(n) && n >= 0 ? n : null;
  }
  private months(key: string): number | null {
    const value = this.numeric(key);
    return value !== null && Number.isInteger(value) ? value : null;
  }
  private sum(values: (number | null)[]): number | null {
    return values.every(v => v === null) ? null : values.reduce<number>((a, b) => a + (b ?? 0), 0);
  }
  private round2(value: number): number { return Math.round((value + Number.EPSILON) * 100) / 100; }
  get totalSalary(): number | null { return this.sum([BASIC, ...ALLOWANCES].map(k => this.numeric(k))); }
  get mol(): number | null {
    const m = this.months(RENEWAL_MONTHS);
    return m === null ? null : this.round2(m * 9700 / 12);
  }
  get jawazat(): number | null {
    const m = this.months(RENEWAL_MONTHS);
    return m === null ? null : this.round2(m * 650 / 12);
  }
  get saudTotal(): number | null {
    const rate = this.numeric(SAUD_RATE), months = this.months(SAUD_MONTHS);
    return rate === null || months === null ? null : rate * months;
  }
  get gosiMonthly(): number | null {
    const basic = this.numeric(BASIC);
    return basic === null ? null : basic * .02;
  }
  get gosiTotal(): number | null {
    const rate = this.gosiMonthly, months = this.months(SAUD_MONTHS);
    return rate === null || months === null ? null : rate * months;
  }
  get totalCost(): number | null {
    return this.sum([...CHARGES.map(k => this.numeric(k)), this.mol, this.jawazat, this.saudTotal, this.gosiTotal]);
  }

  private validDate(value: string): boolean {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const d = new Date(value + 'T00:00:00Z');
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
  }
  private edate(dateKey: string, monthsKey: string): string {
    const raw = String(this.values[dateKey] ?? '');
    const months = this.months(monthsKey);
    if (!this.validDate(raw) || months === null) return '';
    const date = new Date(raw + 'T00:00:00Z');
    const day = date.getUTCDate();
    date.setUTCDate(1);
    date.setUTCMonth(date.getUTCMonth() + months);
    if (Number.isNaN(date.getTime()) || date.getUTCFullYear() > 9999) return '';
    const end = new Date(date);
    end.setUTCMonth(end.getUTCMonth() + 1, 0);
    date.setUTCDate(Math.min(day, end.getUTCDate()));
    return date.toISOString().slice(0, 10);
  }
  get nextIqama(): string { return this.edate(RENEWAL_DATE, RENEWAL_MONTHS); }
  get nextSaud(): string { return this.edate(SAUD_DATE, SAUD_MONTHS); }

  private validate(): boolean {
    this.errors = {};
    for (const f of FIELDS) {
      const value = this.values[f.key];
      const text = String(value ?? '').trim();
      if (!text) {
        if (f.required) this.errors[f.key] = 'Required.';
        continue;
      }
      if (f.kind === 'amount' && this.numeric(f.key) === null) this.errors[f.key] = 'Enter zero or more.';
      if (f.kind === 'months' && this.months(f.key) === null) this.errors[f.key] = 'Enter a whole number of zero or more.';
      if (f.kind === 'date' && !this.validDate(text)) this.errors[f.key] = 'Enter a valid date.';
      if (f.kind === 'text' && text.startsWith('=')) this.errors[f.key] = 'Text cannot start with an equals sign.';
    }
    if (this.months(RENEWAL_MONTHS) !== null && this.values[RENEWAL_DATE] && !this.nextIqama) this.errors[RENEWAL_MONTHS] = 'Check renewal months and date.';
    if (this.months(SAUD_MONTHS) !== null && this.values[SAUD_DATE] && !this.nextSaud) this.errors[SAUD_MONTHS] = 'Check charged months and date.';
    return Object.keys(this.errors).length === 0;
  }

  save(another = false): void {
    if (!this.permitted || !this.ready || this.loading || this.saving || this.lookingUp) return;
    this.errorMessage = '';
    this.successMessage = '';
    if (!this.validate()) {
      this.errorMessage = 'Please correct the highlighted fields.';
      return;
    }
    const payload: Record<string, RecordValue> = Object.fromEntries(FIELDS.map(f => {
      const value = this.values[f.key];
      return [f.key, typeof value === 'string' ? value.trim() : value ?? ''];
    }));
    this.saving = true;
    const request = this.serialNumber
      ? this.records.updateRecord(this.serialNumber, payload)
      : this.records.addRecord(payload);
    request.pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.saving = false)
    ).subscribe({
      next: result => {
        this.saved.emit(result);
        if (another && !this.editing) {
          this.reset();
          this.successMessage = `Saved ${result.serialNumber}. Ready for the next record.`;
        } else {
          this.initialSnapshot = JSON.stringify(this.values);
          this.closed.emit();
        }
      },
      error: error => this.errorMessage = this.message(error) + ' Check the grid before retrying if the connection was interrupted.'
    });
  }

  @HostListener('document:keydown.escape', ['$event'])
  escape(event: Event): void { event.preventDefault(); this.close(); }
  close(): void {
    if (this.saving) return;
    if (this.ready && JSON.stringify(this.values) !== this.initialSnapshot &&
      !window.confirm('Discard unsaved changes?')) return;
    this.closed.emit();
  }
  private message(error: unknown): string {
    return error instanceof Error ? error.message : 'The request could not be completed.';
  }
}
