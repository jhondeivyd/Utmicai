import Link from "next/link";
import { Logo } from "@/components/Icon";

export const metadata = { title: "Exclusão de dados · UtmCai" };

export default function ExcluirDados() {
  return (
    <div className="legal">
      <Link href="/" className="brand"><Logo /><b>Utm<span>Cai</span></b></Link>
      <h1>Como excluir os seus dados</h1>
      <p className="note">Última atualização: 20 de dezembro de 2026</p>

      <h2>Desligar só o Facebook</h2>
      <p>
        Se você quer apenas cortar a ligação com a Meta e manter a sua conta do UtmCai:
      </p>
      <ol>
        <li>Entre em <a href="https://www.utmcai.com/login">www.utmcai.com/login</a>.</li>
        <li>Abra <b>Integrações</b> no menu.</li>
        <li>Clique em <b>Desligar</b> na secção do Facebook.</li>
      </ol>
      <p>
        O token de acesso é apagado na hora, e com ele todas as campanhas e os dados de gasto que
        tínhamos lido da sua conta de anúncios. Você também pode remover o UtmCai pelo próprio Facebook,
        em Configurações → Aplicações e sites.
      </p>

      <h2>Apagar a conta inteira</h2>
      <p>
        Escreva para <b>jdtrafego@gmail.com</b> a partir do e-mail da sua conta, com o assunto
        <b> Apagar a minha conta</b>. Não precisamos de mais nada para confirmar quem você é.
      </p>
      <p>Apagamos em até 30 dias, e você recebe a confirmação por e-mail. É apagado:</p>
      <ul>
        <li>O seu perfil, nome, e-mail e senha.</li>
        <li>Os seus dashboards e as suas configurações.</li>
        <li>Todas as vendas recebidas, incluindo os dados dos compradores.</li>
        <li>Todas as campanhas e dados de gasto lidos da Meta.</li>
        <li>O token de acesso da Meta.</li>
        <li>Os registos técnicos de webhook.</li>
      </ul>
      <p>
        Depois disso não fica nada: não guardamos cópia nem versão anónima dos seus dados. O que pode
        permanecer por algum tempo são as cópias de segurança automáticas da base de dados, que se
        apagam sozinhas no prazo normal de retenção e não são usadas para nada.
      </p>

      <h2>Apagar só os dados dos seus compradores</h2>
      <p>
        Se você precisa atender a um pedido de um comprador seu, escreva para
        <b> jdtrafego@gmail.com</b> com o e-mail dele. Apagamos os registos daquela pessoa e mantemos a
        sua conta intacta.
      </p>

      <p className="note" style={{ marginTop: 28 }}>
        Veja também a <Link href="/privacidade">Política de Privacidade</Link>.
      </p>
    </div>
  );
}
