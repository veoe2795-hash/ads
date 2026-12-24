import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase.ts';
import {
  DEFAULT_CATEGORIES,
  DEFAULT_FAQS,
  DEFAULT_PACKAGES,
  DEFAULT_PRIVATE_SETTINGS,
  DEFAULT_SERVICES,
  DEFAULT_SITE_SETTINGS,
  DEFAULT_TESTIMONIALS,
} from '../data/defaults.ts';
import type {
  AdDraft,
  AdOrder,
  AppNotification,
  AuditLog,
  CampaignRecord,
  CatalogItem,
  CmsRevision,
  ContactEnquiry,
  PaymentRecord,
  PricingPackage,
  PrivateSettings,
  SiteSettings,
  SupportTicket,
  UserProfile,
} from '../types/klik.ts';

// ---------- Public Content Loaders ----------
export async function loadPublicSiteBundle() {
  let settings: SiteSettings = DEFAULT_SITE_SETTINGS;
  let categories: CatalogItem[] = DEFAULT_CATEGORIES;
  let packages: PricingPackage[] = DEFAULT_PACKAGES;
  let services: CatalogItem[] = DEFAULT_SERVICES;
  let faqs: CatalogItem[] = DEFAULT_FAQS;
  let testimonials: CatalogItem[] = DEFAULT_TESTIMONIALS;

  try {
    const [siteSnap, catSnap, pkgSnap, srvSnap, faqSnap, testSnap] = await Promise.all([
      getDoc(doc(db, 'publicSettings', 'site')),
      getDocs(query(collection(db, 'categories'), orderBy('sortOrder', 'asc'), limit(40))),
      getDocs(query(collection(db, 'packages'), orderBy('sortOrder', 'asc'), limit(40))),
      getDocs(query(collection(db, 'services'), orderBy('sortOrder', 'asc'), limit(40))),
      getDocs(query(collection(db, 'faqs'), orderBy('sortOrder', 'asc'), limit(40))),
      getDocs(query(collection(db, 'testimonials'), orderBy('sortOrder', 'asc'), limit(40))),
    ]);

    if (siteSnap.exists()) {
      const payload = siteSnap.data()?.payload as Partial<SiteSettings> | undefined;
      if (payload) settings = { ...DEFAULT_SITE_SETTINGS, ...payload };
    }
    if (!catSnap.empty) {
      categories = catSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CatalogItem, 'id'>) }));
    }
    if (!pkgSnap.empty) {
      packages = pkgSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PricingPackage, 'id'>) }));
    }
    if (!srvSnap.empty) {
      services = srvSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CatalogItem, 'id'>) }));
    }
    if (!faqSnap.empty) {
      faqs = faqSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CatalogItem, 'id'>) }));
    }
    if (!testSnap.empty) {
      testimonials = testSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CatalogItem, 'id'>) }));
    }
  } catch (err) {
    console.warn('Public content loaded with defaults:', err);
  }

  return { settings, categories, packages, services, faqs, testimonials };
}

// ---------- User Profile ----------
export async function ensureUserProfile(
  uid: string,
  email: string,
  displayName: string,
): Promise<UserProfile> {
  const ref = doc(db, 'users', uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }
    const safeName = (displayName || email.split('@')[0] || 'Customer').slice(0, 120);
    await setDoc(ref, {
      uid,
      email,
      displayName: safeName,
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { uid, email, displayName: safeName, status: 'active' };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }
}

export async function updateCustomerProfile(
  uid: string,
  patch: Pick<UserProfile, 'displayName' | 'businessName' | 'phone' | 'whatsapp' | 'city'>,
) {
  const ref = doc(db, 'users', uid);
  try {
    await updateDoc(ref, {
      displayName: patch.displayName.slice(0, 120),
      businessName: (patch.businessName || '').slice(0, 160),
      phone: (patch.phone || '').slice(0, 30),
      whatsapp: (patch.whatsapp || '').slice(0, 30),
      city: (patch.city || '').slice(0, 100),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

// ---------- Customer Data ----------
export async function fetchCustomerData(uid: string) {
  try {
    const [ordersSnap, paymentsSnap, campaignsSnap, ticketsSnap, notifSnap, draftsSnap] = await Promise.all([
      getDocs(query(collection(db, 'orders'), where('userId', '==', uid), limit(100))),
      getDocs(query(collection(db, 'payments'), where('userId', '==', uid), limit(100))),
      getDocs(query(collection(db, 'campaigns'), where('userId', '==', uid), limit(100))),
      getDocs(query(collection(db, 'supportTickets'), where('userId', '==', uid), limit(50))),
      getDocs(query(collection(db, 'notifications'), where('recipientUid', '==', uid), limit(50))),
      getDocs(query(collection(db, 'adDrafts'), where('userId', '==', uid), limit(50))),
    ]);

    return {
      orders: ordersSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AdOrder, 'id'>) })),
      payments: paymentsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PaymentRecord, 'id'>) })),
      campaigns: campaignsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CampaignRecord, 'id'>) })),
      tickets: ticketsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SupportTicket, 'id'>) })),
      notifications: notifSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AppNotification, 'id'>) })),
      drafts: draftsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AdDraft, 'id'>) })),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `customer/${uid}`);
  }
}

export async function saveAdDraft(
  draft: Omit<AdDraft, 'id' | 'createdAt' | 'updatedAt'>,
  existingId?: string | null,
): Promise<string> {
  try {
    const clean: Record<string, unknown> = {
      userId: draft.userId,
      customerEmail: (draft.customerEmail || '').slice(0, 160),
      platform: draft.platform,
      category: (draft.category || '').slice(0, 80),
      objective: (draft.objective || '').slice(0, 80),
      businessName: (draft.businessName || '').slice(0, 160),
      businessDescription: (draft.businessDescription || '').slice(0, 1200),
      websiteUrl: (draft.websiteUrl || '').slice(0, 300),
      whatsappNumber: (draft.whatsappNumber || '').slice(0, 30),
      contactNumber: (draft.contactNumber || '').slice(0, 30),
      location: (draft.location || '').slice(0, 160),
      targetAudience: (draft.targetAudience || '').slice(0, 300),
      targetAgeGroup: (draft.targetAgeGroup || '').slice(0, 60),
      preferredLanguage: (draft.preferredLanguage || '').slice(0, 60),
      adHeadline: (draft.adHeadline || '').slice(0, 140),
      adDescription: (draft.adDescription || '').slice(0, 600),
      callToAction: (draft.callToAction || '').slice(0, 60),
      creativeUrl: draft.creativeUrl && !draft.creativeUrl.startsWith('blob:') ? draft.creativeUrl.slice(0, 500) : '',
      creativeName: (draft.creativeName || '').slice(0, 200),
      creativeType: draft.creativeType || 'none',
      packageId: (draft.packageId || '').slice(0, 128),
      adBudgetInr: Math.max(0, Number(draft.adBudgetInr) || 0),
      durationDays: Math.min(365, Math.max(1, Number(draft.durationDays) || 7)),
      currentStep: Math.min(8, Math.max(1, Number(draft.currentStep) || 1)),
      status: draft.status || 'draft',
      linkedOrderId: (draft.linkedOrderId || '').slice(0, 128),
      updatedAt: serverTimestamp(),
    };
    if (existingId) {
      await updateDoc(doc(db, 'adDrafts', existingId), clean);
      return existingId;
    }
    const ref = await addDoc(collection(db, 'adDrafts'), {
      ...clean,
      createdAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, existingId ? `adDrafts/${existingId}` : 'adDrafts');
  }
}

export async function deleteAdDraft(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'adDrafts', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `adDrafts/${id}`);
  }
}

export async function updateUnpaidOrderDetails(
  orderId: string,
  patch: Partial<Pick<
    AdOrder,
    | 'businessName'
    | 'businessDescription'
    | 'websiteUrl'
    | 'whatsappNumber'
    | 'contactNumber'
    | 'location'
    | 'targetAudience'
    | 'targetAgeGroup'
    | 'preferredLanguage'
    | 'creativeUrl'
    | 'creativeName'
    | 'creativeType'
    | 'adHeadline'
    | 'adDescription'
    | 'callToAction'
    | 'packageId'
    | 'packageName'
    | 'adBudgetInr'
    | 'serviceFeeInr'
    | 'taxInr'
    | 'totalAmountInr'
    | 'durationDays'
    | 'paymentStatus'
    | 'razorpayOrderId'
  >>,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
  }
}

export async function createAdOrder(
  payload: Omit<AdOrder, 'id' | 'orderStatus' | 'paymentStatus' | 'createdAt' | 'updatedAt'>,
): Promise<string> {
  try {
    const ref = await addDoc(collection(db, 'orders'), {
      ...payload,
      orderStatus: 'pending_payment',
      paymentStatus: 'unpaid',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'orders');
  }
}

export async function updatePendingOrderRazorpayId(orderId: string, razorpayOrderId: string) {
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      razorpayOrderId,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
  }
}

export async function createPendingPayment(
  payload: Omit<PaymentRecord, 'id' | 'verifiedByServer' | 'createdAt' | 'updatedAt'>,
) {
  try {
    const ref = await addDoc(collection(db, 'payments'), {
      ...payload,
      verifiedByServer: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'payments');
  }
}

export async function createSupportTicket(
  payload: Omit<SupportTicket, 'id' | 'status' | 'createdAt' | 'updatedAt'>,
) {
  try {
    const ref = await addDoc(collection(db, 'supportTickets'), {
      ...payload,
      status: 'open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'supportTickets');
  }
}

export async function createPublicEnquiry(
  payload: Omit<ContactEnquiry, 'id' | 'status' | 'createdAt'>,
) {
  try {
    await addDoc(collection(db, 'enquiries'), {
      name: payload.name.slice(0, 120),
      email: payload.email.slice(0, 160),
      phone: (payload.phone || '').slice(0, 30),
      businessType: (payload.businessType || '').slice(0, 100),
      message: payload.message.slice(0, 1500),
      status: 'new',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'enquiries');
  }
}

export async function markNotificationRead(id: string) {
  try {
    await updateDoc(doc(db, 'notifications', id), { read: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notifications/${id}`);
  }
}

// ---------- Admin Operations ----------
export async function logAdminAction(
  actorUid: string,
  actorEmail: string,
  action: string,
  target: string,
  details = '',
) {
  try {
    await addDoc(collection(db, 'auditLogs'), {
      actorUid,
      actorEmail,
      action: action.slice(0, 120),
      target: target.slice(0, 160),
      details: details.slice(0, 800),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn('Audit log write skipped:', error);
  }
}

export async function fetchAdminData() {
  try {
    const [
      usersSnap,
      ordersSnap,
      paymentsSnap,
      campaignsSnap,
      ticketsSnap,
      enquiriesSnap,
      logsSnap,
      draftsSnap,
      notifSnap,
      revsSnap,
      privateSnap,
    ] = await Promise.all([
      getDocs(query(collection(db, 'users'), limit(150))),
      getDocs(query(collection(db, 'orders'), limit(150))),
      getDocs(query(collection(db, 'payments'), limit(150))),
      getDocs(query(collection(db, 'campaigns'), limit(150))),
      getDocs(query(collection(db, 'supportTickets'), limit(100))),
      getDocs(query(collection(db, 'enquiries'), limit(100))),
      getDocs(query(collection(db, 'auditLogs'), limit(100))),
      getDocs(query(collection(db, 'adDrafts'), limit(100))),
      getDocs(query(collection(db, 'notifications'), limit(100))),
      getDocs(query(collection(db, 'cmsRevisions'), orderBy('createdAt', 'desc'), limit(25))),
      getDoc(doc(db, 'privateSettings', 'config')),
    ]);

    const privateSettings: PrivateSettings = privateSnap.exists()
      ? { ...DEFAULT_PRIVATE_SETTINGS, ...(privateSnap.data()?.payload as Partial<PrivateSettings>) }
      : DEFAULT_PRIVATE_SETTINGS;

    return {
      users: usersSnap.docs.map((d) => d.data() as UserProfile),
      orders: ordersSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AdOrder, 'id'>) })),
      payments: paymentsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PaymentRecord, 'id'>) })),
      campaigns: campaignsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CampaignRecord, 'id'>) })),
      tickets: ticketsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SupportTicket, 'id'>) })),
      enquiries: enquiriesSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ContactEnquiry, 'id'>) })),
      auditLogs: logsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AuditLog, 'id'>) })),
      drafts: draftsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AdDraft, 'id'>) })),
      notifications: notifSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AppNotification, 'id'>) })),
      revisions: revsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CmsRevision, 'id'>) })),
      privateSettings,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admin/bundle');
  }
}

export async function adminSendNotification(
  recipientUid: string,
  title: string,
  message: string,
  type: AppNotification['type'],
  actorUid: string,
  actorEmail: string,
) {
  try {
    await addDoc(collection(db, 'notifications'), {
      recipientUid,
      audience: 'customer',
      title: title.slice(0, 140),
      message: message.slice(0, 500),
      type,
      read: false,
      createdAt: serverTimestamp(),
    });
    await logAdminAction(actorUid, actorEmail, 'SEND_NOTIFICATION', recipientUid, title);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'notifications');
  }
}

export async function fetchCmsRevisions(): Promise<CmsRevision[]> {
  try {
    const snap = await getDocs(query(collection(db, 'cmsRevisions'), orderBy('createdAt', 'desc'), limit(25)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CmsRevision, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'cmsRevisions');
  }
}

export async function savePublicSiteSettings(
  settings: SiteSettings,
  actorUid: string,
  actorEmail: string,
  mode: 'publish' | 'draft' = 'publish',
  revisionLabel?: string,
) {
  const collectionName = mode === 'publish' ? 'publicSettings' : 'privateSettings';
  const docId = mode === 'publish' ? 'site' : 'siteDraft';
  try {
    await setDoc(doc(db, collectionName, docId), {
      key: docId,
      payload: settings,
      updatedBy: actorUid,
      updatedAt: serverTimestamp(),
    });
    if (mode === 'publish') {
      try {
        await addDoc(collection(db, 'cmsRevisions'), {
          label: (revisionLabel || `Published ${new Date().toLocaleString()}`).slice(0, 160),
          publishedBy: (actorEmail || actorUid).slice(0, 160),
          payload: settings,
          createdAt: serverTimestamp(),
        });
      } catch (revErr) {
        console.warn('CMS revision snapshot skipped:', revErr);
      }
    }
    await logAdminAction(
      actorUid,
      actorEmail,
      mode === 'publish' ? 'PUBLISH_SITE_SETTINGS' : 'SAVE_SITE_DRAFT',
      `${collectionName}/${docId}`,
      `Updated ${settings.websiteName} public website configuration.`,
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${collectionName}/${docId}`);
  }
}

export async function loadSiteDraft(): Promise<SiteSettings | null> {
  try {
    const snap = await getDoc(doc(db, 'privateSettings', 'siteDraft'));
    if (!snap.exists()) return null;
    const payload = snap.data()?.payload as Partial<SiteSettings> | undefined;
    return payload ? { ...DEFAULT_SITE_SETTINGS, ...payload } : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'privateSettings/siteDraft');
  }
}

export async function savePrivateSettings(
  settings: PrivateSettings,
  actorUid: string,
  actorEmail: string,
) {
  try {
    await setDoc(doc(db, 'privateSettings', 'config'), {
      key: 'config',
      payload: settings,
      updatedBy: actorUid,
      updatedAt: serverTimestamp(),
    });
    await logAdminAction(
      actorUid,
      actorEmail,
      'UPDATE_PRIVATE_SETTINGS',
      'privateSettings/config',
      `OTP=${settings.otpEnabled ? 'ON' : 'OFF'}, Email=${settings.emailNotificationsEnabled ? 'ON' : 'OFF'}`,
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'privateSettings/config');
  }
}

export async function seedInitialCmsCollections(actorUid: string, actorEmail: string) {
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'publicSettings', 'site'), {
      key: 'site',
      payload: DEFAULT_SITE_SETTINGS,
      updatedBy: actorUid,
      updatedAt: serverTimestamp(),
    });
    DEFAULT_CATEGORIES.forEach((c) => {
      batch.set(doc(db, 'categories', c.id), { ...c, updatedAt: serverTimestamp() });
    });
    DEFAULT_PACKAGES.forEach((p) => {
      batch.set(doc(db, 'packages', p.id), { ...p, updatedAt: serverTimestamp() });
    });
    DEFAULT_SERVICES.forEach((s) => {
      batch.set(doc(db, 'services', s.id), { ...s, updatedAt: serverTimestamp() });
    });
    DEFAULT_FAQS.forEach((f) => {
      batch.set(doc(db, 'faqs', f.id), { ...f, updatedAt: serverTimestamp() });
    });
    DEFAULT_TESTIMONIALS.forEach((t) => {
      batch.set(doc(db, 'testimonials', t.id), { ...t, updatedAt: serverTimestamp() });
    });
    await batch.commit();
    await logAdminAction(actorUid, actorEmail, 'SEED_DEFAULT_CMS', 'all_catalog', 'Initialized editable site collections.');
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'seed_cms');
  }
}

export async function adminSavePackage(pkg: PricingPackage, actorUid: string, actorEmail: string) {
  const cleanId = (pkg.id || `pkg-${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, '-');
  try {
    await setDoc(doc(db, 'packages', cleanId), {
      name: pkg.name.slice(0, 120),
      platform: pkg.platform,
      description: (pkg.description || '').slice(0, 500),
      adBudgetInr: Number(pkg.adBudgetInr),
      serviceFeeInr: Number(pkg.serviceFeeInr),
      durationDays: Number(pkg.durationDays),
      features: pkg.features.slice(0, 15),
      featured: Boolean(pkg.featured),
      enabled: Boolean(pkg.enabled),
      sortOrder: Number(pkg.sortOrder || 1),
      updatedAt: serverTimestamp(),
    });
    await logAdminAction(actorUid, actorEmail, 'SAVE_PACKAGE', `packages/${cleanId}`, pkg.name);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `packages/${cleanId}`);
  }
}

export async function adminDeletePackage(id: string, actorUid: string, actorEmail: string) {
  try {
    await deleteDoc(doc(db, 'packages', id));
    await logAdminAction(actorUid, actorEmail, 'DELETE_PACKAGE', `packages/${id}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `packages/${id}`);
  }
}

export async function adminSaveCatalogItem(
  col: 'categories' | 'services' | 'faqs' | 'testimonials',
  item: CatalogItem,
  actorUid: string,
  actorEmail: string,
) {
  const cleanId = (item.id || `${col}-${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, '-');
  try {
    await setDoc(doc(db, col, cleanId), {
      title: item.title.slice(0, 180),
      subtitle: (item.subtitle || '').slice(0, 240),
      description: (item.description || '').slice(0, 1200),
      icon: (item.icon || '').slice(0, 64),
      meta: (item.meta || '').slice(0, 200),
      enabled: Boolean(item.enabled),
      sortOrder: Number(item.sortOrder || 1),
      updatedAt: serverTimestamp(),
    });
    await logAdminAction(actorUid, actorEmail, `SAVE_${col.toUpperCase()}`, `${col}/${cleanId}`, item.title);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${col}/${cleanId}`);
  }
}

export async function adminDeleteCatalogItem(
  col: 'categories' | 'services' | 'faqs' | 'testimonials',
  id: string,
  actorUid: string,
  actorEmail: string,
) {
  try {
    await deleteDoc(doc(db, col, id));
    await logAdminAction(actorUid, actorEmail, `DELETE_${col.toUpperCase()}`, `${col}/${id}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `${col}/${id}`);
  }
}

export async function adminUpdateUser(
  uid: string,
  patch: Partial<Pick<UserProfile, 'displayName' | 'businessName' | 'phone' | 'city' | 'status'>>,
  actorUid: string,
  actorEmail: string,
) {
  try {
    await updateDoc(doc(db, 'users', uid), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
    await logAdminAction(actorUid, actorEmail, 'UPDATE_USER', `users/${uid}`, JSON.stringify(patch).slice(0, 200));
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function adminUpdateOrder(
  orderId: string,
  patch: Partial<AdOrder>,
  actorUid: string,
  actorEmail: string,
  notifyCustomer?: { userId: string; title: string; message: string },
) {
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
    if (notifyCustomer) {
      await addDoc(collection(db, 'notifications'), {
        recipientUid: notifyCustomer.userId,
        audience: 'customer',
        title: notifyCustomer.title.slice(0, 140),
        message: notifyCustomer.message.slice(0, 500),
        type: 'order',
        read: false,
        createdAt: serverTimestamp(),
      });
    }
    await logAdminAction(
      actorUid,
      actorEmail,
      'UPDATE_ORDER',
      `orders/${orderId}`,
      `status=${patch.orderStatus || ''}, payment=${patch.paymentStatus || ''}`,
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
  }
}

export async function adminUpsertCampaign(
  campaign: Omit<CampaignRecord, 'id' | 'createdAt' | 'updatedAt'>,
  existingId: string | null,
  actorUid: string,
  actorEmail: string,
) {
  try {
    if (existingId) {
      await updateDoc(doc(db, 'campaigns', existingId), {
        ...campaign,
        updatedAt: serverTimestamp(),
      });
      await logAdminAction(actorUid, actorEmail, 'UPDATE_CAMPAIGN', `campaigns/${existingId}`, campaign.campaignStatus);
      return existingId;
    }
    const ref = await addDoc(collection(db, 'campaigns'), {
      ...campaign,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'orders', campaign.orderId), {
      campaignId: ref.id,
      updatedAt: serverTimestamp(),
    });
    await addDoc(collection(db, 'notifications'), {
      recipientUid: campaign.userId,
      audience: 'customer',
      title: `Campaign Update: ${campaign.orderNumber}`,
      message: `Your ${campaign.platform.toUpperCase()} campaign status is now "${campaign.campaignStatus.replace('_', ' ')}".`,
      type: 'campaign',
      read: false,
      createdAt: serverTimestamp(),
    });
    await logAdminAction(actorUid, actorEmail, 'CREATE_CAMPAIGN', `campaigns/${ref.id}`, campaign.orderNumber);
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'campaigns');
  }
}

export async function adminUpdateTicket(
  ticketId: string,
  status: SupportTicket['status'],
  adminReply: string,
  actorUid: string,
  actorEmail: string,
) {
  try {
    await updateDoc(doc(db, 'supportTickets', ticketId), {
      status,
      adminReply: adminReply.slice(0, 1500),
      updatedAt: serverTimestamp(),
    });
    await logAdminAction(actorUid, actorEmail, 'UPDATE_TICKET', `supportTickets/${ticketId}`, status);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `supportTickets/${ticketId}`);
  }
}

export async function adminUpdateEnquiryStatus(
  enquiryId: string,
  status: ContactEnquiry['status'],
  actorUid: string,
  actorEmail: string,
) {
  try {
    await updateDoc(doc(db, 'enquiries', enquiryId), { status });
    await logAdminAction(actorUid, actorEmail, 'UPDATE_ENQUIRY', `enquiries/${enquiryId}`, status);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `enquiries/${enquiryId}`);
  }
}

export async function adminMarkPaymentStatus(
  paymentId: string,
  orderId: string,
  status: PaymentRecord['status'],
  refundInr: number,
  actorUid: string,
  actorEmail: string,
) {
  try {
    await updateDoc(doc(db, 'payments', paymentId), {
      status,
      refundInr: Math.max(0, Number(refundInr) || 0),
      updatedAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'orders', orderId), {
      paymentStatus: status === 'paid' ? 'paid' : status === 'refunded' ? 'refunded' : status === 'failed' ? 'failed' : 'pending',
      updatedAt: serverTimestamp(),
    });
    await logAdminAction(actorUid, actorEmail, 'UPDATE_PAYMENT', `payments/${paymentId}`, `status=${status}`);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `payments/${paymentId}`);
  }
}

export async function adminVerifyRazorpayOrderLocally(
  order: AdOrder,
  razorpayOrderId: string,
  razorpayPaymentId: string,
) {
  try {
    await addDoc(collection(db, 'payments'), {
      orderId: order.id,
      orderNumber: order.orderNumber,
      userId: order.userId,
      gateway: 'razorpay',
      razorpayOrderId,
      razorpayPaymentId,
      adBudgetInr: order.adBudgetInr,
      serviceFeeInr: order.serviceFeeInr,
      taxInr: order.taxInr,
      refundInr: 0,
      totalAmountInr: order.totalAmountInr,
      currency: 'INR',
      status: 'pending',
      verifiedByServer: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, 'payments');
  }
}
