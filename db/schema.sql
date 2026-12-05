-- Esquema de la base (Neon Postgres). Se aplica con `npm run db:migrate`; se puede repetir sin romper nada.
-- Tablas de Better Auth 1.7 (generadas con su getMigrations: emailOTP + rateLimit en base). Si se actualiza Better Auth, regenerar.
create table if not exists "user" ("id" text not null primary key, "name" text not null, "email" text not null unique, "emailVerified" boolean not null, "image" text, "createdAt" timestamptz default CURRENT_TIMESTAMP not null, "updatedAt" timestamptz default CURRENT_TIMESTAMP not null);
create table if not exists "session" ("id" text not null primary key, "expiresAt" timestamptz not null, "token" text not null unique, "createdAt" timestamptz default CURRENT_TIMESTAMP not null, "updatedAt" timestamptz not null, "ipAddress" text, "userAgent" text, "userId" text not null references "user" ("id") on delete cascade);
create table if not exists "account" ("id" text not null primary key, "accountId" text not null, "providerId" text not null, "userId" text not null references "user" ("id") on delete cascade, "accessToken" text, "refreshToken" text, "idToken" text, "accessTokenExpiresAt" timestamptz, "refreshTokenExpiresAt" timestamptz, "scope" text, "password" text, "createdAt" timestamptz default CURRENT_TIMESTAMP not null, "updatedAt" timestamptz not null);
create table if not exists "verification" ("id" text not null primary key, "identifier" text not null, "value" text not null, "expiresAt" timestamptz not null, "createdAt" timestamptz default CURRENT_TIMESTAMP not null, "updatedAt" timestamptz default CURRENT_TIMESTAMP not null);
create table if not exists "rateLimit" ("id" text not null primary key, "key" text not null unique, "count" integer not null, "lastRequest" bigint not null);
create index if not exists "session_userId_idx" on "session" ("userId");
create index if not exists "account_userId_idx" on "account" ("userId");
create index if not exists "verification_identifier_idx" on "verification" ("identifier");

-- Invitaciones: quién puede entrar y con qué rol (además de ADMIN_EMAILS). Activa = revoked_at nulo. Correo normalizado.
create table if not exists invitations (
  email text primary key check (email = lower(trim(email))),
  role text not null check (role in ('attendee', 'speaker', 'staff', 'admin')),
  name text check (char_length(name) <= 100),
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);

-- Boletín: correo normalizado y fecha del consentimiento en consented_at.
create table if not exists subscribers (
  email text primary key check (email = lower(trim(email)) and char_length(email) <= 254),
  consented_at timestamptz not null default now()
);

alter table subscribers
  add column if not exists confirmed_at timestamptz,
  add column if not exists confirmation_token_hash text,
  add column if not exists confirmation_expires_at timestamptz,
  add column if not exists confirmation_sent_at timestamptz,
  add column if not exists consent_version text,
  add column if not exists unsubscribe_id uuid not null default gen_random_uuid();

create unique index if not exists subscribers_confirmation_token_hash_idx on subscribers (confirmation_token_hash) where confirmation_token_hash is not null;
create unique index if not exists subscribers_unsubscribe_id_idx on subscribers (unsubscribe_id);
