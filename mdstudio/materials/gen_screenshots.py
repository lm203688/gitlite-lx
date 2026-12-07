#!/usr/bin/env python3
"""Generate MDStudio marketplace icon + 3 listing screenshots.

Deterministic Pillow mockups; all on-screen text is English. Output paths are
relative to this script's parent folder.
"""
import os
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
ASSETS = os.path.join(ROOT, 'assets', 'screenshots')

INK = '#1f2328'
MUTED = '#57606a'
LINE = '#d0d7de'
BG = '#ffffff'
PANEL = '#f6f8fa'
ACCENT = '#0969da'
GREEN = '#1a7f37'
CODE_BG = '#f5f5f5'

FONT_CANDIDATES = ['arial.ttf', 'segoeui.ttf', 'DejaVuSans.ttf', 'liberation_sans-regular.ttf']


def font(size):
    for name in FONT_CANDIDATES:
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            continue
    return ImageFont.load_default()


def panel(draw, box, title, rows, bg=BG, panel_bg=PANEL):
    x0, y0, x1, y1 = box
    draw.rectangle([x0, y0, x1, y1], fill=panel_bg, outline=LINE, width=2)
    draw.rectangle([x0, y0, x1, y0 + 30], fill=BG)
    draw.line([x0, y0 + 30, x1, y0 + 30], fill=LINE, width=1)
    draw.text((x0 + 12, y0 + 6), title, fill=INK, font=font(16))
    for i, row in enumerate(rows):
        y = y0 + 44 + i * 28
        draw.text((x0 + 16, y), row, fill=MUTED, font=font(14))


def editor_frame(img, path_label):
    """Background VS Code style frame with a fake editor."""
    draw = ImageDraw.Draw(img)
    draw.rectangle([0, 0, img.width, img.height], fill=BG)
    draw.rectangle([0, 0, img.width, 44], fill=PANEL)
    draw.line([0, 44, img.width, 44], fill=LINE, width=1)
    draw.text((18, 13), path_label, fill=INK, font=font(15))
    for i in range(14):
        y = 70 + i * 34
        w = 260 + ((i * 97) % 520)
        draw.rectangle([30, y, 30 + w, y + 10], fill=CODE_BG, outline=LINE)


def shot1():
    img = Image.new('RGB', (1280, 720), BG)
    editor_frame(img, 'README.md')
    panel = ImageDraw.Draw(img)
    menu_box = (560, 210, 980, 372)
    panel.rectangle(menu_box, fill=BG, outline=LINE, width=2)
    panel.rectangle([menu_box[0], menu_box[1], menu_box[2], menu_box[1] + 34], fill=PANEL)
    panel.text((menu_box[0] + 14, menu_box[1] + 8), 'More Actions', fill=INK, font=font(15))
    items = [('MDStudio: Export PDF', False), ('MDStudio: Export DOCX (Pro)', True),
             ('MDStudio: Export EPUB (Pro)', True), ('Copy Path', False)]
    y = menu_box[1] + 46
    for text, pro in items:
        if pro:
            panel.rectangle([menu_box[0] + 4, y - 4, menu_box[2] - 4, y + 26], fill='#ddf4ff')
        panel.text((menu_box[0] + 18, y), text, fill=INK, font=font(15))
        if pro:
            panel.text((menu_box[2] - 62, y), 'Pro', fill=ACCENT, font=font(15))
        y += 40
    panel.text((40, 660), 'Right-click any Markdown file to export locally — offline, no upload.',
               fill=MUTED, font=font(17))
    img.save(os.path.join(ASSETS, 'screenshot-01-export-menu.png'))


def shot2():
    img = Image.new('RGB', (1280, 720), BG)
    editor_frame(img, 'release-notes.md')
    panel = ImageDraw.Draw(img)
    box = (40, 560, 1240, 660)
    panel.rectangle(box, fill='#ddf4ff', outline=ACCENT, width=2)
    panel.rectangle([box[0], box[1], box[0] + 6, box[3]], fill=ACCENT)
    panel.text((box[0] + 24, box[1] + 18), 'MDStudio: DOCX saved to D:\\docs\\release-notes.docx',
               fill=INK, font=font(17))
    panel.text((box[0] + 24, box[1] + 52), 'Exported locally. No file left this machine.',
               fill=MUTED, font=font(15))
    panel.text((40, 660), 'DOCX keeps tables, code blocks, lists and embedded images.',
               fill=MUTED, font=font(17))
    img.save(os.path.join(ASSETS, 'screenshot-02-docx-result.png'))


def shot3():
    img = Image.new('RGB', (1280, 720), BG)
    draw = ImageDraw.Draw(img)
    draw.rectangle([0, 0, img.width, 44], fill=PANEL)
    draw.line([0, 44, img.width, 44], fill=LINE, width=1)
    draw.text((18, 13), 'MCP — export-markdown server', fill=INK, font=font(15))
    rows = [
        ('export_markdown', 'file + format (pdf | docx | epub) -> produced file path'),
        ('list_remote_images', 'report remote image URLs a document references (never downloaded)'),
    ]
    y = 90
    for name, desc in rows:
        panel(draw, (40, y, 1240, y + 120), name, [desc], bg=BG, panel_bg=PANEL)
        y += 150
    draw.text((40, 660), 'Callable from Copilot, Claude Code or any MCP client — locally.',
              fill=MUTED, font=font(17))
    img.save(os.path.join(ASSETS, 'screenshot-03-mcp-tools.png'))


def icon():
    size = 128
    img = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([0, 0, size - 1, size - 1], radius=26, fill=(9, 105, 218))
    # Document sheet
    d.rounded_rectangle([34, 22, 94, 106], radius=8, fill=(255, 255, 255))
    for i, w in enumerate([46, 38, 42, 30]):
        d.rounded_rectangle([44, 36 + i * 16, 44 + w, 42 + i * 16], radius=3, fill=(9, 105, 218))
    # Export arrow
    d.polygon([(64, 74), (64, 96), (46, 85)], fill=(255, 255, 255))
    d.line([(64, 74), (64, 96)], fill=(9, 105, 218), width=3)
    img.convert('RGB').save(os.path.join(ROOT, 'icon.png'))


def main():
    os.makedirs(ASSETS, exist_ok=True)
    shot1()
    shot2()
    shot3()
    icon()
    print('icon.png + 3 screenshots generated')


if __name__ == '__main__':
    main()
