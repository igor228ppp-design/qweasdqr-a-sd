# -*- coding: utf-8 -*-
"""Сборка курсового проекта в DOCX (python-docx) с оформлением по методичке."""
import json
import os
import re
import sys

from docx import Document
from docx.shared import Pt, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_TAB_ALIGNMENT, WD_TAB_LEADER
from docx.enum.section import WD_SECTION_START
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn
from docx.oxml import OxmlElement

sys.path.insert(0, os.path.dirname(__file__))
from content_a import TITLE_LINES, SPECIALITY, DOC_KIND, DISCIPLINE, THEME, CITY_YEAR, INTRO, SECTION1
from content_b import SECTION2, SECTION3
from content_c import SECTION4, CONCLUSION, REFERENCES

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TEXT_W = Cm(17.0)

with open(os.path.join(os.path.dirname(__file__), "pages.json"), encoding="utf-8") as f:
    PAGES = json.load(f)
HP = PAGES["headings"]

TAG_RE = re.compile(r"(</?(?:i|b|sub|super)>)")


def add_runs(p, text, size=None, bold=None):
    """Разбор мини-разметки <i>, <b>, <sub>, <super> в runs."""
    state = {"i": False, "b": False, "sub": False, "super": False}
    for part in TAG_RE.split(text):
        if not part:
            continue
        m = TAG_RE.fullmatch(part)
        if m:
            tag = part.strip("</>")
            state[tag] = not part.startswith("</")
            continue
        r = p.add_run(part)
        r.font.name = "Times New Roman"
        r.font.color.rgb = RGBColor(0, 0, 0)
        if size:
            r.font.size = size
        r.italic = state["i"] or None
        r.bold = (state["b"] or bold) or None
        r.font.subscript = state["sub"] or None
        r.font.superscript = state["super"] or None
    return p


def set_lang(style):
    rpr = style.element.get_or_add_rPr()
    lang = rpr.find(qn("w:lang"))
    if lang is None:
        lang = OxmlElement("w:lang")
        rpr.append(lang)
    lang.set(qn("w:val"), "ru-RU")


def set_outline(style, lvl):
    ppr = style.element.get_or_add_pPr()
    ol = OxmlElement("w:outlineLvl")
    ol.set(qn("w:val"), str(lvl))
    ppr.append(ol)


def setup_styles(doc):
    n = doc.styles["Normal"]
    n.font.name = "Times New Roman"
    n.font.size = Pt(14)
    n.font.color.rgb = RGBColor(0, 0, 0)
    set_lang(n)
    pf = n.paragraph_format
    pf.line_spacing = Pt(24)  # полуторный интервал для 14 пт
    pf.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    pf.first_line_indent = Cm(1.25)
    pf.space_before = Pt(0)
    pf.space_after = Pt(0)
    pf.widow_control = True

    def mk(name, base="Normal"):
        from docx.enum.style import WD_STYLE_TYPE
        s = doc.styles.add_style(name, WD_STYLE_TYPE.PARAGRAPH)
        s.base_style = doc.styles[base]
        s.font.name = "Times New Roman"
        s.font.size = Pt(14)
        s.font.color.rgb = RGBColor(0, 0, 0)
        return s

    h1 = mk("H1x")
    h1.font.bold = True
    f = h1.paragraph_format
    f.alignment = WD_ALIGN_PARAGRAPH.CENTER
    f.first_line_indent = Cm(0)
    f.space_after = Pt(12)
    f.keep_with_next = True
    set_outline(h1, 0)

    h2 = mk("H2x")
    h2.font.bold = True
    f = h2.paragraph_format
    f.alignment = WD_ALIGN_PARAGRAPH.LEFT
    f.first_line_indent = Cm(1.25)
    f.space_before = Pt(12)
    f.space_after = Pt(6)
    f.keep_with_next = True
    set_outline(h2, 1)

    w = mk("Wherex")
    f = w.paragraph_format
    f.first_line_indent = Cm(0)
    f.alignment = WD_ALIGN_PARAGRAPH.LEFT
    f.line_spacing = Pt(20)

    cap = mk("Capx")
    f = cap.paragraph_format
    f.alignment = WD_ALIGN_PARAGRAPH.CENTER
    f.first_line_indent = Cm(0)
    f.line_spacing = Pt(20)
    f.space_before = Pt(8)
    f.space_after = Pt(6)
    f.keep_with_next = True

    fcap = mk("FCapx")
    f = fcap.paragraph_format
    f.alignment = WD_ALIGN_PARAGRAPH.CENTER
    f.first_line_indent = Cm(0)
    f.line_spacing = Pt(20)
    f.space_before = Pt(6)
    f.space_after = Pt(8)

    fx = mk("Formulax")
    f = fx.paragraph_format
    f.first_line_indent = Cm(0)
    f.alignment = WD_ALIGN_PARAGRAPH.LEFT
    f.line_spacing = Pt(24)
    f.tab_stops.add_tab_stop(Cm(8.0), WD_TAB_ALIGNMENT.CENTER)
    f.tab_stops.add_tab_stop(TEXT_W, WD_TAB_ALIGNMENT.RIGHT)

    ref = mk("Refx")
    ref.paragraph_format.first_line_indent = Cm(0)

    cell = mk("Cellx")
    cell.font.size = Pt(12)
    f = cell.paragraph_format
    f.first_line_indent = Cm(0)
    f.alignment = WD_ALIGN_PARAGRAPH.LEFT
    f.line_spacing = Pt(15)

    toc = mk("Tocx")
    f = toc.paragraph_format
    f.first_line_indent = Cm(0)
    f.alignment = WD_ALIGN_PARAGRAPH.LEFT
    f.line_spacing = Pt(18.5)
    f.tab_stops.add_tab_stop(TEXT_W, WD_TAB_ALIGNMENT.RIGHT, WD_TAB_LEADER.DOTS)


def setup_section(sec, number_footer=True):
    sec.page_width = Cm(21.0)
    sec.page_height = Cm(29.7)
    sec.left_margin = Cm(3.0)
    sec.right_margin = Cm(1.0)
    sec.top_margin = Cm(2.0)
    sec.bottom_margin = Cm(2.0)
    sec.different_first_page_header_footer = True
    # первый футер (страница с заголовком) – пустой
    sec.first_page_footer.is_linked_to_previous = False
    fp = sec.first_page_footer.paragraphs[0]
    fp.text = ""
    foot = sec.footer
    foot.is_linked_to_previous = False
    p = foot.paragraphs[0]
    p.text = ""
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.first_line_indent = Cm(0)
    if number_footer:
        r = p.add_run()
        r.font.name = "Times New Roman"
        r.font.size = Pt(14)
        fld = OxmlElement("w:fldSimple")
        fld.set(qn("w:instr"), "PAGE")
        r._r.addnext(fld)


def para(doc, text, style=None, align=None, indent=None, bold=None, size=None,
         space_before=None, space_after=None, line=None):
    p = doc.add_paragraph(style=style)
    add_runs(p, text, size=size, bold=bold)
    if align is not None:
        p.alignment = align
    if indent is not None:
        p.paragraph_format.first_line_indent = indent
    if space_before is not None:
        p.paragraph_format.space_before = space_before
    if space_after is not None:
        p.paragraph_format.space_after = space_after
    if line is not None:
        p.paragraph_format.line_spacing = line
    return p


def add_table(doc, cap, headers, rows, widths):
    para(doc, cap, style="Capx")
    t = doc.add_table(rows=1 + len(rows), cols=len(headers))
    t.style = "Table Grid"
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    t.autofit = False
    for j, w in enumerate(widths):
        t.columns[j].width = Cm(17.0 * w)
    data = [headers] + rows
    for i, row in enumerate(data):
        for j, cell_text in enumerate(row):
            c = t.cell(i, j)
            c.width = Cm(17.0 * widths[j])
            p = c.paragraphs[0]
            p.style = doc.styles["Cellx"]
            add_runs(p, cell_text, size=Pt(12), bold=(i == 0))
    # пустой абзац-отступ после таблицы
    sp = doc.add_paragraph()
    sp.paragraph_format.space_after = Pt(0)
    sp.paragraph_format.line_spacing = Pt(6)
    sp.paragraph_format.first_line_indent = Cm(0)
    r = sp.add_run("")
    r.font.size = Pt(6)


def add_formula(doc, f, num):
    p = doc.add_paragraph(style="Formulax")
    p.add_run("\t")
    add_runs(p, f)
    p.add_run("\t(" + num + ")")


def add_fig(doc, path, cap, width_cm):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.first_line_indent = Cm(0)
    p.paragraph_format.keep_with_next = True
    p.add_run().add_picture(os.path.join(ROOT, path), width=Cm(width_cm))
    para(doc, cap, style="FCapx")


def add_blocks(doc, blocks):
    for b in blocks:
        k = b[0]
        if k == "h1":
            para(doc, b[1], style="H1x")
        elif k == "h2":
            para(doc, b[1], style="H2x")
        elif k == "p":
            para(doc, b[1])
        elif k == "list":
            for it in b[1]:
                para(doc, "– " + it)
        elif k == "f":
            add_formula(doc, b[1], b[2])
        elif k == "where":
            for ln in b[1]:
                para(doc, ln, style="Wherex")
        elif k == "tbl":
            add_table(doc, b[1], b[2], b[3], b[4])
        elif k == "fig":
            add_fig(doc, b[1], b[2], b[3])
        elif k == "ref":
            para(doc, b[1], style="Refx")


def add_title(doc):
    for i, ln in enumerate(TITLE_LINES):
        para(doc, ln, align=WD_ALIGN_PARAGRAPH.CENTER, indent=Cm(0),
             bold=(i in (0, 2)), line=Pt(19))
    para(doc, "", indent=Cm(0), line=Pt(14))
    para(doc, SPECIALITY, align=WD_ALIGN_PARAGRAPH.CENTER, indent=Cm(0),
         bold=True, line=Pt(19))
    para(doc, "", indent=Cm(0), line=Pt(34))
    para(doc, DOC_KIND, align=WD_ALIGN_PARAGRAPH.CENTER, indent=Cm(0),
         bold=True, size=Pt(16), line=Pt(22))
    para(doc, "", indent=Cm(0), line=Pt(12))
    para(doc, DISCIPLINE, align=WD_ALIGN_PARAGRAPH.CENTER, indent=Cm(0), line=Pt(19))
    para(doc, "", indent=Cm(0), line=Pt(10))
    para(doc, THEME, align=WD_ALIGN_PARAGRAPH.CENTER, indent=Cm(0), bold=True, line=Pt(19))
    para(doc, "", indent=Cm(0), line=Pt(30))
    para(doc, "Обучающийся ______________________________    группа ____________",
         indent=Cm(0), line=Pt(22))
    para(doc, "(фамилия, инициалы)", align=WD_ALIGN_PARAGRAPH.CENTER, indent=Cm(0),
         size=Pt(11), line=Pt(14))
    para(doc, "", indent=Cm(0), line=Pt(8))
    para(doc, "Преподаватель  Аксак Дарья Ивановна", indent=Cm(0), line=Pt(22))
    para(doc, "(фамилия, имя, отчество)", align=WD_ALIGN_PARAGRAPH.CENTER, indent=Cm(0),
         size=Pt(11), line=Pt(14))
    para(doc, "", indent=Cm(0), line=Pt(8))
    para(doc, "Дата защиты _______________________    оценка ___________________",
         indent=Cm(0), line=Pt(22))
    para(doc, "", indent=Cm(0), line=Pt(46))
    para(doc, CITY_YEAR[0], align=WD_ALIGN_PARAGRAPH.CENTER, indent=Cm(0), line=Pt(19))
    para(doc, CITY_YEAR[1], align=WD_ALIGN_PARAGRAPH.CENTER, indent=Cm(0), line=Pt(19))


def toc_entries():
    out = []
    for blocks in (INTRO, SECTION1, SECTION2, SECTION3, SECTION4, CONCLUSION, REFERENCES):
        for b in blocks:
            if b[0] == "h1":
                out.append((b[1], 0))
            elif b[0] == "h2":
                out.append((b[1], 1))
    return out


def add_toc(doc):
    para(doc, "СОДЕРЖАНИЕ", style="H1x")
    entries = toc_entries()
    first_p = None
    last_p = None
    for title, lvl in entries:
        p = doc.add_paragraph(style="Tocx")
        if lvl == 1:
            p.paragraph_format.left_indent = Cm(1.25)
        add_runs(p, title, bold=(lvl == 0))
        p.add_run("\t" + str(HP.get(title, "")))
        if first_p is None:
            first_p = p
        last_p = p
    # оборачиваем в поле TOC: Word обновит номера при открытии
    begin = OxmlElement("w:r")
    fc = OxmlElement("w:fldChar")
    fc.set(qn("w:fldCharType"), "begin")
    begin.append(fc)
    instr = OxmlElement("w:r")
    it = OxmlElement("w:instrText")
    it.set(qn("xml:space"), "preserve")
    it.text = ' TOC \\o "1-2" \\z \\u '
    instr.append(it)
    sep = OxmlElement("w:r")
    fc2 = OxmlElement("w:fldChar")
    fc2.set(qn("w:fldCharType"), "separate")
    sep.append(fc2)
    first_p._p.insert(0, sep)
    first_p._p.insert(0, instr)
    first_p._p.insert(0, begin)
    end = OxmlElement("w:r")
    fc3 = OxmlElement("w:fldChar")
    fc3.set(qn("w:fldCharType"), "end")
    end.append(fc3)
    last_p._p.append(end)
    # обновление полей при открытии
    settings = doc.settings.element
    uf = OxmlElement("w:updateFields")
    uf.set(qn("w:val"), "true")
    settings.append(uf)


def main():
    doc = Document()
    setup_styles(doc)
    setup_section(doc.sections[0], number_footer=False)  # титул
    add_title(doc)

    parts = [("toc", None), (None, INTRO), (None, SECTION1), (None, SECTION2),
             (None, SECTION3), (None, SECTION4), (None, CONCLUSION), (None, REFERENCES)]
    for kind, blocks in parts:
        sec = doc.add_section(WD_SECTION_START.NEW_PAGE)
        setup_section(sec, number_footer=True)
        if kind == "toc":
            add_toc(doc)
        else:
            add_blocks(doc, blocks)

    out = os.path.join(ROOT, "Курсовой_проект_Рекультивация_земель.docx")
    doc.save(out)
    print("DOCX:", out)


if __name__ == "__main__":
    main()
