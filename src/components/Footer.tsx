import { Headphones, MessageCircle, Shield } from 'lucide-react';
import { KlikLogo } from './Icons.tsx';
import { safeExternalUrl } from '../data/defaults.ts';
import type { PublicRoute, SiteSettings } from '../types/klik.ts';

interface FooterProps {
  settings: SiteSettings;
  onNavigate: (route: PublicRoute) => void;
}

export function Footer({ settings, onNavigate }: FooterProps) {
  const showAdminInFooter = Boolean(settings.showAdminLink);

  const waDigits = settings.whatsappNumber.replace(/[^\d]/g, '');
  const waHref = waDigits
    ? `https://wa.me/${waDigits}?text=${encodeURIComponent('Hi Klik Ads, I need help launching an ad campaign.')}`
    : '#';

  return (
    <footer className="bg-[#071940] text-white border-t border-white/10 mt-8">
      <div className="max-w-[1380px] mx-auto px-4 lg:px-6 py-5 flex flex-col lg:flex-row items-center justify-between gap-5">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="text-left cursor-pointer shrink-0"
        >
          <KlikLogo name={settings.websiteName} tagline={settings.tagline} logoUrl={settings.logoUrl} dark />
        </button>

        {/* Social Links */}
        <div className="flex items-center gap-2.5 shrink-0">
          <span className="text-xs font-semibold text-blue-100 mr-1">Follow Us:</span>
          <a
            href={safeExternalUrl(settings.facebookUrl)}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Facebook"
            className="h-8 w-8 rounded-full bg-[#1877F2] hover:scale-105 transition-transform flex items-center justify-center text-white text-xs font-extrabold"
          >
            f
          </a>
          <a
            href={safeExternalUrl(settings.instagramUrl)}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Instagram"
            className="h-8 w-8 rounded-full bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] hover:scale-105 transition-transform flex items-center justify-center text-white text-[10px] font-bold"
          >
            IG
          </a>
          <a
            href={safeExternalUrl(settings.youtubeUrl)}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="YouTube"
            className="h-8 w-8 rounded-full bg-[#FF0000] hover:scale-105 transition-transform flex items-center justify-center text-white text-[10px] font-bold"
          >
            ▶
          </a>
          <a
            href={safeExternalUrl(settings.googleUrl)}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Google"
            className="h-8 w-8 rounded-full bg-white hover:scale-105 transition-transform flex items-center justify-center text-[#4285F4] text-sm font-extrabold"
          >
            G
          </a>
        </div>

        {/* Legal & Help Links */}
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs font-medium text-blue-100">
          <button type="button" onClick={() => onNavigate('terms')} className="hover:text-white cursor-pointer">
            Terms &amp; Conditions
          </button>
          <span className="text-white/30">|</span>
          <button type="button" onClick={() => onNavigate('privacy')} className="hover:text-white cursor-pointer">
            Privacy Policy
          </button>
          <span className="text-white/30">|</span>
          <button type="button" onClick={() => onNavigate('refund')} className="hover:text-white cursor-pointer">
            Refund Policy
          </button>
          <span className="text-white/30">|</span>
          <button type="button" onClick={() => onNavigate('help')} className="hover:text-white cursor-pointer">
            Help Center
          </button>
          {showAdminInFooter && (
            <>
              <span className="text-white/30">|</span>
              <button
                type="button"
                onClick={() => onNavigate('admin')}
                className="inline-flex items-center gap-1 text-sky-300 hover:text-white font-semibold cursor-pointer"
              >
                <Shield className="h-3 w-3" />
                Admin Panel
              </button>
            </>
          )}
        </div>

        {/* Help & WhatsApp */}
        <div className="flex flex-wrap items-center justify-center gap-4 shrink-0">
          <div className="flex items-center gap-2 text-left">
            <Headphones className="h-7 w-7 text-blue-200 shrink-0" />
            <div className="leading-tight">
              <div className="text-[11px] text-blue-200">{settings.footerHelpLabel}</div>
              <div className="text-sm font-bold tabular-nums">{settings.contactNumber}</div>
            </div>
          </div>
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#0B84FF] hover:bg-[#1A90FF] text-white text-xs font-bold shadow-[0_6px_16px_-4px_rgba(11,132,255,0.6)] transition-colors whitespace-nowrap"
          >
            <MessageCircle className="h-4 w-4" />
            {settings.footerWhatsappText}
          </a>
        </div>
      </div>
      {settings.footerCopyrightText && (
        <div className="border-t border-white/10 py-2.5 px-4 text-center text-[11px] text-blue-200/80">
          {settings.footerCopyrightText}
        </div>
      )}
    </footer>
  );
}
