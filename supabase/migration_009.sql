-- UtmCai — migração 009: cada dashboard fica só com as vendas das suas campanhas
alter table workspaces add column if not exists utm_filter text;
select 'ok' as migracao_009;
