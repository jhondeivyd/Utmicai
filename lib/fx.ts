import { admin } from "./supabase/admin";

// Cotações do dia. Guardamos na base para não pedir à API a toda a hora.
// Tudo fica com base no euro: taxa["USD"] = quantos dólares vale 1 euro.

const BASE = "EUR";
const memoria = new Map<string, { dia: string; taxas: Record<string, number> }>();

function hojeUtc() {
  return new Date().toISOString().slice(0, 10);
}

async function daApi(dia: string): Promise<Record<string, number> | null> {
  const tentativas = [
    `https://api.frankfurter.app/${dia}?from=${BASE}`,
    `https://open.er-api.com/v6/latest/${BASE}`,
  ];
  for (const url of tentativas) {
    try {
      const r = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(6000) });
      if (!r.ok) continue;
      const j: any = await r.json();
      const t = j?.rates;
      if (t && typeof t === "object" && Object.keys(t).length > 3) return t;
    } catch { /* tenta a próxima */ }
  }
  return null;
}

/** Cotações de hoje (ou as últimas que temos guardadas). */
export async function cotacoesDeHoje(): Promise<{ dia: string; taxas: Record<string, number> }> {
  const dia = hojeUtc();
  const guardado = memoria.get(dia);
  if (guardado) return guardado;

  const db = admin();

  // já está na base?
  const { data: linhas } = await db.from("fx_rates").select("moeda,taxa").eq("dia", dia).eq("base", BASE);
  if (linhas && linhas.length > 3) {
    const taxas: Record<string, number> = { [BASE]: 1 };
    for (const l of linhas) taxas[l.moeda] = Number(l.taxa);
    const r = { dia, taxas };
    memoria.set(dia, r);
    return r;
  }

  // pede à API e guarda
  const novas = await daApi(dia);
  if (novas) {
    const taxas: Record<string, number> = { [BASE]: 1, ...novas };
    const linhasNovas = Object.entries(novas)
      .filter(([, v]) => Number(v) > 0)
      .map(([moeda, taxa]) => ({ dia, base: BASE, moeda, taxa: Number(taxa) }));
    await db.from("fx_rates").upsert(linhasNovas, { onConflict: "dia,base,moeda" });
    const r = { dia, taxas };
    memoria.set(dia, r);
    return r;
  }

  // a API não respondeu: usa a cotação mais recente que tivermos
  const { data: ultimas } = await db.from("fx_rates").select("dia,moeda,taxa").eq("base", BASE)
    .order("dia", { ascending: false }).limit(200);
  const taxas: Record<string, number> = { [BASE]: 1 };
  let diaUsado = dia;
  if (ultimas && ultimas.length) {
    diaUsado = ultimas[0].dia;
    for (const l of ultimas) if (l.dia === diaUsado) taxas[l.moeda] = Number(l.taxa);
  }
  const r = { dia: diaUsado, taxas };
  memoria.set(dia, r);
  return r;
}

/** Vai buscar a cotação de agora, mesmo que já tenhamos a de hoje guardada. */
export async function atualizarCotacoes() {
  const dia = hojeUtc();
  const novas = await daApi(dia);
  if (!novas) return null;
  const taxas: Record<string, number> = { [BASE]: 1, ...novas };
  const linhas = Object.entries(novas)
    .filter(([, v]) => Number(v) > 0)
    .map(([moeda, taxa]) => ({ dia, base: BASE, moeda, taxa: Number(taxa) }));
  await admin().from("fx_rates").upsert(linhas, { onConflict: "dia,base,moeda" });
  const r = { dia, taxas };
  memoria.set(dia, r);
  return r;
}

/** Converte um valor de uma moeda para outra com as taxas dadas. */
export function converter(valor: number, de: string, para: string, taxas: Record<string, number>) {
  const v = Number(valor) || 0;
  const a = (de || "").toUpperCase(), b = (para || "").toUpperCase();
  if (!v || !a || !b || a === b) return v;
  const ta = taxas[a], tb = taxas[b];
  if (!(ta > 0) || !(tb > 0)) return v; // moeda que não conhecemos: deixa como está
  return (v / ta) * tb;
}
