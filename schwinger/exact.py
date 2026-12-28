# the same dynamics by exact diagonalisation on a short chain
import numpy as np, itertools, sys
from schwinger import *
N, g, m = 10, .6, .3; J = g * g / 2
st = [s for s in itertools.product((0, 1), repeat=N) if sum(Q(i, s[i]) for i in range(N)) == 0]; ix = {s: k for k, s in enumerate(st)}
Ls = np.array([np.cumsum([Q(i, s[i]) for i in range(N)])[:-1] for s in st]); ms = np.array([sum(m * (s[i] if i % 2 == 0 else -s[i]) for i in range(N)) for s in st])
K = np.zeros((len(st),) * 2)
for s in st:
    for i in range(N - 1):
        if s[i] != s[i + 1]: t = list(s); t[i], t[i + 1] = t[i + 1], t[i]; K[ix[s], ix[tuple(t)]] = .5
H = lambda e: K + np.diag(ms + J * np.sum((Ls + e[:N - 1]) ** 2, 1))
w, v = np.linalg.eigh(H(np.zeros(N))); psi = v[:, 0].astype(complex)
c = Chain(N, g, m, chi=64, tol=1e-13); c.ground(); print('ground energy exact %.7f  mps %.7f' % (w[0], c.energy()))
f = pull(N, 4, .7); dt = .05; worst = 0
for n in range(400):
    h = H(f(n * dt + dt / 2)); a, u = np.linalg.eigh(h); psi = u @ (np.exp(-1j * a * dt) * (u.T @ psi)); c.step(dt, f, n * dt)
    worst = max(worst, np.max(np.abs(c.flux() - (np.abs(psi) ** 2) @ Ls)))
print('largest difference in the electric field over t = 20: %.1e' % worst)
