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
    const g = tam && tam[b.key];
    tamInicial[b.key] = Array.isArray(g) && g.length === 2
      ? [Number(g[0]) || 1, Number(g[1]) || 1]
      : [b.span ? 2 : 1, b.alto ? 2 : 1];
  }

  const [editando, setEditando] = useState(false);
  const [lista, setLista] = useState<string[]>(inicial);
  const [tamanhos, setTamanhos] = useState<Tamanhos>(tamInicial);
  const [guardado, setGuardado] = useState({ lista: inicial, tamanhos: tamInicial });
  const [arrastando, setArrastando] = useState<string | null>(null);
  const [esticando, setEsticando] = useState<string | null>(null);
  const [aSalvar, setASalvar] = useState(false);
  const [fantasma, setFantasma] = useState<{ k: string; w: number; h: number } | null>(null);
  const grade = useRef<HTMLDivElement>(null);
  const copia = useRef<HTMLDivElement>(null);
  const inicio = useRef({ x: 0, y: 0, dx: 0, dy: 0 });

  const fora = todas.filter((k) => !lista.includes(k));

  // sem closure velha: a ordem nova sai sempre da ordem atual
  const reordenar = (origem: string, alvo: string) => {
    setLista((l) => {
      if (origem === alvo || !l.includes(origem) || !l.includes(alvo)) return l;
      const nova = l.filter((k) => k !== origem);
      nova.splice(l.indexOf(alvo), 0, origem);
      return nova;
    });
  };

  const rolador = () => document.querySelector(".main") as HTMLElement | null;

  // arrastar pelo cabeçalho — funciona no dedo e no mouse
  const pegar = (e: PE<HTMLElement>, k: string) => {
    if (e.button !== undefined && e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const pega = e.currentTarget;
    const quadro = pega.closest(".bloco") as HTMLElement | null;
    if (!quadro) return;
    try { pega.setPointerCapture(e.pointerId); } catch {}

    const r = quadro.getBoundingClientRect();
    inicio.current = { x: r.left, y: r.top, dx: e.clientX - r.left, dy: e.clientY - r.top };
    setArrastando(k);
    setFantasma({ k, w: r.width, h: r.height });

    const mover = (ev: PointerEvent) => {
      // a cópia anda colada no dedo
      const c = copia.current;
      if (c) c.style.transform = `translate3d(${ev.clientX - inicio.current.dx}px, ${ev.clientY - inicio.current.dy}px, 0)`;
      // rola sozinho quando chega perto das bordas
      const rola = rolador();
      if (rola) {
        const caixa = rola.getBoundingClientRect();
        if (ev.clientY < caixa.top + 90) rola.scrollTop -= 14;
        else if (ev.clientY > caixa.bottom - 90) rola.scrollTop += 14;
      }
      const sob = document.elementFromPoint(ev.clientX, ev.clientY);
      const alvo = sob && (sob as HTMLElement).closest(".bloco");
      const chave = alvo && (alvo as HTMLElement).dataset.bloco;
      if (chave) reordenar(k, chave);
    };
    const soltar = () => {
      setArrastando(null);
      setFantasma(null);
      try { pega.releasePointerCapture(e.pointerId); } catch {}
      window.removeEventListener("pointermove", mover);
      window.removeEventListener("pointerup", soltar);
      window.removeEventListener("pointercancel", soltar);
    };
    window.addEventListener("pointermove", mover);
    window.addEventListener("pointerup", soltar);
    window.addEventListener("pointercancel", soltar);
  };

  // alça do canto: para o lado muda as colunas, para baixo muda as linhas
  const esticar = (e: PE<HTMLSpanElement>, k: string) => {
    e.preventDefault();
    e.stopPropagation();
    const g = grade.current;
    const caixa = (e.currentTarget.closest(".bloco") as HTMLElement | null)?.getBoundingClientRect();
    if (!g || !caixa) return;
    const alca = e.currentTarget;
    try { alca.setPointerCapture(e.pointerId); } catch {}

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
      try { alca.releasePointerCapture(e.pointerId); } catch {}
      window.removeEventListener("pointermove", mover);
      window.removeEventListener("pointerup", soltar);
      window.removeEventListener("pointercancel", soltar);
    };
    window.addEventListener("pointermove", mover);
    window.addEventListener("pointerup", soltar);
    window.addEventListener("pointercancel", soltar);
  };

  // toque no "2x1" muda a largura: 1 -> 2 -> 3 -> 4 -> 1
  const proximaLargura = (k: string) => {
    const g = grade.current;
    const colunas = g ? (getComputedStyle(g).gridTemplateColumns.split(" ").filter(Boolean).length || 1) : 4;
    setTamanhos((t) => {
      const [c, r] = t[k] || [1, 1];
      return { ...t, [k]: [c >= colunas ? 1 : c + 1, r] };
    });
  };

  // toque no "x1" muda a altura: 1 -> 2 -> 3 -> 1
  const proximaAltura = (k: string) => {
    setTamanhos((t) => {
      const [c, r] = t[k] || [1, 1];
      return { ...t, [k]: [c, r >= 3 ? 1 : r + 1] };
    });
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
            <div className="note">Segure a barrinha ⠿ e arraste. Toque nos números para mudar largura e altura, ou puxe o canto de baixo. O ✕ tira do painel.</div>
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
              data-bloco={k}
              className={"bloco em-edicao" + (arrastando === k ? " a-arrastar" : "") + (esticando === k ? " a-esticar" : "")}
              style={estilo}
            >
              <div className="bloco-barra">
                <span className="bloco-pegar" onPointerDown={(e) => pegar(e, k)} title="Segure e arraste">
                  <span className="bloco-grip">⠿</span>
                  <span className="bloco-nome">{b.label}</span>
                </span>
                <span className="inline">
                  <button className="bloco-medida" onClick={() => proximaLargura(k)} title="Toque para mudar a largura">{c}</button>
                  <button className="bloco-medida" onClick={() => proximaAltura(k)} title="Toque para mudar a altura">×{r}</button>
                  <button className="bloco-bt bloco-x" onClick={() => setLista(lista.filter((x) => x !== k))} title="Tirar do painel">✕</button>
                </span>
              </div>
              <div className="bloco-corpo">{b.node}</div>
              <span className="bloco-alca" onPointerDown={(e) => esticar(e, k)} title="Puxar para mudar o tamanho" />
            </div>
          );
        })}
      </div>

      {fantasma && (
        <div
          ref={copia}
          className="bloco-copia"
          style={{
            width: fantasma.w,
            height: fantasma.h,
            transform: `translate3d(${inicio.current.x}px, ${inicio.current.y}px, 0)`,
          }}
        >
          <div className="bloco-barra">
            <span className="bloco-nome">⠿ {mapa.get(fantasma.k)?.label}</span>
          </div>
          <div className="bloco-corpo">{mapa.get(fantasma.k)?.node}</div>
        </div>
      )}
    </>
  );
}
