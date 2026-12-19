"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { assertCanEdit } from "@/lib/session";
import { admin } from "@/lib/supabase/admin";
import { syncWorkspaceSpend } from "@/lib/ingest";
import { atualizarCotacoes } from "@/lib/fx";

export async function syncNow(fd: FormData) {
  const ctx = await assertCanEdit(String(fd.get("ws")));
  // cotação nova e gasto do Meta, ao mesmo tempo
  const [r] = await Promise.all([
    syncWorkspaceSpend(ctx.ws, Number(fd.get("days")) || 7),
    atualizarCotacoes().catch(() => null),
  ]);
  revalidatePath("/dashboard");
  redirect(`/dashboard?sync=${encodeURIComponent((r.ok ? "ok:" : "e:") + r.msg)}`);
}

// Ordem e quais quadros aparecem no painel, por dashboard
export async function salvarLayout(wsId: string, ordem: string[], tam: Record<string, [number, number]>) {
  await assertCanEdit(wsId);
  await admin().from("workspaces").update({ layout: { ordem, tam } }).eq("id", wsId);
  revalidatePath("/dashboard");
}
