"use client";
import { useRef, useState, type ReactNode, type CSSProperties, type PointerEvent as PE } from "react";

export type Bloco = { key: string; label: string; span?: boolean; alto?: boolean; node: ReactNode };
export type Tamanhos = Record<string, [number, number]>;

export default function PainelEditavel(
  { blocos, ordem, tam, podeEditar, salvar }:
  {
    blocos: Bloco[];
    ordem: string[] | null;
    tam: Tamanhos | null;
    podeEditar: boolean;
    salvar: (ordem: string[], tam: Tamanhos) => Promise<void>;
  }
) {
  const todas = blocos.map((b) => b.key);
  const mapa = new Map(blocos.map((b) => [b.key, b]));

  // o que está salvo, mais qualquer quadro novo que eu tenha criado depois
  const inicial = ordem && ordem.length
    ? [...ordem.filter((k) => todas.includes(k)), ...todas.filter((k) => !ordem.includes(k))]
    : todas;

  const tamInicial: Tamanhos = {};
  for (const b of blocos) {
    const guardado = tam && tam[b.key];
    tamInicial[b.key] = Array.isArray(guardado) && guardado.length === 2
      ? [Number(guardado[0]) || 1, Number(guardado[1]) || 1]
      : [b.span ? 2 : 1, b.alto ? 2 : 1];
  }

  const [editando, setEditando] = useState(false);
  const [lista, setLista] = useState<string[]>(inicial);
  const [tamanhos, setTamanhos] = useState<Tamanhos>(tamInicial);
  const [guardado, setGuardado] = useState({ lista: inicial, tamanhos: tamInicial });
  const [arrastando, setArrastando] = useState<string | null>(null);
  const [esticando, setEsticando] = useState<string | null>(null);
  const [aSalvar, setASalvar] = useState(false);
  const grade = useRef<HTMLDivElement>(null);

  const fora = todas.filter((k) => !lista.includes(k));

  const soltarSobre = (alvo: string) => {
    if (!arrastando || arrastando === alvo) return;
    const nova = lista.filter((k) => k !== arrastando);
    nova.splice(lista.indexOf(alvo), 0, arrastando);
    setLista(nova);
  };

  // alça do canto: arrastar para o lado muda as colunas, para baixo muda as linhas
  const esticar = (e: PE<HTMLSpanElement>, k: string) => {
    e.preventDefault();
    e.stopPropagation();
    const g = grade.current;
    const caixa = (e.currentTarget.closest(".bloco") as HTMLElement | null)?.getBoundingClientRect();
    if (!g || !caixa) return;

    const estilo = getComputedStyle(g);
    const colunas = estilo.gridTemplateColumns.split(" ").filter(Boolean).length || 1;
    const vaoX = parseFloat(estilo.columnGap) || 12;
    const vaoY = parseFloat(estilo.rowGap) || 12;
    const larguraCol = (g.clientWidth - vaoX * (colunas - 1)) / colunas;
    const linhas0 = tamanhos[k]?.[1] || 1;
    const alturaLinha = (caixa.height - vaoY * (linhas0 - 1)) / linhas0;

    const x0 = e.clientX, y0 = e.clientY;
    setEsticando(k);

    const mover = (ev: PointerEvent) => {
      const larg = caixa.width + (ev.clientX - x0);
      const alt = caixa.height + (ev.clientY - y0);
      const c = Math.min(colunas, Math.max(1, Math.round((larg + vaoX) / (larguraCol + vaoX))));
      const r = Math.min(4, Math.max(1, Math.round((alt + vaoY) / (alturaLinha + vaoY))));
      setTamanhos((t) => (t[k]?.[0] === c && t[k]?.[1] === r ? t : { ...t, [k]: [c, r] }));
    };
    const soltar = () => {
      setEsticando(null);
      window.removeEventListener("pointermove", mover);
      window.removeEventListener("pointerup", soltar);
    };
    window.addEventListener("pointermove", mover);
    window.addEventListener("pointerup", soltar);
  };

  const reporTudo = () => {
    const t: Tamanhos = {};
    for (const b of blocos) t[b.key] = [b.span ? 2 : 1, b.alto ? 2 : 1];
    setLista(todas);
    setTamanhos(t);
  };

  const gravar = async () => {
    setASalvar(true);
    try {
      await salvar(lista, tamanhos);
      setGuardado({ lista, tamanhos });
      setEditando(false);
    } finally { setASalvar(false); }
  };

  return (
    <>
      {podeEditar && !editando && (
        <div className="editar-topo">
          <button className="btn btn-ghost btn-sm" onClick={() => setEditando(true)}>✎ Editar painel</button>
        </div>
      )}

      {editando && (
        <div className="editar-barra">
          <div>
            <b>Editando o painel</b>
            <div className="note">Arraste o quadro para onde quiser. Puxe o canto de baixo para mudar o tamanho. O ✕ tira do painel.</div>
          </div>
          <div className="inline">
            <button className="btn btn-ghost btn-sm" onClick={reporTudo}>Repor tudo</button>
            <button className="btn btn-ghost btn-sm" onClick={() => { setLista(guardado.lista); setTamanhos(guardado.tamanhos); setEditando(false); }}>Cancelar</button>
            <button className="btn btn-sm" onClick={gravar} disabled={aSalvar}>
              {aSalvar ? <><span className="spin" />Salvando…</> : "Salvar painel"}
            </button>
          </div>
        </div>
      )}

      {editando && fora.length > 0 && (
        <div className="card fora-do-painel">
          <h2 style={{ fontSize: 13, margin: "0 0 8px" }}>Fora do painel · toque para voltar</h2>
          <div className="chips">
            {fora.map((k) => (
              <button key={k} className="chip" onClick={() => setLista([...lista, k])}>+ {mapa.get(k)!.label}</button>
            ))}
          </div>
        </div>
      )}

      <div ref={grade} className={"tile-grid" + (editando ? " editando" : "")}>
        {lista.map((k) => {
          const b = mapa.get(k);
          if (!b) return null;
          const [c, r] = tamanhos[k] || [1, 1];
          const estilo: CSSProperties = { gridColumn: `span ${c}`, gridRow: `span ${r}` };

          if (!editando) return <div key={k} className="bloco" style={estilo}>{b.node}</div>;

          return (
            <div
              key={k}
              className={"bloco em-edicao" + (arrastando === k ? " a-arrastar" : "") + (esticando === k ? " a-esticar" : "")}
              style={estilo}
              draggable={esticando !== k}
              onDragStart={() => setArrastando(k)}
              onDragEnd={() => setArrastando(null)}
              onDragOver={(e) => { e.preventDefault(); soltarSobre(k); }}
            >
              <div className="bloco-barra">
                <span className="bloco-nome">⠿ {b.label}</span>
                <span className="inline">
                  <span className="bloco-medida">{c}×{r}</span>
                  <button className="bloco-bt bloco-x" onClick={() => setLista(lista.filter((x) => x !== k))} title="Tirar do painel">✕</button>
                </span>
              </div>
              <div className="bloco-corpo">{b.node}</div>
              <span className="bloco-alca" onPointerDown={(e) => esticar(e, k)} title="Puxar para mudar o tamanho" />
            </div>
          );
        })}
      </div>
    </>
  );
}
