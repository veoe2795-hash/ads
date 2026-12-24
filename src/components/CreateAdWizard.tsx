import { useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  CreditCard,
  ShieldCheck,
  UploadCloud,
  AlertCircle,
  Loader2,
  FileImage,
  Film,
  Save,
  BookmarkCheck,
  Pencil,
  RefreshCw,
} from 'lucide-react';
import { DynamicIcon, GoogleAdsEmblem, MetaEmblem, YouTubeEmblem } from './Icons.tsx';
import {
  CTA_OPTIONS,
  PLATFORM_OBJECTIVES,
  calculateOrderTotals,
  formatInr,
  generateOrderNumber,
} from '../data/defaults.ts';
import { authFetch } from '../lib/firebase.ts';
import {
  createAdOrder,
  createPendingPayment,
  deleteAdDraft,
  saveAdDraft,
  updatePendingOrderRazorpayId,
  updateUnpaidOrderDetails,
} from '../lib/store.ts';
import type {
  AdDraft,
  AdOrder,
  AdPlatform,
  CatalogItem,
  PricingPackage,
  PublicRoute,
  QuickDraft,
} from '../types/klik.ts';

interface CreateAdWizardProps {
  user: User | null;
  categories: CatalogItem[];
  packages: PricingPackage[];
  draft: QuickDraft;
  activeDraft?: AdDraft | null;
  editingOrder?: AdOrder | null;
  startAtStep?: number;
  onUpdateDraft: (patch: Partial<QuickDraft>) => void;
  onNavigate: (route: PublicRoute) => void;
  onOrderCreated: () => void;
  onDraftSaved?: () => void;
  onClearActive?: () => void;
}

const STEPS = [
  'Platform',
  'Category',
  'Objective',
  'Business',
  'Creative',
  'Budget',
  'Summary',
  'Payment',
];

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if ((window as unknown as { Razorpay?: unknown }).Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export function CreateAdWizard({
  user,
  categories,
  packages,
  draft,
  activeDraft,
  editingOrder,
  startAtStep,
  onUpdateDraft,
  onNavigate,
  onOrderCreated,
  onDraftSaved,
  onClearActive,
}: CreateAdWizardProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const initializedRef = useRef(false);
  const [step, setStep] = useState(1);
  const [draftId, setDraftId] = useState<string | null>(activeDraft?.id || null);
  const [draftSaveState, setDraftSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [lastSavedAt, setLastSavedAt] = useState<string>('');

  // Business Details
  const [businessName, setBusinessName] = useState('');
  const [businessDescription, setBusinessDescription] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [contactNumber, setContactNumber] = useState('');
  const [location, setLocation] = useState('');
  const [targetAudience, setTargetAudience] = useState('');
  const [targetAgeGroup, setTargetAgeGroup] = useState('18-45');
  const [preferredLanguage, setPreferredLanguage] = useState('English & Hindi');

  // Creative Details
  const [adHeadline, setAdHeadline] = useState('');
  const [adDescription, setAdDescription] = useState('');
  const [callToAction, setCallToAction] = useState(CTA_OPTIONS[0]);
  const [uploading, setUploading] = useState(false);

  // Budget & Package
  const activePackages = packages.filter((p) => p.enabled);
  const initialPkg =
    activePackages.find((p) => p.id === draft.packageId) ||
    activePackages.find((p) => p.platform === draft.platform) ||
    activePackages[0];
  const [selectedPkgId, setSelectedPkgId] = useState<string>(initialPkg?.id || 'custom');
  const [customBudget, setCustomBudget] = useState<number>(initialPkg?.adBudgetInr || 3000);
  const [customDuration, setCustomDuration] = useState<number>(initialPkg?.durationDays || 7);

  // Order & Payment state
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [createdOrder, setCreatedOrder] = useState<{
    id: string;
    orderNumber: string;
    totalAmountInr: number;
    adBudgetInr: number;
    serviceFeeInr: number;
    taxInr: number;
    paymentStatus?: string;
  } | null>(null);
  const [paymentMessage, setPaymentMessage] = useState<{ type: 'info' | 'warn' | 'ok' | 'err'; text: string } | null>(null);
  const [paymentVerified, setPaymentVerified] = useState(false);

  // Hydrate wizard once when resuming a draft or editing/retrying an unpaid order
  useEffect(() => {
    if (activeDraft) {
      setDraftId(activeDraft.id);
      onUpdateDraft({
        platform: activeDraft.platform,
        category: activeDraft.category || categories[0]?.title || 'Other',
        objective: activeDraft.objective,
        creativeUrl: activeDraft.creativeUrl || '',
        creativeName: activeDraft.creativeName || '',
        creativeType: activeDraft.creativeType || 'none',
        packageId: activeDraft.packageId,
      });
      setBusinessName(activeDraft.businessName || '');
      setBusinessDescription(activeDraft.businessDescription || '');
      setWebsiteUrl(activeDraft.websiteUrl || '');
      setWhatsappNumber(activeDraft.whatsappNumber || '');
      setContactNumber(activeDraft.contactNumber || '');
      setLocation(activeDraft.location || '');
      setTargetAudience(activeDraft.targetAudience || '');
      setTargetAgeGroup(activeDraft.targetAgeGroup || '18-45');
      setPreferredLanguage(activeDraft.preferredLanguage || 'English & Hindi');
      setAdHeadline(activeDraft.adHeadline || '');
      setAdDescription(activeDraft.adDescription || '');
      setCallToAction(activeDraft.callToAction || CTA_OPTIONS[0]);
      setSelectedPkgId(activeDraft.packageId || 'custom');
      setCustomBudget(activeDraft.adBudgetInr || 3000);
      setCustomDuration(activeDraft.durationDays || 7);
      setStep(Math.min(7, Math.max(1, startAtStep || activeDraft.currentStep || 1)));
      setCreatedOrder(null);
      setPaymentVerified(false);
    } else if (editingOrder) {
      setDraftId(null);
      onUpdateDraft({
        platform: editingOrder.platform,
        category: editingOrder.category,
        objective: editingOrder.objective,
        creativeUrl: editingOrder.creativeUrl || '',
        creativeName: editingOrder.creativeName || '',
        creativeType: editingOrder.creativeType || 'none',
        packageId: editingOrder.packageId,
      });
      setBusinessName(editingOrder.businessName || '');
      setBusinessDescription(editingOrder.businessDescription || '');
      setWebsiteUrl(editingOrder.websiteUrl || '');
      setWhatsappNumber(editingOrder.whatsappNumber || '');
      setContactNumber(editingOrder.contactNumber || '');
      setLocation(editingOrder.location || '');
      setTargetAudience(editingOrder.targetAudience || '');
      setTargetAgeGroup(editingOrder.targetAgeGroup || '18-45');
      setPreferredLanguage(editingOrder.preferredLanguage || 'English & Hindi');
      setAdHeadline(editingOrder.adHeadline || '');
      setAdDescription(editingOrder.adDescription || '');
      setCallToAction(editingOrder.callToAction || CTA_OPTIONS[0]);
      setSelectedPkgId(editingOrder.packageId || 'custom');
      setCustomBudget(editingOrder.adBudgetInr || 3000);
      setCustomDuration(editingOrder.durationDays || 7);
      const isPaid = editingOrder.paymentStatus === 'paid';
      setPaymentVerified(isPaid);
      setCreatedOrder({
        id: editingOrder.id,
        orderNumber: editingOrder.orderNumber,
        adBudgetInr: editingOrder.adBudgetInr,
        serviceFeeInr: editingOrder.serviceFeeInr,
        taxInr: editingOrder.taxInr,
        totalAmountInr: editingOrder.totalAmountInr,
        paymentStatus: editingOrder.paymentStatus,
      });
      setStep(startAtStep || (isPaid ? 8 : 8));
      if (isPaid) {
        setPaymentMessage({
          type: 'ok',
          text: `Order ${editingOrder.orderNumber} is already verified paid and locked for campaign execution.`,
        });
      } else if (startAtStep === 8 || !startAtStep) {
        setPaymentMessage({
          type: editingOrder.paymentStatus === 'failed' ? 'warn' : 'info',
          text:
            editingOrder.paymentStatus === 'failed'
              ? `Previous payment attempt for ${editingOrder.orderNumber} did not complete. You can edit the order or retry Razorpay payment below.`
              : `Resuming unpaid order ${editingOrder.orderNumber}. Complete payment below or click Edit Order.`,
        });
      }
    }
    initializedRef.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeDraft?.id, editingOrder?.id, startAtStep]);

  const selectedPackage = activePackages.find((p) => p.id === selectedPkgId);
  const effectiveBudget = selectedPackage ? selectedPackage.adBudgetInr : customBudget;
  const effectiveServiceFee = selectedPackage ? selectedPackage.serviceFeeInr : Math.max(999, Math.round(customBudget * 0.2));
  const effectiveDuration = selectedPackage ? selectedPackage.durationDays : customDuration;
  const totals = calculateOrderTotals(effectiveBudget, effectiveServiceFee);

  const objectives = PLATFORM_OBJECTIVES[draft.platform] || PLATFORM_OBJECTIVES.meta;
  const validObjective = objectives.some((o) => o.value === draft.objective)
    ? draft.objective
    : objectives[0].value;

  const persistDraftNow = async (statusOverride?: AdDraft['status'], linkedOrderId?: string): Promise<string | null> => {
    if (!user) return null;
    if (editingOrder && editingOrder.paymentStatus === 'paid') return null;
    setDraftSaveState('saving');
    try {
      const safeCreativeUrl =
        draft.creativeUrl && draft.creativeUrl.startsWith('blob:') ? '' : draft.creativeUrl || '';
      const id = await saveAdDraft(
        {
          userId: user.uid,
          customerEmail: user.email || '',
          platform: draft.platform,
          category: draft.category || categories[0]?.title || 'Other',
          objective: validObjective,
          businessName: businessName.trim(),
          businessDescription: businessDescription.trim(),
          websiteUrl: websiteUrl.trim(),
          whatsappNumber: whatsappNumber.trim(),
          contactNumber: contactNumber.trim(),
          location: location.trim(),
          targetAudience: targetAudience.trim(),
          targetAgeGroup,
          preferredLanguage,
          adHeadline: adHeadline.trim(),
          adDescription: adDescription.trim(),
          callToAction,
          creativeUrl: safeCreativeUrl,
          creativeName: draft.creativeName || '',
          creativeType: draft.creativeType || 'none',
          packageId: selectedPkgId,
          adBudgetInr: effectiveBudget,
          durationDays: effectiveDuration,
          currentStep: Math.min(7, step),
          status: statusOverride || 'draft',
          linkedOrderId: linkedOrderId || createdOrder?.id || '',
        },
        draftId,
      );
      setDraftId(id);
      setDraftSaveState('saved');
      setLastSavedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      onDraftSaved?.();
      return id;
    } catch {
      setDraftSaveState('error');
      return null;
    }
  };

  // Debounced auto-save for signed-in customers while filling out the wizard
  useEffect(() => {
    if (!initializedRef.current || !user || createdOrder || editingOrder || paymentVerified) return;
    const hasMeaningfulInput =
      businessName.trim().length >= 2 ||
      adHeadline.trim().length >= 2 ||
      Boolean(draft.creativeName) ||
      step > 1;
    if (!hasMeaningfulInput) return;

    const timer = window.setTimeout(() => {
      void persistDraftNow('draft');
    }, 1400);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    user?.uid,
    draft.platform,
    draft.category,
    validObjective,
    draft.creativeUrl,
    draft.creativeName,
    businessName,
    businessDescription,
    websiteUrl,
    whatsappNumber,
    contactNumber,
    location,
    targetAudience,
    targetAgeGroup,
    preferredLanguage,
    adHeadline,
    adDescription,
    callToAction,
    selectedPkgId,
    customBudget,
    customDuration,
    step,
  ]);

  const handleCreativeUpload = async (file?: File | null) => {
    if (!file) return;
    setError('');
    if (file.size > 25 * 1024 * 1024) {
      setError('Creative file exceeds the 25 MB upload limit.');
      return;
    }
    const isVideo = file.type.startsWith('video/');
    if (!user) {
      onUpdateDraft({
        creativeName: file.name,
        creativeType: isVideo ? 'video' : 'image',
        creativeUrl: URL.createObjectURL(file),
      });
      return;
    }
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await authFetch('/api/uploads', { method: 'POST', body: formData });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Upload failed.');
        return;
      }
      onUpdateDraft({
        creativeName: data.originalName,
        creativeType: data.creativeType,
        creativeUrl: data.url,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to upload file.');
    } finally {
      setUploading(false);
    }
  };

  const validateStep = (targetStep: number): boolean => {
    setError('');
    if (targetStep === 4) {
      if (businessName.trim().length < 2) {
        setError('Please enter your business name.');
        return false;
      }
      if (contactNumber.trim().length < 6) {
        setError('Please enter a valid contact phone number.');
        return false;
      }
      if (location.trim().length < 2) {
        setError('Please enter your target business city or area.');
        return false;
      }
    }
    if (targetStep === 5) {
      if (adHeadline.trim().length < 3) {
        setError('Please enter an ad headline (minimum 3 characters).');
        return false;
      }
    }
    if (targetStep === 6) {
      if (effectiveBudget < 500) {
        setError('Minimum campaign ad budget is ₹500.');
        return false;
      }
      if (effectiveDuration < 1 || effectiveDuration > 365) {
        setError('Campaign duration must be between 1 and 365 days.');
        return false;
      }
    }
    return true;
  };

  const handleNext = () => {
    if (!validateStep(step)) return;
    setStep((s) => Math.min(8, s + 1));
  };

  const handleContinueLater = async () => {
    if (!user) {
      onNavigate('login');
      return;
    }
    await persistDraftNow('draft');
    onClearActive?.();
    onNavigate('dashboard');
  };

  const handleCreateOrUpdateOrder = async () => {
    setError('');
    setPaymentMessage(null);
    if (!user) {
      setError('Please sign in or create an account before placing your order.');
      return;
    }
    if (editingOrder && editingOrder.paymentStatus === 'paid') {
      setError('Paid orders are locked and cannot be edited.');
      return;
    }
    setSaving(true);
    try {
      const safeCreativeUrl =
        draft.creativeUrl && draft.creativeUrl.startsWith('blob:') ? '' : draft.creativeUrl || '';

      if (createdOrder) {
        await updateUnpaidOrderDetails(createdOrder.id, {
          businessName: businessName.trim(),
          businessDescription: businessDescription.trim(),
          websiteUrl: websiteUrl.trim(),
          whatsappNumber: whatsappNumber.trim(),
          contactNumber: contactNumber.trim(),
          location: location.trim(),
          targetAudience: targetAudience.trim(),
          targetAgeGroup,
          preferredLanguage,
          adHeadline: adHeadline.trim(),
          adDescription: adDescription.trim(),
          callToAction,
          creativeUrl: safeCreativeUrl,
          creativeName: draft.creativeName || '',
          creativeType: draft.creativeType || 'none',
          packageId: selectedPackage?.id || 'custom',
          packageName: selectedPackage?.name || 'Custom Budget Plan',
          adBudgetInr: totals.adBudgetInr,
          serviceFeeInr: totals.serviceFeeInr,
          taxInr: totals.taxInr,
          totalAmountInr: totals.totalAmountInr,
          durationDays: effectiveDuration,
        });
        setCreatedOrder({
          ...createdOrder,
          ...totals,
        });
        onOrderCreated();
        setStep(8);
        setPaymentMessage({
          type: 'info',
          text: `Order ${createdOrder.orderNumber} updated. Proceed with Razorpay Checkout below.`,
        });
        return;
      }

      const orderNumber = generateOrderNumber();
      const orderId = await createAdOrder({
        orderNumber,
        userId: user.uid,
        customerEmail: user.email || '',
        customerName: user.displayName || user.email?.split('@')[0] || 'Customer',
        platform: draft.platform,
        category: draft.category || categories[0]?.title || 'Other',
        objective: validObjective,
        businessName: businessName.trim(),
        businessDescription: businessDescription.trim(),
        websiteUrl: websiteUrl.trim(),
        whatsappNumber: whatsappNumber.trim(),
        contactNumber: contactNumber.trim(),
        location: location.trim(),
        targetAudience: targetAudience.trim(),
        targetAgeGroup,
        preferredLanguage,
        adHeadline: adHeadline.trim(),
        adDescription: adDescription.trim(),
        callToAction,
        creativeUrl: safeCreativeUrl,
        creativeName: draft.creativeName || '',
        creativeType: draft.creativeType || 'none',
        packageId: selectedPackage?.id || 'custom',
        packageName: selectedPackage?.name || 'Custom Budget Plan',
        adBudgetInr: totals.adBudgetInr,
        serviceFeeInr: totals.serviceFeeInr,
        taxInr: totals.taxInr,
        totalAmountInr: totals.totalAmountInr,
        durationDays: effectiveDuration,
      });

      // Keep draft linked until payment is verified so customer never loses progress if payment fails
      await persistDraftNow('submitted', orderId);

      setCreatedOrder({
        id: orderId,
        orderNumber,
        ...totals,
      });
      onOrderCreated();
      setStep(8);
      setPaymentMessage({
        type: 'info',
        text: `Order ${orderNumber} saved in database as Pending Payment. Proceed with Razorpay Checkout below.`,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save order.');
    } finally {
      setSaving(false);
    }
  };

  const handleRazorpayCheckout = async () => {
    if (!createdOrder || !user || paymentVerified) return;
    setSaving(true);
    setError('');
    setPaymentMessage(null);
    try {
      const idempotencyKey = `${createdOrder.id}:${createdOrder.totalAmountInr}`;
      const res = await authFetch('/api/payments/razorpay/create-order', {
        method: 'POST',
        body: JSON.stringify({
          orderId: createdOrder.id,
          orderNumber: createdOrder.orderNumber,
          adBudgetInr: createdOrder.adBudgetInr,
          serviceFeeInr: createdOrder.serviceFeeInr,
          taxInr: createdOrder.taxInr,
          idempotencyKey,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.code === 'RAZORPAY_NOT_CONFIGURED') {
          await createPendingPayment({
            orderId: createdOrder.id,
            orderNumber: createdOrder.orderNumber,
            userId: user.uid,
            gateway: 'razorpay',
            adBudgetInr: createdOrder.adBudgetInr,
            serviceFeeInr: createdOrder.serviceFeeInr,
            taxInr: createdOrder.taxInr,
            totalAmountInr: createdOrder.totalAmountInr,
            currency: 'INR',
            status: 'pending',
          });
          setPaymentMessage({
            type: 'warn',
            text: data.error || 'Razorpay server keys are not configured yet. Your order remains Pending Payment until verified.',
          });
        } else {
          setPaymentMessage({ type: 'err', text: data.error || 'Could not initiate payment.' });
        }
        return;
      }

      await updatePendingOrderRazorpayId(createdOrder.id, data.razorpayOrderId);
      await createPendingPayment({
        orderId: createdOrder.id,
        orderNumber: createdOrder.orderNumber,
        userId: user.uid,
        gateway: 'razorpay',
        razorpayOrderId: data.razorpayOrderId,
        adBudgetInr: createdOrder.adBudgetInr,
        serviceFeeInr: createdOrder.serviceFeeInr,
        taxInr: createdOrder.taxInr,
        totalAmountInr: createdOrder.totalAmountInr,
        currency: 'INR',
        status: 'created',
      });

      const loaded = await loadRazorpayScript();
      if (!loaded) {
        setPaymentMessage({ type: 'err', text: 'Could not load Razorpay Checkout script.' });
        return;
      }

      const RazorpayCtor = (
        window as unknown as {
          Razorpay: new (opts: Record<string, unknown>) => {
            open: () => void;
            on: (event: string, cb: (resp: Record<string, unknown>) => void) => void;
          };
        }
      ).Razorpay;

      const rzp = new RazorpayCtor({
        key: data.keyId,
        amount: data.amountPaise,
        currency: data.currency,
        name: 'Klik Ads',
        description: `Order ${createdOrder.orderNumber}`,
        order_id: data.razorpayOrderId,
        prefill: { email: user.email || '', contact: contactNumber },
        theme: { color: '#0B5CFF' },
        modal: {
          ondismiss: () => {
            void persistDraftNow('payment_failed', createdOrder.id);
            setPaymentMessage({
              type: 'warn',
              text: 'Checkout closed before payment completed. Your ad details are safely saved — you can Edit Order or Retry Payment anytime from My Saved Ads.',
            });
          },
        },
        handler: async (response: Record<string, string>) => {
          try {
            const verifyRes = await authFetch('/api/payments/razorpay/verify', {
              method: 'POST',
              body: JSON.stringify(response),
            });
            const verifyData = await verifyRes.json();
            if (verifyRes.ok && verifyData.verified) {
              setPaymentVerified(true);
              if (draftId) {
                await deleteAdDraft(draftId).catch(() => undefined);
                setDraftId(null);
              }
              onOrderCreated();
              onDraftSaved?.();
              onClearActive?.();
              setPaymentMessage({
                type: 'ok',
                text: `Payment signature verified on server (ID: ${verifyData.razorpayPaymentId}). Our team will review your campaign shortly.`,
              });
            } else {
              await updateUnpaidOrderDetails(createdOrder.id, { paymentStatus: 'failed' }).catch(() => undefined);
              await persistDraftNow('payment_failed', createdOrder.id);
              onOrderCreated();
              setPaymentMessage({
                type: 'err',
                text: verifyData.error || 'Signature verification failed. Payment not marked as paid.',
              });
            }
          } catch {
            setPaymentMessage({ type: 'err', text: 'Network error during payment verification.' });
          }
        },
      });

      if (typeof rzp.on === 'function') {
        rzp.on('payment.failed', () => {
          void updateUnpaidOrderDetails(createdOrder.id, { paymentStatus: 'failed' }).catch(() => undefined);
          void persistDraftNow('payment_failed', createdOrder.id);
          onOrderCreated();
          setPaymentMessage({
            type: 'err',
            text: 'Payment attempt failed. Your draft and order details are preserved so you can edit or retry payment anytime.',
          });
        });
      }

      rzp.open();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start Razorpay checkout.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-[1040px] mx-auto px-4 lg:px-6 py-8 animate-klik-enter">
      <div className="klik-card-frame rounded-2xl overflow-hidden">
        {/* Header Bar */}
        <div className="bg-gradient-to-r from-[#0B5CFF] to-[#1D78FF] px-6 py-4 flex flex-wrap items-center justify-between gap-3 text-white">
          <div>
            <h1 className="text-xl font-extrabold">
              {createdOrder ? `Order ${createdOrder.orderNumber}` : draftId ? 'Resume Saved Ad Draft' : 'Create Your Advertising Order'}
            </h1>
            <p className="text-xs text-blue-100 mt-0.5">
              Complete all 8 steps to submit your Meta, Google, or YouTube campaign. Progress auto-saves for signed-in users.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {user && !createdOrder && !paymentVerified && draftSaveState !== 'idle' && (
              <span className="inline-flex items-center gap-1 bg-white/15 text-white text-[11px] font-semibold px-3 py-1 rounded-full">
                {draftSaveState === 'saving' ? (
                  <>
                    <Loader2 className="h-3 w-3 animate-spin" /> Saving...
                  </>
                ) : draftSaveState === 'saved' ? (
                  <>
                    <BookmarkCheck className="h-3 w-3" /> Saved {lastSavedAt}
                  </>
                ) : (
                  'Save failed'
                )}
              </span>
            )}
            <div className="bg-white text-[#0B5CFF] text-xs font-extrabold px-3.5 py-1.5 rounded-full tabular-nums">
              Step {step} of 8
            </div>
          </div>
        </div>

        {/* Stepper */}
        <div className="px-6 py-3 bg-[#F4F8FF] border-b border-[#DCEAFE] overflow-x-auto klik-subtle-scroll">
          <div className="flex items-center gap-2 min-w-max">
            {STEPS.map((label, idx) => {
              const s = idx + 1;
              const active = step === s;
              const done = step > s;
              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => (s < step && !paymentVerified ? setStep(s) : null)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-[#0B5CFF] text-white'
                      : done
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 cursor-pointer'
                      : 'text-[#52658A]'
                  }`}
                >
                  <span className="tabular-nums">{done ? '✓' : s}</span>
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Body */}
        <div className="p-6 sm:p-7">
          {error && (
            <div className="mb-5 rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm font-medium text-rose-800 flex items-start gap-2">
              <AlertCircle className="h-4.5 w-4.5 shrink-0 mt-0.5" />
              {error}
            </div>
          )}

          {step === 1 && (
            <div>
              <h2 className="text-lg font-extrabold text-[#0B1E4B] mb-1">1. Select Advertising Platform</h2>
              <p className="text-sm text-[#52658A] mb-5">Choose where your campaign will run.</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {([
                  { id: 'meta', name: 'Meta Ads', desc: 'Facebook & Instagram Feed, Reels, Stories, WhatsApp' },
                  { id: 'google', name: 'Google Ads', desc: 'Search, Call-Only & high-intent local ads' },
                  { id: 'youtube', name: 'YouTube Ads', desc: 'Skippable & video action campaigns via Google Ads' },
                ] as { id: AdPlatform; name: string; desc: string }[]).map((p) => {
                  const selected = draft.platform === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() =>
                        onUpdateDraft({ platform: p.id, objective: PLATFORM_OBJECTIVES[p.id][0].value })
                      }
                      className={`rounded-2xl border p-5 text-left transition-all cursor-pointer ${
                        selected
                          ? 'border-[#0B5CFF] bg-[#F0F6FF] ring-2 ring-[#0B5CFF]/25'
                          : 'border-[#D7E5FB] hover:bg-[#F8FBFF]'
                      }`}
                    >
                      <div className="mb-3">
                        {p.id === 'meta' && <MetaEmblem className="h-8 w-8" />}
                        {p.id === 'google' && <GoogleAdsEmblem className="h-8 w-8" />}
                        {p.id === 'youtube' && <YouTubeEmblem className="h-7 w-9" />}
                      </div>
                      <div className="font-extrabold text-[#0B1E4B]">{p.name}</div>
                      <div className="text-xs text-[#52658A] mt-1 leading-relaxed">{p.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step === 2 && (
            <div>
              <h2 className="text-lg font-extrabold text-[#0B1E4B] mb-1">2. Select Business Category</h2>
              <p className="text-sm text-[#52658A] mb-5">Helps us match compliant targeting and policy templates.</p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {categories
                  .filter((c) => c.enabled)
                  .map((cat) => {
                    const selected = draft.category === cat.title;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => onUpdateDraft({ category: cat.title })}
                        className={`rounded-xl border p-4 text-center transition-all cursor-pointer ${
                          selected
                            ? 'border-[#0B5CFF] bg-[#F0F6FF] ring-2 ring-[#0B5CFF]/20'
                            : 'border-[#D7E5FB] hover:bg-[#F8FBFF]'
                        }`}
                      >
                        <div className="h-10 w-10 mx-auto rounded-xl bg-[#EAF3FF] text-[#0B5CFF] flex items-center justify-center mb-2">
                          <DynamicIcon name={cat.icon} className="h-5 w-5" />
                        </div>
                        <div className="text-sm font-bold text-[#0B1E4B]">{cat.title}</div>
                        {cat.subtitle && <div className="text-[11px] text-[#52658A]">{cat.subtitle}</div>}
                      </button>
                    );
                  })}
              </div>
            </div>
          )}

          {step === 3 && (
            <div>
              <h2 className="text-lg font-extrabold text-[#0B1E4B] mb-1">
                3. Select Objective for {draft.platform === 'meta' ? 'Meta Ads' : draft.platform === 'google' ? 'Google Ads' : 'YouTube Ads'}
              </h2>
              <p className="text-sm text-[#52658A] mb-5">
                Showing only advertising objectives supported on your chosen platform.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {objectives.map((obj) => {
                  const selected = validObjective === obj.value;
                  return (
                    <button
                      key={obj.value}
                      type="button"
                      onClick={() => onUpdateDraft({ objective: obj.value })}
                      className={`rounded-xl border p-4 text-left transition-all cursor-pointer ${
                        selected
                          ? 'border-[#0B5CFF] bg-[#F0F6FF] ring-2 ring-[#0B5CFF]/20'
                          : 'border-[#D7E5FB] hover:bg-[#F8FBFF]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[#0B1E4B]">{obj.label}</span>
                        {selected && <CheckCircle2 className="h-4.5 w-4.5 text-[#0B5CFF]" />}
                      </div>
                      <p className="text-xs text-[#52658A] mt-1">{obj.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <h2 className="text-lg font-extrabold text-[#0B1E4B]">4. Customer Business Details</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#0B1E4B] mb-1">Business Name *</label>
                  <input
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    placeholder="e.g. BrightSkill Computer Classes"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#C6DAF9] text-sm focus:border-[#0B5CFF] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#0B1E4B] mb-1">Target City / Location *</label>
                  <input
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="e.g. Pune, Maharashtra (10 km radius)"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#C6DAF9] text-sm focus:border-[#0B5CFF] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#0B1E4B] mb-1">Contact Number *</label>
                  <input
                    value={contactNumber}
                    onChange={(e) => setContactNumber(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#C6DAF9] text-sm focus:border-[#0B5CFF] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#0B1E4B] mb-1">WhatsApp Number</label>
                  <input
                    value={whatsappNumber}
                    onChange={(e) => setWhatsappNumber(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#C6DAF9] text-sm focus:border-[#0B5CFF] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#0B1E4B] mb-1">Website URL (Optional)</label>
                  <input
                    value={websiteUrl}
                    onChange={(e) => setWebsiteUrl(e.target.value)}
                    placeholder="https://yourbusiness.com"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#C6DAF9] text-sm focus:border-[#0B5CFF] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#0B1E4B] mb-1">Target Age Group</label>
                  <select
                    value={targetAgeGroup}
                    onChange={(e) => setTargetAgeGroup(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#C6DAF9] text-sm bg-white focus:border-[#0B5CFF] focus:outline-none"
                  >
                    <option value="18-24">18–24</option>
                    <option value="18-35">18–35</option>
                    <option value="18-45">18–45</option>
                    <option value="25-55">25–55</option>
                    <option value="18-65+">All Adults (18–65+)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#0B1E4B] mb-1">Target Audience Interests</label>
                  <input
                    value={targetAudience}
                    onChange={(e) => setTargetAudience(e.target.value)}
                    placeholder="e.g. Students, Parents, Job Seekers"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#C6DAF9] text-sm focus:border-[#0B5CFF] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#0B1E4B] mb-1">Preferred Language</label>
                  <input
                    value={preferredLanguage}
                    onChange={(e) => setPreferredLanguage(e.target.value)}
                    placeholder="English, Hindi, Marathi..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#C6DAF9] text-sm focus:border-[#0B5CFF] focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0B1E4B] mb-1">Business Description</label>
                <textarea
                  value={businessDescription}
                  onChange={(e) => setBusinessDescription(e.target.value)}
                  rows={3}
                  placeholder="Describe your product, offer, or service clearly for our campaign review team."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#C6DAF9] text-sm focus:border-[#0B5CFF] focus:outline-none"
                />
              </div>
            </div>
          )}

          {step === 5 && (
            <div className="space-y-4">
              <h2 className="text-lg font-extrabold text-[#0B1E4B]">5. Upload Creative &amp; Ad Copy</h2>
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime"
                className="hidden"
                onChange={(e) => handleCreativeUpload(e.target.files?.[0])}
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
                className="w-full rounded-2xl border-2 border-dashed border-[#B7D2FA] bg-[#F5F9FF] hover:bg-[#EAF3FF] transition-colors p-6 flex flex-col items-center justify-center text-center cursor-pointer"
              >
                {uploading ? (
                  <>
                    <Loader2 className="h-8 w-8 text-[#0B5CFF] animate-spin mb-2" />
                    <div className="text-sm font-bold text-[#0B1E4B]">Uploading securely to server...</div>
                  </>
                ) : draft.creativeName ? (
                  <>
                    {draft.creativeType === 'video' ? (
                      <Film className="h-8 w-8 text-[#0B5CFF] mb-2" />
                    ) : (
                      <FileImage className="h-8 w-8 text-[#0B5CFF] mb-2" />
                    )}
                    <div className="text-sm font-bold text-[#0B5CFF]">{draft.creativeName}</div>
                    <div className="text-xs text-[#52658A] mt-0.5">Click to replace file (JPG, PNG, WebP, MP4, WebM, MOV · max 25 MB)</div>
                  </>
                ) : (
                  <>
                    <UploadCloud className="h-8 w-8 text-[#0B5CFF] mb-2" />
                    <div className="text-sm font-bold text-[#0B1E4B]">Click to Upload Image or Video Creative</div>
                    <div className="text-xs text-[#52658A] mt-0.5">JPG, PNG, WebP, GIF, MP4, WebM, or MOV · up to 25 MB</div>
                  </>
                )}
              </button>
              {!user && draft.creativeName && (
                <div className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2">
                  Sign in before Step 8 so your creative can be permanently attached to your order on the server.
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#0B1E4B] mb-1">Ad Headline *</label>
                  <input
                    value={adHeadline}
                    onChange={(e) => setAdHeadline(e.target.value)}
                    maxLength={140}
                    placeholder="e.g. Admissions Open – Flat 20% Off Batch Fee"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#C6DAF9] text-sm focus:border-[#0B5CFF] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#0B1E4B] mb-1">Call To Action</label>
                  <select
                    value={callToAction}
                    onChange={(e) => setCallToAction(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#C6DAF9] text-sm bg-white focus:border-[#0B5CFF] focus:outline-none"
                  >
                    {CTA_OPTIONS.map((cta) => (
                      <option key={cta} value={cta}>{cta}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#0B1E4B] mb-1">Primary Ad Text / Description</label>
                <textarea
                  value={adDescription}
                  onChange={(e) => setAdDescription(e.target.value)}
                  rows={3}
                  maxLength={600}
                  placeholder="Write the main message viewers will see above or beside your ad creative."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#C6DAF9] text-sm focus:border-[#0B5CFF] focus:outline-none"
                />
              </div>
            </div>
          )}

          {step === 6 && (
            <div className="space-y-5">
              <h2 className="text-lg font-extrabold text-[#0B1E4B]">6. Choose Campaign Budget &amp; Duration</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {activePackages.map((pkg) => {
                  const selected = selectedPkgId === pkg.id;
                  return (
                    <button
                      key={pkg.id}
                      type="button"
                      onClick={() => setSelectedPkgId(pkg.id)}
                      className={`rounded-xl border p-4 text-left transition-all cursor-pointer ${
                        selected
                          ? 'border-[#0B5CFF] bg-[#F0F6FF] ring-2 ring-[#0B5CFF]/25'
                          : 'border-[#D7E5FB] hover:bg-[#F8FBFF]'
                      }`}
                    >
                      <div className="text-xs font-bold text-[#0B5CFF]">{pkg.durationDays} Days</div>
                      <div className="font-extrabold text-[#0B1E4B] mt-0.5">{pkg.name}</div>
                      <div className="text-sm font-bold text-[#0B1E4B] mt-2 tabular-nums">
                        {formatInr(pkg.adBudgetInr)} ad spend
                      </div>
                      <div className="text-xs text-[#52658A] tabular-nums">
                        + {formatInr(pkg.serviceFeeInr)} fee
                      </div>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setSelectedPkgId('custom')}
                  className={`rounded-xl border p-4 text-left transition-all cursor-pointer ${
                    selectedPkgId === 'custom'
                      ? 'border-[#0B5CFF] bg-[#F0F6FF] ring-2 ring-[#0B5CFF]/25'
                      : 'border-[#D7E5FB] hover:bg-[#F8FBFF]'
                  }`}
                >
                  <div className="text-xs font-bold text-[#52658A]">Flexible</div>
                  <div className="font-extrabold text-[#0B1E4B] mt-0.5">Custom Budget</div>
                  <div className="text-xs text-[#52658A] mt-2">Choose your own spend &amp; days</div>
                </button>
              </div>

              {selectedPkgId === 'custom' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-xl bg-[#F4F8FF] border border-[#DCEAFE] p-4">
                  <div>
                    <label className="block text-xs font-bold text-[#0B1E4B] mb-1">Ad Budget (INR)</label>
                    <input
                      type="number"
                      min={500}
                      step={100}
                      value={customBudget}
                      onChange={(e) => setCustomBudget(Number(e.target.value))}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#C6DAF9] bg-white text-sm font-bold tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#0B1E4B] mb-1">Duration (Days)</label>
                    <input
                      type="number"
                      min={1}
                      max={365}
                      value={customDuration}
                      onChange={(e) => setCustomDuration(Number(e.target.value))}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#C6DAF9] bg-white text-sm font-bold tabular-nums"
                    />
                  </div>
                </div>
              )}

              <div className="rounded-xl bg-[#F4F8FF] border border-[#DCEAFE] p-4 space-y-1.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-[#52658A]">Advertising Budget ({effectiveDuration} days)</span>
                  <span className="font-bold text-[#0B1E4B] tabular-nums">{formatInr(totals.adBudgetInr)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#52658A]">Klik Ads Agency Service Fee</span>
                  <span className="font-bold text-[#0B1E4B] tabular-nums">{formatInr(totals.serviceFeeInr)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#52658A]">GST (18% on Service Fee)</span>
                  <span className="font-bold text-[#0B1E4B] tabular-nums">{formatInr(totals.taxInr)}</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-[#D2E4FD] text-base">
                  <span className="font-extrabold text-[#0B1E4B]">Total Payable (INR)</span>
                  <span className="font-extrabold text-[#0B5CFF] tabular-nums">{formatInr(totals.totalAmountInr)}</span>
                </div>
              </div>
            </div>
          )}

          {step === 7 && (
            <div className="space-y-5">
              <h2 className="text-lg font-extrabold text-[#0B1E4B]">7. Review Order Summary</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <div className="rounded-xl border border-[#D7E5FB] p-4 space-y-2">
                  <div className="font-extrabold text-[#0B1E4B] mb-1">Campaign Details</div>
                  <div className="flex justify-between"><span className="text-[#52658A]">Platform</span><span className="font-bold uppercase">{draft.platform}</span></div>
                  <div className="flex justify-between"><span className="text-[#52658A]">Category</span><span className="font-bold">{draft.category}</span></div>
                  <div className="flex justify-between"><span className="text-[#52658A]">Objective</span><span className="font-bold">{objectives.find((o) => o.value === validObjective)?.label || validObjective}</span></div>
                  <div className="flex justify-between"><span className="text-[#52658A]">Duration</span><span className="font-bold tabular-nums">{effectiveDuration} Days</span></div>
                  <div className="flex justify-between"><span className="text-[#52658A]">Headline</span><span className="font-bold text-right max-w-[60%] truncate">{adHeadline}</span></div>
                </div>
                <div className="rounded-xl border border-[#D7E5FB] p-4 space-y-2">
                  <div className="font-extrabold text-[#0B1E4B] mb-1">Business &amp; Billing</div>
                  <div className="flex justify-between"><span className="text-[#52658A]">Business</span><span className="font-bold">{businessName}</span></div>
                  <div className="flex justify-between"><span className="text-[#52658A]">Location</span><span className="font-bold">{location}</span></div>
                  <div className="flex justify-between"><span className="text-[#52658A]">Ad Budget</span><span className="font-bold tabular-nums">{formatInr(totals.adBudgetInr)}</span></div>
                  <div className="flex justify-between"><span className="text-[#52658A]">Service Fee</span><span className="font-bold tabular-nums">{formatInr(totals.serviceFeeInr)}</span></div>
                  <div className="flex justify-between"><span className="text-[#52658A]">GST (18%)</span><span className="font-bold tabular-nums">{formatInr(totals.taxInr)}</span></div>
                  <div className="flex justify-between pt-2 border-t border-[#E6EFFC] text-base">
                    <span className="font-extrabold">Total</span>
                    <span className="font-extrabold text-[#0B5CFF] tabular-nums">{formatInr(totals.totalAmountInr)}</span>
                  </div>
                </div>
              </div>
              {!user && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 flex flex-col sm:flex-row items-center justify-between gap-3">
                  <div className="text-sm text-amber-900 font-medium">
                    Please log in or sign up to generate your Order ID and proceed to Razorpay payment.
                  </div>
                  <div className="flex gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onNavigate('login')}
                      className="px-4 py-2 rounded-lg bg-[#0B5CFF] text-white text-xs font-bold cursor-pointer"
                    >
                      Login
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('signup')}
                      className="px-4 py-2 rounded-lg border border-[#0B5CFF] text-[#0B5CFF] bg-white text-xs font-bold cursor-pointer"
                    >
                      Sign Up
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {step === 8 && createdOrder && (
            <div className="space-y-5">
              <div className="flex items-center gap-3">
                <div className="h-11 w-11 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                  <CreditCard className="h-6 w-6" />
                </div>
                <div>
                  <h2 className="text-lg font-extrabold text-[#0B1E4B]">
                    Order {createdOrder.orderNumber} {paymentVerified ? '— Payment Verified' : '— Ready for Payment'}
                  </h2>
                  <div className="text-xs text-[#52658A]">
                    Total Payable: <strong className="text-[#0B1E4B] tabular-nums">{formatInr(createdOrder.totalAmountInr)}</strong> (Ad Budget {formatInr(createdOrder.adBudgetInr)} + Fee {formatInr(createdOrder.serviceFeeInr)} + GST {formatInr(createdOrder.taxInr)})
                  </div>
                </div>
              </div>

              {paymentMessage && (
                <div
                  className={`rounded-xl px-4 py-3.5 text-sm font-medium border ${
                    paymentMessage.type === 'ok'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : paymentMessage.type === 'warn'
                      ? 'bg-amber-50 border-amber-200 text-amber-900'
                      : paymentMessage.type === 'err'
                      ? 'bg-rose-50 border-rose-200 text-rose-800'
                      : 'bg-blue-50 border-blue-200 text-blue-900'
                  }`}
                >
                  {paymentMessage.text}
                </div>
              )}

              <div className="rounded-2xl bg-[#F4F8FF] border border-[#DCEAFE] p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="flex items-start gap-2.5 text-xs text-[#2B406A]">
                  <ShieldCheck className="h-5 w-5 text-[#12A150] shrink-0" />
                  <div>
                    <div className="font-bold text-[#0B1E4B]">Server-Verified Razorpay Checkout</div>
                    Orders are only marked Paid after HMAC SHA-256 signature verification or verified Razorpay webhook.
                  </div>
                </div>
                <div className="flex flex-wrap gap-2.5 shrink-0">
                  {!paymentVerified && (
                    <>
                      <button
                        type="button"
                        onClick={() => setStep(4)}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#C6DAF9] bg-white text-[#0B1E4B] font-bold text-xs cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit Order
                      </button>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={handleRazorpayCheckout}
                        className="klik-btn-primary px-6 py-2.5 rounded-xl text-white font-bold text-sm inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                      >
                        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                        {paymentMessage?.type === 'err' || paymentMessage?.type === 'warn' ? 'Retry Payment' : 'Pay with Razorpay'}
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      onClearActive?.();
                      onNavigate('dashboard');
                    }}
                    className="px-5 py-2.5 rounded-xl border border-[#C6DAF9] bg-white text-[#0B1E4B] font-bold text-sm cursor-pointer"
                  >
                    Go to Dashboard
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Footer Navigation */}
          {step < 8 && (
            <div className="mt-7 pt-5 border-t border-[#E6EFFC] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={step === 1}
                  onClick={() => {
                    setError('');
                    setStep((s) => Math.max(1, s - 1));
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#D7E5FB] text-sm font-bold text-[#0B1E4B] hover:bg-[#F4F8FF] disabled:opacity-40 cursor-pointer"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Back
                </button>
                {user && !createdOrder && (
                  <>
                    <button
                      type="button"
                      onClick={() => void persistDraftNow('draft')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#C6DAF9] bg-white text-xs font-bold text-[#0B5CFF] hover:bg-[#EAF3FF] cursor-pointer"
                    >
                      <Save className="h-3.5 w-3.5" />
                      Save Draft
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleContinueLater()}
                      className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold text-[#52658A] hover:text-[#0B1E4B] cursor-pointer"
                    >
                      Continue Later
                    </button>
                  </>
                )}
              </div>

              {step < 7 ? (
                <button
                  type="button"
                  onClick={handleNext}
                  className="klik-btn-primary inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl text-white text-sm font-bold cursor-pointer"
                >
                  Next Step
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={saving || !user}
                  onClick={handleCreateOrUpdateOrder}
                  className="klik-btn-primary inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-white text-sm font-bold cursor-pointer disabled:opacity-50"
                >
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  {createdOrder ? 'Save Changes & Continue to Payment' : 'Confirm & Proceed to Payment'}
                  <ArrowRight className="h-4 w-4" />
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
