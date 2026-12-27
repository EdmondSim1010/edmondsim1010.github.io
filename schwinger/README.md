# String breaking in the Schwinger model

The landscape on the front page is quantum electrodynamics with one dimension of space, worked out on a lattice. Two outside charges are pulled apart, and the picture shows the electric field between them as it stretches and then breaks (or does not, if the electrons are heavy).

- **Model.** Kogut-Susskind Hamiltonian with staggered fermions, 120 sites, open ends, lattice spacing *a* = 1, coupling *g* = 0.5. The electron masses are 0.1, 0.25 and 0.6, so *m/g* = 0.2, 0.5 and 1.2.
- **Outside charges.** They leave the middle at 0.8 of the speed of light, slow down smoothly, and stop 44 sites apart.
- **Method.** Matrix product states with second-order Trotter steps (TEBD) of 0.1. Gauss's law makes the electric flux on a link equal to the charge label of the bond, so the field is not cut off by hand. Up to 180 states are kept for the light and medium runs and 110 for the heavy one, which never needs more than 15.
- **What is drawn.** The field averaged over neighbouring links, with the empty vacuum subtracted, for *t* = 0 to 80. The colour is its slope, which is the charge.

## Checks

- `exact.py` compares the tensor network with exact diagonalisation on 10 sites: the same ground state energy to seven decimal places, and the same field to 1e-4 over *t* = 20.
- For massless electrons the same Hamiltonian, solved exactly on 8, 10 and 12 sites and extended to infinite length, gives a mass gap of 0.564 *g*. The exact answer is *g*/√π = 0.5642 *g*.
- Going from 110 to 180 states changes the field by less than 0.006 anywhere up to *t* = 80 (the whole string has height 1).

It is a coarse lattice and the picture is not a continuum result.

## Running it

Needs Python and NumPy. The light and medium runs take about four minutes each.

    python3 exact.py
    python3 run.py 120 .5 .1  44 .8 80 180 light.npz
    python3 run.py 120 .5 .25 44 .8 80 180 medium.npz
    python3 run.py 120 .5 .6  44 .8 80 110 heavy.npz
    python3 pack.py light.npz medium.npz heavy.npz ../data/string.bin
