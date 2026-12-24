import { useRef } from 'react';
import {
  Rocket,
  Play,
  CheckCircle2,
  ArrowRight,
  ChevronRight,
  UploadCloud,
  ShieldCheck,
  Star,
  Megaphone,
  BarChart3,
  Quote,
} from 'lucide-react';
import {
  DynamicIcon,
  GoogleAdsEmblem,
  MetaEmblem,
  YouTubeEmblem,
} from './Icons.tsx';
import {
  HERO_PRESENTER_IMAGE,
  PLATFORM_OBJECTIVES,
} from '../data/defaults.ts';
import type {
  AdPlatform,
  CatalogItem,
  PublicRoute,
  QuickDraft,
  SiteSettings,
} from '../types/klik.ts';

interface HomePageProps {
  settings: SiteSettings;
  categories: CatalogItem[];
  services: CatalogItem[];
  testimonials: CatalogItem[];
  draft: QuickDraft;
  onUpdateDraft: (patch: Partial<QuickDraft>) => void;
  onNavigate: (route: PublicRoute) => void;
  onOpenDemo: () => void;
  onCategorySelect: (categoryTitle: string) => void;
}

const CAT_COLORS = [
  'text-[#1565F5]',
  'text-[#F57C00]',
  'text-[#1E6BFF]',
  'text-[#F97316]',
  'text-[#10B981]',
  'text-[#0B6CFF]',
  'text-[#F59E0B]',
  'text-[#1E40AF]',
];

export function HomePage({
  settings,
  categories,
  services,
  testimonials,
  draft,
  onUpdateDraft,
  onNavigate,
  onOpenDemo,
  onCategorySelect,
}: HomePageProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const platformObjectives = PLATFORM_OBJECTIVES[draft.platform] || PLATFORM_OBJECTIVES.meta;
  const activeObjective = platformObjectives.some((o) => o.value === draft.objective)
    ? draft.objective
    : platformObjectives[0].value;

  const handleQuickFile = (file?: File | null) => {
    if (!file) return;
    const isVideo = file.type.startsWith('video/');
    const previewUrl = URL.createObjectURL(file);
    onUpdateDraft({
      creativeName: file.name,
      creativeType: isVideo ? 'video' : 'image',
      creativeUrl: previewUrl,
    });
  };

  const enabledCategories = categories.filter((c) => c.enabled);
  const enabledServices = services.filter((s) => s.enabled);
  const enabledTestimonials = testimonials.filter((t) => t.enabled);

  const renderSection = (id: SiteSettings['sectionsOrder'][number]['id']) => {
    switch (id) {
      case 'hero':
        return (
          <section
            key="hero"
            className="klik-hero-bg border-b border-[#D2E4FD] overflow-hidden"
            style={
              settings.heroBgImageUrl || settings.heroBgColor
                ? {
                    backgroundColor: settings.heroBgColor || undefined,
                    backgroundImage: settings.heroBgImageUrl
                      ? `linear-gradient(125deg, rgba(243,248,255,0.88) 0%, rgba(212,232,255,0.82) 100%), url("${settings.heroBgImageUrl}")`
                      : undefined,
                    backgroundSize: settings.heroBgImageUrl ? 'cover' : undefined,
                    backgroundPosition: settings.heroBgImageUrl ? 'center' : undefined,
                  }
                : undefined
            }
          >
            <div className="max-w-[1380px] mx-auto px-4 lg:px-6 pt-6 lg:pt-8 pb-0">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                {/* Left Headline & CTA */}
                <div className="lg:col-span-5 flex flex-col justify-center pb-6 lg:pb-10 z-10">
                  <h1 className="text-[36px] sm:text-[44px] xl:text-[50px] font-extrabold leading-[1.08] tracking-tight text-[#0B1E4B] [text-wrap:balance]">
                    {settings.heroTitleTop}
                    <span className="block text-[#0B5CFF] mt-1">{settings.heroTitleHighlight}</span>
                  </h1>
                  <p className="mt-4 text-[16px] sm:text-[17.5px] leading-relaxed text-[#1E325C] max-w-[490px]">
                    {settings.heroSubtitle}
                  </p>
                  <div className="mt-6 flex flex-wrap items-center gap-3.5">
                    <button
                      type="button"
                      onClick={() => onNavigate((settings.heroPrimaryBtnLink as PublicRoute) || 'create-ad')}
                      className="klik-btn-primary inline-flex items-center gap-2 px-6 py-3.5 rounded-full text-[15px] font-bold text-white whitespace-nowrap cursor-pointer"
                    >
                      <Rocket className="h-4.5 w-4.5" />
                      {settings.heroPrimaryBtnText}
                      <ArrowRight className="h-4.5 w-4.5" />
                    </button>
                    {(() => {
                      const target = (settings.heroSecondaryBtnLink || '').trim();
                      if (target && /^https?:\/\//.test(target)) {
                        return (
                          <a
                            href={target}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full border-[1.5px] border-[#0B5CFF]/70 bg-white/85 hover:bg-white text-[#0B1E4B] text-[15px] font-bold transition-colors whitespace-nowrap"
                          >
                            <span className="h-6 w-6 rounded-full border border-[#0B5CFF] text-[#0B5CFF] flex items-center justify-center">
                              <Play className="h-3 w-3 fill-current ml-0.5" />
                            </span>
                            {settings.heroSecondaryBtnText}
                          </a>
                        );
                      }
                      return (
                        <button
                          type="button"
                          onClick={() => {
                            if (target && ['create-ad', 'services', 'pricing', 'dashboard', 'help', 'contact'].includes(target)) {
                              onNavigate(target as PublicRoute);
                            } else {
                              onOpenDemo();
                            }
                          }}
                          className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full border-[1.5px] border-[#0B5CFF]/70 bg-white/85 hover:bg-white text-[#0B1E4B] text-[15px] font-bold transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <span className="h-6 w-6 rounded-full border border-[#0B5CFF] text-[#0B5CFF] flex items-center justify-center">
                            <Play className="h-3 w-3 fill-current ml-0.5" />
                          </span>
                          {settings.heroSecondaryBtnText}
                        </button>
                      );
                    })()}
                  </div>
                </div>

                {/* Center Presenter + Floating Platform Badges */}
                <div className="lg:col-span-4 relative flex items-end justify-center min-h-[290px] sm:min-h-[340px]">
                  <img
                    src={settings.heroImageUrl || HERO_PRESENTER_IMAGE}
                    alt="Klik Ads Growth Specialist"
                    width={420}
                    height={360}
                    loading="eager"
                    decoding="async"
                    fetchPriority="high"
                    referrerPolicy="no-referrer"
                    className="h-[310px] sm:h-[360px] w-auto object-cover object-top rounded-t-2xl select-none mix-blend-multiply"
                  />
                  {/* Floating Platform Emblems */}
                  <div className="hidden sm:flex flex-col gap-2 absolute top-4 right-0 xl:-right-4 bg-white/95 border border-[#D7E5FB] rounded-2xl p-3 shadow-[0_12px_28px_-12px_rgba(11,30,75,0.22)]">
                    <div className="flex items-center gap-3">
                      <div className="text-center">
                        <div className="h-11 w-11 mx-auto rounded-xl bg-[#EAF3FF] flex items-center justify-center">
                          <MetaEmblem className="h-6 w-6" />
                        </div>
                        <div className="text-[10px] font-bold text-[#0B1E4B] mt-1">Meta Ads</div>
                      </div>
                      <div className="text-center">
                        <div className="h-11 w-11 mx-auto rounded-xl bg-[#F4F8FF] flex items-center justify-center">
                          <GoogleAdsEmblem className="h-6 w-6" />
                        </div>
                        <div className="text-[10px] font-bold text-[#0B1E4B] mt-1">Google Ads</div>
                      </div>
                      <div className="text-center">
                        <div className="h-11 w-11 mx-auto rounded-xl bg-rose-50 flex items-center justify-center">
                          <YouTubeEmblem className="h-5 w-6" />
                        </div>
                        <div className="text-[10px] font-bold text-[#0B1E4B] mt-1">YouTube</div>
                      </div>
                    </div>
                  </div>
                  {/* Floating More Customers Card */}
                  <div className="absolute bottom-5 right-2 sm:right-0 xl:-right-4 bg-[#0B2358] text-white px-4 py-2.5 rounded-xl shadow-[0_14px_28px_-10px_rgba(11,30,75,0.45)] flex items-center gap-2.5 -rotate-2">
                    <BarChart3 className="h-6 w-6 text-amber-400 shrink-0" />
                    <div className="leading-tight text-xs font-extrabold">
                      <div>More Customers</div>
                      <div className="text-blue-200">More Sales</div>
                    </div>
                  </div>
                </div>

                {/* Right Dashboard Preview Card */}
                <div className="lg:col-span-3 flex items-center pb-6 lg:pb-8">
                  <div className="w-full bg-white/95 backdrop-blur rounded-2xl border border-[#CBE0FC] shadow-[0_14px_34px_-14px_rgba(11,30,75,0.2)] p-5">
                    <div className="flex items-center gap-2 text-[#0B1E4B] font-extrabold text-[15.5px]">
                      <BarChart3 className="h-5 w-5 text-[#0B5CFF] shrink-0" />
                      {settings.dashboardCardTitle}
                    </div>
                    <p className="text-xs text-[#425882] mt-1 leading-snug">
                      {settings.dashboardCardSubtitle}
                    </p>
                    <ul className="mt-3.5 space-y-2">
                      {['Create Campaign', 'Track Results', 'Manage Budget', 'Get Reports'].map((item) => (
                        <li key={item} className="flex items-center gap-2 text-[13px] font-semibold text-[#10224E]">
                          <CheckCircle2 className="h-4.5 w-4.5 text-[#12A150] shrink-0" />
                          {item}
                        </li>
                      ))}
                    </ul>
                    <button
                      type="button"
                      onClick={() => onNavigate('dashboard')}
                      className="mt-4 w-full klik-btn-primary py-2.5 px-4 rounded-xl text-white text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {settings.dashboardCardBtnText}
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </section>
        );

      case 'categories':
        return (
          <section key="categories" className="max-w-[1380px] mx-auto px-4 lg:px-6 pt-7 pb-4">
            <div className="flex items-center gap-4 mb-4">
              <div className="h-px flex-1 bg-gradient-to-r from-transparent to-[#BFD5F8]" />
              <h2 className="text-[19px] sm:text-[21px] font-extrabold text-[#0B1E4B] tracking-tight whitespace-nowrap">
                {settings.categoriesHeading}
              </h2>
              <div className="h-px flex-1 bg-gradient-to-l from-transparent to-[#BFD5F8]" />
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
              {enabledCategories.map((cat, idx) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onCategorySelect(cat.title)}
                  className="klik-card-frame rounded-xl px-2.5 py-3.5 text-center hover:-translate-y-0.5 hover:border-[#0B5CFF]/50 hover:shadow-[0_12px_26px_-14px_rgba(11,92,255,0.35)] transition-all cursor-pointer group"
                >
                  <div className="h-10 w-10 mx-auto rounded-xl bg-[#F4F8FF] group-hover:bg-[#EAF3FF] flex items-center justify-center transition-colors">
                    <DynamicIcon name={cat.icon} className={`h-6 w-6 ${CAT_COLORS[idx % CAT_COLORS.length]}`} />
                  </div>
                  <div className="mt-2 text-[12.5px] font-bold text-[#0B1E4B] leading-tight">{cat.title}</div>
                  {cat.subtitle && (
                    <div className="text-[11px] font-medium text-[#52658A] mt-0.5">({cat.subtitle})</div>
                  )}
                </button>
              ))}
            </div>
          </section>
        );

      case 'creator_why':
        return (
          <section key="creator_why" className="max-w-[1380px] mx-auto px-4 lg:px-6 py-4">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
              {/* Left: Create Your Ad Quick Card */}
              <div className="lg:col-span-8 klik-card-frame rounded-2xl overflow-hidden flex flex-col">
                <div className="bg-gradient-to-r from-[#0B5CFF] to-[#1D78FF] px-5 py-3 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-2.5 text-white font-extrabold text-[18px]">
                    <Megaphone className="h-5 w-5" />
                    {settings.creatorHeading}
                  </div>
                  <div className="bg-white/95 text-[#0B5CFF] text-xs font-bold px-3.5 py-1 rounded-full">
                    Step 1 of 8
                  </div>
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between gap-5">
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
                    {/* 1. Select Platform */}
                    <div className="md:col-span-5">
                      <div className="text-sm font-extrabold text-[#0B1E4B] mb-2.5">1. Select Platform</div>
                      <div className="grid grid-cols-2 gap-2.5">
                        {([
                          { id: 'meta', label: 'Meta Ads', sub: 'Facebook & Instagram' },
                          { id: 'google', label: 'Google Ads', sub: 'Search & Display' },
                          { id: 'youtube', label: 'YouTube Ads', sub: 'Video Campaigns' },
                        ] as { id: AdPlatform; label: string; sub: string }[]).map((p) => {
                          const selected = draft.platform === p.id;
                          return (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => {
                                const firstObj = PLATFORM_OBJECTIVES[p.id][0].value;
                                onUpdateDraft({ platform: p.id, objective: firstObj });
                              }}
                              className={`p-3 rounded-xl border text-center transition-all cursor-pointer ${
                                p.id === 'youtube' ? 'col-span-2 flex items-center justify-center gap-3 py-2.5' : ''
                              } ${
                                selected
                                  ? 'border-[#0B5CFF] bg-[#F0F6FF] ring-1 ring-[#0B5CFF]/30'
                                  : 'border-[#D7E5FB] bg-white hover:bg-[#F8FBFF]'
                              }`}
                            >
                              <div className={p.id === 'youtube' ? 'shrink-0' : 'flex justify-center mb-1.5'}>
                                {p.id === 'meta' && <MetaEmblem className="h-7 w-7" />}
                                {p.id === 'google' && <GoogleAdsEmblem className="h-7 w-7" />}
                                {p.id === 'youtube' && <YouTubeEmblem className="h-5 w-7" />}
                              </div>
                              <div className={p.id === 'youtube' ? 'text-left' : ''}>
                                <div className="text-[13px] font-bold text-[#0B1E4B]">{p.label}</div>
                                <div className="text-[10.5px] text-[#52658A] leading-tight">{p.sub}</div>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* 2. Objective */}
                    <div className="md:col-span-3">
                      <label htmlFor="quick-objective" className="block text-sm font-extrabold text-[#0B1E4B] mb-2.5">
                        2. Choose Objective
                      </label>
                      <select
                        id="quick-objective"
                        value={activeObjective}
                        onChange={(e) => onUpdateDraft({ objective: e.target.value })}
                        className="w-full h-12 px-3 rounded-xl border border-[#C6DAF9] bg-white text-sm font-semibold text-[#0B1E4B] focus:border-[#0B5CFF] focus:outline-none"
                      >
                        {platformObjectives.map((obj) => (
                          <option key={obj.value} value={obj.value}>
                            {obj.label}
                          </option>
                        ))}
                      </select>
                      <p className="text-[11px] text-[#52658A] mt-2 leading-snug">
                        {platformObjectives.find((o) => o.value === activeObjective)?.desc}
                      </p>
                    </div>

                    {/* 3. Upload Ad */}
                    <div className="md:col-span-4">
                      <div className="text-sm font-extrabold text-[#0B1E4B] mb-2.5">3. Upload Your Ad</div>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*,video/*"
                        className="hidden"
                        onChange={(e) => handleQuickFile(e.target.files?.[0])}
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="w-full h-[112px] rounded-xl border-2 border-dashed border-[#B7D2FA] bg-[#F6FAFF] hover:bg-[#EDF5FF] transition-colors flex flex-col items-center justify-center px-3 text-center cursor-pointer"
                      >
                        <UploadCloud className="h-7 w-7 text-[#0B5CFF] mb-1.5" />
                        {draft.creativeName ? (
                          <span className="text-xs font-bold text-[#0B5CFF] max-w-full truncate px-2">
                            {draft.creativeName}
                          </span>
                        ) : (
                          <>
                            <span className="text-xs font-bold text-[#0B1E4B]">Drag &amp; Drop Image/Video</span>
                            <span className="text-[11px] text-[#52658A]">or Click to Upload</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Bottom Trust Bar */}
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-[#F3F8FF] border border-[#DCEAFE] rounded-xl px-4 py-3">
                    <div className="flex items-center gap-2 text-xs sm:text-[13px] font-semibold text-[#10224E]">
                      <ShieldCheck className="h-5 w-5 text-[#12A150] shrink-0" />
                      Your data is safe &amp; secure. We follow official platform policies.
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate('create-ad')}
                      className="klik-btn-primary inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl text-sm font-bold text-white whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Next Step
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Right: Why Choose Klik Ads */}
              <div className="lg:col-span-4 klik-card-frame rounded-2xl p-5 flex flex-col justify-between">
                <div className="flex items-center gap-2 mb-4">
                  <Star className="h-5 w-5 text-[#F59E0B] fill-[#F59E0B]" />
                  <h2 className="text-[18px] font-extrabold text-[#0B1E4B]">{settings.whyHeading}</h2>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-3 flex-1">
                  {settings.whyItems.map((item) => (
                    <div
                      key={item.title}
                      className="rounded-xl bg-[#F0F6FF] border border-[#DBE9FE] px-3 py-4 flex flex-col items-center justify-center text-center"
                    >
                      <DynamicIcon name={item.icon} className="h-7 w-7 text-[#0B5CFF] mb-1.5" />
                      <div className="text-[13px] font-bold text-[#0B1E4B] leading-tight">{item.title}</div>
                      {item.subtitle && (
                        <div className="text-[10.5px] text-[#52658A] mt-0.5 leading-snug">{item.subtitle}</div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>
        );

      case 'how_it_works':
        return (
          <section key="how_it_works" className="max-w-[1380px] mx-auto px-4 lg:px-6 py-4">
            <div className="klik-card-frame rounded-2xl bg-gradient-to-r from-[#F4F9FF] via-white to-[#F4F9FF] px-5 py-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {settings.howSteps.map((s, idx) => (
                  <div key={s.step} className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <span className="h-8 w-8 rounded-full bg-[#0B5CFF] text-white text-sm font-extrabold flex items-center justify-center shrink-0 tabular-nums shadow-[0_6px_14px_-4px_rgba(11,92,255,0.55)]">
                        {s.step}
                      </span>
                      <div className="h-10 w-10 rounded-xl bg-[#EAF3FF] text-[#0B5CFF] flex items-center justify-center shrink-0">
                        <DynamicIcon name={s.icon} className="h-5 w-5" />
                      </div>
                      <div className="leading-tight">
                        <div className="text-[13.5px] font-bold text-[#0B1E4B]">{s.title}</div>
                        {s.subtitle && <div className="text-[11.5px] text-[#52658A]">{s.subtitle}</div>}
                      </div>
                    </div>
                    {idx < settings.howSteps.length - 1 && (
                      <ChevronRight className="hidden lg:block h-5 w-5 text-[#7AA8F8] shrink-0" />
                    )}
                  </div>
                ))}
              </div>
            </div>
          </section>
        );

      case 'services_preview':
        return (
          <section key="services_preview" className="max-w-[1380px] mx-auto px-4 lg:px-6 py-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-extrabold text-[#0B1E4B]">Our Advertising Services</h2>
              <button
                type="button"
                onClick={() => onNavigate('services')}
                className="text-sm font-bold text-[#0B5CFF] hover:underline cursor-pointer"
              >
                View All Services →
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {enabledServices.map((srv) => (
                <div key={srv.id} className="klik-card-frame rounded-2xl p-5 flex flex-col">
                  <div className="h-11 w-11 rounded-xl bg-[#EAF3FF] text-[#0B5CFF] flex items-center justify-center mb-3">
                    <DynamicIcon name={srv.icon} className="h-5.5 w-5.5" />
                  </div>
                  <h3 className="font-bold text-[#0B1E4B]">{srv.title}</h3>
                  <p className="text-xs text-[#52658A] mt-1.5 leading-relaxed flex-1">{srv.description}</p>
                </div>
              ))}
            </div>
          </section>
        );

      case 'testimonials':
        return (
          <section key="testimonials" className="max-w-[1380px] mx-auto px-4 lg:px-6 py-6">
            <h2 className="text-xl font-extrabold text-[#0B1E4B] mb-4">Trusted by Growing Businesses</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {enabledTestimonials.map((t) => (
                <div key={t.id} className="klik-card-frame rounded-2xl p-5">
                  <Quote className="h-6 w-6 text-[#0B5CFF]/30 mb-2" />
                  <p className="text-sm text-[#1E325C] leading-relaxed">{t.description}</p>
                  <div className="mt-4 pt-3 border-t border-[#E6EFFC]">
                    <div className="font-bold text-sm text-[#0B1E4B]">{t.title}</div>
                    <div className="text-xs text-[#52658A]">{t.subtitle}</div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        );

      default:
        return null;
    }
  };

  return (
    <div className="animate-klik-enter">
      {settings.sectionsOrder
        .filter((s) => s.enabled)
        .map((s) => renderSection(s.id))}
    </div>
  );
}
