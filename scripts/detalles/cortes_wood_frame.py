"""Encuentros típicos de wood frame en 2D. Medidas en cm, a escala dentro de cada dibujo.

Uso: python3 scripts/detalles/cortes_wood_frame.py [carpeta de salida]
"""
import math, os, sys
from corte_base import V, SVG

WPAT = '''<pattern id="{k}-ter" width="18" height="18" patternUnits="userSpaceOnUse"><rect width="18" height="18" fill="#d9c8a9"/><path d="M2 6l5 5M10 2l4 4M9 13l5 3" stroke="#a8926b" stroke-width="1"/></pattern><pattern id="{k}-osb" width="12" height="9" patternUnits="userSpaceOnUse"><rect width="12" height="9" fill="#dcb67a"/><path d="M1 3l4-2M7 4l4 1M3 7l4 1" stroke="#a47a3c" stroke-width="1"/></pattern>'''
SECO, IMP, VETA = "#f0d9ae", "#bccb96", "#c9a25e"
BORDE, IMPB = "#7a5a2a", "#5d6f35"
AGUA, VAPOR = "#0891b2", "#dc2626"


class W(V):
    """Corte con origen (ox, oy) y escala en px por cm; el eje y baja."""
    def __init__(s, k, w, h, t, ox, oy, e):
        super().__init__(k, w, h, t); s.ox, s.oy, s.e = ox, oy, e
    def p(s, x, y): return s.ox + x * s.e, s.oy + y * s.e
    def poly(s, pts, f, st="#666", sw=.8): s.P([s.p(*q) for q in pts], f, st, sw)
    def r(s, x, y, w, h, f, st="#666", sw=.8): s.poly([(x, y), (x + w, y), (x + w, y + h), (x, y + h)], f, st, sw)
    def line(s, pts, st="#333", sw=1.4, dash=""):
        d = "M" + "L".join(f"{a:.1f} {b:.1f}" for a, b in (s.p(*q) for q in pts))
        s.P(d, "none", st, sw, f'stroke-linejoin="round" stroke-dasharray="{dash}"' if dash else 'stroke-linejoin="round"')
    def mad(s, x, y, w, h, imp=False, x_=True):
        """Pieza de madera cortada: cruz si es continua, una diagonal si es taco."""
        s.r(x, y, w, h, IMP if imp else SECO, IMPB if imp else BORDE, 1.1)
        c = IMPB if imp else BORDE
        s.line([(x, y), (x + w, y + h)], c, .7)
        if x_: s.line([(x + w, y), (x, y + h)], c, .7)
    def larga(s, x, y, w, h, vert=True, f=SECO):
        """Pieza de madera vista a lo largo."""
        s.r(x, y, w, h, f, BORDE, 1)
        n = 3
        for i in range(1, n + 1):
            if vert: s.line([(x + w * i / (n + 1), y + .3), (x + w * i / (n + 1), y + h - .3)], VETA, .6)
            else: s.line([(x + .3, y + h * i / (n + 1)), (x + w - .3, y + h * i / (n + 1))], VETA, .6)
    def corte_h(s, x0, x1, y, arriba=True):
        """Línea de corte horizontal que tapa lo que sobra."""
        (a, b), (c, _) = s.p(x0, y), s.p(x1, y); m = (a + c) / 2; d = -40 if arriba else 40
        z = f"M{a:.1f} {b:.1f}H{m-14:.1f}l8 -9 12 18 8 -9H{c:.1f}"
        s.P(z + f"V{b+d:.1f}H{a:.1f}Z", "#fff", "none", 0); s.P(z, "none", "#555", 1)
    def corte_v(s, y0, y1, x, der=True):
        (a, b), (_, c) = s.p(x, y0), s.p(x, y1); m = (b + c) / 2; d = 40 if der else -40
        z = f"M{a:.1f} {b:.1f}V{m-14:.1f}l-9 8 18 12 -9 8V{c:.1f}"
        s.P(z + f"H{a+d:.1f}V{b:.1f}Z", "#fff", "none", 0); s.P(z, "none", "#555", 1)
    def lab(s, lado, ty, q, *t, x=None):
        px, py = s.p(*q); izq = lado == "l"
        x = x if x is not None else (178 if izq else s.w - 178)
        g = 1 if izq else -1
        s.P(f"M{x+2*g} {ty-3.5}H{x+9*g}L{px:.1f} {py:.1f}", "none", "#777", .8)
        s.C(round(px, 1), round(py, 1), 2.1, "#ea580c")
        for i, a in enumerate(t): s.T(x, ty + i * 12.5, a, "end" if izq else "start")
    def cota_v(s, x, y0, y1, *t, izq=True):
        (a, b), (_, c) = s.p(x, y0), s.p(x, y1)
        s.P(f"M{a:.1f} {b:.1f}V{c:.1f}M{a-4:.1f} {b:.1f}h8M{a-4:.1f} {c:.1f}h8", "none", "#555", 1)
        for i, q in enumerate(t): s.T(round(a + (-7 if izq else 7), 1), round((b + c) / 2 + 4 + 12 * (i - (len(t) - 1) / 2), 1), q, "end" if izq else "start", "dim")
    def cota_h(s, x0, x1, y, t):
        (a, b), (c, _) = s.p(x0, y), s.p(x1, y); s.D(round(a, 1), round(c, 1), round(b, 1), t)
    def save(s, n):
        super().save(n)
        SVG[n] = SVG[n].replace("<defs>", "<defs>" + WPAT.replace("{k}", s.k))


# Muro en corte vertical, exterior a la izquierda. x = 0 es la cara exterior del montante.
def muro(v, y0, y1, osb=None, barrera=None, lana=True, siding=None, yeso=None, vapor=True, montante=False):
    """Capas del muro entre y0 (arriba) e y1 (abajo); cada capa puede tener su propio tramo."""
    a, b = osb or (y0, y1)
    if montante: v.larga(0, y0, 9, y1 - y0)
    elif lana: v.r(0, y0, 9, y1 - y0, "@lana", "#b9962f", .6)
    v.r(-1.1, a, 1.1, b - a, "@osb", "#8a6428")
    c, d = barrera or (a, b)
    v.line([(-1.45, c), (-1.45, d)], AGUA, 2.2)
    if siding: siding_(v, *siding)
    if vapor: v.line([(9.3, y0), (9.3, y1)], VAPOR, 1.6, "6 3")
    e, f = yeso or (y0, y1)
    v.r(9.6, e, 1.25, f - e, "#f7f7f4", "#888")


def siding_(v, y0, y1, liston=None):
    """Listón de 2 cm y tablas solapadas de 17 cm a la vista, dibujadas de abajo hacia arriba."""
    a, b = liston or (y0, y1)
    v.larga(-3.8, a, 2, b - a, f="#e6cf9f")
    y = y1
    while y > y0 + .5:
        t = max(y0, y - 19)
        q = (y - t) / 19
        v.poly([(-4.7, y), (-5.7, y), (-5.7 + q, t), (-4.7 + .8 * q, t)], "#d5dade", "#5f6b76", .9)
        y -= 17


def exterior(v, xe, xi, y):
    v.T(*[round(q, 1) for q in v.p(xe, y)], "EXTERIOR", c="dim"); v.T(*[round(q, 1) for q in v.p(xi, y)], "INTERIOR", c="dim")


# 1 — Platea, solera y muro ----------------------------------------------------------------------------------------
v = W("wb", 720, 540, "Corte del encuentro entre platea, solera impregnada y muro de wood frame", 325, 292, 7)
v.r(-22, 20, 52, 13, "@ter", "none", 0); v.r(-22, 20.5, 22, 12.5, "@ter", "none", 0)
v.poly([(0, 0), (30, 0), (30, 12), (17, 12), (13, 30), (0, 30)], "@ha", "#70757b", 1)
v.poly([(13.6, 30), (17.4, 12.4), (30, 12.4), (30, 33), (0, 33), (0, 30.3)], "@ter", "none", 0)
v.line([(-.2, 30.3), (13.3, 30.3), (17.3, 12.3), (30, 12.3)], "#1d4ed8", 2)
v.line([(3, 3), (30, 3)], "#1f2937", 1.6); v.line([(3, 3), (3, 26), (10.5, 26), (10.5, 3)], "#1f2937", 1.4)
for q in [(4, 4), (9.6, 4), (4, 25), (9.6, 25), (18, 3.7), (25, 3.7)]: v.C(*[round(z, 1) for z in v.p(*q)], 2.3)
v.poly([(-14, 11.2), (-.5, 9.8), (-.5, 17), (-14, 17)], "@con", "#888"); v.line([(-.25, 9.6), (-.25, 17)], "#333", 2.6)
v.poly([(-22, 20), (-14, 20), (-14, 17), (0, 17), (0, 33), (-22, 33)], "@ter", "none", 0); v.line([(-22, 20), (-14, 20)], "#8a7a5c", 1.4)
v.line([(0, -.15), (9, -.15)], "#111", 3)
muro(v, -34, -4.9, osb=(-34, .0), barrera=(-34, -7.5), siding=(-34, -1.5, (-34, -2.2)), yeso=(-34, -2.6))
v.mad(0, -4.8, 9, 4.5, imp=True)
v.line([(9.3, -5), (9.3, -.8)], VAPOR, 1.6, "6 3")
v.line([(-1.3, -7), (-1.3, 1.3), (-3.1, 2.3)], "#475569", 2.4)
v.line([(-1.45, -7.6), (-1.85, -6.6), (-1.85, -.4)], AGUA, 2.2)
v.line([(-3.8, -2), (-1.9, -2)], "#475569", 2, "2 2")
v.r(4.1, -6.6, .9, 15, "#94a3b8", "#334155", .9); v.r(3, -5.1, 3.1, .35, "#475569", "#334155", .8); v.r(3.5, -6.1, 2.1, 1, "#64748b", "#334155", .8)
v.r(3.6, 0, .5, 8.8, "#e8c37a", "none", 0); v.r(5, 0, .5, 8.8, "#e8c37a", "none", 0)
v.r(11, -.35, 19, .35, "#94a3b8", "none", 0); v.r(11.6, -1.45, 18.4, 1.1, "#c89b62", "#7d5a2c"); v.r(10.85, -8.5, 1.3, 7, "#c89b62", "#7d5a2c")
v.corte_h(-8, 13, -34); v.corte_v(-2.5, 34, 30)
v.P(f"M{v.p(-22,0)[0]} {v.p(0,33)[1]}H{v.p(30,0)[0]}", "none", "#a8926b", .8)
exterior(v, -15, 22, -36.5)
v.lab("l", 70, (-5.1, -29), "Siding o placa cementicia"); v.lab("l", 98, (-2.8, -25), "Cámara ventilada con", "listones de 2 cm")
v.lab("l", 140, (-1.45, -20), "Barrera de agua y viento,", "monta por fuera de la babeta"); v.lab("l", 182, (-.6, -15), "Placa OSB estructural", "11,1 mm")
v.lab("l", 224, (-2.8, -2), "Malla contra insectos"); v.lab("l", 250, (-2.7, 1.9), "Babeta con goterón")
v.lab("l", 290, (-6, 10.6), "Vereda con pendiente", "y junta sellada")
R = 548
v.lab("r", 70, (5, -29), "Lana de vidrio 90 mm,", "entre montantes c/40 cm", x=R); v.lab("r", 110, (9.3, -24), "Barrera de vapor", "(lado interior)", x=R)
v.lab("r", 150, (10.2, -19), "Placa de yeso 12,5 mm,", "separada 1 cm del piso", x=R); v.lab("r", 192, (5, -4.95), "Anclaje con arandela", "y tuerca, según cálculo", x=R)
v.lab("r", 234, (7.8, -2.6), "Solera impregnada", "CCA o CCB, 10 kg/m³", x=R); v.lab("r", 268, (24, -.9), "Piso con manta", x=R)
v.lab("r", 300, (8.4, -.15), "Banda aislante bajo solera", x=R); v.lab("r", 330, (22, 8), "Platea de H°A°", "según cálculo", x=R); v.lab("r", 378, (24, 12.3), "Film polietileno 200 µm", x=R)
v.lab("r", 404, (24, 20), "Suelo compactado", x=R)
v.cota_v(-17, 0, 20, "≥ 20 cm", "al terreno"); v.cota_v(-11.5, 0, 11, "≥ 5 cm")
v.line([(-18, 0), (-1, 0)], "#999", .7, "3 3")
v.save("WF-BAS")


# Planta: exterior arriba; y = 0 es la cara exterior del montante ---------------------------------------------------
def tornillo(v, x0, y0, x1, y1): v.line([(x0, y0), (x1, y1)], "#111", 1.6)


# 2 — Esquina exterior en planta
v = W("we", 720, 460, "Planta de una esquina exterior de wood frame", 235, 118, 6.4)
LX, LY = 46, 46
def ele(a, b, f, st="#666", sw=.8): v.poly([(LX, -b), (-b, -b), (-b, LY), (-a, LY), (-a, -a), (LX, -a)], f, st, sw)
v.r(0, 0, LX, 9, "@lana", "#b9962f", .6); v.r(0, 9, 9, LY - 9, "@lana", "#b9962f", .6)
ele(0, 1.1, "@osb", "#8a6428"); v.line([(LX, -1.45), (-1.45, -1.45), (-1.45, LY)], AGUA, 2.2)
ele(3.5, 4.5, "#d5dade", "#5f6b76")
for x in (0, 37.75): v.r(x, -3.5, 4.5, 2, "#e6cf9f", BORDE, .8)
for y in (0, 37.75): v.r(-3.5, y, 2, 4.5, "#e6cf9f", BORDE, .8)
v.poly([(-5.1, -5.1), (3.5, -5.1), (3.5, -4.5), (-4.5, -4.5), (-4.5, 3.5), (-5.1, 3.5)], "#475569", "#334155", .8)
v.mad(0, 0, 4.5, 9); v.mad(4.5, 4.5, 9, 4.5); v.mad(37.75, 0, 4.5, 9)
v.mad(0, 9, 9, 4.5); v.mad(0, 37.75, 9, 4.5)
tornillo(v, 6.9, 12.8, 6.9, 6.6); tornillo(v, .8, 5.7, 7.8, 5.7)
v.line([(LX, 9.3), (9.3, 9.3), (9.3, LY)], VAPOR, 1.6, "6 3")
v.r(9.6, 9.6, LX - 9.6, 1.25, "#f7f7f4", "#888"); v.r(9.6, 10.85, 1.25, LY - 10.85, "#f7f7f4", "#888")
v.corte_v(-7, 12.5, LX); v.corte_h(-7, 12.5, LY, arriba=False)
v.T(360, 24, "EXTERIOR", c="dim"); v.T(430, 340, "INTERIOR", c="dim")
v.lab("l", 58, (-4.8, -4.8), "Esquinero"); v.lab("l", 92, (-4, 16), "Revestimiento sobre", "listones"); v.lab("l", 200, (-1.45, 22), "Barrera de agua y viento:", "dobla la esquina, solape", "de 30 cm o más")
v.lab("l", 262, (-.55, 27), "Placa OSB estructural"); v.lab("l", 300, (4.5, 11.8), "Primer montante del", "segundo muro"); v.lab("l", 350, (5, 31), "Lana de vidrio 90 mm")
v.lab("r", 66, (2.3, 2.5), "Montante de esquina", x=558); v.lab("r", 96, (6.8, 2.2), "Hueco relleno con lana antes", "de cerrar con la placa", x=558); v.lab("r", 138, (11.5, 6.8), "Montante girado: da apoyo", "a la placa de yeso", x=558)
v.lab("r", 208, (32, 9.3), "Barrera de vapor", x=558); v.lab("r", 236, (28, 10.3), "Placa de yeso 12,5 mm", x=558)
v.lab("r", 264, (6.9, 9.6), "Clavos entre montantes,", "según cálculo", x=558)
v.cota_h(0, 40, -12.5, "40 cm al eje del montante")
v.save("WF-ESQ")

# 3 — Tabique interior contra muro exterior, en planta
v = W("wt", 720, 470, "Planta del encuentro de un tabique interior con un muro exterior de wood frame", 235, 108, 6.2)
LX = 42
v.r(0, 0, LX, 9, "@lana", "#b9962f", .6)
v.r(0, -1.1, LX, 1.1, "@osb", "#8a6428"); v.line([(0, -1.45), (LX, -1.45)], AGUA, 2.2)
for x in (1, 36.5): v.r(x, -3.5, 4.5, 2, "#e6cf9f", BORDE, .8); v.mad(x, 0, 4.5, 9)
v.r(0, -4.5, LX, 1, "#d5dade", "#5f6b76")
v.mad(14, 4.5, 14, 4.5)
v.r(16.5, 9.6, 9, 36, "#fbe9a6", "none", 0); v.r(16.5, 9.6, 9, 36, "@lana", "#b9962f", .6)
v.mad(16.5, 9.6, 9, 4.5); v.mad(16.5, 41, 9, 4.5)
v.line([(0, 9.3), (LX, 9.3)], VAPOR, 1.8, "6 3")
v.r(0, 9.6, 15.1, 1.25, "#f7f7f4", "#888"); v.r(26.9, 9.6, LX - 26.9, 1.25, "#f7f7f4", "#888")
for x in (15.15, 25.6): v.r(x, 9.6, 1.25, 38, "#f7f7f4", "#888")
tornillo(v, 21, 13.2, 21, 5.6)
for x in (14.6, 27.4): tornillo(v, x, 10.8, x, 6.6)
v.corte_v(-6, 12.3, 0, der=False); v.corte_v(-6, 12.3, LX); v.corte_h(13.5, 28.5, 47.4, arriba=False)
v.T(365, 40, "EXTERIOR", c="dim"); v.T(280, 330, "INTERIOR", c="dim"); v.T(452, 330, "INTERIOR", c="dim")
v.lab("l", 70, (6, -4), "Revestimiento sobre listones"); v.lab("l", 100, (8, -1.45), "Barrera de agua y viento"); v.lab("l", 130, (8, -.55), "Placa OSB estructural")
v.lab("l", 160, (8.5, 5), "Lana de vidrio 90 mm"); v.lab("l", 196, (10.5, 9.3), "Barrera de vapor continua:", "pasa por detrás del tabique"); v.lab("l", 246, (4, 10.3), "Placa de yeso 12,5 mm")
v.lab("r", 70, (39, 3), "Montante del muro exterior", x=R); v.lab("r", 110, (26, 6.7), "Tirante 2×6 de plano:", "respaldo para el tabique", "y las dos placas", x=R)
v.lab("r", 176, (21, 12.7), "Fijación del tabique", "al respaldo", x=R); v.lab("r", 222, (23.5, 12.8), "Primer montante del", "tabique", x=R)
v.lab("r", 270, (21, 28), "Lana, por aislación", "acústica", x=R)
v.save("WF-TAB")

# 4 — Bastidor con ventana, en vista
v = W("wp", 720, 470, "Vista de un bastidor de wood frame con vano de ventana", 160, 62, 1.42)
H, L_ = 244, 282.25
def pz(x, y, w, h, f=SECO): v.r(x, y, w, h, f, BORDE, .9)
pz(0, 0, L_, 4.5); pz(0, 4.5, L_, 4.5); pz(0, H - 4.5, L_, 4.5, IMP)
x0, x1 = 64, 184  # vano libre
T, B = 9, H - 4.5
for x in (0, 37.75, 197.75, 237.75, L_ - 4.5): pz(x, T, 4.5, B - T)
for x in (x0 - 9, x1 + 4.5): pz(x, T, 4.5, B - T, "#e3bd7c")
yd, hd, ya = 40, 19, 169  # base del dintel arriba, alto y alféizar
for x in (x0 - 4.5, x1): pz(x, yd + hd, 4.5, B - yd - hd, "#f7e8c9")
pz(x0 - 4.5, yd, x1 - x0 + 9, hd, "#d9a55a")
for x in (77.75, 117.75, 157.75): pz(x, T, 4.5, yd - T); pz(x, ya + 4.5, 4.5, B - ya - 4.5)
pz(x0, ya, x1 - x0, 4.5)
v.T(*v.p(124, 112), "VANO", c="dim")
v.r(200, 0, 82.25, H, "@osb", "#8a6428", 1)
for y in range(3, H, 15):
    for x in (201.3, 280): v.C(*[round(q, 1) for q in v.p(x, y)], 1.1)
for x in range(216, 280, 15):
    for y in (2.2, H - 2.2): v.C(*[round(q, 1) for q in v.p(x, y)], 1.1)
for y in range(18, H - 8, 30): v.C(*[round(q, 1) for q in v.p(240, y)], 1.1)
v.line([(237.75, 9), (237.75, B)], BORDE, .7, "4 3"); v.line([(242.25, 9), (242.25, B)], BORDE, .7, "4 3")
for x in (3, x0 - 6, x1 + 7, 279):
    a, b = v.p(x, H); v.P(f"M{a:.1f} {b-14:.1f}V{b+13:.1f}M{a-4:.1f} {b-7:.1f}h8", "none", "#334155", 2)
v.r(-6, H, L_ + 12, 11, "@ha", "#70757b")
X = 146
v.lab("l", 62, (12, 2.2), "Doble solera superior:", "con las juntas desfasadas", x=X); v.lab("l", 122, (40, 60), "Montante", x=X); v.lab("l", 156, (x0 - 6.8, 78), "Montante entero, al", "costado del vano", x=X)
v.lab("l", 200, (x0 - 2.3, 100), "Montante corto:", "sostiene el dintel", x=X); v.lab("l", 262, (76, ya + 2.2), "Solera del vano", x=X); v.lab("l", 310, (82, 205), "Montante de relleno,", "misma modulación", x=X); v.lab("l", 372, (14, H - 2.2), "Solera inferior", "impregnada", x=X)
X = 588
v.lab("r", 90, (150, yd + 9), "Dintel, según cálculo", x=X); v.lab("r", 150, (270, 72), "Placa OSB:", "rigidiza el muro", x=X); v.lab("r", 206, (280, 108), "Clavos en el borde:", "cada 15 cm máx.", x=X); v.lab("r", 262, (240, 138), "Clavos en el medio:", "cada 30 cm máx.", x=X)
v.lab("r", 372, (279, H - 3), "Anclajes en extremos", "y al lado de vanos", x=X); v.lab("r", 420, (250, H + 6), "Platea", x=X)
v.cota_h(40, 80, H + 20, "40 cm a eje")
v.save("WF-PAN")

# 5 — Ventana en corte: dintel y alféizar
v = W("wv", 720, 615, "Corte de una ventana en muro de wood frame: dintel y alféizar", 322, 60, 6.6)
muro(v, 0, 11, osb=(0, 30), barrera=(0, 22.6), siding=(0, 26.8, (0, 26.3)), yeso=(0, 30), vapor=False)
v.r(0, 30 - 19, 4.5, 19, SECO, BORDE, 1.1); v.r(4.5, 11, 4.5, 19, SECO, BORDE, 1.1)
for x in (0, 4.5): v.line([(x, 11), (x + 4.5, 30)], BORDE, .7); v.line([(x + 4.5, 11), (x, 30)], BORDE, .7)
v.line([(9.3, 0), (9.3, 30.2), (4, 30.2)], VAPOR, 1.6, "6 3")
v.line([(-1.35, 23), (-1.35, 28.4), (-6.2, 29.3), (-6.2, 30.6)], "#475569", 2.6); v.line([(-1.45, 22.4), (-1.9, 23.4), (-1.9, 27.6)], AGUA, 2.2)
def marco(y, arriba):
    v.r(-1.2, y, 5, 3, "#cbd5e1", "#334155", 1); v.r(.4, y + (3 if arriba else -4), 2.6, 4, "#e2e8f0", "#334155", 1)
marco(31, True); v.r(4, 30.4, 6.8, .9, "#e6cf9f", BORDE, .8)
v.r(-1.2, 30, 5, 1, "#fcd9a0", "none", 0)
v.r(1.1, 38, 1.1, 15.6, "#dbeafe", "#60a5fa", 1)
YS = 60.5
marco(YS - 3.8, False)
muro(v, YS + 4.5, 80, osb=(YS + .1, 80), barrera=(YS + .6, 80), siding=(YS + 3.8, 80, (YS + 4.4, 80)), yeso=(YS + .6, 80))
v.mad(0, YS, 9, 4.5, x_=True)
v.poly([(9, YS), (9, YS - .25), (-1.1, YS - .05), (-1.1, YS)], "#e6cf9f", BORDE, .6)
v.line([(4.05, YS - 2.8), (4.05, YS - .4), (-1.75, YS - .25), (-1.75, YS + 7)], "#111", 2.6)
v.line([(-.9, YS - 1), (-6.6, YS + .5), (-6.6, YS + 2)], "#475569", 2.8)
v.r(-1.2, YS - .85, 5, .4, "#fcd9a0", "none", 0)
v.r(4.35, YS - 1.6, 8.65, 1.1, "#f8fafc", "#64748b")
v.corte_h(-8, 13, 0); v.corte_h(-8, 13, 80, arriba=False)
a, b = v.p(-9, 46); c, _ = v.p(13, 46); v.P(f"M{a:.1f} {b-3:.1f}H{c:.1f}M{a:.1f} {b+3:.1f}H{c:.1f}", "none", "#fff", 5); v.P(f"M{v.p(-3,0)[0]:.1f} {b-5:.1f}l28 -5 6 10 22 -5M{v.p(-3,0)[0]:.1f} {b+3:.1f}l28 -5 6 10 22 -5", "none", "#555", 1)
exterior(v, -14, 22, -3)
v.lab("l", 90, (-5, 6), "Siding sobre listones"); v.lab("l", 122, (-1.45, 12), "Barrera de agua y viento:", "baja por fuera de", "la babeta del dintel"); v.lab("l", 226, (-5, 29), "Babeta con goterón", "sobre la ventana")
v.lab("l", 285, (-1, 32.5), "Marco sellado, con", "espuma de baja expansión"); v.lab("l", 416, (-4.5, YS), "Alféizar metálico con", "pendiente y goterón"); v.lab("l", 470, (-1.45, YS + 5.5), "La banda autoadhesiva", "monta sobre la barrera"); v.lab("l", 520, (-2.8, YS + 13), "Cámara ventilada")
v.lab("r", 90, (5, 5), "Lana de vidrio 90 mm", x=R); v.lab("r", 122, (6.7, 18), "Dintel de madera,", "según cálculo", x=R); v.lab("r", 170, (9.3, 24), "Barrera de vapor:", "dobla hasta el marco", x=R); v.lab("r", 236, (9, 30.8), "Terminación del vano", x=R)
v.lab("r", 300, (1.7, 41), "Vidrio", x=R); v.lab("r", 400, (4.05, YS - 2.6), "Banda autoadhesiva,", "levantada detrás del marco", x=R); v.lab("r", 440, (11.5, YS - 1), "Alféizar interior", x=R); v.lab("r", 478, (7, YS + 2.5), "Solera del vano", x=R); v.lab("r", 510, (10.2, YS + 12), "Placa de yeso 12,5 mm", x=R)
v.save("WF-VEN")

# 6 — Entrepiso sobre muro exterior
v = W("wn", 720, 540, "Corte del encuentro de un entrepiso de madera con el muro exterior", 285, 268, 6.4)
LX = 36
muro(v, -34, -6.4, osb=(-34, 7.8), barrera=(-34, 36), siding=(-34, 36), yeso=(-34, -2.6))
muro(v, 28.1, 36, osb=(8.2, 36), barrera=(8, 36), yeso=(22.2, 36))
v.line([(9.3, -6.4), (9.3, -1.9)], VAPOR, 1.6, "6 3")
v.r(4.5, 0, 14, 19, "@lana", "#b9962f", .6)
v.larga(4.5, 0, LX - 4.5, 19, vert=False)
v.mad(0, 0, 4.5, 19)
v.r(0, -1.83, LX, 1.83, "@osb", "#8a6428"); v.mad(0, -6.33, 9, 4.5)
v.mad(0, 19, 9, 4.5); v.mad(0, 23.5, 9, 4.5)
v.r(11, -2.3, LX - 11, .45, "#94a3b8", "none", 0); v.r(11.6, -3.5, LX - 11.6, 1.2, "#c89b62", "#7d5a2c"); v.r(10.85, -10.5, 1.3, 7, "#c89b62", "#7d5a2c")
v.r(9, 19, LX - 9, 2, "#e6cf9f", BORDE, .8); v.r(9.6, 21, LX - 9.6, 1.25, "#f7f7f4", "#888")
v.r(-1.35, -14, .3, 46, "#475569", "#334155", .5); v.line([(-1.75, -34), (-1.75, 36)], AGUA, 2)
for y in (-13, -11, -9, 27, 29.5, 31.5): v.line([(-1.6, y), (1.8, y)], "#111", 1.4)
tornillo(v, 6.8, -5.8, 6.8, 3.2)
v.line([(5.4, 16), (3.2, 21.6)], "#111", 1.6); v.line([(.7, 16.5), (2.6, 21.6)], "#111", 1.6)
v.corte_h(-8, 13, -34); v.corte_h(-8, 13, 36, arriba=False); v.corte_v(-6, 24, LX)
exterior(v, -13, 24, -36.6)
v.lab("l", 76, (-5.1, -30), "Siding sobre listones"); v.lab("l", 106, (-1.75, -24), "Barrera de agua y viento,", "continua entre plantas"); v.lab("l", 152, (-.55, -18), "Placa OSB estructural"); v.lab("l", 190, (-1.2, -6), "Fleje que une los montantes", "de las dos plantas,", "según cálculo")
v.lab("l", 268, (2.2, 5), "Viga de borde"); v.lab("l", 318, (-.55, 8), "Junta entre placas OSB,", "sobre la viga de borde"); v.lab("l", 392, (2, 21.5), "Doble solera superior"); v.lab("l", 440, (4, 32), "Lana de vidrio 90 mm")
v.lab("r", 76, (9.3, -28), "Barrera de vapor", x=R); v.lab("r", 106, (10.2, -22), "Placa de yeso 12,5 mm", x=R); v.lab("r", 146, (7.5, -4), "Solera inferior, clavada", "a la viga", x=R); v.lab("r", 188, (27, -2.9), "Piso con manta acústica", x=R); v.lab("r", 220, (24, -.9), "Placa OSB 18 mm,", "pegada y clavada", x=R)
v.lab("r", 276, (28, 9), "Vigas de entrepiso:", "alto, separación y luz", "según cálculo", x=R); v.lab("r", 330, (6.8, 18.2), "Apoyo de la viga: 4 cm", "o más sobre la solera", x=R); v.lab("r", 376, (26, 20), "Listones", x=R); v.lab("r", 404, (24, 21.7), "Cielorraso de placa", "de yeso", x=R)
v.save("WF-ENT")

# 7 — Muro, techo y alero
v = W("wk", 720, 490, "Corte del encuentro de muro, techo de madera y alero", 332, 270, 5.3)
sl = .25; an = math.atan(sl); co, si = math.cos(an), math.sin(an)
G = lambda u, n: (u * co - n * si, -u * si - n * co)  # u sube hacia adentro; n es perpendicular al faldón
# el faldón pasa por la arista exterior de la solera: cara inferior del tirante en (0,0)
def faja(u0, u1, n0, n1, f, st="#666", sw=.8): v.poly([G(u0, n0), G(u1, n0), G(u1, n1), G(u0, n1)], f, st, sw)
A, Z_ = -42, 36
muro(v, 11, 32, osb=(.3, 32), barrera=(.3, 32), siding=(4, 32), yeso=(1, 32))
v.poly([(0, 0), (9, 0), (9, -9 * sl), (0, 0)], SECO, "none", 0)
v.mad(0, 0, 9, 4.5); v.mad(0, 4.5, 9, 4.5); v.r(0, 9, 9, 2.2, "@lana", "none", 0)
v.poly([(0, 0), (9, 0), (9, -9 * sl)], "#e3bd7c", BORDE, .9)
faja(A, Z_, 0, 14, SECO, BORDE, 1)
for n in (3.5, 7, 10.5): v.line([G(A + 1, n), G(Z_, n)], VETA, .6)
faja(10, Z_, .3, 13.7, "@lana", "#b9962f", .6)
faja(2, 6.5, 0, 14, SECO, BORDE, 1.1); v.line([G(2, 0), G(6.5, 14)], BORDE, .7)
faja(A, Z_, 14, 15.1, "@osb", "#8a6428"); v.line([G(A - 3, 15.5), G(Z_, 15.5)], AGUA, 2.2)
faja(A, Z_, 15.8, 17.8, "#e6cf9f", BORDE, .8)
for u in (A + 1, -16, 8, 30): v.poly([G(u, 17.8), G(u + 4.5, 17.8), G(u + 4.5, 19.8), G(u, 19.8)], SECO, BORDE, .9); v.line([G(u, 17.8), G(u + 4.5, 19.8)], BORDE, .6); v.line([G(u + 2.2, 23), G(u + 2.2, 16)], "#111", 1.4)
faja(A - 5, Z_, 19.8, 21.4, "#a9b4bf", "#374151", 1); v.line([G(A - 5, 20.2), G(Z_, 20.2)], "#66717d", .7)
for u in (A + 1, -16, 8, 30): v.line([G(u + 1.2, 21.9), G(u + 3.2, 21.9)], "#111", 3)
faja(A - 2.2, A, -2, 14.6, "#e6cf9f", BORDE, 1)
x, y = G(A - 2.4, 12); v.line([(x, y - 3), (x, y + 8), (x - 11, y + 8), (x - 11, y - 1.5), (x - 9.5, y - 1.5)], "#475569", 2.4)
faja(A, -5.6, -1.1, 0, "#f1f5f9", "#64748b", .8)
for u in (-30, -27, -24): v.line([G(u, -1.1), G(u, 0)], "#111", 2)
v.line([G(9.6, -.35), G(Z_, -.35)], VAPOR, 1.6, "6 3"); faja(11.2, Z_, -2, -.7, "#f7f7f4", "#888")
v.line([(9.3, 32), (9.3, -2.2)], VAPOR, 1.6, "6 3")
v.line([(9.15, 8), (9.15, -1.2)], "#334155", 3.4); v.line([G(8.2, 1), G(8.2, 9)], "#334155", 3.4)
x, y = G(Z_, 0); a, b = v.p(x, y); c, d = v.p(*G(Z_, 24)); v.P(f"M{a+4:.1f} {b+16:.1f}L{(a+c)/2+6:.1f} {(b+d)/2+8:.1f}l-10 -5 16 -8 -10 -5L{c-2:.1f} {d-8:.1f}", "none", "#555", 1)
v.corte_h(-8, 13, 32, arriba=False)
v.T(120, 478, "EXTERIOR", c="dim"); v.T(470, 440, "INTERIOR", c="dim")
v.lab("r", 40, G(22, 21), "Chapa con pendiente", x=R); v.lab("r", 66, G(32, 19), "Clavadera", x=R); v.lab("r", 92, G(27, 16.8), "Listón a favor de la pendiente:", "deja correr agua y aire", x=R); v.lab("r", 132, G(30, 15.5), "Barrera de agua y viento", x=R)
v.lab("r", 158, G(32, 14.5), "Placa OSB", x=R); v.lab("r", 188, G(28, 6), "Lana de vidrio entre", "tirantes", x=R); v.lab("r", 230, G(28, -.35), "Barrera de vapor", x=R); v.lab("r", 260, G(24, -1.4), "Placa de yeso", x=R)
v.lab("r", 300, (9.2, 3), "Conector tirante–solera,", "según cálculo (viento)", x=R); v.lab("r", 344, (7.5, 7), "Doble solera superior", x=R); v.lab("r", 376, (10.2, 20), "Placa de yeso 12,5 mm", x=R)
v.lab("l", 60, G(-14, 7), "Tirante de techo,", "según cálculo", x=200); v.lab("l", 102, G(4, 10), "Taco entre tirantes,", "sobre el muro", x=200)
v.lab("l", 385, (G(A - 2.4, 12)[0] - 9, G(A - 2.4, 12)[1] + 8), "Canaleta", x=62); v.lab("l", 392, G(-27, -.6), "Cielorraso exterior con", "rejilla de ventilación", x=205); v.lab("l", 436, (-1.45, 27), "La barrera del muro sube", "hasta el tirante", x=200)
v.save("WF-TEC")

# 8 — Local húmedo
v = W("wh", 720, 500, "Corte de un muro de wood frame en ducha, con impermeabilización", 290, 330, 6.6)
LX = 34
v.r(-14, 0, LX + 14, 12, "@ha", "#70757b", 1); v.line([(-14, 12.4), (LX, 12.4)], "#1d4ed8", 2)
v.line([(0, -.15), (9, -.15)], "#111", 3)
v.r(0, -40, 9, 35.2, "@lana", "#b9962f", .6); v.mad(0, -4.8, 9, 4.5, imp=True)
v.r(-1.25, -40, 1.25, 38.8, "#f7f7f4", "#888"); v.r(-14, -1.45, 12.7, 1.1, "#c89b62", "#7d5a2c"); v.r(-14, -.35, 12.7, .35, "#94a3b8", "none", 0); v.r(-2.55, -8.5, 1.3, 7, "#c89b62", "#7d5a2c")
v.mad(0, -30, 9, 4.5, x_=False)
a, b = v.p(4.5, -20); v.P(f"M{a-7:.1f} {v.p(0,-25.5)[1]:.1f}V{v.p(0,-4.8)[1]:.1f}M{a+7:.1f} {v.p(0,-25.5)[1]:.1f}V{v.p(0,-4.8)[1]:.1f}", "none", "#15803d", 1.4); v.r(3.45, -25.5, 2.1, 20.7, "#bbf7d0", "none", 0)
v.r(3.45, -4.8, 2.1, 16.8, "#bbf7d0", "#15803d", .8)
v.r(9, -40, 1.25, 38.8, "#b7e4c7", "#4d7c5a")
v.poly([(10.25, -5.2), (28, -4.2), (28, 0), (9.3, 0), (9.3, -1), (10.25, -1)], "#cfcabd", "#8d887c")
v.poly([(31.5, -4.2), (LX, -4.3), (LX, 0), (31.5, 0)], "#cfcabd", "#8d887c")
v.line([(10.6, -40), (10.6, -6), (11.4, -5.45), (27.6, -4.5), (28.4, -3.6)], "#7c3aed", 3); v.line([(31.4, -3.8), (32, -4.6), (LX, -4.7)], "#7c3aed", 3)
v.r(10.85, -40, .35, 33.6, "#a8a29e", "none", 0); v.r(11.2, -40, .9, 33.4, "#c4704f", "#7d3f28", .7)
for y in (-34, -20): v.line([(11.2, y), (12.1, y)], "#fff", 1.8)
v.poly([(12.4, -6.4), (28, -5.5), (28, -4.7), (12.4, -5.5)], "#c4704f", "#7d3f28", .7); v.poly([(31.6, -5.5), (LX, -5.6), (LX, -4.8), (31.6, -4.7)], "#c4704f", "#7d3f28", .7)
v.C(*[round(q, 1) for q in v.p(12, -6.2)], 3.4, "#0f172a")
v.r(28.2, -5.4, 3.2, .7, "#475569", "#1e293b"); v.r(28.6, -4.7, 2.4, 17, "#fff", "#4b5563", 1.1)
v.corte_h(-5, 14, -40); v.corte_v(-7, 13.5, LX); v.corte_v(-9, 13.5, -14, der=False)
v.P("M{:.1f} {:.1f}L{:.1f} {:.1f}m-7 -4l7 4 -7.5 3".format(*v.p(18, -7.1), *v.p(25, -6.7)), "none", "#2563eb", 1.4)
v.T(150, 40, "OTRO LOCAL", c="dim"); v.T(470, 40, "DUCHA", c="dim")
v.lab("l", 90, (-.6, -35), "Placa de yeso 12,5 mm"); v.lab("l", 142, (3, -27.7), "Taco de refuerzo para", "grifería y accesorios"); v.lab("l", 200, (4.3, -19), "Cañería: agujeros al centro", "del montante, según cálculo"); v.lab("l", 250, (1.5, -12), "Lana de vidrio"); v.lab("l", 288, (1.5, -2.6), "Solera impregnada")
v.lab("l", 420, (1.2, -.15), "Banda aislante bajo solera"); v.lab("l", 450, (-6, 7), "Platea de H°A°")
v.lab("r", 90, (9.6, -35), "Placa resistente a la humedad", "o cementicia", x=R - 8); v.lab("r", 134, (10.6, -29), "Impermeabilización: sube", "en toda la ducha", x=R - 8); v.lab("r", 178, (11.6, -23), "Cerámico pegado", x=R - 8)
v.lab("r", 206, (10.6, -6.2), "Banda de refuerzo", "en el rincón", x=R - 8); v.lab("r", 246, (12, -6.2), "Sellador flexible: sin", "pastina en el rincón", x=R - 8); v.lab("r", 290, (29.8, -5), "Rejilla unida a la", "impermeabilización", x=R - 8)
v.lab("r", 350, (22, -2.5), "Carpeta con pendiente", x=R - 8); v.lab("r", 382, (29.8, 9), "Desagüe", x=R - 8)
v.save("WF-HUM")

FICHAS_WF = ["WF-BAS", "WF-PAN", "WF-ESQ", "WF-TAB", "WF-VEN", "WF-ENT", "WF-TEC", "WF-HUM"]

if __name__ == "__main__":
    raiz = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
    destino = sys.argv[1] if len(sys.argv) > 1 else os.path.join(raiz, "public/catalogo/fichas")
    for k in FICHAS_WF:
        with open(os.path.join(destino, k.lower() + ".svg"), "w", encoding="utf-8") as f: f.write(SVG[k])
