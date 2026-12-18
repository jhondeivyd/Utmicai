-- A venda passa a contar no dia do pagamento (renovação de assinatura tem
-- pedido de dias atrás). Sem pagamento, vale a data em que o pedido entrou.
alter table sales add column if not exists sale_date timestamptz
  generated always as (coalesce(approved_at, created_at)) stored;

create index if not exists sales_sale_date_idx on sales(workspace_id, sale_date);

select 'migracao_014' as passo,
       count(*) filter (where sale_date::date <> created_at::date) as vendas_que_mudam_de_dia,
       count(*) as total
from sales;
