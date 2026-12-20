// Servidor MCP do UtmCai: deixa o Claude ler os números e mexer nas campanhas.
// Protocolo JSON-RPC 2.0 sobre HTTP, que é o que os clientes de MCP falam.
import { NextRequest, NextResponse } from "next/server";
import { admin } from "@/lib/supabase/admin";
import { loadPeriod, loadExtraCosts } from "@/lib/data";
import { totals, aggregate, fmt } from "@/lib/metrics";
import { resolveRange } from "@/lib/dates";
import { setStatus, setDailyBudget } from "@/lib/meta";

export const dynamic = "force-dynamic";

// ---------- ferramentas que o Claude enxerga ----------
const FERRAMENTAS = [
  {
    name: "resumo",
    description:
      "Números do dashboard num período: faturamento, gasto, lucro, ROAS, ROI, CPA, vendas novas e renovações de assinatura. Use para responder 'como estão as vendas hoje'.",
    inputSchema: {
      type: "object",
      properties: {
        periodo: {
          type: "string",
          enum: ["today", "yesterday", "last7", "last30", "last90", "month", "lastmonth"],
          description: "Período. Padrão: today."
        }
      }
    }
  },
  {
    name: "campanhas",
    description:
      "Lista as campanhas do período com gasto, vendas, faturamento, lucro, ROAS e CPA, da mais lucrativa para a menos. Use antes de decidir pausar ou subir orçamento.",
    inputSchema: {
      type: "object",
      properties: {
        periodo: { type: "string", enum: ["today", "yesterday", "last7", "last30", "last90", "month", "lastmonth"] },
        nivel: { type: "string", enum: ["campaign", "adset", "ad"], description: "Padrão: campaign." },
        limite: { type: "number", description: "Quantas linhas trazer. Padrão 20." }
      }
    }
  },
  {
    name: "vendas_recentes",
    description: "As últimas vendas que entraram, com valor, produto, tipo (venda nova ou renovação) e campanha de origem.",
    inputSchema: {
      type: "object",
      properties: { limite: { type: "number", description: "Padrão 20, máximo 100." } }
    }
  },
  {
    name: "pausar",
    description:
      "Pausa uma campanha, conjunto ou anúncio no Facebook. Ação que gasta ou deixa de gastar dinheiro: confirme com a pessoa antes de chamar.",
    inputSchema: {
      type: "object",
      properties: { id: { type: "string", description: "ID da campanha, conjunto ou anúncio." } },
      required: ["id"]
    }
  },
  {
    name: "ativar",
    description:
      "Reativa uma campanha, conjunto ou anúncio pausado. Ação que volta a gastar dinheiro: confirme com a pessoa antes de chamar.",
    inputSchema: {
      type: "object",
      properties: { id: { type: "string", description: "ID da campanha, conjunto ou anúncio." } },
      required: ["id"]
    }
  },
  {
    name: "mudar_orcamento",
    description:
      "Muda o orçamento diário de uma campanha ou conjunto. Ação que mexe no dinheiro: diga o valor à pessoa e confirme antes de chamar.",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string", description: "ID da campanha ou conjunto." },
        valor: { type: "number", description: "Novo orçamento diário, na moeda da conta de anúncio." }
      },
      required: ["id", "valor"]
    }
  }
];

// ---------- quem está chamando ----------
async function workspaceDoToken(token: string) {
  if (!token || token.length < 16) return null;
  const { data } = await admin().from("workspaces").select("*").eq("mcp_token", token).maybeSingle();
  return data || null;
}

const periodoValido = (p: any) =>
  ["today", "yesterday", "last7", "last30", "last90", "month", "lastmonth"].includes(String(p)) ? String(p) : "today";

// ---------- o que cada ferramenta faz ----------
async function executar(ws: any, nome: string, args: any): Promise<string> {
  const moeda = ws.currency || "BRL";
  const m = (v: number) => fmt(v, "money", moeda);

  if (nome === "resumo" || nome === "campanhas") {
    const r = resolveRange({ p: periodoValido(args?.periodo) }, ws.timezone);
    const tudo = await loadPeriod(ws, r);

    if (nome === "resumo") {
      const extra = await loadExtraCosts(ws, r, tudo.prods);
      const t = totals(tudo.sales, tudo.spend, { ...tudo.costs, extra } as any);
      const aprovadas = tudo.sales.filter((s: any) => s.status === "approved");
      const renov = aprovadas.filter((s: any) => s.tipo === "renovacao");
      const novas = aprovadas.filter((s: any) => s.tipo !== "renovacao");
      const soma = (l: any[]) => l.reduce((a, s) => a + (Number(s.amount) || 0), 0);
      return [
        `Dashboard: ${ws.name} · período ${r.from} a ${r.to} · valores em ${moeda}`,
        `Faturamento bruto: ${m(t.revenue)} (líquido ${m(t.net)})`,
        `Gasto com anúncios: ${m(t.spend)}`,
        `Lucro: ${m(t.profit)} · ROAS ${t.roas.toFixed(2)} · ROI ${fmt(t.roi, "pct", moeda)}`,
        `Vendas aprovadas: ${t.sales} · CPA ${m(t.cpa)} · ticket médio ${m(t.ticket)}`,
        `  das quais novas (vindas das campanhas): ${novas.length} · ${m(soma(novas))}`,
        `  e renovações de assinatura: ${renov.length} · ${m(soma(renov))}`,
        `Pendentes: ${t.pending} · ${m(t.pending_amount)}`,
        `Reembolsos e chargebacks: ${t.refunds + t.chargebacks} · ${m(t.refund_amount)}`
      ].join("\n");
    }

    const nivel = ["campaign", "adset", "ad"].includes(String(args?.nivel)) ? String(args.nivel) : "campaign";
    const limite = Math.min(Math.max(Number(args?.limite) || 20, 1), 100);
    const linhas = aggregate(nivel as any, tudo.sales, tudo.spend, tudo.entities, tudo.costs)
      .sort((a: any, b: any) => b.profit - a.profit)
      .slice(0, limite);
    if (!linhas.length) return "Nenhuma campanha com movimento nesse período.";
    return [
      `${linhas.length} ${nivel === "campaign" ? "campanhas" : nivel === "adset" ? "conjuntos" : "anúncios"} · ${r.from} a ${r.to} · ${moeda}`,
      ...linhas.map((x: any) =>
        `• ${x.name}${x.status && x.status !== "ACTIVE" ? ` [${x.status}]` : ""} (id ${x.id})\n` +
        `  gasto ${m(x.spend)} · ${x.sales} vendas · faturamento ${m(x.revenue)} · lucro ${m(x.profit)} · ROAS ${x.spend ? x.roas.toFixed(2) : "—"} · CPA ${x.sales ? m(x.cpa) : "—"}`
      )
    ].join("\n");
  }

  if (nome === "vendas_recentes") {
    const limite = Math.min(Math.max(Number(args?.limite) || 20, 1), 100);
    const { data } = await admin()
      .from("sales")
      .select("sale_date,status,amount,currency,product_name,tipo,parcela,campaign_name,utm_source")
      .eq("workspace_id", ws.id)
      .order("sale_date", { ascending: false })
      .limit(limite);
    if (!data?.length) return "Nenhuma venda registada ainda.";
    const tipoDe = (s: any) =>
      s.tipo === "renovacao" ? `renovação${s.parcela ? ` ${s.parcela}ª` : ""}` : s.tipo === "assinatura" ? "assinatura (1ª)" : "venda avulsa";
    return data
      .map((s: any) =>
        `${new Date(s.sale_date).toLocaleString("pt-BR", { timeZone: ws.timezone, dateStyle: "short", timeStyle: "short" })} · ` +
        `${fmt(Number(s.amount) || 0, "money", s.currency || moeda)} · ${s.status} · ${tipoDe(s)} · ` +
        `${s.product_name || "sem produto"} · ${s.campaign_name || s.utm_source || "sem rastreio"}`
      )
      .join("\n");
  }

  if (nome === "pausar" || nome === "ativar") {
    const id = String(args?.id || "").trim();
    if (!id) throw new Error("Falta o id");
    await setStatus(ws, id, nome === "pausar" ? "PAUSED" : "ACTIVE");
    return `${nome === "pausar" ? "Pausado" : "Ativado"}: ${id}`;
  }

  if (nome === "mudar_orcamento") {
    const id = String(args?.id || "").trim();
    const valor = Number(args?.valor);
    if (!id) throw new Error("Falta o id");
    if (!(valor > 0)) throw new Error("Orçamento inválido");
    await setDailyBudget(ws, id, valor);
    return `Orçamento diário de ${id} passou para ${m(valor)}`;
  }

  throw new Error(`Ferramenta desconhecida: ${nome}`);
}

// ---------- JSON-RPC ----------
const erro = (id: any, code: number, message: string) =>
  NextResponse.json({ jsonrpc: "2.0", id: id ?? null, error: { code, message } });

export async function POST(req: NextRequest, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  let corpo: any = null;
  try { corpo = await req.json(); } catch { return erro(null, -32700, "JSON inválido"); }

  const id = corpo?.id ?? null;
  const metodo = String(corpo?.method || "");

  const ws = await workspaceDoToken(token);
  if (!ws) return erro(id, -32001, "Token inválido. Gere um novo em Integrações no UtmCai.");

  if (metodo === "initialize") {
    return NextResponse.json({
      jsonrpc: "2.0", id,
      result: {
        protocolVersion: "2024-11-05",
        capabilities: { tools: {} },
        serverInfo: { name: "UtmCai", version: "1.0.0" }
      }
    });
  }

  // avisos não esperam resposta
  if (metodo.startsWith("notifications/")) return new NextResponse(null, { status: 202 });

  if (metodo === "tools/list") {
    return NextResponse.json({ jsonrpc: "2.0", id, result: { tools: FERRAMENTAS } });
  }

  if (metodo === "tools/call") {
    const nome = String(corpo?.params?.name || "");
    try {
      const texto = await executar(ws, nome, corpo?.params?.arguments || {});
      return NextResponse.json({ jsonrpc: "2.0", id, result: { content: [{ type: "text", text: texto }] } });
    } catch (e: any) {
      return NextResponse.json({
        jsonrpc: "2.0", id,
        result: { content: [{ type: "text", text: `Erro: ${e?.message || e}` }], isError: true }
      });
    }
  }

  if (metodo === "ping") return NextResponse.json({ jsonrpc: "2.0", id, result: {} });

  return erro(id, -32601, `Método não suportado: ${metodo}`);
}

export async function GET() {
  return NextResponse.json({ ok: true, servidor: "UtmCai MCP", transporte: "JSON-RPC sobre HTTP POST" });
}
