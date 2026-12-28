"""Vistas 3D de los encuentros y del baño de wood frame. Medidas en cm; el exterior queda a la derecha o al frente.

Uso: python3 scripts/detalles/vistas3d_wood_frame.py [carpeta de salida]
"""
import math, os, sys
from motor3d import M, SVG3D

SECO, IMP, OSC, DIN = "#f0d9ae", "#bccb96", "#e3bd7c", "#d9a55a"
BO, AGUA, VAPOR, IMPER = "#7a5a2a", "#22a3bd", "#d94848", "#8b5cf6"
YESO, SID, CHAPA, CLO, FRIA, CAL, CER, GRIS = "#eeeeea", "#d5dade", "#64748b", "#e7e5e4", "#2563eb", "#dc2626", "#c4704f", "#cfcabd"
LOZA = "#fbfbf9"
OSB = '<pattern id="{k}-osb" width="12" height="9" patternUnits="userSpaceOnUse"><rect width="12" height="9" fill="#dcb67a"/><path d="M1 3l4-2M7 4l4 1M3 7l4 1" stroke="#a47a3c" stroke-width="1"/></pattern>'


def casco(p):
    p = sorted(set((round(a, 2), round(b, 2)) for a, b in p))
    def m(q):
        o = []
        for c in q:
            while len(o) > 1 and (o[-1][0] - o[-2][0]) * (c[1] - o[-2][1]) - (o[-1][1] - o[-2][1]) * (c[0] - o[-2][0]) <= 0: o.pop()
            o.append(c)
        return o[:-1]
    return m(p) + m(p[::-1])


class W(M):
    def mad(s, *a, f=SECO, dec=None): s.box(*a, f, BO, .6, dec)
    def plano(s, pts, f, st="#666", sw=.6, e=""):
        return '<path d="M' + "L".join(f"{a:.1f} {b:.1f}" for a, b in pts) + f'Z" fill="{f}" stroke="{st}" stroke-width="{sw}" {e}/>'
    def cir(s, c, r, eje, n=28):
        o = []
        for i in range(n):
            a, b = r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n); x, y, z = c
            o.append(s.pr(*{"x": (x, y + a, z + b), "y": (x + a, y, z + b), "z": (x + a, y + b, z)}[eje]))
        return o
    def tubo(s, p, q, r, f=CLO, st="#57534e"):
        """Caño recto paralelo a un eje; muestra la tapa del lado visible."""
        eje = "xyz"[max(range(3), key=lambda i: abs(p[i] - q[i]))]; i = "xyz".index(eje)
        if p[i] > q[i]: p, q = q, p
        a, b = s.cir(p, r, eje), s.cir(q, r, eje); tapa = a if eje == "y" else b
        lo = [min(u, v) - (0 if j == i else r) for j, (u, v) in enumerate(zip(p, q))]; hi = [max(u, v) + (0 if j == i else r) for j, (u, v) in enumerate(zip(p, q))]
        s.comp(lo[0], hi[0], lo[1], hi[1], lo[2], hi[2], lambda: [s.plano(casco(a + b), f, st, .7), s.plano(tapa, f, st, .6), s.plano(tapa, "#000", "none", 0, 'fill-opacity=".12"')])
    def tronco(s, x, y, z0, a0, b0, z1, a1, b1, f=LOZA, st="#64748b", hueco=None):
        """Cuerpo de sección elíptica entre dos alturas; `hueco` dibuja el interior visto desde arriba."""
        el = lambda z, a, b: [s.pr(x + a * math.cos(t), y + b * math.sin(t), z) for t in [2 * math.pi * i / 36 for i in range(36)]]
        A, B = max(a0, a1), max(b0, b1)
        s.comp(x - A, x + A, y - B, y + B, z0, z1, lambda: [s.plano(casco(el(z0, a0, b0) + el(z1, a1, b1)), f, st, .8), s.plano(el(z1, a1, b1), "#fff", st, .7)] + ([s.plano(el(z1, a1 * hueco, b1 * hueco), "#cbd5e1", st, .6)] if hueco else []))
    def cano(s, p, q, r, f=CLO, st="#57534e", tapa=True):
        """Caño recto en cualquier dirección, para dibujar dentro de una pieza compuesta."""
        d = [b - a for a, b in zip(p, q)]; n = math.sqrt(sum(t * t for t in d)); d = [t / n for t in d]
        u = (-d[1], d[0], 0) if abs(d[2]) < .9 else (1, 0, 0); k = math.sqrt(sum(t * t for t in u)); u = [t / k for t in u]
        w = (d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0])
        c = lambda o: [s.pr(*(o[i] + r * (math.cos(t) * u[i] + math.sin(t) * w[i]) for i in range(3))) for t in [2 * math.pi * j / 28 for j in range(28)]]
        a, b = c(p), c(q)
        return [s.plano(casco(a + b), f, st, .7)] + ([s.plano(b, f, st, .6), s.plano(b, "#000", "none", 0, 'fill-opacity=".12"')] if tapa else [])
    def save(s, n):
        super().save(n); SVG3D[n] = SVG3D[n].replace("<defs>", "<defs>" + OSB.replace("{k}", s.k))


NAT = ("@nat", "#bda87c")
HA = ("@ha", "#70757b")


def siding(m, x, y0, y1, z0, z1):
    """Tablas solapadas sobre la cara derecha."""
    z = z0
    while z < z1 - 3:
        t = min(z + 17, z1); m.ext([(x, z), (x + 1.7, z), (x + .8, t), (x, t)], y0, y1, SID, "#5f6b76"); z += 17


# 1 — Platea, solera y muro: el exterior a la derecha
m = W("wa", 3, "Vista 3D del encuentro de platea, solera preservada y muro de wood frame"); D = 140
m.box(-48, -6.5, 0, D, -36, -19, *NAT); m.box(-48, -6.5, 0, D, -19, -12.5, "@con", "#888"); m.box(-48, -6.5, 0, D, -12.5, -12, "#1d4ed8", "#1d4ed8")
m.box(-6.5, -6, 0, D, -30, -12, "#1d4ed8", "#1d4ed8"); m.box(-6.5, 9, 0, D, -30.5, -30, "#1d4ed8", "#1d4ed8"); m.box(-6.5, 9, 0, D, -36, -30.5, *NAT); m.box(9, 52, 0, D, -36, -20, *NAT)
m.box(-6, 9, 0, D, -30, -12, *HA); m.box(-48, 9, 0, D, -12, 0, *HA)
m.ext([(9.7, -20), (36, -20), (36, -10.6), (9.7, -10)], 0, D, "@con", "#888"); m.box(9, 9.7, 0, D, -20, -9.9, "#222", "#111")
m.box(-48, -1.7, 34, D, 0, 1.4, "#c89b62", "#7d5a2c")
m.box(0, 9, 0, D, 0, .5, "#111", "#111"); m.mad(0, 9, 0, D, .5, 5, f=IMP)
m.box(2.5, 6.5, 20, 24, 5, 5.5, "#475569", "#1e293b"); m.box(3.3, 5.7, 20.8, 23.2, 5.5, 7.3, "#64748b", "#1e293b"); m.box(4, 5, 21.5, 22.5, 7.3, 9.5, "#94a3b8", "#1e293b")
for y in (2, 42, 82, 122): m.mad(0, 9, y, y + 4.5, 5, 104)
m.box(2.8, 6.2, 1.2, 2, 5, 24, "#64748b", "#1e293b")
for a, b in ((46.5, 82), (86.5, 122), (126.5, D)): m.box(0, 9, a, b, 5, 92, "@lana", "#b9962f")
m.box(-.4, 0, 30, D, 1.4, 98, VAPOR, "#a33"); m.box(-1.7, -.4, 36, D, 1.4, 92, YESO, "#888")
m.box(9, 10.1, 60, D, 0, 98, "@osb", "#8a6428")
m.box(10.1, 10.5, 70, D, -2, 9, CHAPA, "#334155"); m.ext([(10.5, -2), (13.4, -3.4), (13.4, -2.9), (10.5, -1.5)], 70, D, CHAPA, "#334155")
m.box(10.5, 10.9, 82, D, -.5, 90, AGUA, "#0e7490")
m.box(10.9, 12.9, 84, D, .9, 1.5, "#475569", "#1e293b"); m.mad(10.9, 12.9, 84, 88.5, 1.5, 84, f=OSC); m.mad(10.9, 12.9, 124, 128.5, 1.5, 84, f=OSC)
siding(m, 12.9, 100, D, 2, 80)
m.lab("l", (4.5, 2, 90), "Montante"); m.lab("r", (9, 53, 84), "Lana de vidrio 90 mm"); m.lab("l", (4.7, 21, 8), "Perno de anclaje,", "según cálculo"); m.lab("l", (4.5, 1.2, 19), "Anclaje de tracción", "en el extremo"); m.lab("l", (3, 0, 2.8), "Solera preservada"); m.lab("l", (2, 0, .3), "Banda aislante"); m.lab("l", (-36, 40, 1.4), "Piso"); m.lab("l", (-30, 0, -6), "Platea de H°A°,", "según cálculo"); m.lab("l", (-36, 0, -12.2), "Film 200 µm, continuo", "bajo el borde"); m.lab("l", (-26, 0, -16), "Base granular")
m.lab("r", (10.1, 64, 74), "Placa OSB estructural"); m.lab("r", (10.9, 94, 66), "Barrera de agua y viento,", "por fuera de la babeta"); m.lab("r", (12.9, 86, 50), "Listón: cámara ventilada"); m.lab("r", (14, 120, 40), "Siding"); m.lab("r", (13.4, 90, -3), "Babeta con goterón"); m.lab("r", (12.9, 104, 1.2), "Malla contra insectos"); m.lab("r", (9.5, 40, -9.9), "Junta elástica"); m.lab("r", (26, 60, -10.4), "Vereda: 2 % hacia afuera,", "5 cm o más bajo la madera"); m.lab("r", (46, 60, -20), "Terreno: 20 cm o más", "bajo la madera")
m.save("WF-BAS")

# 2 — Bastidor con ventana: el exterior al frente
m = W("wp", 1.62, "Vista 3D de un bastidor de wood frame con vano de ventana"); H = 244; L = 282.25
m.box(-14, L + 14, -22, 34, -14, 0, *HA); m.mad(0, L, 0, 9, 0, 4.5, f=IMP)
m.mad(0, L, 0, 9, H - 4.5, H, dec=lambda: [m.lin([[(120, 0, H - 4.5), (120, 0, H), (120, 9, H)]], "#111", 1.6)]); m.mad(0, L, 0, 9, H - 9, H - 4.5, dec=lambda: [m.lin([[(40, 0, H - 9), (40, 0, H - 4.5)]], "#111", 1.6)])
for x in (0, 37.75, 197.75, 237.75, L - 4.5): m.mad(x, x + 4.5, 0, 9, 4.5, H - 9)
for x in (55, 188.5): m.mad(x, x + 4.5, 0, 9, 4.5, H - 9, f=OSC)
for x in (59.5, 184): m.mad(x, x + 4.5, 0, 9, 4.5, 185, f="#f7e8c9")
m.mad(59.5, 188.5, 0, 9, 185, 204, f=DIN); m.mad(64, 184, 0, 9, 70.5, 75)
for x in (77.75, 117.75, 157.75): m.mad(x, x + 4.5, 0, 9, 204, H - 9); m.mad(x, x + 4.5, 0, 9, 4.5, 70.5)
def clavos():
    q = [(x, z) for z in range(3, 243, 15) for x in (201.4, 280.6)] + [(x, z) for x in range(216, 280, 15) for z in (2.4, 241.6)] + [(240, z) for z in range(18, 235, 30)]
    return [m.mul([[(x - .8, -1.1, z - .8), (x + .8, -1.1, z - .8), (x + .8, -1.1, z + .8), (x - .8, -1.1, z + .8)] for x, z in q], "#222")]
m.box(200, L, -1.1, 0, 0, H, "@osb", "#8a6428", .6, clavos)
for x in (4.5, 53, 193): m.box(x, x + 2, 2.5, 6.5, 4.5, 26, "#64748b", "#1e293b")
m.lab("l", (30, 0, H - 2), "Doble solera superior,", "con las juntas desfasadas"); m.lab("l", (39, 0, 180), "Montante c/40 cm"); m.lab("l", (57, 0, 150), "Montante entero"); m.lab("l", (61.5, 0, 120), "Montante corto:", "sostiene el dintel"); m.lab("l", (72, 0, 73), "Solera del vano"); m.lab("l", (79, 0, 40), "Montante de relleno"); m.lab("l", (6, 2.5, 20), "Anclajes de tracción en", "extremos y junto a vanos"); m.lab("l", (20, 0, 2), "Solera preservada")
m.lab("r", (170, 0, 194), "Dintel, según cálculo"); m.lab("r", (262, -1.1, 160), "Placa OSB: rigidiza"); m.lab("r", (280.6, -1.1, 108), "Borde: clavos c/15 cm", "o según cálculo"); m.lab("r", (240, -1.1, 78), "Medio: clavos c/30 cm", "o según cálculo"); m.lab("r", (L + 14, 6, -6), "Platea")
m.save("WF-PAN")

# 3 — Esquina exterior: un muro al frente, el otro a la derecha
m = W("we", 3.5, "Vista 3D de una esquina exterior de wood frame"); LX = 62; LY = 74
m.box(-LX, 14, -14, LY, -10, 0, *HA)
m.mad(-LX, 0, 0, 9, 0, 4.5, f=IMP); m.mad(-9, 0, 9, LY, 0, 4.5, f=IMP)
T = 112
m.mad(-4.5, 0, 0, 9, 4.5, T); m.mad(-13.5, -4.5, 4.5, 9, 4.5, T, f=OSC); m.mad(-42.25, -37.75, 0, 9, 4.5, T); m.mad(-9, 0, 9, 13.5, 4.5, T); m.mad(-9, 0, 37.75, 42.25, 4.5, T)
m.box(-13.5, -4.5, 0, 4.5, 4.5, 98, "@lana", "#b9962f"); m.box(-37.75, -13.5, 0, 9, 4.5, 98, "@lana", "#b9962f"); m.box(-LX, -42.25, 0, 9, 4.5, 98, "@lana", "#b9962f")
m.box(-9, 0, 13.5, 37.75, 4.5, 98, "@lana", "#b9962f"); m.box(-9, 0, 42.25, LY, 4.5, 98, "@lana", "#b9962f")
m.box(-LX, -9.4, 9, 9.4, 1, 104, VAPOR, "#a33"); m.box(-9.4, -9, 9.4, LY, 1, 104, VAPOR, "#a33"); m.box(-LX, -10.7, 9.4, 10.7, 1, 104, YESO, "#888"); m.box(-10.7, -9.4, 9.4, LY, 1, 104, YESO, "#888")
m.box(-LX, 1.1, -1.1, 0, 0, 80, "@osb", "#8a6428"); m.box(0, 1.1, 0, LY, 0, 80, "@osb", "#8a6428")
m.box(-LX, 1.5, -1.5, -1.1, 0, 60, AGUA, "#0e7490"); m.box(1.1, 1.5, -1.1, LY, 0, 60, AGUA, "#0e7490")
for x in (-42.25, -4.5): m.mad(x, x + 4.5, -3.5, -1.5, 1, 44, f=OSC)
for y in (0, 37.75): m.mad(1.5, 3.5, y, y + 4.5, 1, 44, f=OSC)
def juntas(ejes): return lambda: [m.lin([ejes(z) for z in (12, 24)], "#7b8790", .9)]
m.box(-LX, 3.5, -4.5, -3.5, 1, 36, SID, "#5f6b76", .5, juntas(lambda z: [(-LX, -4.5, z), (3.5, -4.5, z)]))
m.box(3.5, 4.5, -3.5, LY, 1, 36, SID, "#5f6b76", .5, juntas(lambda z: [(4.5, -3.5, z), (4.5, LY, z)]))
m.box(-3, 5.1, -5.1, -4.5, 1, 36, "#475569", "#1e293b"); m.box(4.5, 5.1, -4.5, 4, 1, 36, "#475569", "#1e293b")
m.lab("l", (-40, 4, T), "Montantes c/40 cm"); m.lab("l", (-11, 7, T), "Montante girado: apoyo", "de la placa de yeso"); m.lab("l", (-26, 0, 90), "Lana de vidrio 90 mm"); m.lab("l", (-50, -1.1, 70), "Placa OSB estructural"); m.lab("l", (-50, -1.5, 52), "Barrera de agua y viento"); m.lab("l", (-40, -3.5, 40), "Listones"); m.lab("l", (-50, -4.5, 20), "Revestimiento")
m.lab("r", (-2, 3, T), "Montante de esquina"); m.lab("r", (-3, 11, T), "Primer montante del", "segundo muro"); m.lab("r", (-9, 68, 101), "Placa de yeso y", "membrana interior"); m.lab("r", (1.5, 26, 52), "La barrera dobla la esquina;", "solape lejos del vértice"); m.lab("r", (5.1, 0, 28), "Esquinero"); m.lab("r", (14, 40, -5), "Platea")
m.save("WF-ESQ")

# 4 — Tabique contra muro exterior, visto desde adentro
m = W("wt", 3.3, "Vista 3D del encuentro de un tabique interior con un muro exterior, desde adentro"); T = 112; X = 50; P = -78
m.box(-X, X, P - 4, 13, -10, 0, *HA)
m.mad(-X, X, 0, 9, 0, 4.5, f=IMP); m.mad(-4.5, 4.5, P, -.4, 0, 4.5, f=IMP)
for x in (-27, 22.5): m.mad(x, x + 4.5, 0, 9, 4.5, T)
m.mad(-7, 7, 0, 4.5, 4.5, T, f=OSC)
for a, b in ((-X, -27), (-22.5, -7), (7, 22.5), (27, X)): m.box(a, b, 0, 9, 4.5, 98, "@lana", "#b9962f")
m.box(-7, 7, 4.5, 9, 4.5, 98, "@lana", "#b9962f")
m.box(-X, X, 9, 10.1, 0, 106, "@osb", "#8a6428")
m.box(-X, X, -.4, 0, 1, 82, VAPOR, "#a33")
m.box(-X, -5.75, -1.65, -.4, 1, 62, YESO, "#888"); m.box(5.75, X, -1.65, -.4, 1, 62, YESO, "#888")
for y in (-4.9, -44.9, P): m.mad(-4.5, 4.5, y, y + 4.5, 4.5, T)
m.box(-4.5, 4.5, -40.4, -4.9, 4.5, 90, "@lana", "#b9962f"); m.box(-4.5, 4.5, P + 4.5, -44.9, 4.5, 90, "@lana", "#b9962f")
m.box(4.5, 5.75, -58, -.4, 1, 62, YESO, "#888"); m.box(-5.75, -4.5, P, -.4, 1, 62, YESO, "#888")
m.lab("l", (-24, 4, T), "Montante del muro exterior"); m.lab("l", (-6, 2, T), "Tirante 2×6 de plano:", "respaldo"); m.lab("l", (-40, 0, 92), "Lana de vidrio"); m.lab("r", (40, -.4, 74), "Membrana interior continua,", "por detrás del tabique"); m.lab("r", (42, -1.65, 45), "Placa de yeso"); m.lab("l", (0, P, 60), "Tabique no portante"); m.lab("l", (0, P, 2), "Solera preservada")
m.lab("r", (3, -3, T), "Primer montante,", "fijado al respaldo"); m.lab("r", (40, 9.5, 106), "Placa OSB, del", "lado exterior"); m.lab("r", (4.5, -64, 76), "Lana acústica"); m.lab("r", (5.75, -25, 40), "Placa de yeso del tabique"); m.lab("r", (X, -40, -5), "Platea")
m.save("WF-TAB")

# 5 — Ventana cortada: exterior a la derecha
m = W("wv", 4.3, "Vista 3D de una ventana cortada en muro de wood frame, con dintel y alféizar"); D = 62
m.box(0, 9, 0, D, -30, -4.5, "@lana", "#b9962f"); m.mad(0, 9, 0, D, -4.5, 0); m.box(-.4, 0, 0, D, -30, -4.5, VAPOR, "#a33"); m.box(-1.7, -.4, 0, D, -30, -.2, YESO, "#888")
m.box(9, 10.1, 0, D, -30, 0, "@osb", "#8a6428"); m.box(10.1, 10.5, 0, D, -30, -.4, AGUA, "#0e7490")
J = 54; NE = ("#1f2937", "#111")
m.ext([(0, 0), (10.1, 0), (10.1, .1), (0, .6)], 0, J, OSC, BO); m.ext([(4.6, .375), (10.1, .1), (10.1, .5), (4.6, .775)], 0, J, *NE); m.box(10.1, 10.9, 0, J, .05, .5, *NE); m.box(10.5, 10.9, 0, 58, -8, .05, *NE); m.box(4.2, 4.6, 0, J, .4, 3, *NE); m.box(4.2, 5, 0, J, 3, 3.6, "#64748b", "#111")
m.box(-4, 4.2, 0, J, .6, 1.8, "#f8fafc", "#64748b")
m.box(5, 10, 0, J, .8, 3.8, "#cbd5e1", "#334155"); m.box(6, 8.8, 0, J, 3.8, 8, "#e2e8f0", "#334155"); m.box(6.9, 7.9, 0, J, 8, 42, "#dbeafe", "#60a5fa", .6)
m.box(6, 8.8, 0, J, 42, 46, "#e2e8f0", "#334155"); m.box(5, 10, 0, J, 46, 49.4, "#cbd5e1", "#334155"); m.box(5, 10, 0, D, 49.4, 50.4, "#fcd9a0", "#c99a4a")
# jamba del fondo, con la banda que sube
m.mad(0, 9, J, D, 0, 49.4); m.box(9, 10.1, J, D, 0, 49.4, "@osb", "#8a6428"); m.box(10.1, 10.5, J, D, .05, 49.4, AGUA, "#0e7490"); m.box(10.5, 10.9, J, 58, .05, 16, *NE)
m.ext([(10.9, .9), (18.4, .3), (18.4, .7), (10.9, 1.5)], 0, J - .5, CHAPA, "#334155"); m.box(18, 18.4, 0, J - .5, -1.7, .3, CHAPA, "#334155"); m.ext([(10.9, .9), (18.4, .3), (18.4, 3), (10.9, 3.8)], J - .5, J, CHAPA, "#334155")
for y in (0, 40): m.mad(10.9, 12.9, y, y + 4.5, -30, -4, f=OSC); m.mad(10.9, 12.9, y, y + 4.5, 54.4, 86, f=OSC)
siding(m, 12.9, 8, D, -30, -4)
m.mad(0, 4.5, 0, D, 50.4, 69.4); m.mad(4.5, 9, 0, D, 50.4, 69.4); m.box(0, 9, 0, D, 69.4, 86, "@lana", "#b9962f")
m.box(-.4, 0, 0, D, 50.4, 86, VAPOR, "#a33"); m.box(-1.7, -.4, 0, D, 50.4, 86, YESO, "#888"); m.box(-1.7, 5, 0, D, 49.4, 50.4, OSC, BO)
m.box(9, 10.1, 0, D, 50.4, 86, "@osb", "#8a6428"); m.box(10.1, 10.5, 0, D, 52, 58, CHAPA, "#334155"); m.box(10.1, 10.5, 0, D, 58, 86, AGUA, "#0e7490"); m.box(10.5, 10.9, 0, D, 53, 86, AGUA, "#0e7490")
m.ext([(10.1, 51.6), (17.4, 50), (17.4, 50.4), (10.1, 52)], 0, D, CHAPA, "#334155"); m.box(17, 17.4, 0, D, 48.2, 50, CHAPA, "#334155")
siding(m, 12.9, 8, D, 54, 86)
m.lab("l", (4, 0, 78), "Lana de vidrio 90 mm"); m.lab("l", (-1, 0, 72), "Placa de yeso"); m.lab("l", (2.2, 0, 58), "Dintel, según cálculo"); m.lab("l", (5.6, 0, 49.9), "Espuma de baja expansión"); m.lab("l", (7.4, 0, 30), "Vidrio"); m.lab("l", (4.8, 0, 2.8), "Sellado de aire, y reborde", "interior de la bandeja"); m.lab("l", (-3, 0, 1.2), "Alféizar interior"); m.lab("l", (4, 0, -2.2), "Solera del vano"); m.lab("l", (-.2, 0, -18), "Membrana interior")
m.lab("r", (14, 40, 74), "Siding sobre listones"); m.lab("r", (10.9, 10.7, 70), "Barrera de agua: baja por", "fuera de la babeta"); m.lab("r", (15, 34, 50.8), "Babeta con goterón"); m.lab("r", (15, 34, .9), "Alféizar metálico: 10 %,", "goterón y retorno lateral"); m.lab("r", (10.9, 56, 12), "La banda sube 15 cm", "por la jamba"); m.lab("r", (10.9, 10.7, -7.2), "Bandeja con 5 % hacia afuera:", "monta sobre la barrera"); m.lab("r", (11.9, 0, -18), "Cámara ventilada")
m.save("WF-VEN")

# 6 — Entrepiso: exterior a la derecha
m = W("wn", 3, "Vista 3D del encuentro de un entrepiso de madera con el muro exterior"); D = 128; Y = (0, 40, 80, 120)
for y in Y: m.mad(0, 9, y, y + 4.5, -52, -9)
for a, b in zip(Y, Y[1:]): m.box(0, 9, a + 4.5, b, -52, -9, "@lana", "#b9962f")
m.mad(0, 9, 0, D, -9, -4.5); m.mad(0, 9, 0, D, -4.5, 0); m.mad(4.5, 9, 0, D, 0, 19, f=OSC)
for y in Y: m.mad(-72, 4.5, y, y + 4.5, 0, 19)
m.box(-72, 9, 34, D, 19, 20.8, "@osb", "#8a6428"); m.box(0, 9, 0, 34, 19, 20.8, "@osb", "#8a6428")
m.mad(0, 9, 0, D, 20.8, 25.3)
for y in Y: m.mad(0, 9, y, y + 4.5, 25.3, 88)
for a, b in zip(Y[1:], Y[2:]): m.box(0, 9, a + 4.5, b, 25.3, 78, "@lana", "#b9962f")
m.box(-.4, 0, 48, D, 20.8, 82, VAPOR, "#a33"); m.box(-1.7, -.4, 60, D, 20.8, 78, YESO, "#888"); m.box(-72, -1.7, 66, D, 20.8, 22.4, "#c89b62", "#7d5a2c")
m.box(9, 9.25, 13, D, -4, 24.5, "#4ade80", "#15803d"); m.box(9.25, 10.1, 30, D, -52, 9.3, "@osb", "#8a6428"); m.box(9.25, 10.1, 30, D, 9.5, 82, "@osb", "#8a6428")
m.box(10.1, 10.4, 40.5, 44, -20, 48, "#94a3b8", "#334155", .6, lambda: [m.mul([[(10.4, 41.6, z), (10.4, 42.9, z), (10.4, 42.9, z + 1.3), (10.4, 41.6, z + 1.3)] for z in (-17, -12, 34, 39, 44)], "#111")])
m.box(10.1, 10.5, 56, D, -52, 76, AGUA, "#0e7490")
for y in (80, 120): m.mad(10.5, 12.5, y, y + 4.5, -52, 70, f=OSC)
siding(m, 12.5, 94, D, -52, 66)
m.lab("l", (4, 0, 70), "Montante de planta alta"); m.lab("l", (4, 0, 23), "Solera inferior"); m.lab("l", (-50, 80, 22.4), "Piso con manta"); m.lab("l", (-50, 44, 20.8), "Placa OSB 18 mm,", "pegada y clavada"); m.lab("l", (-50, 0, 10), "Vigas de entrepiso,", "según cálculo"); m.lab("l", (2, 0, 2), "Apoyo, según cálculo"); m.lab("l", (4, 0, -5), "Doble solera superior"); m.lab("l", (4, 0, -30), "Montante de planta baja")
m.lab("r", (9, 7, 12), "Viga de borde"); m.lab("r", (9.25, 21, 20), "Banda de transición: une las", "membranas, abierta al vapor"); m.lab("r", (10.4, 42, 26), "Fleje entre plantas,", "según cálculo; se sella"); m.lab("r", (10.1, 34, 9.4), "Junta entre placas OSB"); m.lab("r", (10.5, 66, 56), "Barrera de agua y viento", "continua"); m.lab("r", (12.5, 82, 40), "Listones"); m.lab("r", (14, 112, 0), "Siding")
m.save("WF-ENT")

# 7 — Muro, techo y alero: exterior a la derecha, la pendiente baja hacia afuera
m = W("wk", 2.9, "Vista 3D del encuentro de muro, techo de madera y alero"); D = 128; Y = (0, 40, 80, 120)
an = math.atan(.25); co, si = math.cos(an), math.sin(an)
G = lambda u, n: (9 - u * co + n * si, u * si + n * co)
def faja(u0, u1, n0, n1, y0, y1, f, st=BO, sw=.6, dec=None): m.ext([G(u0, n0), G(u1, n0), G(u1, n1), G(u0, n1)], y0, y1, f, st, sw, dec)
m.mad(0, 9, 0, D, -4.5, 0); m.mad(0, 9, 0, D, -9, -4.5); m.ext([(0, 0), (9, 0), (0, 2.25)], 0, D, OSC, BO)
for y in Y: m.mad(0, 9, y, y + 4.5, -62, -9); faja(-42, 52, 0, 14, y, y + 4.5, SECO)
for a, b in zip(Y, Y[1:]): m.box(0, 9, a + 4.5, b, -62, -9, "@lana", "#b9962f"); faja(2, 6.5, 0, 14, a + 4.5, b, OSC); faja(6.5, 52, .3, 13, a + 4.5, b, "@lana", "#b9962f")
m.box(3, 5.5, -.5, 0, -8, 11, "#475569", "#1e293b")
faja(-44.5, -42, -2, 14.6, 0, D, OSC)
faja(-42, 52, 14, 15.1, 24, D, "@osb", "#8a6428"); faja(-44.6, 52, 15.1, 15.5, 44, D, AGUA, "#0e7490"); faja(-44.6, -30, 15.1, 15.4, 27, 44, "#334155", "#111"); m.box(56.05, 56.4, 27, D, -4, 4.3, "#334155", "#111"); faja(-42.5, -42, 15.5, 17.4, 49, D, "#1e293b", "#111")
faja(9.7, 52, -.4, 0, 0, D, VAPOR, "#a33"); faja(11.8, 52, -1.7, -.4, 0, D, YESO, "#888"); m.box(-.4, 0, 0, D, -62, 1.8, VAPOR, "#a33"); m.box(-1.7, -.4, 0, D, -62, -.4, YESO, "#888")
faja(-42, 52, 15.5, 17.5, 49, 53.5, OSC); faja(-42, 52, 15.5, 17.5, 80, 84.5, OSC); faja(-42, 52, 15.5, 17.5, 120, 124.5, OSC)
for u in (-41, -12, 17, 46): faja(u, u + 4.5, 17.5, 19.5, 58, D, SECO)
def ondas(): return [m.lin([[(*G(-47, 21), 0)[:1] + (y,) + (G(-47, 21)[1],), (G(52, 21)[0], y, G(52, 21)[1])] for y in range(80, 128, 4)], "#5b6875", 1)]
faja(-47, 52, 19.5, 21, 76, D, "#a9b4bf", "#374151", .8, ondas)
x, z = G(-44.8, 11); m.box(x + .3, x + 11.3, 0, D, z - 8, z - 7.4, CHAPA, "#334155"); m.box(x + .3, x + .9, 0, D, z - 7.4, z - .5, CHAPA, "#334155"); m.box(x + 10.7, x + 11.3, 0, D, z - 7.4, z - 1.5, CHAPA, "#334155")
m.box(9, 10.1, 30, D, -62, -.4, "@osb", "#8a6428"); m.box(10.1, 10.5, 56, D, -62, -1, AGUA, "#0e7490")
for y in (80, 120): m.mad(10.5, 12.5, y, y + 4.5, -62, -5, f=OSC)
siding(m, 12.5, 94, D, -62, -5)
q = lambda u, n, y: (G(u, n)[0], y, G(u, n)[1])
m.lab("l", q(40, 21, 100), "Chapa: canales en el sentido", "de la pendiente"); m.lab("l", q(48, 19.5, 62), "Clavadera"); m.lab("l", q(44, 17.5, 51), "Listón a favor de", "la pendiente"); m.lab("l", q(49, 15.5, 46), "Barrera de agua y viento"); m.lab("l", q(46, 15.1, 28), "Placa OSB"); m.lab("l", q(40, 13, 14), "Lana de vidrio"); m.lab("l", q(36, 6, 0), "Tirante, según cálculo"); m.lab("l", (4, -.5, -3), "Conector, según cálculo", "(viento)"); m.lab("l", q(30, -.2, 0), "Membrana interior: se une", "sellada a la del muro"); m.lab("l", (2, 0, -7), "Doble solera superior"); m.lab("l", (4, 0, -40), "Montante")
m.lab("r", q(4, 14, 20), "Taco entre tirantes"); m.lab("r", q(-44, 8, 0), "Frentín"); m.lab("r", (56.4, 34, 1), "Babeta de alero: bajo la", "barrera, a la canaleta"); m.lab("r", q(-42.5, 16.4, 90), "Entrada de aire con malla;", "sale por la cumbrera"); m.lab("r", (x + 11.3, 40, z - 4), "Canaleta"); m.lab("r", (10.5, 66, -40), "La barrera del muro sube", "hasta el tirante"); m.lab("r", (14, 110, -46), "Siding")
m.save("WF-TEC")

# 8 — Muro en ducha: el local húmedo a la derecha
m = W("wh", 3.3, "Vista 3D por capas de un muro de wood frame en ducha"); D = 120
m.box(-34, 70, 0, D, -12, 0, *HA); m.box(0, 9, 0, D, 0, .5, "#111", "#111"); m.mad(0, 9, 0, D, .5, 5, f=IMP)
for y in (0, 40, 80): m.mad(0, 9, y, y + 4.5, 5, 108)
m.mad(0, 9, 4.5, 40, 62, 74, f=OSC); m.tubo((4.5, 15, 5), (4.5, 15, 62), 1.2, "#fca5a5", CAL); m.tubo((4.5, 28, 5), (4.5, 28, 62), 1.2, "#93c5fd", FRIA)
m.box(0, 9, 44.5, 80, 5, 98, "@lana", "#b9962f"); m.box(0, 9, 84.5, D, 5, 98, "@lana", "#b9962f")
m.box(-1.3, 0, 20, D, 1, 102, YESO, "#888"); m.box(-34, -1.3, 14, D, 0, 1.4, "#c89b62", "#7d5a2c")
m.box(9, 10.25, 52, D, 1, 98, "#a9d8ba", "#4d7c5a"); m.box(10.25, 10.7, 66, D, 4.6, 88, IMPER, "#6d28d9")
def az(): return [m.lin([[(11.6, 86, z), (11.6, D, z)] for z in (22, 40, 58)] + [[(11.6, y, 5.8), (11.6, y, 74)] for y in (104,)], "#f6e6dc", 1)]
m.box(10.7, 11.6, 86, D, 5.7, 74, CER, "#7d3f28", .6, az)
m.ext([(10.25, 0), (40, 0), (40, 3.6), (10.25, 4.2)], 24, D, GRIS, "#8d887c"); m.ext([(40, 0), (70, 0), (70, 4.2), (40, 3.6)], 24, 58, GRIS, "#8d887c"); m.ext([(54, 0), (70, 0), (70, 4.2), (54, 3.88)], 58, 74, GRIS, "#8d887c"); m.ext([(40, 0), (70, 0), (70, 4.2), (40, 3.6)], 74, D, GRIS, "#8d887c")
m.ext([(10.25, 4.2), (40, 3.6), (40, 4), (10.25, 4.6)], 44, D, IMPER, "#6d28d9"); m.ext([(40, 3.6), (70, 4.2), (70, 4.6), (40, 4)], 44, 58, IMPER, "#6d28d9"); m.ext([(54, 3.88), (70, 4.2), (70, 4.6), (54, 4.28)], 58, 74, IMPER, "#6d28d9"); m.ext([(40, 3.6), (70, 4.2), (70, 4.6), (40, 4)], 74, D, IMPER, "#6d28d9")
m.box(40, 54, 58, 74, 0, 5, "#475569", "#1e293b", .6, lambda: [m.lin([[(x, 59.5, 5), (x, 72.5, 5)] for x in range(42, 54, 2)], "#cbd5e1", 1)])
m.ext([(10.7, 4.6), (40, 4), (40, 5), (10.7, 5.6)], 74.5, D, CER, "#7d3f28", .6, lambda: [m.lin([[(10.7, 98, 5.6), (40, 98, 5)], [(26, 74.5, 5.28), (26, D, 5.28)]], "#f6e6dc", 1)]); m.ext([(40, 4), (70, 4.6), (70, 5.6), (40, 5)], 74.5, D, CER, "#7d3f28", .6, lambda: [m.lin([[(40, 98, 5), (70, 98, 5.6)], [(54, 74.5, 5.28), (54, D, 5.28)]], "#f6e6dc", 1)])
m.lab("l", (4, 0, 90), "Montante"); m.lab("l", (9, 7, 69), "Taco para grifería; pases", "con manguito sellado"); m.lab("l", (4.5, 15, 40), "Agua caliente y fría"); m.lab("l", (4, 0, 3), "Solera preservada"); m.lab("l", (-22, 30, 1.4), "Otro local"); m.lab("l", (-20, 0, -6), "Platea")
m.lab("r", (9, 48, 86), "Lana de vidrio"); m.lab("r", (10.25, 58, 80), "Placa cementicia"); m.lab("r", (10.7, 76, 70), "Impermeabilización"); m.lab("r", (11.6, 110, 60), "Cerámico pegado"); m.lab("r", (60, 100, 6), "Piso: 2 % hacia", "la rejilla"); m.lab("r", (50, 66, 5), "Desagüe con brida unida a", "la impermeabilización"); m.lab("r", (62, 50, 5.2), "La impermeabilización", "sigue en el piso"); m.lab("r", (62, 30, 4.8), "Carpeta con pendiente")
m.save("WF-HUM")

# 9 — Baño completo sobre platea: muro sanitario al fondo
m = W("wz", 1.72, "Vista 3D de un baño en wood frame, con el muro sanitario a la vista", ky=.4); A = 240; F = 130; T = 212
m.box(-14, A, 0, F + 14, -12.6, -12, "#1d4ed8", "#1d4ed8")
P1 = lambda x: -91 - .02 * x  # primario Ø 110, 2 %
m.comp(-14, A + 16, 60, F + 14, -108, -12.6, lambda: m.cano((180, F + 7, -13), (180, F + 7, -70), 2, tapa=False) + m.cano((20, F + 7, -13), (20, F + 7, P1(20)), 5.5, tapa=False) + m.cano((20, F + 7, P1(20)), (20, 92, P1(20)), 5.5)
    + m.cano((20, 92, P1(20)), (A + 14, 92, P1(A + 14)), 5.5) + m.cano((180, F + 7, -70), (51, 84, -72.8), 2, tapa=False) + m.cano((125, 92, -13), (125, 92, P1(125) + 3), 5.5, tapa=False)
    + m.cano((51, 82, -86), (62, 82, -86.3), 3.2, tapa=False) + m.cano((62, 82, -86.3), (74, 90, P1(74) + 2), 3.2, tapa=False) + m.cano((45, 82, -13), (45, 82, -94), 7.5, tapa=False))
m.box(-14, A, 0, F + 14, -12, 0, *HA)
# muro sanitario: montantes 2×6 (y entre F y F+14)
m.mad(-14, A, F, F + 14, 0, 4.5, f=IMP)
X = (0, 37.75, 77.75, 117.75, 157.75, 197.75, A - 4.5)
for x in X: m.mad(x, x + 4.5, F, F + 14, 4.5, T)
m.box(-14, A, F + 14, F + 15.3, 0, T, YESO, "#aaa")
vanos = [(a + 4.5, b) for a, b in zip(X, X[1:])]
m.mad(42.25, 77.75, F, F + 5, 107, 119, f=OSC); m.mad(42.25, 77.75, F, F + 5, 192, 204, f=OSC); m.mad(162.25, 197.75, F, F + 5, 74, 86, f=OSC)
m.tubo((20, F + 7, 4.5), (20, F + 7, T), 5.5)
def tramo(x0, x1, z, f, c):
    for a, b in vanos:
        i, j = max(a, x0), min(b, x1)
        if j - i > .5: m.tubo((i, F + 7, z), (j, F + 7, z), 1.1, f, c)
RO, AZ_ = "#f87171", "#60a5fa"
tramo(54, 213, 94, RO, CAL); tramo(68, 221, 101, AZ_, FRIA)
m.tubo((213, F + 7, 95.2), (213, F + 7, 99.8), 1.1, RO, CAL); m.tubo((213, F + 7, 102.2), (213, F + 7, T), 1.1, RO, CAL); m.tubo((222.2, F + 7, 99.9), (222.2, F + 7, T), 1.1, AZ_, FRIA)
for x, c in ((213, CAL), (222.2, FRIA)): m.box(x - 2.4, x + 2.4, F - .5, F + 5.8, 146, 152, "#e2e8f0", c, 1)
m.tubo((173, F + 7, 56), (173, F + 7, 74), 1.1, RO, CAL); m.tubo((187, F + 7, 56), (187, F + 7, 74), 1.1, AZ_, FRIA)
m.tubo((55, F + 7, 95.2), (55, F + 7, 113), 1.1, RO, CAL); m.tubo((69, F + 7, 102.2), (69, F + 7, 113), 1.1, AZ_, FRIA)
m.tubo((180, F + 7, 4.5), (180, F + 7, 46), 2.2)
# muro lateral terminado, a la izquierda
m.box(-14, -2.3, 0, F, 0, 4.5, IMP, BO); m.box(-14, -2.3, 0, F, 4.5, T, "@lana", "#b9962f"); m.box(-2.3, -1, 0, F, 0, T, "#a9d8ba", "#4d7c5a")
m.box(-1, -.5, 0, F, 0, 206, IMPER, "#6d28d9")
def azl(): return [m.lin([[(0, 26, z), (0, F, z)] for z in range(30, 180, 30)] + [[(0, y, 6), (0, y, 186)] for y in (56, 86, 116)], "#f6e6dc", .9)]
m.box(-.5, 0, 26, F, 6, 186, CER, "#7d3f28", .6, azl)
# fondo de la ducha: placa, impermeabilización y cerámico en escalera
m.box(0, 90, F - 1.3, F, 4.7, 84, "#a9d8ba", "#4d7c5a"); m.box(0, 90, F - 1.8, F - 1.3, 5.6, 72, IMPER, "#6d28d9")
m.box(0, 90, F - 2.7, F - 1.8, 6, 58, CER, "#7d3f28", .6, lambda: [m.lin([[(0, F - 2.7, z), (90, F - 2.7, z)] for z in (30, 54)] + [[(x, F - 2.7, 6), (x, F - 2.7, 58)] for x in (30, 60)], "#f6e6dc", .9)])
# piso en capas
def piso(y0, y1, z0, z1, f, st, dec=None):
    e = z1 - z0; h = lambda x: z0 + abs(x - 45) / 45 * .9
    m.ext([(0, h(0) if z0 else 0), (45, h(45) if z0 else 0), (45, h(45) + e), (0, h(0) + e)], y0, y1, f, st, .5); m.ext([(45, h(45) if z0 else 0), (90, h(90) if z0 else 0), (90, h(90) + e), (45, h(45) + e)], y0, y1, f, st, .5)
    m.box(90, A, y0, y1, h(90) if z0 else 0, h(90) + e, f, st, .5, dec)
piso(14, F - 2.7, 0, 3.7, GRIS, "#8d887c"); piso(28, F - 2.7, 3.7, 4.2, IMPER, "#6d28d9")
piso(42, F - 2.7, 4.2, 5.2, CER, "#7d3f28", lambda: [m.lin([[(x, 42, 6.1), (x, F - 2.7, 6.1)] for x in range(120, 240, 30)] + [[(90, y, 6.1), (A, y, 6.1)] for y in (72, 102)], "#f6e6dc", .9)])
m.comp(37, 53, 74, 90, 6.2, 6.4, lambda: [m.pol([(37, 74, 5.5), (53, 74, 5.5), (53, 90, 5.5), (37, 90, 5.5)], "#475569", "#1e293b", .8), m.lin([[(x, 76, 5.5), (x, 88, 5.5)] for x in range(39, 53, 2)], "#cbd5e1", .8)])
m.comp(89.6, 90.4, 46, F - 2.7, 6.2, 190, lambda: [m.pol([(90, 46, 6.2), (90, F - 2.7, 6.2), (90, F - 2.7, 190), (90, 46, 190)], "#93c5fd", "#3b82f6", 1.1, 'fill-opacity=".22"')])
# artefactos
m.box(114, 136, F - 11.5, F - 2, 6.1, 42, LOZA, "#64748b", .8); m.box(106, 144, F - 19, F - 1, 42, 78, LOZA, "#64748b", .8); m.box(121, 129, F - 13, F - 7, 78, 79.5, "#cbd5e1", "#64748b")
m.tronco(125, F - 38, 6.2, 11, 17, 40, 18, 26, hueco=None); m.tronco(125, F - 40, 40, 18.5, 20.5, 42, 18.5, 20.5, "#e2e8f0")
m.box(150, 210, F - 46, F, 70, 84, LOZA, "#64748b", .8, lambda: [m.plano([m.pr(180 + 23 * math.cos(t / 18 * math.pi), F - 25 + 16 * math.sin(t / 18 * math.pi), 84) for t in range(36)], "#dbe3ec", "#64748b", .7)])
m.box(178.5, 181.5, F - 7, F - 4, 84, 96, "#94a3b8", "#334155"); m.box(178.5, 181.5, F - 18, F - 7, 94, 96, "#94a3b8", "#334155")
m.tubo((180, F - 22, 52), (180, F - 22, 70), 2); m.tubo((180, F - 20, 50), (180, F, 50), 2)
for x, c in ((54, CAL), (68, FRIA)): m.box(x - 2.4, x + 2.4, F - 4, F, 111, 116, "#94a3b8", c, 1.1)
m.tubo((61, F + .5 - 1.8, 116.5), (61, F - 1.3, 197), .9, "#94a3b8", "#334155"); m.box(60, 62, F - 26, F - 2.4, 197, 199, "#94a3b8", "#334155"); m.tronco(61, F - 27, 193, 8, 8, 196, 5, 5, "#94a3b8", "#334155")
m.lab("l", (70, F, 198), "Tacos de refuerzo"); m.lab("l", (0, 40, 150), "Cerámico"); m.lab("l", (-.5, 12, 120), "Impermeabilización:", "toda la ducha"); m.lab("l", (-1.6, 0, 80), "Placa cementicia"); m.lab("l", (-8, 0, 50), "Lana de vidrio"); m.lab("l", (-8, 0, 2), "Solera preservada"); m.lab("l", (45, 82, 5.5), "Rejilla con brida"); m.lab("l", (20, 20, 4.2), "Carpeta: 2 % hacia", "la rejilla"); m.lab("l", (10, 0, -6), "Platea"); m.lab("l", (38, 80, -78), "Pileta de patio abierta,", "con cierre hidráulico"); m.lab("l", (68, 86, -89), "Ø 63, con ramal Y"); m.lab("r", (122, 110, -71.3), "Lavatorio, Ø 40"); m.lab("r", (130, 92, -76), "Bajada del inodoro"); m.lab("r", (A, 87, P1(A)), "Primario Ø 110 a cámara.", "Desagües dibujados más", "abajo para que se vean")
m.lab("r", (239, F, 190), "Muro técnico de 2×6,", "no portante"); m.lab("r", (222.2, F - .5, 149), "Llaves de paso"); m.lab("r", (208, F + 6, 94), "Agua caliente y fría por", "el centro del montante"); m.lab("r", (210, F - 30, 78), "Lavatorio"); m.lab("r", (180, F - 22, 58), "Sifón"); m.lab("r", (143, F - 32, 32), "Inodoro"); m.lab("l", (18, F + 2, 185), "Ventilación Ø 110,", "hasta el exterior"); m.lab("r", (225, 60, 6.1), "Cerámico"); m.lab("r", (225, 35, 5.1), "Impermeabilización"); m.lab("r", (89.6, 46, 130), "Mampara")
m.save("WF-BAN")

# 10 — Baño en planta alta: ramal entre vigas y bajada en un conducto propio, junto al muro portante
m = W("wx", 2.8, "Vista 3D de un entrepiso de baño en planta alta, con el ramal entre vigas y la bajada en un conducto técnico"); D = 134; L = 116; B = -13.5
m.mad(-33, -24, 0, D, -9, -4.5); m.mad(-33, -24, 0, D, -4.5, 0)
for y in (0, 40, 80, 120): m.mad(-33, -24, y, y + 4.5, -46, -9)
for a, b in ((4.5, 40), (44.5, 80), (84.5, 120)): m.box(-33, -24, a, b, -46, -9, "@lana", "#b9962f")
m.tubo((B, 22, -46), (B, 22, 1), 5.5)
for y in (40, 80, 120): m.mad(-33, L, y, y + 4.5, 0, 24)
m.mad(-33, -24, 0, 4.5, 0, 24)
m.comp(-24, L, 0, 4.5, 0, 24, lambda: [m.pol(q, SECO, BO, .8, 'fill-opacity=".22" stroke-dasharray="4 3"') for q in ([(-24, 0, 0), (L, 0, 0), (L, 0, 24), (-24, 0, 24)], [(-24, 0, 24), (L, 0, 24), (L, 4.5, 24), (-24, 4.5, 24)], [(L, 0, 0), (L, 4.5, 0), (L, 4.5, 24), (L, 0, 24)])])
m.comp(-20, 81, 15, 29, 1, 17, lambda: m.cano((B, 22, 1), (B, 22, 17), 5.5) + m.cano((B + 2, 22, 5), (0, 22, 8), 5.5, tapa=False) + m.cano((0, 22, 8), (50, 22, 9), 5.5) + m.cano((49, 22, 9), (51, 22, 9), 5.8, "#94a3b8", "#334155") + m.cano((30, 22, 9), (30, 22, 17), 5.5) + m.cano((82, 22, 13), (57, 22, 12.5), 3.2, tapa=False) + m.cano((57, 22, 12.5), (45, 19, 9), 3.2, tapa=False))
m.tubo((B, 22, 17), (B, 22, 24), 5.5); m.tubo((30, 22, 17), (30, 22, 28), 5.5)
m.box(81, 95, 15, 29, 4, 28, CLO, "#57534e", .8, lambda: [m.pol([(82, 16, 28), (94, 16, 28), (94, 28, 28), (82, 28, 28)], "#475569", "#1e293b", .6)])
m.box(-33, L, 44.5, D, 24, 25.8, "@osb", "#8a6428")
m.box(-33, -21, 0, 44.5, 24, 25.8, "@osb", "#8a6428"); m.box(-6, 0, 0, 44.5, 24, 25.8, "@osb", "#8a6428"); m.box(-21, -6, 0, 14, 24, 25.8, "@osb", "#8a6428"); m.box(-21, -6, 30, 44.5, 24, 25.8, "@osb", "#8a6428")
m.comp(-21, -6, 14, 30, 24, 25.8, lambda: [m.pol([(-21, 14, 25.8), (-6, 14, 25.8), (-6, 30, 25.8), (-21, 30, 25.8)], "#fb923c", "#9a3412", .8)])
m.mad(-33, -24, 0, D, 25.8, 30.3); m.mad(-4.5, 0, 0, D, 25.8, 30.3)
for y in (0, 40, 80, 120): m.mad(-33, -24, y, y + 4.5, 30.3, 92); m.mad(-4.5, 0, y, y + 4.5, 30.3, 92, f=OSC)
m.box(-33, -24, 4.5, 40, 30.3, 84, "@lana", "#b9962f"); m.box(-24, -22.75, 0, D, 25.8, 88, YESO, "#888")
m.tubo((B, 22, 25.8), (B, 22, 92), 5.5)
m.box(-4.5, 0, 44.5, 80, 30.3, 82, "@lana", "#b9962f"); m.box(-4.5, 0, 84.5, 120, 30.3, 82, "@lana", "#b9962f")
m.box(0, 1.25, 66, D, 26.2, 86, "#a9d8ba", "#4d7c5a"); m.box(1.25, 1.75, 78, D, 30.4, 78, IMPER, "#6d28d9"); m.box(1.75, 2.7, 94, D, 31.4, 68, CER, "#7d3f28", .6, lambda: [m.lin([[(2.7, 94, z), (2.7, D, z)] for z in (45, 58)] + [[(2.7, 114, 31.4), (2.7, 114, 68)]], "#f6e6dc", 1)])
m.box(0, L, 54, D, 25.8, 26.2, "#ea580c", "#9a3412"); m.box(1.25, L, 66, D, 26.2, 29.8, GRIS, "#8d887c"); m.box(1.25, L, 78, D, 29.8, 30.3, IMPER, "#6d28d9"); m.box(2.7, L, 94, D, 30.3, 31.3, CER, "#7d3f28", .6, lambda: [m.lin([[(x, 94, 31.3), (x, D, 31.3)] for x in (32, 62, 92)] + [[(2.7, 114, 31.3), (L, 114, 31.3)]], "#f6e6dc", 1)])
m.lab("l", (-28, 0, 70), "Muro portante"); m.lab("l", (B - 2, 17, 78), "Bajada y ventilación Ø 110,", "en un conducto técnico"); m.lab("l", (-28, 0, 28), "Solera entera, sin cortes"); m.lab("l", (-19, 15, 25.8), "Pase sellado, con", "protección al fuego"); m.lab("l", (-28, 0, 12), "Viga de entrepiso,", "según cálculo"); m.lab("l", (-28, 0, -4.5), "Doble solera superior,", "entera"); m.lab("l", (-28, 0, -30), "Muro alineado con", "el de arriba")
m.lab("r", (-1, 1, 88), "Bastidor del conducto,", "no portante"); m.lab("r", (2.7, 126, 55), "Cerámico"); m.lab("r", (100, 120, 31.3), "Cerámico: 2 % hacia la", "rejilla, en la ducha"); m.lab("r", (108, 88, 30.3), "Impermeabilización"); m.lab("r", (108, 72, 29.8), "Carpeta con malla"); m.lab("r", (108, 60, 26.2), "Manta: la separa del OSB"); m.lab("r", (108, 50, 25.8), "Placa OSB 18 mm"); m.lab("r", (90, 22, 28), "Desagüe sifónico con brida"); m.lab("r", (68, 19, 12.6), "Ø 63, con ramal Y a 45°"); m.lab("r", (106, 0, 5), "Viga de adelante,", "dibujada transparente"); m.lab("r", (33, 17, 25), "Bajada del inodoro"); m.lab("r", (51, 17, 7), "Tapa de acceso"); m.lab("r", (18, 17, 7), "Ramal Ø 110 entre vigas,", "con 2 % de pendiente")
m.save("WF-BPA")

if __name__ == "__main__":
    raiz = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
    destino = sys.argv[1] if len(sys.argv) > 1 else os.path.join(raiz, "public/catalogo/fichas/3d")
    for k, t in SVG3D.items():
        with open(os.path.join(destino, k.lower() + ".svg"), "w", encoding="utf-8") as f: f.write(t)
