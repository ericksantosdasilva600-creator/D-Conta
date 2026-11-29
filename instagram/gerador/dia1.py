import os
from templates import *

BLUE = (52, 120, 169)
OUT = os.path.join(os.path.dirname(__file__), "out")
os.makedirs(OUT, exist_ok=True)

dica("Dica de segunda", "Salário caiu? Divide antes de gastar.", [
    ("50%", "Necessidades", "Aluguel, contas, mercado, transporte.", GREEN),
    ("30%", "Desejos", "Lanche, streaming, roupa, rolê.", BLUE),
    ("20%", "Futuro", "Reserva, dívidas e investimento.", AMBER),
], note="Ganhou R$ 2.000? R$ 1.000 pras contas, R$ 600 pra você e R$ 400 pro futuro.").save(f"{OUT}/2026-11-30-0800-dica.jpg", quality=92)

meme("Eu no domingo", "“Semana que vem eu começo a anotar os gastos.”", "Determinação nível máximo.",
     "Eu na segunda", "“Começo semana que vem.”", chips=["Café 8", "Pão de queijo 6", "Uber 19", "???"],
     sub2="Spoiler: anotar leva 3 segundos. Adiar custa o mês inteiro.").save(f"{OUT}/2026-11-30-1000-meme.jpg", quality=92)

checklist("Checklist do mês", "Contas de dezembro: já pagou?", [
    ("Luz", True), ("Água", True), ("Internet", False), ("Celular", True), ("Fatura do cartão", False), ("Aluguel", False),
], "Quantas você já riscou? Conta aqui nos comentários.").save(f"{OUT}/2026-11-30-1500-checklist.jpg", quality=92)
