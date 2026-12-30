// Servidor MCP do UtmCai: deixa o Claude ler os números e mexer nas campanhas.
// Protocolo JSON-RPC 2.0 sobre HTTP, que é o que os clientes de MCP falam.
import { NextRequest, NextResponse } from "next/server";
import { admin } from "@/lib/supabase/admin";
import { loadPeriod, loadExtraCosts } from "@/lib/data";
import { totals, aggregate, fmt } from "@/lib/metrics";
import { resolveRange } from "@/lib/dates";
import { setStatus, setDailyBudget } from "@/lib/meta";
import { runRulesForWorkspace, describeRule, RULE_METRICS, OPS, WINDOWS, ACTIONS, LEVELS } from "@/lib/rules";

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
  },
  {
    name: "regras_listar",
    description:
      "Lista as regras automáticas deste dashboard, em português, com o estado de cada uma, se está em simulação e quando correu pela última vez. Só lê.",
    inputSchema: { type: "object", properties: {} }
  },
  {
    name: "regra_testar",
    description:
      "Corre uma regra em SIMULAÇÃO e diz o que ela faria agora, sem mexer em nada no Facebook. Use isto antes de criar ou ligar qualquer regra, e mostre o resultado à pessoa.",
    inputSchema: {
      type: "object",
      properties: { id: { type: "string", description: "ID da regra, como aparece em regras_listar." } },
      required: ["id"]
    }
  },
  {
    name: "regra_criar",
    description:
      "Cria uma regra automática. A regra passa a agir sozinha de tempos a tempos e pode pausar anúncios ou mexer em orçamento, por isso confirme com a pessoa a regra inteira, em palavras, antes de chamar. Nasce em simulação salvo indicação contrária: depois de criar, corra regra_testar e mostre o resultado.",
    inputSchema: {
      type: "object",
      properties: {
        nome: { type: "string", description: "Nome curto da regra." },
        nivel: { type: "string", enum: ["campaign", "adset", "ad"], description: "Sobre o que age: campanhas, conjuntos ou anúncios." },
        janela: { type: "string", enum: ["today", "yesterday", "last_3d", "last_7d", "last_14d", "last_30d"], description: "Período em que as condições são medidas." },
        condicoes: {
          type: "array",
          description: "Todas têm de ser verdadeiras ao mesmo tempo. Percentagens em número inteiro (1,5% = 1.5).",
          items: {
            type: "object",
            properties: {
              metric: { type: "string", description: "spend, sales, revenue, profit, roas, roi, cpa, ctr, cpm, cpc, ic, cost_ic, lpv, link_clicks ou pending." },
              op: { type: "string", enum: ["gt", "gte", "lt", "lte", "eq"] },
              value: { type: "number" }
            },
            required: ["metric", "op", "value"]
          }
        },
        acao: { type: "string", enum: ["pause", "activate", "budget_up", "budget_down", "budget_set", "notify"] },
        valor_acao: { type: "number", description: "Percentagem para budget_up/budget_down, valor para budget_set." },
        frequencia_min: { type: "number", description: "De quantos em quantos minutos corre: 15, 30, 60, 120, 240, 360, 720 ou 1440. Padrão 60." },
        filtro_nome: { type: "string", description: "Só age em entidades cujo nome contenha isto. Vários termos separados por vírgula." },
        produto: { type: "string", description: "Mede só as vendas deste produto." },
        hora_de: { type: "number", description: "Hora a partir da qual pode correr (0-23)." },
        hora_ate: { type: "number", description: "Hora até à qual pode correr (0-23)." },
        cooldown_horas: { type: "number", description: "Não repete a ação na mesma entidade dentro destas horas. Padrão 6." },
        limite_diario: { type: "number", description: "Máximo de ações por dia desta regra." },
        simulacao: { type: "boolean", description: "True (padrão) só regista o que faria. False age de verdade." }
      },
      required: ["nome", "nivel", "janela", "condicoes", "acao"]
    }
  },
  {
    name: "regra_alterar",
    description:
      "Muda uma regra que já existe. Pode mexer em dinheiro de forma contínua: confirme com a pessoa o que muda, do que para o quê, antes de chamar. Passe só os campos que mudam.",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string", description: "ID da regra." },
        nome: { type: "string" },
        janela: { type: "string", enum: ["today", "yesterday", "last_3d", "last_7d", "last_14d", "last_30d"] },
        condicoes: { type: "array", items: { type: "object" }, description: "Substitui todas as condições." },
        acao: { type: "string", enum: ["pause", "activate", "budget_up", "budget_down", "budget_set", "notify"] },
        valor_acao: { type: "number" },
        frequencia_min: { type: "number" },
        filtro_nome: { type: "string" },
        produto: { type: "string" },
        hora_de: { type: "number" },
        hora_ate: { type: "number" },
        cooldown_horas: { type: "number" },
        limite_diario: { type: "number" },
        simulacao: { type: "boolean" }
      },
      required: ["id"]
    }
  },
  {
    name: "regra_estado",
    description:
      "Liga ou desliga uma regra, sem a apagar. Ligar faz a regra voltar a agir sozinha: confirme com a pessoa antes de ligar.",
    inputSchema: {
      type: "object",
      properties: {
        id: { type: "string", description: "ID da regra." },
        ativa: { type: "boolean", description: "True liga, false desliga." }
      },
      required: ["id", "ativa"]
    }
  },
  {
    name: "regras_historico",
    description:
      "O que as regras já fizeram: entidade, ação, se foi simulação, e os números no momento da decisão. Só lê.",
    inputSchema: {
      type: "object",
      properties: {
        limite: { type: "number", description: "Padrão 20, máximo 100." },
        regra_id: { type: "string", description: "Só o histórico desta regra." }
      }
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

  // ---------- regras automáticas ----------
  if (nome.startsWith("regra")) return await regras(ws, nome, args, moeda);

  throw new Error(`Ferramenta desconhecida: ${nome}`);
}

// Campos que o Claude pode mexer numa regra, com o nome em português → coluna
const CAMPOS: Record<string, string> = {
  nome: "name", janela: "time_window", condicoes: "conditions", acao: "action",
  valor_acao: "action_value", frequencia_min: "frequency_min", filtro_nome: "name_filter",
  produto: "product", hora_de: "hour_from", hora_ate: "hour_to",
  cooldown_horas: "cooldown_hours", limite_diario: "daily_limit", simulacao: "dry_run"
};

function validarCondicoes(cs: any): any[] {
  if (!Array.isArray(cs) || !cs.length) throw new Error("A regra precisa de pelo menos uma condição.");
  return cs.map((c: any) => {
    const metric = String(c?.metric || "");
    if (!(RULE_METRICS as readonly string[]).includes(metric))
      throw new Error(`Métrica desconhecida: ${metric}. Use uma de: ${RULE_METRICS.join(", ")}`);
    if (!OPS[String(c?.op)]) throw new Error(`Operador desconhecido: ${c?.op}. Use gt, gte, lt, lte ou eq.`);
    if (!Number.isFinite(Number(c?.value))) throw new Error("Cada condição precisa de um valor numérico.");
    return { metric, op: String(c.op), value: Number(c.value) };
  });
}

async function regras(ws: any, nome: string, args: any, moeda: string): Promise<string> {
  const db = admin();

  if (nome === "regras_listar") {
    const { data } = await db.from("rules").select("*").eq("workspace_id", ws.id).order("created_at");
    if (!data?.length) return "Nenhuma regra criada neste dashboard.";
    return data.map((r: any) => [
      `${r.active ? "🟢 ligada" : "⚪ desligada"}${r.dry_run ? " · 🧪 simulação" : ""} · ${r.name}`,
      `  ${describeRule(r, moeda)}`,
      `  Age em: ${LEVELS[r.level] || r.level}${r.name_filter ? ` cujo nome contenha "${r.name_filter}"` : ""}${r.product ? ` · só o produto ${r.product}` : ""}`,
      `  Corre: ${(r.frequency_min || 15) >= 60 ? `a cada ${(r.frequency_min || 15) / 60}h` : `a cada ${r.frequency_min} min`}` +
        `${r.hour_from != null && r.hour_to != null ? ` · só entre ${r.hour_from}h e ${r.hour_to}h` : ""}` +
        ` · espera ${r.cooldown_hours}h antes de repetir na mesma${r.daily_limit ? ` · no máximo ${r.daily_limit} ações/dia` : ""}`,
      `  Última execução: ${r.last_run_at ? new Date(r.last_run_at).toLocaleString("pt-BR", { timeZone: ws.timezone, dateStyle: "short", timeStyle: "short" }) : "nunca"}`,
      `  id: ${r.id}`
    ].join("\n")).join("\n\n");
  }

  if (nome === "regra_testar") {
    const id = String(args?.id || "").trim();
    if (!id) throw new Error("Falta o id da regra.");
    const { data: r } = await db.from("rules").select("*").eq("id", id).eq("workspace_id", ws.id).maybeSingle();
    if (!r) throw new Error("Regra não encontrada neste dashboard.");
    const res = await runRulesForWorkspace(ws, { onlyRuleId: id, forceDry: true });
    const cab = `🧪 Simulação de "${r.name}" — ${describeRule(r, moeda)}\nNada foi alterado no Facebook.`;
    if (!res.length) return `${cab}\n\nNenhuma ${LEVELS[r.level]?.toLowerCase() || "entidade"} bate com as condições agora.`;
    return `${cab}\n\nSeriam afetadas ${res.length}:\n` + res.map((x: any) => `• ${x.entity}${x.ok ? "" : ` — ${x.detail}`}`).join("\n");
  }

  if (nome === "regra_criar") {
    const condicoes = validarCondicoes(args?.condicoes);
    const acao = String(args?.acao || "");
    if (!ACTIONS[acao]) throw new Error(`Ação desconhecida: ${acao}`);
    if (["budget_up", "budget_down", "budget_set"].includes(acao) && !(Number(args?.valor_acao) > 0))
      throw new Error("Ações de orçamento precisam de valor_acao maior que zero.");
    if (!LEVELS[String(args?.nivel)]) throw new Error("nivel tem de ser campaign, adset ou ad.");
    if (!WINDOWS[String(args?.janela)]) throw new Error("janela inválida.");

    const row: any = {
      workspace_id: ws.id, name: String(args.nome).slice(0, 120), level: String(args.nivel),
      time_window: String(args.janela), conditions: condicoes, action: acao,
      action_value: args?.valor_acao != null ? Number(args.valor_acao) : null,
      frequency_min: Number(args?.frequencia_min) || 60,
      cooldown_hours: args?.cooldown_horas != null ? Number(args.cooldown_horas) : 6,
      dry_run: args?.simulacao !== false,   // nasce em simulação salvo indicação contrária
      active: true, notify: true
    };
    for (const k of ["filtro_nome", "produto", "hora_de", "hora_ate", "limite_diario"]) {
      if (args?.[k] != null && args[k] !== "") row[CAMPOS[k]] = k.startsWith("hora") || k === "limite_diario" ? Number(args[k]) : String(args[k]);
    }
    const { data, error } = await db.from("rules").insert(row).select("*").single();
    if (error) throw new Error(error.message);
    return [
      `Regra criada${data.dry_run ? " em SIMULAÇÃO (não age, só regista o que faria)" : " e ATIVA (age de verdade)"}: ${data.name}`,
      describeRule(data, moeda),
      `Age em: ${LEVELS[data.level]} · corre a cada ${data.frequency_min} min`,
      `id: ${data.id}`,
      data.dry_run ? "Corra regra_testar para ver o que ela faria agora." : ""
    ].filter(Boolean).join("\n");
  }

  if (nome === "regra_alterar") {
    const id = String(args?.id || "").trim();
    if (!id) throw new Error("Falta o id da regra.");
    const { data: antes } = await db.from("rules").select("*").eq("id", id).eq("workspace_id", ws.id).maybeSingle();
    if (!antes) throw new Error("Regra não encontrada neste dashboard.");

    const upd: any = {};
    for (const [pt, col] of Object.entries(CAMPOS)) {
      if (args?.[pt] === undefined) continue;
      if (pt === "condicoes") upd[col] = validarCondicoes(args[pt]);
      else if (pt === "acao") { if (!ACTIONS[String(args[pt])]) throw new Error(`Ação desconhecida: ${args[pt]}`); upd[col] = String(args[pt]); }
      else if (pt === "janela") { if (!WINDOWS[String(args[pt])]) throw new Error("janela inválida."); upd[col] = String(args[pt]); }
      else if (pt === "simulacao") upd[col] = !!args[pt];
      else if (["valor_acao", "frequencia_min", "hora_de", "hora_ate", "cooldown_horas", "limite_diario"].includes(pt)) upd[col] = Number(args[pt]);
      else upd[col] = String(args[pt]);
    }
    if (!Object.keys(upd).length) return "Nada para alterar: nenhum campo foi passado.";

    const { data: depois, error } = await db.from("rules").update(upd).eq("id", id).eq("workspace_id", ws.id).select("*").single();
    if (error) throw new Error(error.message);
    const mudancas = Object.entries(CAMPOS)
      .filter(([, col]) => col in upd)
      .map(([pt, col]) => `• ${pt}: ${JSON.stringify(antes[col])} → ${JSON.stringify(depois[col])}`);
    return [`Regra alterada: ${depois.name}`, ...mudancas, "", `Agora: ${describeRule(depois, moeda)}`,
      depois.dry_run ? "Continua em SIMULAÇÃO." : "Está ATIVA e age de verdade."].join("\n");
  }

  if (nome === "regra_estado") {
    const id = String(args?.id || "").trim();
    if (!id) throw new Error("Falta o id da regra.");
    const ativa = !!args?.ativa;
    const { data, error } = await db.from("rules").update({ active: ativa }).eq("id", id).eq("workspace_id", ws.id).select("*").single();
    if (error) throw new Error(error.message);
    if (!data) throw new Error("Regra não encontrada neste dashboard.");
    return `Regra "${data.name}" ${ativa ? "LIGADA" : "DESLIGADA"}.` +
      (ativa && !data.dry_run ? ` Age de verdade a cada ${data.frequency_min} min: ${describeRule(data, moeda)}` : "") +
      (ativa && data.dry_run ? " Continua em simulação, então só regista." : "");
  }

  if (nome === "regras_historico") {
    const lim = Math.min(Math.max(Number(args?.limite) || 20, 1), 100);
    let q = db.from("rule_logs").select("*").eq("workspace_id", ws.id).order("created_at", { ascending: false }).limit(lim);
    if (args?.regra_id) q = q.eq("rule_id", String(args.regra_id));
    const { data } = await q;
    if (!data?.length) return "As regras ainda não fizeram nada.";
    return data.map((l: any) => {
      const s = l.snapshot || {};
      const nums = [s.spend != null ? `gasto ${fmt(Number(s.spend), "money", moeda)}` : null,
        s.sales != null ? `${s.sales} vendas` : null,
        s.roi != null ? `ROI ${fmt(Number(s.roi), "pct", moeda)}` : null].filter(Boolean).join(" · ");
      return `${new Date(l.created_at).toLocaleString("pt-BR", { timeZone: ws.timezone, dateStyle: "short", timeStyle: "short" })} · ` +
        `${l.dry_run ? "🧪 " : ""}${l.ok ? "" : "❌ "}${l.entity_name || l.entity_id || "—"} · ${l.detail || l.action}${nums ? `\n   ${nums}` : ""}`;
    }).join("\n");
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
