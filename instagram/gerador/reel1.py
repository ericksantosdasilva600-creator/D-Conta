import os
from reel import *
BLUE = (52, 120, 169)
OUT = os.path.join(os.path.dirname(__file__), "out")

scenes = [
    (0.0, 3.6, [El("tag", 0.0, text="Dia 5"), El("title", 0.3, text="O salário caiu."),
                El("space", 0, h=30), El("tag", 1.5, text="Dia 12", bg=CORAL), El("title", 1.8, text="Cadê ele?", color=CORAL)]),
    (3.6, 9.4, [El("text", 0.0, text="Tenta a regra", size=52), El("title", 0.2, text="50 · 30 · 20", size=120),
                El("bars", 0.8, items=[("50%", "Contas", 0.5, GREEN), ("30%", "Você", 0.3, BLUE), ("20%", "Futuro", 0.2, AMBER)])]),
    (9.4, 13.5, [El("title", 0.0, text="Anota tudo num lugar só."), El("text", 0.5, text="Grátis e sem cadastro.", size=54, bold=True, color=GREEN),
                 El("space", 0, h=40), El("logo", 1.0), El("text", 1.5, text="Link na bio", size=46, bold=True, color=DARK)]),
]
render_reel("2026-11-30-2100-reel", scenes, "calmo", 96, 30, OUT)
cover(f"{OUT}/2026-11-30-2100-reel-capa.jpg", "Regra 50-30-20", "Cadê o salário?", "A divisão simples que faz o dinheiro durar até o fim do mês.")
