# python3 run.py N g m D v T chi out.npz
import sys, time, numpy as np
from schwinger import *
N, g, m, D, v, T, chi, out = int(sys.argv[1]), *map(float, sys.argv[2:7]), int(sys.argv[7]), sys.argv[8]
dt = float(sys.argv[9]) if len(sys.argv) > 9 else .1; every = round(.5 / dt); t0 = time.time()
c = Chain(N, g, m, chi=chi, tol=1e-7); c.ground(((.2, 80), (.05, 60), (.01, 40)))
vac, vac2 = c.flux(), c.flux2(); f = pull(N, D, v); F, F2, X = [], [], []; c.lost = 0; print('ground', round(time.time() - t0), 's dim', c.dims(), flush=True)
for n in range(round(T / dt) + 1):
    if n % every == 0:
        e = f(n * dt); c.e = e; F.append(c.flux() - vac); F2.append(c.flux2() - vac2); X.append(e[:N - 1])
        if n % (every * 10) == 0: print('t %.0f dim %d lost %.1e mid %.2f  %ds' % (n * dt, c.dims(), c.lost, F[-1][N // 2] + e[N // 2], time.time() - t0), flush=True)
        np.savez(out, F=F, F2=F2, X=X, g=g, m=m, D=D)
    c.step(dt, f, n * dt)
