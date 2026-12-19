-- Quando a estrutura das campanhas foi puxada pela última vez (para o botão Atualizar ser rápido)
alter table workspaces add column if not exists meta_entities_sync_at timestamptz;
select 'migracao_017' as passo, 'ok' as estado;
