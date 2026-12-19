import Link from "next/link";
import NoWs from "@/components/NoWs";
import { getContext } from "@/lib/session";
import { cotacoesDeHoje, converter } from "@/lib/fx";
import { admin } from "@/lib/supabase/admin";
import { resolveRange } from "@/lib/dates";
import { money } from "@/lib/integrations";
import RangeBar from "@/components/RangeBar";

const ST: Record<string, string> = { approved: "Aprovada", pending: "Pendente", refunded: "Reembolso", chargeback: "Chargeback", canceled: "Cancelada" };
const maskEmail = (e?: string) => (e ? e.replace(/^(.{2}).*(@.*)$/, "$1•••$2") : "—");

// "Assinatura 3ª" para cobranças de assinatura, "Avulsa" para venda normal
function tipoDe(s: any) {
  const assina = !!s.subscription_id || (s.tipo && s.tipo !== "venda");
  if (!assina) return <span className="mut">Avulsa</span>;
  return <span>Assinatura{s.parcela ? <b> {s.parcela}ª</b> : null}</span>;
}

export default async function Vendas({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const ctx = await getContext();
  if (!ctx.ws) return <NoWs />;
  const ws = ctx.ws;
  const r = resolveRange(sp, ws.timezone);
  let q = admin().from("sales").select("*").eq("workspace_id", ws.id)
    .gte("sale_date", r.startIso).lt("sale_date", r.endIso).order("sale_date", { ascending: false }).limit(500);
  if (sp.s && ST[sp.s]) q = q.eq("status", sp.s);
  const { data: sales } = await q;
  const extra: Record<string, string> = sp.s ? { s: sp.s } : {};

  // tudo na moeda do dashboard, pela cotação de hoje
  const moedaPainel = (ws.currency || "BRL").toUpperCase();
  const precisaConverter = (sales || []).some((v: any) => (v.currency || moedaPainel).toUpperCase() !== moedaPainel);
  let cotacao: { dia: string; taxas: Record<string, number> } | null = null;
  if (precisaConverter) { try { cotacao = await cotacoesDeHoje(); } catch { cotacao = null; } }
  const emMoedaDoPainel = (v: any) => {
    const c = (v.currency || moedaPainel).toUpperCase();
    if (!cotacao || c === moedaPainel) return Number(v.amount) || 0;
    return converter(Number(v.amount) || 0, c, moedaPainel, cotacao.taxas);
  };

  return (
    <>
      <div className="top">
        <div className="titulo-linha">
          <h1>Vendas</h1>
          {cotacao && <span className="nota-cotacao">em {moedaPainel} · cotação de {cotacao.dia.split("-").reverse().slice(0, 2).join("/")}</span>}
        </div>
        <RangeBar base="/vendas" p={r.p} from={r.from} to={r.to} extra={extra} />
      </div>
      <div className="tabs" style={{ marginBottom: 12 }}>
        <Link className={"tab" + (!sp.s ? " on" : "")} href={`/vendas?p=${r.p}&from=${r.from}&to=${r.to}`}>Todas</Link>
        {Object.entries(ST).map(([k, l]) => <Link key={k} className={"tab" + (sp.s === k ? " on" : "")} href={`/vendas?p=${r.p}&from=${r.from}&to=${r.to}&s=${k}`}>{l}</Link>)}
      </div>
      <div className="card tbl">
        <table>
          <thead><tr><th>Data</th><th>Status</th><th>Tipo</th><th className="n">Valor</th><th>Produto</th><th>Cliente</th><th>Origem</th><th>Campanha</th><th>Anúncio</th><th>Checkout</th><th>CAPI</th></tr></thead>
          <tbody>
            {(!sales || !sales.length) && <tr><td colSpan={11} className="mut">Nenhuma venda no período.</td></tr>}
            {(sales || []).map((s: any) => (
              <tr key={s.id}>
                <td>{new Date(s.sale_date || s.created_at).toLocaleString("pt-BR", { timeZone: ws.timezone, dateStyle: "short", timeStyle: "short" })}</td>
                <td><span className={"badge b-" + s.status}>{ST[s.status]}</span></td>
                <td>{tipoDe(s)}</td>
                <td className="n" title={(s.currency || moedaPainel).toUpperCase() !== moedaPainel ? `Pago em ${money(Number(s.amount), s.currency)}` : undefined}>{money(emMoedaDoPainel(s), moedaPainel)}</td>
                <td className="name">{s.product_name || "—"}</td>
                <td>{maskEmail(s.customer_email)}</td>
                <td>{s.utm_source || <span className="warn">sem rastreio</span>}</td>
                <td className="name">{s.campaign_name || s.campaign_id || "—"}</td>
                <td className="name">{s.ad_name || s.ad_id || "—"}</td>
                <td className="mut">{s.provider}</td>
                <td>{s.capi_sent_at ? <span className="ok">✓</span> : s.capi_error ? <span className="err" title={s.capi_error}>erro</span> : <span className="mut">—</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
