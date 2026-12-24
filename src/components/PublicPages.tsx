import { useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  ArrowRight,
  ChevronDown,
  Mail,
  Phone,
  MessageCircle,
  ShieldCheck,
  X,
  Play,
} from 'lucide-react';
import { DynamicIcon, PlatformEmblem } from './Icons.tsx';
import {
  DEMO_STUDIO_IMAGE,
  SERVICES_GROWTH_IMAGE,
  calculateOrderTotals,
  formatInr,
} from '../data/defaults.ts';
import { createPublicEnquiry } from '../lib/store.ts';
import type {
  AdPlatform,
  CatalogItem,
  PricingPackage,
  PublicRoute,
  SiteSettings,
} from '../types/klik.ts';

export function ServicesPage({
  services,
  onNavigate,
}: {
  services: CatalogItem[];
  onNavigate: (route: PublicRoute) => void;
}) {
  return (
    <div className="max-w-[1280px] mx-auto px-4 lg:px-6 py-10 animate-klik-enter space-y-8">
      <div className="klik-hero-bg rounded-3xl border border-[#D2E4FD] overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 p-8 lg:p-10 flex flex-col justify-center">
          <div className="text-xs font-bold text-[#0B5CFF] mb-2">Policy-Compliant Agency Services</div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-[#0B1E4B] tracking-tight">
            Managed Advertising Across Meta, Google &amp; YouTube
          </h1>
          <p className="mt-3 text-[#2B406A] text-base max-w-xl leading-relaxed">
            Every campaign runs through authorized business accounts with transparent budgets, pre-launch policy review, and clear reporting inside your dashboard.
          </p>
          <div className="mt-6">
            <button
              type="button"
              onClick={() => onNavigate('create-ad')}
              className="klik-btn-primary inline-flex items-center gap-2 px-6 py-3 rounded-xl text-white font-bold text-sm cursor-pointer"
            >
              Start Your Ad Now
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
        <div className="lg:col-span-5 min-h-[220px]">
          <img
            src={SERVICES_GROWTH_IMAGE}
            alt="Klik Ads agency workspace"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {services
          .filter((s) => s.enabled)
          .map((srv, idx) => (
            <div key={srv.id} className="klik-card-frame rounded-2xl p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-4">
                  <div className="h-12 w-12 rounded-xl bg-[#EAF3FF] text-[#0B5CFF] flex items-center justify-center shrink-0">
                    <DynamicIcon name={srv.icon} className="h-6 w-6" />
                  </div>
                  <span className="text-xs font-semibold text-[#52658A] tabular-nums">
                    0{idx + 1}. {srv.meta || 'Managed Setup'}
                  </span>
                </div>
                <h2 className="mt-4 text-xl font-extrabold text-[#0B1E4B]">{srv.title}</h2>
                {srv.subtitle && <div className="text-sm font-semibold text-[#0B5CFF] mt-0.5">{srv.subtitle}</div>}
                <p className="mt-3 text-sm text-[#394D75] leading-relaxed">{srv.description}</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('create-ad')}
                className="mt-5 inline-flex items-center gap-1.5 text-sm font-bold text-[#0B5CFF] hover:underline cursor-pointer"
              >
                Create campaign
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          ))}
      </div>
    </div>
  );
}

export function PricingPage({
  packages,
  onSelectPackage,
}: {
  packages: PricingPackage[];
  onSelectPackage: (pkg: PricingPackage) => void;
}) {
  const [filter, setFilter] = useState<'all' | AdPlatform | 'multi'>('all');
  const visible = packages.filter((p) => p.enabled && (filter === 'all' || p.platform === filter));

  return (
    <div className="max-w-[1280px] mx-auto px-4 lg:px-6 py-10 animate-klik-enter space-y-8">
      <div className="text-center max-w-2xl mx-auto">
        <h1 className="text-3xl sm:text-4xl font-extrabold text-[#0B1E4B] tracking-tight">
          Transparent Campaign Pricing
        </h1>
        <p className="mt-2.5 text-[#394D75]">
          Your ad spend, Klik Ads service fee, and GST (18% on service fee) are always separated clearly on every order.
        </p>
        <div className="mt-5 inline-flex flex-wrap items-center justify-center gap-1 p-1 bg-[#E7F0FF] rounded-xl">
          {([
            ['all', 'All Plans'],
            ['meta', 'Meta Ads'],
            ['google', 'Google Ads'],
            ['youtube', 'YouTube Ads'],
            ['multi', 'Multi-Channel'],
          ] as const).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setFilter(val)}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                filter === val ? 'bg-white text-[#0B5CFF] shadow-sm' : 'text-[#2B406A] hover:text-[#0B1E4B]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        {visible.map((pkg) => {
          const totals = calculateOrderTotals(pkg.adBudgetInr, pkg.serviceFeeInr);
          return (
            <div
              key={pkg.id}
              className={`klik-card-frame rounded-2xl p-6 flex flex-col justify-between ${
                pkg.featured ? 'ring-2 ring-[#0B5CFF] relative' : ''
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <PlatformEmblem platform={pkg.platform} className="h-7 w-7" />
                  <span className="text-xs font-semibold text-[#52658A] tabular-nums">
                    {pkg.durationDays} Days
                  </span>
                </div>
                <h2 className="mt-3 text-xl font-extrabold text-[#0B1E4B]">{pkg.name}</h2>
                {pkg.description && (
                  <p className="mt-1.5 text-xs text-[#425882] leading-relaxed">{pkg.description}</p>
                )}

                <div className="mt-4 pt-4 border-t border-[#E6EFFC] space-y-1.5 text-sm">
                  <div className="flex justify-between">
                    <span className="text-[#52658A]">Ad Budget</span>
                    <span className="font-bold text-[#0B1E4B] tabular-nums">{formatInr(totals.adBudgetInr)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#52658A]">Service Fee</span>
                    <span className="font-semibold text-[#0B1E4B] tabular-nums">{formatInr(totals.serviceFeeInr)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#52658A]">GST (18% on fee)</span>
                    <span className="font-semibold text-[#0B1E4B] tabular-nums">{formatInr(totals.taxInr)}</span>
                  </div>
                  <div className="flex justify-between pt-2 border-t border-[#E6EFFC] text-base">
                    <span className="font-extrabold text-[#0B1E4B]">Total</span>
                    <span className="font-extrabold text-[#0B5CFF] tabular-nums">{formatInr(totals.totalAmountInr)}</span>
                  </div>
                </div>

                <ul className="mt-4 space-y-2">
                  {pkg.features.map((f) => (
                    <li key={f} className="flex items-start gap-2 text-xs text-[#2B406A]">
                      <CheckCircle2 className="h-4 w-4 text-[#12A150] shrink-0 mt-0.5" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                onClick={() => onSelectPackage(pkg)}
                className="mt-6 w-full klik-btn-primary py-2.5 rounded-xl text-white text-sm font-bold cursor-pointer"
              >
                Choose {pkg.name}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function HelpPage({
  faqs,
  onNavigate,
}: {
  faqs: CatalogItem[];
  onNavigate: (route: PublicRoute) => void;
}) {
  const [openId, setOpenId] = useState<string>(faqs[0]?.id || '');

  return (
    <div className="max-w-[960px] mx-auto px-4 lg:px-6 py-10 animate-klik-enter space-y-8">
      <div className="text-center">
        <h1 className="text-3xl font-extrabold text-[#0B1E4B]">Help Center</h1>
        <p className="mt-2 text-[#425882]">
          Answers on creating ads, payment transparency, platform policy compliance, and account access.
        </p>
      </div>

      <div className="space-y-3">
        {faqs
          .filter((f) => f.enabled)
          .map((faq) => {
            const open = openId === faq.id;
            return (
              <div key={faq.id} className="klik-card-frame rounded-2xl overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenId(open ? '' : faq.id)}
                  className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left cursor-pointer hover:bg-[#F7FAFF]"
                >
                  <div>
                    {faq.subtitle && (
                      <div className="text-[11px] font-bold text-[#0B5CFF] mb-0.5">{faq.subtitle}</div>
                    )}
                    <div className="font-bold text-[#0B1E4B]">{faq.title}</div>
                  </div>
                  <ChevronDown
                    className={`h-5 w-5 text-[#52658A] shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
                  />
                </button>
                {open && (
                  <div className="px-5 pb-5 text-sm text-[#394D75] leading-relaxed border-t border-[#EBF2FC] pt-3">
                    {faq.description}
                  </div>
                )}
              </div>
            );
          })}
      </div>

      <div className="klik-card-frame rounded-2xl p-6 flex flex-col sm:flex-row items-center justify-between gap-4 bg-[#F4F8FF]">
        <div>
          <h2 className="font-extrabold text-[#0B1E4B]">Still have a question?</h2>
          <p className="text-sm text-[#425882]">Send an enquiry or open a ticket from your customer dashboard.</p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('contact')}
          className="klik-btn-primary px-5 py-2.5 rounded-xl text-white text-sm font-bold whitespace-nowrap cursor-pointer"
        >
          Contact Support
        </button>
      </div>
    </div>
  );
}

export function ContactPage({ settings }: { settings: SiteSettings }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [businessType, setBusinessType] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setStatus(null);
    if (name.trim().length < 2 || !email.includes('@') || message.trim().length < 5) {
      setStatus({ type: 'err', text: 'Please enter your name, a valid email, and a short message.' });
      return;
    }
    setSubmitting(true);
    try {
      await createPublicEnquiry({ name: name.trim(), email: email.trim(), phone: phone.trim(), businessType: businessType.trim(), message: message.trim() });
      setStatus({ type: 'ok', text: 'Thank you. Your enquiry has been saved and our team will contact you shortly.' });
      setName('');
      setEmail('');
      setPhone('');
      setBusinessType('');
      setMessage('');
    } catch {
      setStatus({ type: 'err', text: 'Could not submit your enquiry right now. Please try again.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-[1160px] mx-auto px-4 lg:px-6 py-10 animate-klik-enter grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-5 space-y-4">
        <h1 className="text-3xl font-extrabold text-[#0B1E4B]">Contact Klik Ads</h1>
        <p className="text-[#394D75] text-sm leading-relaxed">
          Speak with our campaign specialists for custom budgets, local business setup, or agency onboarding.
        </p>
        <div className="klik-card-frame rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-[#EAF3FF] text-[#0B5CFF] flex items-center justify-center">
              <Phone className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs text-[#52658A]">Phone</div>
              <div className="font-bold text-[#0B1E4B] tabular-nums">{settings.contactNumber}</div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-[#EAF3FF] text-[#0B5CFF] flex items-center justify-center">
              <MessageCircle className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs text-[#52658A]">WhatsApp Support</div>
              <div className="font-bold text-[#0B1E4B] tabular-nums">{settings.whatsappNumber}</div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-[#EAF3FF] text-[#0B5CFF] flex items-center justify-center">
              <Mail className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs text-[#52658A]">Email</div>
              <div className="font-bold text-[#0B1E4B]">{settings.websiteEmail}</div>
            </div>
          </div>
        </div>
        <div className="rounded-2xl bg-[#F0F6FF] border border-[#D7E5FB] p-4 flex items-start gap-3 text-xs text-[#2B406A]">
          <ShieldCheck className="h-5 w-5 text-[#12A150] shrink-0" />
          We respond strictly through official Klik Ads channels. Never share your ad account passwords or payment OTPs.
        </div>
      </div>

      <div className="lg:col-span-7 klik-card-frame rounded-2xl p-6 sm:p-7">
        <h2 className="text-xl font-extrabold text-[#0B1E4B] mb-4">Send an Enquiry</h2>
        {status && (
          <div
            className={`mb-4 rounded-xl px-4 py-3 text-sm font-medium border ${
              status.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            {status.text}
          </div>
        )}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#0B1E4B] mb-1">Full Name *</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#C6DAF9] text-sm focus:border-[#0B5CFF] focus:outline-none"
                placeholder="Your name"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#0B1E4B] mb-1">Email *</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#C6DAF9] text-sm focus:border-[#0B5CFF] focus:outline-none"
                placeholder="you@business.com"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#0B1E4B] mb-1">Phone / WhatsApp</label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#C6DAF9] text-sm focus:border-[#0B5CFF] focus:outline-none"
                placeholder="+91"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#0B1E4B] mb-1">Business Type</label>
              <input
                value={businessType}
                onChange={(e) => setBusinessType(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#C6DAF9] text-sm focus:border-[#0B5CFF] focus:outline-none"
                placeholder="e.g. Healthcare, Retail"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-[#0B1E4B] mb-1">How can we help? *</label>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={4}
              required
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#C6DAF9] text-sm focus:border-[#0B5CFF] focus:outline-none"
              placeholder="Tell us your platform goal, city, and monthly budget."
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="klik-btn-primary px-6 py-3 rounded-xl text-white font-bold text-sm disabled:opacity-60 cursor-pointer"
          >
            {submitting ? 'Sending...' : 'Submit Enquiry'}
          </button>
        </form>
      </div>
    </div>
  );
}

export function LegalPage({ title, body }: { title: string; body: string }) {
  return (
    <div className="max-w-[880px] mx-auto px-4 lg:px-6 py-10 animate-klik-enter">
      <div className="klik-card-frame rounded-2xl p-8">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0B1E4B]">{title}</h1>
        <p className="mt-4 text-sm sm:text-base text-[#394D75] leading-relaxed whitespace-pre-line">{body}</p>
      </div>
    </div>
  );
}

export function DemoModal({ onClose, onStart }: { onClose: () => void; onStart: () => void }) {
  return (
    <div className="fixed inset-0 z-50 bg-[#071940]/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl border border-[#D7E5FB] animate-klik-enter">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E6EFFC]">
          <div className="flex items-center gap-2 font-extrabold text-[#0B1E4B]">
            <Play className="h-4.5 w-4.5 text-[#0B5CFF] fill-current" />
            How Klik Ads Works
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-[#F0F6FF] cursor-pointer">
            <X className="h-5 w-5 text-[#52658A]" />
          </button>
        </div>
        <div className="relative h-56 overflow-hidden">
          <img
            src={DEMO_STUDIO_IMAGE}
            alt="Campaign review session"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#071940]/80 via-[#071940]/30 to-transparent flex items-end p-5">
            <div className="text-white">
              <div className="text-lg font-extrabold">From Draft Order to Authorized Campaign</div>
              <div className="text-xs text-blue-100 mt-0.5">One clear workflow across Meta, Google, and YouTube Ads.</div>
            </div>
          </div>
        </div>
        <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
          {[
            ['1. Select Platform & Objective', 'Only objectives supported by Meta, Google, or YouTube are shown.'],
            ['2. Upload Creative Assets', 'Upload images or short videos securely with instant validation.'],
            ['3. Transparent Razorpay Billing', 'Ad budget, agency fee, and 18% GST on fee are recorded separately.'],
            ['4. Track Real Review Status', 'Campaigns move to Active only after platform confirmation.'],
          ].map(([t, d]) => (
            <div key={t} className="rounded-xl bg-[#F4F8FF] border border-[#E0ECFD] p-3.5">
              <div className="font-bold text-[#0B1E4B]">{t}</div>
              <div className="text-xs text-[#425882] mt-1">{d}</div>
            </div>
          ))}
        </div>
        <div className="px-5 pb-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-[#D7E5FB] text-sm font-semibold text-[#0B1E4B] cursor-pointer"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onStart();
            }}
            className="klik-btn-primary px-5 py-2 rounded-xl text-white text-sm font-bold cursor-pointer"
          >
            Start Your Ad Now →
          </button>
        </div>
      </div>
    </div>
  );
}
