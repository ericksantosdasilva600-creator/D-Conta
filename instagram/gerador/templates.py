"""Modelos de post: dica, meme, checklist, enquete e app."""
from design import *

TOP = 110          # topo do conteúdo
BOTTOM = H - 150   # início do rodapé
CW = W - 2 * M     # largura útil


def _head(d, tag, title, title_size=84, tag_style="solid", color=DARK):
    y = TOP
    if tag:
        if tag_style == "solid":
            _, y = pill(d, (M, y), tag.upper(), sansb(30), GREEN, WHITE, spacing=3)
        else:
            _, y = pill(d, (M, y), tag, sansb(32), MINT, DARK)
        y += 44
    y = text_block(d, (M, y), title, serif(title_size), color, CW, 1.12)
    return y


def dica(tag, title, rows, note=None, title_size=80):
    """rows: lista de (destaque, rótulo, descrição, cor)."""
    img, d = new()
    y = _head(d, tag, title, title_size)
    y += 40
    rh = 150
    box = (M, y, W - M, y + rh * len(rows) + 50)
    shadow_card(img, box)
    d = ImageDraw.Draw(img)
    ry = y + 25
    for i, (big, label, desc, col) in enumerate(rows):
        bf = serif(64)
        d.rounded_rectangle((M + 30, ry + 22, M + 52, ry + rh - 22), radius=11, fill=col)
        d.text((M + 80, ry + 28), big, font=bf, fill=col)
        lx = M + 80 + max(d.textlength(big, font=bf), 150) + 30
        d.text((lx, ry + 30), label, font=sansb(36), fill=INK)
        text_block(d, (lx, ry + 78), desc, sans(28), MUTED, W - M - 30 - lx, 1.2)
        if i < len(rows) - 1:
            d.line((M + 30, ry + rh, W - M - 30, ry + rh), fill=(232, 236, 233), width=2)
        ry += rh
    if note:
        text_block(d, (M, box[3] + 40), note, sans(34), INK, CW, 1.3)
    footer(img)
    return img


def meme(tag1, text1, sub1, tag2, text2, chips=None, sub2=None, size=70):
    img, d = new()
    mid = 600
    d.rectangle((0, mid, W, BOTTOM), fill=MINT)
    for x in range(0, W, 26):
        d.rectangle((x, mid - 3, x + 14, mid + 3), fill=GREEN)
    y = 120
    _, y = pill(d, (M, y), tag1.upper(), sansb(32), GREEN, WHITE, spacing=4)
    y = text_block(d, (M, y + 40), text1, serif(size), INK, CW, 1.12)
    if sub1:
        text_block(d, (M, y + 20), sub1, sans(36), GREEN, CW)
    y = mid + 110
    _, y = pill(d, (M, y), tag2.upper(), sansb(32), DARK, WHITE, spacing=4)
    y += 30
    if chips:
        x = M
        for i, c in enumerate(chips):
            f = sansb(30)
            tw = d.textlength(c, font=f)
            last = i == len(chips) - 1
            box = (x, y, x + tw + 40, y + 60)
            if last:
                d.rounded_rectangle(box, radius=10, fill=GREEN)
                d.text((x + 20, y + 13), c, font=f, fill=WHITE)
            else:
                d.rounded_rectangle(box, radius=10, fill=WHITE, outline=GREEN, width=3)
                d.text((x + 20, y + 13), c, font=f, fill=GREEN)
            x = box[2] + 14
        y += 100
    y = text_block(d, (M, y), text2, serif(size), INK, CW, 1.12)
    if sub2:
        text_block(d, (M, y + 16), sub2, sans(34), MUTED, CW)
    footer(img)
    return img


def checklist(tag, title, items, cta, title_size=76, strike=True):
    """items: lista de (texto, feito)."""
    img, d = new()
    y = _head(d, tag, title, title_size)
    y += 40
    cth = text_height(d, cta, sansb(36), CW, 1.3)
    rh = int(min(104, (BOTTOM - y - 40 - 44 - cth - 50) / len(items)))
    box = (M, y, W - M, y + rh * len(items) + 40)
    shadow_card(img, box)
    d = ImageDraw.Draw(img)
    ry = y + 20
    for t, done in items:
        check_icon(d, M + 70, ry + rh // 2, 26, done=done)
        tf = sans(38)
        d.text((M + 120, ry + rh // 2 - 22), t, font=tf, fill=MUTED if (done and strike) else INK)
        if done and strike:
            d.line((M + 118, ry + rh // 2 + 1, M + 122 + d.textlength(t, font=tf), ry + rh // 2 + 1), fill=MUTED, width=3)
        ry += rh
    text_block(d, (M, box[3] + 44), cta, sansb(36), DARK, CW, 1.3)
    footer(img)
    return img


def enquete(tag, question, opts, cta, title_size=78):
    """opts: lista de (letra, texto)."""
    img, d = new()
    y = _head(d, tag, question, title_size, color=INK)
    y += 50
    for letra, t in opts:
        f = sans(38)
        th = text_height(d, t, f, CW - 190, 1.2)
        h = max(130, th + 60)
        shadow_card(img, (M, y, W - M, y + h), radius=28)
        d = ImageDraw.Draw(img)
        d.ellipse((M + 30, y + h // 2 - 40, M + 110, y + h // 2 + 40), fill=GREEN)
        lf = sansb(42)
        d.text((M + 70 - d.textlength(letra, font=lf) / 2, y + h // 2 - 25), letra, font=lf, fill=WHITE)
        text_block(d, (M + 140, y + (h - th) // 2 + 2), t, f, INK, CW - 190, 1.2)
        y += h + 26
    text_block(d, (M, y + 24), cta, sansb(36), DARK, CW, 1.3)
    footer(img)
    return img


def app(tag, title, input_text, fields, sub, title_size=88):
    """Mock do app: campo de texto -> cartões de resultado. fields: lista de (rótulo, valor)."""
    img, d = new()
    y = _head(d, tag, title, title_size, tag_style="soft")
    y = max(y + 60, 470)
    box = (M, y, W - M, y + 440)
    shadow_card(img, box)
    d = ImageDraw.Draw(img)
    ix0, iy0 = M + 50, y + 50
    d.rounded_rectangle((ix0, iy0, W - M - 50, iy0 + 130), radius=22, outline=GREEN, width=4, fill=WHITE)
    d.text((ix0 + 36, iy0 + 42), input_text, font=sans(44), fill=INK)
    check_icon(d, W - M - 50 - 70, iy0 + 65, 36)
    ty = iy0 + 160
    d.polygon([(W // 2 - 18, ty), (W // 2 + 18, ty), (W // 2, ty + 30)], fill=SOFT)
    cy = ty + 60
    n = len(fields)
    gap = 20
    cw = (W - 2 * M - 100 - gap * (n - 1)) / n
    for i, (lab, val) in enumerate(fields):
        x0 = M + 50 + i * (cw + gap)
        d.rounded_rectangle((x0, cy, x0 + cw, cy + 140), radius=22, fill=MINT)
        lf, vf = sans(28), sansb(44 if n < 3 else 36)
        d.text((x0 + (cw - d.textlength(lab, font=lf)) / 2, cy + 26), lab, font=lf, fill=MUTED)
        d.text((x0 + (cw - d.textlength(val, font=vf)) / 2, cy + 70), val, font=vf, fill=DARK)
    text_block(d, (M, box[3] + 60), sub, sans(38), INK, CW, 1.3)
    footer(img)
    return img
