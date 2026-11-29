"""Identidade visual do Dá Conta para posts do Instagram (1080x1350) e reels (1080x1920)."""
from PIL import Image, ImageDraw, ImageFont, ImageFilter

PAPER = (246, 245, 240)
MINT = (231, 239, 236)
WHITE = (255, 255, 255)
GREEN = (26, 122, 96)
DARK = (16, 90, 72)
INK = (30, 40, 37)
MUTED = (88, 102, 97)
SOFT = (156, 200, 186)
AMBER = (224, 160, 32)
CORAL = (217, 99, 76)

F = "/usr/share/fonts/truetype/liberation/"
def serif(s): return ImageFont.truetype(F + "LiberationSerif-Bold.ttf", s)
def sans(s): return ImageFont.truetype(F + "LiberationSans-Regular.ttf", s)
def sansb(s): return ImageFont.truetype(F + "LiberationSans-Bold.ttf", s)

W, H = 1080, 1350
M = 90  # margem lateral


def wrap(d, text, font, maxw):
    lines = []
    for para in text.split("\n"):
        cur = ""
        for w in para.split(" "):
            t = (cur + " " + w).strip()
            if d.textlength(t, font=font) <= maxw:
                cur = t
            else:
                if cur:
                    lines.append(cur)
                cur = w
        lines.append(cur)
    return lines


def text_block(d, xy, text, font, fill, maxw, lh=1.15, align="left"):
    x, y = xy
    size = font.size
    for line in wrap(d, text, font, maxw):
        if align == "center":
            lx = x + (maxw - d.textlength(line, font=font)) / 2
        else:
            lx = x
        d.text((lx, y), line, font=font, fill=fill)
        y += int(size * lh)
    return y


def text_height(d, text, font, maxw, lh=1.15):
    return len(wrap(d, text, font, maxw)) * int(font.size * lh)


def pill(d, xy, text, font=None, bg=GREEN, fg=WHITE, padx=28, pady=14, spacing=0):
    font = font or sansb(30)
    x, y = xy
    tw = d.textlength(text, font=font) + spacing * len(text)
    h = font.size + pady * 2
    d.rounded_rectangle((x, y, x + tw + padx * 2, y + h), radius=h // 2, fill=bg)
    cx = x + padx
    if spacing:
        for ch in text:
            d.text((cx, y + pady - 2), ch, font=font, fill=fg)
            cx += d.textlength(ch, font=font) + spacing
    else:
        d.text((cx, y + pady - 2), text, font=font, fill=fg)
    return x + tw + padx * 2, y + h


def logo(d, x, y, scale=1.0, color=WHITE):
    """Quatro barras crescentes + nome. Retorna largura total."""
    bw, gap = int(20 * scale), int(10 * scale)
    hs = [28, 42, 56, 72]
    cols = [(color[0], color[1], color[2], 150), (color[0], color[1], color[2], 200), color, color]
    base = y + int(72 * scale)
    for i, h in enumerate(hs):
        h = int(h * scale)
        bx = x + i * (bw + gap)
        c = cols[i]
        d.rounded_rectangle((bx, base - h, bx + bw, base), radius=bw // 2, fill=c[:3] if len(c) == 3 else blend(c[:3], GREEN, c[3] / 255))
    tx = x + 4 * (bw + gap) + int(16 * scale)
    f = serif(int(60 * scale))
    d.text((tx, base - int(62 * scale)), "Dá Conta", font=f, fill=color)
    return tx + d.textlength("Dá Conta", font=f) - x


def blend(a, b, t):
    return tuple(int(a[i] * t + b[i] * (1 - t)) for i in range(3))


def footer(img, handle="@da_conta.49"):
    d = ImageDraw.Draw(img)
    top = H - 150
    d.rectangle((0, top, W, H), fill=GREEN)
    logo(d, M, top + 34, 0.95)
    f = sansb(30)
    tw = d.textlength(handle, font=f)
    d.text((W - M - tw, top + 58), handle, font=f, fill=(214, 235, 228))


def shadow_card(img, box, radius=36, fill=WHITE):
    x0, y0, x1, y1 = box
    sh = Image.new("RGBA", img.size, (0, 0, 0, 0))
    sd = ImageDraw.Draw(sh)
    sd.rounded_rectangle((x0, y0 + 12, x1, y1 + 12), radius=radius, fill=(30, 60, 50, 40))
    sh = sh.filter(ImageFilter.GaussianBlur(18))
    img.alpha_composite(sh) if img.mode == "RGBA" else img.paste(sh, (0, 0), sh)
    ImageDraw.Draw(img).rounded_rectangle(box, radius=radius, fill=fill)


def check_icon(d, cx, cy, r, bg=GREEN, fg=WHITE, done=True):
    if done:
        d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=bg)
        w = max(4, r // 4)
        d.line((cx - r * 0.42, cy + r * 0.02, cx - r * 0.1, cy + r * 0.34, cx + r * 0.45, cy - r * 0.3), fill=fg, width=w, joint="curve")
    else:
        d.ellipse((cx - r, cy - r, cx + r, cy + r), outline=bg, width=5, fill=WHITE)


def new(bg=PAPER, size=(W, H)):
    img = Image.new("RGB", size, bg)
    return img, ImageDraw.Draw(img)
