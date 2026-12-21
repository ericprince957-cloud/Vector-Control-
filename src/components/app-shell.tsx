'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  LayoutDashboard, Users, Send, Handshake, FolderKanban, Wallet, Receipt, Percent, Landmark,
  XCircle, CheckSquare, BarChart3, UsersRound, Settings, ScrollText, Menu, X, LogOut,
  PanelLeftClose, PanelLeftOpen, Search, Bell, ChevronDown, ChevronRight, Plus, ShieldCheck, Sun, Moon, StickyNote, MessagesSquare, Building2, Building, Inbox, Briefcase, UserPlus, LifeBuoy
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { ToastProvider } from './toast';
import { CommandPalette, type Command } from './command-palette';

export type ShellAlert = { id: string; label: string; href: string; tone: 'red' | 'amber' | 'gold' };

type Role = 'founder' | 'admin' | 'staff';

type NavItem = { href: string; label: string; icon: typeof LayoutDashboard; roles?: Role[] };
type NavGroup = { title: string; items: NavItem[] };

const REALTY_NAV: NavGroup[] = [
  {
    title: 'Realty workspace',
    items: [
      { href: '/realty/overview', label: 'Overview', icon: LayoutDashboard, roles: ['founder'] },
      { href: '/realty/properties', label: 'Properties', icon: Building, roles: ['founder'] },
      { href: '/realty/contacts', label: 'Contacts', icon: Users, roles: ['founder'] },
      { href: '/realty/enquiries', label: 'Enquiries', icon: Inbox, roles: ['founder'] },
      { href: '/realty/partnerships', label: 'Partnerships', icon: Handshake, roles: ['founder'] },
      { href: '/realty/deals', label: 'Deals', icon: Briefcase },
      { href: '/realty/checklist', label: 'Checklist', icon: CheckSquare, roles: ['founder'] }
    ]
  }
];

const SOLAR_NAV: NavGroup[] = [
  { title: 'SolarNaija', items: [
    { href: '/solar/overview', label: 'Overview', icon: LayoutDashboard, roles: ['founder'] },
    { href: '/solar/products', label: 'Products', icon: Building2, roles: ['founder'] },
    { href: '/solar/offers', label: 'Merchant offers', icon: Handshake, roles: ['founder'] },
    { href: '/solar/merchants', label: 'Merchants', icon: Building, roles: ['founder'] },
    { href: '/solar/programs', label: 'Affiliate programmes', icon: Percent, roles: ['founder'] },
    { href: '/solar/clicks', label: 'Outbound clicks', icon: BarChart3, roles: ['founder'] },
    { href: '/solar/commissions', label: 'Commissions', icon: Wallet, roles: ['founder'] },
    { href: '/solar/content', label: 'Editorial content', icon: ScrollText, roles: ['founder'] },
    { href: '/solar/settings', label: 'Settings', icon: Settings, roles: ['founder'] }
  ] }
];

const TRUST_NAV: NavGroup[] = [
  {
    title: 'Vector Trust',
    items: [
      { href: '/trust/overview', label: 'Overview', icon: LayoutDashboard, roles: ['founder'] },
      { href: '/trust/requests', label: 'Verification requests', icon: ShieldCheck, roles: ['founder'] },
      { href: '/trust/pilot-applications', label: 'Pilot applications', icon: UserPlus, roles: ['founder'] },
      { href: '/trust/users', label: 'Users', icon: Users, roles: ['founder'] },
      { href: '/trust/audit', label: 'Review audit', icon: ScrollText, roles: ['founder'] },
      { href: '/trust/support', label: 'Customer support', icon: LifeBuoy, roles: ['founder'] }
    ]
  }
];

const NAV: NavGroup[] = [
  {
    title: 'Workspace',
    items: [
      { href: '/overview', label: 'Overview', icon: LayoutDashboard },
      { href: '/tasks', label: 'Checklist', icon: CheckSquare },
      { href: '/notes', label: 'Notes', icon: StickyNote },
      { href: '/chat', label: 'Team chat', icon: MessagesSquare },
      { href: '/private-chat', label: 'Chat', icon: MessagesSquare, roles: ['founder'] },
      { href: '/private-chat', label: 'Message Admin', icon: MessagesSquare, roles: ['staff'] }
    ]
  },
  {
    title: 'Sales',
    items: [
      { href: '/whatsapp', label: 'WhatsApp', icon: Inbox },
      { href: '/outreach', label: 'Outreach', icon: Send },
      { href: '/deals', label: 'Deals', icon: Handshake },
      { href: '/rejections', label: 'Rejections', icon: XCircle }
    ]
  },
  {
    title: 'Delivery',
    items: [
      { href: '/live-clients', label: 'Live clients', icon: UsersRound },
      { href: '/projects', label: 'Projects', icon: FolderKanban }
    ]
  },
  {
    title: 'Finance',
    items: [
      { href: '/finance', label: 'Payments & expenses', icon: Wallet, roles: ['founder', 'admin'] },
      { href: '/invoices', label: 'Invoice generator', icon: Receipt, roles: ['founder', 'admin'] },
      { href: '/banking', label: 'Banking', icon: Landmark, roles: ['founder', 'admin'] },
      { href: '/expenses', label: 'Expenses', icon: Receipt, roles: ['founder', 'admin'] },
      { href: '/commissions', label: 'Commissions', icon: Percent },
      { href: '/reports', label: 'Reports', icon: BarChart3, roles: ['founder', 'admin'] }
    ]
  },
  {
    title: 'Administration',
    items: [
      { href: '/staff', label: 'Staff', icon: UsersRound, roles: ['founder'] },
      { href: '/recruitment', label: 'Recruitment', icon: UserPlus, roles: ['founder'] },
      { href: '/audit', label: 'Audit log', icon: ScrollText, roles: ['founder'] },
      { href: '/support-inbox', label: 'TESTIFY ONE support', icon: LifeBuoy, roles: ['founder', 'admin'] },
      { href: '/settings', label: 'Settings', icon: Settings }
    ]
  }
];

function visible(item: NavItem, role: Role) {
  return !item.roles || item.roles.includes(role);
}

function Brand({ collapsed, company = 'Vector Codes' }: { collapsed?: boolean; company?: string }) {
  return (
    <Link href={company === 'Vectors Realty' ? '/realty/overview' : company === 'Vector Trust' ? '/trust/overview' : company === 'SolarNaija' ? '/solar/overview' : '/overview'} className="flex items-center gap-3" aria-label="Vector Control home">
      <Image src="/logo.png" alt="" width={32} height={32} className="h-8 w-8 shrink-0 rounded-full" priority />
      {!collapsed ? (
        <div className="min-w-0 leading-tight">
          <p className="truncate text-sm font-semibold tracking-wide">Vector Control</p>
          <p className="text-[10px] uppercase tracking-[0.18em] text-muted">{company}</p>
        </div>
      ) : null}
    </Link>
  );
}

function CompanySwitcher({ isRealty, isTrust, isSolar, compact = false }: { isRealty: boolean; isTrust: boolean; isSolar: boolean; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useOutsideClose(ref, () => setOpen(false), open);
  return (
    <div ref={ref} className="relative shrink-0">
      <button type="button" aria-expanded={open} aria-haspopup="menu" onClick={() => setOpen((value) => !value)}
        className="flex h-8 items-center gap-1.5 rounded-[5px] border border-line bg-surface-2 px-2 text-[11px] font-medium text-muted transition-colors hover:border-gold/50 hover:text-gold">
        <Building2 size={13} aria-hidden />
        {!compact ? <span>Switch</span> : <span className="sr-only">Switch company</span>}
        <ChevronDown size={12} aria-hidden />
      </button>
      {open ? (
        <div role="menu" className="absolute left-0 top-full z-50 mt-2 w-48 overflow-hidden rounded-[6px] border border-line-strong bg-surface py-1 shadow-xl shadow-black/50">
          <p className="px-3 py-2 text-[9px] font-semibold uppercase tracking-[0.16em] text-muted">Switch company</p>
          <Link href="/overview" role="menuitem" onClick={() => setOpen(false)}
            className={cn("flex items-center gap-2 px-3 py-2.5 text-xs transition-colors hover:bg-surface-2", !isRealty && !isTrust ? "text-gold" : "text-text")}>
            <Building2 size={14} aria-hidden /> Vector Codes
            {!isRealty && !isTrust ? <span className="ml-auto text-[10px]">Current</span> : null}
          </Link>
          <Link href="/realty/overview" role="menuitem" onClick={() => setOpen(false)}
            className={cn("flex items-center gap-2 px-3 py-2.5 text-xs transition-colors hover:bg-surface-2", isRealty ? "text-gold" : "text-text")}>
            <Building size={14} aria-hidden /> Vectors Realty
            {isRealty ? <span className="ml-auto text-[10px]">Current</span> : null}
          </Link>
          <Link href="/solar/overview" role="menuitem" onClick={() => setOpen(false)}
            className={cn("flex items-center gap-2 px-3 py-2.5 text-xs transition-colors hover:bg-surface-2", isSolar ? "text-gold" : "text-text")}>
            <Sun size={14} aria-hidden /> SolarNaija
            {isSolar ? <span className="ml-auto text-[10px]">Current</span> : null}
          </Link>
          <Link href="/trust/overview" role="menuitem" onClick={() => setOpen(false)}
            className={cn("flex items-center gap-2 px-3 py-2.5 text-xs transition-colors hover:bg-surface-2", isTrust ? "text-gold" : "text-text")}>
            <ShieldCheck size={14} aria-hidden /> Vector Trust
            {isTrust ? <span className="ml-auto text-[10px]">Current</span> : null}
          </Link>
        </div>
      ) : null}
    </div>
  );
}

function NavLinks({ role, collapsed, onNavigate, isRealty = false, isTrust = false, isSolar = false }: { role: Role; collapsed?: boolean; onNavigate?: () => void; isRealty?: boolean; isTrust?: boolean; isSolar?: boolean }) {
  const pathname = usePathname();
  const groups = isSolar ? SOLAR_NAV : isTrust ? TRUST_NAV : isRealty ? REALTY_NAV : NAV;
  return (
    <nav aria-label="Primary" className="vc-scroll flex-1 overflow-y-auto px-4 pb-4">
      {groups.map((group) => {
        const items = group.items.filter((i) => visible(i, role));
        if (!items.length) return null;
        return (
          <div key={group.title} className="mt-4 first:mt-1">
            {!collapsed ? (
              <p className="vc-eyebrow px-3 pb-1.5 !text-muted/60">{group.title}</p>
            ) : (
              <div className="mx-3 mb-1 border-t border-line" aria-hidden />
            )}
            <ul className="space-y-0.5">
              {items.map((item) => {
                const active = pathname === item.href || pathname.startsWith(item.href + '/');
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      title={collapsed ? item.label : undefined}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'relative flex min-h-10 items-center gap-3 rounded-full px-3.5 py-1.5 text-[13px] transition-colors',
                        collapsed && 'justify-center px-0',
                        active ? 'bg-nav font-medium text-nav-fg shadow-sm' : 'text-muted hover:bg-surface-2 hover:text-text'
                      )}
                    >
                      <item.icon size={17} strokeWidth={active ? 2.2 : 1.8} aria-hidden />
                      {!collapsed ? item.label : <span className="sr-only">{item.label}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}

function useOutsideClose(ref: React.RefObject<HTMLElement | null>, close: () => void, active: boolean) {
  useEffect(() => {
    if (!active) return;
    const onDown = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) close(); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [ref, close, active]);
}

function NotificationMenu({ alerts }: { alerts: ShellAlert[] }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useOutsideClose(ref, () => setOpen(false), open);
  const dot = { red: 'bg-danger', amber: 'bg-warn', gold: 'bg-gold' };
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-label={`Notifications${alerts.length ? `, ${alerts.length} need attention` : ''}`}
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen(!open)}
        className="vc-roundbtn relative"
      >
        <Bell size={18} aria-hidden />
        {alerts.length ? <span className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-danger" aria-hidden /> : null}
      </button>
      {open ? (
        <div role="menu" className="absolute right-0 z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-[6px] border border-line-strong bg-surface shadow-xl shadow-black/60">
          <p className="border-b border-line px-4 py-3 text-xs font-semibold uppercase tracking-wider text-muted">Needs attention</p>
          {alerts.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-muted">Nothing needs attention.</p>
          ) : (
            <ul className="max-h-80 overflow-y-auto">
              {alerts.map((a) => (
                <li key={a.id}>
                  <Link href={a.href} role="menuitem" onClick={() => setOpen(false)} className="flex items-start gap-3 border-b border-line/60 px-4 py-3 text-sm last:border-0 hover:bg-surface-2">
                    <span className={cn('mt-1.5 h-2 w-2 shrink-0 rounded-full', dot[a.tone])} aria-hidden />
                    {a.label}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}

function UserMenu({ fullName, email, role, logout }: { fullName: string; email: string; role: Role; logout: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useOutsideClose(ref, () => setOpen(false), open);
  const initials = fullName.split(/\s+/).map((p) => p[0]).slice(0, 2).join('').toUpperCase() || 'V';
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Account menu"
        onClick={() => setOpen(!open)}
        className="flex min-h-10 items-center gap-2 rounded-full pr-2 hover:bg-surface-2"
      >
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-nav text-xs font-semibold text-nav-fg">{initials}</span>
        <span className="hidden text-left leading-tight sm:block">
          <span className="block max-w-32 truncate text-xs font-medium">{fullName}</span>
          <span className="block text-[10px] capitalize text-muted">{role}</span>
        </span>
        <ChevronDown size={14} className="hidden text-muted sm:block" aria-hidden />
      </button>
      {open ? (
        <div role="menu" className="absolute right-0 z-50 mt-2 w-64 rounded-[6px] border border-line-strong bg-surface shadow-xl shadow-black/60">
          <div className="border-b border-line px-4 py-3">
            <p className="truncate text-sm font-medium">{fullName}</p>
            <p className="truncate text-xs text-muted">{email}</p>
          </div>
          <Link href="/settings" role="menuitem" onClick={() => setOpen(false)} className="flex items-center gap-2 px-4 py-2.5 text-sm text-muted hover:bg-surface-2 hover:text-text">
            <ShieldCheck size={15} aria-hidden /> Account &amp; security
          </Link>
          <form action={logout} className="border-t border-line">
            <button type="submit" role="menuitem" className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm text-muted hover:bg-surface-2 hover:text-danger">
              <LogOut size={15} aria-hidden /> Sign out
            </button>
          </form>
        </div>
      ) : null}
    </div>
  );
}

const LABELS: Record<string, string> = Object.fromEntries(
  [...NAV, ...REALTY_NAV, ...TRUST_NAV, ...SOLAR_NAV].flatMap((g) => g.items.map((i) => [i.href.split('/').filter(Boolean)[0] === 'realty' ? i.href : i.href, i.label]))
);

function Breadcrumbs({ pathname }: { pathname: string }) {
  const parts = pathname.split('/').filter(Boolean);
  const isRealty = parts[0] === 'realty';
  const isTrust = parts[0] === 'trust';
  const isSolar = parts[0] === 'solar';
  const root = isSolar ? 'SolarNaija' : isTrust ? 'Vector Trust' : isRealty ? 'Vectors Realty' : 'Vector Codes';
  const section = '/' + parts.slice(0, (isRealty || isTrust || isSolar) ? 2 : 1).join('/');
  const sectionLabel = LABELS[section] ?? (parts[(isRealty || isTrust) ? 1 : 0] ?? 'Overview').replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  const detail = parts.length > ((isRealty || isTrust) ? 2 : 1);
  return (
    <nav aria-label="Breadcrumb" className="hidden min-w-0 items-center gap-1.5 text-xs text-muted md:flex">
      <span>{root}</span>
      <ChevronRight size={12} aria-hidden />
      {detail ? <Link href={section} className="hover:text-gold">{sectionLabel}</Link> : <span className="font-medium text-text">{sectionLabel}</span>}
      {detail ? <><ChevronRight size={12} aria-hidden /><span className="font-medium text-text">Details</span></> : null}
    </nav>
  );
}

const QUICK_CREATE: { label: string; href: string; roles?: Role[] }[] = [
  { label: 'Add lead', href: '/outreach' },
  { label: 'New task', href: '/tasks' },
  { label: 'New note', href: '/notes' },
  { label: 'Record expense', href: '/expenses', roles: ['founder', 'admin'] },
  { label: 'New project', href: '/projects', roles: ['founder', 'admin'] }
];

function QuickCreate({ role }: { role: Role }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useOutsideClose(ref, () => setOpen(false), open);
  return (
    <div ref={ref} className="relative hidden sm:block">
      <button type="button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}
        className="flex h-10 items-center gap-1.5 rounded-full bg-gold px-5 text-xs font-semibold text-on-gold hover:bg-gold-light">
        <Plus size={14} aria-hidden /> Create
      </button>
      {open ? (
        <div role="menu" className="absolute right-0 z-50 mt-2 w-48 overflow-hidden rounded-[8px] border border-line-strong bg-surface py-1 shadow-xl shadow-black/50">
          {QUICK_CREATE.filter((q) => !q.roles || q.roles.includes(role)).map((q) => (
            <Link key={q.label} href={q.href} role="menuitem" onClick={() => setOpen(false)} className="block px-3 py-2 text-sm text-muted hover:bg-surface-2 hover:text-text">{q.label}</Link>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function AppShell({ role, fullName, email, alerts, mustChangePassword = false, bankDetailsMissing = false, logout, children }: {
  role: Role;
  fullName: string;
  email: string;
  alerts: ShellAlert[];
  mustChangePassword?: boolean;
  bankDetailsMissing?: boolean;
  logout: () => Promise<void>;
  children: ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [theme, setTheme] = useState<'dark' | 'light'>('light');
  const [bankReminderOpen, setBankReminderOpen] = useState(false);
  const router = useRouter();
  const pathname = usePathname();
  const isRealty = pathname.startsWith('/realty');
  const isTrust = pathname.startsWith('/trust');
  const isSolar = pathname.startsWith('/solar');
  const workspaceName = isSolar ? 'SolarNaija' : isTrust ? 'Vector Trust' : isRealty ? 'Vectors Realty' : 'Vector Codes';

  // Restore sidebar preference (per browser) after hydration.
  useEffect(() => {
    try { setCollapsed(localStorage.getItem('vc-sidebar') === 'collapsed'); } catch { /* storage unavailable */ }
    try {
      const saved = localStorage.getItem('vc-theme');
      const next = saved === 'dark' ? 'dark' : 'light';
      setTheme(next);
      document.documentElement.dataset.theme = next;
    } catch { document.documentElement.dataset.theme = 'light'; }
  }, []);
  useEffect(() => { setDrawer(false); }, [pathname]);
  useEffect(() => { if (role !== 'staff' || !bankDetailsMissing) { setBankReminderOpen(false); return; } setBankReminderOpen(true); const id = window.setInterval(() => setBankReminderOpen(true), 7200000); return () => window.clearInterval(id); }, [role, bankDetailsMissing]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPaletteOpen((v) => !v); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  function toggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem('vc-theme', next); } catch { /* ignore */ }
  }

  function toggle() {
    const next = !collapsed;
    setCollapsed(next);
    try { localStorage.setItem('vc-sidebar', next ? 'collapsed' : 'open'); } catch { /* ignore */ }
  }

  const commands: Command[] = [
    ...(isSolar ? SOLAR_NAV : isTrust ? TRUST_NAV : isRealty ? REALTY_NAV : NAV).flatMap((g) => g.items.filter((i) => visible(i, role)).map((i) => ({ id: i.href, label: i.label, group: 'Go to · ' + g.title, href: i.href }))),
    ...QUICK_CREATE.filter((q) => !q.roles || q.roles.includes(role)).map((q) => ({ id: 'c-' + q.label, label: q.label, group: 'Create', href: q.href })),
    { id: 'theme', label: theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode', group: 'Preferences', run: toggleTheme }
  ];

  return (
    <ToastProvider>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[200] focus:rounded focus:bg-gold focus:px-3 focus:py-2 focus:text-on-gold">
        Skip to content
      </a>

      {role === 'staff' && bankDetailsMissing ? (
        <div className="fixed inset-x-0 top-0 z-[90] border-b border-gold/40 bg-[#17130a] px-4 py-2.5 text-white shadow-lg">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 text-xs">
            <span><strong className="text-[#D4AF37]">Action required:</strong> Add your bank details in Commissions so your approved commission can be paid without delay.</span>
            <Link href="/commissions" className="rounded border border-[#D4AF37]/60 px-3 py-1.5 font-semibold text-[#D4AF37]">Add bank details</Link>
          </div>
        </div>
      ) : null}
      {bankReminderOpen ? (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-[100] flex items-center justify-center bg-black/65 p-4">
          <div className="w-full max-w-md rounded-xl border border-gold/40 bg-surface p-6 shadow-2xl">
            <p className="text-xs font-semibold uppercase tracking-widest text-gold">Vector Codes · Commission setup</p>
            <h2 className="mt-2 text-xl font-semibold text-text">Add your bank details</h2>
            <p className="mt-2 text-sm leading-6 text-muted">Please add your bank name, account name and 10-digit account number. This reminder will remain on your workspace until you submit your details.</p>
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button type="button" onClick={() => setBankReminderOpen(false)} className="rounded border border-line px-4 py-2 text-sm text-muted">Remind me later</button>
              <Link href="/commissions" onClick={() => setBankReminderOpen(false)} className="rounded bg-gold px-4 py-2 text-sm font-semibold text-black">Add bank details</Link>
            </div>
          </div>
        </div>
      ) : null}
      {/* Desktop sidebar */}
      <aside
        className={cn(
          'vc-sidebar fixed inset-y-0 left-0 z-30 hidden flex-col transition-[width] duration-200 lg:flex',
          collapsed ? 'w-[68px]' : 'w-60'
        )}
      >
        <div className={cn('flex h-[72px] shrink-0 items-center', collapsed ? 'justify-center' : 'justify-between gap-2 px-5')}>
          <Brand collapsed={collapsed} company={workspaceName} />
          {role === 'founder' && !collapsed ? <CompanySwitcher isRealty={isRealty} isTrust={isTrust} isSolar={isSolar} /> : null}
        </div>
        <NavLinks role={role} collapsed={collapsed} isRealty={isRealty} isTrust={isTrust} />
        {!collapsed ? (
          <div className="mx-4 mb-2 flex items-center gap-2 rounded-full bg-surface-2 px-3 py-2 text-[11px] text-muted">
            <span className="vc-led vc-led-live" aria-hidden />
            <span className="flex-1 truncate">Operational</span>
            <span className="capitalize text-gold">{role}</span>
          </div>
        ) : null}
        <button
          type="button"
          onClick={toggle}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="flex h-11 items-center justify-center gap-2 text-xs text-muted hover:text-text"
        >
          {collapsed ? <PanelLeftOpen size={16} aria-hidden /> : <><PanelLeftClose size={16} aria-hidden /> Collapse</>}
        </button>
      </aside>

      {/* Mobile drawer */}
      {drawer ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/75" onClick={() => setDrawer(false)} aria-hidden />
          <div className="vc-sidebar absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col">
            <div className="flex h-14 items-center justify-between gap-2 border-b border-line px-4">
              <Brand company={workspaceName} />
              <div className="flex items-center gap-1">
                {role === 'founder' ? <CompanySwitcher isRealty={isRealty} isTrust={isTrust} /> : null}
                <button type="button" aria-label="Close menu" onClick={() => setDrawer(false)} className="flex h-10 w-10 items-center justify-center text-muted">
                  <X size={20} />
                </button>
              </div>
            </div>
            <NavLinks role={role} isRealty={isRealty} isTrust={isTrust} isSolar={isSolar} onNavigate={() => setDrawer(false)} />
          </div>
        </div>
      ) : null}

      <div className={cn('min-h-screen transition-[padding] duration-150', collapsed ? 'lg:pl-[100px]' : 'lg:pl-[272px]')}>
        <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} commands={commands} />
        {/* Top navigation */}
        <header className="vc-topbar flex h-[72px] items-center gap-2 px-3 sm:px-8">
          <button type="button" aria-label="Open menu" onClick={() => setDrawer(true)} className="flex h-10 w-10 items-center justify-center rounded-[5px] text-muted hover:bg-surface-2 lg:hidden">
            <Menu size={20} />
          </button>
          <div className="flex shrink-0 items-center gap-2 lg:hidden">
            <Brand collapsed company={workspaceName} />
          </div>
          <Breadcrumbs pathname={pathname} />

          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            aria-label="Open command search"
            className="vc-roundbtn ml-auto !w-10 sm:ml-4 sm:!w-60 sm:justify-start sm:gap-2 sm:px-4 text-xs !text-muted"
          >
            <Search size={14} aria-hidden />
            <span className="hidden flex-1 text-left sm:block">Search or jump to…</span>
            <span className="vc-kbd hidden sm:inline">Ctrl K</span>
          </button>

          <div className="flex items-center gap-2">
            <QuickCreate role={role} />
            <button type="button" onClick={toggleTheme} aria-label={"Switch to " + (theme === "dark" ? "light" : "dark") + " mode"} className="vc-roundbtn">
              {theme === "dark" ? <Sun size={17} aria-hidden /> : <Moon size={17} aria-hidden />}
            </button>
            <NotificationMenu alerts={alerts} />
            <UserMenu fullName={fullName} email={email} role={role} logout={logout} />
          </div>
        </header>

        {mustChangePassword ? (
          <div role="alert" className="sticky top-0 z-30 border-b border-amber-700 bg-amber-950 px-4 py-2.5 text-sm text-amber-100">
            <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-2">
              <p><strong className="font-semibold">Change your password as soon as you log in.</strong> Your account is still using the temporary default password.</p>
              <Link href="/reset-password" className="rounded-[5px] bg-gold px-3 py-1 text-xs font-semibold text-on-gold hover:bg-gold-light">Change password</Link>
            </div>
          </div>
        ) : null}
        <main id="main" className="mx-auto w-full max-w-[1400px] px-3 py-6 sm:px-6 sm:py-8">{children}</main>
      </div>
    </ToastProvider>
  );
}
