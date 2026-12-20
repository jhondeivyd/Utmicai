import Link from "next/link";
import { Logo } from "@/components/Icon";

export const metadata = { title: "Termos de Serviço · UtmCai" };

export default function Termos() {
  return (
    <div className="legal">
      <Link href="/" className="brand"><Logo /><b>Utm<span>Cai</span></b></Link>
      <h1>Termos de Serviço</h1>
      <p className="note">Última atualização: 20 de dezembro de 2026</p>

      <h2>O que é o UtmCai</h2>
      <p>
        O UtmCai junta o gasto das suas campanhas de anúncios com as vendas que o seu checkout nos
        envia, e mostra o retorno de cada campanha. Ao criar uma conta, você aceita estes termos.
      </p>

      <h2>A sua conta</h2>
      <ul>
        <li>Você é responsável por manter a sua senha em segurança e por tudo que for feito na conta.</li>
        <li>Você precisa ter 18 anos ou mais.</li>
        <li>Você só pode ligar contas de anúncio e checkouts que são seus ou que você tem autorização para gerir.</li>
      </ul>

      <h2>Os seus dados são seus</h2>
      <p>
        As vendas, campanhas e números que entram na sua conta continuam seus. Nós só os tratamos para
        lhe prestar o serviço, como explicado na <Link href="/privacidade">Política de Privacidade</Link>.
        Você pode exportá-los ou apagá-los quando quiser.
      </p>

      <h2>Regras automáticas</h2>
      <p>
        Se você criar regras que pausam campanhas ou alteram orçamentos, elas são executadas conforme
        você as escreveu. A decisão é sua: confira as regras antes de as ligar. Não nos
        responsabilizamos por resultados de campanha decorrentes de regras que você definiu.
      </p>

      <h2>Uso aceitável</h2>
      <p>Não é permitido usar o UtmCai para:</p>
      <ul>
        <li>Rastrear pessoas sem base legal para isso.</li>
        <li>Violar as regras da Meta, do seu checkout ou a lei do seu país.</li>
        <li>Tentar aceder a dados de outras contas, sobrecarregar o serviço ou contornar limites.</li>
      </ul>

      <h2>Disponibilidade</h2>
      <p>
        Fazemos o possível para manter o serviço no ar, mas ele é fornecido no estado em que se
        encontra, sem garantia de funcionamento ininterrupto ou livre de erros. Dependemos de serviços
        de terceiros, como a Meta e o seu checkout, e uma falha deles pode afetar os seus números.
      </p>

      <h2>Limite de responsabilidade</h2>
      <p>
        Não respondemos por lucros cessantes, perda de vendas ou decisões de investimento em anúncios
        tomadas com base nos números apresentados. Confira sempre os valores no seu checkout e no
        Gerenciador de Anúncios antes de decisões relevantes.
      </p>

      <h2>Encerramento</h2>
      <p>
        Você pode apagar a sua conta quando quiser, como descrito em{" "}
        <Link href="/excluir-dados">exclusão de dados</Link>. Podemos encerrar contas que violem estes
        termos, avisando por e-mail sempre que possível.
      </p>

      <h2>Alterações</h2>
      <p>Se mudarmos estes termos, avisamos dentro da aplicação antes da mudança entrar em vigor.</p>

      <h2>Contato</h2>
      <p>jdtrafego@gmail.com</p>
    </div>
  );
}
