#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""ZENITH 文档 Markdown → PDF 生成器（reportlab）。

用法：
  python3 docs/tools/md2pdf.py docs/项目书.md docs/项目书.pdf \
      --cover-title "ZENITH · 山外山" --cover-subtitle "项目书" \
      --cover-kicker "2026 第九届传智杯 · AI 创新应用挑战赛" \
      --header "ZENITH · 山外山  项目书（V2.4）" --author "ZENITH 项目组"

支持：h2/h3/h4、段落、无序/有序列表、表格、代码块、引用块（提示框）、
      `![说明](相对路径)` 插图（自动居中、带图注）、`---` 分隔线、
      封面 + 自动目录（带页码）+ 书签 + 连续页码。
"""
import argparse
import io
import os
import re
import sys

from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.colors import HexColor
from reportlab.lib.enums import TA_CENTER, TA_LEFT, TA_JUSTIFY
from reportlab.lib.utils import ImageReader
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (
    BaseDocTemplate, PageTemplate, Frame, Paragraph, Spacer, PageBreak,
    Table, TableStyle, Image, KeepTogether, HRFlowable, Preformatted,
)
from reportlab.platypus.tableofcontents import TableOfContents
from reportlab.pdfgen import canvas as pdfcanvas

# 中文字体（macOS 自带）
SONG_TTC = '/System/Library/Fonts/Supplemental/Songti.ttc'
HEI_L = '/System/Library/Fonts/STHeiti Light.ttc'
HEI_M = '/System/Library/Fonts/STHeiti Medium.ttc'
pdfmetrics.registerFont(TTFont('CN', SONG_TTC, subfontIndex=6))        # 宋体 Regular
pdfmetrics.registerFont(TTFont('CN-B', SONG_TTC, subfontIndex=1))      # 宋体 Bold
pdfmetrics.registerFont(TTFont('CNH', HEI_L, subfontIndex=1))          # 黑体 Light
pdfmetrics.registerFont(TTFont('CNH-B', HEI_M, subfontIndex=1))        # 黑体 Medium

# 补全中文禁则：reportlab 默认 ALL_CANNOT_START 缺全角逗号/分号/冒号/叹号/问号
import reportlab.platypus.paragraph as _para
import reportlab.lib.textsplit as _ts
_extra = '，；：！？'
_para.ALL_CANNOT_START = _para.ALL_CANNOT_START + _extra
_ts.ALL_CANNOT_START = _ts.ALL_CANNOT_START + _extra

INK = HexColor('#111111')
MUTED = HexColor('#666666')
ACCENT = HexColor('#7A4B12')
GOLD = HexColor('#A98242')
LINE = HexColor('#CFCFCF')
PAPER = HexColor('#F6F5F0')

PAGE_W, PAGE_H = A4
LM, RM, TM, BM = 28 * mm, 24 * mm, 25 * mm, 24 * mm
CONTENT_W = PAGE_W - LM - RM

CFG = {
    'header': 'ZENITH · 山外山',
    'author': 'ZENITH 项目组',
    'title': '',
    'cover_kicker': '',
    'cover_title': 'ZENITH · 山外山',
    'cover_subtitle': '',
    'cover_meta': [],
    'has_cover': True,
    'has_toc': True,
}
PAGE_OFFSET = 0


def st(name, **kw):
    base = dict(fontName='CN', fontSize=12, leading=19, textColor=INK,
                wordWrap='CJK', alignment=TA_JUSTIFY)
    base.update(kw)
    return ParagraphStyle(name, **base)


S = {
    'body': st('body', firstLineIndent=24, spaceAfter=5),
    'bullet': st('bullet', leftIndent=24, firstLineIndent=0, bulletIndent=8, spaceAfter=3),
    'note': st('note', fontSize=11, leading=18, leftIndent=12, rightIndent=8,
               firstLineIndent=0, spaceBefore=4, spaceAfter=8, backColor=PAPER,
               borderColor=PAPER, borderWidth=1, borderPadding=7, textColor=HexColor('#333333')),
    'h2': st('h2', fontName='CNH-B', fontSize=16, leading=24, alignment=TA_LEFT,
             spaceBefore=16, spaceAfter=8, textColor=INK, keepWithNext=1),
    'h3': st('h3', fontName='CNH-B', fontSize=13, leading=20, alignment=TA_LEFT,
             spaceBefore=11, spaceAfter=4, textColor=INK, keepWithNext=1),
    'h4': st('h4', fontName='CN-B', fontSize=12, leading=19, alignment=TA_LEFT,
             spaceBefore=7, spaceAfter=2, keepWithNext=1),
    'toc_title': st('toc_title', fontName='CNH-B', fontSize=18, leading=26,
                    alignment=TA_CENTER, spaceAfter=18, firstLineIndent=0),
    'toc0': st('toc0', fontName='CN', fontSize=12, leading=25, firstLineIndent=0, alignment=TA_LEFT),
    'cover_kicker': st('cover_kicker', fontName='CNH', fontSize=12, leading=20,
                       alignment=TA_CENTER, textColor=GOLD, firstLineIndent=0),
    'cover_title': st('cover_title', fontName='CNH-B', fontSize=34, leading=46,
                      alignment=TA_CENTER, textColor=INK, firstLineIndent=0),
    'cover_sub': st('cover_sub', fontName='CNH-B', fontSize=22, leading=32,
                    alignment=TA_CENTER, textColor=INK, firstLineIndent=0),
    'cover_meta': st('cover_meta', fontName='CN', fontSize=12, leading=22,
                     alignment=TA_CENTER, textColor=MUTED, firstLineIndent=0),
    # 表格单元格使用 CJK 折行：允许在长代码串（如 /api/click/stats）任意字符处断行，
    # 避免长 token 撑破列宽或与相邻单元格重叠。
    'cell': st('cell', fontSize=10, leading=14.5, alignment=TA_LEFT, firstLineIndent=0, wordWrap='CJK'),
    'cell_h': st('cell_h', fontName='CN-B', fontSize=10, leading=14.5,
                 alignment=TA_LEFT, firstLineIndent=0, wordWrap='CJK', textColor=INK),
    'caption': st('caption', fontSize=10, leading=15, alignment=TA_CENTER,
                  textColor=MUTED, firstLineIndent=0, spaceBefore=4, spaceAfter=10),
    'code': st('code', fontName='CN', fontSize=9.5, leading=14.5, alignment=TA_LEFT,
               firstLineIndent=0, leftIndent=10, backColor=PAPER, borderPadding=6,
               spaceBefore=4, spaceAfter=8),
    'img': st('img', alignment=TA_CENTER, firstLineIndent=0, spaceBefore=6, spaceAfter=2),
}


def esc(t):
    return t.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')


def inline(t):
    t = esc(t)
    # 先占位保护行内代码，避免其中的 ** / [] 被加粗或链接规则误解析
    codes = []

    def _stash(m):
        codes.append(m.group(1))
        return '\x00%d\x00' % (len(codes) - 1)

    t = re.sub(r'`([^`]+)`', _stash, t)
    t = re.sub(r'\[([^\]]+)\]\(([^)]+)\)', lambda m: '<link href="%s" color="#7A4B12">%s</link>' % (m.group(2), m.group(1)), t)
    t = re.sub(r'\*\*(.+?)\*\*', r'<b>\1</b>', t)
    t = re.sub(r'\x00(\d+)\x00', lambda m: '<font color="#7A4B12">%s</font>' % codes[int(m.group(1))], t)
    return t


class MdDoc(BaseDocTemplate):
    def __init__(self, filename, **kw):
        BaseDocTemplate.__init__(self, filename, pagesize=A4,
                                 leftMargin=LM, rightMargin=RM,
                                 topMargin=TM, bottomMargin=BM,
                                 title=CFG['title'] or CFG['cover_title'],
                                 author=CFG['author'], **kw)
        frame = Frame(LM, BM, CONTENT_W, PAGE_H - TM - BM, id='main')
        self.addPageTemplates([PageTemplate(id='normal', frames=[frame], onPage=self.on_page)])
        self._seq = 0
        self._last_lvl = -1
        self.entries = []

    def _startBuild(self, filename=None, canvasmaker=None):
        self._seq = 0
        self._last_lvl = -1
        self.entries = []
        BaseDocTemplate._startBuild(self, filename, canvasmaker or pdfcanvas.Canvas)

    def on_page(self, canv, doc):
        no = canv.getPageNumber() + PAGE_OFFSET
        if no < 1 or not CFG['header']:
            return
        canv.saveState()
        canv.setFont('CNH', 9)
        canv.setFillColor(MUTED)
        canv.drawCentredString(PAGE_W / 2, PAGE_H - 16 * mm, CFG['header'])
        canv.setStrokeColor(LINE)
        canv.setLineWidth(0.5)
        canv.line(LM, PAGE_H - 18.5 * mm, PAGE_W - RM, PAGE_H - 18.5 * mm)
        canv.setFont('CNH', 10)
        canv.setFillColor(INK)
        canv.drawCentredString(PAGE_W / 2, 14 * mm, str(no))
        canv.restoreState()

    def afterFlowable(self, flowable):
        if not isinstance(flowable, Paragraph):
            return
        style = flowable.style.name
        if style not in ('h2', 'h3', 'h4'):
            return
        text = flowable.getPlainText().strip()
        lvl = {'h2': 0, 'h3': 1, 'h4': 2}[style]
        if lvl > self._last_lvl + 1:
            lvl = self._last_lvl + 1
        self._last_lvl = lvl
        self._seq += 1
        key = 'sec-%04d' % self._seq
        physical = self.page
        logical = self.page + PAGE_OFFSET
        self.entries.append((lvl, text, physical, logical))
        self.canv.bookmarkPage(key)
        self.canv.addOutlineEntry(text, key, level=lvl, closed=False)
        if lvl == 0:
            self.notify('TOCEntry', (lvl, text, logical, key))


def parse_table(lines, i):
    rows = []
    while i < len(lines) and lines[i].strip().startswith('|'):
        row = [c.strip() for c in lines[i].strip().strip('|').split('|')]
        if not all(re.fullmatch(r':?-{2,}:?', c) for c in row):
            rows.append(row)
        i += 1
    return rows, i


IMG_RE = re.compile(r'^!\[([^\]]*)\]\(([^)]+)\)\s*$')


def make_image(alt, src, base_dir):
    path = src if os.path.isabs(src) else os.path.normpath(os.path.join(base_dir, src))
    if not os.path.exists(path):
        return [Paragraph(inline('[缺少图片：%s]' % src), S['caption'])]
    iw, ih = ImageReader(path).getSize()
    max_w = CONTENT_W
    max_h = 118 * mm
    scale = min(max_w / iw, max_h / ih)
    w, h = iw * scale, ih * scale
    img = Image(path, width=w, height=h)
    img.hAlign = 'CENTER'
    parts = [Spacer(1, 4), img]
    if alt:
        parts.append(Paragraph(inline(alt), S['caption']))
    else:
        parts.append(Spacer(1, 8))
    return [KeepTogether(parts)]


def build_flowables(md_text, base_dir):
    lines = md_text.splitlines()
    flows = []
    i, n = 0, len(lines)
    while i < n and not lines[i].startswith('## '):
        i += 1
    while i < n:
        raw = lines[i]
        line = raw.strip()
        if not line:
            i += 1
            continue
        # 代码块
        if line.startswith('```'):
            i += 1
            buf = []
            while i < n and not lines[i].strip().startswith('```'):
                buf.append(lines[i])
                i += 1
            i += 1
            flows.append(Preformatted('\n'.join(buf), S['code']))
            continue
        # 图片
        m = IMG_RE.match(line)
        if m:
            flows += make_image(m.group(1), m.group(2), base_dir)
            i += 1
            continue
        # 分隔线
        if re.fullmatch(r'-{3,}|\*{3,}', line):
            flows.append(Spacer(1, 4))
            flows.append(HRFlowable(width='100%', thickness=0.6, color=LINE, spaceBefore=2, spaceAfter=8))
            i += 1
            continue
        # 引用块（连续 > 行合并为一个提示框）
        if line.startswith('>'):
            buf = []
            while i < n and lines[i].strip().startswith('>'):
                buf.append(lines[i].strip().lstrip('>').strip())
                i += 1
            flows.append(Paragraph(inline(' '.join([b for b in buf if b])), S['note']))
            continue
        if line.startswith('#### '):
            flows.append(Paragraph(inline(line[5:]), S['h4']))
            i += 1
        elif line.startswith('### '):
            flows.append(Paragraph(inline(line[4:]), S['h3']))
            i += 1
        elif line.startswith('## '):
            flows.append(Paragraph(inline(line[3:]), S['h2']))
            i += 1
        elif line.startswith('|'):
            rows, i = parse_table(lines, i)
            if rows:
                data = []
                for ri, row in enumerate(rows):
                    style = S['cell_h'] if ri == 0 else S['cell']
                    data.append([Paragraph(inline(c), style) for c in row])
                ncol = max(len(r) for r in data)
                for r in data:
                    while len(r) < ncol:
                        r.append(Paragraph('', S['cell']))
                # 列宽：短表等宽；3 列按 0.17/0.50/0.33；4 列首列略窄
                if ncol == 3:
                    widths = [CONTENT_W * 0.17, CONTENT_W * 0.50, CONTENT_W * 0.33]
                elif ncol == 4:
                    widths = [CONTENT_W * 0.18, CONTENT_W * 0.32, CONTENT_W * 0.30, CONTENT_W * 0.20]
                else:
                    widths = [CONTENT_W / ncol] * ncol
                t = Table(data, colWidths=widths, repeatRows=1, hAlign='LEFT')
                t.setStyle(TableStyle([
                    ('GRID', (0, 0), (-1, -1), 0.5, LINE),
                    ('BACKGROUND', (0, 0), (-1, 0), PAPER),
                    ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
                    ('LEFTPADDING', (0, 0), (-1, -1), 6),
                    ('RIGHTPADDING', (0, 0), (-1, -1), 6),
                    ('TOPPADDING', (0, 0), (-1, -1), 4),
                    ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
                ]))
                flows.append(Spacer(1, 4))
                flows.append(t)
                flows.append(Spacer(1, 8))
        elif re.match(r'^[-*]\s+', line):
            txt = re.sub(r'^[-*]\s+', '', line)
            flows.append(Paragraph(inline(txt), S['bullet'], bulletText='•'))
            i += 1
        elif re.match(r'^\d+\.\s+', line):
            m2 = re.match(r'^(\d+)\.\s+(.*)$', line)
            flows.append(Paragraph(inline(m2.group(2)), S['bullet'], bulletText=m2.group(1) + '.'))
            i += 1
        else:
            buf = [line]
            i += 1
            while i < n:
                nxt = lines[i].strip()
                if (not nxt or nxt.startswith(('#', '|', '- ', '* ', '>', '```', '!['))
                        or re.match(r'^\d+\.\s+', nxt) or re.fullmatch(r'-{3,}', nxt)):
                    break
                buf.append(nxt)
                i += 1
            flows.append(Paragraph(inline(''.join(buf)), S['body']))
    return flows


def make_cover():
    story = [Spacer(1, 30 * mm)]
    if CFG['cover_kicker']:
        story.append(Paragraph(esc(CFG['cover_kicker']), S['cover_kicker']))
        story.append(Spacer(1, 12 * mm))
    story.append(Paragraph(esc(CFG['cover_title']), S['cover_title']))
    story.append(Spacer(1, 5 * mm))
    if CFG['cover_subtitle']:
        story.append(Paragraph(esc(CFG['cover_subtitle']), S['cover_sub']))
    story.append(Spacer(1, 8 * mm))
    story.append(HRFlowable(width='38%', thickness=1.2, color=GOLD, hAlign='CENTER'))
    story.append(Spacer(1, 62 * mm))
    for ln in CFG['cover_meta']:
        story.append(Paragraph(esc(ln), S['cover_meta']))
    story.append(PageBreak())
    return story


def make_story(md_text, base_dir):
    story = []
    if CFG['has_cover']:
        story += make_cover()
    if CFG['has_toc']:
        story.append(Paragraph('目  录', S['toc_title']))
        toc = TableOfContents()
        toc.levelStyles = [S['toc0']]
        toc.dotsMinLevel = 0
        story.append(toc)
        story.append(PageBreak())
    story += build_flowables(md_text, base_dir)
    return story


def render(md_path, out_path):
    global PAGE_OFFSET
    md_text = open(md_path, encoding='utf-8').read()
    base_dir = os.path.dirname(os.path.abspath(md_path))

    probe_buf = io.BytesIO()
    PAGE_OFFSET = 0
    probe = MdDoc(probe_buf)
    probe.multiBuild(make_story(md_text, base_dir))
    h2 = [e for e in probe.entries if e[0] == 0]
    assert h2, '未找到 ## 标题'
    PAGE_OFFSET = 1 - h2[0][2]

    doc = MdDoc(out_path)
    doc.multiBuild(make_story(md_text, base_dir))

    import pypdf
    rd = pypdf.PdfReader(out_path)
    pages = [re.sub(r'\s+', '', p.extract_text() or '') for p in rd.pages]
    checked = 0
    for lvl, text, phys, logical in doc.entries:
        if lvl == 0:
            assert re.sub(r'\s+', '', text) in pages[phys - 1], (text, logical)
            checked += 1
    print('PAGES', len(pages), '| TOC chapters verified', checked, '| offset', PAGE_OFFSET)
    return len(pages)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('md')
    ap.add_argument('out')
    ap.add_argument('--title', default='')
    ap.add_argument('--header', default='ZENITH · 山外山')
    ap.add_argument('--author', default='ZENITH 项目组')
    ap.add_argument('--cover-kicker', default='')
    ap.add_argument('--cover-title', default='ZENITH · 山外山')
    ap.add_argument('--cover-subtitle', default='')
    ap.add_argument('--cover-meta', default='')
    ap.add_argument('--no-cover', action='store_true')
    ap.add_argument('--no-toc', action='store_true')
    a = ap.parse_args()
    CFG.update(dict(
        header=a.header, author=a.author, title=a.title,
        cover_kicker=a.cover_kicker, cover_title=a.cover_title,
        cover_subtitle=a.cover_subtitle,
        cover_meta=[x.strip() for x in a.cover_meta.split(';') if x.strip()],
        has_cover=not a.no_cover, has_toc=not a.no_toc,
    ))
    render(a.md, a.out)


if __name__ == '__main__':
    main()
