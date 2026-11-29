# -*- coding: utf-8 -*-
"""Генерация рисунков курсового проекта (matplotlib)."""
import os
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import Polygon, Circle, FancyArrowPatch
import numpy as np

OUT = os.path.join(os.path.dirname(__file__), "fig")
os.makedirs(OUT, exist_ok=True)

plt.rcParams.update({
    "font.family": "DejaVu Sans",
    "font.size": 9,
    "axes.linewidth": 0.8,
    "figure.dpi": 200,
})

GRAY = "#d9d9d9"
EDGE = "#333333"


def fig1_1():
    """Поперечный профиль полосы отвода 40 м с буртами и траншеей."""
    fig, ax = plt.subplots(figsize=(7.6, 3.4))
    # исходная поверхность и снятый слой
    ax.plot([0, 40], [0, 0], color=EDGE, lw=0.8, ls=(0, (6, 3)))
    ax.plot([0, 40], [-0.4, -0.4], color=EDGE, lw=1.2)
    ax.text(39.7, 0.25, "исходная поверхность", ha="right", fontsize=8, color="#555555")
    ax.annotate("снятый слой 0,4 м", xy=(16.2, -0.2), xytext=(15.2, -1.5),
                fontsize=8, ha="center",
                arrowprops=dict(arrowstyle="->", lw=0.7))
    # траншея
    trench = Polygon([(18, -0.4), (19, -2.4), (21, -2.4), (22, -0.4)],
                     closed=True, facecolor="white", edgecolor=EDGE, lw=1.2)
    ax.add_patch(trench)
    pipe = Circle((20, -1.85), 0.5, facecolor=GRAY, edgecolor=EDGE, lw=1.0)
    ax.add_patch(pipe)
    ax.text(20, -3.15, "траншея\nтрубопровода", ha="center", fontsize=8)
    # бурты
    for x0, label in [(0.5, "Бурт ПСП № 1\n(600 м)"), (25.5, "Бурт ПСП № 2\n(600 м)")]:
        b = Polygon([(x0, -0.4), (x0 + 6, 3.6), (x0 + 8, 3.6), (x0 + 14, -0.4)],
                    closed=True, facecolor=GRAY, edgecolor=EDGE, lw=1.2, hatch="///")
        ax.add_patch(b)
        ax.text(x0 + 7, 1.2, label, ha="center", fontsize=8)
    # проезды
    ax.text(16.2, -0.95, "проезд", ha="center", fontsize=7.5, rotation=90)
    ax.text(23.8, -0.95, "проезд", ha="center", fontsize=7.5, rotation=90)
    # размер высоты бурта
    ax.annotate("", xy=(0.1, 3.6), xytext=(0.1, -0.4),
                arrowprops=dict(arrowstyle="<->", lw=0.8))
    ax.text(-0.4, 1.6, "H = 4 м", rotation=90, va="center", ha="right", fontsize=8)
    # размер ширины полосы отвода
    ax.annotate("", xy=(0, -4.3), xytext=(40, -4.3),
                arrowprops=dict(arrowstyle="<->", lw=0.8))
    ax.text(20, -4.05, "полоса отвода 40 м", ha="center", fontsize=8.5)
    ax.text(20, 4.35, "ПСП – плодородный слой почвы; откосы буртов 1:1,5",
            ha="center", fontsize=8, color="#444444")
    ax.set_xlim(-2.5, 41.5)
    ax.set_ylim(-5.0, 4.9)
    ax.set_aspect("equal")
    ax.axis("off")
    fig.tight_layout()
    fig.savefig(os.path.join(OUT, "fig1_1.png"), bbox_inches="tight")
    plt.close(fig)


def fig3_1():
    """Расчётный профиль бурта."""
    fig, ax = plt.subplots(figsize=(7.0, 3.2))
    pts = [(0, 0), (6, 4), (8, 4), (14, 0)]
    b = Polygon(pts, closed=True, facecolor=GRAY, edgecolor=EDGE, lw=1.3, hatch="///")
    ax.add_patch(b)
    ax.plot([-1.5, 15.5], [0, 0], color=EDGE, lw=1.0)
    # размеры
    ax.annotate("", xy=(6, 4.5), xytext=(8, 4.5), arrowprops=dict(arrowstyle="<->", lw=0.8))
    ax.text(7, 4.75, "a = 2 м", ha="center", fontsize=9)
    ax.annotate("", xy=(0, -0.7), xytext=(14, -0.7), arrowprops=dict(arrowstyle="<->", lw=0.8))
    ax.text(7, -1.15, "b = a + 2·m·H = 14 м", ha="center", fontsize=9)
    ax.annotate("", xy=(-0.8, 0), xytext=(-0.8, 4), arrowprops=dict(arrowstyle="<->", lw=0.8))
    ax.text(-1.15, 2, "H = 4 м", rotation=90, va="center", ha="right", fontsize=9)
    ax.text(2.1, 1.7, "1:1,5", rotation=33.7, fontsize=8.5, ha="center")
    ax.text(11.9, 1.7, "1:1,5", rotation=-33.7, fontsize=8.5, ha="center")
    ax.text(7, 1.9, "A = 32 м²\nL бурта = 600 м\nV = 19 200 м³", ha="center", fontsize=9)
    ax.set_xlim(-3.2, 16.2)
    ax.set_ylim(-1.8, 5.4)
    ax.set_aspect("equal")
    ax.axis("off")
    fig.tight_layout()
    fig.savefig(os.path.join(OUT, "fig3_1.png"), bbox_inches="tight")
    plt.close(fig)


def fig3_2():
    """Потребность в семенах от посевной годности."""
    fig, ax = plt.subplots(figsize=(7.0, 3.4))
    pg = np.linspace(70, 100, 200)
    m = 240.0 * 100.0 / pg
    ax.plot(pg, m, color=EDGE, lw=1.6)
    ax.axhline(240, color="#888888", lw=0.7, ls="--")
    ax.text(70.4, 242, "240 кг при ПГ = 100 %", fontsize=8, color="#555555")
    ax.plot([88], [273], "o", color=EDGE, ms=6)
    ax.annotate("принято: ПГ ≈ 88 %,\n273 кг на 8 га", xy=(88, 273), xytext=(90.5, 300),
                fontsize=8.5, arrowprops=dict(arrowstyle="->", lw=0.8))
    ax.plot([88], [302], "s", color=EDGE, ms=5)
    ax.annotate("закупка с запасом 10 % – 302 кг", xy=(88, 302), xytext=(74, 322),
                fontsize=8.5, arrowprops=dict(arrowstyle="->", lw=0.8))
    ax.set_xlabel("Посевная годность партии ПГ, %")
    ax.set_ylabel("Потребность в семенах на 8 га, кг")
    ax.set_xlim(70, 100)
    ax.set_ylim(230, 350)
    ax.grid(True, lw=0.4, color="#cccccc")
    fig.tight_layout()
    fig.savefig(os.path.join(OUT, "fig3_2.png"), bbox_inches="tight")
    plt.close(fig)


def fig3_3():
    """Календарный график (Гант)."""
    tasks = [
        ("Подготовительные работы", 1, 2, False),
        ("Снятие слоя и буртование", 3, 21, False),
        ("Нанесение плодородного слоя", 24, 21, False),
        ("Финишная планировка", 45, 4, False),
        ("Биологический этап", 49, 6, False),
        ("Уход и мониторинг (3 года)", 55, 65, True),
    ]
    fig, ax = plt.subplots(figsize=(7.6, 3.2))
    ylabels = []
    for i, (name, start, dur, light) in enumerate(tasks):
        y = len(tasks) - i
        ax.barh(y, dur, left=start, height=0.55,
                facecolor="white" if light else GRAY,
                edgecolor=EDGE, lw=1.0, hatch="..." if light else None)
        ax.text(start + dur + 1.2, y, f"{dur} дн." if not light else "сезоны",
                va="center", fontsize=8)
        ylabels.append((y, name))
    ax.set_yticks([y for y, _ in ylabels])
    ax.set_yticklabels([n for _, n in ylabels], fontsize=8.5)
    ax.set_xlabel("Рабочие дни от начала рекультивации")
    ax.set_xlim(0, 128)
    ax.set_ylim(0.3, len(tasks) + 0.8)
    ax.grid(True, axis="x", lw=0.4, color="#cccccc")
    ax.tick_params(axis="x", labelsize=8)
    for s in ("top", "right"):
        ax.spines[s].set_visible(False)
    fig.tight_layout()
    fig.savefig(os.path.join(OUT, "fig3_3.png"), bbox_inches="tight")
    plt.close(fig)


if __name__ == "__main__":
    fig1_1()
    fig3_1()
    fig3_2()
    fig3_3()
    print("figures done:", os.listdir(OUT))
