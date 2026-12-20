import Link from "next/link";
import { Logo } from "@/components/Icon";

export const metadata = { title: "Política de Privacidade · UtmCai" };

export default function Privacidade() {
  return (
    <div className="legal">
      <Link href="/" className="brand"><Logo /><b>Utm<span>Cai</span></b></Link>
      <h1>Política de Privacidade</h1>
      <p className="note">Última atualização: 20 de dezembro de 2026</p>

      <h2>Quem somos</h2>
      <p>
        O UtmCai (<a href="https://www.utmcai.com">www.utmcai.com</a>) é uma ferramenta de rastreamento de
        vendas para anunciantes. Ele junta o gasto das campanhas de anúncios com as vendas recebidas do
        checkout, para mostrar ao anunciante quanto cada campanha realmente deu de retorno.
      </p>

      <h2>Que dados recolhemos</h2>
      <h3>Da sua conta</h3>
      <ul>
        <li>Nome e e-mail, que você escreve ao criar a conta.</li>
        <li>Senha, guardada apenas em forma cifrada — nunca vemos a senha original.</li>
      </ul>

      <h3>Da sua conta de anúncios da Meta, se você a ligar</h3>
      <ul>
        <li>Identificador, nome, moeda e empresa das contas de anúncio que você escolher ligar.</li>
        <li>Nome, estado e orçamento das campanhas, conjuntos e anúncios.</li>
        <li>Gasto, impressões, cliques e ações por dia.</li>
        <li>Um token de acesso, guardado cifrado, usado só para ler esses dados e para executar as
          regras automáticas que você mesmo criar.</li>
      </ul>
      <p>
        <b>Não recolhemos da Meta</b> qualquer dado pessoal dos seus clientes, nem o seu perfil do
        Facebook além do nome e do identificador necessários para o login.
      </p>

      <h3>Do seu checkout, pelos webhooks que você configurar</h3>
      <ul>
        <li>Valor, moeda, estado e data de cada venda.</li>
        <li>Nome do produto e método de pagamento.</li>
        <li>Nome, e-mail, telefone e endereço IP do comprador, quando o seu checkout os envia.</li>
        <li>Os parâmetros UTM e identificadores de clique do anúncio que originou a venda.</li>
      </ul>
      <p>
        Esses dados são dos seus compradores e são tratados por nós em seu nome. Nas telas do UtmCai
        o e-mail do comprador aparece sempre parcialmente oculto.
      </p>

      <h2>Para que usamos</h2>
      <ul>
        <li>Mostrar a você os números do seu próprio painel.</li>
        <li>Enviar os avisos de venda e os resumos que você ligar.</li>
        <li>Executar as regras automáticas de orçamento e pausa que você criar.</li>
        <li>Enviar o evento de compra ao Pixel da Meta, quando você configurar essa integração.</li>
      </ul>
      <p>
        <b>Não vendemos dados.</b> Não usamos os seus dados nem os dos seus compradores para publicidade
        nossa, nem os partilhamos com terceiros para fins de marketing.
      </p>

      <h2>Com quem partilhamos</h2>
      <p>Apenas com os serviços necessários para o produto funcionar:</p>
      <ul>
        <li><b>Supabase</b> — base de dados e autenticação (Frankfurt, União Europeia).</li>
        <li><b>Vercel</b> — alojamento da aplicação.</li>
        <li><b>Meta</b> — somente quando você liga a sua conta de anúncios ou configura o Pixel.</li>
      </ul>

      <h2>Quanto tempo guardamos</h2>
      <p>
        Guardamos enquanto a sua conta existir. Os registos técnicos de webhook são apagados após 90 dias.
        Se você apagar a conta, apagamos tudo em até 30 dias, como explicado em{" "}
        <Link href="/excluir-dados">exclusão de dados</Link>.
      </p>

      <h2>Os seus direitos</h2>
      <p>
        Você pode pedir a qualquer momento acesso, correção, exportação ou eliminação dos seus dados, e
        pode desligar a conta da Meta quando quiser, em Integrações. Para exercer qualquer um desses
        direitos, escreva para <b>jdtrafego@gmail.com</b>. Respondemos em até 30 dias.
      </p>

      <h2>Segurança</h2>
      <p>
        Todo o tráfego é cifrado por HTTPS. Os tokens de acesso são guardados cifrados. Cada conta só
        enxerga os seus próprios dados, isolados ao nível da base de dados.
      </p>

      <h2>Crianças</h2>
      <p>O UtmCai é uma ferramenta de trabalho e não se destina a menores de 18 anos.</p>

      <h2>Alterações</h2>
      <p>
        Se mudarmos esta política de forma relevante, avisamos dentro da aplicação antes de a mudança
        entrar em vigor.
      </p>

      <h2>Contato</h2>
      <p>jdtrafego@gmail.com</p>
    </div>
  );
}
