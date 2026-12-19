import { admin } from "./supabase/admin";
import { costsFrom } from "./metrics";
import { cotacoesDeHoje, converter } from "./fx";

async function all(q: () => any) {
  const out: any[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await q().range(from, from + 999);
    if (error) throw new Error(error.message);
    out.push(...(data || []));
    if (!data || data.length < 1000) break;
  }
  return out;
}

// Carrega tudo o que o dashboard / campanhas precisam para um período
export async function loadPeriod(ws: any, r: { from: string; to: string; startIso: string; endIso: string }) {
  const db = admin();
  const [sales, spend, entities, prods, fees] = await Promise.all([
    all(() => db.from("sales").select("status,amount,currency,product_name,customer_email,created_at,sale_date,utm_source,placement,provider,payment_method,campaign_id,campaign_name,adset_id,adset_name,ad_id,ad_name,net_amount,tipo")
      .eq("workspace_id", ws.id).gte("sale_date", r.startIso).lt("sale_date", r.endIso).order("sale_date")),
    all(() => db.from("ad_spend").select("*").eq("workspace_id", ws.id).gte("date", r.from).lte("date", r.to).order("date")),
    all(() => db.from("ad_entities").select("*").eq("workspace_id", ws.id).order("id")),
    db.from("product_costs").select("*").eq("workspace_id", ws.id).then((x: any) => x.data || []),
    db.from("fees").select("*").eq("workspace_id", ws.id).then((x: any) => x.data || [])
  ]);
  const moedaPainel = (ws.currency || "BRL").toUpperCase();

  // moedas diferentes da do painel? então vamos buscar a cotação de hoje
  const outras = new Set<string>();
  for (const v of sales) { const c = (v.currency || moedaPainel).toUpperCase(); if (c !== moedaPainel) outras.add(c); }
  for (const g of spend) { const c = (g.currency || moedaPainel).toUpperCase(); if (c !== moedaPainel) outras.add(c); }

  let cotacao: { dia: string; taxas: Record<string, number> } | null = null;
  if (outras.size) {
    try { cotacao = await cotacoesDeHoje(); } catch { cotacao = null; }
  }

  if (cotacao) {
    const t = cotacao.taxas;
    for (const v of sales) {
      const c = (v.currency || moedaPainel).toUpperCase();
      if (c === moedaPainel) continue;
      v.amount = converter(Number(v.amount) || 0, c, moedaPainel, t);
      if (v.net_amount != null) v.net_amount = converter(Number(v.net_amount) || 0, c, moedaPainel, t);
      v.moeda_origem = c;
    }
    for (const g of spend) {
      const c = (g.currency || moedaPainel).toUpperCase();
      if (c === moedaPainel) continue;
      g.spend = converter(Number(g.spend) || 0, c, moedaPainel, t);
    }
  }

  return { sales, spend, entities, prods, costs: costsFrom(ws, prods, fees), cotacao };
}

// Despesas do período: únicas pela data, mensais (e custos mensais de produto) proporcionais aos dias
export async function loadExtraCosts(ws: any, r: { from: string; to: string }, prods: any[] = []) {
  const db = admin();
  const { data } = await db.from("expenses").select("*").eq("workspace_id", ws.id).lte("date", r.to);
  const days = Math.round((Date.parse(r.to) - Date.parse(r.from)) / 864e5) + 1;
  let total = 0;
  for (const e of data || []) {
    if (e.kind === "mensal") {
      const start = e.date > r.from ? e.date : r.from;
      const d = Math.round((Date.parse(r.to) - Date.parse(start)) / 864e5) + 1;
      total += (Number(e.amount) || 0) * 12 / 365 * Math.max(0, d);
    }
    else if (e.date >= r.from && e.date <= r.to) total += Number(e.amount) || 0;
  }
  for (const p of prods) if (p.kind === "mensal") total += (Number(p.cost) || 0) * 12 / 365 * days;
  return total;
}
