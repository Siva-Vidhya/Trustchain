-- OTP Logs Table
create table if not exists otp_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade,
  mobile text not null,
  status text not null check (status in ('sent', 'verified', 'failed', 'expired')),
  reason text,
  attempt_number int not null default 1,
  created_at timestamptz not null default now()
);

-- Fraud Decisions Table
create table if not exists fraud_decisions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade,
  order_id uuid references orders(id) on delete cascade,
  decision text not null check (decision in ('allowed', 'flagged', 'blocked')),
  reason text not null,
  triggered_rules text[] default '{}',
  created_at timestamptz not null default now()
);

-- Fraud Rules Table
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

-- Admin Action Logs Table
create table if not exists admin_action_logs (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid references users(id),
  action_type text not null check (action_type in ('block_user', 'unblock_user', 'update_trust_score', 'create_rule', 'delete_rule', 'manual_decision')),
  target_user_id uuid references users(id),
  target_order_id uuid references orders(id),
  details jsonb,
  created_at timestamptz not null default now()
);

-- User Risk Timeline Table
create table if not exists user_risk_timeline (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade,
  previous_score int,
  new_score int,
  reason text,
  risk_event text,
  created_at timestamptz not null default now()
);

-- System Alerts Table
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

-- Create indexes for performance
create index if not exists idx_otp_logs_user_id on otp_logs(user_id);
create index if not exists idx_otp_logs_created_at on otp_logs(created_at);
create index if not exists idx_fraud_decisions_user_id on fraud_decisions(user_id);
create index if not exists idx_fraud_decisions_created_at on fraud_decisions(created_at);
create index if not exists idx_admin_action_logs_created_at on admin_action_logs(created_at);
create index if not exists idx_user_risk_timeline_user_id on user_risk_timeline(user_id);
create index if not exists idx_system_alerts_created_at on system_alerts(created_at);
