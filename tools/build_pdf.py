# -*- coding: utf-8 -*-
"""Сборка курсового проекта в PDF (reportlab), оформление по методичке КЭИ УлГТУ."""
import os
import re
import sys

from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib.enums import TA_JUSTIFY, TA_CENTER, TA_LEFT, TA_RIGHT
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib import colors
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (SimpleDocTemplate, Paragraph, Spacer, PageBreak,
                                Table, TableStyle, Image, KeepTogether, Flowable)
from reportlab.lib.utils import ImageReader

sys.path.insert(0, os.path.dirname(__file__))
from content_a import TITLE_LINES, SPECIALITY, DOC_KIND, DISCIPLINE, THEME, CITY_YEAR, INTRO, SECTION1
from content_b import SECTION2, SECTION3
from content_c import SECTION4, CONCLUSION, REFERENCES

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FONTS = os.path.join(os.path.dirname(__file__), "fonts")

pdfmetrics.registerFont(TTFont("Tinos", os.path.join(FONTS, "Tinos-Regular.ttf")))
pdfmetrics.registerFont(TTFont("Tinos-Bold", os.path.join(FONTS, "Tinos-Bold.ttf")))
pdfmetrics.registerFont(TTFont("Tinos-Italic", os.path.join(FONTS, "Tinos-Italic.ttf")))
pdfmetrics.registerFont(TTFont("Tinos-BoldItalic", os.path.join(FONTS, "Tinos-BoldItalic.ttf")))
pdfmetrics.registerFontFamily("Tinos", normal="Tinos", bold="Tinos-Bold",
                              italic="Tinos-Italic", boldItalic="Tinos-BoldItalic")

PAGE_W, PAGE_H = A4
ML, MR, MT, MB = 30 * mm, 10 * mm, 20 * mm, 20 * mm
FRAME_W = PAGE_W - ML - MR
LEAD = 24.0  # полуторный интервал для 14 пт (как в Word)

ST = {
    "body": ParagraphStyle("Body", fontName="Tinos", fontSize=14, leading=LEAD,
                           alignment=TA_JUSTIFY, firstLineIndent=12.5 * mm,
                           spaceBefore=0, spaceAfter=0),
    "h1": ParagraphStyle("H1", fontName="Tinos-Bold", fontSize=14, leading=LEAD,
                         alignment=TA_CENTER, spaceBefore=0, spaceAfter=LEAD),
    "h2": ParagraphStyle("H2", fontName="Tinos-Bold", fontSize=14, leading=LEAD,
                         alignment=TA_LEFT, firstLineIndent=12.5 * mm,
                         spaceBefore=12, spaceAfter=6),
    "where": ParagraphStyle("Where", fontName="Tinos", fontSize=14, leading=20,
                            alignment=TA_LEFT, firstLineIndent=0, spaceAfter=0),
    "formula": ParagraphStyle("Formula", fontName="Tinos", fontSize=14, leading=LEAD,
                              alignment=TA_CENTER, spaceAfter=0),
    "fnum": ParagraphStyle("FNum", fontName="Tinos", fontSize=14, leading=LEAD,
                           alignment=TA_RIGHT, spaceAfter=0),
    "tcap": ParagraphStyle("TCap", fontName="Tinos", fontSize=14, leading=20,
                           alignment=TA_CENTER, spaceBefore=8, spaceAfter=6),
    "fcap": ParagraphStyle("FCap", fontName="Tinos", fontSize=14, leading=20,
                           alignment=TA_CENTER, spaceBefore=6, spaceAfter=8),
    "cell": ParagraphStyle("Cell", fontName="Tinos", fontSize=12, leading=15,
                           alignment=TA_LEFT, spaceAfter=0),
    "cellh": ParagraphStyle("CellH", fontName="Tinos-Bold", fontSize=12, leading=15,
                            alignment=TA_LEFT, spaceAfter=0),
    "ref": ParagraphStyle("Ref", fontName="Tinos", fontSize=14, leading=LEAD,
                          alignment=TA_JUSTIFY, firstLineIndent=0, spaceAfter=0),
    "li": ParagraphStyle("Li", fontName="Tinos", fontSize=14, leading=LEAD,
                         alignment=TA_JUSTIFY, firstLineIndent=12.5 * mm, spaceAfter=0),
    "title_c": ParagraphStyle("TitleC", fontName="Tinos", fontSize=14, leading=19,
                              alignment=TA_CENTER, spaceAfter=0),
    "title_cb": ParagraphStyle("TitleCB", fontName="Tinos-Bold", fontSize=14, leading=19,
                               alignment=TA_CENTER, spaceAfter=0),
    "title_big": ParagraphStyle("TitleBig", fontName="Tinos-Bold", fontSize=16, leading=22,
                                alignment=TA_CENTER, spaceAfter=0),
    "title_l": ParagraphStyle("TitleL", fontName="Tinos", fontSize=14, leading=22,
                              alignment=TA_LEFT, spaceAfter=0),
    "title_small": ParagraphStyle("TitleS", fontName="Tinos", fontSize=11, leading=14,
                                  alignment=TA_CENTER, spaceAfter=0),
}


class TocEntry(Flowable):
    """Строка содержания с точечным заполнителем и номером страницы."""

    def __init__(self, text, page, level=0, width=FRAME_W):
        Flowable.__init__(self)
        self.text = text
        self.page = str(page)
        self.level = level
        self.width = width
        self.font = "Tinos-Bold" if level == 0 else "Tinos"
        self.size = 14
        self.indent = 0 if level == 0 else 12.5 * mm
        self.leading = 18.5
        self._lines = self._wrap()

    def _wrap(self):
        avail = self.width - self.indent - 40
        words = self.text.split(" ")
        lines, cur = [], ""
        for w in words:
            t = (cur + " " + w).strip()
            if pdfmetrics.stringWidth(t, self.font, self.size) <= avail:
                cur = t
            else:
                if cur:
                    lines.append(cur)
                cur = w
        if cur:
            lines.append(cur)
        return lines

    def wrap(self, aw, ah):
        self.width = aw
        self._lines = self._wrap()
        return aw, self.leading * len(self._lines) + 1

    def draw(self):
        c = self.canv
        c.setFont(self.font, self.size)
        n = len(self._lines)
        for i, ln in enumerate(self._lines):
            y = (n - 1 - i) * self.leading + 3
            c.drawString(self.indent, y, ln)
            if i == n - 1:
                tw = pdfmetrics.stringWidth(ln, self.font, self.size)
                pw = pdfmetrics.stringWidth(self.page, self.font, self.size)
                x0 = self.indent + tw + 4
                x1 = self.width - pw - 4
                if x1 > x0:
                    c.setFont("Tinos", self.size)
                    dots = ""
                    dw = pdfmetrics.stringWidth(" .", "Tinos", self.size)
                    ndots = int((x1 - x0) / dw)
                    dots = " ." * ndots
                    c.drawString(x0, y, dots)
                    c.setFont(self.font, self.size)
                c.drawRightString(self.width, y, self.page)


class Doc(SimpleDocTemplate):
    def __init__(self, path, **kw):
        SimpleDocTemplate.__init__(self, path, pagesize=A4,
                                   leftMargin=ML, rightMargin=MR,
                                   topMargin=MT, bottomMargin=MB,
                                   title="Рекультивация земель после земляных работ",
                                   author="", **kw)
        self.heading_pages = {}
        self.suppress = set()
        self.draw_numbers = False

    def afterFlowable(self, fl):
        st = getattr(fl, "style", None)
        if st is not None and st.name in ("H1", "H2"):
            self.heading_pages[fl.getPlainText()] = self.page

    def on_page(self, c, doc):
        if self.draw_numbers and self.page not in self.suppress:
            c.setFont("Tinos", 14)
            c.drawCentredString(PAGE_W / 2.0, 30, str(self.page))


def markup(t):
    return t.replace("&", "&amp;").replace("<super>", "<super>").replace("</super>", "</super>")


def P(t, style):
    # экранируем одиночные < и >, не являющиеся тегами
    t = re.sub(r"<(?!/?(i|b|sub|super)>)", "&lt;", t)
    return Paragraph(t, ST[style])


def make_table(cap, headers, rows, widths):
    flows = [P(cap, "tcap")]
    data = [[P(h, "cellh") for h in headers]]
    for r in rows:
        data.append([P(c, "cell") for c in r])
    cw = [FRAME_W * w for w in widths]
    t = Table(data, colWidths=cw, repeatRows=1, hAlign="CENTER")
    t.setStyle(TableStyle([
        ("GRID", (0, 0), (-1, -1), 0.5, colors.black),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 4),
        ("RIGHTPADDING", (0, 0), (-1, -1), 4),
        ("TOPPADDING", (0, 0), (-1, -1), 3),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
    ]))
    flows.append(t)
    flows.append(Spacer(1, 6))
    return flows


def make_fig(path, cap, width_cm):
    full = os.path.join(ROOT, path)
    ir = ImageReader(full)
    iw, ih = ir.getSize()
    w = width_cm * 10 * mm
    h = w * ih / iw
    maxh = 95 * mm
    if h > maxh:
        h = maxh
        w = h * iw / ih
    img = Image(full, width=w, height=h)
    img.hAlign = "CENTER"
    return [KeepTogether([img, P(cap, "fcap")])]


def make_formula(f, num):
    t = Table([[P(f, "formula"), P("(" + num + ")", "fnum")]],
              colWidths=[FRAME_W * 0.86, FRAME_W * 0.14])
    t.setStyle(TableStyle([
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("LEFTPADDING", (0, 0), (-1, -1), 0),
        ("RIGHTPADDING", (0, 0), (-1, -1), 0),
        ("TOPPADDING", (0, 0), (-1, -1), 2),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 2),
    ]))
    return [t]


def title_flowables():
    fl = []
    for i, ln in enumerate(TITLE_LINES):
        fl.append(P(ln, "title_cb" if i in (0, 2) else "title_c"))
    fl.append(Spacer(1, 14))
    fl.append(P(SPECIALITY, "title_cb"))
    fl.append(Spacer(1, 34))
    fl.append(P(DOC_KIND, "title_big"))
    fl.append(Spacer(1, 12))
    fl.append(P(DISCIPLINE, "title_c"))
    fl.append(Spacer(1, 10))
    fl.append(P(THEME, "title_cb"))
    fl.append(Spacer(1, 30))
    fl.append(P("Обучающийся ______________________________    группа ____________", "title_l"))
    fl.append(P("(фамилия, инициалы)", "title_small"))
    fl.append(Spacer(1, 8))
    fl.append(P("Преподаватель  Аксак Дарья Ивановна", "title_l"))
    fl.append(P("(фамилия, имя, отчество)", "title_small"))
    fl.append(Spacer(1, 8))
    fl.append(P("Дата защиты _______________________    оценка ___________________", "title_l"))
    fl.append(Spacer(1, 46))
    fl.append(P(CITY_YEAR[0], "title_c"))
    fl.append(P(CITY_YEAR[1], "title_c"))
    return fl


ALL_BLOCKS = INTRO + SECTION1 + SECTION2 + SECTION3 + SECTION4 + CONCLUSION + REFERENCES


def blocks_to_flowables(blocks, first_h1=True):
    fl = []
    first = True
    for b in blocks:
        kind = b[0]
        if kind == "h1":
            if not (first and first_h1):
                fl.append(PageBreak())
            fl.append(P(b[1], "h1"))
        elif kind == "h2":
            fl.append(P(b[1], "h2"))
        elif kind == "p":
            fl.append(P(b[1], "body"))
        elif kind == "list":
            for it in b[1]:
                fl.append(P("– " + it, "li"))
        elif kind == "f":
            fl.extend(make_formula(b[1], b[2]))
        elif kind == "where":
            for ln in b[1]:
                fl.append(P(ln, "where"))
            fl.append(Spacer(1, 4))
        elif kind == "tbl":
            fl.extend(make_table(b[1], b[2], b[3], b[4]))
        elif kind == "fig":
            fl.extend(make_fig(b[1], b[2], b[3]))
        elif kind == "ref":
            fl.append(P(b[1], "ref"))
        first = False
    return fl


def toc_titles():
    out = []
    for b in ALL_BLOCKS:
        if b[0] == "h1":
            out.append((b[1], 0))
        elif b[0] == "h2":
            out.append((b[1], 1))
    return out


def build_story(toc_pages):
    story = title_flowables()
    story.append(PageBreak())
    story.append(P("СОДЕРЖАНИЕ", "h1"))
    for title, level in toc_titles():
        pg = toc_pages.get(title, "")
        story.append(TocEntry(title, pg, level))
    story.append(PageBreak())
    story.extend(blocks_to_flowables(ALL_BLOCKS))
    return story


def main():
    out = os.path.join(ROOT, "Курсовой_проект_Рекультивация_земель.pdf")
    # проход 1: собираем номера страниц заголовков
    d1 = Doc(out)
    d1.build(build_story({}))
    hp = dict(d1.heading_pages)
    # проход 2: содержание с номерами + нумерация страниц с пропусками
    d2 = Doc(out)
    d2.draw_numbers = True
    suppress = {1, 2}
    for b in ALL_BLOCKS:
        if b[0] == "h1":
            pg = hp.get(b[1])
            if pg:
                suppress.add(pg)
    d2.suppress = suppress
    d2.build(build_story(hp))
    print("PDF:", out)
    print("pages:", d2.page)
    print("headings:", hp)
    # сохраняем карту страниц для DOCX
    import json
    with open(os.path.join(os.path.dirname(__file__), "pages.json"), "w", encoding="utf-8") as f:
        json.dump({"total": d2.page, "headings": hp}, f, ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()
