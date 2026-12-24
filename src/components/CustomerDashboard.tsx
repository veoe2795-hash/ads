import { useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import {
  Plus,
  Download,
  Bell,
  LifeBuoy,
  User as UserIcon,
  Receipt,
  Megaphone,
  X,
  BookmarkCheck,
  Pencil,
  Trash2,
  Eye,
  Play,
  RefreshCw,
} from 'lucide-react';
import { PlatformEmblem, StatusTag } from './Icons.tsx';
import { formatInr } from '../data/defaults.ts';
import {
  createSupportTicket,
  deleteAdDraft,
  markNotificationRead,
  updateCustomerProfile,
} from '../lib/store.ts';
import type {
  AdDraft,
  AdOrder,
  AppNotification,
  CampaignRecord,
  PaymentRecord,
  PublicRoute,
  SupportTicket,
  UserProfile,
} from '../types/klik.ts';

interface CustomerDashboardProps {
  user: User;
  profile: UserProfile | null;
  drafts: AdDraft[];
  orders: AdOrder[];
  payments: PaymentRecord[];
  campaigns: CampaignRecord[];
  tickets: SupportTicket[];
  notifications: AppNotification[];
  loading: boolean;
  onRefresh: () => void;
  onNavigate: (route: PublicRoute) => void;
  onResumeDraft: (draft: AdDraft) => void;
  onEditOrder: (order: AdOrder) => void;
  onRetryOrder: (order: AdOrder) => void;
}

export function CustomerDashboard({
  user,
  profile,
  drafts,
  orders,
  payments,
  campaigns,
  tickets,
  notifications,
  loading,
  onRefresh,
  onNavigate,
  onResumeDraft,
  onEditOrder,
  onRetryOrder,
}: CustomerDashboardProps) {
  const [tab, setTab] = useState<'saved' | 'orders' | 'payments' | 'support' | 'notifications' | 'profile'>('saved');
  const [selectedOrder, setSelectedOrder] = useState<AdOrder | null>(null);
  const [previewDraft, setPreviewDraft] = useState<AdDraft | null>(null);

  // Support form
  const [subject, setSubject] = useState('');
  const [ticketOrderNum, setTicketOrderNum] = useState('');
  const [ticketMsg, setTicketMsg] = useState('');
  const [ticketStatus, setTicketStatus] = useState('');

  // Profile form
  const [displayName, setDisplayName] = useState(profile?.displayName || user.displayName || '');
  const [businessName, setBusinessName] = useState(profile?.businessName || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [whatsapp, setWhatsapp] = useState(profile?.whatsapp || '');
  const [city, setCity] = useState(profile?.city || '');
  const [profileSaved, setProfileSaved] = useState('');

  // Categorized real-DB groups
  const draftOnlyAds = drafts.filter((d) => d.status === 'draft');
  const pendingPaymentOrders = orders.filter((o) => o.paymentStatus === 'unpaid' || o.paymentStatus === 'pending');
  const failedPaymentOrders = orders.filter((o) => o.paymentStatus === 'failed');
  const paidOrders = orders.filter((o) => o.paymentStatus === 'paid');
  const activeCampaignList = campaigns.filter((c) => c.campaignStatus === 'active');
  const completedCampaignList = campaigns.filter((c) => c.campaignStatus === 'completed');
  const unreadNotifs = notifications.filter((n) => !n.read).length;

  const downloadOrderReport = (order: AdOrder) => {
    const camp = campaigns.find((c) => c.orderId === order.id);
    const lines = [
      'Klik Ads Campaign Report',
      '========================',
      `Order ID: ${order.orderNumber}`,
      `Business: ${order.businessName}`,
      `Platform: ${order.platform.toUpperCase()}`,
      `Category: ${order.category}`,
      `Objective: ${order.objective}`,
      `Order Status: ${order.orderStatus}`,
      `Payment Status: ${order.paymentStatus}`,
      `Ad Budget (INR): ${order.adBudgetInr}`,
      `Agency Service Fee (INR): ${order.serviceFeeInr}`,
      `GST (INR): ${order.taxInr}`,
      `Total (INR): ${order.totalAmountInr}`,
      `Platform Campaign ID: ${camp?.platformCampaignId || 'Not yet created'}`,
      `Integration Status: ${camp?.integrationStatus || 'not_connected'}`,
      `Actual Spend (INR): ${camp?.metricsAvailable ? camp.actualSpendInr ?? 0 : 'Unavailable (awaiting platform sync)'}`,
      `Leads: ${camp?.metricsAvailable ? camp.leadsCount ?? 0 : 'Unavailable (awaiting platform sync)'}`,
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${order.orderNumber}-report.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDeleteDraft = async (id: string) => {
    await deleteAdDraft(id);
    onRefresh();
  };

  const handleCreateTicket = async (e: FormEvent) => {
    e.preventDefault();
    setTicketStatus('');
    if (subject.trim().length < 3 || ticketMsg.trim().length < 5) {
      setTicketStatus('Please enter a subject and message.');
      return;
    }
    await createSupportTicket({
      userId: user.uid,
      customerEmail: user.email || '',
      subject: subject.trim(),
      orderNumber: ticketOrderNum.trim(),
      message: ticketMsg.trim(),
    });
    setSubject('');
    setTicketOrderNum('');
    setTicketMsg('');
    setTicketStatus('Support request submitted.');
    onRefresh();
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setProfileSaved('');
    await updateCustomerProfile(user.uid, { displayName, businessName, phone, whatsapp, city });
    setProfileSaved('Profile updated successfully.');
    onRefresh();
  };

  // Real DB status breakdown for lightweight inline SVG bar visualization
  const chartItems = [
    { label: 'Drafts', count: draftOnlyAds.length, color: '#64748B' },
    { label: 'Pending Pay', count: pendingPaymentOrders.length, color: '#D97706' },
    { label: 'Failed Pay', count: failedPaymentOrders.length, color: '#E11D48' },
    { label: 'Paid Orders', count: paidOrders.length, color: '#0B5CFF' },
    { label: 'Active Ads', count: activeCampaignList.length, color: '#12A150' },
    { label: 'Completed', count: completedCampaignList.length, color: '#0B1E4B' },
  ];
  const maxBar = Math.max(1, ...chartItems.map((i) => i.count));

  return (
    <div className="max-w-[1320px] mx-auto px-4 lg:px-6 py-8 animate-klik-enter space-y-6">
      {/* Premium SaaS Welcome Banner */}
      <div className="rounded-2xl bg-gradient-to-r from-[#0B1E4B] via-[#0E2F7A] to-[#0B5CFF] text-white p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-[0_14px_34px_-16px_rgba(11,30,75,0.45)]">
        <div>
          <div className="text-xs font-semibold text-blue-200 uppercase tracking-wider">Customer Workspace</div>
          <h1 className="text-2xl sm:text-3xl font-extrabold mt-0.5">
            Welcome back, {profile?.displayName || user.displayName || user.email?.split('@')[0]}
          </h1>
          <p className="text-xs sm:text-sm text-blue-100 mt-1">
            {user.email}{profile?.businessName ? ` · ${profile.businessName}` : ''}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('create-ad')}
          className="bg-white hover:bg-[#EAF3FF] text-[#0B1E4B] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-extrabold whitespace-nowrap cursor-pointer shadow-sm shrink-0"
        >
          <Plus className="h-4 w-4 text-[#0B5CFF]" />
          Create New Ad
        </button>
      </div>

      {/* KPI Cards + Real-DB SVG Distribution */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-8 grid grid-cols-2 sm:grid-cols-3 gap-3.5">
          {[
            { label: 'Draft Ads', value: draftOnlyAds.length, tone: 'text-[#0B1E4B]' },
            { label: 'Pending Payments', value: pendingPaymentOrders.length, tone: 'text-amber-700' },
            { label: 'Failed Payments', value: failedPaymentOrders.length, tone: 'text-rose-700' },
            { label: 'Paid Orders', value: paidOrders.length, tone: 'text-[#0B5CFF]' },
            { label: 'Active Campaigns', value: activeCampaignList.length, tone: 'text-emerald-700' },
            { label: 'Completed', value: completedCampaignList.length, tone: 'text-[#0B1E4B]' },
          ].map((kpi) => (
            <div key={kpi.label} className="klik-card-frame rounded-2xl p-4">
              <div className="text-xs font-semibold text-[#52658A]">{kpi.label}</div>
              <div className={`text-2xl font-extrabold mt-1 tabular-nums ${kpi.tone}`}>{kpi.value}</div>
            </div>
          ))}
        </div>

        <div className="xl:col-span-4 klik-card-frame rounded-2xl p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <div className="text-xs font-extrabold text-[#0B1E4B]">Account Pipeline (Live DB)</div>
            <span className="text-[10.5px] font-semibold text-[#52658A] tabular-nums">{orders.length + draftOnlyAds.length} total</span>
          </div>
          <svg viewBox="0 0 300 96" className="w-full h-24" role="img" aria-label="Account order status chart">
            {chartItems.map((item, idx) => {
              const barW = 34;
              const gap = 16;
              const x = 8 + idx * (barW + gap);
              const h = Math.round((item.count / maxBar) * 58);
              const y = 70 - h;
              return (
                <g key={item.label}>
                  <rect x={x} y={12} width={barW} height={58} rx={6} fill="#F1F6FE" />
                  <rect x={x} y={y} width={barW} height={h} rx={6} fill={item.color} />
                  <text x={x + barW / 2} y={84} textAnchor="middle" fontSize="8" fill="#52658A" fontWeight="600">
                    {item.label.split(' ')[0]}
                  </text>
                  <text x={x + barW / 2} y={Math.max(10, y - 3)} textAnchor="middle" fontSize="9" fill="#0B1E4B" fontWeight="700">
                    {item.count}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-1.5 p-1.5 bg-[#E7F0FF] rounded-xl w-fit">
        {([
          { id: 'saved', label: `My Saved Ads (${draftOnlyAds.length + pendingPaymentOrders.length + failedPaymentOrders.length})`, icon: BookmarkCheck },
          { id: 'orders', label: 'Orders & Campaigns', icon: Megaphone },
          { id: 'payments', label: 'Payment History', icon: Receipt },
          { id: 'support', label: 'Support', icon: LifeBuoy },
          { id: 'notifications', label: `Notifications${unreadNotifs ? ` (${unreadNotifs})` : ''}`, icon: Bell },
          { id: 'profile', label: 'My Profile', icon: UserIcon },
        ] as const).map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                tab === t.id ? 'bg-white text-[#0B5CFF] shadow-sm' : 'text-[#2B406A] hover:text-[#0B1E4B]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="klik-card-frame rounded-2xl p-10 text-center text-sm text-[#52658A]">
          Loading your dashboard data...
        </div>
      ) : (
        <>
          {tab === 'saved' && (
            <div className="space-y-6">
              {/* Saved Drafts */}
              <section className="space-y-3">
                <h2 className="font-extrabold text-[#0B1E4B] text-base">Draft Ads ({draftOnlyAds.length})</h2>
                {draftOnlyAds.length === 0 ? (
                  <div className="klik-card-frame rounded-2xl p-6 text-xs text-[#52658A]">
                    No unfinished drafts saved. Start creating an ad and we will auto-save your progress.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {draftOnlyAds.map((d) => (
                      <div key={d.id} className="klik-card-frame rounded-2xl p-4 flex flex-col justify-between gap-3">
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <PlatformEmblem platform={d.platform} className="h-6 w-6 shrink-0" />
                              <span className="text-xs font-extrabold text-[#0B1E4B] truncate">
                                {d.businessName || 'Untitled Campaign'}
                              </span>
                            </div>
                            <span className="text-[10.5px] font-bold px-2 py-0.5 rounded bg-[#EAF3FF] text-[#0B5CFF] tabular-nums">
                              Step {d.currentStep}/8
                            </span>
                          </div>
                          <div className="text-xs text-[#52658A] truncate">{d.adHeadline || 'Headline not added yet'}</div>
                          <div className="text-[11px] font-semibold text-[#425882] tabular-nums">
                            {d.category || 'General'} · Budget {formatInr(d.adBudgetInr || 0)}
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#EEF3FC]">
                          <button
                            type="button"
                            onClick={() => onResumeDraft(d)}
                            className="klik-btn-primary inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-white text-xs font-bold cursor-pointer"
                          >
                            <Play className="h-3 w-3" /> Continue
                          </button>
                          <button
                            type="button"
                            onClick={() => setPreviewDraft(d)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#D7E5FB] text-xs font-bold text-[#0B1E4B] cursor-pointer"
                          >
                            <Eye className="h-3 w-3" /> Preview
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteDraft(d.id)}
                            className="ml-auto p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                            title="Delete draft"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Pending & Failed Payments */}
              {(pendingPaymentOrders.length > 0 || failedPaymentOrders.length > 0) && (
                <section className="space-y-3">
                  <h2 className="font-extrabold text-[#0B1E4B] text-base">
                    Pending &amp; Failed Payments ({pendingPaymentOrders.length + failedPaymentOrders.length})
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {[...failedPaymentOrders, ...pendingPaymentOrders].map((ord) => (
                      <div key={ord.id} className="klik-card-frame rounded-2xl p-4 space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-mono text-xs font-bold text-[#0B1E4B]">{ord.orderNumber}</div>
                            <div className="font-extrabold text-sm text-[#0B1E4B]">{ord.businessName}</div>
                            <div className="text-xs text-[#52658A] tabular-nums">
                              {ord.platform.toUpperCase()} · Total {formatInr(ord.totalAmountInr)}
                            </div>
                          </div>
                          <StatusTag status={ord.paymentStatus} />
                        </div>
                        <div className="flex flex-wrap gap-2 pt-2 border-t border-[#EEF3FC]">
                          <button
                            type="button"
                            onClick={() => onRetryOrder(ord)}
                            className="klik-btn-primary inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-white text-xs font-bold cursor-pointer"
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                            Retry Payment
                          </button>
                          <button
                            type="button"
                            onClick={() => onEditOrder(ord)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#C6DAF9] bg-white text-[#0B1E4B] text-xs font-bold cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Edit Order
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Paid & Active Summary */}
              {paidOrders.length > 0 && (
                <section className="space-y-3">
                  <h2 className="font-extrabold text-[#0B1E4B] text-base">Paid Orders ({paidOrders.length})</h2>
                  <div className="klik-card-frame rounded-2xl divide-y divide-[#EEF3FC]">
                    {paidOrders.slice(0, 5).map((ord) => (
                      <div key={ord.id} className="px-4 py-3 flex items-center justify-between gap-3 text-xs">
                        <div>
                          <span className="font-mono font-bold text-[#0B1E4B] mr-2">{ord.orderNumber}</span>
                          <span className="font-semibold text-[#425882]">{ord.businessName}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <StatusTag status={ord.orderStatus} />
                          <button type="button" onClick={() => setSelectedOrder(ord)} className="text-[#0B5CFF] font-bold hover:underline cursor-pointer">
                            Details
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}

          {tab === 'orders' && (
            <div className="klik-card-frame rounded-2xl overflow-hidden">
              {orders.length === 0 ? (
                <div className="p-10 text-center space-y-3">
                  <div className="font-bold text-[#0B1E4B]">No advertising orders yet</div>
                  <p className="text-sm text-[#52658A]">Launch your first Meta, Google, or YouTube campaign to track it here.</p>
                  <button
                    type="button"
                    onClick={() => onNavigate('create-ad')}
                    className="klik-btn-primary px-5 py-2.5 rounded-xl text-white text-sm font-bold cursor-pointer"
                  >
                    Start Your Ad Now
                  </button>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-[#F4F8FF] border-b border-[#DCEAFE] text-xs font-bold text-[#425882]">
                      <tr>
                        <th className="px-4 py-3">Order ID</th>
                        <th className="px-4 py-3">Business &amp; Platform</th>
                        <th className="px-4 py-3 text-right">Budget</th>
                        <th className="px-4 py-3">Payment</th>
                        <th className="px-4 py-3">Order Status</th>
                        <th className="px-4 py-3">Actual Results</th>
                        <th className="px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EEF3FC]">
                      {orders.map((order) => {
                        const camp = campaigns.find((c) => c.orderId === order.id);
                        return (
                          <tr key={order.id} className="hover:bg-[#F9FBFF]">
                            <td className="px-4 py-3 font-mono text-xs font-semibold text-[#0B1E4B]">{order.orderNumber}</td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2.5">
                                <PlatformEmblem platform={order.platform} className="h-6 w-6 shrink-0" />
                                <div>
                                  <div className="font-bold text-[#0B1E4B]">{order.businessName}</div>
                                  <div className="text-xs text-[#52658A]">{order.category} · {order.objective}</div>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3 text-right font-bold tabular-nums">{formatInr(order.adBudgetInr)}</td>
                            <td className="px-4 py-3"><StatusTag status={order.paymentStatus} /></td>
                            <td className="px-4 py-3"><StatusTag status={order.orderStatus} /></td>
                            <td className="px-4 py-3 text-xs text-[#52658A]">
                              {camp?.metricsAvailable ? (
                                <div className="tabular-nums">
                                  Spend: {formatInr(camp.actualSpendInr || 0)} · Leads: {camp.leadsCount || 0}
                                </div>
                              ) : (
                                <span>Awaiting platform sync</span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-right whitespace-nowrap space-x-2">
                              {order.paymentStatus !== 'paid' && (
                                <button
                                  type="button"
                                  onClick={() => onRetryOrder(order)}
                                  className="text-xs font-bold text-emerald-700 hover:underline cursor-pointer"
                                >
                                  Pay
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => setSelectedOrder(order)}
                                className="text-xs font-bold text-[#0B5CFF] hover:underline cursor-pointer"
                              >
                                Details
                              </button>
                              <button
                                type="button"
                                onClick={() => downloadOrderReport(order)}
                                className="inline-flex items-center gap-1 text-xs font-semibold text-[#425882] hover:text-[#0B1E4B] cursor-pointer"
                              >
                                <Download className="h-3.5 w-3.5" />
                                Report
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {tab === 'payments' && (
            <div className="klik-card-frame rounded-2xl overflow-hidden">
              {payments.length === 0 ? (
                <div className="p-10 text-center text-sm text-[#52658A]">No payment transactions recorded yet.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-[#F4F8FF] border-b border-[#DCEAFE] text-xs font-bold text-[#425882]">
                      <tr>
                        <th className="px-4 py-3">Order ID</th>
                        <th className="px-4 py-3">Transaction Ref</th>
                        <th className="px-4 py-3 text-right">Ad Budget</th>
                        <th className="px-4 py-3 text-right">Service Fee</th>
                        <th className="px-4 py-3 text-right">GST</th>
                        <th className="px-4 py-3 text-right">Total</th>
                        <th className="px-4 py-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EEF3FC]">
                      {payments.map((pay) => (
                        <tr key={pay.id}>
                          <td className="px-4 py-3 font-mono text-xs font-semibold">{pay.orderNumber}</td>
                          <td className="px-4 py-3 font-mono text-xs text-[#52658A]">
                            {pay.razorpayPaymentId || pay.razorpayOrderId || 'Pending checkout'}
                          </td>
                          <td className="px-4 py-3 text-right tabular-nums">{formatInr(pay.adBudgetInr)}</td>
                          <td className="px-4 py-3 text-right tabular-nums">{formatInr(pay.serviceFeeInr)}</td>
                          <td className="px-4 py-3 text-right tabular-nums">{formatInr(pay.taxInr)}</td>
                          <td className="px-4 py-3 text-right font-bold tabular-nums">{formatInr(pay.totalAmountInr)}</td>
                          <td className="px-4 py-3"><StatusTag status={pay.status} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {tab === 'support' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <form onSubmit={handleCreateTicket} className="lg:col-span-5 klik-card-frame rounded-2xl p-5 space-y-3.5 h-fit">
                <h2 className="font-extrabold text-[#0B1E4B]">Open Support Request</h2>
                {ticketStatus && (
                  <div className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                    {ticketStatus}
                  </div>
                )}
                <input
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="Subject *"
                  required
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#C6DAF9] text-sm"
                />
                <input
                  value={ticketOrderNum}
                  onChange={(e) => setTicketOrderNum(e.target.value)}
                  placeholder="Related Order ID (optional)"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#C6DAF9] text-sm"
                />
                <textarea
                  value={ticketMsg}
                  onChange={(e) => setTicketMsg(e.target.value)}
                  rows={4}
                  required
                  placeholder="Describe your request..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#C6DAF9] text-sm"
                />
                <button type="submit" className="klik-btn-primary px-5 py-2.5 rounded-xl text-white text-sm font-bold cursor-pointer">
                  Submit Ticket
                </button>
              </form>
              <div className="lg:col-span-7 space-y-3">
                {tickets.length === 0 ? (
                  <div className="klik-card-frame rounded-2xl p-8 text-center text-sm text-[#52658A]">
                    No support requests yet.
                  </div>
                ) : (
                  tickets.map((tk) => (
                    <div key={tk.id} className="klik-card-frame rounded-2xl p-5 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-bold text-[#0B1E4B]">{tk.subject}</div>
                        <StatusTag status={tk.status} />
                      </div>
                      <p className="text-xs text-[#425882] leading-relaxed">{tk.message}</p>
                      {tk.adminReply && (
                        <div className="mt-2 rounded-xl bg-[#F0F6FF] border border-[#D7E5FB] p-3 text-xs text-[#0B1E4B]">
                          <strong>Agency Reply:</strong> {tk.adminReply}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {tab === 'notifications' && (
            <div className="klik-card-frame rounded-2xl divide-y divide-[#EEF3FC]">
              {notifications.length === 0 ? (
                <div className="p-10 text-center text-sm text-[#52658A]">No notifications yet.</div>
              ) : (
                notifications.map((n) => (
                  <div key={n.id} className={`p-4 flex items-start justify-between gap-4 ${n.read ? '' : 'bg-[#F4F8FF]'}`}>
                    <div>
                      <div className="font-bold text-sm text-[#0B1E4B]">{n.title}</div>
                      <div className="text-xs text-[#425882] mt-0.5">{n.message}</div>
                    </div>
                    {!n.read && (
                      <button
                        type="button"
                        onClick={async () => {
                          await markNotificationRead(n.id);
                          onRefresh();
                        }}
                        className="text-xs font-bold text-[#0B5CFF] hover:underline whitespace-nowrap cursor-pointer"
                      >
                        Mark read
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'profile' && (
            <form onSubmit={handleSaveProfile} className="klik-card-frame rounded-2xl p-6 max-w-xl space-y-4">
              <h2 className="font-extrabold text-[#0B1E4B]">Customer Profile</h2>
              {profileSaved && (
                <div className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                  {profileSaved}
                </div>
              )}
              <div>
                <label className="block text-xs font-bold text-[#0B1E4B] mb-1">Full Name</label>
                <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-[#C6DAF9] text-sm" />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0B1E4B] mb-1">Business Name</label>
                <input value={businessName} onChange={(e) => setBusinessName(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-[#C6DAF9] text-sm" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#0B1E4B] mb-1">Phone</label>
                  <input value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-[#C6DAF9] text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#0B1E4B] mb-1">WhatsApp</label>
                  <input value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-[#C6DAF9] text-sm" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0B1E4B] mb-1">City</label>
                <input value={city} onChange={(e) => setCity(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-[#C6DAF9] text-sm" />
              </div>
              <button type="submit" className="klik-btn-primary px-6 py-2.5 rounded-xl text-white text-sm font-bold cursor-pointer">
                Save Profile
              </button>
            </form>
          )}
        </>
      )}

      {/* Draft Preview Modal */}
      {previewDraft && (
        <div className="fixed inset-0 z-50 bg-[#071940]/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 border border-[#D7E5FB] shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-lg text-[#0B1E4B]">Draft Preview</h3>
              <button type="button" onClick={() => setPreviewDraft(null)} className="p-1.5 rounded-lg hover:bg-[#F0F6FF] cursor-pointer">
                <X className="h-5 w-5 text-[#52658A]" />
              </button>
            </div>
            <div className="rounded-xl bg-[#F4F8FF] border border-[#DCEAFE] p-4 space-y-1.5 text-xs">
              <div><strong>Business:</strong> {previewDraft.businessName || 'Not set'}</div>
              <div><strong>Platform:</strong> {previewDraft.platform.toUpperCase()} · {previewDraft.objective}</div>
              <div><strong>Headline:</strong> {previewDraft.adHeadline || 'Not set'}</div>
              {previewDraft.adDescription && <div><strong>Copy:</strong> {previewDraft.adDescription}</div>}
              <div><strong>Budget:</strong> {formatInr(previewDraft.adBudgetInr || 0)} · {previewDraft.durationDays} days</div>
              <div><strong>Saved at Step:</strong> {previewDraft.currentStep} of 8</div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setPreviewDraft(null)} className="px-4 py-2 rounded-xl border border-[#D7E5FB] text-xs font-bold cursor-pointer">
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = previewDraft;
                  setPreviewDraft(null);
                  onResumeDraft(target);
                }}
                className="klik-btn-primary px-4 py-2 rounded-xl text-white text-xs font-bold cursor-pointer"
              >
                Continue Editing
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Order Detail Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 bg-[#071940]/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 border border-[#D7E5FB] shadow-2xl space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-lg text-[#0B1E4B]">Order {selectedOrder.orderNumber}</h3>
              <button type="button" onClick={() => setSelectedOrder(null)} className="p-1.5 rounded-lg hover:bg-[#F0F6FF] cursor-pointer">
                <X className="h-5 w-5 text-[#52658A]" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div><span className="text-[#52658A] block">Business</span><strong className="text-[#0B1E4B]">{selectedOrder.businessName}</strong></div>
              <div><span className="text-[#52658A] block">Platform</span><strong className="uppercase">{selectedOrder.platform}</strong></div>
              <div><span className="text-[#52658A] block">Category</span><strong>{selectedOrder.category}</strong></div>
              <div><span className="text-[#52658A] block">Objective</span><strong>{selectedOrder.objective}</strong></div>
              <div><span className="text-[#52658A] block">Location</span><strong>{selectedOrder.location}</strong></div>
              <div><span className="text-[#52658A] block">Duration</span><strong className="tabular-nums">{selectedOrder.durationDays} days</strong></div>
            </div>
            <div className="rounded-xl bg-[#F4F8FF] border border-[#DCEAFE] p-3.5 text-xs space-y-1">
              <div><strong>Headline:</strong> {selectedOrder.adHeadline}</div>
              {selectedOrder.adDescription && <div><strong>Copy:</strong> {selectedOrder.adDescription}</div>}
              <div><strong>CTA:</strong> {selectedOrder.callToAction || 'Learn More'}</div>
              {selectedOrder.adminNotes && (
                <div className="pt-2 mt-2 border-t border-[#D2E4FD]"><strong>Agency Notes:</strong> {selectedOrder.adminNotes}</div>
              )}
            </div>
            {selectedOrder.creativeUrl && (
              <div>
                <div className="text-xs font-bold text-[#0B1E4B] mb-1">Uploaded Creative</div>
                {selectedOrder.creativeType === 'video' ? (
                  <video src={selectedOrder.creativeUrl} controls className="w-full max-h-56 rounded-xl bg-black" />
                ) : (
                  <img src={selectedOrder.creativeUrl} alt="Ad creative" loading="lazy" decoding="async" referrerPolicy="no-referrer" className="w-full max-h-56 object-contain rounded-xl bg-[#F4F8FF]" />
                )}
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              {selectedOrder.paymentStatus !== 'paid' && (
                <button
                  type="button"
                  onClick={() => {
                    const ord = selectedOrder;
                    setSelectedOrder(null);
                    onRetryOrder(ord);
                  }}
                  className="px-4 py-2 rounded-xl border border-[#0B5CFF] text-[#0B5CFF] text-xs font-bold cursor-pointer"
                >
                  Retry Payment
                </button>
              )}
              <button
                type="button"
                onClick={() => downloadOrderReport(selectedOrder)}
                className="klik-btn-primary px-4 py-2 rounded-xl text-white text-xs font-bold cursor-pointer"
              >
                Download Report
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
