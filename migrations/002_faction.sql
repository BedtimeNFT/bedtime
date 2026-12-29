alter table "user" add column if not exists "faction" text;
alter table "user" add column if not exists "factionChangedAt" timestamptz;
