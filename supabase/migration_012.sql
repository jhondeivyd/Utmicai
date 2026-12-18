-- parcela: qual cobrança da assinatura é esta (1ª, 2ª, 3ª...)
alter table sales add column if not exists parcela int;

with ord as (
  select id,
         row_number() over (
           partition by workspace_id, subscription_id
           order by coalesce(approved_at, created_at), created_at, id
         ) as n
  from sales
  where subscription_id is not null
    and status in ('approved', 'refunded', 'chargeback')
)
update sales s set parcela = ord.n
from ord where ord.id = s.id;

create index if not exists sales_sub_parcela_idx on sales(workspace_id, subscription_id, parcela);

select 'migracao_012' as passo, 'ok' as estado, count(*) as cobrancas_numeradas from sales where parcela is not null;
