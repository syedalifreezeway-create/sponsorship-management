import { Injectable } from '@angular/core';
import { AuthService } from './auth.service';

export type ExpiryKind = 'iqamaActual' | 'iqama' | 'saud' | 'medical' | 'qiwa';
export const EXPIRY_CATEGORIES: {key: ExpiryKind; label: string; short: string; color: string}[] = [
  {key:'iqamaActual',label:'Iqama Actual Expiry Date',short:'Actual Iqama expiry',color:'#08766f'},
  {key:'iqama',label:'Next Iqama Renewal Charge Date',short:'Next Iqama charge',color:'#2185a1'},
  {key:'saud',label:'Saudization / GOSI Due',short:'Saudization',color:'#256caa'},
  {key:'medical',label:'Medical Insurance Expiry',short:'Insurance',color:'#7954a8'},
  {key:'qiwa',label:'QIWA Contract Expiry',short:'QIWA',color:'#96651f'}
];
export interface EmployeeProfile { clientName:string; employeeId:string; name:string; iqama:string; project:string; profession:string; jobTitle:string; }
export interface ExpiryEmployee extends EmployeeProfile { dates: Record<ExpiryKind,string>; sourceSerials:Record<ExpiryKind,string>; upcoming:ExpiryKind[]; }
export interface EmployeeFinancialRow extends EmployeeProfile { records:number; sponsorship:number; renewal:number; insurance:number; saud:number; gosi:number; total:number; }
export interface ExpiryOverview { clients:string[]; selectedClient:string; clientSummary:{name:string;records:number;uniqueEmployees:number;totalCostCharged:number}[]; window:{from:string;to:string}; counts:Record<ExpiryKind,number>; employees:ExpiryEmployee[]; upcomingEmployees:number; missingIqamaRecords:number; summary:Record<string,number>; monthlySummary:{month:string;recordsCreated:number;totalCostCharged:number}[]; }
export const EXPIRY_HEADERS = ['Client Name','Employee ID','Employee Name','Iqama Number','Project','Job Title'];
export const EMPLOYEE_FINANCIAL_HEADERS = [...EXPIRY_HEADERS,'Transactions','Sponsorship Charges (SAR)','Iqama Renewal (SAR)','Medical Insurance (SAR)','Saudization (SAR)','GOSI (SAR)','Total Cost (SAR)'];
export function employeeFinancialCells(row:EmployeeFinancialRow):(string|number)[]{return [row.clientName||'Unassigned',row.employeeId,row.name,row.iqama,row.project,row.jobTitle,row.records,row.sponsorship,row.renewal,row.insurance,row.saud,row.gosi,row.total];}
export function profileCells(row:EmployeeProfile):string[]{return [row.clientName||'Unassigned',row.employeeId,row.name,row.iqama,row.project,row.jobTitle];}
export function expiryRows(data:ExpiryOverview,kind:ExpiryKind):ExpiryEmployee[]{return data.employees.filter(e=>e.upcoming.includes(kind)).sort((a,b)=>a.dates[kind].localeCompare(b.dates[kind])||a.name.localeCompare(b.name));}
export function csvDownload(headers:string[],rows:(string|number)[][],filename:string):void{
  const escape=(value:string|number)=>{let s=String(value??'');if(typeof value==='string'&&(/^[\s]*[=+\-@]/.test(s)||/^[\t\r\n]/.test(s)))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
  const csv='\uFEFF'+[headers,...rows].map(row=>row.map(escape).join(',')).join('\r\n');
  const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
@Injectable({providedIn:'root'})
export class ExpiryReportsService {
  constructor(private auth:AuthService){}
  getOverview(clientName=''){return this.auth.request<ExpiryOverview>('getExpiryOverview',{clientName});}
  getClients(){return this.auth.request<{clients:string[]}>('getClients');}
}
