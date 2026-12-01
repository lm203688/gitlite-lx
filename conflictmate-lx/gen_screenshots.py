"""Generate 3 ConflictMate VS Code mockup screenshots + icon (English UI, 1920x1080)."""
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
FB = {s: font(s, True) for s in (20, 24, 30, 38, 48)}

def vscode_bg(title):
    img = Image.new('RGB', (W, H), '#1e1e1e')
    d = ImageDraw.Draw(img)
    # title bar
    d.rectangle([0, 0, W, 44], fill='#3c3c3c')
    d.text((18, 12), title, font=F[20], fill='#cccccc')
    # activity bar
    d.rectangle([0, 44, 52, H], fill='#333333')
    # side bar
    d.rectangle([52, 44, 340, H], fill='#252526')
    # editor
    d.rectangle([340, 44, W, H], fill='#1e1e1e')
    return img, d

def editor_header(d, label):
    d.rectangle([340, 44, W, 84], fill='#2d2d2d')
    d.text((360, 56), label, font=F[20], fill='#9d9d9d')
    d.rectangle([340, 84, W, 86], fill='#3c3c3c')

# ── 1. Conflict View ──────────────────────────────────────────────────────────
img, d = vscode_bg('ConflictMate — Conflict View')
d.text((70, 70), 'CONFLICTS', font=FB[20], fill='#bbbbbb')
side_items = [
    ('src/app.js', '3 conflicts', '#f48771'),
    ('src/util.ts', '1 conflict', '#f48771'),
    ('src/api.js', '0 conflicts', '#6a9955'),
]
for i, (name, cnt, col) in enumerate(side_items):
    y = 120 + i * 56
    d.text((70, y), name, font=F[20], fill='#d4d4d4')
    d.text((70, y + 26), cnt, font=F[16], fill=col)
editor_header(d, 'src/app.js — Merge Conflict')
lines = [
    ('ctx', '  const theme = {'),
    ('ours', '    color: \'red\',        <<<<<<< HEAD'),
    ('ours', '    accent: \'blue\','),
    ('sep', '    ======='),
    ('theirs', '    color: \'green\',       >>>>>>> feature'),
    ('ctx', '  };'),
]
for i, (t, txt) in enumerate(lines):
    y = 130 + i * 60
    if t == 'ours':
        d.rectangle([340, y - 8, W, y + 52], fill='#4a2020')
        d.text((380, y + 4), txt, font=F[24], fill='#f48771')
    elif t == 'theirs':
        d.rectangle([340, y - 8, W, y + 52], fill='#1e3a2e')
        d.text((380, y + 4), txt, font=F[24], fill='#6a9955')
    elif t == 'sep':
        d.rectangle([340, y - 8, W, y + 52], fill='#3a2e1e')
        d.text((380, y + 4), txt, font=F[24], fill='#dcdcaa')
    else:
        d.text((380, y + 8), txt, font=F[24], fill='#d4d4d4')
d.rectangle([0, H - 40, W, H], fill='#2d2d2d')
d.text((18, H - 30), 'ConflictMate: 4 conflicts in 2 files detected.', font=F[16], fill='#9d9d9d')
img.save(os.path.join(SHOT, 'screenshot-01-conflict-view.png'))

# ── 2. AI Suggestion ─────────────────────────────────────────────────────────
img, d = vscode_bg('ConflictMate — AI Suggestion')
editor_header(d, 'src/app.js — AI Suggestion')
d.rectangle([360, 110, W - 40, 360], fill='#252526')
d.rectangle([360, 110, W - 40, 150], fill='#0e639c')
d.text((380, 118), 'ConflictMate AI — Resolution Suggestion', font=FB[20], fill='#ffffff')
d.text((380, 170), 'RECOMMEND: ours', font=FB[24], fill='#6a9955')
d.text((380, 214), 'Both sides set the theme color. Ours (HEAD) keeps the existing value and matches the', font=F[20], fill='#d4d4d4')
d.text((380, 242), 'accent already used elsewhere. Applying ours is safe here.', font=F[20], fill='#d4d4d4')
for i, (label, col) in enumerate([('Apply Ours', '#0e639c'), ('Apply Theirs', '#3a3d41'), ('Apply Both', '#3a3d41')]):
    x = 380 + i * 180
    d.rectangle([x, 300, x + 150, 344], fill=col)
    d.text((x + 18, 312), label, font=F[20], fill='#ffffff')
# conflict content below
lines = [
    ('ours', '<<<<<<< HEAD  color: \'red\''),
    ('theirs', '>>>>>>> feature  color: \'green\''),
]
for i, (t, txt) in enumerate(lines):
    y = 400 + i * 60
    d.rectangle([360, y - 8, W - 40, y + 52], fill='#4a2020' if t == 'ours' else '#1e3a2e')
    d.text((380, y + 4), txt, font=F[24], fill='#f48771' if t == 'ours' else '#6a9955')
d.rectangle([0, H - 40, W, H], fill='#2d2d2d')
d.text((18, H - 30), 'ConflictMate AI: suggestion generated with your API key (never sent to us).', font=F[16], fill='#9d9d9d')
img.save(os.path.join(SHOT, 'screenshot-02-ai-suggestion.png'))

# ── 3. Resolved ──────────────────────────────────────────────────────────────
img, d = vscode_bg('ConflictMate — Resolved')
editor_header(d, 'src/app.js — Resolved')
resolved = [
    ('ctx', '  const theme = {'),
    ('ok', '    color: \'red\','),
    ('ok', '    accent: \'blue\','),
    ('ctx', '  };'),
]
for i, (t, txt) in enumerate(resolved):
    y = 130 + i * 60
    if t == 'ok':
        d.rectangle([340, y - 8, W, y + 52], fill='#1e3a2e')
        d.text((380, y + 4), '  ' + txt, font=F[24], fill='#6a9955')
    else:
        d.text((380, y + 8), txt, font=F[24], fill='#d4d4d4')
d.rectangle([360, 430, 900, 500], fill='#1e3a2e')
d.text((380, 448), 'Conflict resolved ✓  (strategy: ours)', font=FB[24], fill='#6a9955')
d.rectangle([0, H - 40, W, H], fill='#2d2d2d')
d.text((18, H - 30), 'ConflictMate: conflict #1 resolved. 3 remaining.', font=F[16], fill='#9d9d9d')
img.save(os.path.join(SHOT, 'screenshot-03-resolved.png'))

# ── icon.png (256x256) ───────────────────────────────────────────────────────
icon = Image.new('RGBA', (256, 256), (0, 0, 0, 0))
di = ImageDraw.Draw(icon)
di.rounded_rectangle([8, 8, 248, 248], radius=48, fill='#0e639c')
# conflict brackets (ours red / theirs green) meeting
di.rounded_rectangle([40, 60, 100, 196], radius=14, fill='#f48771')
di.rounded_rectangle([156, 60, 216, 196], radius=14, fill='#6a9955')
di.rounded_rectangle([100, 108, 156, 148], radius=10, fill='#ffffff')
di.text((103, 100), 'M', font=FB[48], fill='#0e639c')
icon.save(os.path.join(BASE, 'icon.png'))

print('3 screenshots + icon saved to', BASE)
