import type {
  AdPlatform,
  CatalogItem,
  PricingPackage,
  PrivateSettings,
  SiteSettings,
} from '../types/klik.ts';

export const HERO_PRESENTER_IMAGE = '/src/assets/images/klik_hero_presenter_1798111604371.jpg';
export const SERVICES_GROWTH_IMAGE = '/src/assets/images/klik_services_growth_1798111596896.jpg';
export const DEMO_STUDIO_IMAGE = '/src/assets/images/klik_demo_studio_1798111597286.jpg';

export const PLATFORM_OBJECTIVES: Record<AdPlatform, { value: string; label: string; desc: string }[]> = {
  meta: [
    { value: 'leads', label: 'Get Leads', desc: 'Collect phone numbers & inquiries via Instant Forms' },
    { value: 'whatsapp', label: 'WhatsApp Messages', desc: 'Drive direct chats on your WhatsApp Business number' },
    { value: 'traffic', label: 'Website Traffic', desc: 'Send shoppers straight to your website or landing page' },
    { value: 'calls', label: 'Phone Calls', desc: 'Get direct incoming calls from nearby customers' },
    { value: 'brand_awareness', label: 'Brand Awareness', desc: 'Reach maximum local people across Facebook & Instagram' },
    { value: 'sales', label: 'Sales & Conversions', desc: 'Optimize delivery for purchases and high-intent actions' },
  ],
  google: [
    { value: 'leads', label: 'Get Leads', desc: 'Capture high-intent searchers ready to enquire' },
    { value: 'traffic', label: 'Website Traffic', desc: 'Bring search clicks directly to your offer page' },
    { value: 'calls', label: 'Phone Calls', desc: 'Run click-to-call ads on Google Search' },
    { value: 'sales', label: 'Sales & Conversions', desc: 'Drive online checkouts and qualified bookings' },
  ],
  youtube: [
    { value: 'brand_awareness', label: 'Brand Awareness', desc: 'Showcase your video ad to targeted viewers' },
    { value: 'traffic', label: 'Website Traffic', desc: 'Drive engaged video viewers to your site' },
    { value: 'leads', label: 'Get Leads', desc: 'Collect signups via video action campaigns' },
    { value: 'sales', label: 'Sales & Conversions', desc: 'Turn YouTube views into product or course sales' },
  ],
};

export const CTA_OPTIONS = [
  'Send Message',
  'Learn More',
  'Call Now',
  'Book Now',
  'Shop Now',
  'Sign Up',
  'Get Offer',
  'Contact Us',
];

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  websiteName: 'Klik Ads',
  tagline: 'Grow Your Business Online',
  websiteEmail: 'support@klikads.in',
  whatsappNumber: '+91 98765 43210',
  contactNumber: '+91 98765 43210',
  currency: 'INR',
  logoUrl: '',
  faviconUrl: '',
  primaryColor: '#0B5CFF',
  accentColor: '#0B1E4B',
  facebookUrl: 'https://facebook.com',
  instagramUrl: 'https://instagram.com',
  youtubeUrl: 'https://youtube.com',
  googleUrl: 'https://ads.google.com',
  showAdminLink: true,
  adminLinkLocation: 'footer',
  maintenanceMode: false,
  registrationEnabled: true,
  seoTitle: 'Klik Ads – Grow Your Business Online',
  seoDescription: 'Create and run Meta Ads, Google Ads, and YouTube Ads from one simple platform.',
  bannerEnabled: false,
  bannerText: '',
  heroTitleTop: 'Grow Your Business',
  heroTitleHighlight: 'with Smart Advertising!',
  heroSubtitle:
    'Create and run your ads on Facebook, Instagram, Google and YouTube — all from one simple platform.',
  heroImageUrl: HERO_PRESENTER_IMAGE,
  heroBgImageUrl: '',
  heroBgColor: '#E7F2FF',
  pageBgColor: '#F4F8FF',
  cardBorderColor: '#D7E5FB',
  cardRadiusPx: 16,
  animationsEnabled: true,
  heroPrimaryBtnText: 'Start Your Ad Now',
  heroPrimaryBtnLink: '/create-ad',
  heroSecondaryBtnText: 'Watch Demo',
  heroSecondaryBtnLink: 'demo',
  dashboardCardTitle: 'Your Ad Dashboard',
  dashboardCardSubtitle: 'Manage all your campaigns in one place.',
  dashboardCardBtnText: 'Go to Dashboard',
  categoriesHeading: 'Choose Your Business Category',
  creatorHeading: 'Create Your Ad',
  whyHeading: 'Why Choose Klik Ads?',
  footerHelpLabel: 'Need Help?',
  footerWhatsappText: 'Chat on WhatsApp',
  footerCopyrightText: '© 2026 Klik Ads. All rights reserved.',
  emailLoginEnabled: true,
  otpLoginEnabled: false,
  whyItems: [
    { title: 'Easy to Use', subtitle: 'Guided 8-step order flow', icon: 'Zap' },
    { title: '100% Secure', subtitle: 'Verified server payments', icon: 'ShieldCheck' },
    { title: 'Real Results', subtitle: 'No fabricated metrics', icon: 'BarChart3' },
    { title: 'Expert Support', subtitle: 'Dedicated ad specialists', icon: 'Headphones' },
    { title: 'Transparent Pricing', subtitle: 'Budget & fee split clearly', icon: 'Wallet' },
    { title: 'Save Time', subtitle: 'One hub for all platforms', icon: 'Clock' },
  ],
  howSteps: [
    { step: 1, title: 'Create Account', subtitle: '(Free)', icon: 'UserPlus' },
    { step: 2, title: 'Make Payment', subtitle: '(Secure)', icon: 'CreditCard' },
    { step: 3, title: 'We Create Your Campaign', subtitle: '', icon: 'Rocket' },
    { step: 4, title: 'Track Results in Real-Time', subtitle: '', icon: 'ShieldCheck' },
  ],
  navItems: [
    { id: 'home', label: 'Home', route: 'home', visible: true },
    { id: 'create-ad', label: 'Create Ad', route: 'create-ad', visible: true },
    { id: 'services', label: 'Our Services', route: 'services', visible: true },
    { id: 'pricing', label: 'Pricing', route: 'pricing', visible: true },
    { id: 'dashboard', label: 'Dashboard', route: 'dashboard', visible: true },
    { id: 'help', label: 'Help', route: 'help', visible: true },
    { id: 'contact', label: 'Contact', route: 'contact', visible: true },
  ],
  sectionsOrder: [
    { id: 'hero', label: 'Hero Banner', enabled: true },
    { id: 'categories', label: 'Business Categories', enabled: true },
    { id: 'creator_why', label: 'Create Your Ad & Why Choose Us', enabled: true },
    { id: 'how_it_works', label: 'How It Works', enabled: true },
    { id: 'services_preview', label: 'Services Showcase', enabled: false },
    { id: 'testimonials', label: 'Customer Testimonials', enabled: false },
  ],
  termsText:
    'By placing an advertising order on Klik Ads, you agree that all campaign creatives, landing pages, and claims must comply with official Meta, Google, and YouTube advertising policies. Klik Ads prepares and manages campaigns only through authorized advertiser assets and reserves the right to pause or decline policy-violating orders before launch.',
  privacyText:
    'Klik Ads collects only the business details, contact information, and campaign assets required to review, bill, and launch your requested advertising orders. Payment secrets are processed strictly server-side via Razorpay, and customer data is isolated by account role so other advertisers cannot access your orders or reports.',
  refundText:
    'Advertising budgets paid into your order are separated from the Klik Ads agency service fee and applicable GST. If an order is rejected during policy review prior to platform spend, the unspent ad budget is eligible for refund after verification. Once a platform begins delivering impressions, actual ad spend billed by Meta or Google is non-refundable.',
};

export const DEFAULT_PRIVATE_SETTINGS: PrivateSettings = {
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
};

export const DEFAULT_CATEGORIES: CatalogItem[] = [
  { id: 'computer-classes', title: 'Computer Classes', subtitle: 'Education', icon: 'GraduationCap', enabled: true, sortOrder: 1 },
  { id: 'restaurant', title: 'Restaurant', subtitle: 'Food', icon: 'Utensils', enabled: true, sortOrder: 2 },
  { id: 'clothing', title: 'Clothing', subtitle: 'Fashion', icon: 'Shirt', enabled: true, sortOrder: 3 },
  { id: 'real-estate', title: 'Real Estate', subtitle: 'Property', icon: 'Home', enabled: true, sortOrder: 4 },
  { id: 'healthcare', title: 'Healthcare', subtitle: 'Clinic', icon: 'Cross', enabled: true, sortOrder: 5 },
  { id: 'mobile-repair', title: 'Mobile Repair', subtitle: 'Service', icon: 'Wrench', enabled: true, sortOrder: 6 },
  { id: 'retail', title: 'Retail', subtitle: 'Shop', icon: 'ShoppingCart', enabled: true, sortOrder: 7 },
  { id: 'other', title: 'Other', subtitle: 'More', icon: 'MoreHorizontal', enabled: true, sortOrder: 8 },
];

export const DEFAULT_PACKAGES: PricingPackage[] = [
  {
    id: 'starter-meta',
    name: 'Local Starter',
    platform: 'meta',
    description: 'Ideal for local shops, coaching institutes, and restaurants running first lead ads.',
    adBudgetInr: 3000,
    serviceFeeInr: 999,
    durationDays: 7,
    features: [
      'Facebook & Instagram placement setup',
      'Local pin-code & audience targeting',
      'Creative review & copy refinement',
      'Order dashboard & spend tracking',
    ],
    featured: false,
    enabled: true,
    sortOrder: 1,
  },
  {
    id: 'growth-google',
    name: 'Business Growth',
    platform: 'google',
    description: 'Capture active search demand from customers looking for your exact service.',
    adBudgetInr: 7500,
    serviceFeeInr: 1999,
    durationDays: 15,
    features: [
      'Google Search keyword campaign setup',
      'Call & lead extension configuration',
      'Negative keyword filtering',
      'Dedicated specialist review & report',
    ],
    featured: true,
    enabled: true,
    sortOrder: 2,
  },
  {
    id: 'video-youtube',
    name: 'YouTube Reach',
    platform: 'youtube',
    description: 'Promote your video story across targeted cities and interest groups on YouTube.',
    adBudgetInr: 10000,
    serviceFeeInr: 2499,
    durationDays: 14,
    features: [
      'Authorized Google Ads video campaign setup',
      'Geo, age, and language targeting',
      'Channel & topic exclusions',
      'Verified platform delivery reporting',
    ],
    featured: false,
    enabled: true,
    sortOrder: 3,
  },
  {
    id: 'scale-multi',
    name: 'Scale Campaign',
    platform: 'multi',
    description: 'Coordinated multi-channel plan for clinics, builders, and growing retail brands.',
    adBudgetInr: 20000,
    serviceFeeInr: 3999,
    durationDays: 30,
    features: [
      'Priority campaign architect assignment',
      'Audience split testing & copy variations',
      'Weekly optimization review notes',
      'Full itemized GST invoice breakdown',
    ],
    featured: false,
    enabled: true,
    sortOrder: 4,
  },
];

export const DEFAULT_SERVICES: CatalogItem[] = [
  {
    id: 'srv-meta',
    title: 'Meta Ads (Facebook & Instagram)',
    subtitle: 'Local Leads, WhatsApp Chats & Catalog Sales',
    description:
      'Targeted campaigns built inside authorized Meta Business Manager accounts with clear audience rules, instant lead forms, and direct WhatsApp click-to-chat funnels.',
    icon: 'Share2',
    meta: 'Platform Policy Compliant',
    enabled: true,
    sortOrder: 1,
  },
  {
    id: 'srv-google',
    title: 'Google Search & Call Ads',
    subtitle: 'High-Intent Local & National Customers',
    description:
      'Show up when people actively search for computer classes, clinics, repairs, or property near them. Direct advertiser authorization keeps your account ownership safe.',
    icon: 'Search',
    meta: 'Authorized Google Ads Setup',
    enabled: true,
    sortOrder: 2,
  },
  {
    id: 'srv-youtube',
    title: 'YouTube Video Advertising',
    subtitle: 'Regional Reach & Brand Recall',
    description:
      'Run skippable and action-focused YouTube video campaigns through approved Google Ads capabilities with age, language, and city-level targeting.',
    icon: 'PlaySquare',
    meta: 'Video Action Campaigns',
    enabled: true,
    sortOrder: 3,
  },
  {
    id: 'srv-creative',
    title: 'Ad Copy & Policy Review',
    subtitle: 'Pre-Launch Quality Checks',
    description:
      'Every headline, creative image/video, and destination URL is reviewed against platform guidelines before submission to lower rejection risk.',
    icon: 'CheckCircle2',
    meta: 'Included With Every Order',
    enabled: true,
    sortOrder: 4,
  },
];

export const DEFAULT_FAQS: CatalogItem[] = [
  {
    id: 'faq-1',
    title: 'How do I launch my first ad on Klik Ads?',
    subtitle: 'Getting Started',
    description:
      'Click Start Your Ad Now, choose your platform (Meta, Google, or YouTube), pick your business category and objective, add your business details and creative, select a budget package, and complete checkout.',
    enabled: true,
    sortOrder: 1,
  },
  {
    id: 'faq-2',
    title: 'Are my advertising budget and agency fee separated?',
    subtitle: 'Pricing & Billing',
    description:
      'Yes. Every order summary, payment receipt, and invoice explicitly separates your Ad Budget, Agency Service Fee, applicable GST (18% on service fee), and any recorded refunds.',
    enabled: true,
    sortOrder: 2,
  },
  {
    id: 'faq-3',
    title: 'When does my campaign actually go live?',
    subtitle: 'Campaign Approval',
    description:
      'We never mark a campaign as live until Meta or Google confirms creation and delivery. After payment verification, our team reviews your creative, sets up the campaign through authorized assets, and updates your dashboard status.',
    enabled: true,
    sortOrder: 3,
  },
  {
    id: 'faq-4',
    title: 'Why is OTP login turned off by default?',
    subtitle: 'Account Security',
    description:
      'Klik Ads never sends fake OTP codes. OTP login stays off until an administrator connects a verified SMS provider key in the server environment and enables OTP from Admin Settings.',
    enabled: true,
    sortOrder: 4,
  },
  {
    id: 'faq-5',
    title: 'Can I edit the public website content without coding?',
    subtitle: 'Admin Controls',
    description:
      'Yes. Authorized administrators can update headings, buttons, colors, logo, navigation tabs, homepage section order, business categories, packages, services, FAQs, and contact links directly from the Admin Panel.',
    enabled: true,
    sortOrder: 5,
  },
];

export const DEFAULT_TESTIMONIALS: CatalogItem[] = [
  {
    id: 'test-1',
    title: 'BrightSkill Computer Institute',
    subtitle: 'Rohan Deshmukh · Owner, Pune',
    description:
      'We switched to Klik Ads for our batch admissions campaign and got transparent daily breakdowns separating Meta ad spend from the setup fee.',
    meta: 'Meta Lead Ads',
    enabled: true,
    sortOrder: 1,
  },
  {
    id: 'test-2',
    title: 'Spice Courtyard Restaurant',
    subtitle: 'Meera Nair · Co-Founder, Kochi',
    description:
      'Uploading our menu reel and picking the WhatsApp Messages objective took under ten minutes, and our staff could track review status from one dashboard.',
    meta: 'WhatsApp Campaign',
    enabled: true,
    sortOrder: 2,
  },
  {
    id: 'test-3',
    title: 'UrbanKey Realty Advisory',
    subtitle: 'Amit Kulkarni · Director, Indore',
    description:
      'Having both Google Search and YouTube reach orders organized with itemized GST receipts simplified our monthly agency accounting.',
    meta: 'Google & YouTube Ads',
    enabled: true,
    sortOrder: 3,
  },
];

export const GST_RATE = 0.18;

export function calculateOrderTotals(adBudgetInr: number, serviceFeeInr: number) {
  const safeBudget = Math.max(0, Number(adBudgetInr) || 0);
  const safeFee = Math.max(0, Number(serviceFeeInr) || 0);
  const taxInr = Math.round(safeFee * GST_RATE * 100) / 100;
  const totalAmountInr = Math.round((safeBudget + safeFee + taxInr) * 100) / 100;
  return { adBudgetInr: safeBudget, serviceFeeInr: safeFee, taxInr, totalAmountInr };
}

export function formatInr(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(amount || 0);
}

export function generateOrderNumber(): string {
  const now = new Date();
  const y = String(now.getFullYear()).slice(-2);
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `KA-${y}${m}${d}-${rand}`;
}

export function safeExternalUrl(raw?: string): string {
  if (!raw) return '#';
  const trimmed = raw.trim();
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://') || trimmed.startsWith('/')) {
    return trimmed;
  }
  return '#';
}
