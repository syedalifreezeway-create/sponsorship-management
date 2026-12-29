import { CommonModule } from '@angular/common';
import { Component, ChangeDetectorRef, DestroyRef, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import { ExpiryReportsService, ExpiryOverview, ExpiryKind, EXPIRY_CATEGORIES, EXPIRY_HEADERS, profileCells, csvDownload } from '../../services/expiry-reports.service';
@Component({selector:'app-dashboard',standalone:true,imports:[CommonModule,FormsModule],templateUrl:'./dashboard.component.html',styleUrls:['./dashboard.component.scss','./iqama-expiry-tiles.scss']})
export class DashboardComponent implements OnInit {
  private readonly service=inject(ExpiryReportsService);private readonly destroyRef=inject(DestroyRef);private readonly cdr=inject(ChangeDetectorRef);
  readonly categories=EXPIRY_CATEGORIES;
  readonly costCategories=[{label:'Sponsorship charges',key:'totalSponsorshipTransferCharges',color:'#43d8bb'},{label:'Iqama renewal',key:'totalIqamaRenewalCost',color:'#66bce4'},{label:'Medical insurance',key:'medicalInsuranceCost',color:'#b4a5ff'},{label:'Saudization',key:'totalSaudizationCharged',color:'#d3ad65'},{label:'GOSI',key:'totalGosiCharged',color:'#e79898'}];
  readonly details=[{label:'Transfer cost',key:'sponsorshipTransferCost'},{label:'Profession change',key:'professionChangeCost'},{label:'Manual transfer fee',key:'manualTransferFee'},{label:'MOL fees',key:'totalMolFees'},{label:'Jawazat fees',key:'totalJawazatFees'},{label:'Jawazat fines',key:'totalJawazatFines'}];
  client = ''; data:ExpiryOverview|null=null;loading=false;error='';selection:ExpiryKind|'all'|'upcoming'='all';search='';page=1;readonly pageSize=25;
  ngOnInit(){this.refresh();}
  refresh(){if(this.loading)return;this.loading=true;this.error='';this.service.getOverview(this.client).pipe(takeUntilDestroyed(this.destroyRef),finalize(()=>{this.loading=false;this.cdr.markForCheck();})).subscribe({next:data=>{this.data=data;this.page=1;},error:e=>{this.client=this.data?.selectedClient??'';this.error=e?.message||'Unable to load dashboard.';}});}
  amount(key:string){return this.data?.summary[key]??0;}
  count(key:ExpiryKind){return this.data?.counts[key]??0;}
  get total(){return this.amount('totalCostCharged');}
  get months() {
    if (!this.data) return [];
    const [year, month] = this.data.window.from.split('-').map(Number);
    const recorded = new Map(this.data.monthlySummary.map(m => [m.month, m]));
    return Array.from({length: 6}, (_, i) => {
      const date = new Date(Date.UTC(year, month - 1 - (5 - i), 1));
      const key = date.toISOString().slice(0, 7);
      const row = recorded.get(key);
      return { month: key, label: date.toLocaleDateString('en-GB', {month:'short', timeZone:'UTC'}), totalCostCharged: row?.totalCostCharged ?? 0, recordsCreated: row?.recordsCreated ?? 0 };
    });
  }
  get costTotal() { return this.costCategories.reduce((sum,c) => sum + Math.max(0, this.amount(c.key)), 0); }
  costShare(key: string) { return this.costTotal > 0 ? Math.max(0,this.amount(key)) / this.costTotal * 100 : 0; }
  get donutGradient() {
    if (!this.costTotal) return '#294744';
    let offset = 0;
    return 'conic-gradient(' + this.costCategories.map(c => {
      const start = offset; offset += this.costShare(c.key);
      return `${c.color} ${start}% ${Math.min(100,offset)}%`;
    }).join(', ') + ')';
  }
  get monthScale() {
    const max = this.maxMonth;
    const magnitude = Math.pow(10, Math.floor(Math.log10(max / 4)));
    const step = Math.ceil(max / 4 / magnitude) * magnitude;
    return step * 4;
  }
  get axisTicks() { return [1,.75,.5,.25,0].map(f => this.monthScale*f); }
  get maxMonth(){return Math.max(1,...this.months.map(m=>m.totalCostCharged));}
  get maxExpiry(){return Math.max(1,...this.categories.map(c=>this.count(c.key)));}
  get selectedLabel(){return this.selection==='all'?'All employees':this.selection==='upcoming'?'Employees with upcoming expiries':this.categories.find(c=>c.key===this.selection)?.label??'';}
  select(kind:ExpiryKind|'all'|'upcoming',scroll=true){this.selection=kind;this.search='';this.page=1;if(scroll)document.getElementById('expiry-employee-grid')?.scrollIntoView({behavior:'smooth',block:'start'});}
  get filtered(){const selected=this.selection;const q=this.search.trim().toLowerCase();const rows=(this.data?.employees??[]).filter(e=>(selected==='all'||(selected==='upcoming'?e.upcoming.length>0:e.upcoming.includes(selected)))&&(!q||[e.clientName,e.employeeId,e.name,e.iqama,e.project,e.jobTitle].join(' ').toLowerCase().includes(q)));return selected==='all'||selected==='upcoming'?rows:rows.sort((a,b)=>a.dates[selected].localeCompare(b.dates[selected])||a.name.localeCompare(b.name));}
  get totalPages(){return Math.ceil(this.filtered.length/this.pageSize);}
  get pageRows(){return this.filtered.slice((this.page-1)*this.pageSize,this.page*this.pageSize);}
  get displayedCategories(){const s=this.selection;return s==='all'||s==='upcoming'?this.categories:this.categories.filter(c=>c.key===s);}
  exportGrid(){if(this.loading||!this.filtered.length)return;const cats=this.displayedCategories;csvDownload([...EXPIRY_HEADERS,...cats.map(c=>c.label)],this.filtered.map(e=>[...profileCells(e),...cats.map(c=>e.dates[c.key])]),`Dashboard_${this.selection}_${this.data?.window.from??''}.csv`);}
}
