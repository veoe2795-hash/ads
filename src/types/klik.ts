export type AdPlatform = 'meta' | 'google' | 'youtube';

export type OrderStatus =
  | 'pending_payment'
  | 'under_review'
  | 'approved'
  | 'campaign_created'
  | 'active'
  | 'rejected'
  | 'completed';

export type PaymentStatus = 'unpaid' | 'pending' | 'paid' | 'failed' | 'refunded';

export type IntegrationStatus =
  | 'not_connected'
  | 'pending_authorization'
  | 'connected'
  | 'api_error'
  | 'campaign_created'
  | 'campaign_active';

export type PublicRoute =
  | 'home'
  | 'create-ad'
  | 'services'
  | 'pricing'
  | 'dashboard'
  | 'help'
  | 'contact'
  | 'login'
  | 'signup'
  | 'forgot-password'
  | 'admin'
  | 'terms'
  | 'privacy'
  | 'refund';

export interface NavItemConfig {
  id: string;
  label: string;
  route: PublicRoute;
  visible: boolean;
}

export interface HomepageSectionConfig {
  id: 'hero' | 'categories' | 'creator_why' | 'how_it_works' | 'services_preview' | 'testimonials';
  label: string;
  enabled: boolean;
}

export interface SiteSettings {
  websiteName: string;
  tagline: string;
  websiteEmail: string;
  whatsappNumber: string;
  contactNumber: string;
  currency: 'INR';
  logoUrl: string;
  faviconUrl: string;
  primaryColor: string;
  accentColor: string;
  facebookUrl: string;
  instagramUrl: string;
  youtubeUrl: string;
  googleUrl: string;
  showAdminLink: boolean;
  adminLinkLocation: 'navbar' | 'footer' | 'both';
  maintenanceMode: boolean;
  registrationEnabled: boolean;
  seoTitle: string;
  seoDescription: string;
  bannerEnabled: boolean;
  bannerText: string;
  heroTitleTop: string;
  heroTitleHighlight: string;
  heroSubtitle: string;
  heroImageUrl: string;
  heroBgImageUrl?: string;
  heroBgColor?: string;
  pageBgColor?: string;
  cardBorderColor?: string;
  cardRadiusPx?: number;
  animationsEnabled?: boolean;
  heroPrimaryBtnText: string;
  heroPrimaryBtnLink?: string;
  heroSecondaryBtnText: string;
  heroSecondaryBtnLink?: string;
  dashboardCardTitle: string;
  dashboardCardSubtitle: string;
  dashboardCardBtnText: string;
  categoriesHeading: string;
  creatorHeading: string;
  whyHeading: string;
  footerHelpLabel: string;
  footerWhatsappText: string;
  footerCopyrightText?: string;
  emailLoginEnabled?: boolean;
  otpLoginEnabled?: boolean;
  whyItems: { title: string; subtitle: string; icon: string }[];
  howSteps: { step: number; title: string; subtitle: string; icon: string }[];
  navItems: NavItemConfig[];
  sectionsOrder: HomepageSectionConfig[];
  termsText: string;
  privacyText: string;
  refundText: string;
}

export interface PrivateSettings {
  otpEnabled: boolean;
  otpProvider: string;
  otpSenderId: string;
  otpExpiryMinutes: number;
  otpMaxAttempts: number;
  emailNotificationsEnabled: boolean;
  emailFromLabel: string;
  razorpayEnabled: boolean;
  razorpayMode: 'test' | 'live';
  whatsappNotificationsEnabled: boolean;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  businessName?: string;
  phone?: string;
  whatsapp?: string;
  city?: string;
  status: 'active' | 'blocked';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PricingPackage {
  id: string;
  name: string;
  platform: 'meta' | 'google' | 'youtube' | 'multi';
  description?: string;
  adBudgetInr: number;
  serviceFeeInr: number;
  durationDays: number;
  features: string[];
  featured?: boolean;
  enabled: boolean;
  sortOrder: number;
}

export interface CatalogItem {
  id: string;
  title: string;
  subtitle?: string;
  description?: string;
  icon?: string;
  meta?: string;
  enabled: boolean;
  sortOrder: number;
}

export interface AdOrder {
  id: string;
  orderNumber: string;
  userId: string;
  customerEmail: string;
  customerName?: string;
  platform: AdPlatform;
  category: string;
  objective: string;
  businessName: string;
  businessDescription?: string;
  websiteUrl?: string;
  whatsappNumber?: string;
  contactNumber: string;
  location: string;
  targetAudience?: string;
  targetAgeGroup?: string;
  preferredLanguage?: string;
  adHeadline: string;
  adDescription?: string;
  callToAction?: string;
  creativeUrl?: string;
  creativeName?: string;
  creativeType?: 'image' | 'video' | 'none';
  packageId?: string;
  packageName?: string;
  adBudgetInr: number;
  serviceFeeInr: number;
  taxInr: number;
  totalAmountInr: number;
  durationDays: number;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  razorpayOrderId?: string;
  campaignId?: string;
  adminNotes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PaymentRecord {
  id: string;
  orderId: string;
  orderNumber: string;
  userId: string;
  gateway: 'razorpay' | 'manual_admin';
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  adBudgetInr: number;
  serviceFeeInr: number;
  taxInr: number;
  refundInr?: number;
  totalAmountInr: number;
  currency: 'INR';
  status: 'created' | 'pending' | 'paid' | 'failed' | 'refunded';
  verifiedByServer: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CampaignRecord {
  id: string;
  orderId: string;
  orderNumber: string;
  userId: string;
  businessName?: string;
  platform: AdPlatform;
  platformCampaignId?: string;
  integrationStatus: IntegrationStatus;
  campaignStatus: 'draft' | 'pending_review' | 'created' | 'active' | 'paused' | 'rejected' | 'completed';
  budgetInr: number;
  actualSpendInr?: number;
  leadsCount?: number;
  clicksCount?: number;
  impressionsCount?: number;
  metricsAvailable: boolean;
  rejectionReason?: string;
  apiResponseSummary?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AppNotification {
  id: string;
  recipientUid: string;
  audience: 'customer' | 'admin';
  title: string;
  message: string;
  type: 'order' | 'payment' | 'campaign' | 'support' | 'system';
  read: boolean;
  createdAt?: unknown;
}

export interface SupportTicket {
  id: string;
  userId: string;
  customerEmail: string;
  subject: string;
  message: string;
  orderNumber?: string;
  status: 'open' | 'in_progress' | 'resolved';
  adminReply?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ContactEnquiry {
  id: string;
  name: string;
  email: string;
  phone?: string;
  businessType?: string;
  message: string;
  status: 'new' | 'contacted' | 'closed';
  createdAt?: unknown;
}

export interface AuditLog {
  id: string;
  actorUid: string;
  actorEmail: string;
  action: string;
  target: string;
  details?: string;
  createdAt?: unknown;
}

export interface IntegrationProviderStatus {
  id: 'meta' | 'google_ads' | 'youtube_ads' | 'razorpay' | 'otp' | 'email' | 'whatsapp';
  name: string;
  category: 'ad_platform' | 'payment' | 'messaging';
  status: IntegrationStatus;
  configured: boolean;
  missingRequirements: string[];
  complianceNote: string;
  lastCheckedAt: string;
}

export interface QuickDraft {
  platform: AdPlatform;
  category: string;
  objective: string;
  creativeUrl: string;
  creativeName: string;
  creativeType: 'image' | 'video' | 'none';
  packageId?: string;
}

export interface AdDraft {
  id: string;
  userId: string;
  customerEmail?: string;
  platform: AdPlatform;
  category?: string;
  objective?: string;
  businessName?: string;
  businessDescription?: string;
  websiteUrl?: string;
  whatsappNumber?: string;
  contactNumber?: string;
  location?: string;
  targetAudience?: string;
  targetAgeGroup?: string;
  preferredLanguage?: string;
  adHeadline?: string;
  adDescription?: string;
  callToAction?: string;
  creativeUrl?: string;
  creativeName?: string;
  creativeType?: 'image' | 'video' | 'none';
  packageId?: string;
  adBudgetInr?: number;
  durationDays?: number;
  currentStep: number;
  status: 'draft' | 'submitted' | 'payment_failed';
  linkedOrderId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CmsRevision {
  id: string;
  label: string;
  publishedBy: string;
  payload: SiteSettings;
  createdAt?: unknown;
}
