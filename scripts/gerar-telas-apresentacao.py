#!/usr/bin/env python3
"""Gera representações fiéis da nova parte interna (Premium azul/roxo) p/ a home.
Dados de exemplo rotulados na imagem. Saída: site-static/apresentacao/*-premium.webp
Uso: python3 scripts/gerar-telas-apresentacao.py
"""
from PIL import Image, ImageDraw, ImageFont
import os

W, H = 585, 1266
OUT = os.path.join(os.path.dirname(__file__), "..", "site-static", "apresentacao")
FB = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
FR = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
INK = (23, 32, 58); MUT = (95, 107, 132); BLUE = (49, 87, 213); VIOLET = (124, 77, 255)
GREEN = (20, 140, 90); RED = (210, 60, 70); PAPER = (246, 247, 251); LINE = (226, 231, 243)
NAVY = (11, 18, 48)

def f(path, size): return ImageFont.truetype(path, size)
def base(title, sub):
    img = Image.new("RGB", (W, H), PAPER); d = ImageDraw.Draw(img)
    # brilhos azul/roxo
    for (x, y, r, c) in [(500, 60, 190, (219, 228, 255)), (40, 240, 150, (235, 226, 255))]:
        d.ellipse([x-r, y-r, x+r, y+r], fill=c)
    d.rounded_rectangle([28, 34, 86, 92], 16, fill=BLUE)
    d.text((44, 48), "DC", font=f(FB, 26), fill="white")
    d.text((100, 40), "DÁ CONTA", font=f(FB, 17), fill=BLUE)
    d.text((100, 64), "dados de exemplo", font=f(FR, 16), fill=MUT)
    d.text((28, 122), title, font=f(FB, 40), fill=INK)
    d.text((28, 172), sub, font=f(FR, 20), fill=MUT)
    # barra inferior
    d.rounded_rectangle([18, H-104, W-18, H-22], 30, fill="white", outline=LINE, width=2)
    tabs = ["Visão geral", "Financeiro", "Hábitos", "Tarefas", "Mais"]
    for i, t in enumerate(tabs):
        cx = 70 + i * 112
        active = t == title or (title == "Relatórios" and t == "Mais") or (title == "Segundo cérebro" and t == "Visão geral")
        if active: d.rounded_rectangle([cx-48, H-92, cx+48, H-38], 22, fill=(225, 232, 255))
        d.ellipse([cx-9, H-86, cx+9, H-68], fill=BLUE if active else MUT)
        tw = d.textlength(t, font=f(FB if active else FR, 15))
        d.text((cx-tw/2, H-60), t, font=f(FB if active else FR, 15), fill=BLUE if active else MUT)
    return img, d

def card(d, y, h):
    d.rounded_rectangle([28, y, W-28, y+h], 26, fill="white", outline=LINE, width=2)
    return y + h

def kpi(d, x, y, w, label, value, color):
    d.rounded_rectangle([x, y, x+w, y+118], 24, fill="white", outline=LINE, width=2)
    d.ellipse([x+18, y+18, x+34, y+34], fill=color)
    d.text((x+44, y+16), label, font=f(FR, 17), fill=MUT)
    d.text((x+18, y+52), value, font=f(FB, 27), fill=INK)

def row(d, y, title, detail, right, color=BLUE, check=None):
    if check is not None:
        d.rounded_rectangle([52, y+6, 88, y+42], 10, fill=GREEN if check else "white", outline=GREEN if check else LINE, width=3)
        if check: d.line([60, y+24, 68, y+32, 82, y+14], fill="white", width=5)
        x = 108
    else:
        d.rounded_rectangle([52, y+4, 92, y+44], 12, fill=(225, 232, 255))
        d.ellipse([66, y+18, 78, y+30], fill=color); x = 108
    d.text((x, y), title, font=f(FB, 21), fill=INK)
    d.text((x, y+30), detail, font=f(FR, 17), fill=MUT)
    if right:
        tw = d.textlength(right, font=f(FB, 20)); d.text((W-52-tw, y+8), right, font=f(FB, 20), fill=color)

def save(img, name):
    os.makedirs(OUT, exist_ok=True)
    img.save(os.path.join(OUT, name), "WEBP", quality=88)
    print(name)

# Visão geral
img, d = base("Visão geral", "Seu dia, seu dinheiro e seus hábitos.")
d.rounded_rectangle([28, 222, W-28, 392], 28, fill=NAVY)
d.ellipse([420, 210, 620, 410], fill=(35, 45, 110)); d.ellipse([470, 250, 600, 380], fill=(70, 50, 140))
d.text((56, 248), "Saldo do mês", font=f(FR, 19), fill=(190, 200, 235))
d.text((56, 282), "R$ 725,00", font=f(FB, 52), fill="white")
d.text((56, 348), "Entradas R$ 3.200 · Saídas R$ 2.475", font=f(FR, 18), fill=(190, 200, 235))
kpi(d, 28, 416, 256, "Entradas", "R$ 3.200", GREEN); kpi(d, 301, 416, 256, "Saídas", "R$ 2.475", RED)
card(d, 560, 250); d.text((52, 584), "Evolução do saldo", font=f(FB, 22), fill=INK)
pts = [(60, 740), (140, 700), (220, 716), (300, 656), (380, 672), (460, 612), (525, 632)]
d.polygon(pts + [(525, 780), (60, 780)], fill=(225, 232, 255)); d.line(pts, fill=BLUE, width=6, joint="curve")
for p in pts: d.ellipse([p[0]-7, p[1]-7, p[0]+7, p[1]+7], fill=VIOLET)
card(d, 834, 300); d.text((52, 858), "Próximos vencimentos", font=f(FB, 22), fill=INK)
row(d, 910, "Conta de luz", "vence amanhã", "R$ 186", RED); row(d, 990, "Internet", "em 3 dias", "R$ 119", BLUE)
save(img, "visao-geral-premium.webp")

# Financeiro
img, d = base("Financeiro", "Entradas, saídas, contas e cartão.")
kpi(d, 28, 222, 256, "Saldo", "R$ 725,00", BLUE); kpi(d, 301, 222, 256, "A vencer", "R$ 455,00", RED)
card(d, 366, 330); d.text((52, 390), "Movimentos do mês", font=f(FB, 22), fill=INK)
row(d, 442, "Salário", "entrada · dia 5", "+ R$ 3.200", GREEN)
row(d, 522, "Aluguel", "conta fixa", "- R$ 1.200", RED)
row(d, 602, "Mercado", "alimentação", "- R$ 640", RED)
card(d, 720, 250); d.text((52, 744), "Contas fixas", font=f(FB, 22), fill=INK)
row(d, 796, "Conta de luz", "vence amanhã", "Pagar", RED); row(d, 876, "Internet", "em 3 dias", "Pagar", BLUE)
card(d, 994, 140); d.text((52, 1018), "Cartão", font=f(FB, 22), fill=INK)
d.text((52, 1056), "Fatura aberta · vence dia 10", font=f(FR, 19), fill=MUT)
save(img, "financeiro-premium.webp")

# Hábitos
img, d = base("Hábitos", "Rotinas, água, treino e leitura.")
card(d, 222, 170); d.text((52, 246), "Hábitos de hoje", font=f(FB, 24), fill=INK)
d.text((52, 288), "2 de 5 feitos", font=f(FR, 20), fill=MUT)
d.rounded_rectangle([52, 332, W-52, 352], 10, fill=LINE); d.rounded_rectangle([52, 332, 52+int((W-104)*0.4), 352], 10, fill=GREEN)
card(d, 416, 470)
for i, (t, det, done) in enumerate([("Beber água", "6 de 8 copos", True), ("Academia", "seg a sex · 18h", True),
                                     ("Ler 10 páginas", "21h", False), ("Estudar 30 min", "20h", False), ("Anotar gastos", "22h", False)]):
    row(d, 446 + i*86, t, det, "", GREEN, check=done)
card(d, 910, 224); d.text((52, 934), "Saúde", font=f(FB, 22), fill=INK)
row(d, 986, "Água hoje", "1,5 L de 2 L", "75%", BLUE); row(d, 1066, "Sequência", "dias seguidos", "7 dias", VIOLET)
save(img, "habitos-premium.webp")

# Tarefas
img, d = base("Tarefas", "Prioridades, prazos e estudos.")
card(d, 222, 430); d.text((52, 246), "Pendentes de hoje", font=f(FB, 22), fill=INK)
for i, (t, det, done) in enumerate([("Pagar a internet", "vence amanhã", False), ("Enviar trabalho", "faculdade · sexta", False),
                                     ("Revisar prova", "estudos · 20h", False), ("Comprar creatina", "feito hoje", True)]):
    row(d, 300 + i*86, t, det, "", BLUE, check=done)
card(d, 676, 250); d.text((52, 700), "Estudos · Pomodoro", font=f(FB, 22), fill=INK)
d.ellipse([210, 740, 375, 905], outline=BLUE, width=14); d.text((248, 800), "25:00", font=f(FB, 40), fill=INK)
card(d, 950, 184); d.text((52, 974), "Próximos prazos", font=f(FB, 22), fill=INK)
row(d, 1026, "Prova de Administração", "em 6 dias", "", VIOLET)
save(img, "tarefas-premium.webp")

# Gráficos / Relatórios
img, d = base("Relatórios", "Para onde foi o dinheiro.")
card(d, 222, 360); d.text((52, 246), "Entradas e saídas", font=f(FB, 22), fill=INK)
for i, (e, s) in enumerate([(180, 150), (210, 170), (195, 140), (230, 185)]):
    x = 90 + i*120
    d.rounded_rectangle([x, 540-e, x+34, 540], 8, fill=GREEN); d.rounded_rectangle([x+42, 540-s, x+76, 540], 8, fill=RED)
card(d, 606, 330); d.text((52, 630), "Gastos por categoria", font=f(FB, 22), fill=INK)
for i, (t, pct, c) in enumerate([("Moradia", .48, BLUE), ("Mercado", .26, VIOLET), ("Transporte", .14, GREEN), ("Outros", .12, RED)]):
    y = 690 + i*58; d.text((52, y), t, font=f(FR, 19), fill=INK)
    d.rounded_rectangle([210, y+4, W-52, y+22], 9, fill=LINE); d.rounded_rectangle([210, y+4, 210+int((W-262)*pct), y+22], 9, fill=c)
card(d, 960, 174); d.text((52, 984), "Evolução do saldo", font=f(FB, 22), fill=INK)
pts = [(60, 1090), (170, 1052), (280, 1066), (390, 1018), (525, 1036)]
d.line(pts, fill=BLUE, width=6, joint="curve")
save(img, "graficos-premium.webp")

# Segundo cérebro
img, d = base("Segundo cérebro", "Escreva do jeito que vier.")
card(d, 222, 150); d.text((52, 250), "“Pagar a luz amanhã, dentista", font=f(FR, 23), fill=INK)
d.text((52, 288), "quinta às 15h, vender bolo”", font=f(FR, 23), fill=INK)
d.rounded_rectangle([52, 330, 250, 356], 13, fill=BLUE); d.text((76, 333), "Organizar", font=f(FB, 18), fill="white")
card(d, 396, 520); d.text((52, 420), "Separado para você", font=f(FB, 22), fill=INK)
row(d, 472, "Pagar a luz", "tarefa · amanhã", "", RED, check=False)
row(d, 562, "Dentista", "compromisso · quinta 15h", "", BLUE, check=False)
row(d, 652, "Vender bolo de pote", "anotação · ideia", "", VIOLET, check=False)
row(d, 742, "Conferir antes de salvar", "você aprova cada item", "", GREEN, check=True)
card(d, 940, 194); d.text((52, 964), "Tudo num lugar só", font=f(FB, 22), fill=INK)
d.text((52, 1006), "Tarefas, compromissos e anotações", font=f(FR, 19), fill=MUT)
d.text((52, 1038), "sem digitar em três lugares.", font=f(FR, 19), fill=MUT)
save(img, "segundo-cerebro-premium.webp")
