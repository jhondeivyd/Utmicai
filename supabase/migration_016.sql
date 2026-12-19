-- Cotações do dia, guardadas para não pedir à API a toda a hora
create table if not exists fx_rates (
  dia date not null,
  base text not null,
  moeda text not null,
  taxa numeric(18,8) not null,
  criado_em timestamptz not null default now(),
  primary key (dia, base, moeda)
);

-- Moeda da conta de anúncio, para converter o gasto
alter table ad_spend add column if not exists currency text;

select 'migracao_016' as passo, 'ok' as estado;
