-- UtmCai — migração 011: avisos de venda no telemóvel
create table if not exists push_subs (
  endpoint text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  workspace_id uuid references workspaces(id) on delete set null,
  p256dh text,
  auth text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists push_subs_user_idx on push_subs (user_id);
alter table push_subs enable row level security;

select 'ok' as migracao_011;
