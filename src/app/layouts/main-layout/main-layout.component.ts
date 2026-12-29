import { Component, signal, HostListener, OnInit, DestroyRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthService } from '../../services/auth.service';

interface NavigationItem { label: string; route: string; icon: string; adminOnly: boolean; available: boolean; }
@Component({ selector: 'app-main-layout', standalone: true, imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive], templateUrl: './main-layout.component.html', styleUrl: './main-layout.component.scss' })
export class MainLayoutComponent implements OnInit {
  private readonly destroyRef = inject(DestroyRef);
  sidebarCollapsed = signal(this.restoreSidebar());
  mobileMenuOpen = signal(false);
  profileMenuOpen = signal(false);
  now = signal(Date.now());
  loggingOut = false;
  readonly navigation: NavigationItem[] = [
    {label:'Dashboard',route:'/dashboard',icon:'dashboard',adminOnly:false,available:true},
    {label:'Employee Records',route:'/records',icon:'users',adminOnly:false,available:true},
    {label:'Financial Reports',route:'/reports',icon:'reports',adminOnly:false,available:true},
    {label:'User Management',route:'/users',icon:'shield',adminOnly:true,available:true}
  ];
  constructor(public auth: AuthService, public router: Router) {}
  ngOnInit(): void {
    const timer = setInterval(() => this.now.set(Date.now()), 1000);
    this.destroyRef.onDestroy(() => clearInterval(timer));
  }
  private restoreSidebar(): boolean { try { return localStorage.getItem('sponsorship_sidebar_collapsed') === 'true'; } catch { return false; } }
  get visibleNavigation(): NavigationItem[] { return this.navigation.filter(item => !item.adminOnly || this.auth.isAdmin()); }
  get pageTitle(): string { return this.navigation.find(nav => this.router.url.startsWith(nav.route))?.label || 'Workspace'; }
  get userInitial(): string { return (this.auth.currentUser()?.username || 'U').charAt(0).toUpperCase(); }
  get sessionActive(): boolean { return (this.auth.session()?.expiresAt ?? 0) > this.now(); }
  toggleSidebar(): void { this.sidebarCollapsed.update(v => !v); try { localStorage.setItem('sponsorship_sidebar_collapsed', String(this.sidebarCollapsed())); } catch {} }
  toggleMobileMenu(): void { this.profileMenuOpen.set(false); this.mobileMenuOpen.update(v => !v); }
  closeMobileMenu(): void { this.mobileMenuOpen.set(false); }
  toggleProfileMenu(): void { this.profileMenuOpen.update(v => !v); }
  @HostListener('document:keydown.escape') closeMenus(): void { this.profileMenuOpen.set(false); this.closeMobileMenu(); }
  @HostListener('window:resize') onResize(): void { if (window.innerWidth > 900) this.closeMobileMenu(); }
  changePassword(): void { this.closeMenus(); this.router.navigate(['/change-password']); }
  logout(): void {
    if (this.loggingOut) return;
    this.loggingOut = true;
    this.closeMenus();
    const finish = () => { this.auth.clearSession(); this.loggingOut = false; this.router.navigate(['/login'], {replaceUrl:true}); };
    this.auth.logout().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({next:finish,error:finish});
  }
}
