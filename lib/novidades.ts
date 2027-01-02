// Lista de novidades do UtmCai. A mais recente fica em cima.
export type Novidade = { data: string; titulo: string; itens: string[] };

export const NOVIDADES: Novidade[] = [
  {
    data: "2027-01-02",
    titulo: "Correção: checkouts, visualizações e compras triplicados",
    itens: [
      "O Meta devolve o mesmo evento repetido em três nomes diferentes, e o UtmCai estava somando os três.",
      "Os checkouts iniciados (IC), as visualizações de página (LPV) e as compras do pixel apareciam até 3x maiores que no Gerenciador de Anúncios.",
      "Agora conta uma vez só. Use Sincronizar agora, em Integrações, para corrigir os últimos 30 dias.",
    ],
  },
  {
    data: "2026-12-27",
    titulo: "Som de caixa quando cai venda",
    itens: [
      "Com o Resumo aberto, toca um som de caixa registradora a cada venda nova aprovada.",
      "O sino ao lado do botão Atualizar liga e desliga o som, e fica guardado nesse aparelho.",
      "Clicar no sino também toca o som, para testar.",
    ],
  },
  {
    data: "2026-12-20",
    titulo: "Botão de salvar não flutua mais",
    itens: [
      "Em Notificações, o botão ficava colado no fim da tela e tapava o texto por baixo.",
      "Agora ele anda junto com a página, no fim das opções.",
    ],
  },
  {
    data: "2026-12-20",
    titulo: "Renovação com nome próprio no aviso",
    itens: [
      "Venda nova continua chegando como \"Venda aprovada!\".",
      "Quem só pagou mais um mês chega como \"🔂 Renovação aprovada!\".",
    ],
  },
  {
    data: "2026-12-20",
    titulo: "Converse com o Claude sobre as suas vendas",
    itens: [
      "Em Integrações, gere o token e ligue o UtmCai ao Claude.",
      "Pergunte como foi o dia, peça as campanhas por lucro ou as últimas vendas.",
      "Pode também pausar campanha e mudar orçamento por conversa.",
    ],
  },
  {
    data: "2026-12-19",
    titulo: "Vendas novas separadas das assinaturas",
    itens: [
      "Quadro \"Vendas aprovadas\": só quem comprou agora, vindo das campanhas.",
      "Quadro \"Assinaturas\": só as cobranças de quem já era cliente.",
      "Assim dá para ver a venda real do dia antes de subir orçamento.",
      "O faturamento agora mostra o bruto em cima e o líquido embaixo.",
    ],
  },
  {
    data: "2026-12-19",
    titulo: "Aviso de venda mais curto",
    itens: [
      "Agora chega só \"Venda aprovada!\" com a bandeira do dashboard, numa linha só.",
      "Venda nova, mesmo sendo a 1ª cobrança de uma assinatura, é Venda aprovada.",
      "Só a renovação de uma assinatura antiga leva o 🔂 na frente.",
    ],
  },
  {
    data: "2026-12-19",
    titulo: "Moeda convertida pela cotação do dia",
    itens: [
      "Tudo aparece na moeda do dashboard: vendas, gastos, lucro e a tela de Pedidos.",
      "A cotação é buscada do dia e atualizada na hora quando você toca em Atualizar.",
      "O gasto do Meta converte pela moeda da conta de anúncio.",
      "O botão Atualizar ficou bem mais rápido: as contas sincronizam juntas e a estrutura das campanhas só é puxada de meia em meia hora.",
    ],
  },
  {
    data: "2026-12-19",
    titulo: "Tela travada no celular",
    itens: [
      "Acabou o zoom sem querer com dois dedos ou toque duplo.",
      "A barra de baixo ficou parada: agora só o meio da tela rola.",
    ],
  },
  {
    data: "2026-12-18",
    titulo: "Arrastar e esticar os quadros",
    itens: [
      "Agora o quadro vai para onde você arrastar, pelo dedo ou pelo mouse, sem setas.",
      "Puxe o canto de baixo para deixar o quadro maior ou menor.",
      "O tamanho fica salvo junto com a ordem do painel.",
    ],
  },
  {
    data: "2026-12-18",
    titulo: "Painel que você monta do seu jeito",
    itens: [
      "Botão “Editar painel” no Resumo: arraste os quadros, tire os que não usa e ponha de volta quando quiser.",
      "A ordem fica salva por dashboard."
    ]
  },
  {
    data: "2026-12-18",
    titulo: "Avisos de venda no celular",
    itens: [
      "Instale o UtmCai pelo navegador e receba aviso de cada venda, mesmo com o app fechado.",
      "Ao abrir o app instalado, ele pergunta se quer ativar os avisos.",
      "O resumo do dia (08/12/18/23h) também chega no celular.",
      "Telegram saiu: tudo passa pelo aviso do celular."
    ]
  },
  {
    data: "2026-12-18",
    titulo: "A venda conta no dia do pagamento",
    itens: [
      "Antes a renovação de assinatura caía no dia em que o pedido foi criado, que costuma ser dias antes.",
      "Agora venda aprovada conta no dia em que foi paga, como no checkout."
    ]
  },
  {
    data: "2026-12-18",
    titulo: "Assinaturas separadas das vendas",
    itens: [
      "O painel separa venda avulsa, 1ª cobrança e renovação, e mostra a receita recorrente.",
      "A classificação passou a usar o evento que a KashPay manda, em vez de adivinhar.",
      "A notificação e a tela de Pedidos mostram qual parcela da assinatura é a cobrança."
    ]
  },
  {
    data: "2026-12-17",
    titulo: "Painel para celular",
    itens: [
      "Barra de navegação embaixo e menu em gaveta.",
      "Filtros em duas colunas, com caixas maiores para o dedo.",
      "Todos os botões mostram que foram clicados enquanto processam."
    ]
  },
  {
    data: "2026-12-17",
    titulo: "Facebook em um clique",
    itens: [
      "Botão “Conectar com Facebook” nas Integrações, sem precisar colar token.",
      "Link para conectar em outro navegador, para quem usa multilogin."
    ]
  }
];

export const ULTIMA = NOVIDADES[0]?.data || "";
