-- Klik Ads – Complete PostgreSQL Schema Reference (Railway / Standalone Deployments)
-- Note: In the AI Studio hosted preview, data persists directly in Firebase Firestore.
-- Use this migration script when deploying Klik Ads with a standalone PostgreSQL server.

CREATE TABLE IF NOT EXISTS roles (
  id SERIAL PRIMARY KEY,
  name VARCHAR(40) UNIQUE NOT NULL,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(160) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  display_name VARCHAR(120) NOT NULL,
  business_name VARCHAR(160),
  phone VARCHAR(30),
  whatsapp VARCHAR(30),
  city VARCHAR(100),
  status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'blocked')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS admin_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  role_id INTEGER REFERENCES roles(id) NOT NULL,
  email VARCHAR(160) UNIQUE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS website_settings (
  setting_key VARCHAR(80) PRIMARY KEY,
  is_public BOOLEAN NOT NULL DEFAULT FALSE,
  payload JSONB NOT NULL,
  updated_by UUID REFERENCES admin_users(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS website_pages (
  id SERIAL PRIMARY KEY,
  slug VARCHAR(80) UNIQUE NOT NULL,
  title VARCHAR(160) NOT NULL,
  meta_description TEXT,
  published BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS website_sections (
  id SERIAL PRIMARY KEY,
  page_id INTEGER REFERENCES website_pages(id) ON DELETE CASCADE,
  section_key VARCHAR(80) NOT NULL,
  heading TEXT,
  subheading TEXT,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  sort_order INTEGER NOT NULL DEFAULT 0,
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS services (
  id SERIAL PRIMARY KEY,
  title VARCHAR(160) NOT NULL,
  subtitle VARCHAR(240),
  description TEXT,
  icon VARCHAR(64),
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS categories (
  id SERIAL PRIMARY KEY,
  title VARCHAR(120) NOT NULL,
  subtitle VARCHAR(120),
  icon VARCHAR(64),
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS pricing_packages (
  id SERIAL PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  platform VARCHAR(20) NOT NULL CHECK (platform IN ('meta', 'google', 'youtube', 'multi')),
  description TEXT,
  ad_budget_inr NUMERIC(12,2) NOT NULL,
  service_fee_inr NUMERIC(12,2) NOT NULL,
  duration_days INTEGER NOT NULL,
  features JSONB NOT NULL DEFAULT '[]'::jsonb,
  featured BOOLEAN NOT NULL DEFAULT FALSE,
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS uploaded_media (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id),
  filename VARCHAR(255) NOT NULL,
  original_name VARCHAR(255) NOT NULL,
  mime_type VARCHAR(100) NOT NULL,
  size_bytes INTEGER NOT NULL,
  storage_path TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number VARCHAR(40) UNIQUE NOT NULL,
  user_id UUID REFERENCES users(id) NOT NULL,
  platform VARCHAR(20) NOT NULL CHECK (platform IN ('meta', 'google', 'youtube')),
  category VARCHAR(80) NOT NULL,
  objective VARCHAR(80) NOT NULL,
  business_name VARCHAR(160) NOT NULL,
  business_description TEXT,
  website_url TEXT,
  whatsapp_number VARCHAR(30),
  contact_number VARCHAR(30) NOT NULL,
  location VARCHAR(160) NOT NULL,
  target_audience TEXT,
  target_age_group VARCHAR(60),
  preferred_language VARCHAR(60),
  ad_headline VARCHAR(140) NOT NULL,
  ad_description TEXT,
  call_to_action VARCHAR(60),
  media_id UUID REFERENCES uploaded_media(id),
  package_id INTEGER REFERENCES pricing_packages(id),
  ad_budget_inr NUMERIC(12,2) NOT NULL,
  service_fee_inr NUMERIC(12,2) NOT NULL,
  tax_inr NUMERIC(12,2) NOT NULL,
  total_amount_inr NUMERIC(12,2) NOT NULL,
  duration_days INTEGER NOT NULL,
  order_status VARCHAR(32) NOT NULL DEFAULT 'pending_payment',
  payment_status VARCHAR(24) NOT NULL DEFAULT 'unpaid',
  razorpay_order_id VARCHAR(120),
  admin_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID REFERENCES orders(id) NOT NULL,
  user_id UUID REFERENCES users(id) NOT NULL,
  gateway VARCHAR(32) NOT NULL,
  razorpay_order_id VARCHAR(120),
  razorpay_payment_id VARCHAR(120) UNIQUE,
  ad_budget_inr NUMERIC(12,2) NOT NULL,
  service_fee_inr NUMERIC(12,2) NOT NULL,
  tax_inr NUMERIC(12,2) NOT NULL,
  refund_inr NUMERIC(12,2) NOT NULL DEFAULT 0,
  total_amount_inr NUMERIC(12,2) NOT NULL,
  currency VARCHAR(8) NOT NULL DEFAULT 'INR',
  status VARCHAR(24) NOT NULL,
  verified_by_server BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID REFERENCES orders(id) NOT NULL,
  user_id UUID REFERENCES users(id) NOT NULL,
  platform VARCHAR(20) NOT NULL,
  platform_campaign_id VARCHAR(120),
  integration_status VARCHAR(40) NOT NULL DEFAULT 'not_connected',
  campaign_status VARCHAR(32) NOT NULL DEFAULT 'pending_review',
  budget_inr NUMERIC(12,2) NOT NULL,
  actual_spend_inr NUMERIC(12,2),
  leads_count INTEGER,
  clicks_count INTEGER,
  impressions_count INTEGER,
  rejection_reason TEXT,
  api_response_summary JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_uid UUID REFERENCES users(id),
  audience VARCHAR(20) NOT NULL CHECK (audience IN ('customer', 'admin')),
  title VARCHAR(140) NOT NULL,
  message TEXT NOT NULL,
  type VARCHAR(24) NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS support_tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) NOT NULL,
  order_number VARCHAR(40),
  subject VARCHAR(160) NOT NULL,
  message TEXT NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'open',
  admin_reply TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS api_connections (
  id SERIAL PRIMARY KEY,
  provider VARCHAR(40) UNIQUE NOT NULL,
  status VARCHAR(40) NOT NULL DEFAULT 'not_connected',
  config_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  last_checked_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id BIGSERIAL PRIMARY KEY,
  actor_uid UUID,
  actor_email VARCHAR(160) NOT NULL,
  action VARCHAR(120) NOT NULL,
  target VARCHAR(160) NOT NULL,
  details TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
