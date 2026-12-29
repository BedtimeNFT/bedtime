create table if not exists "user" (
  "id" text not null primary key,
  "name" text not null,
  "email" text not null unique,
  "emailVerified" boolean not null,
  "image" text,
  "createdAt" timestamptz default CURRENT_TIMESTAMP not null,
  "updatedAt" timestamptz default CURRENT_TIMESTAMP not null,
  "username" text,
  "usernameNormalized" text,
  "usernameChangedAt" timestamptz
);

create table if not exists "session" (
  "id" text not null primary key,
  "expiresAt" timestamptz not null,
  "token" text not null unique,
  "createdAt" timestamptz default CURRENT_TIMESTAMP not null,
  "updatedAt" timestamptz not null,
  "ipAddress" text,
  "userAgent" text,
  "userId" text not null references "user" ("id") on delete cascade
);

create table if not exists "account" (
  "id" text not null primary key,
  "accountId" text not null,
  "providerId" text not null,
  "userId" text not null references "user" ("id") on delete cascade,
  "accessToken" text,
  "refreshToken" text,
  "idToken" text,
  "accessTokenExpiresAt" timestamptz,
  "refreshTokenExpiresAt" timestamptz,
  "scope" text,
  "password" text,
  "createdAt" timestamptz default CURRENT_TIMESTAMP not null,
  "updatedAt" timestamptz not null
);

create table if not exists "verification" (
  "id" text not null primary key,
  "identifier" text not null,
  "value" text not null,
  "expiresAt" timestamptz not null,
  "createdAt" timestamptz default CURRENT_TIMESTAMP not null,
  "updatedAt" timestamptz default CURRENT_TIMESTAMP not null
);

create table if not exists "rateLimit" (
  "id" text not null primary key,
  "key" text not null unique,
  "count" integer not null,
  "lastRequest" bigint not null
);

create index if not exists "session_userId_idx" on "session" ("userId");
create index if not exists "account_userId_idx" on "account" ("userId");
create index if not exists "verification_identifier_idx" on "verification" ("identifier");

create unique index if not exists user_email_lower_idx on "user" (lower("email"));
create unique index if not exists user_username_normalized_idx
  on "user" ("usernameNormalized")
  where "usernameNormalized" is not null;

create table if not exists linked_wallets (
  id text primary key,
  user_id text not null references "user" ("id") on delete cascade,
  address text not null,
  address_normalized text not null,
  linked_at timestamptz not null default now(),
  unique (address_normalized)
);

create index if not exists linked_wallets_user_idx on linked_wallets (user_id);

create table if not exists wallet_nonces (
  id text primary key,
  user_id text not null references "user" ("id") on delete cascade,
  address_normalized text not null,
  nonce text not null unique,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table if not exists game_refresh_tokens (
  id text primary key,
  user_id text not null references "user" ("id") on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists game_refresh_tokens_user_idx on game_refresh_tokens (user_id);

create table if not exists cloud_saves (
  user_id text not null references "user" ("id") on delete cascade,
  slot text not null default 'default',
  version integer not null,
  payload jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, slot)
);

create table if not exists game_signing_keys (
  id text primary key,
  kid text not null unique,
  public_jwk jsonb not null,
  private_jwk jsonb not null,
  created_at timestamptz not null default now(),
  retired_at timestamptz
);

create table if not exists token_pools (
  id text primary key,
  name text not null unique,
  balance numeric not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists token_ledger (
  id text primary key,
  user_id text references "user" ("id") on delete set null,
  pool_id text references token_pools (id),
  delta numeric not null,
  reason text not null,
  metadata jsonb,
  created_at timestamptz not null default now()
);

create table if not exists token_daily_caps (
  user_id text not null references "user" ("id") on delete cascade,
  cap_date date not null,
  earned numeric not null default 0,
  spent numeric not null default 0,
  primary key (user_id, cap_date)
);

create table if not exists mail_outbox (
  id bigserial primary key,
  recipient text not null,
  subject text not null,
  body_text text not null,
  body_html text,
  created_at timestamptz not null default now()
);

create table if not exists app_rate_limit (
  key text primary key,
  count integer not null,
  reset_at timestamptz not null
);

create table if not exists schema_migrations (
  name text primary key,
  applied_at timestamptz not null default now()
);
