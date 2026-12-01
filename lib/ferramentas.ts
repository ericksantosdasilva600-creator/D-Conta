/**
 * Catálogo das ferramentas e guias públicos do site (site-static/calculadoras e site-static/guias).
 * É a aba "Ferramentas" do app: quem viu uma calculadora ou um guia em algum lugar acha tudo aqui.
 * O teste tests/ferramentas.test.ts confere que toda página do site está neste catálogo.
 */
export type ToolKind = "calculadoras" | "guias";

export const TOOL_CATEGORIES = ["Salário e trabalho", "Cartão e dívidas", "Guardar e render", "Carro e casa", "Estudos e foco", "Rotina e hábitos", "Para imprimir", "Guias"] as const;
export type ToolCategory = (typeof TOOL_CATEGORIES)[number];

export type Tool = { slug: string; kind: ToolKind; title: string; description: string; category: ToolCategory; keywords?: string };

export const TOOLS: Tool[] = [
  // Salário e trabalho
  { slug: "salario-liquido", kind: "calculadoras", title: "Salário líquido 2026", description: "Quanto cai na conta depois do INSS e do Imposto de Renda.", category: "Salário e trabalho" },
  { slug: "13-salario", kind: "calculadoras", title: "13º salário", description: "Primeira e segunda parcela, com descontos e valor líquido.", category: "Salário e trabalho", keywords: "décimo terceiro" },
  { slug: "ferias", kind: "calculadoras", title: "Férias", description: "Quanto você recebe, com o terço e a venda de 10 dias.", category: "Salário e trabalho" },
  { slug: "rescisao", kind: "calculadoras", title: "Rescisão", description: "Demissão, acordo ou pedido: aviso, 13º, férias e multa do FGTS.", category: "Salário e trabalho", keywords: "demissão fgts" },
  { slug: "horas-extras", kind: "calculadoras", title: "Horas extras", description: "Valor da hora extra com adicional de 50% ou 100%.", category: "Salário e trabalho" },
  { slug: "quanto-cobrar-por-hora", kind: "calculadoras", title: "Quanto cobrar por hora", description: "Para autônomo e freelancer: ganho, custos e folgas.", category: "Salário e trabalho", keywords: "freelancer autônomo preço" },
  { slug: "calculadora-mei", kind: "calculadoras", title: "MEI: DAS e limite", description: "Valor do DAS e quanto ainda pode faturar no ano.", category: "Salário e trabalho", keywords: "microempreendedor imposto" },
  { slug: "reforma-tributaria", kind: "calculadoras", title: "Reforma tributária", description: "Quanto de CBS e IBS entra no preço de um produto ou serviço.", category: "Salário e trabalho", keywords: "imposto cbs ibs" },
  // Cartão e dívidas
  { slug: "juros-rotativo", kind: "calculadoras", title: "Juros do rotativo", description: "Quanto você paga ao deixar parte da fatura no rotativo.", category: "Cartão e dívidas", keywords: "cartão fatura" },
  { slug: "vale-parcelar", kind: "calculadoras", title: "Vale a pena parcelar?", description: "Descubra os juros escondidos numa compra parcelada.", category: "Cartão e dívidas", keywords: "parcelamento" },
  { slug: "melhor-dia-cartao", kind: "calculadoras", title: "Melhor dia para comprar no cartão", description: "Em qual fatura cai a compra e quantos dias até pagar.", category: "Cartão e dívidas" },
  { slug: "quitar-dividas", kind: "calculadoras", title: "Plano para quitar dívidas", description: "Avalanche ou bola de neve: em quantos meses você sai.", category: "Cartão e dívidas", keywords: "dívida" },
  { slug: "dividir-conta", kind: "calculadoras", title: "Dividir a conta", description: "Bar ou restaurante entre amigos, com os 10% de serviço.", category: "Cartão e dívidas", keywords: "racha racha-conta" },
  // Guardar e render
  { slug: "orcamento-50-30-20", kind: "calculadoras", title: "Regra 50-30-20", description: "Divida a renda entre essencial, desejos e futuro.", category: "Guardar e render", keywords: "orçamento" },
  { slug: "reserva-de-emergencia", kind: "calculadoras", title: "Reserva de emergência", description: "Quanto guardar, quanto falta e em quantos meses você chega.", category: "Guardar e render" },
  { slug: "quanto-falta-para-meta", kind: "calculadoras", title: "Quanto falta para minha meta", description: "Quanto guardar por mês até a data que você quer.", category: "Guardar e render", keywords: "objetivo sonho" },
  { slug: "juros-compostos", kind: "calculadoras", title: "Juros compostos", description: "Veja o dinheiro crescer com aporte mensal.", category: "Guardar e render", keywords: "investimento" },
  { slug: "quanto-rende", kind: "calculadoras", title: "Quanto rende meu dinheiro", description: "Compare poupança, CDB e LCI com o imposto descontado.", category: "Guardar e render", keywords: "poupança cdb lci investimento" },
  { slug: "desafio-52-semanas", kind: "calculadoras", title: "Desafio das 52 semanas", description: "Tabela para marcar cada depósito e juntar dinheiro no ano.", category: "Guardar e render" },
  // Carro e casa
  { slug: "alcool-ou-gasolina", kind: "calculadoras", title: "Álcool ou gasolina", description: "Qual compensa abastecer, pela regra dos 70%.", category: "Carro e casa", keywords: "etanol combustível" },
  { slug: "custo-por-km", kind: "calculadoras", title: "Custo por km do carro", description: "Quanto custa rodar por km e por mês.", category: "Carro e casa" },
  { slug: "alugar-ou-financiar", kind: "calculadoras", title: "Alugar ou financiar imóvel", description: "Compare parcelas, juros e patrimônio no fim do prazo.", category: "Carro e casa", keywords: "casa apartamento" },
  // Estudos e foco
  { slug: "pomodoro-online", kind: "calculadoras", title: "Pomodoro online", description: "Timer de 25 minutos de foco e 5 de pausa.", category: "Estudos e foco", keywords: "foco timer concentração" },
  { slug: "planejador-de-estudos", kind: "calculadoras", title: "Planejador de estudos", description: "Cronograma com as matérias e as datas das provas.", category: "Estudos e foco", keywords: "prova cronograma" },
  { slug: "media-de-notas", kind: "calculadoras", title: "Média de notas", description: "Quanto você precisa tirar na próxima prova para passar.", category: "Estudos e foco", keywords: "faculdade nota" },
  { slug: "faltas-permitidas", kind: "calculadoras", title: "Faltas permitidas", description: "Quantas faltas ainda pode ter, pela regra dos 75%.", category: "Estudos e foco", keywords: "frequência faculdade escola" },
  // Rotina e hábitos
  { slug: "quanto-beber-de-agua", kind: "calculadoras", title: "Quanto beber de água", description: "Litros e copos por dia, pela referência da EFSA.", category: "Rotina e hábitos", keywords: "hidratação" },
  { slug: "dias-sem-mau-habito", kind: "calculadoras", title: "Dias sem um mau hábito", description: "Conte os dias sem fumar, beber ou apostar, e veja o dinheiro poupado.", category: "Rotina e hábitos", keywords: "vício cigarro" },
  // Para imprimir
  { slug: "planilha-de-gastos", kind: "calculadoras", title: "Planilha de gastos", description: "Baixe em Excel ou anote online.", category: "Para imprimir", keywords: "excel xlsx controle" },
  { slug: "calendario-de-contas", kind: "calculadoras", title: "Calendário de contas", description: "O dia de vencimento de cada conta, para imprimir.", category: "Para imprimir", keywords: "vencimento" },
  { slug: "rastreador-de-habitos", kind: "calculadoras", title: "Rastreador de hábitos", description: "Folha do mês para imprimir ou salvar em PDF.", category: "Para imprimir", keywords: "pdf" },
  // Guias
  { slug: "como-comecar-a-guardar-dinheiro", kind: "guias", title: "Como começar a guardar dinheiro", description: "7 passos, mesmo ganhando pouco.", category: "Guias" },
  { slug: "como-montar-um-orcamento", kind: "guias", title: "Como montar um orçamento", description: "Passo a passo simples, com exemplo.", category: "Guias" },
  { slug: "controle-de-gastos", kind: "guias", title: "Controlar os gastos sem planilha", description: "10 minutos por semana são suficientes.", category: "Guias" },
  { slug: "como-sair-do-rotativo", kind: "guias", title: "Como sair do rotativo do cartão", description: "6 passos para parar a dívida de crescer.", category: "Guias" },
  { slug: "o-que-fazer-com-o-13", kind: "guias", title: "O que fazer com o 13º", description: "Plano em 6 passos para usar bem.", category: "Guias" },
  { slug: "financas-com-salario-minimo", kind: "guias", title: "Finanças com um salário mínimo", description: "Orçamento de exemplo e como guardar com pouco.", category: "Guias" },
  { slug: "planilha-caderno-ou-app", kind: "guias", title: "Planilha, caderno ou app?", description: "O que cada um faz bem e como escolher.", category: "Guias" },
  { slug: "criar-habitos", kind: "guias", title: "Como criar hábitos que duram", description: "Comece pequeno e acompanhe a sequência.", category: "Guias" },
  { slug: "organizar-estudos", kind: "guias", title: "Como organizar os estudos", description: "Provas, prazos e Pomodoro na faculdade.", category: "Guias" },
  { slug: "organizacao-para-estudantes", kind: "guias", title: "Organização para estudantes", description: "Dinheiro, rotina e semestre em 7 passos.", category: "Guias" },
  { slug: "como-estudar-para-concursos", kind: "guias", title: "Como estudar para concursos", description: "Plano em 7 passos, do edital às questões.", category: "Guias" },
];

const plain = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Filtra por categoria e por texto (título, descrição e palavras-chave; sem ligar para acento). */
export function filterTools(query: string, category: ToolCategory | "Todas" = "Todas", tools: Tool[] = TOOLS): Tool[] {
  const words = plain(query).split(/\s+/).filter(Boolean);
  return tools.filter((t) => {
    if (category !== "Todas" && t.category !== category) return false;
    const hay = plain(`${t.title} ${t.description} ${t.keywords ?? ""} ${t.category}`);
    return words.every((w) => hay.includes(w));
  });
}

/** Endereço da página. `base` é a raiz do site: "/D-Conta" na web, o endereço completo no celular. */
export const toolUrl = (t: Pick<Tool, "slug" | "kind">, base: string) => `${base}/${t.kind}/${t.slug}.html`;
