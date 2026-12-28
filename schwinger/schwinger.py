"""String breaking in the lattice Schwinger model (QED in one dimension of space).

Kogut-Susskind Hamiltonian, staggered fermions, open ends, lattice spacing 1:
  H = 1/2 sum (s+ s- + h.c.) + m sum (-1)^n n_n + g^2/2 sum (L_n + e_n)^2
Gauss's law fixes the electric flux L_n on each link, and L_n is exactly the U(1) label of the
matrix-product-state bond, so the field energy never needs a truncated link space.
Two outside charges are pulled apart; e_n(t) is the flux they carry between them.

Matrix product state, second-order Trotter steps (TEBD), Hastings' update, truncated by discarded weight.
"""
import numpy as np, sys, time, os
from concurrent.futures import ThreadPoolExecutor

Q = lambda i, s: s if i % 2 == 0 else s - 1            # charge of site i when s = 0 or 1

class Chain:
    def __init__(c, N, g, m, chi=120, tol=1e-8, pool=None):
        c.N, c.J, c.m, c.chi, c.tol, c.pool = N, g * g / 2, m, chi, tol, pool
        c.e = np.zeros(N); c.lost = 0.0
        c.B = [{(0, 0 if i % 2 == 0 else 1): np.ones((1, 1), complex)} for i in range(N)]   # empty lattice, no flux
        c.lam = [{0: np.ones(1)} for _ in range(N + 1)]                                     # lam[i]: link to the left of site i
    def mass(c, i, s): return c.m * (s if i % 2 == 0 else -s)
    def gate(c, i, dt):
        """exp(-i h dt) on sites i, i+1 for each flux ql coming in; returns function of ql -> (d00, 2x2, d11)"""
        wl = 1.0 if i == 0 else 0.5; wr = 1.0 if i + 1 == c.N - 1 else 0.5
        en = lambda ql, s, t: c.J * (ql + Q(i, s) + c.e[i]) ** 2 + wl * c.mass(i, s) + wr * c.mass(i + 1, t)
        def f(ql):
            a, b = en(ql, 1, 0), en(ql, 0, 1); w = 0.5; k = (a + b) / 2; d = (a - b) / 2; r = np.sqrt(d * d + w * w)
            C, Sn = np.cos(r * dt), -1j * np.sin(r * dt) / r; p = np.exp(-1j * k * dt)
            return np.exp(-1j * en(ql, 0, 0) * dt), p * np.array([[C + Sn * d, Sn * w], [Sn * w, C - Sn * d]]), np.exp(-1j * en(ql, 1, 1) * dt)
        return f
    def bond(c, i, dt):
        A, B, lam = c.B[i], c.B[i + 1], c.lam[i]; f = c.gate(i, dt); C = {}
        for (ql, s), a in A.items():
            for t in (0, 1):
                b = B.get((ql + Q(i, s), t))
                if b is not None: C[ql, s, t] = a @ b
        G = {}
        for ql in {k[0] for k in C}:
            d0, u, d1 = f(ql)
            if (ql, 0, 0) in C: G[ql, 0, 0] = d0 * C[ql, 0, 0]
            if (ql, 1, 1) in C: G[ql, 1, 1] = d1 * C[ql, 1, 1]
            x, y = C.get((ql, 1, 0)), C.get((ql, 0, 1))
            if x is not None or y is not None:
                z = np.zeros_like(x if x is not None else y); x = z if x is None else x; y = z if y is None else y
                G[ql, 1, 0] = u[0, 0] * x + u[0, 1] * y; G[ql, 0, 1] = u[1, 0] * x + u[1, 1] * y
        blocks = {}
        for (ql, s, t) in G: blocks.setdefault(ql + Q(i, s), (set(), set())); blocks[ql + Q(i, s)][0].add((ql, s)); blocks[ql + Q(i, s)][1].add(t)
        out = []
        for qm, (rows, cols) in blocks.items():
            rows, cols = sorted(rows), sorted(cols); dr = {}; dc = {}
            for ql, s in rows:
                for t in cols:
                    if (ql, s, t) in G: dr[ql, s], dc[t] = G[ql, s, t].shape
            M = np.block([[G.get((ql, s, t), np.zeros((dr[ql, s], dc[t]))) for t in cols] for ql, s in rows])
            L = np.concatenate([lam[ql] for ql, s in rows]); X = L[:, None] * M
            try: U, S, V = np.linalg.svd(X, full_matrices=False)
            except np.linalg.LinAlgError: U, S, V = np.linalg.svd(X + 1e-14 * np.random.randn(*X.shape), full_matrices=False)
            out.append((qm, rows, cols, dr, dc, M, S, V))
        al = np.sort(np.concatenate([o[6] for o in out]))[::-1]; n2 = np.sum(al ** 2); cum = np.cumsum(al[::-1] ** 2)[::-1] / n2
        keep = min(c.chi, int(np.sum(cum > c.tol))); cut = al[keep - 1]; kept = np.sum(al[:keep] ** 2); nrm = np.sqrt(kept)
        nl, nA, nB = {}, {}, {}
        for qm, rows, cols, dr, dc, M, S, V in out:
            k = int(np.sum(S >= cut));
            if not k: continue
            nl[qm] = S[:k] / nrm; V = V[:k]; P = M @ V.conj().T / nrm; r = 0
            for key in rows: nA[key] = P[r:r + dr[key]]; r += dr[key]
            r = 0
            for t in cols: nB[qm, t] = V[:, r:r + dc[t]]; r += dc[t]
        c.B[i], c.B[i + 1], c.lam[i + 1] = nA, nB, nl
        return 1 - kept / n2
    def layer(c, odd, dt):
        idx = range(odd, c.N - 1, 2); r = list(c.pool.map(lambda i: c.bond(i, dt), idx)) if c.pool else [c.bond(i, dt) for i in idx]
        c.lost += max(r)
    def step(c, dt, efun=None, t=0):
        if efun is not None: c.e = efun(t + (dt.real if isinstance(dt, complex) else dt) / 2)
        c.layer(0, dt / 2); c.layer(1, dt); c.layer(0, dt / 2)
    def flux(c):  return np.array([sum(q * np.sum(l ** 2) for q, l in c.lam[i + 1].items()) for i in range(c.N - 1)])
    def flux2(c): return np.array([sum((q + c.e[i]) ** 2 * np.sum(l ** 2) for q, l in c.lam[i + 1].items()) for i in range(c.N - 1)])
    def dims(c):  return max(sum(len(l) for l in x.values()) for x in c.lam)
    def energy(c):
        E = c.J * np.sum(c.flux2()) + sum(sum(c.mass(i, s) * np.sum((c.lam[i][q][:, None] * abs(a)) ** 2) for (q, s), a in c.B[i].items()) for i in range(c.N))
        for i in range(c.N - 1):                          # hopping
            for q in c.lam[i]:
                a, b, d, e = c.B[i].get((q, 1)), c.B[i + 1].get((q + Q(i, 1), 0)), c.B[i].get((q, 0)), c.B[i + 1].get((q + Q(i, 0), 1))
                if any(x is None for x in (a, b, d, e)): continue
                l = c.lam[i][q][:, None]; E += np.sum((l * (a @ b)).conj() * (l * (d @ e))).real
        return E
    def ground(c, sched=((.2, 60), (.05, 120), (.01, 100))):
        for dt, n in sched:
            for _ in range(n): c.step(-1j * dt)
        for _ in range(4): c.step(1e-9)                   # tidy the gauge

def pull(N, D, v, soft=1.5):
    """flux carried by two outside charges that leave the middle at speed v and stop D apart"""
    x = np.arange(N) + 0.5 - N / 2
    def f(t):
        h = D / 2 * np.tanh(v * t / (D / 2)) if D else 0  # eases to a stop
        return 0.5 * (np.tanh((x + h) / soft) - np.tanh((x - h) / soft))
    return f
