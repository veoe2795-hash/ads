# Klik Ads – Grow Your Business Online

Complete full-stack advertising agency platform built with **React 19, Vite, Tailwind CSS v4, Express (`server.ts`), Firebase Authentication, and Cloud Firestore** (plus a PostgreSQL reference schema at `db/postgres-schema.sql`).

---

## Key Features

### 1. Private Owner Admin Panel (`/admin`)
- **Separate Owner Authentication**: Customers and Admins are strictly separated. Admin access uses a dedicated server-side Owner login (`/api/admin/auth/*`) powered by salted **`scrypt`** password hashing (`crypto.timingSafeEqual`).
- **In-Memory Expiring Sessions**: Opaque `ksa_*` Bearer tokens expire after **8 hours** and stay strictly in React memory (never persisted in `localStorage` or `sessionStorage`).
- **Brute-Force Protection**: Automatic **5-attempt / 15-minute lockout** per email and IP address.
- **First-Run Setup & Env Override**:
  - If `ADMIN_OWNER_PASSWORD` is **not** set in environment variables, visiting `/admin` displays a one-time **Initial Owner Admin Setup** form. Once claimed, that setup form disappears.
  - Setting `ADMIN_OWNER_PASSWORD` in your hosting environment **always overrides** the stored hash on the server.
- **Password Change, Session Revocation & Recovery**:
  - Change owner password inside **Admin → Admin Security** (automatically revokes other active sessions).
  - Recover locked-out access using `ADMIN_RECOVERY_CODE` or by verifying with the authorized owner Google account (`ADMIN_OWNER_EMAIL`).
- **Server Security Audit Log**: Tracks logins, lockouts, password changes, revocations, recovery events, and policy updates.

### 2. Footer-Only Admin Panel Link
- The Admin Panel link is **completely removed** from the header navbar, mobile drawer, Customer Dashboard, and Customer Profile.
- It appears **exclusively in the public website footer**.
- Default: **ON** (`showAdminLink = true`).
- Controlled under **Admin → Admin Settings → Show Admin Panel Footer Link** (`ON`/`OFF`) with immediate live sync via Firestore `onSnapshot`.
- Turning the footer link OFF hides it visually; `/admin` remains protected independently by server-side owner authentication.

### 3. Independent Customer Login Settings (**Admin → Login Settings**)
- **Email Login**: Default **ON**. When OFF, hidden on public login/signup UI and blocked by backend `POST /api/auth/check-email-login`.
- **OTP Login (Mobile SMS)**: Default **OFF**. Server blocks enabling OTP until valid SMS provider credentials are saved in **API Integrations**, and enforces configurable resend cooldown seconds.
- **Google Login**: Default **ON** (independent toggle).
- **Lockout Guardrail**: Server prevents disabling both Email Login and OTP Login simultaneously.
- Private Owner Admin login at `/admin` is unaffected by customer login toggles.

### 4. Live Website CMS & Revision History (**Admin → Website CMS**)
- Edit headings, subtitles, CTAs, primary/secondary button links, hero background image/color, page background color, card border color, card corner radius, animations ON/OFF toggle, announcement banner, navigation tabs, section order, categories, services, FAQs, testimonials, legal pages, and footer copyright text.
- **Draft & Live Publish**: Save drafts privately before publishing live to `publicSettings/site`.
- **Revision History**: Every live publish records an immutable snapshot in `cmsRevisions` so you can restore or republish any previous version in one click.

### 5. Auto-Save Ad Draft System & Payment Resumption
- **8-Step Ad Creation Wizard**: Auto-saves customer progress to Firestore `adDrafts` (~1.4s debounce) with a subtle `Saved` status badge.
- Explicit **Save Draft** and **Continue Later** controls.
- **My Saved Ads** section in Customer Dashboard groups real database records into:
  - Draft Ads (Continue, Preview, Delete)
  - Pending Payments (Retry Payment, Edit Order)
  - Failed Payments (Retry Payment, Edit Order)
  - Paid Orders (locked against editing)
  - Active & Completed Campaigns
- Canceling or failing Razorpay checkout **preserves the draft and order details** so customers never lose progress.

### 6. Encrypted API Integrations Center (**Admin → API Integrations**)
- Secrets (Meta App Secret / Access Token, Google Ads Developer Token / Client Secret / Refresh Token, Razorpay Key Secret / Webhook Secret, SMTP Password, OTP API Key) are encrypted server-side using **AES-256-GCM** and masked when displayed.
- Includes real connection testers for Meta Graph API, Google Ads API, YouTube Ads (via Google Ads API), Razorpay API, SMTP Email, and SMS OTP.
- **Razorpay Idempotency & Webhook**:
  - `POST /api/payments/razorpay/create-order` supports `idempotencyKey` (24-hour dedup window).
  - `POST /api/payments/razorpay/verify` performs HMAC-SHA256 signature verification.
  - `POST /api/webhooks/razorpay` verifies `x-razorpay-signature` and handles `payment.captured`, `payment.failed`, and `order.paid` idempotently.

### 7. Customer & Admin Dashboards
- **Customer Dashboard**: Welcome banner, KPI cards, live-DB SVG status pipeline chart, **My Saved Ads**, Orders & Campaigns, Payment History, downloadable campaign reports, Support Tickets, Notifications, and Profile editor.
- **Admin Dashboard**: Overview (with live-DB SVG chart), Customers, Orders (search/filter/sort/pagination), Saved Drafts, Campaigns, Payments, Pricing Plans, Website CMS, Support & Enquiries, Notifications composer, API Integrations, Login Settings, Admin Security, Admin Settings, and Audit Logs.

---

## Environment Variables (`.env.example`)

Copy `.env.example` to your hosting platform's environment variables panel (never commit real secrets):

| Variable | Purpose |
| --- | --- |
| `CREDENTIALS_ENCRYPTION_KEY` | Strong 32+ char key for AES-256-GCM integration vault persistence across restarts. |
| `ADMIN_OWNER_EMAIL` | Authorized owner email (defaults to configured owner email). |
| `ADMIN_OWNER_PASSWORD` | Optional env-managed owner admin password (overrides stored hash when set). |
| `ADMIN_RECOVERY_CODE` | Optional server-side code for emergency owner password recovery. |
| `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` / `RAZORPAY_WEBHOOK_SECRET` | Optional env defaults for Razorpay (can also be configured in Admin → API Integrations). |
| `META_*`, `GOOGLE_ADS_*`, `OTP_*`, `SMTP_*` | Optional env defaults (can be managed encrypted inside Admin Panel). |

---

## Razorpay Test-to-Live Checklist
1. Open **Admin → API Integrations → Razorpay**.
2. Enter Test Mode keys (`rzp_test_...`), Key Secret, and Webhook Secret, then click **Save Configuration** and **Test Connection**.
3. Configure your Razorpay Dashboard webhook URL to `https://<your-domain>/api/webhooks/razorpay` subscribed to `payment.captured`, `payment.failed`, and `order.paid`.
4. After completing a test transaction and verifying signature + webhook handling, switch to `rzp_live_...` keys and click **Enable Live Mode**.

---

## Local Development & Production Build

```bash
npm install
npm run dev      # Runs Express + Vite middleware on http://localhost:3000
npm run build    # Builds production frontend bundle
npm start        # Starts Node.js server (set "start": "node server.ts" or compiled entry)
```

For Railway / PostgreSQL deployment, see `db/postgres-schema.sql` for the relational reference schema and configure `CREDENTIALS_ENCRYPTION_KEY`, `ADMIN_OWNER_EMAIL`, and `ADMIN_OWNER_PASSWORD` in your service variables.

---

## Firebase Integration (`src/firebase/firebase.js`)
- All client-side Firebase initialization (**Firebase App**, **Authentication**, **Cloud Firestore**) lives in **`src/firebase/firebase.js`**.
- To switch Firebase projects or update keys later, edit `firebaseConfig` in **`src/firebase/firebase.js`** (or override with `VITE_FIREBASE_*` environment variables). The Express backend (`server.ts`) automatically reads `projectId` from `src/firebase/firebase.js` (or `FIREBASE_PROJECT_ID`) to verify Auth ID tokens.
- Required Firebase Console setup for your project (`klik-ads-ba7cc`):
  1. **Authentication → Sign-in method**: Enable **Email/Password** (and optionally **Google**).
  2. **Authentication → Settings → Authorized domains**: Add your development/production app hostnames.
  3. **Cloud Firestore**: Create the `(default)` database.
  4. **Firestore Security Rules**: Review and publish `/firestore.rules` in Firebase Console → Firestore Database → Rules.
- **OTP Login** stays **OFF** by default until a real SMS provider is configured in Admin Panel.

