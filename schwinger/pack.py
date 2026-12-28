# python3 pack.py light.npz medium.npz heavy.npz ../data/string.bin
# The field averaged over neighbouring links (staggered fermions alternate from site to site),
# with the empty vacuum taken off, for t = 0 to 80 in steps of 0.5, as 16-bit integers x 10000.
import sys, numpy as np
o = []
for f in sys.argv[1:-1]:
    d = np.load(f); E = (d['F'] + d['X'])[:161]; s = E.copy(); s[:, 1:-1] = (E[:, :-2] + 2 * E[:, 1:-1] + E[:, 2:]) / 4
    o.append(np.round(s * 1e4).astype('<i2')); print(f, s.shape, s.min().round(3), s.max().round(3))
np.stack(o).tofile(sys.argv[-1])
