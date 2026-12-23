"""Genera datos/nanokid.json a partir del SMILES (RDKit + MMFF94).

Uso:  python -m pip install rdkit numpy
      python herramientas/generar_molecula.py

La postura "de persona" se obtiene SOLO girando enlaces sencillos; el programa
comprueba que las longitudes y los ángulos no cambian y que no hay choques.
"""
import json
import sys
from pathlib import Path

import numpy as np
from rdkit import Chem, rdBase
from rdkit.Chem import AllChem
from rdkit.Chem.rdMolDescriptors import CalcMolFormula

sys.stdout.reconfigure(encoding="utf-8")
SMILES = "C1COC(O1)c2cc(C#CC(C)(C)C)c(cc2C#CC(C)(C)C)C#Cc3cc(C#CCCC)cc(C#CCCC)c3"
RVDW = {"H": 1.20, "C": 1.70, "O": 1.52}  # Bondi (1964), en angstroms

mol = Chem.AddHs(Chem.MolFromSmiles(SMILES))
formula = CalcMolFormula(mol)
assert formula == "C39H42O2" and mol.GetNumAtoms() == 83, (formula, mol.GetNumAtoms())

# --- 1. Varias conformaciones, optimizadas con MMFF94; se parte de la más estable
ids = AllChem.EmbedMultipleConfs(mol, 24, randomSeed=2003)
res = AllChem.MMFFOptimizeMoleculeConfs(mol, maxIters=20000, mmffVariant="MMFF94", numThreads=0)
assert all(c == 0 for c, _ in res), "MMFF94 no ha convergido"
best = min(range(len(res)), key=lambda i: res[i][1])
e_min = res[best][1]
P = mol.GetConformer(ids[best]).GetPositions()

el = [a.GetSymbol() for a in mol.GetAtoms()]
vec = [[n.GetIdx() for n in a.GetNeighbors()] for a in mol.GetAtoms()]
props = AllChem.MMFFGetMoleculeProperties(mol, mmffVariant="MMFF94")


def energia(X):
    m = Chem.Mol(mol, confId=ids[best])
    c = m.GetConformer(ids[best])
    for i, p in enumerate(X):
        c.SetAtomPosition(i, p.tolist())
    return AllChem.MMFFGetMoleculeForceField(m, props, confId=ids[best]).CalcEnergy()


def unit(v):
    return v / np.linalg.norm(v)


def lado(a, b):
    """Átomos que quedan en el lado de b al cortar el enlace a-b."""
    vistos, pila = {b}, [b]
    while pila:
        for n in vec[pila.pop()]:
            if n != a and n not in vistos:
                vistos.add(n)
                pila.append(n)
    assert a not in vistos, "enlace dentro de un anillo"
    return sorted(vistos)


def girar(X, a, b, grados):
    """Gira el lado de b alrededor del enlace sencillo a-b (Rodrigues)."""
    assert mol.GetBondBetweenAtoms(a, b).GetBondType() == Chem.BondType.SINGLE
    k, t = unit(X[b] - X[a]), np.radians(grados)
    idx = lado(a, b)
    v = X[idx] - X[b]
    Y = X.copy()
    Y[idx] = X[b] + v * np.cos(t) + np.cross(k, v) * np.sin(t) + np.outer(v @ k, k) * (1 - np.cos(t))
    return Y


def mejor_giro(X, a, b, puntua, paso=0.5):
    return max((girar(X, a, b, g) for g in np.arange(0, 360, paso)), key=puntua)


def normal(X, anillo):
    Q = X[anillo] - X[anillo].mean(0)
    return np.linalg.svd(Q)[2][2]


D = Chem.GetDistanceMatrix(mol)
R = np.array([RVDW[e] for e in el])
I, J = np.where(np.triu(D > 3))


def holgura(X):
    """Distancia mínima relativa (d / suma de radios) entre átomos a más de 3 enlaces."""
    d = np.linalg.norm(X[I] - X[J], axis=1) / (R[I] + R[J])
    k = d.argmin()
    return d[k], (I[k], J[k]), np.linalg.norm(X[I[k]] - X[J[k]])


# --- 2. Índices del SMILES
TORSO = [5, 6, 7, 14, 15, 16]
CADERA = [25, 26, 27, 33, 34, 40]
P0 = P.copy()

# --- 3. Marco del cuerpo: y = arriba (cintura -> cabeza), z = hacia el observador
y = unit(P[5] - P[14])
z = normal(P, TORSO)
z = unit(z - (z @ y) * y)
M = np.array([np.cross(y, z), y, z])
P = (P - P[TORSO].mean(0)) @ M.T
cz = np.array([0, 0, 1.0])

# --- 4. Postura, solo con giros de enlaces sencillos
P = mejor_giro(P, 24, 25, lambda X: abs(normal(X, CADERA) @ cz))            # caderas de frente
for a, b, me in ((9, 10, 11), (18, 19, 20)):                                 # manos
    P = mejor_giro(P, a, b, lambda X: X[me][1])
for a, b, c, d in ((29, 30, 31, 32), (36, 37, 38, 39)):                      # rodillas y pies
    P = mejor_giro(P, a, b, lambda X: -X[c][1])
    fuera = np.sign(P[b][0])
    P = mejor_giro(P, b, c, lambda X: fuera * X[d][0])


def cabeza(X):  # el anillo de dioxolano lo más de frente posible, sin choques
    Q = X[[0, 1, 2, 3, 4]]
    return abs(normal(X, [0, 1, 2, 3, 4]) @ cz) + 0.05 * Q[:, 1].mean() - (10 if holgura(X)[0] < 0.80 else 0)


P = mejor_giro(P, 5, 3, cabeza)
if P[[0, 1]].mean(0)[2] < 0:  # que la cabeza se incline hacia el observador
    P = P * [-1, 1, -1]  # giro rígido de 180° alrededor de y

# --- 5. Comprobaciones
def geom(X):
    L = [np.linalg.norm(X[b.GetBeginAtomIdx()] - X[b.GetEndAtomIdx()]) for b in mol.GetBonds()]
    A = []
    for j, ns in enumerate(vec):
        for m_, i in enumerate(ns):
            for k in ns[m_ + 1:]:
                A.append(np.degrees(np.arccos(np.clip(unit(X[i] - X[j]) @ unit(X[k] - X[j]), -1, 1))))
    return np.array(L), np.array(A)


(L0, A0), (L1, A1) = geom(P0), geom(P)
dL, dA = abs(L1 - L0).max(), abs(A1 - A0).max()
assert dL < 1e-6 and dA < 1e-3, (dL, dA)
h, par, dist = holgura(P)
assert h > 0.75, ("choque", h, par)
# misma mano: el cambio de marco no refleja la molécula
quiral = lambda X: np.sign(np.linalg.det([X[2] - X[3], X[4] - X[3], X[5] - X[3]]))
assert quiral(P0) == quiral(P)

r = lambda *ij: float(np.linalg.norm(P[ij[0]] - P[ij[1]]))
ang = lambda i, j, k: float(np.degrees(np.arccos(np.clip(unit(P[i] - P[j]) @ unit(P[k] - P[j]), -1, 1))))
P[:, 1] -= (P[:, 1].max() + P[:, 1].min()) / 2
P[:, 0] -= (P[:, 0].max() + P[:, 0].min()) / 2
alto_nucleos = float(np.ptp(P[:, 1]))
alto_vdw = float((P[:, 1] + R).max() - (P[:, 1] - R).min())
e_pose = energia(P)

# --- 6. Partes del cuerpo (cada hidrógeno va con su átomo pesado)
PARTES = {
    "cabeza": [[0, 1, 2, 3, 4]],
    "torso": [TORSO],
    "cintura": [[23, 24]],
    "brazos": [[8, 9], [17, 18]],
    "manos": [[10, 11, 12, 13], [19, 20, 21, 22]],
    "cadera": [CADERA],
    "piernas": [[28, 29], [35, 36]],
    "pies": [[30, 31, 32], [37, 38, 39]],
}
parte = [None] * 83
for nombre, grupos in PARTES.items():
    for g in grupos:
        for i in g:
            for k in [i] + [n for n in vec[i] if el[n] == "H"]:
                assert parte[k] is None
                parte[k] = nombre
assert all(parte)
anclas = {"manos": [10, 19], "pies": [31, 38]}  # átomo concreto; el resto, centro del grupo

orden = {Chem.BondType.SINGLE: 1, Chem.BondType.TRIPLE: 3, Chem.BondType.AROMATIC: 1.5}
datos = {
    "nombre": "NanoKid", "formula": formula, "smiles": SMILES,
    "metodo": f"RDKit {rdBase.rdkitVersion}, MMFF94; postura por giro de enlaces sencillos",
    "unidad": "angstrom",
    "altura": {"entre_nucleos": round(alto_nucleos, 2), "con_van_der_waals": round(alto_vdw, 2)},
    "radios_vdw": RVDW,
    "atomos": [{"e": e, "p": [round(float(v), 4) for v in p], "parte": q} for e, p, q in zip(el, P, parte)],
    "enlaces": [{"a": b.GetBeginAtomIdx(), "b": b.GetEndAtomIdx(), "orden": orden[b.GetBondType()]}
                for b in mol.GetBonds()],
    "anillos_aromaticos": [TORSO, CADERA],
    "partes": {n: {"anclas": [[a] for a in anclas[n]] if n in anclas else g} for n, g in PARTES.items()},
}
salida = Path(__file__).resolve().parent.parent / "datos" / "nanokid.json"
txt = json.dumps(datos, ensure_ascii=False, separators=(",", ":"))
salida.write_text(txt.replace('{"e"', '\n{"e"').replace('{"a"', '\n{"a"'), encoding="utf-8")

n = {o: sum(b["orden"] == o for b in datos["enlaces"]) for o in (1, 1.5, 3)}
print(f"Fórmula {formula}, {len(el)} átomos, {len(datos['enlaces'])} enlaces {n}")
print(f"Cambio máx. por la postura: {dL:.1e} Å en longitudes, {dA:.1e}° en ángulos")
print(f"Contacto más corto (>3 enlaces): {el[par[0]]}{par[0]}···{el[par[1]]}{par[1]} {dist:.2f} Å = {h:.2f} x suma de radios")
print(f"C≡C {r(8, 9):.3f} Å, C-C arom. {r(5, 6):.3f} Å, C-O {r(2, 3):.3f} Å; ángulo C-C≡C {ang(7, 8, 9):.1f}°, {ang(8, 9, 10):.1f}°")
print(f"MMFF94: mínimo {e_min:.2f}, postura {e_pose:.2f} -> +{e_pose - e_min:.2f} kcal/mol")
print(f"Alto {alto_nucleos:.2f} Å entre núcleos, {alto_vdw:.2f} Å con radios de vdW; ancho {np.ptp(P[:, 0]):.2f} Å, fondo {np.ptp(P[:, 2]):.2f} Å")
for nombre, i in (("cabeza", 0), ("mano A", 10), ("mano B", 19), ("pie A", 32), ("pie B", 39)):
    print(f"  {nombre}: {np.round(P[i], 1)}")
