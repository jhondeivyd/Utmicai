import { NextResponse } from "next/server";
import { chavePublica } from "@/lib/push";

export const runtime = "nodejs";

export async function GET() {
  try {
    return NextResponse.json({ chave: await chavePublica() });
  } catch (e: any) {
    return NextResponse.json({ erro: e?.message || "erro" }, { status: 500 });
  }
}
