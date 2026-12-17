import { NextRequest, NextResponse } from "next/server";
import { getContext } from "@/lib/session";
import { guardarSubscricao, apagarSubscricao } from "@/lib/push";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const ctx = await getContext();
  const body = await req.json().catch(() => ({}));
  try {
    await guardarSubscricao(ctx.user.id, ctx.ws?.id || null, body.sub);
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ ok: false, erro: e?.message }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  await getContext();
  const body = await req.json().catch(() => ({}));
  if (body.endpoint) await apagarSubscricao(body.endpoint);
  return NextResponse.json({ ok: true });
}
