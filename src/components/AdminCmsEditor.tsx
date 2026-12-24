import { useEffect, useState } from 'react';
import {
  ArrowUp,
  ArrowDown,
  Save,
  RotateCcw,
  Plus,
  Trash2,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertTriangle,
  Download,
  Plug,
  X,
} from 'lucide-react';
import type {
  CatalogItem,
  CmsRevision,
  PrivateSettings,
  PublicRoute,
  SiteSettings,
} from '../types/klik.ts';

interface AdminCmsEditorProps {
  settings: SiteSettings;
  categories: CatalogItem[];
  services: CatalogItem[];
  faqs: CatalogItem[];
  testimonials: CatalogItem[];
  revisions?: CmsRevision[];
  onSaveSettings: (next: SiteSettings, mode: 'publish' | 'draft', revisionLabel?: string) => Promise<void>;
  onLoadDraft: () => Promise<SiteSettings | null>;
  onSaveCatalog: (col: 'categories' | 'services' | 'faqs' | 'testimonials', item: CatalogItem) => Promise<void>;
  onDeleteCatalog: (col: 'categories' | 'services' | 'faqs' | 'testimonials', id: string) => Promise<void>;
}

const ROUTE_OPTIONS: PublicRoute[] = [
  'home',
  'create-ad',
  'services',
  'pricing',
  'dashboard',
  'help',
  'contact',
  'terms',
  'privacy',
  'refund',
];

export function AdminCmsEditor({
  settings,
  categories,
  services,
  faqs,
  testimonials,
  revisions = [],
  onSaveSettings,
  onLoadDraft,
  onSaveCatalog,
  onDeleteCatalog,
}: AdminCmsEditorProps) {
  const [draft, setDraft] = useState<SiteSettings>(settings);
  const [subTab, setSubTab] = useState<
    'branding' | 'copy' | 'blocks' | 'sections' | 'nav' | 'categories' | 'services' | 'faqs' | 'testimonials' | 'legal' | 'history'
  >('copy');
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  const [newItemTitle, setNewItemTitle] = useState('');
  const [newItemSub, setNewItemSub] = useState('');
  const [newItemDesc, setNewItemDesc] = useState('');
  const [newNavLabel, setNewNavLabel] = useState('');
  const [newNavRoute, setNewNavRoute] = useState<PublicRoute>('services');

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const moveSection = (idx: number, dir: -1 | 1) => {
    const next = [...draft.sectionsOrder];
    const target = idx + dir;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    setDraft({ ...draft, sectionsOrder: next });
  };

  const toggleSection = (idx: number) => {
    const next = [...draft.sectionsOrder];
    next[idx] = { ...next[idx], enabled: !next[idx].enabled };
    setDraft({ ...draft, sectionsOrder: next });
  };

  const moveNav = (idx: number, dir: -1 | 1) => {
    const next = [...draft.navItems];
    const target = idx + dir;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    setDraft({ ...draft, navItems: next });
  };

  const handleSave = async (mode: 'publish' | 'draft') => {
    setBusy(true);
    setMsg(null);
    try {
      await onSaveSettings(draft, mode);
      setMsg({
        type: 'ok',
        text: mode === 'publish' ? 'Published live to the public website.' : 'Draft saved privately in Firestore.',
      });
    } catch (err) {
      setMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to save website changes.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleRestoreDraft = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const saved = await onLoadDraft();
      if (!saved) {
        setMsg({ type: 'err', text: 'No saved draft found yet.' });
        return;
      }
      setDraft(saved);
      setMsg({ type: 'ok', text: 'Loaded saved draft into editor. Review and click Publish Live when ready.' });
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Could not load draft.' });
    } finally {
      setBusy(false);
    }
  };

  const handleAddCatalog = async (col: 'categories' | 'services' | 'faqs' | 'testimonials') => {
    if (!newItemTitle.trim()) return;
    setBusy(true);
    setMsg(null);
    try {
      const list = col === 'categories' ? categories : col === 'services' ? services : col === 'faqs' ? faqs : testimonials;
      await onSaveCatalog(col, {
        id: `${col}-${Date.now()}`,
        title: newItemTitle.trim(),
        subtitle: newItemSub.trim(),
        description: newItemDesc.trim(),
        icon: col === 'categories' ? 'ShoppingCart' : 'CheckCircle2',
        enabled: true,
        sortOrder: list.length + 1,
      });
      setNewItemTitle('');
      setNewItemSub('');
      setNewItemDesc('');
      setMsg({ type: 'ok', text: `Added item to ${col}.` });
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : `Failed adding item to ${col}.` });
    } finally {
      setBusy(false);
    }
  };

  const handleToggleCatalog = async (col: 'categories' | 'services' | 'faqs' | 'testimonials', item: CatalogItem) => {
    setMsg(null);
    try {
      await onSaveCatalog(col, { ...item, enabled: !item.enabled });
      setMsg({ type: 'ok', text: `Updated "${item.title}".` });
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Update failed.' });
    }
  };

  const handleDeleteCatalogItem = async (col: 'categories' | 'services' | 'faqs' | 'testimonials', id: string) => {
    setMsg(null);
    try {
      await onDeleteCatalog(col, id);
      setMsg({ type: 'ok', text: 'Item deleted.' });
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Delete failed.' });
    }
  };

  const activeCatalogCol =
    subTab === 'categories' || subTab === 'services' || subTab === 'faqs' || subTab === 'testimonials'
      ? subTab
      : null;

  const activeCatalogList =
    activeCatalogCol === 'categories'
      ? categories
      : activeCatalogCol === 'services'
      ? services
      : activeCatalogCol === 'faqs'
      ? faqs
      : testimonials;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-[#0B1E4B]">Website Content Management</h2>
          <p className="text-xs text-[#52658A]">
            Edit branding, colors, images, headings, sections, navigation, categories, FAQs, and legal text live.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => setPreviewOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#D7E5FB] bg-white text-xs font-bold text-[#0B1E4B] hover:bg-[#EAF3FF] cursor-pointer"
          >
            <Eye className="h-3.5 w-3.5" />
            Preview
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handleRestoreDraft}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#D7E5FB] bg-white text-xs font-bold text-[#0B1E4B] hover:bg-[#EAF3FF] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Load Draft
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setDraft(settings);
              setMsg({ type: 'ok', text: 'Reverted unsaved changes back to live settings.' });
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#D7E5FB] bg-white text-xs font-bold text-[#0B1E4B] cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Revert
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => handleSave('draft')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#0B5CFF] text-[#0B5CFF] bg-white text-xs font-bold cursor-pointer disabled:opacity-60"
          >
            Save Draft
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => handleSave('publish')}
            className="klik-btn-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-white text-xs font-bold cursor-pointer disabled:opacity-60"
          >
            <Save className="h-3.5 w-3.5" />
            Publish Live
          </button>
        </div>
      </div>

      {msg && (
        <div
          className={`rounded-xl px-4 py-2.5 text-xs font-semibold border flex items-center justify-between gap-2 ${
            msg.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {msg.type === 'ok' ? <CheckCircle2 className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
            <span>{msg.text}</span>
          </div>
          <button type="button" onClick={() => setMsg(null)} className="font-bold cursor-pointer">×</button>
        </div>
      )}

      <div className="flex flex-wrap gap-1 p-1 bg-[#E7F0FF] rounded-xl">
        {([
          ['copy', 'Headings & Hero'],
          ['branding', 'Colors, Media & Footer'],
          ['blocks', 'Why & How Steps'],
          ['sections', 'Section Order'],
          ['nav', 'Navigation'],
          ['categories', 'Categories'],
          ['services', 'Services'],
          ['faqs', 'FAQs'],
          ['testimonials', 'Testimonials'],
          ['legal', 'Legal Pages'],
          ['history', `Revision History (${revisions.length})`],
        ] as const).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setSubTab(id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap ${
              subTab === id ? 'bg-white text-[#0B5CFF] shadow-sm' : 'text-[#2B406A]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {subTab === 'copy' && (
        <div className="klik-card-frame rounded-2xl p-5 grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
          <div>
            <label className="block text-xs font-bold mb-1">Hero Headline (Top Line)</label>
            <input value={draft.heroTitleTop} onChange={(e) => setDraft({ ...draft, heroTitleTop: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#C6DAF9]" />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">Hero Headline (Blue Highlight)</label>
            <input value={draft.heroTitleHighlight} onChange={(e) => setDraft({ ...draft, heroTitleHighlight: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#C6DAF9]" />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-bold mb-1">Hero Subtitle</label>
            <textarea rows={2} value={draft.heroSubtitle} onChange={(e) => setDraft({ ...draft, heroSubtitle: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#C6DAF9]" />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">Primary CTA Button Text</label>
            <input value={draft.heroPrimaryBtnText} onChange={(e) => setDraft({ ...draft, heroPrimaryBtnText: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#C6DAF9]" />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">Secondary Button Text</label>
            <input value={draft.heroSecondaryBtnText} onChange={(e) => setDraft({ ...draft, heroSecondaryBtnText: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#C6DAF9]" />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">Dashboard Card Title</label>
            <input value={draft.dashboardCardTitle} onChange={(e) => setDraft({ ...draft, dashboardCardTitle: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#C6DAF9]" />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">Dashboard Card Button Text</label>
            <input value={draft.dashboardCardBtnText} onChange={(e) => setDraft({ ...draft, dashboardCardBtnText: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#C6DAF9]" />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-bold mb-1">Dashboard Card Subtitle</label>
            <input value={draft.dashboardCardSubtitle} onChange={(e) => setDraft({ ...draft, dashboardCardSubtitle: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#C6DAF9]" />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">Categories Heading</label>
            <input value={draft.categoriesHeading} onChange={(e) => setDraft({ ...draft, categoriesHeading: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#C6DAF9]" />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">Create Ad Card Heading</label>
            <input value={draft.creatorHeading} onChange={(e) => setDraft({ ...draft, creatorHeading: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#C6DAF9]" />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">Why Choose Heading</label>
            <input value={draft.whyHeading} onChange={(e) => setDraft({ ...draft, whyHeading: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#C6DAF9]" />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">Top Banner Notice</label>
            <input value={draft.bannerText} onChange={(e) => setDraft({ ...draft, bannerText: e.target.value })} placeholder="Optional announcement strip" className="w-full px-3 py-2 rounded-lg border border-[#C6DAF9]" />
          </div>
          <div className="md:col-span-2 flex items-center gap-2 pt-1">
            <input id="bannerOn" type="checkbox" checked={draft.bannerEnabled} onChange={(e) => setDraft({ ...draft, bannerEnabled: e.target.checked })} className="accent-[#0B5CFF] h-4 w-4" />
            <label htmlFor="bannerOn" className="text-xs font-bold text-[#0B1E4B]">Show Top Announcement Banner</label>
          </div>
        </div>
      )}

      {subTab === 'branding' && (
        <div className="klik-card-frame rounded-2xl p-5 grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
          <div>
            <label className="block text-xs font-bold mb-1">Custom Logo URL</label>
            <input value={draft.logoUrl} onChange={(e) => setDraft({ ...draft, logoUrl: e.target.value })} placeholder="https://..." className="w-full px-3 py-2 rounded-lg border border-[#C6DAF9]" />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">Favicon URL</label>
            <input value={draft.faviconUrl} onChange={(e) => setDraft({ ...draft, faviconUrl: e.target.value })} placeholder="https://.../favicon.png" className="w-full px-3 py-2 rounded-lg border border-[#C6DAF9]" />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-bold mb-1">Hero Presenter Image URL</label>
            <input value={draft.heroImageUrl} onChange={(e) => setDraft({ ...draft, heroImageUrl: e.target.value })} placeholder="/src/assets/images/... or https://..." className="w-full px-3 py-2 rounded-lg border border-[#C6DAF9]" />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">Primary Brand Color</label>
            <div className="flex items-center gap-2">
              <input type="color" value={draft.primaryColor || '#0B5CFF'} onChange={(e) => setDraft({ ...draft, primaryColor: e.target.value })} className="h-10 w-12 rounded-lg border border-[#C6DAF9] cursor-pointer" />
              <input value={draft.primaryColor} onChange={(e) => setDraft({ ...draft, primaryColor: e.target.value })} className="flex-1 px-3 py-2 rounded-lg border border-[#C6DAF9] font-mono text-xs" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">Accent Navy Color</label>
            <div className="flex items-center gap-2">
              <input type="color" value={draft.accentColor || '#0B1E4B'} onChange={(e) => setDraft({ ...draft, accentColor: e.target.value })} className="h-10 w-12 rounded-lg border border-[#C6DAF9] cursor-pointer" />
              <input value={draft.accentColor} onChange={(e) => setDraft({ ...draft, accentColor: e.target.value })} className="flex-1 px-3 py-2 rounded-lg border border-[#C6DAF9] font-mono text-xs" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">Footer Help Label</label>
            <input value={draft.footerHelpLabel} onChange={(e) => setDraft({ ...draft, footerHelpLabel: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#C6DAF9]" />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">Footer WhatsApp Button Text</label>
            <input value={draft.footerWhatsappText} onChange={(e) => setDraft({ ...draft, footerWhatsappText: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#C6DAF9]" />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">Facebook URL</label>
            <input value={draft.facebookUrl} onChange={(e) => setDraft({ ...draft, facebookUrl: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#C6DAF9]" />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">Instagram URL</label>
            <input value={draft.instagramUrl} onChange={(e) => setDraft({ ...draft, instagramUrl: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#C6DAF9]" />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">YouTube URL</label>
            <input value={draft.youtubeUrl} onChange={(e) => setDraft({ ...draft, youtubeUrl: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#C6DAF9]" />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">Google URL</label>
            <input value={draft.googleUrl} onChange={(e) => setDraft({ ...draft, googleUrl: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#C6DAF9]" />
          </div>
          <div className="md:col-span-2 pt-3 border-t border-[#E6EFFC]">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#52658A] mb-3">Theme Surfaces, Borders, Links &amp; Motion</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1">Hero Background Image URL</label>
                <input value={draft.heroBgImageUrl || ''} onChange={(e) => setDraft({ ...draft, heroBgImageUrl: e.target.value })} placeholder="https://..." className="w-full px-3 py-2 rounded-lg border border-[#C6DAF9]" />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Hero Background Color</label>
                <input value={draft.heroBgColor || ''} onChange={(e) => setDraft({ ...draft, heroBgColor: e.target.value })} placeholder="#EAF3FF" className="w-full px-3 py-2 rounded-lg border border-[#C6DAF9] font-mono text-xs" />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Page Background Color</label>
                <input value={draft.pageBgColor || ''} onChange={(e) => setDraft({ ...draft, pageBgColor: e.target.value })} placeholder="#F4F8FF" className="w-full px-3 py-2 rounded-lg border border-[#C6DAF9] font-mono text-xs" />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Card Border Color</label>
                <input value={draft.cardBorderColor || ''} onChange={(e) => setDraft({ ...draft, cardBorderColor: e.target.value })} placeholder="#D7E5FB" className="w-full px-3 py-2 rounded-lg border border-[#C6DAF9] font-mono text-xs" />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Card Corner Radius (px)</label>
                <input type="number" min={4} max={32} value={draft.cardRadiusPx ?? 16} onChange={(e) => setDraft({ ...draft, cardRadiusPx: Number(e.target.value) })} className="w-full px-3 py-2 rounded-lg border border-[#C6DAF9] tabular-nums" />
              </div>
              <div className="flex items-end pb-2">
                <label className="inline-flex items-center gap-2 text-xs font-bold text-[#0B1E4B] cursor-pointer">
                  <input type="checkbox" checked={draft.animationsEnabled !== false} onChange={(e) => setDraft({ ...draft, animationsEnabled: e.target.checked })} className="h-4 w-4 accent-[#0B5CFF]" />
                  Enable Subtle Page Animations
                </label>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Primary Hero Button Target</label>
                <select value={draft.heroPrimaryBtnLink || 'create-ad'} onChange={(e) => setDraft({ ...draft, heroPrimaryBtnLink: e.target.value as PublicRoute })} className="w-full px-3 py-2 rounded-lg border border-[#C6DAF9] bg-white">
                  {ROUTE_OPTIONS.map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Secondary Hero Button Target (blank = Demo Modal)</label>
                <input value={draft.heroSecondaryBtnLink || ''} onChange={(e) => setDraft({ ...draft, heroSecondaryBtnLink: e.target.value })} placeholder="demo modal or https://..." className="w-full px-3 py-2 rounded-lg border border-[#C6DAF9]" />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-bold mb-1">Footer Copyright Text</label>
                <input value={draft.footerCopyrightText || ''} onChange={(e) => setDraft({ ...draft, footerCopyrightText: e.target.value })} placeholder="© 2026 Klik Ads. All rights reserved." className="w-full px-3 py-2 rounded-lg border border-[#C6DAF9]" />
              </div>
            </div>
          </div>
        </div>
      )}

      {subTab === 'blocks' && (
        <div className="space-y-5">
          <div className="klik-card-frame rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-[#0B1E4B]">Why Choose Klik Ads Items</h3>
              <button
                type="button"
                onClick={() =>
                  setDraft({
                    ...draft,
                    whyItems: [...draft.whyItems, { title: 'New Benefit', subtitle: 'Short reason', icon: 'CheckCircle2' }],
                  })
                }
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#EAF3FF] text-[#0B5CFF] text-xs font-bold cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" /> Add Benefit
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {draft.whyItems.map((item, idx) => (
                <div key={idx} className="rounded-xl border border-[#DCEAFE] bg-[#F8FBFF] p-3 space-y-2 text-xs">
                  <div className="flex gap-2">
                    <input
                      value={item.title}
                      onChange={(e) => {
                        const next = [...draft.whyItems];
                        next[idx] = { ...next[idx], title: e.target.value };
                        setDraft({ ...draft, whyItems: next });
                      }}
                      placeholder="Title"
                      className="flex-1 px-2.5 py-1.5 rounded-lg border border-[#C6DAF9] bg-white font-bold"
                    />
                    <button
                      type="button"
                      onClick={() => setDraft({ ...draft, whyItems: draft.whyItems.filter((_, i) => i !== idx) })}
                      className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      value={item.subtitle}
                      onChange={(e) => {
                        const next = [...draft.whyItems];
                        next[idx] = { ...next[idx], subtitle: e.target.value };
                        setDraft({ ...draft, whyItems: next });
                      }}
                      placeholder="Subtitle"
                      className="px-2.5 py-1.5 rounded-lg border border-[#C6DAF9] bg-white"
                    />
                    <input
                      value={item.icon}
                      onChange={(e) => {
                        const next = [...draft.whyItems];
                        next[idx] = { ...next[idx], icon: e.target.value };
                        setDraft({ ...draft, whyItems: next });
                      }}
                      placeholder="Lucide icon name"
                      className="px-2.5 py-1.5 rounded-lg border border-[#C6DAF9] bg-white font-mono"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="klik-card-frame rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-[#0B1E4B]">How It Works Steps</h3>
              <button
                type="button"
                onClick={() =>
                  setDraft({
                    ...draft,
                    howSteps: [
                      ...draft.howSteps,
                      { step: draft.howSteps.length + 1, title: 'New Step', subtitle: '', icon: 'CheckCircle2' },
                    ],
                  })
                }
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#EAF3FF] text-[#0B5CFF] text-xs font-bold cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" /> Add Step
              </button>
            </div>
            <div className="space-y-2.5">
              {draft.howSteps.map((s, idx) => (
                <div key={idx} className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center rounded-xl border border-[#DCEAFE] bg-[#F8FBFF] p-3 text-xs">
                  <input
                    type="number"
                    value={s.step}
                    onChange={(e) => {
                      const next = [...draft.howSteps];
                      next[idx] = { ...next[idx], step: Number(e.target.value) };
                      setDraft({ ...draft, howSteps: next });
                    }}
                    className="md:col-span-1 px-2.5 py-1.5 rounded-lg border border-[#C6DAF9] bg-white font-bold tabular-nums"
                  />
                  <input
                    value={s.title}
                    onChange={(e) => {
                      const next = [...draft.howSteps];
                      next[idx] = { ...next[idx], title: e.target.value };
                      setDraft({ ...draft, howSteps: next });
                    }}
                    placeholder="Step title"
                    className="md:col-span-4 px-2.5 py-1.5 rounded-lg border border-[#C6DAF9] bg-white font-bold"
                  />
                  <input
                    value={s.subtitle}
                    onChange={(e) => {
                      const next = [...draft.howSteps];
                      next[idx] = { ...next[idx], subtitle: e.target.value };
                      setDraft({ ...draft, howSteps: next });
                    }}
                    placeholder="Subtitle"
                    className="md:col-span-3 px-2.5 py-1.5 rounded-lg border border-[#C6DAF9] bg-white"
                  />
                  <input
                    value={s.icon}
                    onChange={(e) => {
                      const next = [...draft.howSteps];
                      next[idx] = { ...next[idx], icon: e.target.value };
                      setDraft({ ...draft, howSteps: next });
                    }}
                    placeholder="Icon"
                    className="md:col-span-3 px-2.5 py-1.5 rounded-lg border border-[#C6DAF9] bg-white font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setDraft({ ...draft, howSteps: draft.howSteps.filter((_, i) => i !== idx) })}
                    className="md:col-span-1 p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer flex justify-center"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {subTab === 'sections' && (
        <div className="klik-card-frame rounded-2xl divide-y divide-[#EEF3FC]">
          {draft.sectionsOrder.map((sec, idx) => (
            <div key={sec.id} className="px-5 py-3.5 flex items-center justify-between gap-4">
              <div>
                <div className="font-bold text-sm text-[#0B1E4B]">{sec.label}</div>
                <div className="text-xs text-[#52658A]">{sec.enabled ? 'Visible on homepage' : 'Hidden'}</div>
              </div>
              <div className="flex items-center gap-2">
                <button type="button" onClick={() => moveSection(idx, -1)} className="p-2 rounded-lg border border-[#D7E5FB] hover:bg-[#F4F8FF] cursor-pointer" title="Move up">
                  <ArrowUp className="h-4 w-4" />
                </button>
                <button type="button" onClick={() => moveSection(idx, 1)} className="p-2 rounded-lg border border-[#D7E5FB] hover:bg-[#F4F8FF] cursor-pointer" title="Move down">
                  <ArrowDown className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => toggleSection(idx)}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                    sec.enabled ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-slate-100 text-slate-600 border border-slate-200'
                  }`}
                >
                  {sec.enabled ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                  {sec.enabled ? 'Shown' : 'Hidden'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {subTab === 'nav' && (
        <div className="space-y-4">
          <div className="klik-card-frame rounded-2xl p-4 flex flex-wrap gap-3 items-end text-xs">
            <div className="flex-1 min-w-[180px]">
              <label className="block font-bold mb-1">New Tab Label</label>
              <input value={newNavLabel} onChange={(e) => setNewNavLabel(e.target.value)} placeholder="e.g. Refund Policy" className="w-full px-3 py-2 rounded-lg border border-[#C6DAF9]" />
            </div>
            <div>
              <label className="block font-bold mb-1">Target Route</label>
              <select value={newNavRoute} onChange={(e) => setNewNavRoute(e.target.value as PublicRoute)} className="px-3 py-2 rounded-lg border border-[#C6DAF9] bg-white">
                {ROUTE_OPTIONS.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={() => {
                if (!newNavLabel.trim()) return;
                setDraft({
                  ...draft,
                  navItems: [...draft.navItems, { id: `nav-${Date.now()}`, label: newNavLabel.trim(), route: newNavRoute, visible: true }],
                });
                setNewNavLabel('');
              }}
              className="klik-btn-primary px-4 py-2 rounded-lg text-white font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="h-4 w-4" /> Add Link
            </button>
          </div>
          <div className="klik-card-frame rounded-2xl divide-y divide-[#EEF3FC]">
            {draft.navItems.map((item, idx) => (
              <div key={item.id} className="px-5 py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    value={item.label}
                    onChange={(e) => {
                      const next = [...draft.navItems];
                      next[idx] = { ...next[idx], label: e.target.value };
                      setDraft({ ...draft, navItems: next });
                    }}
                    className="px-3 py-1.5 rounded-lg border border-[#C6DAF9] text-sm font-semibold"
                  />
                  <span className="text-xs font-mono text-[#52658A]">/{item.route === 'home' ? '' : item.route}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button type="button" onClick={() => moveNav(idx, -1)} className="p-1.5 rounded-lg border border-[#D7E5FB] hover:bg-[#F4F8FF] cursor-pointer"><ArrowUp className="h-3.5 w-3.5" /></button>
                  <button type="button" onClick={() => moveNav(idx, 1)} className="p-1.5 rounded-lg border border-[#D7E5FB] hover:bg-[#F4F8FF] cursor-pointer"><ArrowDown className="h-3.5 w-3.5" /></button>
                  <button
                    type="button"
                    onClick={() => {
                      const next = [...draft.navItems];
                      next[idx] = { ...next[idx], visible: !next[idx].visible };
                      setDraft({ ...draft, navItems: next });
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                      item.visible ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-slate-100 text-slate-600 border border-slate-200'
                    }`}
                  >
                    {item.visible ? 'Visible' : 'Hidden'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDraft({ ...draft, navItems: draft.navItems.filter((_, i) => i !== idx) })}
                    className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                    title="Remove link"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeCatalogCol && (
        <div className="space-y-4">
          <div className="klik-card-frame rounded-2xl p-4 grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-3">
              <label className="block text-xs font-bold mb-1">Title</label>
              <input value={newItemTitle} onChange={(e) => setNewItemTitle(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[#C6DAF9] text-sm" placeholder="Item title" />
            </div>
            <div className="md:col-span-3">
              <label className="block text-xs font-bold mb-1">Subtitle</label>
              <input value={newItemSub} onChange={(e) => setNewItemSub(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[#C6DAF9] text-sm" placeholder="Short label" />
            </div>
            <div className="md:col-span-4">
              <label className="block text-xs font-bold mb-1">Description</label>
              <input value={newItemDesc} onChange={(e) => setNewItemDesc(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[#C6DAF9] text-sm" placeholder="Details" />
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => handleAddCatalog(activeCatalogCol)}
              className="md:col-span-2 klik-btn-primary py-2.5 px-3 rounded-lg text-white text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60"
            >
              <Plus className="h-4 w-4" />
              Add Item
            </button>
          </div>
          <div className="klik-card-frame rounded-2xl divide-y divide-[#EEF3FC]">
            {activeCatalogList.map((item) => (
              <div key={item.id} className="px-5 py-3 flex items-center justify-between gap-4">
                <div>
                  <div className="font-bold text-sm text-[#0B1E4B]">
                    {item.title} {item.subtitle && <span className="text-xs font-medium text-[#52658A]">· {item.subtitle}</span>}
                  </div>
                  {item.description && <div className="text-xs text-[#52658A] mt-0.5">{item.description}</div>}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleToggleCatalog(activeCatalogCol, item)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                      item.enabled ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {item.enabled ? 'Active' : 'Hidden'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteCatalogItem(activeCatalogCol, item.id)}
                    className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'legal' && (
        <div className="klik-card-frame rounded-2xl p-5 space-y-4 text-sm">
          <div>
            <label className="block text-xs font-bold mb-1">Terms &amp; Conditions</label>
            <textarea rows={4} value={draft.termsText} onChange={(e) => setDraft({ ...draft, termsText: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#C6DAF9]" />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">Privacy Policy</label>
            <textarea rows={4} value={draft.privacyText} onChange={(e) => setDraft({ ...draft, privacyText: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#C6DAF9]" />
          </div>
          <div>
            <label className="block text-xs font-bold mb-1">Refund Policy</label>
            <textarea rows={4} value={draft.refundText} onChange={(e) => setDraft({ ...draft, refundText: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#C6DAF9]" />
          </div>
        </div>
      )}

      {subTab === 'history' && (
        <div className="klik-card-frame rounded-2xl divide-y divide-[#EEF3FC]">
          {revisions.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#52658A]">
              No published revisions saved yet. Every time you click Publish Live, a restorable snapshot is recorded automatically.
            </div>
          ) : (
            revisions.map((rev) => (
              <div key={rev.id} className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <div className="font-bold text-[#0B1E4B]">{rev.label}</div>
                  <div className="text-[#52658A]">Published by {rev.publishedBy}</div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setDraft({ ...settings, ...rev.payload });
                      setMsg({ type: 'ok', text: `Loaded snapshot "${rev.label}" into editor. Click Publish Live to apply.` });
                    }}
                    className="px-3 py-1.5 rounded-lg border border-[#C6DAF9] bg-white font-bold text-[#0B5CFF] hover:bg-[#EAF3FF] cursor-pointer"
                  >
                    Restore to Editor
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void onSaveSettings({ ...settings, ...rev.payload }, 'publish', `Restored: ${rev.label}`)}
                    className="px-3 py-1.5 rounded-lg bg-[#0B1E4B] text-white font-bold cursor-pointer disabled:opacity-50"
                  >
                    Republish Now
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Live Snapshot Preview Modal */}
      {previewOpen && (
        <div className="fixed inset-0 z-50 bg-[#071940]/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 border border-[#D7E5FB] shadow-2xl space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#E6EFFC] pb-3">
              <h3 className="font-extrabold text-[#0B1E4B]">Draft Preview</h3>
              <button type="button" onClick={() => setPreviewOpen(false)} className="cursor-pointer"><X className="h-5 w-5" /></button>
            </div>
            <div className="rounded-xl p-5 border border-[#DCEAFE]" style={{ background: 'linear-gradient(125deg, #F3F8FF 0%, #D4E8FF 100%)' }}>
              <div className="text-xs font-bold uppercase tracking-wide text-[#52658A] mb-2">{draft.websiteName} · {draft.tagline}</div>
              <h4 className="text-2xl font-extrabold leading-tight" style={{ color: draft.accentColor || '#0B1E4B' }}>
                {draft.heroTitleTop}
                <span className="block" style={{ color: draft.primaryColor || '#0B5CFF' }}>{draft.heroTitleHighlight}</span>
              </h4>
              <p className="text-xs text-[#1E325C] mt-2">{draft.heroSubtitle}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <span className="px-4 py-2 rounded-full text-xs font-bold text-white" style={{ backgroundColor: draft.primaryColor || '#0B5CFF' }}>
                  {draft.heroPrimaryBtnText}
                </span>
                <span className="px-4 py-2 rounded-full text-xs font-bold bg-white border border-[#0B5CFF]" style={{ color: draft.accentColor || '#0B1E4B' }}>
                  {draft.heroSecondaryBtnText}
                </span>
              </div>
            </div>
            <div className="text-xs space-y-2 text-[#425882]">
              <div><strong>Visible Navigation:</strong> {draft.navItems.filter((n) => n.visible).map((n) => n.label).join(' · ')}</div>
              <div><strong>Visible Homepage Sections:</strong> {draft.sectionsOrder.filter((s) => s.enabled).map((s) => s.label).join(' → ')}</div>
              <div><strong>Contact:</strong> {draft.contactNumber} · WhatsApp {draft.whatsappNumber}</div>
              <div><strong>Footer CTA:</strong> {draft.footerHelpLabel} / {draft.footerWhatsappText}</div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-[#E6EFFC]">
              <button type="button" onClick={() => setPreviewOpen(false)} className="px-4 py-2 rounded-lg border border-[#D7E5FB] text-xs font-bold cursor-pointer">Close</button>
              <button
                type="button"
                onClick={() => {
                  setPreviewOpen(false);
                  void handleSave('publish');
                }}
                className="klik-btn-primary px-4 py-2 rounded-lg text-white text-xs font-bold cursor-pointer"
              >
                Publish Live Now
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function AdminSettingsView({
  settings,
  privateSettings,
  onSavePublic,
  onSavePrivate,
  onOpenIntegrations,
}: {
  settings: SiteSettings;
  privateSettings: PrivateSettings;
  onSavePublic: (next: SiteSettings) => Promise<void>;
  onSavePrivate: (next: PrivateSettings) => Promise<void>;
  onOpenIntegrations?: () => void;
}) {
  const [pub, setPub] = useState<SiteSettings>(settings);
  const [priv, setPriv] = useState<PrivateSettings>(privateSettings);
  const [savedMsg, setSavedMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setPub(settings);
  }, [settings]);

  useEffect(() => {
    setPriv(privateSettings);
  }, [privateSettings]);

  const handleSaveAll = async () => {
    setSaving(true);
    setSavedMsg(null);
    try {
      await Promise.all([onSavePublic(pub), onSavePrivate(priv)]);
      setSavedMsg({ type: 'ok', text: 'All Admin Settings saved and synced live.' });
    } catch (err) {
      setSavedMsg({ type: 'err', text: err instanceof Error ? err.message : 'Unable to save Admin Settings.' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-[#0B1E4B]">Platform &amp; Security Settings</h2>
          <p className="text-xs text-[#52658A]">Changes saved here immediately control public website behavior across desktop &amp; mobile.</p>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={handleSaveAll}
          className="klik-btn-primary inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-white text-xs font-bold cursor-pointer disabled:opacity-60"
        >
          <Save className="h-4 w-4" />
          {saving ? 'Saving...' : 'Save Settings'}
        </button>
      </div>

      {savedMsg && (
        <div
          className={`rounded-xl px-4 py-2.5 text-xs font-semibold border ${
            savedMsg.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          {savedMsg.text}
        </div>
      )}

      {/* Admin Panel Footer Link Visibility Control */}
      <div className="klik-card-frame rounded-2xl p-5 space-y-3">
        <h3 className="font-extrabold text-[#0B1E4B]">Show Admin Panel Footer Link</h3>
        <p className="text-xs text-[#52658A]">
          The Admin Panel link is strictly restricted to the public website <strong>footer only</strong> and never appears in the header, mobile menu, or customer dashboard. Even when turned OFF, the <code className="font-mono">/admin</code> URL remains protected by private owner authentication.
        </p>
        <div className="flex flex-wrap items-center gap-4">
          <label className="inline-flex items-center gap-2 text-sm font-bold text-[#0B1E4B] cursor-pointer">
            <input
              type="checkbox"
              checked={pub.showAdminLink}
              onChange={(e) => setPub({ ...pub, showAdminLink: e.target.checked, adminLinkLocation: 'footer' })}
              className="h-4 w-4 accent-[#0B5CFF]"
            />
            {pub.showAdminLink ? 'ON — Show in Public Footer' : 'OFF — Completely Hidden from Footer'}
          </label>
        </div>
      </div>

      {/* General Branding */}
      <div className="klik-card-frame rounded-2xl p-5 grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
        <h3 className="md:col-span-2 font-extrabold text-[#0B1E4B]">Website Branding &amp; Contact</h3>
        <div>
          <label className="block text-xs font-bold mb-1">Website Name</label>
          <input value={pub.websiteName} onChange={(e) => setPub({ ...pub, websiteName: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#C6DAF9]" />
        </div>
        <div>
          <label className="block text-xs font-bold mb-1">Tagline</label>
          <input value={pub.tagline} onChange={(e) => setPub({ ...pub, tagline: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#C6DAF9]" />
        </div>
        <div>
          <label className="block text-xs font-bold mb-1">Contact Number</label>
          <input value={pub.contactNumber} onChange={(e) => setPub({ ...pub, contactNumber: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#C6DAF9]" />
        </div>
        <div>
          <label className="block text-xs font-bold mb-1">WhatsApp Number</label>
          <input value={pub.whatsappNumber} onChange={(e) => setPub({ ...pub, whatsappNumber: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#C6DAF9]" />
        </div>
        <div>
          <label className="block text-xs font-bold mb-1">Support Email</label>
          <input value={pub.websiteEmail} onChange={(e) => setPub({ ...pub, websiteEmail: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#C6DAF9]" />
        </div>
        <div>
          <label className="block text-xs font-bold mb-1">Custom Logo URL (optional)</label>
          <input value={pub.logoUrl} onChange={(e) => setPub({ ...pub, logoUrl: e.target.value })} placeholder="https://..." className="w-full px-3 py-2 rounded-lg border border-[#C6DAF9]" />
        </div>
        <div>
          <label className="block text-xs font-bold mb-1">SEO Title</label>
          <input value={pub.seoTitle} onChange={(e) => setPub({ ...pub, seoTitle: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#C6DAF9]" />
        </div>
        <div>
          <label className="block text-xs font-bold mb-1">SEO Description</label>
          <input value={pub.seoDescription} onChange={(e) => setPub({ ...pub, seoDescription: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#C6DAF9]" />
        </div>
        <div className="md:col-span-2 flex flex-wrap gap-6 pt-2">
          <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
            <input type="checkbox" checked={pub.registrationEnabled} onChange={(e) => setPub({ ...pub, registrationEnabled: e.target.checked })} className="accent-[#0B5CFF]" />
            Customer Registration Enabled
          </label>
          <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
            <input type="checkbox" checked={pub.maintenanceMode} onChange={(e) => setPub({ ...pub, maintenanceMode: e.target.checked })} className="accent-[#0B5CFF]" />
            Maintenance Mode
          </label>
        </div>
      </div>

      {/* API Keys & OTP Shortcut */}
      <div className="klik-card-frame rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="font-extrabold text-[#0B1E4B]">API Keys, OTP Service, SMTP &amp; Razorpay Mode</h3>
          <p className="text-xs text-[#52658A] mt-0.5">
            All provider credentials and the OTP ON/OFF toggle are securely managed inside the encrypted API Integrations Center so settings never conflict.
          </p>
        </div>
        {onOpenIntegrations && (
          <button
            type="button"
            onClick={onOpenIntegrations}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0B1E4B] hover:bg-[#132C6B] text-white text-xs font-bold cursor-pointer shrink-0"
          >
            <Plug className="h-3.5 w-3.5" />
            Open API Integrations Center
          </button>
        )}
      </div>

      {/* Notification Preferences */}
      <div className="klik-card-frame rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
        <label className="inline-flex items-center gap-2 font-bold cursor-pointer">
          <input type="checkbox" checked={priv.emailNotificationsEnabled} onChange={(e) => setPriv({ ...priv, emailNotificationsEnabled: e.target.checked })} className="accent-[#0B5CFF]" />
          Email Notifications Enabled
        </label>
        <label className="inline-flex items-center gap-2 font-bold cursor-pointer">
          <input type="checkbox" checked={priv.whatsappNotificationsEnabled} onChange={(e) => setPriv({ ...priv, whatsappNotificationsEnabled: e.target.checked })} className="accent-[#0B5CFF]" />
          WhatsApp Business API Alerts
        </label>
      </div>
    </div>
  );
}
