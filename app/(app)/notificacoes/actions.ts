"use server";
import { redirect } from "next/navigation";
import { assertCanEdit } from "@/lib/session";
import { admin } from "@/lib/supabase/admin";
import { notifyOf } from "@/lib/integrations";
import { avisarDashboard, textoDoResumo } from "@/lib/push";
import { buildReport } from "@/lib/reports";

const back = (m: string, ok = true) => redirect(`/notificacoes?m=${encodeURIComponent((ok ? "ok:" : "e:") + m)}`);
const yes = (fd: FormData, k: string) => fd.get(k) === "1";

export async function saveNotify(fd: FormData) {
  const wsId = String(fd.get("ws"));
  await assertCanEdit(wsId);
  const notify = {
    pending: yes(fd, "pending"), approved: yes(fd, "approved"),
    value: fd.get("value") === "total" ? "total" : "comissao",
    product: yes(fd, "product"), campaign: yes(fd, "campaign"), dashname: yes(fd, "dashname"),
    hours: [8, 12, 18, 23].filter((h) => fd.get(`h${h}`) === "on"),
    style: ["lucro", "detalhado", "criativas"].includes(String(fd.get("style"))) ? String(fd.get("style")) : "detalhado"
  };
  const { error } = await admin().from("workspaces").update({ notify }).eq("id", wsId);
  if (error) return back(error.message, false);
  back("Notificações salvas");
}

export async function testNotify(fd: FormData) {
  const ctx = await assertCanEdit(String(fd.get("ws")));
  const n = notifyOf(ctx.ws);
  const { titulo, texto } = textoDoResumo(await buildReport(ctx.ws, n.style, new Date().getHours()));
  const enviados = await avisarDashboard(ctx.ws, titulo, texto, "resumo-" + ctx.ws.id);
  back(enviados > 0
    ? `Resumo de teste enviado para ${enviados} aparelho(s)`
    : "Nenhum aparelho com avisos ativados ainda", enviados > 0);
}
