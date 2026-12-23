# The picture on the home page

`vacuum.c` samples one configuration of the SU(3) gluon field on a periodic lattice (no quarks), smooths it with the Wilson flow, and writes out the topological charge density. `pack.py` turns that into the 8-bit file the page loads.

```
gcc -O3 -march=native -ffast-math -fopenmp vacuum.c -o vacuum -lm
./vacuum 24 48 5.85 130 2.5 11 out.bin
python3 pack.py out.bin.t0.75 24 48 ../data/vacuum.bin
```

- Lattice: 24 x 24 x 24 x 48 sites, Wilson action, beta = 5.85, 130 sweeps from a cold start (each one heat-bath and three over-relaxation passes). The spacing is about 0.12 fm, so the box is about 3 fm across.
- Shown: flow time t/a^2 = 0.75, which smooths over about 0.3 fm. Surfaces are drawn at 12.5% of the strongest peaks.
- Checks on this run: mean plaquette 0.5751 and t0/a^2 = 1.85. The Necco-Sommer scale formula with sqrt(8 t0) = 0.948 r0 also gives 1.85.
- The total charge from the clover definition does not settle on an integer at this spacing (it moves between about -0.6 and 0.4 at late flow times), so treat this as an illustration and not a measurement.
- The animation steps through the lattice's fourth direction, which is imaginary time. The page repeats the box in space to fill the screen.
- The random numbers are per thread, so a different thread count gives a different (equally good) vacuum.
