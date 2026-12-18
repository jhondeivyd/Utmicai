-- A KashPay diz no evento o que é cada cobrança. Acerta o histórico por aí.
with eventos as (
  select payload->'data'->>'id' as ext,
         bool_or(payload->>'event' like 'subscription.renew%') as renovou,
         max(payload->'data'->'subscription'->>'id') as sub
  from webhook_logs
  where provider = 'kashpay' and payload->'data'->>'id' is not null
  group by 1
)
update sales s
set tipo = case when e.renovou then 'renovacao'
                when e.sub is not null then 'assinatura'
                else 'venda' end,
    subscription_id = coalesce(e.sub, s.subscription_id)
from eventos e
where s.provider = 'kashpay' and s.external_id = e.ext;

-- renumera as parcelas com os tipos já certos
update sales set parcela = null where subscription_id is null and parcela is not null;

with ord as (
  select id,
         row_number() over (
           partition by workspace_id, subscription_id
           order by coalesce(approved_at, created_at), created_at, id
         ) as n
  from sales
  where subscription_id is not null and status in ('approved', 'refunded', 'chargeback')
)
update sales s set parcela = ord.n from ord where ord.id = s.id;

select 'migracao_013' as passo, tipo, count(*) as linhas,
       count(*) filter (where status = 'approved') as aprovadas,
       sum(amount) filter (where status = 'approved') as valor
from sales where provider = 'kashpay' group by 1,2 order by 2;
