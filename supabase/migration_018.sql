-- Token do servidor MCP, um por dashboard
alter table workspaces add column if not exists mcp_token text;
create unique index if not exists workspaces_mcp_token_idx on workspaces(mcp_token) where mcp_token is not null;
select 'migracao_018' as passo, 'ok' as estado;
