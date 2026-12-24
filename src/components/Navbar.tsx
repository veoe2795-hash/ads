import { useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Home,
  Megaphone,
  LayoutGrid,
  Tag,
  TrendingUp,
  HelpCircle,
  Mail,
  LogIn,
  UserPlus,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { KlikLogo } from './Icons.tsx';
import type { PublicRoute, SiteSettings } from '../types/klik.ts';

interface NavbarProps {
  settings: SiteSettings;
  route: PublicRoute;
  onNavigate: (route: PublicRoute) => void;
  user: User | null;
  isAdmin?: boolean;
  onLogout: () => void;
}

const NAV_ICON_MAP: Record<string, typeof Home> = {
  home: Home,
  'create-ad': Megaphone,
  services: LayoutGrid,
  pricing: Tag,
  dashboard: TrendingUp,
  help: HelpCircle,
  contact: Mail,
};

export function Navbar({ settings, route, onNavigate, user, onLogout }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const visibleNav = settings.navItems.filter((item) => item.visible);

  const handleGo = (next: PublicRoute) => {
    setMobileOpen(false);
    onNavigate(next);
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#D7E5FB] shadow-[0_4px_18px_-10px_rgba(11,30,75,0.12)]">
      {settings.bannerEnabled && settings.bannerText && (
        <div className="bg-[var(--klik-primary,#0B5CFF)] text-white text-center text-xs font-semibold py-1.5 px-4">
          {settings.bannerText}
        </div>
      )}
      <div className="max-w-[1380px] mx-auto px-4 lg:px-6 h-[72px] flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => handleGo('home')}
          className="text-left focus-visible:outline-2 focus-visible:outline-offset-4 rounded-lg shrink-0 cursor-pointer"
          aria-label="Klik Ads Home"
        >
          <KlikLogo name={settings.websiteName} tagline={settings.tagline} logoUrl={settings.logoUrl} />
        </button>

        {/* Desktop Nav */}
        <nav className="hidden xl:flex items-center gap-1" aria-label="Primary Navigation">
          {visibleNav.map((item) => {
            const Icon = NAV_ICON_MAP[item.route] || LayoutGrid;
            const active = route === item.route;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleGo(item.route)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-[13.5px] font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                  active
                    ? 'bg-[var(--klik-primary,#0B5CFF)] text-white shadow-[0_6px_14px_-4px_rgba(11,92,255,0.5)]'
                    : 'text-[#10224E] hover:bg-[#EAF3FF] hover:text-[var(--klik-primary,#0B5CFF)]'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Desktop Auth Actions */}
        <div className="hidden lg:flex items-center gap-2 shrink-0">
          {user ? (
            <>
              <button
                type="button"
                onClick={() => handleGo('dashboard')}
                className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-[#EAF3FF] text-[#0B1E4B] text-[13px] font-semibold hover:bg-[#DCEBFF] transition-colors max-w-[180px] cursor-pointer"
              >
                <span className="truncate">{user.displayName || user.email?.split('@')[0]}</span>
              </button>
              <button
                type="button"
                onClick={onLogout}
                title="Log out"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D7E5FB] text-[#0B1E4B] text-[13px] font-semibold hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                Logout
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => handleGo('login')}
                className="klik-btn-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-[13.5px] font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogIn className="h-3.5 w-3.5" />
                Login
              </button>
              {settings.registrationEnabled && (
                <button
                  type="button"
                  onClick={() => handleGo('signup')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border-[1.5px] border-[var(--klik-primary,#0B5CFF)] bg-white text-[var(--klik-primary,#0B5CFF)] text-[13.5px] font-semibold hover:bg-[#EAF3FF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Sign Up
                </button>
              )}
            </>
          )}
        </div>

        {/* Mobile Menu Button */}
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          className="xl:hidden inline-flex items-center justify-center h-10 w-10 rounded-lg border border-[#D7E5FB] text-[#0B1E4B] hover:bg-[#EAF3FF] cursor-pointer"
          aria-label="Toggle Menu"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="xl:hidden border-t border-[#D7E5FB] bg-white px-4 py-4 space-y-2 shadow-lg">
          <div className="grid grid-cols-2 gap-2">
            {visibleNav.map((item) => {
              const Icon = NAV_ICON_MAP[item.route] || LayoutGrid;
              const active = route === item.route;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleGo(item.route)}
                  className={`flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm font-semibold text-left ${
                    active ? 'bg-[var(--klik-primary,#0B5CFF)] text-white' : 'bg-[#F4F8FF] text-[#0B1E4B]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
          <div className="pt-2 border-t border-[#D7E5FB] flex gap-2">
            {user ? (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onLogout();
                }}
                className="w-full py-2.5 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 font-semibold text-sm flex items-center justify-center gap-2"
              >
                <LogOut className="h-4 w-4" />
                Logout ({user.displayName || user.email?.split('@')[0]})
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => handleGo('login')}
                  className="flex-1 py-2.5 rounded-lg klik-btn-primary text-white font-semibold text-sm"
                >
                  Login
                </button>
                {settings.registrationEnabled && (
                  <button
                    type="button"
                    onClick={() => handleGo('signup')}
                    className="flex-1 py-2.5 rounded-lg border border-[#0B5CFF] text-[#0B5CFF] font-semibold text-sm"
                  >
                    Sign Up
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
