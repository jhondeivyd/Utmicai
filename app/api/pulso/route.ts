import { NextResponse } from "next/server";
import { getContext } from "@/lib/session";
import { admin } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

// Pulso de vendas: diz quantas vendas aprovadas entraram depois de um certo instante.
// O painel chama isto de tempos a tempos para tocar o som quando cai venda nova.
export async function GET(req: Request) {
  const ctx = await getContext();
  if (!ctx.ws) return NextResponse.json({ erro: "sem dashboard" }, { status: 404 });

  const desde = new URL(req.url).searchParams.get("desde");
  const db = admin();

  // a venda aprovada mais recente deste dashboard
  const { data: ultima } = await db
    .from("sales")
    .select("id, created_at, amount, currency, product_name, tipo")
    .eq("workspace_id", ctx.ws.id)
    .eq("status", "approved")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!ultima) return NextResponse.json({ novas: 0, at: null });

  // primeira chamada: só marca o ponto de partida, não toca nada
  if (!desde) return NextResponse.json({ novas: 0, at: ultima.created_at });

  const { count } = await db
    .from("sales")
    .select("id", { count: "exact", head: true })
    .eq("workspace_id", ctx.ws.id)
    .eq("status", "approved")
    .gt("created_at", desde);

  return NextResponse.json({
    novas: count || 0,
    at: ultima.created_at,
    valor: ultima.amount,
    moeda: ultima.currency || ctx.ws.currency,
    produto: ultima.product_name,
    tipo: ultima.tipo
  });
}
