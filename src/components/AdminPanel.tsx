import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  LayoutDashboard,
  Users,
  ShoppingBag,
  Rocket,
  Receipt,
  Tag,
  Globe,
  MessageSquare,
  Settings,
  ShieldAlert,
  Database,
  RefreshCw,
  Plus,
  Trash2,
  Plug,
  Menu,
  X,
  Pencil,
  ExternalLink,
  AlertTriangle,
  CheckCircle2,
  BookmarkCheck,
  Bell,
  Lock,
  ShieldCheck,
  LogOut,
  Link2,
} from 'lucide-react';
import { PlatformEmblem, StatusTag } from './Icons.tsx';
import { AdminCmsEditor, AdminSettingsView } from './AdminCmsEditor.tsx';
import { AdminIntegrationsCenter } from './AdminIntegrationsCenter.tsx';
import { AdminLoginSettingsView, AdminSecurityView } from './AdminSecurityAndLogin.tsx';
import { formatInr } from '../data/defaults.ts';
import {
  adminDeleteCatalogItem,
  adminDeletePackage,
  adminMarkPaymentStatus,
  adminSaveCatalogItem,
  adminSavePackage,
  adminSendNotification,
  adminUpdateEnquiryStatus,
  adminUpdateOrder,
  adminUpdateTicket,
  adminUpdateUser,
  adminUpsertCampaign,
  fetchAdminData,
  loadSiteDraft,
  savePrivateSettings,
  savePublicSiteSettings,
  seedInitialCmsCollections,
} from '../lib/store.ts';
import type {
  AdDraft,
  AdOrder,
  AppNotification,
  AuditLog,
  CampaignRecord,
  CatalogItem,
  CmsRevision,
  ContactEnquiry,
  OrderStatus,
  PaymentRecord,
  PaymentStatus,
  PricingPackage,
  PrivateSettings,
  PublicRoute,
  SiteSettings,
  SupportTicket,
  UserProfile,
} from '../types/klik.ts';

interface AdminPanelProps {
  user: User | null;
  adminToken: string;
  adminEmail: string;
  firebaseOwnerLinked: boolean;
  onLinkFirebaseOwner: () => void;
  onAdminLogout: () => void;
  settings: SiteSettings;
  categories: CatalogItem[];
  packages: PricingPackage[];
  services: CatalogItem[];
  faqs: CatalogItem[];
  testimonials: CatalogItem[];
  onPublicReload: () => Promise<void>;
  onNavigate: (route: PublicRoute) => void;
}

type AdminSection =
  | 'overview'
  | 'customers'
  | 'orders'
  | 'drafts'
  | 'campaigns'
  | 'payments'
  | 'pricing'
  | 'cms'
  | 'support'
  | 'notifications'
  | 'integrations'
  | 'login-settings'
  | 'security'
  | 'settings'
  | 'audit';

const PAGE_SIZE = 20;

export function AdminPanel({
  user,
  adminToken,
  adminEmail,
  firebaseOwnerLinked,
  onLinkFirebaseOwner,
  onAdminLogout,
  settings,
  categories,
  packages,
  services,
  faqs,
  testimonials,
  onPublicReload,
  onNavigate,
}: AdminPanelProps) {
  const actorUid = user?.uid || 'owner-session';
  const actorEmail = adminEmail || user?.email || '';

  const adminFetch = (url: string, init?: RequestInit) => {
    const headers = new Headers(init?.headers || {});
    if (adminToken) headers.set('Authorization', `Bearer ${adminToken}`);
    if (init?.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    return fetch(url, { ...init, headers });
  };

  const [section, setSection] = useState<AdminSection>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [orders, setOrders] = useState<AdOrder[]>([]);
  const [drafts, setDrafts] = useState<AdDraft[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [campaigns, setCampaigns] = useState<CampaignRecord[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [enquiries, setEnquiries] = useState<ContactEnquiry[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [revisions, setRevisions] = useState<CmsRevision[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [privateSettings, setPrivateSettings] = useState<PrivateSettings>({
    otpEnabled: false,
    otpProvider: 'none',
    otpSenderId: '',
    otpExpiryMinutes: 5,
    otpMaxAttempts: 3,
    emailNotificationsEnabled: false,
    emailFromLabel: 'Klik Ads Notifications',
    razorpayEnabled: true,
    razorpayMode: 'test',
    whatsappNotificationsEnabled: false,
  });

  // Filters, search, sort, pagination & inline edit states
  const [customerSearch, setCustomerSearch] = useState('');
  const [customerLimit, setCustomerLimit] = useState(PAGE_SIZE);
  const [orderSearch, setOrderSearch] = useState('');
  const [orderFilter, setOrderFilter] = useState<'all' | OrderStatus>('all');
  const [orderSort, setOrderSort] = useState<'default' | 'budget_desc' | 'budget_asc'>('default');
  const [orderLimit, setOrderLimit] = useState(PAGE_SIZE);
  const [auditLimit, setAuditLimit] = useState(PAGE_SIZE);

  // Notification composer
  const [notifTargetUid, setNotifTargetUid] = useState('');
  const [notifTitle, setNotifTitle] = useState('');
  const [notifBody, setNotifBody] = useState('');
  const [notifType, setNotifType] = useState<AppNotification['type']>('system');

  const [activeOrderEdit, setActiveOrderEdit] = useState<AdOrder | null>(null);
  const [noteInput, setNoteInput] = useState('');
  const [paymentStatusInput, setPaymentStatusInput] = useState<PaymentStatus>('unpaid');

  const [campForm, setCampForm] = useState({
    orderId: '',
    platformCampaignId: '',
    integrationStatus: 'not_connected' as CampaignRecord['integrationStatus'],
    campaignStatus: 'pending_review' as CampaignRecord['campaignStatus'],
    actualSpendInr: 0,
    leadsCount: 0,
    metricsAvailable: false,
    rejectionReason: '',
  });

  const [editingPkgId, setEditingPkgId] = useState<string | null>(null);
  const [pkgForm, setPkgForm] = useState({
    name: '',
    platform: 'meta' as PricingPackage['platform'],
    adBudgetInr: 5000,
    serviceFeeInr: 1499,
    durationDays: 10,
    description: '',
    featuresText: 'Platform setup\nTargeting\nReport',
  });

  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  const runAction = async (fn: () => Promise<void>, successText?: string) => {
    setNotice(null);
    try {
      await fn();
      if (successText) setNotice({ type: 'ok', text: successText });
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Action failed. Check permissions and try again.',
      });
    }
  };

  const loadAll = async () => {
    if (!firebaseOwnerLinked) return;
    setLoading(true);
    try {
      const data = await fetchAdminData();
      setUsers(data.users);
      setOrders(data.orders);
      setDrafts(data.drafts);
      setPayments(data.payments);
      setCampaigns(data.campaigns);
      setTickets(data.tickets);
      setEnquiries(data.enquiries);
      setNotifications(data.notifications);
      setRevisions(data.revisions);
      setAuditLogs(data.auditLogs);
      setPrivateSettings(data.privateSettings);
    } catch (err) {
      console.error('Admin load error:', err);
      setNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed loading admin data from Firestore.',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (firebaseOwnerLinked) {
      void loadAll();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firebaseOwnerLinked]);

  const totalRevenue = payments
    .filter((p) => p.status === 'paid')
    .reduce((sum, p) => sum + (p.totalAmountInr || 0), 0);
  const pendingPaymentsCount = payments.filter((p) => p.status === 'pending' || p.status === 'created').length;
  const activeCampaignsCount = campaigns.filter((c) => c.campaignStatus === 'active').length;
  const completedCampaignsCount = campaigns.filter((c) => c.campaignStatus === 'completed').length;

  const filteredUsers = users.filter(
    (u) =>
      u.displayName.toLowerCase().includes(customerSearch.toLowerCase()) ||
      u.email.toLowerCase().includes(customerSearch.toLowerCase()) ||
      (u.businessName || '').toLowerCase().includes(customerSearch.toLowerCase()),
  );
  const visibleUsers = filteredUsers.slice(0, customerLimit);

  const q = orderSearch.trim().toLowerCase();
  const filteredOrders = orders
    .filter((o) => {
      const matchStatus = orderFilter === 'all' || o.orderStatus === orderFilter;
      const matchQuery =
        !q ||
        o.orderNumber.toLowerCase().includes(q) ||
        o.businessName.toLowerCase().includes(q) ||
        o.customerEmail.toLowerCase().includes(q);
      return matchStatus && matchQuery;
    })
    .sort((a, b) => {
      if (orderSort === 'budget_desc') return b.adBudgetInr - a.adBudgetInr;
      if (orderSort === 'budget_asc') return a.adBudgetInr - b.adBudgetInr;
      return 0;
    });
  const visibleOrders = filteredOrders.slice(0, orderLimit);
  const visibleAuditLogs = auditLogs.slice(0, auditLimit);

  const navItems: { id: AdminSection; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'customers', label: 'Customers', icon: Users },
    { id: 'orders', label: 'Orders', icon: ShoppingBag },
    { id: 'drafts', label: `Saved Drafts (${drafts.length})`, icon: BookmarkCheck },
    { id: 'campaigns', label: 'Campaigns', icon: Rocket },
    { id: 'payments', label: 'Payments', icon: Receipt },
    { id: 'pricing', label: 'Pricing Plans', icon: Tag },
    { id: 'cms', label: 'Website CMS', icon: Globe },
    { id: 'support', label: 'Support & Enquiries', icon: MessageSquare },
    { id: 'notifications', label: 'Notifications', icon: Bell },
    { id: 'integrations', label: 'API Integrations', icon: Plug },
    { id: 'login-settings', label: 'Login Settings', icon: Lock },
    { id: 'security', label: 'Admin Security', icon: ShieldCheck },
    { id: 'settings', label: 'Admin Settings', icon: Settings },
    { id: 'audit', label: 'Audit Logs', icon: ShieldAlert },
  ];

  const handleSeedCms = async () => {
    await runAction(async () => {
      await seedInitialCmsCollections(actorUid, actorEmail);
      await onPublicReload();
    }, 'Default website settings, categories, services, packages, FAQs, and testimonials initialized in Firestore.');
  };

  const handleSyncPlatform = async (order: AdOrder) => {
    setNotice(null);
    try {
      const res = await adminFetch('/api/admin/campaigns/sync', {
        method: 'POST',
        body: JSON.stringify({
          platform: order.platform,
          orderNumber: order.orderNumber,
          campaignName: `${order.businessName} - ${order.orderNumber}`,
          objective: order.objective,
          dailyBudgetInr: Math.max(100, Math.round(order.adBudgetInr / Math.max(1, order.durationDays))),
          headline: order.adHeadline,
          description: order.adDescription || '',
        }),
      });
      const json = await res.json();
      setNotice({
        type: res.ok && json.ok !== false ? 'ok' : 'err',
        text: json.message || json.error || 'Sync checked.',
      });
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to contact integration service.',
      });
    }
  };

  const resetPkgForm = () => {
    setEditingPkgId(null);
    setPkgForm({
      name: '',
      platform: 'meta',
      adBudgetInr: 5000,
      serviceFeeInr: 1499,
      durationDays: 10,
      description: '',
      featuresText: 'Platform setup\nTargeting\nReport',
    });
  };

  return (
    <div className="min-h-[calc(100vh-72px)] bg-[#F1F6FE] flex">
      {/* Sidebar */}
      <aside
        className={`${
          sidebarOpen ? 'fixed inset-y-0 left-0 z-50 flex' : 'hidden lg:flex'
        } w-[250px] shrink-0 bg-[#071940] text-white flex-col`}
      >
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
          <div>
            <div className="text-sm font-extrabold tracking-tight">Klik Ads Admin</div>
            <div className="text-[11px] text-blue-200 truncate max-w-[175px]">{actorEmail}</div>
          </div>
          <button type="button" onClick={() => setSidebarOpen(false)} className="lg:hidden text-blue-200">
            <X className="h-5 w-5" />
          </button>
        </div>
        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSection(item.id);
                  setSidebarOpen(false);
                }}
                className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  active ? 'bg-[#0B5CFF] text-white shadow-md' : 'text-blue-100 hover:bg-white/10'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </button>
            );
          })}
        </nav>
        <div className="p-3 border-t border-white/10 space-y-2">
          <button
            type="button"
            onClick={handleSeedCms}
            className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-bold cursor-pointer"
          >
            <Database className="h-3.5 w-3.5" />
            Init Default CMS Data
          </button>
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="w-full py-2 px-3 rounded-lg border border-white/20 text-[11px] font-semibold text-blue-100 hover:text-white cursor-pointer"
          >
            ← View Public Site
          </button>
          <button
            type="button"
            onClick={onAdminLogout}
            className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 border border-rose-300/20 text-[11px] font-bold text-rose-100 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Admin Logout
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 p-4 lg:p-7 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg bg-white border border-[#D7E5FB] text-[#0B1E4B]"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#0B1E4B]">
              {navItems.find((n) => n.id === section)?.label}
            </h1>
          </div>
          {section !== 'integrations' && (
            <button
              type="button"
              onClick={loadAll}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-[#D7E5FB] text-xs font-bold text-[#0B1E4B] hover:bg-[#EAF3FF] cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh Data
            </button>
          )}
        </div>

        {!firebaseOwnerLinked && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-700" />
              <span>
                <strong>Database Session Required for CMS &amp; Orders:</strong> Your Owner Admin password session is active for Server Security, Login Settings, and API Integrations. Link your authorized owner Google account to read/write Firestore records.
              </span>
            </div>
            <button
              type="button"
              onClick={onLinkFirebaseOwner}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0B1E4B] text-white font-bold text-xs cursor-pointer shrink-0"
            >
              <Link2 className="h-3.5 w-3.5" />
              Link Owner Google
            </button>
          </div>
        )}

        {notice && (
          <div
            className={`rounded-xl px-4 py-3 text-xs font-semibold border flex items-start justify-between gap-3 ${
              notice.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            <div className="flex items-start gap-2">
              {notice.type === 'ok' ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              )}
              <span>{notice.text}</span>
            </div>
            <button type="button" onClick={() => setNotice(null)} className="font-bold cursor-pointer">×</button>
          </div>
        )}

        {section === 'overview' && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5">
              {[
                { label: 'Total Customers', value: users.length },
                { label: 'Total Orders', value: orders.length },
                { label: 'Saved Drafts', value: drafts.length },
                { label: 'Verified Revenue', value: formatInr(totalRevenue) },
                { label: 'Pending Payments', value: pendingPaymentsCount },
                { label: 'Active Campaigns', value: activeCampaignsCount },
              ].map((k) => (
                <div key={k.label} className="klik-card-frame rounded-2xl p-4">
                  <div className="text-[11px] font-semibold text-[#52658A]">{k.label}</div>
                  <div className="text-xl font-extrabold text-[#0B1E4B] mt-1 tabular-nums">{k.value}</div>
                </div>
              ))}
            </div>
            <div className="klik-card-frame rounded-2xl p-5">
              <div className="text-xs font-extrabold text-[#0B1E4B] mb-2">Live Order &amp; Campaign Breakdown</div>
              {(() => {
                const stats = [
                  { label: 'Customers', val: users.length, fill: '#0B1E4B' },
                  { label: 'Drafts', val: drafts.length, fill: '#64748B' },
                  { label: 'Orders', val: orders.length, fill: '#0B5CFF' },
                  { label: 'Pending', val: pendingPaymentsCount, fill: '#D97706' },
                  { label: 'Active', val: activeCampaignsCount, fill: '#12A150' },
                  { label: 'Done', val: completedCampaignsCount, fill: '#1D78FF' },
                ];
                const top = Math.max(1, ...stats.map((s) => s.val));
                return (
                  <svg viewBox="0 0 600 110" className="w-full h-28" role="img" aria-label="Live platform totals chart">
                    {stats.map((s, idx) => {
                      const w = 64;
                      const gap = 36;
                      const x = 18 + idx * (w + gap);
                      const h = Math.round((s.val / top) * 68);
                      return (
                        <g key={s.label}>
                          <rect x={x} y={14} width={w} height={68} rx={8} fill="#F1F6FE" />
                          <rect x={x} y={82 - h} width={w} height={h} rx={8} fill={s.fill} />
                          <text x={x + w / 2} y={Math.max(11, 78 - h)} textAnchor="middle" fontSize="11" fill="#0B1E4B" fontWeight="700">{s.val}</text>
                          <text x={x + w / 2} y={100} textAnchor="middle" fontSize="10" fill="#52658A" fontWeight="600">{s.label}</text>
                        </g>
                      );
                    })}
                  </svg>
                );
              })()}
            </div>
            <div className="klik-card-frame rounded-2xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#DCEAFE] font-extrabold text-sm text-[#0B1E4B]">
                Recent Orders
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-[#F4F8FF] text-xs font-bold text-[#425882]">
                    <tr>
                      <th className="px-4 py-2.5">Order</th>
                      <th className="px-4 py-2.5">Business</th>
                      <th className="px-4 py-2.5">Platform</th>
                      <th className="px-4 py-2.5 text-right">Total</th>
                      <th className="px-4 py-2.5">Payment</th>
                      <th className="px-4 py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEF3FC]">
                    {orders.slice(0, 8).map((o) => (
                      <tr key={o.id}>
                        <td className="px-4 py-2.5 font-mono text-xs font-semibold">{o.orderNumber}</td>
                        <td className="px-4 py-2.5 font-bold text-[#0B1E4B]">{o.businessName}</td>
                        <td className="px-4 py-2.5 uppercase text-xs font-semibold">{o.platform}</td>
                        <td className="px-4 py-2.5 text-right font-bold tabular-nums">{formatInr(o.totalAmountInr)}</td>
                        <td className="px-4 py-2.5"><StatusTag status={o.paymentStatus} /></td>
                        <td className="px-4 py-2.5"><StatusTag status={o.orderStatus} /></td>
                      </tr>
                    ))}
                    {orders.length === 0 && (
                      <tr><td colSpan={6} className="px-4 py-8 text-center text-xs text-[#52658A]">No orders submitted yet.</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {section === 'customers' && (
          <div className="space-y-4">
            <input
              value={customerSearch}
              onChange={(e) => {
                setCustomerSearch(e.target.value);
                setCustomerLimit(PAGE_SIZE);
              }}
              placeholder="Search customers by name, business, or email..."
              className="w-full max-w-md px-4 py-2.5 rounded-xl bg-white border border-[#C6DAF9] text-sm"
            />
            <div className="klik-card-frame rounded-2xl overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#F4F8FF] border-b border-[#DCEAFE] text-xs font-bold text-[#425882]">
                  <tr>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Business</th>
                    <th className="px-4 py-3">Phone</th>
                    <th className="px-4 py-3">Orders</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF3FC]">
                  {visibleUsers.map((u) => (
                    <tr key={u.uid}>
                      <td className="px-4 py-3">
                        <div className="font-bold text-[#0B1E4B]">{u.displayName}</div>
                        <div className="text-xs text-[#52658A]">{u.email}</div>
                      </td>
                      <td className="px-4 py-3 text-xs">{u.businessName || '—'}</td>
                      <td className="px-4 py-3 text-xs tabular-nums">{u.phone || '—'}</td>
                      <td className="px-4 py-3 font-bold tabular-nums">{orders.filter((o) => o.userId === u.uid).length}</td>
                      <td className="px-4 py-3"><StatusTag status={u.status} /></td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            void runAction(async () => {
                              await adminUpdateUser(u.uid, { status: u.status === 'active' ? 'blocked' : 'active' }, actorUid, actorEmail);
                              await loadAll();
                            }, `Customer status updated.`)
                          }
                          className="text-xs font-bold text-[#0B5CFF] hover:underline cursor-pointer"
                        >
                          {u.status === 'active' ? 'Block' : 'Unblock'}
                        </button>
                      </td>
                    </tr>
                  ))}
                  {visibleUsers.length === 0 && (
                    <tr><td colSpan={6} className="px-4 py-8 text-center text-xs text-[#52658A]">No customers found.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
            {filteredUsers.length > customerLimit && (
              <div className="text-center">
                <button
                  type="button"
                  onClick={() => setCustomerLimit((n) => n + PAGE_SIZE)}
                  className="px-4 py-2 rounded-lg bg-white border border-[#D7E5FB] text-xs font-bold text-[#0B5CFF] hover:bg-[#EAF3FF] cursor-pointer"
                >
                  Show more customers ({filteredUsers.length - customerLimit} remaining)
                </button>
              </div>
            )}
          </div>
        )}

        {section === 'orders' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
              <input
                value={orderSearch}
                onChange={(e) => {
                  setOrderSearch(e.target.value);
                  setOrderLimit(PAGE_SIZE);
                }}
                placeholder="Search orders by ID, business, or email..."
                className="w-full max-w-md px-4 py-2 rounded-xl bg-white border border-[#C6DAF9] text-xs"
              />
              <div className="flex flex-wrap items-center gap-1.5">
                <select
                  value={orderSort}
                  onChange={(e) => setOrderSort(e.target.value as 'default' | 'budget_desc' | 'budget_asc')}
                  className="px-2.5 py-1.5 rounded-lg border border-[#D7E5FB] bg-white text-xs font-semibold text-[#0B1E4B]"
                >
                  <option value="default">Sort: Default</option>
                  <option value="budget_desc">Budget: High → Low</option>
                  <option value="budget_asc">Budget: Low → High</option>
                </select>
                {(['all', 'pending_payment', 'under_review', 'approved', 'campaign_created', 'active', 'rejected', 'completed'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => {
                      setOrderFilter(st);
                      setOrderLimit(PAGE_SIZE);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                      orderFilter === st ? 'bg-[#0B5CFF] text-white' : 'bg-white border border-[#D7E5FB] text-[#2B406A]'
                    }`}
                  >
                    {st.replace(/_/g, ' ')}
                  </button>
                ))}
              </div>
            </div>
            <div className="klik-card-frame rounded-2xl overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#F4F8FF] border-b border-[#DCEAFE] text-xs font-bold text-[#425882]">
                  <tr>
                    <th className="px-4 py-3">Order ID</th>
                    <th className="px-4 py-3">Customer / Business</th>
                    <th className="px-4 py-3">Platform</th>
                    <th className="px-4 py-3 text-right">Budget</th>
                    <th className="px-4 py-3">Payment</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Manage</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF3FC]">
                  {visibleOrders.map((o) => (
                    <tr key={o.id}>
                      <td className="px-4 py-3 font-mono text-xs font-semibold">{o.orderNumber}</td>
                      <td className="px-4 py-3">
                        <div className="font-bold text-[#0B1E4B]">{o.businessName}</div>
                        <div className="text-xs text-[#52658A]">{o.customerEmail}</div>
                      </td>
                      <td className="px-4 py-3"><PlatformEmblem platform={o.platform} className="h-6 w-6" /></td>
                      <td className="px-4 py-3 text-right font-bold tabular-nums">{formatInr(o.adBudgetInr)}</td>
                      <td className="px-4 py-3"><StatusTag status={o.paymentStatus} /></td>
                      <td className="px-4 py-3"><StatusTag status={o.orderStatus} /></td>
                      <td className="px-4 py-3 text-right whitespace-nowrap space-x-2">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveOrderEdit(o);
                            setNoteInput(o.adminNotes || '');
                            setPaymentStatusInput(o.paymentStatus);
                          }}
                          className="text-xs font-bold text-[#0B5CFF] hover:underline cursor-pointer"
                        >
                          Manage
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleSyncPlatform(o)}
                          className="text-xs font-semibold text-[#425882] hover:text-[#0B1E4B] cursor-pointer"
                        >
                          Check API
                        </button>
                      </td>
                    </tr>
                  ))}
                  {visibleOrders.length === 0 && (
                    <tr><td colSpan={7} className="px-4 py-8 text-center text-xs text-[#52658A]">No matching orders found.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
            {filteredOrders.length > orderLimit && (
              <div className="text-center">
                <button
                  type="button"
                  onClick={() => setOrderLimit((n) => n + PAGE_SIZE)}
                  className="px-4 py-2 rounded-lg bg-white border border-[#D7E5FB] text-xs font-bold text-[#0B5CFF] hover:bg-[#EAF3FF] cursor-pointer"
                >
                  Show more orders ({filteredOrders.length - orderLimit} remaining)
                </button>
              </div>
            )}
          </div>
        )}

        {section === 'drafts' && (
          <div className="klik-card-frame rounded-2xl overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F4F8FF] border-b border-[#DCEAFE] text-xs font-bold text-[#425882]">
                <tr>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Business</th>
                  <th className="px-4 py-3">Platform</th>
                  <th className="px-4 py-3 text-right">Budget</th>
                  <th className="px-4 py-3">Saved Step</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF3FC]">
                {drafts.map((d) => (
                  <tr key={d.id}>
                    <td className="px-4 py-3 text-xs text-[#52658A]">{d.customerEmail || d.userId}</td>
                    <td className="px-4 py-3 font-bold text-[#0B1E4B]">{d.businessName || 'Untitled Draft'}</td>
                    <td className="px-4 py-3 uppercase text-xs font-semibold">{d.platform}</td>
                    <td className="px-4 py-3 text-right font-bold tabular-nums">{formatInr(d.adBudgetInr || 0)}</td>
                    <td className="px-4 py-3 text-xs tabular-nums">Step {d.currentStep} / 8</td>
                    <td className="px-4 py-3"><StatusTag status={d.status} /></td>
                  </tr>
                ))}
                {drafts.length === 0 && (
                  <tr><td colSpan={6} className="px-4 py-8 text-center text-xs text-[#52658A]">No saved customer drafts yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {section === 'campaigns' && (
          <div className="space-y-5">
            <div className="klik-card-frame rounded-2xl p-5 space-y-3">
              <h2 className="font-extrabold text-[#0B1E4B]">Create / Update Campaign Record</h2>
              <p className="text-xs text-[#52658A]">
                Manual admin fallback whenever API access is awaiting platform approval. Never set status to Active until confirmed on the ad platform.
              </p>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <select value={campForm.orderId} onChange={(e) => setCampForm({ ...campForm, orderId: e.target.value })} className="px-3 py-2 rounded-lg border border-[#C6DAF9] bg-white">
                  <option value="">Select Order...</option>
                  {orders.map((o) => <option key={o.id} value={o.id}>{o.orderNumber} — {o.businessName}</option>)}
                </select>
                <input value={campForm.platformCampaignId} onChange={(e) => setCampForm({ ...campForm, platformCampaignId: e.target.value })} placeholder="Platform Campaign ID" className="px-3 py-2 rounded-lg border border-[#C6DAF9]" />
                <select value={campForm.integrationStatus} onChange={(e) => setCampForm({ ...campForm, integrationStatus: e.target.value as CampaignRecord['integrationStatus'] })} className="px-3 py-2 rounded-lg border border-[#C6DAF9] bg-white">
                  <option value="not_connected">Not Connected</option>
                  <option value="pending_authorization">Pending Authorization</option>
                  <option value="connected">Connected</option>
                  <option value="api_error">API Error</option>
                  <option value="campaign_created">Campaign Created</option>
                  <option value="campaign_active">Campaign Active</option>
                </select>
                <select value={campForm.campaignStatus} onChange={(e) => setCampForm({ ...campForm, campaignStatus: e.target.value as CampaignRecord['campaignStatus'] })} className="px-3 py-2 rounded-lg border border-[#C6DAF9] bg-white">
                  <option value="draft">Draft</option>
                  <option value="pending_review">Pending Review</option>
                  <option value="created">Created</option>
                  <option value="active">Active</option>
                  <option value="paused">Paused</option>
                  <option value="rejected">Rejected</option>
                  <option value="completed">Completed</option>
                </select>
                <input type="number" value={campForm.actualSpendInr} onChange={(e) => setCampForm({ ...campForm, actualSpendInr: Number(e.target.value) })} placeholder="Actual Spend (INR)" className="px-3 py-2 rounded-lg border border-[#C6DAF9] tabular-nums" />
                <input type="number" value={campForm.leadsCount} onChange={(e) => setCampForm({ ...campForm, leadsCount: Number(e.target.value) })} placeholder="Leads Count" className="px-3 py-2 rounded-lg border border-[#C6DAF9] tabular-nums" />
                <input value={campForm.rejectionReason} onChange={(e) => setCampForm({ ...campForm, rejectionReason: e.target.value })} placeholder="Rejection / Policy Note (optional)" className="md:col-span-3 px-3 py-2 rounded-lg border border-[#C6DAF9]" />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 text-xs font-bold">
                  <input type="checkbox" checked={campForm.metricsAvailable} onChange={(e) => setCampForm({ ...campForm, metricsAvailable: e.target.checked })} className="accent-[#0B5CFF]" />
                  Verified platform metrics available
                </label>
                <button
                  type="button"
                  onClick={() =>
                    void runAction(async () => {
                      const ord = orders.find((o) => o.id === campForm.orderId);
                      if (!ord) throw new Error('Please select an order first.');
                      const existing = campaigns.find((c) => c.orderId === ord.id);
                      await adminUpsertCampaign({
                        orderId: ord.id,
                        orderNumber: ord.orderNumber,
                        userId: ord.userId,
                        businessName: ord.businessName,
                        platform: ord.platform,
                        platformCampaignId: campForm.platformCampaignId,
                        integrationStatus: campForm.integrationStatus,
                        campaignStatus: campForm.campaignStatus,
                        budgetInr: ord.adBudgetInr,
                        actualSpendInr: campForm.actualSpendInr,
                        leadsCount: campForm.leadsCount,
                        metricsAvailable: campForm.metricsAvailable,
                        rejectionReason: campForm.rejectionReason,
                      }, existing?.id || null, actorUid, actorEmail);
                      await loadAll();
                    }, 'Campaign record saved.')
                  }
                  className="klik-btn-primary px-5 py-2 rounded-lg text-white text-xs font-bold cursor-pointer"
                >
                  Save Campaign
                </button>
              </div>
            </div>

            <div className="klik-card-frame rounded-2xl overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#F4F8FF] border-b border-[#DCEAFE] text-xs font-bold text-[#425882]">
                  <tr>
                    <th className="px-4 py-3">Order</th>
                    <th className="px-4 py-3">Platform ID</th>
                    <th className="px-4 py-3">Integration</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Budget</th>
                    <th className="px-4 py-3 text-right">Spend</th>
                    <th className="px-4 py-3 text-right">Edit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF3FC]">
                  {campaigns.map((c) => (
                    <tr key={c.id}>
                      <td className="px-4 py-3 font-mono text-xs font-semibold">{c.orderNumber}</td>
                      <td className="px-4 py-3 font-mono text-xs">{c.platformCampaignId || 'Manual pending'}</td>
                      <td className="px-4 py-3"><StatusTag status={c.integrationStatus} /></td>
                      <td className="px-4 py-3"><StatusTag status={c.campaignStatus} /></td>
                      <td className="px-4 py-3 text-right tabular-nums">{formatInr(c.budgetInr)}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{c.metricsAvailable ? formatInr(c.actualSpendInr || 0) : '—'}</td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            setCampForm({
                              orderId: c.orderId,
                              platformCampaignId: c.platformCampaignId || '',
                              integrationStatus: c.integrationStatus,
                              campaignStatus: c.campaignStatus,
                              actualSpendInr: c.actualSpendInr || 0,
                              leadsCount: c.leadsCount || 0,
                              metricsAvailable: Boolean(c.metricsAvailable),
                              rejectionReason: c.rejectionReason || '',
                            })
                          }
                          className="text-xs font-bold text-[#0B5CFF] hover:underline cursor-pointer"
                        >
                          Edit
                        </button>
                      </td>
                    </tr>
                  ))}
                  {campaigns.length === 0 && (
                    <tr><td colSpan={7} className="px-4 py-8 text-center text-xs text-[#52658A]">No campaign records created yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {section === 'payments' && (
          <div className="klik-card-frame rounded-2xl overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F4F8FF] border-b border-[#DCEAFE] text-xs font-bold text-[#425882]">
                <tr>
                  <th className="px-4 py-3">Order</th>
                  <th className="px-4 py-3 text-right">Ad Budget</th>
                  <th className="px-4 py-3 text-right">Fee</th>
                  <th className="px-4 py-3 text-right">GST</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF3FC]">
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-3 font-mono text-xs font-semibold">{p.orderNumber}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{formatInr(p.adBudgetInr)}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{formatInr(p.serviceFeeInr)}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{formatInr(p.taxInr)}</td>
                    <td className="px-4 py-3 text-right font-bold tabular-nums">{formatInr(p.totalAmountInr)}</td>
                    <td className="px-4 py-3"><StatusTag status={p.status} /></td>
                    <td className="px-4 py-3 text-right whitespace-nowrap space-x-2">
                      <button
                        type="button"
                        onClick={() =>
                          void runAction(async () => {
                            await adminMarkPaymentStatus(p.id, p.orderId, 'paid', 0, actorUid, actorEmail);
                            await loadAll();
                          }, `Payment ${p.orderNumber} marked paid.`)
                        }
                        className="text-xs font-bold text-emerald-700 hover:underline cursor-pointer"
                      >
                        Mark Paid
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void runAction(async () => {
                            await adminMarkPaymentStatus(p.id, p.orderId, 'refunded', p.totalAmountInr, actorUid, actorEmail);
                            await loadAll();
                          }, `Payment ${p.orderNumber} marked refunded.`)
                        }
                        className="text-xs font-bold text-rose-700 hover:underline cursor-pointer"
                      >
                        Refund
                      </button>
                    </td>
                  </tr>
                ))}
                {payments.length === 0 && (
                  <tr><td colSpan={7} className="px-4 py-8 text-center text-xs text-[#52658A]">No payments recorded yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {section === 'pricing' && (
          <div className="space-y-4">
            <div className="klik-card-frame rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-extrabold text-[#0B1E4B]">
                  {editingPkgId ? 'Edit Pricing Package' : 'Add Pricing Package'}
                </h2>
                {editingPkgId && (
                  <button type="button" onClick={resetPkgForm} className="text-xs font-bold text-[#52658A] hover:underline cursor-pointer">
                    Cancel Edit
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-5 gap-3 text-xs">
                <input value={pkgForm.name} onChange={(e) => setPkgForm({ ...pkgForm, name: e.target.value })} placeholder="Package Name" className="px-3 py-2 rounded-lg border border-[#C6DAF9]" />
                <select value={pkgForm.platform} onChange={(e) => setPkgForm({ ...pkgForm, platform: e.target.value as PricingPackage['platform'] })} className="px-3 py-2 rounded-lg border border-[#C6DAF9] bg-white">
                  <option value="meta">Meta</option>
                  <option value="google">Google</option>
                  <option value="youtube">YouTube</option>
                  <option value="multi">Multi-Channel</option>
                </select>
                <input type="number" value={pkgForm.adBudgetInr} onChange={(e) => setPkgForm({ ...pkgForm, adBudgetInr: Number(e.target.value) })} placeholder="Ad Budget" className="px-3 py-2 rounded-lg border border-[#C6DAF9] tabular-nums" />
                <input type="number" value={pkgForm.serviceFeeInr} onChange={(e) => setPkgForm({ ...pkgForm, serviceFeeInr: Number(e.target.value) })} placeholder="Service Fee" className="px-3 py-2 rounded-lg border border-[#C6DAF9] tabular-nums" />
                <input type="number" value={pkgForm.durationDays} onChange={(e) => setPkgForm({ ...pkgForm, durationDays: Number(e.target.value) })} placeholder="Days" className="px-3 py-2 rounded-lg border border-[#C6DAF9] tabular-nums" />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <input value={pkgForm.description} onChange={(e) => setPkgForm({ ...pkgForm, description: e.target.value })} placeholder="Short description" className="px-3 py-2 rounded-lg border border-[#C6DAF9]" />
                <textarea rows={2} value={pkgForm.featuresText} onChange={(e) => setPkgForm({ ...pkgForm, featuresText: e.target.value })} placeholder="One feature per line" className="px-3 py-2 rounded-lg border border-[#C6DAF9]" />
              </div>
              <button
                type="button"
                onClick={() =>
                  void runAction(async () => {
                    if (!pkgForm.name.trim()) throw new Error('Package name is required.');
                    const existing = editingPkgId ? packages.find((x) => x.id === editingPkgId) : undefined;
                    await adminSavePackage({
                      id: editingPkgId || `pkg-${Date.now()}`,
                      name: pkgForm.name.trim(),
                      platform: pkgForm.platform,
                      description: pkgForm.description,
                      adBudgetInr: pkgForm.adBudgetInr,
                      serviceFeeInr: pkgForm.serviceFeeInr,
                      durationDays: pkgForm.durationDays,
                      features: pkgForm.featuresText.split('\n').map((l) => l.trim()).filter(Boolean),
                      enabled: existing ? existing.enabled : true,
                      featured: existing?.featured,
                      sortOrder: existing ? existing.sortOrder : packages.length + 1,
                    }, actorUid, actorEmail);
                    resetPkgForm();
                    await onPublicReload();
                  }, editingPkgId ? 'Pricing package updated.' : 'Pricing package added.')
                }
                className="klik-btn-primary px-4 py-2 rounded-lg text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" /> {editingPkgId ? 'Save Changes' : 'Add Package'}
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {packages.map((p) => (
                <div key={p.id} className="klik-card-frame rounded-2xl p-4 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-bold text-[#0B1E4B]">
                      {p.name} <span className="text-xs font-medium text-[#52658A] uppercase">· {p.platform}</span>
                    </div>
                    <div className="text-xs text-[#52658A] tabular-nums">
                      Budget {formatInr(p.adBudgetInr)} · Fee {formatInr(p.serviceFeeInr)} · {p.durationDays} days
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingPkgId(p.id);
                        setPkgForm({
                          name: p.name,
                          platform: p.platform,
                          adBudgetInr: p.adBudgetInr,
                          serviceFeeInr: p.serviceFeeInr,
                          durationDays: p.durationDays,
                          description: p.description || '',
                          featuresText: p.features.join('\n'),
                        });
                      }}
                      className="p-1.5 rounded-lg text-[#0B5CFF] hover:bg-[#EAF3FF] cursor-pointer"
                      title="Edit package"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void runAction(async () => {
                          await adminSavePackage({ ...p, enabled: !p.enabled }, actorUid, actorEmail);
                          await onPublicReload();
                        }, `Package "${p.name}" ${p.enabled ? 'disabled' : 'enabled'}.`)
                      }
                      className="text-xs font-bold text-[#0B5CFF] cursor-pointer"
                    >
                      {p.enabled ? 'Disable' : 'Enable'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void runAction(async () => {
                          await adminDeletePackage(p.id, actorUid, actorEmail);
                          await onPublicReload();
                        }, 'Package deleted.')
                      }
                      className="text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {section === 'cms' && (
          <AdminCmsEditor
            settings={settings}
            categories={categories}
            services={services}
            faqs={faqs}
            testimonials={testimonials}
            revisions={revisions}
            onSaveSettings={async (next, mode, revisionLabel) => {
              await savePublicSiteSettings(next, actorUid, actorEmail, mode, revisionLabel);
              if (mode === 'publish') {
                await onPublicReload();
                await loadAll();
              }
            }}
            onLoadDraft={loadSiteDraft}
            onSaveCatalog={async (col, item) => {
              await adminSaveCatalogItem(col, item, actorUid, actorEmail);
              await onPublicReload();
            }}
            onDeleteCatalog={async (col, id) => {
              await adminDeleteCatalogItem(col, id, actorUid, actorEmail);
              await onPublicReload();
            }}
          />
        )}

        {section === 'support' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="space-y-3">
              <h2 className="font-extrabold text-[#0B1E4B]">Customer Tickets</h2>
              {tickets.map((t) => (
                <div key={t.id} className="klik-card-frame rounded-2xl p-4 space-y-2 text-xs">
                  <div className="flex justify-between gap-2">
                    <strong className="text-sm text-[#0B1E4B]">{t.subject}</strong>
                    <StatusTag status={t.status} />
                  </div>
                  <div className="text-[#52658A]">{t.customerEmail} {t.orderNumber ? `· ${t.orderNumber}` : ''}</div>
                  <p className="text-[#2B406A]">{t.message}</p>
                  <input
                    value={replyDrafts[t.id] ?? t.adminReply ?? ''}
                    onChange={(e) => setReplyDrafts({ ...replyDrafts, [t.id]: e.target.value })}
                    placeholder="Type reply to customer..."
                    className="w-full px-3 py-2 rounded-lg border border-[#C6DAF9] text-xs"
                  />
                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        void runAction(async () => {
                          await adminUpdateTicket(
                            t.id,
                            'in_progress',
                            replyDrafts[t.id] || 'Our team is reviewing your request.',
                            actorUid,
                            actorEmail,
                          );
                          await loadAll();
                        }, 'Ticket marked In Progress.')
                      }
                      className="px-3 py-1 rounded-lg bg-blue-50 text-[#0B5CFF] font-bold cursor-pointer"
                    >
                      Mark In Progress
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void runAction(async () => {
                          await adminUpdateTicket(
                            t.id,
                            'resolved',
                            replyDrafts[t.id] || 'Resolved by Klik Ads support.',
                            actorUid,
                            actorEmail,
                          );
                          await loadAll();
                        }, 'Ticket resolved.')
                      }
                      className="px-3 py-1 rounded-lg bg-emerald-50 text-emerald-700 font-bold cursor-pointer"
                    >
                      Resolve
                    </button>
                  </div>
                </div>
              ))}
              {tickets.length === 0 && <div className="klik-card-frame rounded-2xl p-6 text-xs text-[#52658A]">No support tickets.</div>}
            </div>
            <div className="space-y-3">
              <h2 className="font-extrabold text-[#0B1E4B]">Contact Enquiries</h2>
              {enquiries.map((e) => (
                <div key={e.id} className="klik-card-frame rounded-2xl p-4 space-y-2 text-xs">
                  <div className="flex justify-between gap-2">
                    <strong className="text-sm text-[#0B1E4B]">{e.name}</strong>
                    <StatusTag status={e.status} />
                  </div>
                  <div className="text-[#52658A]">{e.email} {e.phone ? `· ${e.phone}` : ''}</div>
                  <p className="text-[#2B406A]">{e.message}</p>
                  <button
                    type="button"
                    onClick={() =>
                      void runAction(async () => {
                        await adminUpdateEnquiryStatus(e.id, 'contacted', actorUid, actorEmail);
                        await loadAll();
                      }, 'Enquiry marked contacted.')
                    }
                    className="px-3 py-1 rounded-lg bg-[#EAF3FF] text-[#0B5CFF] font-bold cursor-pointer"
                  >
                    Mark Contacted
                  </button>
                </div>
              ))}
              {enquiries.length === 0 && <div className="klik-card-frame rounded-2xl p-6 text-xs text-[#52658A]">No contact enquiries yet.</div>}
            </div>
          </div>
        )}

        {section === 'notifications' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-5 klik-card-frame rounded-2xl p-5 space-y-3 text-xs h-fit">
              <h2 className="font-extrabold text-sm text-[#0B1E4B]">Send Customer Notification</h2>
              <select value={notifTargetUid} onChange={(e) => setNotifTargetUid(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-[#C6DAF9] bg-white">
                <option value="">Select Customer...</option>
                {users.map((u) => (
                  <option key={u.uid} value={u.uid}>{u.displayName} ({u.email})</option>
                ))}
              </select>
              <select value={notifType} onChange={(e) => setNotifType(e.target.value as AppNotification['type'])} className="w-full px-3 py-2 rounded-lg border border-[#C6DAF9] bg-white">
                <option value="system">System Update</option>
                <option value="order">Order Update</option>
                <option value="campaign">Campaign Update</option>
                <option value="payment">Payment Update</option>
                <option value="support">Support Reply</option>
              </select>
              <input value={notifTitle} onChange={(e) => setNotifTitle(e.target.value)} placeholder="Notification title" className="w-full px-3 py-2 rounded-lg border border-[#C6DAF9]" />
              <textarea rows={3} value={notifBody} onChange={(e) => setNotifBody(e.target.value)} placeholder="Message..." className="w-full px-3 py-2 rounded-lg border border-[#C6DAF9]" />
              <button
                type="button"
                onClick={() =>
                  void runAction(async () => {
                    if (!notifTargetUid || !notifTitle.trim() || !notifBody.trim()) throw new Error('Select a customer and enter title + message.');
                    await adminSendNotification(notifTargetUid, notifTitle.trim(), notifBody.trim(), notifType, actorUid, actorEmail);
                    setNotifTitle('');
                    setNotifBody('');
                    await loadAll();
                  }, 'Notification sent to customer.')
                }
                className="klik-btn-primary px-4 py-2 rounded-lg text-white font-bold cursor-pointer"
              >
                Send Notification
              </button>
            </div>
            <div className="lg:col-span-7 klik-card-frame rounded-2xl divide-y divide-[#EEF3FC]">
              {notifications.slice(0, 30).map((n) => (
                <div key={n.id} className="px-4 py-3 text-xs">
                  <div className="font-bold text-[#0B1E4B]">{n.title}</div>
                  <div className="text-[#52658A]">{n.message}</div>
                </div>
              ))}
              {notifications.length === 0 && <div className="p-8 text-center text-xs text-[#52658A]">No notifications sent yet.</div>}
            </div>
          </div>
        )}

        {section === 'integrations' && (
          <AdminIntegrationsCenter actorUid={actorUid} actorEmail={actorEmail} adminFetchFn={adminFetch} />
        )}

        {section === 'login-settings' && (
          <AdminLoginSettingsView
            adminFetch={adminFetch}
            onSyncPublicFlags={async (flags) => {
              if (!firebaseOwnerLinked) return;
              await savePublicSiteSettings({ ...settings, ...flags }, actorUid, actorEmail, 'publish', 'Updated Login Policy Flags');
              await onPublicReload();
            }}
            onOpenIntegrations={() => setSection('integrations')}
          />
        )}

        {section === 'security' && (
          <AdminSecurityView
            adminFetch={adminFetch}
            adminEmail={actorEmail}
            firebaseOwnerLinked={firebaseOwnerLinked}
            onLinkFirebaseOwner={onLinkFirebaseOwner}
          />
        )}

        {section === 'settings' && (
          <AdminSettingsView
            settings={settings}
            privateSettings={privateSettings}
            onSavePublic={async (next) => {
              await savePublicSiteSettings(next, actorUid, actorEmail, 'publish', 'Admin Settings Update');
              await onPublicReload();
            }}
            onSavePrivate={async (next) => {
              await savePrivateSettings(next, actorUid, actorEmail);
              setPrivateSettings(next);
            }}
            onOpenIntegrations={() => setSection('integrations')}
          />
        )}

        {section === 'audit' && (
          <div className="space-y-4">
            <div className="klik-card-frame rounded-2xl overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-[#F4F8FF] border-b border-[#DCEAFE] font-bold text-[#425882]">
                  <tr>
                    <th className="px-4 py-3">Actor</th>
                    <th className="px-4 py-3">Action</th>
                    <th className="px-4 py-3">Target</th>
                    <th className="px-4 py-3">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF3FC]">
                  {visibleAuditLogs.map((l) => (
                    <tr key={l.id}>
                      <td className="px-4 py-2.5 font-semibold">{l.actorEmail}</td>
                      <td className="px-4 py-2.5 font-mono">{l.action}</td>
                      <td className="px-4 py-2.5 text-[#52658A]">{l.target}</td>
                      <td className="px-4 py-2.5 text-[#52658A]">{l.details || '—'}</td>
                    </tr>
                  ))}
                  {visibleAuditLogs.length === 0 && (
                    <tr><td colSpan={4} className="px-4 py-8 text-center text-[#52658A]">No audit entries recorded yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
            {auditLogs.length > auditLimit && (
              <div className="text-center">
                <button
                  type="button"
                  onClick={() => setAuditLimit((n) => n + PAGE_SIZE)}
                  className="px-4 py-2 rounded-lg bg-white border border-[#D7E5FB] text-xs font-bold text-[#0B5CFF] hover:bg-[#EAF3FF] cursor-pointer"
                >
                  Load more logs ({auditLogs.length - auditLimit} remaining)
                </button>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Order Manage Modal */}
      {activeOrderEdit && (
        <div className="fixed inset-0 z-50 bg-[#071940]/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 border border-[#D7E5FB] shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-[#0B1E4B]">Manage Order {activeOrderEdit.orderNumber}</h3>
              <button type="button" onClick={() => setActiveOrderEdit(null)} className="cursor-pointer"><X className="h-5 w-5" /></button>
            </div>
            <div className="text-xs text-[#425882] space-y-1">
              <div><strong>{activeOrderEdit.businessName}</strong> · {activeOrderEdit.platform.toUpperCase()} · {activeOrderEdit.objective}</div>
              <div>Headline: {activeOrderEdit.adHeadline}</div>
              <div>Location: {activeOrderEdit.location}</div>
            </div>
            {activeOrderEdit.creativeUrl && (
              <div className="space-y-1">
                {activeOrderEdit.creativeType === 'video' ? (
                  <video src={activeOrderEdit.creativeUrl} controls className="w-full max-h-44 rounded-xl bg-black" />
                ) : (
                  <img src={activeOrderEdit.creativeUrl} alt="Creative" loading="lazy" decoding="async" referrerPolicy="no-referrer" className="w-full max-h-44 object-contain rounded-xl bg-[#F4F8FF]" />
                )}
                <a
                  href={activeOrderEdit.creativeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0B5CFF] hover:underline"
                >
                  Open full creative <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-bold mb-1">Payment Status</label>
                <select
                  value={paymentStatusInput}
                  onChange={(e) => setPaymentStatusInput(e.target.value as PaymentStatus)}
                  className="w-full px-3 py-2 rounded-lg border border-[#C6DAF9] bg-white"
                >
                  <option value="unpaid">Unpaid</option>
                  <option value="pending">Pending</option>
                  <option value="paid">Paid</option>
                  <option value="failed">Failed</option>
                  <option value="refunded">Refunded</option>
                </select>
              </div>
            </div>
            <textarea
              rows={2}
              value={noteInput}
              onChange={(e) => setNoteInput(e.target.value)}
              placeholder="Admin notes visible to customer..."
              className="w-full px-3 py-2 rounded-lg border border-[#C6DAF9] text-xs"
            />
            <div className="flex flex-wrap gap-2">
              {(['under_review', 'approved', 'campaign_created', 'active', 'rejected', 'completed'] as OrderStatus[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() =>
                    void runAction(async () => {
                      await adminUpdateOrder(
                        activeOrderEdit.id,
                        { orderStatus: st, paymentStatus: paymentStatusInput, adminNotes: noteInput },
                        actorUid,
                        actorEmail,
                        {
                          userId: activeOrderEdit.userId,
                          title: `Order ${activeOrderEdit.orderNumber}: ${st.replace(/_/g, ' ')}`,
                          message: noteInput || `Your order status was updated to ${st.replace(/_/g, ' ')}.`,
                        },
                      );
                      setActiveOrderEdit(null);
                      await loadAll();
                    }, `Order ${activeOrderEdit.orderNumber} updated.`)
                  }
                  className="px-3 py-1.5 rounded-lg border border-[#C6DAF9] hover:bg-[#EAF3FF] text-xs font-bold capitalize cursor-pointer"
                >
                  Set {st.replace(/_/g, ' ')}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
