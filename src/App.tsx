import {
  Component,
  Suspense,
  lazy,
  type ErrorInfo,
  type ReactNode,
  useCallback,
  useEffect,
  useState,
} from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { Wrench } from 'lucide-react';
import {
  ADMIN_EMAIL,
  auth,
  db,
  logOutUser,
  signInWithGoogle,
  testFirestoreConnection,
} from './lib/firebase.ts';
import {
  ensureUserProfile,
  fetchCustomerData,
  loadPublicSiteBundle,
} from './lib/store.ts';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_FAQS,
  DEFAULT_PACKAGES,
  DEFAULT_SERVICES,
  DEFAULT_SITE_SETTINGS,
  DEFAULT_TESTIMONIALS,
} from './data/defaults.ts';
import { Navbar } from './components/Navbar.tsx';
import { Footer } from './components/Footer.tsx';
import { HomePage } from './components/HomePage.tsx';
import {
  ContactPage,
  DemoModal,
  HelpPage,
  LegalPage,
  PricingPage,
  ServicesPage,
} from './components/PublicPages.tsx';
import { AuthPages } from './components/AuthPages.tsx';
import { AdminAuthGate, type AdminAuthSession } from './components/AdminAuthGate.tsx';
import type {
  AdDraft,
  AdOrder,
  AppNotification,
  CampaignRecord,
  CatalogItem,
  PaymentRecord,
  PricingPackage,
  PublicRoute,
  QuickDraft,
  SiteSettings,
  SupportTicket,
  UserProfile,
} from './types/klik.ts';

// Route-level code splitting for faster initial homepage load
const CreateAdWizard = lazy(() =>
  import('./components/CreateAdWizard.tsx').then((m) => ({ default: m.CreateAdWizard })),
);
const CustomerDashboard = lazy(() =>
  import('./components/CustomerDashboard.tsx').then((m) => ({ default: m.CustomerDashboard })),
);
const AdminPanel = lazy(() =>
  import('./components/AdminPanel.tsx').then((m) => ({ default: m.AdminPanel })),
);

function RouteSkeleton({ label }: { label: string }) {
  return (
    <div className="max-w-4xl mx-auto px-4 py-14 space-y-4">
      <div className="h-8 w-56 rounded-xl bg-[#DCEAFE] animate-pulse" />
      <div className="h-44 rounded-2xl bg-white border border-[#D7E5FB] animate-pulse" />
      <p className="text-xs font-semibold text-[#52658A]">{label}</p>
    </div>
  );
}

class ErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean; message: string }> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message || 'Unexpected rendering error.' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Klik Ads UI Error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F4F8FF] flex items-center justify-center p-6">
          <div className="klik-card-frame rounded-2xl max-w-md w-full p-6 text-center space-y-3">
            <h1 className="text-xl font-extrabold text-[#0B1E4B]">Something went wrong</h1>
            <p className="text-xs text-[#52658A] break-words">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="klik-btn-primary px-5 py-2.5 rounded-xl text-white text-sm font-bold cursor-pointer"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const VALID_ROUTES = new Set<PublicRoute>([
  'home',
  'create-ad',
  'services',
  'pricing',
  'dashboard',
  'help',
  'contact',
  'login',
  'signup',
  'forgot-password',
  'admin',
  'terms',
  'privacy',
  'refund',
]);

function readRouteFromPath(): PublicRoute {
  const seg = window.location.pathname.replace(/^\/+|\/+$/g, '').toLowerCase() as PublicRoute;
  return VALID_ROUTES.has(seg) ? seg : 'home';
}

function KlikAdsShell() {
  const [route, setRoute] = useState<PublicRoute>(() => readRouteFromPath());
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);

  // Dedicated Owner Admin session kept STRICTLY in React memory (never localStorage/sessionStorage)
  const [adminSession, setAdminSession] = useState<AdminAuthSession | null>(null);

  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [categories, setCategories] = useState<CatalogItem[]>(DEFAULT_CATEGORIES);
  const [packages, setPackages] = useState<PricingPackage[]>(DEFAULT_PACKAGES);
  const [services, setServices] = useState<CatalogItem[]>(DEFAULT_SERVICES);
  const [faqs, setFaqs] = useState<CatalogItem[]>(DEFAULT_FAQS);
  const [testimonials, setTestimonials] = useState<CatalogItem[]>(DEFAULT_TESTIMONIALS);

  const [customerLoading, setCustomerLoading] = useState(false);
  const [adDrafts, setAdDrafts] = useState<AdDraft[]>([]);
  const [orders, setOrders] = useState<AdOrder[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [campaigns, setCampaigns] = useState<CampaignRecord[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  // Active draft / unpaid order being resumed inside CreateAdWizard
  const [activeDraft, setActiveDraft] = useState<AdDraft | null>(null);
  const [editingOrder, setEditingOrder] = useState<AdOrder | null>(null);
  const [wizardStartStep, setWizardStartStep] = useState<number | undefined>(undefined);

  const [demoOpen, setDemoOpen] = useState(false);
  const [draft, setDraft] = useState<QuickDraft>({
    platform: 'meta',
    category: 'Computer Classes',
    objective: 'leads',
    creativeUrl: '',
    creativeName: '',
    creativeType: 'none',
  });

  const firebaseOwnerLinked = Boolean(
    user && user.emailVerified && user.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase(),
  );

  // Sync CMS colors, radius, motion toggle, favicon, title, and meta description whenever settings update live
  useEffect(() => {
    const root = document.documentElement;
    if (settings.primaryColor && /^#[0-9a-fA-F]{6}$/.test(settings.primaryColor)) {
      root.style.setProperty('--klik-primary', settings.primaryColor);
    }
    if (settings.accentColor && /^#[0-9a-fA-F]{6}$/.test(settings.accentColor)) {
      root.style.setProperty('--klik-navy', settings.accentColor);
    }
    if (settings.pageBgColor && /^#[0-9a-fA-F]{6}$/.test(settings.pageBgColor)) {
      root.style.setProperty('--klik-page-bg', settings.pageBgColor);
    }
    if (settings.cardBorderColor && /^#[0-9a-fA-F]{6}$/.test(settings.cardBorderColor)) {
      root.style.setProperty('--klik-card-border', settings.cardBorderColor);
    }
    if (typeof settings.cardRadiusPx === 'number' && settings.cardRadiusPx >= 4 && settings.cardRadiusPx <= 32) {
      root.style.setProperty('--klik-card-radius', `${settings.cardRadiusPx}px`);
    }
    root.dataset.klikMotion = settings.animationsEnabled === false ? 'off' : 'on';

    if (settings.seoTitle) {
      document.title = settings.seoTitle;
    }
    if (settings.seoDescription) {
      let metaDesc = document.querySelector('meta[name="description"]') as HTMLMetaElement | null;
      if (!metaDesc) {
        metaDesc = document.createElement('meta');
        metaDesc.name = 'description';
        document.head.appendChild(metaDesc);
      }
      metaDesc.content = settings.seoDescription;
    }
    if (settings.faviconUrl && /^https?:\/\/|^\//.test(settings.faviconUrl)) {
      let link = document.querySelector('link[rel="icon"]') as HTMLLinkElement | null;
      if (!link) {
        link = document.createElement('link');
        link.rel = 'icon';
        document.head.appendChild(link);
      }
      link.href = settings.faviconUrl;
    }
  }, [settings]);

  const navigate = useCallback((next: PublicRoute) => {
    setRoute(next);
    const targetPath = next === 'home' ? '/' : `/${next}`;
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPop = () => setRoute(readRouteFromPath());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const loadPublic = useCallback(async () => {
    const bundle = await loadPublicSiteBundle();
    setSettings(bundle.settings);
    setCategories(bundle.categories);
    setPackages(bundle.packages);
    setServices(bundle.services);
    setFaqs(bundle.faqs);
    setTestimonials(bundle.testimonials);
  }, []);

  const loadCustomer = useCallback(async (currentUser: User) => {
    setCustomerLoading(true);
    try {
      const prof = await ensureUserProfile(
        currentUser.uid,
        currentUser.email || '',
        currentUser.displayName || '',
      );
      setProfile(prof);
      const data = await fetchCustomerData(currentUser.uid);
      setOrders(data.orders);
      setPayments(data.payments);
      setCampaigns(data.campaigns);
      setTickets(data.tickets);
      setNotifications(data.notifications);
      setAdDrafts(data.drafts);
    } catch (err) {
      console.error('Failed loading customer workspace:', err);
    } finally {
      setCustomerLoading(false);
    }
  }, []);

  useEffect(() => {
    void testFirestoreConnection();
    void loadPublic();

    // Real-time listener keeps footer Admin link ON/OFF and live CMS publishes synced across open tabs
    const unsubSettings = onSnapshot(
      doc(db, 'publicSettings', 'site'),
      (snap) => {
        if (!snap.exists()) return;
        const payload = snap.data()?.payload as Partial<SiteSettings> | undefined;
        if (payload) {
          setSettings({ ...DEFAULT_SITE_SETTINGS, ...payload });
        }
      },
      (err) => {
        console.warn('Live settings sync unavailable, using last loaded values:', err);
      },
    );

    const unsubAuth = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        void loadCustomer(nextUser);
      } else {
        setProfile(null);
        setAdDrafts([]);
        setOrders([]);
        setPayments([]);
        setCampaigns([]);
        setTickets([]);
        setNotifications([]);
      }
    });

    return () => {
      unsubSettings();
      unsubAuth();
    };
  }, [loadPublic, loadCustomer]);

  const handleLogout = async () => {
    await logOutUser();
    navigate('home');
  };

  const handleAdminLogout = async () => {
    if (adminSession?.token?.startsWith('ksa_')) {
      await fetch('/api/admin/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminSession.token}` },
      }).catch(() => undefined);
    }
    setAdminSession(null);
    navigate('home');
  };

  const handleLinkFirebaseOwner = async () => {
    try {
      await signInWithGoogle();
    } catch {
      // User canceled popup
    }
  };

  // Maintenance Mode Gate (Active Owner Admin session bypasses)
  if (settings.maintenanceMode && !adminSession && !firebaseOwnerLinked && route !== 'login' && route !== 'admin') {
    return (
      <div className="min-h-screen bg-[var(--klik-page-bg,#F4F8FF)] flex items-center justify-center p-6">
        <div className="klik-card-frame rounded-2xl max-w-md w-full p-8 text-center space-y-4">
          <div className="h-12 w-12 mx-auto rounded-xl bg-[#EAF3FF] text-[#0B5CFF] flex items-center justify-center">
            <Wrench className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-extrabold text-[#0B1E4B]">Scheduled Maintenance</h1>
          <p className="text-sm text-[#425882]">
            {settings.websiteName} is currently undergoing scheduled maintenance. Please check back soon.
          </p>
        </div>
      </div>
    );
  }

  // Dedicated Private Owner Admin Panel (protected independently of footer link visibility)
  if (route === 'admin') {
    if (!adminSession) {
      return (
        <AdminAuthGate
          onAuthenticated={(sess) => setAdminSession(sess)}
          onExit={() => navigate('home')}
        />
      );
    }

    return (
      <div className="min-h-screen flex flex-col bg-[#F1F6FE]">
        <Suspense fallback={<RouteSkeleton label="Loading Admin Control Center..." />}>
          <AdminPanel
            user={user}
            adminToken={adminSession.token}
            adminEmail={adminSession.email}
            firebaseOwnerLinked={firebaseOwnerLinked}
            onLinkFirebaseOwner={() => void handleLinkFirebaseOwner()}
            onAdminLogout={() => void handleAdminLogout()}
            settings={settings}
            categories={categories}
            packages={packages}
            services={services}
            faqs={faqs}
            testimonials={testimonials}
            onPublicReload={loadPublic}
            onNavigate={navigate}
          />
        </Suspense>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[var(--klik-page-bg,#F4F8FF)]">
      <Navbar
        settings={settings}
        route={route}
        onNavigate={navigate}
        user={user}
        onLogout={handleLogout}
      />

      <div className="flex-1">
        {route === 'home' && (
          <HomePage
            settings={settings}
            categories={categories}
            services={services}
            testimonials={testimonials}
            draft={draft}
            onUpdateDraft={(patch) => setDraft((prev) => ({ ...prev, ...patch }))}
            onNavigate={navigate}
            onOpenDemo={() => setDemoOpen(true)}
            onCategorySelect={(catTitle) => {
              setActiveDraft(null);
              setEditingOrder(null);
              setWizardStartStep(undefined);
              setDraft((prev) => ({ ...prev, category: catTitle }));
              navigate('create-ad');
            }}
          />
        )}

        {route === 'create-ad' && (
          <Suspense fallback={<RouteSkeleton label="Loading campaign builder..." />}>
            <CreateAdWizard
              user={user}
              categories={categories}
              packages={packages}
              draft={draft}
              activeDraft={activeDraft}
              editingOrder={editingOrder}
              startAtStep={wizardStartStep}
              onUpdateDraft={(patch) => setDraft((prev) => ({ ...prev, ...patch }))}
              onNavigate={navigate}
              onOrderCreated={() => {
                if (user) void loadCustomer(user);
              }}
              onDraftSaved={() => {
                if (user) void loadCustomer(user);
              }}
              onClearActive={() => {
                setActiveDraft(null);
                setEditingOrder(null);
                setWizardStartStep(undefined);
              }}
            />
          </Suspense>
        )}

        {route === 'services' && <ServicesPage services={services} onNavigate={navigate} />}

        {route === 'pricing' && (
          <PricingPage
            packages={packages}
            onSelectPackage={(pkg) => {
              setActiveDraft(null);
              setEditingOrder(null);
              setWizardStartStep(undefined);
              setDraft((prev) => ({
                ...prev,
                platform: pkg.platform === 'multi' ? 'meta' : pkg.platform,
                packageId: pkg.id,
              }));
              navigate('create-ad');
            }}
          />
        )}

        {route === 'dashboard' &&
          (!authReady ? (
            <div className="max-w-lg mx-auto px-4 py-16 text-center text-sm text-[#52658A]">
              Loading account workspace...
            </div>
          ) : user ? (
            <Suspense fallback={<RouteSkeleton label="Loading your dashboard..." />}>
              <CustomerDashboard
                user={user}
                profile={profile}
                drafts={adDrafts}
                orders={orders}
                payments={payments}
                campaigns={campaigns}
                tickets={tickets}
                notifications={notifications}
                loading={customerLoading}
                onRefresh={() => void loadCustomer(user)}
                onNavigate={navigate}
                onResumeDraft={(d) => {
                  setEditingOrder(null);
                  setActiveDraft(d);
                  setWizardStartStep(d.currentStep || 1);
                  navigate('create-ad');
                }}
                onEditOrder={(ord) => {
                  setActiveDraft(null);
                  setEditingOrder(ord);
                  setWizardStartStep(4);
                  navigate('create-ad');
                }}
                onRetryOrder={(ord) => {
                  setActiveDraft(null);
                  setEditingOrder(ord);
                  setWizardStartStep(8);
                  navigate('create-ad');
                }}
              />
            </Suspense>
          ) : (
            <AuthPages
              mode="login"
              settings={settings}
              onNavigate={navigate}
              onAuthenticated={() => navigate('dashboard')}
            />
          ))}

        {route === 'help' && <HelpPage faqs={faqs} onNavigate={navigate} />}
        {route === 'contact' && <ContactPage settings={settings} />}

        {(route === 'login' || route === 'signup' || route === 'forgot-password') && (
          <AuthPages
            mode={route}
            settings={settings}
            onNavigate={navigate}
            onAuthenticated={() => navigate('dashboard')}
          />
        )}

        {route === 'terms' && <LegalPage title="Terms & Conditions" body={settings.termsText} />}
        {route === 'privacy' && <LegalPage title="Privacy Policy" body={settings.privacyText} />}
        {route === 'refund' && <LegalPage title="Refund Policy" body={settings.refundText} />}
      </div>

      <Footer settings={settings} onNavigate={navigate} />

      {demoOpen && (
        <DemoModal
          onClose={() => setDemoOpen(false)}
          onStart={() => navigate('create-ad')}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <KlikAdsShell />
    </ErrorBoundary>
  );
}
