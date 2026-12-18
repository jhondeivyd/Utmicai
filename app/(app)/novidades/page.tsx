import { NOVIDADES } from "@/lib/novidades";
import VistoNovidades from "@/components/VistoNovidades";

const dia = (d: string) => new Date(d + "T12:00:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" });

export default function Novidades() {
  return (
    <>
      <VistoNovidades />
      <div className="top"><h1>Novidades</h1></div>
      <p className="note" style={{ marginTop: -8, marginBottom: 16 }}>O que mudou no UtmCai, do mais novo para o mais antigo.</p>

      <div className="linha-tempo">
        {NOVIDADES.map((n, i) => (
          <div className="card novidade" key={n.data + i}>
            <div className="novidade-dia">{dia(n.data)}</div>
            <h2>{n.titulo}</h2>
            <ul>{n.itens.map((x, j) => <li key={j}>{x}</li>)}</ul>
          </div>
        ))}
      </div>
    </>
  );
}
