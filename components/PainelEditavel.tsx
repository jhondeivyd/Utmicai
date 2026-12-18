"use client";
import { useState, type ReactNode } from "react";

export type Bloco = { key: string; label: string; span?: boolean; alto?: boolean; node: ReactNode };

export default function PainelEditavel(
  { blocos, ordem, podeEditar, salvar }:
  { blocos: Bloco[]; ordem: string[] | null; podeEditar: boolean; salvar: (ordem: string[]) => Promise<void> }
) {
  const todas = blocos.map((b) => b.key);
  // o que está salvo, mais qualquer quadro novo que eu tenha criado depois
  const inicial = ordem && ordem.length
    ? [...ordem.filter((k) => todas.includes(k)), ...todas.filter((k) => !ordem.includes(k))]
    : todas;

  const [editando, setEditando] = useState(false);
  const [lista, setLista] = useState<string[]>(inicial);
  const [guardado, setGuardado] = useState<string[]>(inicial);
  const [arrastando, setArrastando] = useState<string | null>(null);
  const [aSalvar, setASalvar] = useState(false);

  const mapa = new Map(blocos.map((b) => [b.key, b]));
  const fora = todas.filter((k) => !lista.includes(k));

  const mover = (k: string, passo: number) => {
    const i = lista.indexOf(k), j = i + passo;
    if (i < 0 || j < 0 || j >= lista.length) return;
    const nova = [...lista];
    nova.splice(j, 0, nova.splice(i, 1)[0]);
    setLista(nova);
  };

  const soltarSobre = (alvo: string) => {
    if (!arrastando || arrastando === alvo) return;
    const nova = lista.filter((k) => k !== arrastando);
    nova.splice(lista.indexOf(alvo), 0, arrastando);
    setLista(nova);
  };

  const gravar = async () => {
    setASalvar(true);
    try { await salvar(lista); setGuardado(lista); setEditando(false); }
    finally { setASalvar(false); }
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
            <div className="note">Arraste os quadros ou use ← →. O ✕ tira do painel.</div>
          </div>
          <div className="inline">
            <button className="btn btn-ghost btn-sm" onClick={() => { setLista(todas); }}>Repor tudo</button>
            <button className="btn btn-ghost btn-sm" onClick={() => { setLista(guardado); setEditando(false); }}>Cancelar</button>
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

      <div className={"tile-grid" + (editando ? " editando" : "")}>
        {lista.map((k) => {
          const b = mapa.get(k);
          if (!b) return null;
          const classe = [b.span ? "span2" : "", b.alto ? "row2" : ""].filter(Boolean).join(" ");
          if (!editando) return <div key={k} className={"bloco " + classe}>{b.node}</div>;
          return (
            <div
              key={k}
              className={"bloco em-edicao " + classe}
              draggable
              onDragStart={() => setArrastando(k)}
              onDragEnd={() => setArrastando(null)}
              onDragOver={(e) => { e.preventDefault(); soltarSobre(k); }}
            >
              <div className="bloco-barra">
                <span className="bloco-nome">{b.label}</span>
                <span className="inline">
                  <button className="bloco-bt" onClick={() => mover(k, -1)} title="Mover para trás">←</button>
                  <button className="bloco-bt" onClick={() => mover(k, 1)} title="Mover para a frente">→</button>
                  <button className="bloco-bt bloco-x" onClick={() => setLista(lista.filter((x) => x !== k))} title="Tirar do painel">✕</button>
                </span>
              </div>
              <div className="bloco-corpo">{b.node}</div>
            </div>
          );
        })}
      </div>
    </>
  );
}
