"""Generate 3 RegexForge VS Code mockup screenshots + icon (English UI, 1920x1080)."""
from PIL import Image, ImageDraw, ImageFont
import os

BASE = os.path.dirname(os.path.abspath(__file__))
SHOT = os.path.join(BASE, 'assets', 'screenshots')
os.makedirs(SHOT, exist_ok=True)
W, H = 1920, 1080

def font(size, bold=False):
    for name in (('segoeuib.ttf' if bold else 'segoeui.ttf'), 'consola.ttf', 'arial.ttf'):
        p = os.path.join('C:/Windows/Fonts', name)
        if os.path.exists(p):
            try:
                return ImageFont.truetype(p, size)
            except Exception:
                pass
    return ImageFont.load_default()

F = {s: font(s) for s in (16, 20, 24, 30, 38)}
FB = {s: font(s, True) for s in (20, 24, 30, 48)}

def vscode_bg(title):
    img = Image.new('RGB', (W, H), '#1e1e1e')
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, W, 44], fill='#3c3c3c')
    d.text((18, 12), title, font=F[20], fill='#cccccc')
    d.rectangle([0, 44, 52, H], fill='#333333')
    d.rectangle([52, 44, 340, H], fill='#252526')
    d.rectangle([340, 44, W, H], fill='#1e1e1e')
    d.rectangle([340, 44, W, 84], fill='#2d2d2d')
    d.text((360, 56), title, font=F[20], fill='#9d9d9d')
    d.rectangle([340, 84, W, 86], fill='#3c3c3c')
    return img, d

def label(d, x, y, txt, fill='#9d9d9d', f=F[20]):
    d.text((x, y), txt, font=f, fill=fill)

# ── 1. Playground ────────────────────────────────────────────────────────────
img, d = vscode_bg('RegexForge — Playground')
label(d, 70, 70, 'PATTERN')
d.rectangle([70, 100, 330, 140], fill='#1a1a1a')
d.text((80, 108), r'(\d{3})-(\d{4})', font=F[20], fill='#569cd6')
d.text((240, 110), 'g', font=F[20], fill='#9d9d9d')
label(d, 70, 160, 'TEST TEXT')
d.rectangle([70, 190, 330, 300], fill='#1a1a1a')
d.text((80, 200), 'Call 555-1234 or', font=F[20], fill='#d4d4d4')
d.text((80, 230), '555-9876 today.', font=F[20], fill='#d4d4d4')
label(d, 70, 320, 'REPLACEMENT')
d.rectangle([70, 350, 330, 390], fill='#1a1a1a')
d.text((80, 360), '($1)-($2)', font=F[20], fill='#dcdcaa')
d.rectangle([70, 430, 240, 476], fill='#0e639c')
d.text((88, 442), 'Explain (AI)', font=F[20], fill='#ffffff')
d.rectangle([250, 430, 380, 476], fill='#3a3d41')
d.text((268, 442), 'Generate', font=F[20], fill='#ffffff')
label(d, 70, 500, 'MATCHES (right panel)', fill='#9d9d9d')
for i, (m, col) in enumerate([('1  @5  555-1234', '#6a9955'), ('2  @15  555-9876', '#6a9955')]):
    y = 540 + i * 40
    d.rectangle([70, y - 6, 330, y + 30], fill='#264f26')
    d.text((84, y), m, font=F[20], fill=col)
img.save(os.path.join(SHOT, 'screenshot-01-playground.png'))

# ── 2. AI Explain ────────────────────────────────────────────────────────────
img, d = vscode_bg('RegexForge — AI Explain')
d.rectangle([360, 110, W - 40, 380], fill='#252526')
d.rectangle([360, 110, W - 40, 150], fill='#0e639c')
d.text((380, 118), 'RegexForge AI — Explain', font=FB[20], fill='#ffffff')
d.text((380, 170), 'Matches phone numbers in the format NNN-NNNN, e.g. 555-1234.', font=F[20], fill='#d4d4d4')
d.text((380, 200), 'Group 1 = area code, Group 2 = local number.', font=F[20], fill='#d4d4d4')
d.text((380, 230), 'Pitfall: not anchored — may match inside longer strings.', font=F[20], fill='#dcdcaa')
d.rectangle([380, 280, W - 60, 350], fill='#1a1a1a')
d.text((395, 295), r'(\d{3})-(\d{4})', font=F[24], fill='#569cd6')
d.rectangle([0, H - 40, W, H], fill='#2d2d2d')
d.text((18, H - 30), 'RegexForge AI: explanation generated with your API key (never sent to us).', font=F[16], fill='#9d9d9d')
img.save(os.path.join(SHOT, 'screenshot-02-ai-explain.png'))

# ── 3. Replacement preview ───────────────────────────────────────────────────
img, d = vscode_bg('RegexForge — Replacement Preview')
d.rectangle([360, 110, W - 40, 240], fill='#1a1a1a')
d.text((380, 126), 'Call <b>555-1234</b> or <b>555-9876</b> today.', font=F[20], fill='#d4d4d4')
d.text((380, 160), 'Replacement: ($1)-($2)', font=F[20], fill='#dcdcaa')
d.rectangle([360, 260, W - 40, 360], fill='#252526')
d.text((380, 278), 'Replacement preview:', font=FB[20], fill='#9d9d9d')
d.text((380, 310), 'Call (555)-1234 or (555)-9876 today.', font=F[24], fill='#6a9955')
d.rectangle([0, H - 40, W, H], fill='#2d2d2d')
d.text((18, H - 30), 'RegexForge: replacement applied to 2 matches.', font=F[16], fill='#9d9d9d')
img.save(os.path.join(SHOT, 'screenshot-03-replacement.png'))

# ── icon.png (256x256) ───────────────────────────────────────────────────────
icon = Image.new('RGBA', (256, 256), (0, 0, 0, 0))
di = ImageDraw.Draw(icon)
di.rounded_rectangle([8, 8, 248, 248], radius=48, fill='#0e639c')
di.text((56, 84), '.*', font=FB[48], fill='#ffffff')
di.text((60, 150), 'regex', font=F[30], fill='#ffffff')
icon.save(os.path.join(BASE, 'icon.png'))

print('3 screenshots + icon saved to', BASE)
