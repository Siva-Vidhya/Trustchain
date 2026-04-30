-- Run this in Supabase SQL editor
create extension if not exists "pgcrypto";

create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null unique,
  password text not null,
  aadhaar_id text not null unique,
  trust_score int not null default 100,
  fraud_history int not null default 0,
  role text not null default 'user' check (role in ('user','admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null,
  price numeric not null,
  risk_level text not null default 'low' check (risk_level in ('low','medium','high')),
  image_url text not null,
  created_at timestamptz not null default now()
);

create table if not exists orders (
  id uuid primary key default gen_random_uuid(),
  order_code text not null unique,
  user_id uuid not null references users(id) on delete cascade,
  status text not null default 'placed',
  total_amount numeric not null,
  receipt_hash text not null,
  created_at timestamptz not null default now()
);

create table if not exists order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  product_id uuid not null references products(id),
  quantity int not null default 1,
  unit_price numeric not null
);

create table if not exists returns (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  user_id uuid not null references users(id) on delete cascade,
  reason text not null,
  reason_type text not null,
  narrative_score int,
  trust_score_after int,
  status text not null check (status in ('approved','flagged','rejected')),
  risk_signals text[] default '{}',
  receipt_valid boolean default true,
  otp_required boolean default false,
  otp_verified boolean default true,
  evidence_required boolean default false,
  proof_url text,
  created_at timestamptz not null default now()
);

create table if not exists user_return_patterns (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  reason_type text not null,
  decision text not null,
  created_at timestamptz not null default now()
);

create table if not exists vendor_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  rating int not null check (rating in (-1, 1)),
  rated_by uuid,
  created_at timestamptz not null default now()
);

alter table returns add column if not exists product_id uuid;

-- Fraud intelligence tables
create table if not exists otp_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade,
  mobile text not null,
  status text not null check (status in ('sent', 'verified', 'failed', 'expired')),
  reason text,
  attempt_number int not null default 1,
  created_at timestamptz not null default now()
);

create table if not exists fraud_decisions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade,
  order_id uuid references orders(id) on delete cascade,
  decision text not null check (decision in ('allowed', 'flagged', 'blocked')),
  reason text not null,
  triggered_rules text[] default '{}',
  created_at timestamptz not null default now()
);

create table if not exists fraud_rules (
  id uuid primary key default gen_random_uuid(),
  rule_name text not null,
  rule_type text not null check (rule_type in ('otp_failures', 'velocity', 'device_change', 'time_pattern', 'return_pattern', 'manual')),
  condition_value int,
  condition_text text,
  action text not null check (action in ('flag', 'block', 'require_verification')),
  priority int not null default 1,
  is_enabled boolean default true,
  created_by uuid references users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists admin_action_logs (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid references users(id),
  action_type text not null check (action_type in ('block_user', 'unblock_user', 'update_trust_score', 'create_rule', 'delete_rule', 'manual_decision')),
  target_user_id uuid references users(id),
  target_order_id uuid references orders(id),
  details jsonb,
  created_at timestamptz not null default now()
);

create table if not exists user_risk_timeline (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade,
  previous_score int,
  new_score int,
  reason text,
  risk_event text,
  created_at timestamptz not null default now()
);

create table if not exists system_alerts (
  id uuid primary key default gen_random_uuid(),
  alert_type text not null check (alert_type in ('high_fraud', 'otp_failures', 'velocity', 'device_change', 'unusual_pattern')),
  severity text not null check (severity in ('critical', 'warning', 'info')),
  user_id uuid references users(id),
  order_id uuid references orders(id),
  message text not null,
  is_resolved boolean default false,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

create index if not exists idx_otp_logs_user_id on otp_logs(user_id);
create index if not exists idx_otp_logs_created_at on otp_logs(created_at);
create index if not exists idx_fraud_decisions_user_id on fraud_decisions(user_id);
create index if not exists idx_fraud_decisions_created_at on fraud_decisions(created_at);
create index if not exists idx_admin_action_logs_created_at on admin_action_logs(created_at);
create index if not exists idx_user_risk_timeline_user_id on user_risk_timeline(user_id);
create index if not exists idx_system_alerts_created_at on system_alerts(created_at);
