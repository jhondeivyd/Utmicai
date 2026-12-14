-- UtmCai — migração 008: valor líquido que o checkout diz ter pago (depois da taxa dele)
alter table sales add column if not exists net_amount numeric(14,2);

-- corrige as vendas da KashPay que foram gravadas em cêntimos (900 = €9,00)
update sales set amount = round(amount / 100.0, 2)
 where provider = 'kashpay' and amount >= 100 and amount = round(amount);

select 'ok' as migracao_008;
