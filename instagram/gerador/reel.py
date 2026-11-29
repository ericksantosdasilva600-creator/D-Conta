"""Reels 1080x1920 com texto animado e trilha original sintetizada (numpy)."""
import os, subprocess, wave
import numpy as np
from PIL import Image, ImageDraw
from design import *

RW, RH = 1080, 1920
FPS = 30
SR = 44100
SAFE_TOP, SAFE_BOT = 250, 1480   # longe da interface do Instagram
RM = 100

# ---------------- trilha original ----------------
NOTE = {n: i for i, n in enumerate(["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"])}

def hz(name, octave):
    return 440.0 * 2 ** ((NOTE[name] + 12 * (octave + 1) - 69) / 12)

PROGS = {
    "calmo":   [("F", [0, 4, 7, 11]), ("A", [0, 3, 7, 10]), ("D", [0, 3, 7, 10]), ("C", [0, 4, 7, 14])],
    "alegre":  [("C", [0, 4, 7, 12]), ("G", [0, 4, 7, 11]), ("A", [0, 3, 7, 10]), ("F", [0, 4, 7, 14])],
    "foco":    [("D", [0, 3, 7, 10]), ("A#", [0, 4, 7, 11]), ("F", [0, 4, 7, 12]), ("C", [0, 4, 7, 10])],
    "leve":    [("G", [0, 4, 7, 11]), ("E", [0, 3, 7, 10]), ("C", [0, 4, 7, 11]), ("D", [0, 4, 7, 10])],
}

def env(n, a, r):
    e = np.ones(n)
    ai = min(n, int(a * SR)); ri = min(n, int(r * SR))
    if ai: e[:ai] = np.linspace(0, 1, ai)
    if ri: e[-ri:] *= np.linspace(1, 0, ri)
    return e

def music(path, dur, mood="calmo", bpm=96, seed=1):
    rng = np.random.default_rng(seed)
    n = int(dur * SR)
    out = np.zeros(n)
    beat = 60 / bpm
    bar = beat * 4
    prog = PROGS[mood]
    t_all = np.arange(n) / SR
    # pad + baixo
    nbars = int(np.ceil(dur / bar))
    for b in range(nbars):
        root, ints = prog[b % len(prog)]
        s = int(b * bar * SR); e = min(n, int((b + 1) * bar * SR))
        if s >= n: break
        L = e - s; tt = np.arange(L) / SR
        f0 = hz(root, 3)
        pad = np.zeros(L)
        for k in ints:
            f = f0 * 2 ** (k / 12)
            pad += np.sin(2 * np.pi * f * tt) * 0.5 + np.sin(2 * np.pi * f * 2.003 * tt) * 0.12
        pad *= env(L, 0.25, 0.3) * 0.055
        bass = np.sin(2 * np.pi * (f0 / 2) * tt) * env(L, 0.02, 0.4) * np.exp(-tt * 0.6) * 0.22
        out[s:e] += pad + bass
        # arpejo (pluck) em colcheias
        steps = int(bar / (beat / 2))
        pattern = rng.permutation(len(ints)).tolist() + rng.integers(0, len(ints), steps).tolist()
        for i in range(steps):
            if rng.random() < 0.18: continue
            ps = s + int(i * beat / 2 * SR)
            if ps >= n: break
            k = ints[pattern[i] % len(ints)] + 12
            f = f0 * 2 ** (k / 12)
            pl = min(n - ps, int(0.6 * SR)); tp = np.arange(pl) / SR
            tone = (np.sin(2 * np.pi * f * tp) + 0.3 * np.sin(2 * np.pi * 2 * f * tp)) * np.exp(-tp * 7)
            out[ps:ps + pl] += tone * 0.09
    # bateria suave
    nb = int(dur / beat) + 1
    for i in range(nb):
        s = int(i * beat * SR)
        if s >= n: break
        if i % 2 == 0:  # kick
            kl = min(n - s, int(0.25 * SR)); tk = np.arange(kl) / SR
            f = 110 * np.exp(-tk * 25) + 45
            out[s:s + kl] += np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tk * 14) * 0.35
        else:  # palma/aro
            cl = min(n - s, int(0.12 * SR))
            out[s:s + cl] += rng.normal(0, 1, cl) * np.exp(-np.arange(cl) / SR * 40) * 0.06
        hs = s + int(beat / 2 * SR)  # chimbal
        if hs < n:
            hl = min(n - hs, int(0.05 * SR)); h = rng.normal(0, 1, hl)
            h = np.diff(np.concatenate([[0], h]))
            out[hs:hs + hl] += h * np.exp(-np.arange(hl) / SR * 90) * 0.035
    # fades e normalização
    out *= env(n, 0.6, 1.4)
    out = np.tanh(out * 1.4)
    out /= np.max(np.abs(out)) + 1e-9
    out *= 0.8
    st = np.stack([out, np.roll(out, int(0.012 * SR)) * 0.92 + out * 0.08], axis=1)
    pcm = (st * 32767).astype(np.int16)
    with wave.open(path, "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())

# ---------------- elementos ----------------
def ease(p):
    p = max(0.0, min(1.0, p))
    return 1 - (1 - p) ** 3

class El:
    def __init__(self, kind, at, **kw):
        self.kind, self.at, self.kw = kind, at, kw

def el_height(d, e):
    k, kw = e.kind, e.kw
    if k == "tag": return 92
    if k == "title": return text_height(d, kw["text"], serif(kw.get("size", 136)), RW - 2 * RM, 1.1)
    if k == "text": return text_height(d, kw["text"], (sansb if kw.get("bold") else sans)(kw.get("size", 62)), RW - 2 * RM, 1.25)
    if k == "bars": return len(kw["items"]) * 200
    if k == "chips": return 84 if len(kw["items"]) < 3 else 190
    if k == "logo": return 150
    if k == "space": return kw.get("h", 40)
    return 0

def draw_el(e, h, p, t):
    """Desenha o elemento numa camada RGBA (largura RW, altura h)."""
    lay = Image.new("RGBA", (RW, h + 40), (0, 0, 0, 0))
    d = ImageDraw.Draw(lay)
    k, kw = e.kind, e.kw
    col = kw.get("color", DARK)
    if k == "tag":
        pill(d, (RM, 0), kw["text"].upper(), sansb(44), kw.get("bg", GREEN), WHITE, spacing=5)
    elif k == "title":
        text_block(d, (RM, 0), kw["text"], serif(kw.get("size", 136)), col, RW - 2 * RM, 1.1)
    elif k == "text":
        f = (sansb if kw.get("bold") else sans)(kw.get("size", 62))
        text_block(d, (RM, 0), kw["text"], f, kw.get("color", INK), RW - 2 * RM, 1.25)
    elif k == "bars":
        for i, (big, label, pct, c) in enumerate(kw["items"]):
            y = i * 200
            pi = ease((t - e.at - i * 0.35) / 0.9)
            d.text((RM, y), big, font=serif(92), fill=c)
            d.text((RM + 270, y + 22), label, font=sansb(60), fill=INK)
            bw = RW - 2 * RM
            d.rounded_rectangle((RM, y + 122, RM + bw, y + 162), radius=20, fill=(226, 232, 229))
            if pi > 0:
                d.rounded_rectangle((RM, y + 122, RM + max(40, bw * pct * pi), y + 162), radius=20, fill=c)
    elif k == "chips":
        x, y = RM, 0
        f = sansb(46)
        for i, c in enumerate(kw["items"]):
            tw = d.textlength(c, font=f)
            if x + tw + 48 > RW - RM:
                x, y = RM, y + 104
            if t >= e.at + i * 0.3:
                box = (x, y, x + tw + 48, y + 84)
                if kw.get("hl") == i:
                    d.rounded_rectangle(box, radius=12, fill=CORAL); d.text((x + 24, y + 16), c, font=f, fill=WHITE)
                else:
                    d.rounded_rectangle(box, radius=12, fill=WHITE, outline=GREEN, width=3); d.text((x + 24, y + 16), c, font=f, fill=GREEN)
            x += tw + 48 + 16
    elif k == "logo":
        tmp = Image.new("RGB", (RW, 120), PAPER); td = ImageDraw.Draw(tmp)
        wl = logo(td, 0, 0, 1.6, GREEN)
        lay2 = Image.new("RGBA", (RW, h + 40), (0, 0, 0, 0)); ld = ImageDraw.Draw(lay2)
        logo(ld, int((RW - wl) / 2), 0, 1.6, GREEN)
        lay = lay2
    if p < 1:
        a = lay.getchannel("A").point(lambda v: int(v * p))
        lay.putalpha(a)
    return lay

def render_reel(name, scenes, mood, bpm, seed, outdir, dur=None):
    """scenes: lista de (inicio, fim, [El,...]). Tempos de El relativos ao início da cena."""
    dur = dur or scenes[-1][1]
    os.makedirs(outdir, exist_ok=True)
    wav = os.path.join(outdir, f"{name}.wav")
    music(wav, dur, mood, bpm, seed)
    mp4 = os.path.join(outdir, f"{name}.mp4")
    cmd = ["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{RW}x{RH}", "-r", str(FPS), "-i", "-",
           "-i", wav, "-c:v", "libx264", "-pix_fmt", "yuv420p", "-preset", "medium", "-crf", "20", "-profile:v", "high",
           "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", mp4]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    probe = ImageDraw.Draw(Image.new("RGB", (10, 10)))
    layout = []
    for s0, s1, els in scenes:
        hs = [el_height(probe, e) for e in els]
        gap = 36
        total = sum(hs) + gap * (len(hs) - 1)
        y = SAFE_TOP + max(0, (SAFE_BOT - SAFE_TOP - total) // 2)
        pos = []
        for h in hs:
            pos.append(y); y += h + gap
        layout.append((s0, s1, els, hs, pos))
    nf = int(dur * FPS)
    for fi in range(nf):
        t = fi / FPS
        img = Image.new("RGBA", (RW, RH), PAPER + (255,))
        bd = ImageDraw.Draw(img)
        # faixa de progresso discreta no topo e marca d'água
        bd.ellipse((RW - 330, -260, RW + 330, 400), fill=MINT)
        bd.ellipse((-260, RH - 520, 360, RH + 100), fill=MINT)
        bd.rectangle((0, 0, int(RW * t / dur), 10), fill=GREEN)
        for s0, s1, els, hs, pos in layout:
            if not (s0 <= t < s1):
                continue
            out_p = 1 - ease((t - (s1 - 0.35)) / 0.35) if s1 < dur else 1
            for e, h, y in zip(els, hs, pos):
                te = t - s0
                p = ease((te - e.at) / 0.45)
                if p <= 0: continue
                lay = draw_el(e, h, min(p, out_p), te)
                img.alpha_composite(lay, (0, int(y + 60 * (1 - p))))
        proc.stdin.write(img.convert("RGB").tobytes())
    proc.stdin.close(); proc.wait()
    os.remove(wav)
    return mp4

def cover(path, tag, title, sub):
    img = Image.new("RGB", (RW, RH), PAPER)
    d = ImageDraw.Draw(img)
    d.ellipse((RW - 330, -260, RW + 330, 400), fill=MINT)
    d.ellipse((-260, RH - 780, 360, RH - 160), fill=MINT)
    # bloco central (aparece bem no recorte 4:5 e 1:1 do perfil)
    tf = serif(124)
    th = text_height(d, title, tf, RW - 2 * RM, 1.08)
    y = (RH - (76 + 50 + th + 40 + 60)) // 2 - 40
    pill(d, (RM, y), tag.upper(), sansb(38), GREEN, WHITE, spacing=4)
    y = text_block(d, (RM, y + 126), title, tf, DARK, RW - 2 * RM, 1.08)
    text_block(d, (RM, y + 30), sub, sans(50), INK, RW - 2 * RM)
    d.rectangle((0, RH - 260, RW, RH), fill=GREEN)
    wl = logo(ImageDraw.Draw(Image.new("RGB", (10, 10))), 0, 0, 1.3)
    logo(d, (RW - wl) // 2, RH - 200, 1.3)
    img.save(path, quality=92)
