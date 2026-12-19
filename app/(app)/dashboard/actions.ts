"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { assertCanEdit } from "@/lib/session";
import { admin } from "@/lib/supabase/admin";
import { syncWorkspaceSpend } from "@/lib/ingest";

export async function syncNow(fd: FormData) {
  const ctx = await assertCanEdit(String(fd.get("ws")));
  const r = await syncWorkspaceSpend(ctx.ws, Number(fd.get("days")) || 7);
  revalidatePath("/dashboard");
  redirect(`/dashboard?sync=${encodeURIComponent((r.ok ? "ok:" : "e:") + r.msg)}`);
}

// Ordem e quais quadros aparecem no painel, por dashboard
export async function salvarLayout(wsId: string, ordem: string[], tam: Record<string, [number, number]>) {
  await assertCanEdit(wsId);
  await admin().from("workspaces").update({ layout: { ordem, tam } }).eq("id", wsId);
  revalidatePath("/dashboard");
}
