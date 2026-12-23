"""Dibuja la tarjeta A5 (tarjeta/tarjeta.svg). Original, sin simetrías ni repeticiones.
Uso: python herramientas/generar_tarjeta.py   (solo necesita numpy)
Después: node herramientas/exportar_tarjeta.mjs  -> PDF, PNG y .mind
"""
import json
from pathlib import Path
import numpy as np

RAIZ = Path(__file__).resolve().parent.parent
rng = np.random.default_rng(391422003)
X0, Y0, W, H = 10, 10, 128, 190  # zona de dibujo en mm (margen blanco: las impresoras no llegan al borde)
TINTA, PAPEL = "#0b1a24", "#fffdf6"
out = []
add = out.append

# --- Mosaico de triángulos irregulares (Delaunay, Bowyer-Watson)
pts = []
for _ in range(9000):
    p = rng.random(2) * [W, H] + [X0, Y0]
    paso = 6.5 + 9 * (0.5 + 0.5 * np.sin(p[0] * 0.047 + 1.3) * np.cos(p[1] * 0.031 + 0.4))  # densidad variable
    if all(np.hypot(*(p - q)) > paso for q in pts):
        pts.append(p)
borde = [(X0 - 20, Y0 - 25), (X0 + W + 24, Y0 - 18), (X0 + W + 19, Y0 + H + 27), (X0 - 23, Y0 + H + 21),
         (X0 + W * .43, Y0 - 22), (X0 + W * .61, Y0 + H + 24), (X0 - 21, Y0 + H * .37), (X0 + W + 22, Y0 + H * .58)]
P = np.array(pts + borde)
sup = np.array([[-900, -700], [1100, -700], [70, 1500]])
Q = np.vstack([P, sup])
n = len(P)


def circ(t):
    a, b, c = Q[list(t)]
    m = 2 * np.array([b - a, c - a])
    o = np.linalg.solve(m, [b @ b - a @ a, c @ c - a @ a])
    return o, np.hypot(*(o - a))


tri = {(n, n + 1, n + 2): circ((n, n + 1, n + 2))}
for i in range(n):
    malos = [t for t, (o, r) in tri.items() if np.hypot(*(Q[i] - o)) < r]
    ar = {}
    for t in malos:
        for e in ((t[0], t[1]), (t[1], t[2]), (t[0], t[2])):
            ar[e] = ar.get(e, 0) + 1
        del tri[t]
    for e, k in ar.items():
        if k == 1:
            t = tuple(sorted((*e, i)))
            tri[t] = circ(t)
TONOS = ["#0f2a3a", "#174a63", "#0b4fb8", "#2f8f9d", "#8cc7c4", "#e9f1ee", "#ffb300", "#ffd977", "#d9140e", "#f4ede0", "#5b6f7c", "#213038"]
PESO = np.array([13, 12, 9, 10, 10, 13, 5, 6, 3, 9, 6, 9.0])
for t in tri:
    if max(t) >= n:
        continue
    c = TONOS[rng.choice(len(TONOS), p=PESO / PESO.sum())]
    add(f'<polygon points="{" ".join(f"{x:.2f},{y:.2f}" for x, y in Q[list(t)])}" fill="{c}" stroke="{TINTA}" stroke-width=".25"/>')

# --- Trazos sueltos sobre el mosaico
for _ in range(70):
    x, y = rng.random(2) * [W, H] + [X0, Y0]
    a, l = rng.random() * 180, 2 + rng.random() * 7
    col = rng.choice([TINTA, PAPEL, "#ffb300"])
    forma = rng.integers(4)
    g = f'transform="translate({x:.1f} {y:.1f}) rotate({a:.0f})" stroke="{col}" stroke-width="{.5 + rng.random() * .9:.2f}" fill="none"'
    if forma == 0: add(f'<path {g} d="M0 0h{l:.1f}l-1.200 {l * .5:.1f}"/>')
    elif forma == 1: add(f'<circle {g} r="{l * .28:.1f}"/>')
    elif forma == 2: add(f'<path {g} d="M0 0l{l * .4:.1f} -1.800l{l * .3:.1f} 2.500l{l * .4:.1f} -2"/>')
    else: add(f'<path {g} d="M0 0h{l * .6:.1f}l-1.500 2z"/>')


def pegatina(x, y, rot, esc, cuerpo):
    add(f'<g transform="translate({x} {y}) rotate({rot}) scale({esc})">{cuerpo}</g>')


def texto(x, y, s, t, fill=TINTA, ancla="middle", peso=800):
    return f'<text x="{x}" y="{y}" font-size="{s}" fill="{fill}" text-anchor="{ancla}" font-weight="{peso}">{t}</text>'


def ficha(z, sim, masa, col, fg=TINTA):
    return (f'<rect x="-9" y="-10.500" width="18" height="21" rx="1.500" fill="{col}" stroke="{PAPEL}" stroke-width="2.600"/>'
            f'<rect x="-9" y="-10.500" width="18" height="21" rx="1.500" fill="{col}" stroke="{TINTA}" stroke-width=".7"/>'
            + texto(-7, -5.6, 4, z, fg, "start") + texto(0, 4.6, 12, sim, fg) + texto(0, 8.8, 3, masa, fg, peso=600))


# --- Pegatinas (cada una distinta, con giro y tamaño propios)
pegatina(119, 27, 11, 1.05, ficha(6, "C", "12,011", "#3b3e42", PAPEL))
pegatina(24, 81, -17, .78, ficha(1, "H", "1,008", PAPEL))
pegatina(125, 92, 7, .9, ficha(8, "O", "15,999", "#e8413a", PAPEL))
matraz = "M-3.500 -14h7M-2.500 -14v9L-10.500 9q-1.600 4 2.600 4h15.800q4.200 0 2.600 -4L2.500 -5v-9"
pegatina(27, 159, -9, 1.15,
         f'<path d="{matraz}" fill="{PAPEL}" stroke="{PAPEL}" stroke-width="4" stroke-linejoin="round"/>'
         f'<path d="M-7.300 3.500L-10.300 9.300q-1.200 3.500 2.400 3.500h15.800q3.600 0 2.400 -3.500L6 1Q2 5 -1.500 2.800T-7.300 3.500z" fill="#ffb300"/>'
         f'<path d="{matraz}" fill="none" stroke="{TINTA}" stroke-width="1.500" stroke-linejoin="round" stroke-linecap="round"/>'
         f'<circle cx="-2" cy="7.500" r="1.700" fill="{PAPEL}"/><circle cx="3.200" cy="9.300" r="1.100" fill="{PAPEL}"/><circle cx=".6" cy="-2" r="1.200" fill="{TINTA}"/><circle cx="-.9" cy="-8" r=".8" fill="{TINTA}"/>')
pegatina(118, 60, 0, 1,
         f'<g fill="none" stroke="{PAPEL}" stroke-width="3.800"><ellipse rx="13" ry="4.600" transform="rotate(24)"/><ellipse rx="11.500" ry="4" transform="rotate(83)"/><ellipse rx="12.500" ry="4.300" transform="rotate(-38)"/></g>'
         f'<g fill="none" stroke="{TINTA}" stroke-width="1.300"><ellipse rx="13" ry="4.600" transform="rotate(24)"/><ellipse rx="11.500" ry="4" transform="rotate(83)"/><ellipse rx="12.500" ry="4.300" transform="rotate(-38)"/></g>'
         f'<circle r="2.900" fill="#d9140e" stroke="{TINTA}" stroke-width=".8"/><circle cx="11.900" cy="5.300" r="1.600" fill="#0b4fb8"/><circle cx="-2.500" cy="-10.600" r="1.600" fill="#0b4fb8"/><circle cx="-7.500" cy="8.300" r="1.600" fill="#0b4fb8"/>')
hexa = lambda r: "M" + "L".join(f"{r * np.cos(np.radians(a)):.2f} {r * np.sin(np.radians(a)):.2f}" for a in range(0, 360, 60)) + "z"
pegatina(23, 119, 19, 1, f'<path d="{hexa(10.5)}" fill="#8cc7c4" stroke="{PAPEL}" stroke-width="3.500"/><path d="{hexa(9.5)}" fill="#8cc7c4" stroke="{TINTA}" stroke-width="1.700"/><circle r="5.200" fill="none" stroke="{TINTA}" stroke-width="1.200"/>')
regla = "".join(f'<path d="M{i * 2 - 17} -4.500v{[4.2, 2, 2, 2, 2, 3][i % 5 if i % 10 != 5 else 5]}" stroke="{TINTA}" stroke-width=".55"/>' for i in range(18))
pegatina(82, 151, 13, 1, f'<rect x="-19" y="-5" width="38" height="10" fill="#ffd977" stroke="{PAPEL}" stroke-width="3"/><rect x="-19" y="-5" width="38" height="10" fill="#ffd977" stroke="{TINTA}" stroke-width=".8"/>{regla}' + texto(3, 3.7, 5, "2 nm"))
est = "M" + "L".join(f"{r * np.cos(a):.1f} {r * np.sin(a):.1f}" for a, r in zip(np.sort(rng.random(23) * .16 + np.arange(23) * 2 * np.pi / 23), np.where(np.arange(23) % 2, 9.0, 13.5) + rng.random(23) * 2)) + "z"
pegatina(29, 32, -12, 1, f'<path d="{est}" fill="#ffb300" stroke="{TINTA}" stroke-width="1"/>' + texto(0, 2.6, 7.4, "C≡C"))

# --- La molécula, plana y grande, como pegatina principal
d = json.loads((RAIZ / "datos" / "nanokid.json").read_text(encoding="utf-8"))
E = 6.1
xy = [(a["p"][0] * E, -a["p"][1] * E) for a in d["atomos"]]
g = [f'<path d="M{xy[b["a"]][0]:.2f} {xy[b["a"]][1]:.2f}L{xy[b["b"]][0]:.2f} {xy[b["b"]][1]:.2f}" stroke="{PAPEL}" stroke-width="7.500"/>' for b in d["enlaces"]]
g += [f'<circle cx="{x:.2f}" cy="{y:.2f}" r="{3.6 if a["e"] == "H" else 4.9}" fill="{PAPEL}"/>' for (x, y), a in zip(xy, d["atomos"])]
for b in d["enlaces"]:
    p, q = np.array(xy[b["a"]]), np.array(xy[b["b"]])
    nrm = np.array([-(q - p)[1], (q - p)[0]]) / max(np.hypot(*(q - p)), 1e-6)
    for s in ((-1.35, 0, 1.35) if b["orden"] == 3 else (0,)):
        u, v = p + nrm * s, q + nrm * s
        g.append(f'<path d="M{u[0]:.2f} {u[1]:.2f}L{v[0]:.2f} {v[1]:.2f}" stroke="{TINTA}" stroke-width="{.75 if b["orden"] == 3 else 1.7}"/>')
for an in d["anillos_aromaticos"]:
    c = np.mean([xy[i] for i in an], axis=0)
    g.append(f'<circle cx="{c[0]:.2f}" cy="{c[1]:.2f}" r="6.200" fill="#ffd977"/><circle cx="{c[0]:.2f}" cy="{c[1]:.2f}" r="4.600" fill="none" stroke="#0b4fb8" stroke-width="1.500"/>')
for i in sorted(range(83), key=lambda i: d["atomos"][i]["p"][2]):
    e = d["atomos"][i]["e"]
    g.append(f'<circle cx="{xy[i][0]:.2f}" cy="{xy[i][1]:.2f}" r="{ {"H": 1.7, "C": 2.9, "O": 3.5}[e]}" fill="{ {"H": "#fff", "C": "#2b2e31", "O": "#d9140e"}[e]}" stroke="{TINTA}" stroke-width=".6"/>')
pegatina(71, 91, -6, 1, "".join(g))

# --- Rótulo
pegatina(83, 181, -4, 1, f'<path d="M-50 -10.500L48 -13L52 9L-46 13z" fill="{TINTA}" stroke="{PAPEL}" stroke-width="2"/>'
         + f'<text x="-43" y="4.500" font-size="15.500" font-weight="900" fill="{PAPEL}" letter-spacing="-.5">Nano<tspan fill="#ffb300">Kid</tspan></text>'
         + f'<text x="21.500" y="2.500" font-size="6.300" font-weight="700" fill="{PAPEL}">C<tspan font-size="4.200" dy="1.400">39</tspan><tspan dy="-1.400">H</tspan><tspan font-size="4.200" dy="1.400">42</tspan><tspan dy="-1.400">O</tspan><tspan font-size="4.200" dy="1.400">2</tspan></text>')

svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 148 210" width="148mm" height="210mm" font-family="\'Segoe UI\',Arial,sans-serif">'
       f'<rect width="148" height="210" fill="#fff"/><clipPath id="z"><rect x="{X0}" y="{Y0}" width="{W}" height="{H}"/></clipPath>'
       f'<g clip-path="url(#z)" stroke-linecap="round">{"".join(out)}</g>'
       f'<rect x="{X0}" y="{Y0}" width="{W}" height="{H}" fill="none" stroke="{TINTA}" stroke-width=".8"/></svg>')
(RAIZ / "tarjeta" / "tarjeta.svg").write_text(svg, encoding="utf-8")
print("tarjeta/tarjeta.svg", len(tri), "triángulos")
