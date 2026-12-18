import { NextResponse } from "next/server";
import { getContext } from "@/lib/session";
import { avisarUsuarios } from "@/lib/push";

export const runtime = "nodejs";

// Manda um aviso de teste para os celulares de quem está logado.
export async function POST() {
  try {
    const ctx = await getContext();
    const enviados = await avisarUsuarios(
      [ctx.user.id],
      "Teste do UtmCai ✅",
      "Se você está lendo isto, os avisos de venda estão funcionando.",
      "teste"
    );
    return NextResponse.json({ ok: enviados > 0, enviados });
  } catch (e: any) {
    return NextResponse.json({ ok: false, erro: e?.message || "erro" }, { status: 400 });
  }
}
