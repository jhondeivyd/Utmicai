// Avisos de venda no celular (Web Push). As chaves ficam salvas na base
// de dados, para não ser preciso mexer em variáveis de ambiente.
import webpush from "web-push";
import { admin } from "./supabase/admin";

const CONTACTO = "mailto:avisos@utmcai.com";

async function chaves() {
  const db = admin();
  const { data } = await db.from("app_settings").select("key,value").in("key", ["push_public", "push_private"]);
  const get = (k: string) => (data || []).find((x: any) => x.key === k)?.value || "";
  let pub = get("push_public"), priv = get("push_private");
  if (!pub || !priv) {
    const novas = webpush.generateVAPIDKeys();
    pub = novas.publicKey; priv = novas.privateKey;
    await db.from("app_settings").upsert([
      { key: "push_public", value: pub },
      { key: "push_private", value: priv }
    ]);
  }
  return { pub, priv };
}

export async function chavePublica() {
  return (await chaves()).pub;
}

export async function guardarSubscricao(userId: string, wsId: string | null, sub: any) {
  if (!sub?.endpoint) throw new Error("inscrição inválida");
  const { error } = await admin().from("push_subs").upsert({
    endpoint: sub.endpoint,
    user_id: userId,
    workspace_id: wsId,
    p256dh: sub.keys?.p256dh || null,
    auth: sub.keys?.auth || null,
    updated_at: new Date().toISOString()
  }, { onConflict: "endpoint" });
  if (error) throw new Error(error.message);
}

export async function apagarSubscricao(endpoint: string) {
  await admin().from("push_subs").delete().eq("endpoint", endpoint);
}

// Envia para os celulares destes usuários. Inscrições mortas são excluídas.
export async function avisarUsuarios(ids: string[], titulo: string, texto: string, tag = "utmcai") {
  const lista = Array.from(new Set((ids || []).filter(Boolean)));
  if (!lista.length) return 0;

  const db = admin();
  const { data: subs } = await db.from("push_subs").select("*").in("user_id", lista);
  if (!subs?.length) return 0;

  const { pub, priv } = await chaves();
  webpush.setVapidDetails(CONTACTO, pub, priv);
  const carga = JSON.stringify({ title: titulo, body: texto, url: "/dashboard", tag });

  let enviados = 0;
  await Promise.all(subs.map(async (s: any) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } } as any, carga);
      enviados++;
    } catch (e: any) {
      if (e?.statusCode === 404 || e?.statusCode === 410) await apagarSubscricao(s.endpoint);
    }
  }));
  return enviados;
}

// Avisa quem tem acesso a este dashboard: o dono mais os colaboradores.
export async function avisarDashboard(ws: any, titulo: string, texto: string, tag?: string) {
  const { data: membros } = await admin().from("members").select("user_id").eq("workspace_id", ws.id);
  const ids = [ws.created_by, ...(membros || []).map((m: any) => m.user_id)];
  return avisarUsuarios(ids, titulo, texto, tag || "utmcai-" + ws.id);
}

// Cada venda leva uma tag própria. Se duas vendas partilhassem a tag, a segunda
// substituiria a primeira na bandeja do celular — e uma substituição não toca som.
export async function avisarVenda(ws: any, titulo: string, texto: string, chave?: string) {
  return avisarDashboard(ws, titulo, texto, `venda-${ws.id}-${chave || Date.now()}`);
}

// O resumo é montado em HTML (vinha do Telegram); no celular vai em texto simples
export function textoDoResumo(html: string) {
  const limpo = String(html || "")
    .replace(/<[^>]+>/g, "")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&")
    .trim();
  const linhas = limpo.split("\n").filter(Boolean);
  return { titulo: linhas[0] || "UtmCai", texto: linhas.slice(1).join(" · ") };
}
