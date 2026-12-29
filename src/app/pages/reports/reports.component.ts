import { CommonModule } from '@angular/common';
import { Component, ChangeDetectorRef, DestroyRef, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import { AuthService } from '../../services/auth.service';
import { RecordsQuery, RecordsResponse, RECORD_COLUMNS, ExportResponse } from '../../services/records.service';

import { ExpiryReportsService, ExpiryOverview, ExpiryKind, EXPIRY_CATEGORIES, EXPIRY_HEADERS, EMPLOYEE_FINANCIAL_HEADERS, EmployeeFinancialRow, employeeFinancialCells, profileCells, expiryRows, csvDownload } from '../../services/expiry-reports.service';

type ReportType = 'summary' | 'client' | 'employee' | 'project' | 'profession' | 'jobTitle' | 'transfer' | 'renewal' | 'insurance' | 'saud' | 'due';
interface Group { name: string; records: number; uniqueEmployees: number; totalCostCharged: number; }
interface ReportData extends RecordsResponse { clientSummary: Group[]; projectSummary: Group[]; professionSummary: Group[]; jobTitleSummary: Group[]; employeeSummary?:EmployeeFinancialRow[]; missingIqamaRecords?:number; }
interface ResultRow { cells: (string | number)[]; }
const CATEGORIES = [
  { label: 'Sponsorship transfer', key: 'totalSponsorshipTransferCharges', color: '#43d8bb' },
  { label: 'Iqama renewal', key: 'totalIqamaRenewalCost', color: '#66bce4' },
  { label: 'Medical insurance', key: 'medicalInsuranceCost', color: '#b4a5ff' },
  { label: 'Saudization', key: 'totalSaudizationCharged', color: '#d3ad65' },
  { label: 'GOSI', key: 'totalGosiCharged', color: '#e79898' }
];
const DETAILS: Record<string, {label: string; key: string}[]> = {
  transfer: [{label:'Transfer cost',key:'sponsorshipTransferCost'},{label:'Profession change',key:'professionChangeCost'},{label:'Manual Jawazat fee',key:'manualTransferFee'}],
  renewal: [{label:'MOL fees',key:'totalMolFees'},{label:'Jawazat fees',key:'totalJawazatFees'},{label:'Jawazat fines',key:'totalJawazatFines'}],
  insurance: [{label:'Medical insurance cost',key:'medicalInsuranceCost'}],
  saud: [{label:'Total Saudization charged',key:'totalSaudizationCharged'},{label:'Total GOSI charged',key:'totalGosiCharged'}]
};
const DUE_FIELDS: Record<string,string> = {iqamaActualExpiryDate:'Iqama Actual Expiry Date',nextIqamaDueDate:'Next Due Date for Iqama Expiry',nextSaudizationDueDate:'Next Due Date for Saudization and GOSI',medicalExpiryDate:'Medical Insurance Expiry Date',qiwaExpiryDate:'QIWA Contract Expiry Date'};
@Component({selector:'app-reports',standalone:true,imports:[CommonModule,FormsModule],templateUrl:'./reports.component.html',styleUrl:'./reports.component.scss'})
export class ReportsComponent implements OnInit {
  private readonly destroyRef=inject(DestroyRef);
  private readonly cdr=inject(ChangeDetectorRef);
  readonly auth=inject(AuthService);
  private readonly expiryService=inject(ExpiryReportsService);
  expiryData:ExpiryOverview|null=null; expiryKind:ExpiryKind|null=null; expiryPage=1; readonly expiryPageSize=25;
  readonly types: {value:ReportType;label:string}[] = [
    {value:'summary',label:'Overall financial summary'},{value:'client',label:'Client-wise costs'},{value:'employee',label:'Employee-wise costs'},{value:'project',label:'Project-wise costs'},{value:'profession',label:'Profession-wise costs'},{value:'jobTitle',label:'Job title-wise costs'},{value:'transfer',label:'Sponsorship transfer charges'},{value:'renewal',label:'Iqama renewal charges'},{value:'insurance',label:'Medical insurance charges'},{value:'saud',label:'Saudization & GOSI charges'},{value:'due',label:'Stored due dates'}
  ];
  readonly dateFields=[{value:'',label:'All dates'},{value:'createdAt',label:'Record creation date'},{value:'iqamaChargedDate',label:'Iqama charged date'},{value:'saudizationChargedDate',label:'Saudization charged date'},{value:'medicalExpiryDate',label:'Medical insurance expiry'},{value:'qiwaExpiryDate',label:'QIWA contract expiry'},{value:'iqamaActualExpiryDate',label:'Iqama Actual Expiry Date'},{value:'nextIqamaDueDate',label:'Next Iqama Renewal Charge Date'},{value:'nextSaudizationDueDate',label:'Next Saudization / GOSI due'}];
  type:ReportType='summary'; activeType:ReportType='summary'; dateField=''; dateFrom=''; dateTo=''; search=''; client=''; clients:string[]=[]; project=''; profession=''; jobTitle=''; iqama=''; employeeId=''; includeDeleted=false; moreFilters=false;
  data:ReportData|null=null; applied:RecordsQuery|null=null; loading=false; exporting=false; error=''; notice='';
  ngOnInit():void {this.expiryService.getClients().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({next:r=>{this.clients=r.clients;this.cdr.markForCheck();},error:()=>{}});this.generate();}
  get quickRows(){return this.expiryData&&this.expiryKind?expiryRows(this.expiryData,this.expiryKind):[];}
  get quickPageRows(){return this.quickRows.slice((this.expiryPage-1)*this.expiryPageSize,this.expiryPage*this.expiryPageSize);}
  get quickPages(){return Math.ceil(this.quickRows.length/this.expiryPageSize);}
  get quickLabel(){return EXPIRY_CATEGORIES.find(c=>c.key===this.expiryKind)?.label??'';}
  quickExpiry(kind:ExpiryKind):void{if(this.loading||this.exporting)return;this.loading=true;this.error='';this.notice='';this.expiryService.getOverview(this.client).pipe(takeUntilDestroyed(this.destroyRef),finalize(()=>{this.loading=false;this.cdr.markForCheck();})).subscribe({next:data=>{this.expiryData=data;this.expiryKind=kind;this.expiryPage=1;this.notice='30-day expiry report generated.';},error:e=>{this.error=e?.message||'Unable to load expiry report.';}});}
  exportQuick():void{const kind=this.expiryKind;if(!kind||!this.quickRows.length||!this.expiryData)return;csvDownload([...EXPIRY_HEADERS,this.quickLabel,'Source Serial No.'],this.quickRows.map(e=>[...profileCells(e),e.dates[kind],e.sourceSerials[kind]]),`Next_30_Days_${kind}_${this.expiryData.window.from}.csv`);this.notice=`${this.quickRows.length} employees exported.`;}

  get dateOptions(){return this.type==='due'?this.dateFields.filter(f=>!!DUE_FIELDS[f.value]):this.dateFields;}
  get reportTitle():string{return this.types.find(t=>t.value===this.activeType)?.label || 'Financial report';}
  get count():number{return this.expiryKind?this.quickRows.length:this.data?.reportInfo.totalRecords??0;}
  get total():number{return this.data?.summary.totalCostCharged??0;}
  get employees():number{return this.data?.summary.uniqueEmployees??0;}
  get page():number{return this.data?.reportInfo.page??1;}
  get totalPages():number{return this.data?.reportInfo.totalPages??0;}
  amount(key:string):number{return this.data?.summary[key]??0;}
  get breakdown(){return CATEGORIES.map(c=>({...c,amount:this.amount(c.key),share:this.total?this.amount(c.key)/this.total*100:0}));}
  get grouped():boolean{return ['client','project','profession','jobTitle'].includes(this.activeType);}
  get groups():Group[]{return this.activeType==='client'?this.data?.clientSummary??[]:this.activeType==='project'?this.data?.projectSummary??[]:this.activeType==='profession'?this.data?.professionSummary??[]:this.data?.jobTitleSummary??[];}
  get dueColumns(){const fields=['Serial Number','Client Name','Employee Name','Employee Iqama Number','Employee Project',DUE_FIELDS[this.applied?.dateField??'']];return fields.map(f=>RECORD_COLUMNS.find(c=>c.field===f)).filter((c):c is typeof RECORD_COLUMNS[number]=>!!c);}
  get headers():string[]{if(this.activeType==='employee')return EMPLOYEE_FINANCIAL_HEADERS;return this.activeType==='due'?this.dueColumns.map(c=>c.label):this.grouped?[this.activeType==='client'?'Client Name':this.activeType==='project'?'Client / Project':this.activeType==='profession'?'Client / Profession':'Client / Job title','Records','Unique employees','Total cost (SAR)']:['Cost category','Amount (SAR)','Share of total (%)'];}
  get rows():ResultRow[]{
    if(!this.count)return [];
    if(this.activeType==='employee')return (this.data?.employeeSummary??[]).map(row=>({cells:employeeFinancialCells(row)}));
    if(this.activeType==='due')return (this.data?.records??[]).map(r=>({cells:this.dueColumns.map(c=>String(r[c.field]??''))}));
    if(this.grouped)return this.groups.map(g=>({cells:[g.name,g.records,g.uniqueEmployees,g.totalCostCharged]}));
    return (this.activeType==='summary'?CATEGORIES:DETAILS[this.activeType]??[]).map(c=>({cells:[c.label,this.amount(c.key),this.total?Math.round(this.amount(c.key)/this.total*10000)/100:0]}));
  }
  get canExport():boolean{if(this.expiryKind)return this.quickRows.length>0&&!this.loading&&!this.exporting;return !!this.data&&!!this.applied&&this.count>0&&this.rows.length>0&&!this.loading&&!this.exporting;}
  typeChanged():void{if(this.type==='employee')this.includeDeleted=false;if(this.type==='due'){if(!DUE_FIELDS[this.dateField])this.dateField='nextIqamaDueDate'; if(!this.dateFrom&&!this.dateTo){this.next30();}}}
  dateChanged():void{if(!this.dateField){this.dateFrom='';this.dateTo='';}}
  next30():void{const now=new Date();const day=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Riyadh',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);const p=(k:string)=>day.find(x=>x.type===k)?.value??'';this.dateFrom=`${p('year')}-${p('month')}-${p('day')}`;const end=new Date(this.dateFrom+'T00:00:00Z');end.setUTCDate(end.getUTCDate()+29);this.dateTo=end.toISOString().slice(0,10);}
  clear():void{if(this.loading||this.exporting)return;this.type='summary';this.dateField=this.dateFrom=this.dateTo=this.search=this.client=this.project=this.profession=this.jobTitle=this.iqama=this.employeeId='';this.includeDeleted=false;this.generate();}
  generate():void{if(this.loading||this.exporting)return;this.error='';this.notice='';if(this.dateField&&this.dateFrom&&this.dateTo&&this.dateFrom>this.dateTo){this.error='From date cannot be after To date.';return;}if(this.type==='due'&&(!DUE_FIELDS[this.dateField]||!this.dateFrom||!this.dateTo)){this.error='Select a due-date category and both dates.';return;}const q:RecordsQuery={page:1,pageSize:25,dateField:this.dateField,dateFrom:this.dateField?this.dateFrom:'',dateTo:this.dateField?this.dateTo:'',sortBy:'Serial Number',sortDirection:'desc',includeDeleted:this.type!=='employee'&&this.auth.isAdmin()&&this.includeDeleted,filters:{search:this.search.trim(),'Client Name':this.client.trim(),'Employee Project':this.project.trim(),'Employee Iqama Profession':this.profession.trim(),'Employee Job Title':this.jobTitle.trim(),'Employee Iqama Number':this.iqama.trim(),'Employee ID of Astra':this.employeeId.trim()}};this.load(q,this.type);}
  goPage(page:number):void{if(!this.applied||this.loading||this.exporting||page<1||page>this.totalPages)return;this.load({...this.applied,page},this.activeType);}
  private load(q:RecordsQuery,type:ReportType):void{this.loading=true;this.error='';this.notice='';this.auth.request<ReportData>(type==='employee'?'getEmployeeFinancialReport':'getReport',{...q}).pipe(takeUntilDestroyed(this.destroyRef),finalize(()=>{this.loading=false;this.cdr.markForCheck();})).subscribe({next:r=>{this.expiryKind=null;this.expiryData=null;this.data=r;this.applied=q;this.activeType=type;this.cdr.markForCheck();},error:e=>{this.error=e?.message||'Unable to load report. Previous successful report retained.';this.cdr.markForCheck();}});}
  display(value:string|number,index:number):string{if(typeof value!=='number')return value||'—';if((this.grouped&&index<3)||(this.activeType==='employee'&&index===6))return value.toLocaleString('en-US');return value.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});}
  private csvCell(value:string|number):string{let s=String(value);if(typeof value==='string'&&/^[\s]*[=+\-@]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';}
  private download(csv:string,filename:string,type='text/csv;charset=utf-8'):void{const url=URL.createObjectURL(new Blob([csv],{type}));const a=document.createElement('a');a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  export():void{if(!this.canExport)return;if(this.expiryKind){this.exportQuick();return;}if(!this.applied)return;this.error='';this.notice='';if(this.activeType!=='due'){const scope=this.applied.filters['Client Name']||'All Clients';const scoped=!this.grouped&&this.activeType!=='employee';const csv='\uFEFF'+[scoped?['Client Scope',...this.headers]:this.headers,...this.rows.map(r=>scoped?[scope,...r.cells]:r.cells)].map(row=>row.map(v=>this.csvCell(v)).join(',')).join('\r\n');this.download(csv,`Sponsorship_${this.activeType}_Report.csv`);this.notice=`${this.rows.length} report rows exported.`;return;}
    const columns=this.dueColumns;this.exporting=true;this.auth.request<ExportResponse>('exportReport',{...this.applied,columns:columns.map(c=>c.field),columnLabels:Object.fromEntries(columns.map(c=>[c.field,c.label]))}).pipe(takeUntilDestroyed(this.destroyRef),finalize(()=>{this.exporting=false;this.cdr.markForCheck();})).subscribe({next:r=>{if(r.totalColumns!==columns.length){this.error='Export column mismatch. Update Reports.gs before exporting.';return;}this.download(r.csv,r.filename,r.contentType);this.notice=`${r.totalRecords} matching records exported.`;},error:e=>{this.error=e?.message||'Export failed.';}});
  }
}
