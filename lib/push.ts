// Avisos de venda no telemóvel (Web Push). As chaves ficam guardadas na base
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
  if (!sub?.endpoint) throw new Error("subscrição inválida");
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

// Envia a quem tem acesso a este dashboard. Subscrições mortas são apagadas.
export async function avisarVenda(ws: any, titulo: string, texto: string) {
  const db = admin();
  const { data: membros } = await db.from("members").select("user_id").eq("workspace_id", ws.id);
  const ids = (membros || []).map((m: any) => m.user_id);
  if (!ids.length) return;

  const { data: subs } = await db.from("push_subs").select("*").in("user_id", ids);
  if (!subs?.length) return;

  const { pub, priv } = await chaves();
  webpush.setVapidDetails(CONTACTO, pub, priv);
  const carga = JSON.stringify({ title: titulo, body: texto, url: "/dashboard", tag: "venda-" + ws.id });

  await Promise.all(subs.map(async (s: any) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } } as any, carga);
    } catch (e: any) {
      if (e?.statusCode === 404 || e?.statusCode === 410) await apagarSubscricao(s.endpoint);
    }
  }));
}
