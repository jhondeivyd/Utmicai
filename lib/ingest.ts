import { admin } from "./supabase/admin";
import { NormalizedSale, Utms, findClickId, findUtms, utmToAd } from "./normalize";
import { sendCapiPurchase, notifyOf, money } from "./integrations";
import { avisarVenda } from "./push";
import { costsFrom, totals } from "./metrics";

// corpo do aviso, conforme as opções escolhidas em Notificações
function corpoDoAviso(ws: any, sale: any, liquido: number) {
  const n = notifyOf(ws);
  const val = n.value === "comissao" ? liquido : Number(sale.amount) || 0;
  const partes = [`${n.value === "comissao" ? "Comissão" : "Valor"}: ${money(val, sale.currency || ws.currency)}`];
  if (n.product && sale.product_name) partes.push(sale.product_name);
  if (n.campaign) partes.push(String(sale.campaign_name || sale.utm_campaign || "sem rastreio").split("|")[0].trim());
  return partes.join(" · ");
}

// valor líquido da venda (depois de imposto e taxas), para a notificação
async function netOf(ws: any, sale: any) {
  try {
    const { data: fees } = await admin().from("fees").select("*").eq("workspace_id", ws.id);
    return totals([{ ...sale, status: "approved" }], [], costsFrom(ws, [], fees)).net;
  } catch { return Number(sale.amount) || 0; }
}

export async function getWorkspaceByToken(token: string) {
  const db = admin();
  const { data } = await db.from("workspaces").select("*").eq("webhook_token", token).maybeSingle();
  return data;
}

export async function logWebhook(wsId: string | null, provider: string, payload: any, result: string) {
  try {
    await admin().from("webhook_logs").insert({ workspace_id: wsId, provider, payload, result });
  } catch {}
}


// Filtro de UTM: "PF96PESSOAL, ITA" — a venda fica no dashboard cuja campanha bate certo.
export function utmMatches(filtro: string | null | undefined, utms: any) {
  const termos = String(filtro || "").split(",").map((t) => t.trim().toLowerCase()).filter(Boolean);
  if (!termos.length) return null; // sem filtro definido
  const alvo = [utms?.utm_campaign, utms?.utm_medium, utms?.utm_content, utms?.utm_source]
    .filter(Boolean).join(" ").toLowerCase();
  return termos.some((t) => alvo.includes(t));
}

// Se a venda não é deste dashboard, procura um irmão (do mesmo dono) a quem pertença
async function dashboardCerto(ws: any, utms: any) {
  const meu = utmMatches(ws.utm_filter, utms);
  if (meu !== false) return ws;            // sem filtro, ou bate certo
  const db = admin();
  const { data: irmaos } = await db.from("workspaces").select("*")
    .eq("created_by", ws.created_by).neq("id", ws.id);
  for (const outro of irmaos || []) if (utmMatches(outro.utm_filter, utms) === true) return outro;
  return ws;                                // não bate com nenhum: fica onde chegou
}

const RANK: Record<string, number> = { pending: 0, canceled: 1, approved: 2, refunded: 3, chargeback: 4 };

// Salva/atualiza a venda, associa ao clique, envia CAPI e Telegram.
export async function ingestSale(wsEntrada: any, provider: string, sale: NormalizedSale, rawPayload: any) {
  let ws = wsEntrada;
  const db = admin();

  // 1. clique (cid) → UTMs + dados do visitante
  const cid = findClickId(rawPayload);
  let click: any = null;
  if (cid) {
    const { data } = await db.from("clicks").select("*").eq("id", cid).eq("workspace_id", ws.id).maybeSingle();
    click = data;
  }
  let utms: Utms = click
    ? { utm_source: click.utm_source, utm_medium: click.utm_medium, utm_campaign: click.utm_campaign,
        utm_content: click.utm_content, utm_term: click.utm_term }
    : {};
  if (!utms.utm_source && !utms.utm_campaign) utms = findUtms(rawPayload); // fallback: UTMs no próprio payload

  // Renovação: já houve uma cobrança anterior desta mesma assinatura.
  // E, se esta cobrança vier sem rastreio, herda as UTMs da primeira (a Stripe não as repete).
  let tipo = sale.tipo || "venda";
  if (sale.subscription_id) {
    const { data: antes } = await db.from("sales")
      .select("external_id,utm_source,utm_medium,utm_campaign,utm_content,utm_term,click_id")
      .eq("workspace_id", ws.id).eq("subscription_id", sale.subscription_id)
      .neq("external_id", sale.external_id).order("created_at").limit(1);
    const primeira = antes?.[0];
    if (primeira && tipo === "assinatura" && !sale.tipo_certo) tipo = "renovacao";
    if (primeira && !utms.utm_source && !utms.utm_campaign) {
      utms = { utm_source: primeira.utm_source, utm_medium: primeira.utm_medium, utm_campaign: primeira.utm_campaign,
               utm_content: primeira.utm_content, utm_term: primeira.utm_term };
      if (!click && primeira.click_id) click = { id: primeira.click_id } as any;
    }
  }

  // 1b. a venda pertence a este dashboard? (filtro de UTM)
  ws = await dashboardCerto(ws, utms);

  // 2. venda existente → merge sem excluir dados nem "voltar" status
  const { data: existing } = await db.from("sales").select("*")
    .eq("workspace_id", ws.id).eq("provider", provider).eq("external_id", sale.external_id).maybeSingle();

  let status = sale.status;
  if (existing && RANK[existing.status] > RANK[status] && !(existing.status === "canceled" && status === "approved")) {
    status = existing.status;
  }

  const row: any = { workspace_id: ws.id, provider, external_id: sale.external_id, status, updated_at: new Date().toISOString() };
  const fields: any = {
    payment_ref: sale.payment_ref, amount: sale.amount || null, currency: sale.currency || ws.currency,
    product_name: sale.product_name, customer_email: sale.customer_email, customer_name: sale.customer_name,
    customer_phone: sale.customer_phone, customer_ip: sale.customer_ip, payment_method: sale.payment_method,
    net_amount: sale.net_amount ?? null, tipo, subscription_id: sale.subscription_id ?? null,
    click_id: click?.id || null, ...utms, ...(utms.utm_source || utms.utm_campaign ? utmToAd(utms) : {})
  };
  for (const [k, v] of Object.entries(fields)) {
    if (v !== null && v !== undefined && v !== "") row[k] = v;
    else if (!existing) row[k] = k === "amount" ? 0 : null;
  }
  if (status === "approved" && !existing?.approved_at) row.approved_at = sale.approved_at || new Date().toISOString();

  const { data: saved, error } = await db.from("sales")
    .upsert(row, { onConflict: "workspace_id,provider,external_id" }).select("*").single();
  if (error) throw new Error(error.message);

  // 2b. parcela: qual cobrança desta assinatura é esta (1ª, 2ª, 3ª...)
  let parcela: number | null = saved.parcela ?? null;
  if (saved.status === "approved" && saved.subscription_id && !parcela) {
    const { data: pagas } = await db.from("sales").select("id,approved_at,created_at")
      .eq("workspace_id", ws.id).eq("subscription_id", saved.subscription_id)
      .in("status", ["approved", "refunded", "chargeback"]);
    const lista = (pagas || [])
      .map((p: any) => ({ id: p.id, t: new Date(p.approved_at || p.created_at).getTime() }))
      .sort((a, b) => a.t - b.t || String(a.id).localeCompare(String(b.id)));
    const i = lista.findIndex((p) => p.id === saved.id);
    parcela = i >= 0 ? i + 1 : lista.length || 1;
    await db.from("sales").update({ parcela }).eq("id", saved.id);
    saved.parcela = parcela;
  }

  // 3. ações só uma vez por venda aprovada
  if (saved.status === "approved") {
    if (!saved.capi_sent_at && ws.pixel_id && ws.capi_token) {
      const err = await sendCapiPurchase(ws, saved, click);
      await db.from("sales").update(err ? { capi_error: err } : { capi_sent_at: new Date().toISOString(), capi_error: null })
        .eq("id", saved.id);
    }
    const n = notifyOf(ws);
    if (!saved.notified_at && n.approved) {
      const liquido = await netOf(ws, saved);
      // venda nova (mesmo a 1ª cobrança de uma assinatura) é "Venda aprovada".
      // quem só pagou mais um mês é "Renovação aprovada", com o 🔂 na frente.
      const renovacao = tipo === "renovacao";
      const cabeca = renovacao ? "🔂 Renovação aprovada!" : "Venda aprovada!";
      const titulo = `${cabeca}${n.dashname ? ` | ${ws.name}` : ""}`;
      await avisarVenda(ws, titulo, corpoDoAviso(ws, saved, liquido), `ok-${saved.id}`).catch(() => {});
      await db.from("sales").update({ notified_at: new Date().toISOString() }).eq("id", saved.id);
    }
  } else if (saved.status === "pending" && !existing && notifyOf(ws).pending) {
    await avisarVenda(ws, `⏳ Checkout iniciado (ainda não pago)${notifyOf(ws).dashname ? ` | ${ws.name}` : ""}`,
      corpoDoAviso(ws, saved, await netOf(ws, saved)), `pend-${saved.id}`).catch(() => {});
  }
  return { id: saved.id, status: saved.status, tracked: !!(saved.utm_source || saved.utm_campaign), click: !!click };
}

// Atualiza status de uma venda já existente pela referência de pagamento (reembolsos, chargebacks)
export async function updateByPaymentRef(ws: any, provider: string, ref: string, status: "refunded" | "chargeback") {
  const { data, error } = await admin().from("sales").update({ status, updated_at: new Date().toISOString() })
    .eq("workspace_id", ws.id).eq("provider", provider).eq("payment_ref", ref).select("id");
  if (error) throw new Error(error.message);
  return data?.length || 0;
}

// ---------- sincronização do Meta (gasto + campanhas) ----------
export { syncWorkspace as syncWorkspaceSpend } from "./meta";
