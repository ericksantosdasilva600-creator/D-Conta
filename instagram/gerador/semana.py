"""Posts de terça 01/12 a domingo 06/12/2026 para @da_conta.49."""
import os, sys
from templates import *
from reel import El, render_reel, cover, CORAL

BLUE = (52, 120, 169)
OUT = os.path.join(os.path.dirname(__file__), "out")
only = sys.argv[1] if len(sys.argv) > 1 else None

def save(img, name):
    img.save(f"{OUT}/{name}.jpg", quality=92)

def run(day, fn):
    if only is None or only == day:
        fn()

# ---------------- TERÇA 01/12: reserva de emergência ----------------
def ter():
    save(dica("Dica de terça", "Reserva de emergência em 3 passos.", [
        ("1", "Some os gastos", "Quanto você gasta num mês normal?", GREEN),
        ("2", "Multiplique", "3 a 6 meses se for CLT. 6 a 12 se a renda varia.", BLUE),
        ("3", "Guarde todo mês", "Pouco e sempre. R$ 50 já começa.", AMBER),
    ], note="Reserva não é investimento pra ficar rico. É paz quando o imprevisto chega."), "2026-12-01-0800-dica")
    save(meme("O imprevisto", "“Oi, cheguei.”", "Sem avisar, como sempre.",
              "Eu sem reserva", "“Parcela em quantas vezes?”", chips=["Pneu", "Dentista", "Geladeira", "Pânico"]), "2026-12-01-1000-meme")
    save(enquete("Enquete", "Apareceu uma conta de R$\u00a01.000 hoje. Você…", [
        ("A", "Pagava com a reserva"), ("B", "Parcelava no cartão"), ("C", "Pedia emprestado"), ("D", "Fingia que não viu"),
    ], "Responde com a letra nos comentários. Sem julgamento."), "2026-12-01-1500-enquete")
    render_reel("2026-12-01-2100-reel", [
        (0.0, 4.0, [El("title", 0.0, text="Quanto guardar na reserva?"), El("text", 1.0, text="Depende de quanto a sua renda varia.", size=58)]),
        (4.0, 9.6, [El("bars", 0.0, items=[("3-6", "meses · CLT", 0.5, GREEN), ("6-12", "meses · autônomo", 1.0, BLUE)]),
                    El("text", 1.6, text="Ex.: gasta R$ 1.500 por mês? Meta de R$ 4.500 a R$ 9.000.", size=54)]),
        (9.6, 14.0, [El("title", 0.0, text="Cria a meta e vê ela crescer."), El("text", 0.5, text="Grátis e sem cadastro.", size=58, bold=True, color=GREEN),
                     El("space", 0, h=30), El("logo", 1.0), El("text", 1.5, text="Link na bio", size=50, bold=True, color=DARK)]),
    ], "leve", 92, 41, OUT)
    cover(f"{OUT}/2026-12-01-2100-reel-capa.jpg", "Reserva de emergência", "Quanto guardar?", "A conta simples pra saber o tamanho da sua reserva.")

# ---------------- QUARTA 02/12: cartão e parcelas ----------------
def qua():
    save(dica("Dica de quarta", "Antes de parcelar, 3 perguntas.", [
        ("1", "Cabe na fatura?", "Some a parcela com as que já existem.", GREEN),
        ("2", "Vai durar mais?", "Parcela mais longa que o uso: não.", BLUE),
        ("3", "Tem juros?", "“Sem juros” à vista pode ter desconto.", CORAL),
    ], note="Parcela pequena não é gasto pequeno. É gasto longo."), "2026-12-02-0800-dica")
    save(meme("Eu parcelando", "“É só R$ 39,90 por mês.”", "Nem sinto.",
              "A fatura", "“Senti.”", chips=["39,90", "59,90", "89,00", "25,00", "Total?"]), "2026-12-02-1000-meme")
    save(checklist("Checklist", "Antes de passar o cartão:", [
        ("Sei o dia que a fatura fecha", False), ("Somei as parcelas que já tenho", False), ("Cabe no mês que vem também", False),
        ("Não é só vontade do momento", False), ("Comparei o preço à vista", False),
    ], "No Dá Conta você vê a fatura e as parcelas de cada mês. Link na bio."), "2026-12-02-1500-checklist")
    render_reel("2026-12-02-2100-reel", [
        (0.0, 3.6, [El("title", 0.0, text="“É só uma parcelinha.”"), El("text", 1.0, text="Spoiler: nunca é só uma.", size=58, color=CORAL, bold=True)]),
        (3.6, 9.4, [El("text", 0.0, text="Fone, tênis, curso, celular…", size=58),
                    El("chips", 0.4, items=["39,90", "59,90", "89,00", "25,00"]),
                    El("space", 0, h=20), El("text", 2.0, text="Somadas:", size=58),
                    El("title", 2.3, text="R$ 213,80 por mês", color=CORAL)]),
        (9.4, 13.8, [El("title", 0.0, text="Vê todas as parcelas antes da fatura."), El("text", 0.5, text="Grátis e sem cadastro.", size=58, bold=True, color=GREEN),
                     El("space", 0, h=30), El("logo", 1.0), El("text", 1.5, text="Link na bio", size=50, bold=True, color=DARK)]),
    ], "alegre", 104, 52, OUT)
    cover(f"{OUT}/2026-12-02-2100-reel-capa.jpg", "Cartão de crédito", "Só uma parcelinha?", "Quanto as parcelas pequenas somam no fim do mês.")

# ---------------- QUINTA 03/12: gastos pequenos ----------------
def qui():
    save(dica("Dica de quinta", "O efeito cafezinho.", [
        ("R$ 8", "Por dia", "Um café e um pão de queijo.", GREEN),
        ("R$ 240", "Por mês", "Quase uma conta de luz.", BLUE),
        ("R$ 2.880", "Por ano", "Uma viagem. Ou a reserva começando.", AMBER),
    ], note="Não é pra cortar o café. É pra saber quanto ele custa e decidir com calma."), "2026-12-03-0800-dica")
    save(meme("Eu no fim do mês", "“Nem gastei nada esse mês.”", "Confiança absoluta.",
              "O extrato", "“Será?”", chips=["iFood 32", "iFood 27", "Café 8", "iFood 41", "Hm."]), "2026-12-03-1000-meme")
    save(app("No app Dá Conta", "Anota em 3 segundos.", "gastei 32 no delivery",
             [("Valor", "R$ 32"), ("Categoria", "Alimentação")], "Escreve do jeito que você fala. No fim do mês, você vê quanto gastou com comida."), "2026-12-03-1500-app")
    render_reel("2026-12-03-2100-reel", [
        (0.0, 3.6, [El("title", 0.0, text="“Foi só um delivery.”"), El("text", 1.0, text="Três vezes na semana.", size=58, color=CORAL, bold=True)]),
        (3.6, 9.4, [El("bars", 0.0, items=[("R$ 35", "por pedido", 0.12, GREEN), ("R$ 420", "por mês", 0.45, BLUE), ("R$ 5.040", "por ano", 1.0, CORAL)]),
                    El("text", 2.0, text="3 pedidos por semana, 4 semanas.", size=46, color=MUTED)]),
        (9.4, 13.6, [El("title", 0.0, text="Anota e decide com calma."), El("text", 0.5, text="Grátis e sem cadastro.", size=58, bold=True, color=GREEN),
                     El("space", 0, h=30), El("logo", 1.0), El("text", 1.5, text="Link na bio", size=50, bold=True, color=DARK)]),
    ], "calmo", 90, 63, OUT)
    cover(f"{OUT}/2026-12-03-2100-reel-capa.jpg", "Gastos pequenos", "Só um delivery?", "Quanto os pedidos da semana custam no ano.")

# ---------------- SEXTA 04/12: fim de semana + contas em dia ----------------
def sex():
    save(dica("Dica de sexta", "Fim de semana bom sem estourar.", [
        ("1", "Define um teto", "Ex.: R$ 100 pro fim de semana todo.", GREEN),
        ("2", "Um rolê pago", "E o resto de graça: parque, praça, filme em casa.", BLUE),
        ("3", "Come antes", "Sair com fome é o caminho mais caro.", AMBER),
    ], note="Dá pra se divertir e chegar na segunda com dinheiro na conta."), "2026-12-04-0800-dica")
    save(meme("Sexta, 19h", "“Vou sair, mas é só pra uma.”", "Disse com toda a certeza.",
              "Domingo, 11h", "“Uma o quê, exatamente?”", chips=["Uber 23", "Bar 86", "Lanche 38", "Uber 31"]), "2026-12-04-1000-meme")
    save(enquete("Enquete", "Quanto custa o seu fim de semana ideal?", [
        ("A", "Nada: sofá, série e paz"), ("B", "Até R$ 50"), ("C", "De R$ 50 a R$ 150"), ("D", "Melhor nem saber"),
    ], "Comenta a letra. A gente quer saber."), "2026-12-04-1500-enquete")
    render_reel("2026-12-04-2100-reel", [
        (0.0, 3.6, [El("tag", 0.0, text="Sexta-feira"), El("title", 0.3, text="Teto do fim de semana: R$ 100.")]),
        (3.6, 9.4, [El("text", 0.0, text="Sábado", size=58, bold=True), El("chips", 0.3, items=["Cinema 30", "Pipoca 20"]),
                    El("text", 1.4, text="Domingo", size=58, bold=True), El("chips", 1.7, items=["Parque 0", "Lanche 25"]),
                    El("title", 3.0, text="Sobrou R$ 25.", color=GREEN)]),
        (9.4, 13.6, [El("title", 0.0, text="Diversão com limite também é diversão."),
                     El("space", 0, h=30), El("logo", 0.8), El("text", 1.3, text="Link na bio", size=50, bold=True, color=DARK)]),
    ], "alegre", 108, 74, OUT)
    cover(f"{OUT}/2026-12-04-2100-reel-capa.jpg", "Fim de semana", "Teto de R$ 100", "Como curtir o sábado e o domingo sem estourar.")

# ---------------- SÁBADO 05/12: estudos e Pomodoro ----------------
def sab():
    save(dica("Dica de sábado", "Pomodoro: estudar sem travar.", [
        ("25", "Minutos de foco", "Celular longe. Uma matéria só.", GREEN),
        ("5", "Minutos de pausa", "Levanta, bebe água, respira.", BLUE),
        ("4x", "Depois, pausa longa", "De 15 a 30 minutos. Você mereceu.", AMBER),
    ], note="Concurso, faculdade ou ENEM: constância ganha de maratona."), "2026-12-05-0800-dica")
    save(meme("Eu de manhã", "“Hoje eu estudo 6 horas.”", "Plano perfeito no papel.",
              "Eu, 10 minutos depois", "“Só vou ver uma coisinha…”", chips=["Água", "Celular", "Lanche", "Soneca"]), "2026-12-05-1000-meme")
    save(checklist("Checklist de estudos", "Seu sábado de estudos:", [
        ("Escolhi uma matéria só", True), ("Celular no modo não perturbe", False), ("Água do lado", True),
        ("Timer de 25 minutos ligado", False), ("Revisão do que estudei ontem", False),
    ], "O Pomodoro está no Dá Conta, em Tarefas › Estudos. Link na bio."), "2026-12-05-1500-checklist")
    render_reel("2026-12-05-2100-reel", [
        (0.0, 3.6, [El("title", 0.0, text="Não consegue focar?"), El("text", 1.0, text="Testa o método Pomodoro.", size=60, bold=True, color=GREEN)]),
        (3.6, 9.4, [El("bars", 0.0, items=[("25", "min de foco", 0.83, GREEN), ("5", "min de pausa", 0.17, BLUE)]),
                    El("text", 2.0, text="Repete 4 vezes e faz uma pausa longa.", size=56)]),
        (9.4, 13.8, [El("title", 0.0, text="O timer já está no app."), El("text", 0.5, text="Em Tarefas › Estudos.", size=58, bold=True, color=GREEN),
                     El("space", 0, h=30), El("logo", 1.0), El("text", 1.5, text="Link na bio", size=50, bold=True, color=DARK)]),
    ], "foco", 88, 85, OUT)
    cover(f"{OUT}/2026-12-05-2100-reel-capa.jpg", "Estudos", "25 minutos de foco", "O método Pomodoro pra estudar sem travar.")

# ---------------- DOMINGO 06/12: hábitos pequenos + o app ----------------
def dom():
    save(dica("Dica de domingo", "Hábito pequeno vence hábito gigante.", [
        ("2 min", "Por dia", "Vence uma hora uma vez por semana.", GREEN),
        ("10", "Páginas por dia", "São cerca de 12 livros num ano.", BLUE),
        ("1", "Hábito por vez", "Firmou? Aí você soma o próximo.", AMBER),
    ], note="Uma pausa não apaga o progresso. Recomeça amanhã e segue."), "2026-12-06-0800-dica")
    save(meme("Eu no domingo à noite", "“Segunda eu mudo minha vida.”", "Academia, dieta, estudo, tudo.",
              "Eu na segunda", "“Terça é um dia ótimo também.”", chips=["Academia", "Dieta", "Estudo", "Amanhã"]), "2026-12-06-1000-meme")
    save(checklist("Tudo num lugar só", "O que cabe no Dá Conta:", [
        ("Gastos e contas do mês", True), ("Cartão, fatura e parcelas", True), ("Metas e reserva de emergência", True),
        ("Hábitos do dia a dia", True), ("Estudos com Pomodoro", True), ("Tarefas e lembretes", True),
    ], "Grátis e sem cadastro. Link na bio.", strike=False), "2026-12-06-1500-app")
    render_reel("2026-12-06-2100-reel", [
        (0.0, 3.6, [El("text", 0.0, text="Dinheiro num app.", size=62), El("text", 0.5, text="Tarefas em outro.", size=62),
                    El("text", 1.0, text="Estudos no caderno.", size=62), El("title", 1.8, text="Cansou?", color=CORAL)]),
        (3.6, 9.4, [El("title", 0.0, text="Tudo num lugar só:"),
                    El("chips", 0.6, items=["Gastos", "Cartão", "Metas", "Hábitos", "Estudos", "Tarefas"])]),
        (9.4, 14.0, [El("title", 0.0, text="Você dá conta. A gente organiza."), El("text", 0.6, text="Grátis e sem cadastro.", size=58, bold=True, color=GREEN),
                     El("space", 0, h=30), El("logo", 1.1), El("text", 1.6, text="Link na bio", size=50, bold=True, color=DARK)]),
    ], "leve", 100, 96, OUT)
    cover(f"{OUT}/2026-12-06-2100-reel-capa.jpg", "Dá Conta", "Tudo num lugar só", "Dinheiro, rotina e estudos. Grátis e sem cadastro.")

for k, f in [("ter", ter), ("qua", qua), ("qui", qui), ("sex", sex), ("sab", sab), ("dom", dom)]:
    run(k, f)
