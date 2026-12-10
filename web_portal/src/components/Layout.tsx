
import React from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';

import {
  LayoutDashboard,
  FolderKanban,
  CalendarCheck,
  FileSpreadsheet,
  Sparkles,
  Image,
  IndianRupee,
  Users,
  MessageSquareWarning,
  LogOut,
  Package,
  BarChart3,
  Settings,
  Shield,
  UserCircle,
  Wrench,
  Tag,
  Building2
} from 'lucide-react';

import { useAuth } from '../context/AuthContext';

const ADMINS = ['super_admin', 'admin'];

const ALL_STAFF = [
  'super_admin',
  'admin',
  'interior_designer',
  'technician',
  'customer_support'
];

const CUSTOMER = ['customer'];

export const NAV_ROLES: Record<string, string[]> = {
  // Customer and staff shared features
  '/ai-studio': [...ALL_STAFF, ...CUSTOMER],
  '/projects': [...ALL_STAFF, ...CUSTOMER],
  '/bookings': [...ALL_STAFF, ...CUSTOMER],
  '/repairs': CUSTOMER,
  '/quotations': [...ADMINS, 'interior_designer', 'customer'],
  '/support': [...ADMINS, 'customer_support', 'customer'],

  // Customer-only
  '/account': CUSTOMER,

  // Staff-only
  '/portfolio': ALL_STAFF,
  '/settings': ALL_STAFF,

  // Admin-only
  '/dashboard': ADMINS,
  '/finance': ADMINS,
  '/catalog': [...ADMINS, 'interior_designer'],
  '/users': [...ADMINS, 'customer_support'],
  '/reports': ADMINS,

  // BuildSense
  '/rate-cards': ADMINS,
  '/vendors': ADMINS,
};

type NavItem = {
  to: string;
  label: string;
  icon: React.ElementType;
  group: string;
};

const staffNavItems: NavItem[] = [
  {
    to: '/dashboard',
    label: 'Dashboard',
    icon: LayoutDashboard,
    group: 'overview'
  },
  {
    to: '/ai-studio',
    label: 'AI Room Studio',
    icon: Sparkles,
    group: 'overview'
  },
  {
    to: '/projects',
    label: 'Projects',
    icon: FolderKanban,
    group: 'operations'
  },
  {
    to: '/bookings',
    label: 'Bookings',
    icon: CalendarCheck,
    group: 'operations'
  },
  {
    to: '/quotations',
    label: 'Quotations',
    icon: FileSpreadsheet,
    group: 'operations'
  },
  {
    to: '/finance',
    label: 'Finance',
    icon: IndianRupee,
    group: 'operations'
  },
  {
    to: '/portfolio',
    label: 'Portfolio',
    icon: Image,
    group: 'content'
  },
  {
    to: '/catalog',
    label: 'Catalog',
    icon: Package,
    group: 'content'
  },
  {
    to: '/users',
    label: 'Users & Staff',
    icon: Users,
    group: 'admin'
  },
  {
    to: '/support',
    label: 'Support',
    icon: MessageSquareWarning,
    group: 'admin'
  },
  {
    to: '/reports',
    label: 'Reports',
    icon: BarChart3,
    group: 'admin'
  },
  {
    to: '/settings',
    label: 'Settings',
    icon: Settings,
    group: 'admin'
  },
  // BuildSense
  {
    to: '/rate-cards',
    label: 'Rate Cards',
    icon: Tag,
    group: 'buildsense'
  },
  {
    to: '/vendors',
    label: 'Vendors',
    icon: Building2,
    group: 'buildsense'
  }
];

const customerNavItems: NavItem[] = [
  {
    to: '/account',
    label: 'Dashboard',
    icon: LayoutDashboard,
    group: 'overview'
  },
  {
    to: '/bookings',
    label: 'My Bookings',
    icon: CalendarCheck,
    group: 'services'
  },
  {
    to: '/repairs',
    label: 'Repairs & Maintenance',
    icon: Wrench,
    group: 'services'
  },
  {
    to: '/projects',
    label: 'My Projects',
    icon: FolderKanban,
    group: 'services'
  },
  {
    to: '/quotations',
    label: 'My Quotations',
    icon: FileSpreadsheet,
    group: 'services'
  },
  {
    to: '/ai-studio',
    label: 'AI Interior Studio',
    icon: Sparkles,
    group: 'design'
  },
  {
    to: '/support',
    label: 'Support',
    icon: MessageSquareWarning,
    group: 'help'
  }
];

const staffGroups = [
  { key: 'overview', label: 'Overview' },
  { key: 'operations', label: 'Operations' },
  { key: 'content', label: 'Content' },
  { key: 'admin', label: 'Administration' },
  { key: 'buildsense', label: 'BuildSense' },
];

const customerGroups = [
  { key: 'overview', label: 'My Portal' },
  { key: 'services', label: 'My Services' },
  { key: 'design', label: 'Design Studio' },
  { key: 'help', label: 'Help & Support' }
];

const NavSection: React.FC<{
  items: NavItem[];
  groups: { key: string; label: string }[];
  role: string;
}> = ({ items, groups, role }) => {
  return (
    <>
      {groups.map(group => {
        const visible = items.filter(item =>
          item.group === group.key &&
          NAV_ROLES[item.to]?.includes(role)
        );

        if (!visible.length) return null;

        return (
          <div key={group.key}>
            <p className="text-[9px] font-bold uppercase tracking-[0.15em] text-white/30 px-3 mb-2">
              {group.label}
            </p>

            <div className="space-y-1">
              {visible.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm transition-all ${
                      isActive
                        ? 'bg-[#B89B72]/20 text-[#B89B72] font-medium'
                        : 'text-white/50 hover:text-white/90 hover:bg-white/5'
                    }`
                  }
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{label}</span>
                </NavLink>
              ))}
            </div>
          </div>
        );
      })}
    </>
  );
};

export const Layout: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  if (!user) return null;

  const isCustomer = user.role === 'customer';

  return (
    <div className="min-h-screen flex bg-[#F7F4EF]">

      {/* Sidebar */}
      <aside className="w-56 flex flex-col shrink-0 bg-[#1C1C1C] overflow-y-auto">

        {/* Logo */}
        <div className="px-5 py-5 border-b border-white/5">
          <div className="text-white font-serif text-lg font-medium">
            Interio<span className="text-[#B89B72]">X</span>
          </div>

          <p className="text-[9px] text-white/40 uppercase tracking-widest mt-1">
            {isCustomer ? 'Customer Portal' : 'Studio & Business Portal'}
          </p>
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-3 space-y-5 mt-2">
          {isCustomer ? (
            <>
              <NavSection
                items={customerNavItems}
                groups={customerGroups}
                role={user.role}
              />

              <div className="pt-3 border-t border-white/10">
                <NavLink
                  to="/account"
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm ${
                      isActive
                        ? 'bg-[#B89B72]/20 text-[#B89B72]'
                        : 'text-white/50 hover:text-white'
                    }`
                  }
                >
                  <UserCircle className="w-4 h-4" />
                  My Profile
                </NavLink>
              </div>
            </>
          ) : (
            <NavSection
              items={staffNavItems}
              groups={staffGroups}
              role={user.role}
            />
          )}
        </nav>

        {/* User footer */}
        <div className="p-3 border-t border-white/10">
          <div className="flex items-center gap-2 px-2 py-2 mb-2">
            <div className="w-8 h-8 rounded-full bg-[#B89B72] flex items-center justify-center text-white text-xs font-bold shrink-0">
              {user.name?.charAt(0)?.toUpperCase() || 'U'}
            </div>

            <div className="min-w-0">
              <p className="text-xs font-semibold text-white truncate">
                {user.name}
              </p>
              <p className="text-[10px] text-white/40 uppercase truncate">
                {isCustomer ? 'Customer' : user.role.replace(/_/g, ' ')}
              </p>
            </div>
          </div>

          <button
            onClick={() => {
              logout();
              navigate('/');
            }}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs text-white/50 hover:text-white hover:bg-white/5 transition"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main application */}
      <div className="flex-1 flex flex-col min-w-0">

        {/* Header */}
        <header className="min-h-12 px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 bg-white border-b border-black/5">
          <span className="text-xs text-[#777777]">
            {isCustomer
              ? `Hello, ${user.name?.split(' ')[0] || 'there'} — welcome to your InterioX portal.`
              : 'Design Your Space. Visualise Your Ideas. Bring Them to Life.'}
          </span>

          <div className="flex items-center gap-2">
            {!isCustomer && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                Live
              </span>
            )}

            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-[#F7F4EF] text-[#555555] border border-black/10">
              <Shield className="w-3 h-3" />
              {isCustomer ? user.email : user.role.replace(/_/g, ' ')}
            </span>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
