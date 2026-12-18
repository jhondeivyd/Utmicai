-- Guarda a ordem e quais quadros aparecem no painel de cada dashboard
alter table workspaces add column if not exists layout jsonb;
select 'migracao_015' as passo, 'ok' as estado;
