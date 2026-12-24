import {
  Zap,
  ShieldCheck,
  BarChart3,
  Headphones,
  Wallet,
  Clock,
  UserPlus,
  CreditCard,
  Rocket,
  GraduationCap,
  Utensils,
  Shirt,
  Home,
  Cross,
  Wrench,
  ShoppingCart,
  MoreHorizontal,
  Share2,
  Search,
  PlaySquare,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Loader2,
  Globe,
  Megaphone,
} from 'lucide-react';
import type { IntegrationStatus, OrderStatus, PaymentStatus } from '../types/klik.ts';

export function KlikLogo({
  name = 'Klik Ads',
  tagline = 'Grow Your Business Online',
  logoUrl = '',
  dark = false,
}: {
  name?: string;
  tagline?: string;
  logoUrl?: string;
  dark?: boolean;
}) {
  return (
    <div className="flex items-center gap-2.5 shrink-0 select-none">
      {logoUrl ? (
        <img
          src={logoUrl}
          alt={name}
          referrerPolicy="no-referrer"
          className="h-9 w-9 rounded-lg object-contain bg-white"
        />
      ) : (
        <svg viewBox="0 0 44 44" className="h-10 w-10 shrink-0" aria-hidden="true">
          <defs>
            <linearGradient id={dark ? 'klikLogoLight' : 'klikLogoBlue'} x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor={dark ? '#3B82F6' : '#0047D4'} />
              <stop offset="100%" stopColor={dark ? '#60A5FA' : '#2584FF'} />
            </linearGradient>
          </defs>
          <rect x="6" y="25" width="6" height="13" rx="2" fill={`url(#${dark ? 'klikLogoLight' : 'klikLogoBlue'})`} opacity="0.72" />
          <rect x="15" y="19" width="6" height="19" rx="2" fill={`url(#${dark ? 'klikLogoLight' : 'klikLogoBlue'})`} opacity="0.86" />
          <rect x="24" y="13" width="6" height="25" rx="2" fill={`url(#${dark ? 'klikLogoLight' : 'klikLogoBlue'})`} />
          <path
            d="M6 22C13 18 22 12 31 6L35 6L35 12"
            fill="none"
            stroke={dark ? '#93C5FD' : '#0B5CFF'}
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M27 5H36V14"
            fill="none"
            stroke={dark ? '#93C5FD' : '#0B5CFF'}
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )}
      <div className="leading-none">
        <div
          className={`text-[22px] font-extrabold tracking-tight whitespace-nowrap ${
            dark ? 'text-white' : 'text-[#0B4CE3]'
          }`}
        >
          {name}
        </div>
        {tagline && (
          <div
            className={`text-[10.5px] font-semibold tracking-tight mt-0.5 whitespace-nowrap ${
              dark ? 'text-blue-200' : 'text-[#1E2F58]'
            }`}
          >
            {tagline}
          </div>
        )}
      </div>
    </div>
  );
}

export function MetaEmblem({ className = 'h-9 w-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 32" className={className} aria-label="Meta Ads">
      <defs>
        <linearGradient id="metaGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#0081FB" />
          <stop offset="100%" stopColor="#0064E0" />
        </linearGradient>
      </defs>
      <path
        d="M12.2 6C7.6 6 4 10.6 4 16.5C4 21.6 7 25 11.4 25C15.2 25 17.8 22.1 21.4 16.1L23.5 12.6C26.7 7.3 30 6 34.4 6C40 6 44 10.5 44 16.4C44 21.8 40.8 25 36.2 25C32.4 25 29.9 22.5 26.8 17.2L25.4 14.8"
        fill="none"
        stroke="url(#metaGrad)"
        strokeWidth="5.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M12.2 6C16.2 6 18.8 8.7 21.9 14L23.3 16.4"
        fill="none"
        stroke="#0081FB"
        strokeWidth="5.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function GoogleAdsEmblem({ className = 'h-9 w-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-label="Google Ads">
      <path
        d="M10.8 39.2L24.5 12.4C25.9 9.7 29.2 8.7 31.8 10.1C34.5 11.5 35.5 14.8 34.1 17.4L20.4 44.2C19 46.9 15.7 47.9 13.1 46.5C10.4 45.1 9.4 41.8 10.8 39.2Z"
        fill="#FBBC04"
        transform="translate(-1 -4)"
      />
      <path
        d="M37.2 39.2L23.5 12.4C22.1 9.7 18.8 8.7 16.2 10.1C13.5 11.5 12.5 14.8 13.9 17.4L27.6 44.2C29 46.9 32.3 47.9 34.9 46.5C37.6 45.1 38.6 41.8 37.2 39.2Z"
        fill="#4285F4"
        transform="translate(-1 -4)"
      />
      <circle cx="14.5" cy="36.5" r="5.5" fill="#34A853" />
    </svg>
  );
}

export function YouTubeEmblem({ className = 'h-9 w-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 36" className={className} aria-label="YouTube Ads">
      <rect x="2" y="3" width="44" height="30" rx="8" fill="#FF0000" />
      <polygon points="20,11 32,18 20,25" fill="#FFFFFF" />
    </svg>
  );
}

export function PlatformEmblem({
  platform,
  className = 'h-8 w-8',
}: {
  platform: 'meta' | 'google' | 'youtube' | 'multi';
  className?: string;
}) {
  if (platform === 'meta') return <MetaEmblem className={className} />;
  if (platform === 'google') return <GoogleAdsEmblem className={className} />;
  if (platform === 'youtube') return <YouTubeEmblem className={className} />;
  return <Globe className={`${className} text-[#0B5CFF]`} />;
}

const ICON_MAP = {
  Zap,
  ShieldCheck,
  BarChart3,
  Headphones,
  Wallet,
  Clock,
  UserPlus,
  CreditCard,
  Rocket,
  GraduationCap,
  Utensils,
  Shirt,
  Home,
  Cross,
  Wrench,
  ShoppingCart,
  MoreHorizontal,
  Share2,
  Search,
  PlaySquare,
  CheckCircle2,
  Megaphone,
};

export function DynamicIcon({ name, className = 'h-5 w-5' }: { name?: string; className?: string }) {
  const Icon = (name && ICON_MAP[name as keyof typeof ICON_MAP]) || Megaphone;
  return <Icon className={className} />;
}

export function StatusTag({
  status,
}: {
  status: OrderStatus | PaymentStatus | IntegrationStatus | 'draft' | 'submitted' | 'payment_failed' | 'pending_review' | 'created' | 'paused' | 'open' | 'in_progress' | 'resolved' | 'new' | 'contacted' | 'closed' | 'blocked';
}) {
  const map: Record<string, { label: string; cls: string; icon: 'check' | 'warn' | 'err' | 'spin' }> = {
    pending_payment: { label: 'Pending Payment', cls: 'bg-amber-50 text-amber-800 border-amber-200', icon: 'warn' },
    under_review: { label: 'Under Review', cls: 'bg-blue-50 text-blue-800 border-blue-200', icon: 'spin' },
    approved: { label: 'Approved', cls: 'bg-indigo-50 text-indigo-800 border-indigo-200', icon: 'check' },
    campaign_created: { label: 'Campaign Created', cls: 'bg-sky-50 text-sky-800 border-sky-200', icon: 'check' },
    campaign_active: { label: 'Campaign Active', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200', icon: 'check' },
    active: { label: 'Active', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200', icon: 'check' },
    completed: { label: 'Completed', cls: 'bg-slate-100 text-slate-800 border-slate-200', icon: 'check' },
    rejected: { label: 'Rejected', cls: 'bg-rose-50 text-rose-800 border-rose-200', icon: 'err' },
    unpaid: { label: 'Unpaid', cls: 'bg-slate-100 text-slate-700 border-slate-200', icon: 'warn' },
    pending: { label: 'Pending', cls: 'bg-amber-50 text-amber-800 border-amber-200', icon: 'warn' },
    paid: { label: 'Paid', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200', icon: 'check' },
    failed: { label: 'Failed', cls: 'bg-rose-50 text-rose-800 border-rose-200', icon: 'err' },
    payment_failed: { label: 'Payment Failed', cls: 'bg-rose-50 text-rose-800 border-rose-200', icon: 'err' },
    submitted: { label: 'Submitted', cls: 'bg-blue-50 text-blue-800 border-blue-200', icon: 'check' },
    refunded: { label: 'Refunded', cls: 'bg-purple-50 text-purple-800 border-purple-200', icon: 'warn' },
    not_connected: { label: 'Not Connected', cls: 'bg-slate-100 text-slate-700 border-slate-200', icon: 'warn' },
    pending_authorization: { label: 'Pending Auth', cls: 'bg-amber-50 text-amber-800 border-amber-200', icon: 'warn' },
    connected: { label: 'Connected', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200', icon: 'check' },
    api_error: { label: 'API Error', cls: 'bg-rose-50 text-rose-800 border-rose-200', icon: 'err' },
    draft: { label: 'Draft', cls: 'bg-slate-100 text-slate-700 border-slate-200', icon: 'warn' },
    pending_review: { label: 'Pending Review', cls: 'bg-amber-50 text-amber-800 border-amber-200', icon: 'warn' },
    created: { label: 'Created', cls: 'bg-blue-50 text-blue-800 border-blue-200', icon: 'check' },
    paused: { label: 'Paused', cls: 'bg-amber-50 text-amber-800 border-amber-200', icon: 'warn' },
    open: { label: 'Open', cls: 'bg-amber-50 text-amber-800 border-amber-200', icon: 'warn' },
    in_progress: { label: 'In Progress', cls: 'bg-blue-50 text-blue-800 border-blue-200', icon: 'spin' },
    resolved: { label: 'Resolved', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200', icon: 'check' },
    new: { label: 'New', cls: 'bg-blue-50 text-blue-800 border-blue-200', icon: 'warn' },
    contacted: { label: 'Contacted', cls: 'bg-indigo-50 text-indigo-800 border-indigo-200', icon: 'check' },
    closed: { label: 'Closed', cls: 'bg-slate-100 text-slate-700 border-slate-200', icon: 'check' },
    blocked: { label: 'Blocked', cls: 'bg-rose-50 text-rose-800 border-rose-200', icon: 'err' },
  };
  const info = map[status] || { label: status.replace(/_/g, ' '), cls: 'bg-slate-100 text-slate-700 border-slate-200', icon: 'warn' };

  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-semibold whitespace-nowrap ${info.cls}`}>
      {info.icon === 'check' && <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />}
      {info.icon === 'warn' && <AlertTriangle className="h-3.5 w-3.5 shrink-0" />}
      {info.icon === 'err' && <XCircle className="h-3.5 w-3.5 shrink-0" />}
      {info.icon === 'spin' && <Loader2 className="h-3.5 w-3.5 shrink-0" />}
      {info.label}
    </span>
  );
}
