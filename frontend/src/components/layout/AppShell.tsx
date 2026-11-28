import React, { useState, useRef, useEffect } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutGrid,
  Monitor,
  FileText,
  Wrench,
  History,
  Check,
  Bell,
  Users,
  AlertTriangle,
  BarChart3,
  Search,
  MoreHorizontal,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { BrandLogo, WatermarkShield } from '../ui/BrandLogo';
import { Avatar } from '../ui/Badges';
import type { UserRole } from '../../types';

interface NavItem {
  label: string;
  to: string;
  icon: React.ReactNode;
  badge?: number;
  redDot?: boolean;
}

interface NavSection {
  title: string;
  items: NavItem[];
}

function getNavSections(role: UserRole, badges: { unreadNotifications: number; repairRequestsBadge: number }): NavSection[] {
  if (role === 'Maintenance Staff') {
    return [
      {
        title: 'MENU',
        items: [
          {
            label: 'My requests',
            to: '/staff/requests',
            icon: <Wrench className="h-4 w-4" />,
            badge: badges.repairRequestsBadge,
          },
        ],
      },
      {
        title: 'MORE',
        items: [
          { label: 'Repair history', to: '/repair-history', icon: <History className="h-4 w-4" /> },
          {
            label: 'Notifications',
            to: '/notifications',
            icon: <Bell className="h-4 w-4" />,
            redDot: badges.unreadNotifications > 0,
          },
        ],
      },
    ];
  }

  if (role === 'Admin') {
    return [
      {
        title: 'ADMIN',
        items: [
          { label: 'Dashboard', to: '/admin/dashboard', icon: <LayoutGrid className="h-4 w-4" /> },
          { label: 'Users', to: '/admin/users', icon: <Users className="h-4 w-4" /> },
          {
            label: 'Assign technician',
            to: '/admin/assign',
            icon: <Wrench className="h-4 w-4" />,
            badge: badges.repairRequestsBadge,
          },
          { label: 'System problems', to: '/admin/problems', icon: <AlertTriangle className="h-4 w-4" /> },
          { label: 'Reports', to: '/admin/reports', icon: <BarChart3 className="h-4 w-4" /> },
        ],
      },
      {
        title: 'MENU',
        items: [
          { label: 'Repair requests', to: '/requests', icon: <FileText className="h-4 w-4" /> },
          { label: 'Repair or replace', to: '/repair-or-replace', icon: <Check className="h-4 w-4" /> },
        ],
      },
    ];
  }

  // Default User navigation matching p3-p14
  return [
    {
      title: 'MENU',
      items: [
        { label: 'Dashboard', to: '/dashboard', icon: <LayoutGrid className="h-4 w-4" /> },
        { label: 'Devices', to: '/devices', icon: <Monitor className="h-4 w-4" /> },
        { label: 'Documents', to: '/documents', icon: <FileText className="h-4 w-4" /> },
        {
          label: 'Repair requests',
          to: '/requests',
          icon: <Wrench className="h-4 w-4" />,
          badge: badges.repairRequestsBadge,
        },
      ],
    },
    {
      title: 'MORE',
      items: [
        { label: 'Repair history', to: '/repair-history', icon: <History className="h-4 w-4" /> },
        { label: 'Repair or replace', to: '/repair-or-replace', icon: <Check className="h-4 w-4" /> },
        {
          label: 'Notifications',
          to: '/notifications',
          icon: <Bell className="h-4 w-4" />,
          redDot: badges.unreadNotifications > 0,
        },
      ],
    },
  ];
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, badges, logout } = useAuth();
  const navigate = useNavigate();
  const [globalSearch, setGlobalSearch] = useState('');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  if (!user) return null;

  const sections = getNavSections(user.role, badges);

  const handleGlobalSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = globalSearch.trim();
    if (!q) return;
    if (user.role === 'User') navigate(`/devices?search=${encodeURIComponent(q)}`);
    else if (user.role === 'Maintenance Staff') navigate(`/staff/requests?search=${encodeURIComponent(q)}`);
    else navigate(`/requests?search=${encodeURIComponent(q)}`);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white border-r border-[#EAECE8]">
      <div>
        <div className="flex items-center justify-between px-5 pt-5 pb-4">
          <BrandLogo size="md" />
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="rounded-lg p-1 text-[#7B8786] hover:bg-[#F1F3F2] lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="mt-2 space-y-6 px-3">
          {sections.map((section) => (
            <div key={section.title}>
              <p className="mb-2 px-3 text-[10px] font-bold tracking-wider text-[#909B99] uppercase">
                {section.title}
              </p>
              <div className="space-y-1">
                {section.items.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileNavOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center justify-between rounded-xl px-3 py-2.5 text-[13px] font-medium transition-colors ${
                        isActive
                          ? 'bg-[#E8F5F3] text-[#087E78] font-semibold'
                          : 'text-[#52605E] hover:bg-[#F5F7F5] hover:text-[#172524]'
                      }`
                    }
                  >
                    <span className="flex items-center gap-2.5">
                      {item.icon}
                      <span>{item.label}</span>
                    </span>
                    {item.badge !== undefined && item.badge > 0 && (
                      <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-md bg-[#E2F2EF] px-1.5 text-[11px] font-semibold text-[#087E78]">
                        {item.badge}
                      </span>
                    )}
                    {item.redDot && <span className="h-1.5 w-1.5 rounded-full bg-[#E04F44]" />}
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>
      </div>

      {/* Bottom Profile Card */}
      <div className="relative border-t border-[#EAECE8] p-3" ref={menuRef}>
        {profileMenuOpen && (
          <div className="absolute bottom-16 left-3 right-3 z-30 rounded-xl border border-[#EAECE8] bg-white p-1.5 shadow-lg">
            <button
              type="button"
              onClick={() => {
                logout();
                navigate('/login');
              }}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-[#C93B32] hover:bg-[#FEF2F2] cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          </div>
        )}
        <div className="flex items-center justify-between gap-2 rounded-xl px-2 py-1.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <Avatar name={user.fullName} size="md" />
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-[#172524]">{user.fullName}</p>
              <p className="truncate text-[11px] text-[#7B8786]">{user.role}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setProfileMenuOpen((v) => !v)}
            className="rounded-lg p-1.5 text-[#7B8786] hover:bg-[#F1F3F2] hover:text-[#172524] cursor-pointer"
            title="Account menu"
          >
            <MoreHorizontal className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F7F8F5] flex">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block lg:w-[232px] lg:shrink-0">
        <div className="fixed inset-y-0 left-0 w-[232px] z-20">{sidebarContent}</div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div className="fixed inset-0 bg-black/30" onClick={() => setMobileNavOpen(false)} />
          <div className="relative z-50 w-[240px] max-w-full">{sidebarContent}</div>
        </div>
      )}

      {/* Main Column */}
      <div className="relative flex flex-1 flex-col min-w-0">
        <WatermarkShield />

        {/* Top Bar */}
        <header className="sticky top-0 z-10 flex h-14 items-center justify-between gap-3 border-b border-[#EAECE8] bg-white px-4 sm:px-5 lg:px-8">
          <div className="flex items-center gap-2.5 sm:gap-3 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="rounded-lg p-1.5 text-[#52605E] hover:bg-[#F1F3F2] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>

            <form onSubmit={handleGlobalSearchSubmit} className="relative w-full max-w-[320px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#909B99]" />
              <input
                type="text"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Search.."
                className="h-8 w-full rounded-lg border border-[#EAECE8] bg-[#F7F8F5] pl-8 pr-3 text-xs text-[#172524] placeholder:text-[#909B99] focus:border-[#11958F] focus:bg-white focus:outline-none"
              />
            </form>
          </div>

          <button
            type="button"
            onClick={() => navigate(user.role === 'Admin' ? '/admin/problems' : '/notifications')}
            className="relative rounded-lg p-2 text-[#52605E] hover:bg-[#F5F7F5] cursor-pointer"
            title="Notifications"
          >
            <Bell className="h-[18px] w-[18px]" />
            {badges.unreadNotifications > 0 && (
              <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-[#E04F44]" />
            )}
          </button>
        </header>

        {/* Page Content */}
        <main className="relative z-10 flex-1 px-5 py-6 lg:px-8">
          <div className="mx-auto max-w-[1180px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
