import { getContext } from "@/lib/session";
import { saveProfile, changePassword } from "./actions";
import SaveButton from "@/components/SaveButton";

export default async function MinhaConta({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const ctx = await getContext();
  const msg = sp.m ? decodeURIComponent(sp.m) : null;
  return (
    <>
      {msg && <div className={"flash" + (msg.startsWith("e:") ? " e" : "")}>{msg.slice(msg.indexOf(":") + 1)}</div>}
      <div className="grid g-adv">
        <form action={saveProfile} className="card form">
          <h2>Detalhes da conta</h2>
          <div className="row2">
            <label>Nome<input className="input" name="full_name" defaultValue={ctx.fullName || ""} placeholder="O seu nome" /></label>
            <label>E-mail<input className="input" value={ctx.user.email || ""} readOnly /></label>
          </div>
          <label>Tipo de acesso<input className="input" value={ctx.isAdmin ? "Administrador" : "Utilizador"} readOnly /></label>
          <div><SaveButton>Guardar</SaveButton></div>
        </form>
        <form action={changePassword} className="card form">
          <h2>Trocar senha</h2>
          <label>Senha atual<input className="input" name="current" type="password" autoComplete="current-password" required /></label>
          <label>Nova senha<input className="input" name="new" type="password" autoComplete="new-password" required /></label>
          <label>Confirmar nova senha<input className="input" name="confirm" type="password" autoComplete="new-password" required /></label>
          <div className="note">Requisitos: 8 a 50 caracteres, pelo menos uma letra maiúscula e um número.</div>
          <div><SaveButton aguarde="A trocar…">Trocar senha</SaveButton></div>
        </form>
      </div>
    </>
  );
}
