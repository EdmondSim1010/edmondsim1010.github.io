/* Pure SU(3) lattice gauge theory: the gluon field in the QCD vacuum.
   Wilson action, Cabibbo-Marinari heat bath + over-relaxation, Wilson flow (Luscher RK3),
   then the clover topological charge density, written out for the web page.
   gcc -O3 -march=native -ffast-math -fopenmp vacuum.c -o vacuum -lm
   ./vacuum L T beta sweeps flowtime seed out.bin */
#include <stdio.h>
#include <stdlib.h>
#include <math.h>
#include <string.h>
#include <complex.h>
#include <omp.h>
typedef float complex c;
typedef struct { c m[3][3]; } M;
static int L, T, V; static M *U; static int (*up)[4], (*dn)[4]; static char *par;
static inline M mul(const M *a, const M *b) { M r; for (int i = 0; i < 3; i++) for (int j = 0; j < 3; j++) r.m[i][j] = a->m[i][0] * b->m[0][j] + a->m[i][1] * b->m[1][j] + a->m[i][2] * b->m[2][j]; return r; }
static inline M muld(const M *a, const M *b) { M r; for (int i = 0; i < 3; i++) for (int j = 0; j < 3; j++) r.m[i][j] = a->m[i][0] * conjf(b->m[j][0]) + a->m[i][1] * conjf(b->m[j][1]) + a->m[i][2] * conjf(b->m[j][2]); return r; }
static inline M dmul(const M *a, const M *b) { M r; for (int i = 0; i < 3; i++) for (int j = 0; j < 3; j++) r.m[i][j] = conjf(a->m[0][i]) * b->m[0][j] + conjf(a->m[1][i]) * b->m[1][j] + conjf(a->m[2][i]) * b->m[2][j]; return r; }
static inline M dag(const M *a) { M r; for (int i = 0; i < 3; i++) for (int j = 0; j < 3; j++) r.m[i][j] = conjf(a->m[j][i]); return r; }
static inline void add(M *a, const M *b) { for (int i = 0; i < 9; i++) ((c *)a)[i] += ((c *)b)[i]; }
static void unit(M *a) { /* Gram-Schmidt, third row from the cross product */
  float n = 0; for (int j = 0; j < 3; j++) n += crealf(a->m[0][j] * conjf(a->m[0][j])); n = 1 / sqrtf(n); for (int j = 0; j < 3; j++) a->m[0][j] *= n;
  c d = 0; for (int j = 0; j < 3; j++) d += a->m[1][j] * conjf(a->m[0][j]); for (int j = 0; j < 3; j++) a->m[1][j] -= d * a->m[0][j];
  n = 0; for (int j = 0; j < 3; j++) n += crealf(a->m[1][j] * conjf(a->m[1][j])); n = 1 / sqrtf(n); for (int j = 0; j < 3; j++) a->m[1][j] *= n;
  for (int j = 0; j < 3; j++) { int k = (j + 1) % 3, l = (j + 2) % 3; a->m[2][j] = conjf(a->m[0][k] * a->m[1][l] - a->m[0][l] * a->m[1][k]); } }
static M staple(int x, int mu) { M s; memset(&s, 0, sizeof s); int xm = up[x][mu];
  for (int nu = 0; nu < 4; nu++) if (nu != mu) { M a, b; a = muld(&U[xm * 4 + nu], &U[up[x][nu] * 4 + mu]); b = muld(&a, &U[x * 4 + nu]); add(&s, &b);
    int y = dn[x][nu]; a = mul(&U[y * 4 + mu], &U[up[y][mu] * 4 + nu]); b = dmul(&a, &U[y * 4 + nu]); add(&s, &b); }
  return s; }
static inline double rnd(unsigned long long *s) { *s ^= *s >> 12; *s ^= *s << 25; *s ^= *s >> 27; return ((*s * 2685821657736338717ULL) >> 11) * (1.0 / 9007199254740992.0); }
static void sweep(double beta, int over, unsigned long long *seeds) {
  for (int mu = 0; mu < 4; mu++) for (int p = 0; p < 2; p++) {
#pragma omp parallel for schedule(static)
    for (int x = 0; x < V; x++) if (par[x] == p) { unsigned long long *s = &seeds[omp_get_thread_num() * 8]; M A = staple(x, mu), *u = &U[x * 4 + mu], W = mul(u, &A);
      for (int k = 0; k < 3; k++) { int i = k == 2 ? 1 : 0, j = k == 0 ? 1 : 2; c a = W.m[i][i], b = W.m[i][j], d = W.m[j][i], e = W.m[j][j];
        double r0 = .5 * (crealf(a) + crealf(e)), r3 = .5 * (cimagf(a) - cimagf(e)), r1 = .5 * (cimagf(b) + cimagf(d)), r2 = .5 * (crealf(b) - crealf(d)), q = sqrt(r0 * r0 + r1 * r1 + r2 * r2 + r3 * r3) + 1e-20; r0 /= q; r1 /= q; r2 /= q; r3 /= q;
        double h0, h1, h2, h3;
        if (over) { h0 = r0; h1 = -r1; h2 = -r2; h3 = -r3; }
        else { double al = 2 * beta * q / 3, l2; do { double cs = cos(2 * M_PI * rnd(s)); l2 = -(log(1 - rnd(s)) + cs * cs * log(1 - rnd(s))) / (2 * al); double z = rnd(s); if (z * z <= 1 - l2) break; } while (1);
          h0 = 1 - 2 * l2; double r = sqrt(fmax(0, 1 - h0 * h0)), ct = 2 * rnd(s) - 1, st = sqrt(1 - ct * ct), ph = 2 * M_PI * rnd(s); h1 = r * st * cos(ph); h2 = r * st * sin(ph); h3 = r * ct; }
        /* g = h v^dagger, with (a0 + i a.s)(b0 + i b.s) = a0 b0 - a.b + i (a0 b + b0 a - a x b).s */
        double g0 = h0 * r0 + h1 * r1 + h2 * r2 + h3 * r3, g1 = -h0 * r1 + r0 * h1 + (h2 * r3 - h3 * r2), g2 = -h0 * r2 + r0 * h2 + (h3 * r1 - h1 * r3), g3 = -h0 * r3 + r0 * h3 + (h1 * r2 - h2 * r1);
        c ga = g0 + I * g3, gb = g2 + I * g1, gc = -g2 + I * g1, gd = g0 - I * g3;
        for (int n = 0; n < 3; n++) { c t = u->m[i][n], v = u->m[j][n]; u->m[i][n] = ga * t + gb * v; u->m[j][n] = gc * t + gd * v; t = W.m[i][n]; v = W.m[j][n]; W.m[i][n] = ga * t + gb * v; W.m[j][n] = gc * t + gd * v; } }
      unit(u); } } }
static double plaq(void) { double s = 0;
#pragma omp parallel for reduction(+:s)
  for (int x = 0; x < V; x++) for (int m = 0; m < 4; m++) for (int n = m + 1; n < 4; n++) { M a = mul(&U[x * 4 + m], &U[up[x][m] * 4 + n]), b = mul(&U[x * 4 + n], &U[up[x][n] * 4 + m]), d = muld(&a, &b); s += crealf(d.m[0][0] + d.m[1][1] + d.m[2][2]) / 3; }
  return s / V / 6; }
static M expm(const M *z) { M r, t; memset(&r, 0, sizeof r); for (int i = 0; i < 3; i++) r.m[i][i] = 1; t = r; for (int k = 1; k < 9; k++) { t = mul(&t, z); for (int i = 0; i < 9; i++) ((c *)&t)[i] /= k; add(&r, &t); } return r; }
static void flow(double eps) { static M *Z = 0; if (!Z) Z = calloc(V * 4L, sizeof(M)); const float ca[3] = {.25f, 8 / 9.f, .75f}, cb[3] = {0, -17 / 36.f, -1.f}; /* Z accumulates: Z <- ca*eps*F + cb*Z */
  static M *N = 0; if (!N) N = malloc(V * 4L * sizeof(M));
  for (int k = 0; k < 3; k++) {
#pragma omp parallel for schedule(static)
    for (int l = 0; l < V * 4; l++) { M A = staple(l / 4, l % 4), w = mul(&U[l], &A), d = dag(&w), f; c tr = 0; for (int i = 0; i < 9; i++) ((c *)&f)[i] = -.5f * (((c *)&w)[i] - ((c *)&d)[i]); for (int i = 0; i < 3; i++) tr += f.m[i][i]; for (int i = 0; i < 3; i++) f.m[i][i] -= tr / 3;
      for (int i = 0; i < 9; i++) ((c *)&Z[l])[i] = ca[k] * (float)eps * ((c *)&f)[i] + cb[k] * ((c *)&Z[l])[i]; M e = expm(&Z[l]); N[l] = mul(&e, &U[l]); }
    memcpy(U, N, V * 4L * sizeof(M)); }
#pragma omp parallel for
  for (int l = 0; l < V * 4; l++) unit(&U[l]); }
static M clover(int x, int m, int n) { M q; memset(&q, 0, sizeof q); int xm = up[x][m], xn = up[x][n], ym = dn[x][m], yn = dn[x][n]; M a, b, d;
  a = mul(&U[x * 4 + m], &U[xm * 4 + n]); b = mul(&U[x * 4 + n], &U[xn * 4 + m]); d = muld(&a, &b); add(&q, &d);
  int z = up[ym][n]; a = muld(&U[x * 4 + n], &U[z * 4 + m]); b = muld(&a, &U[ym * 4 + n]); d = mul(&b, &U[ym * 4 + m]); add(&q, &d);
  z = dn[ym][n]; M u1 = dag(&U[ym * 4 + m]); a = muld(&u1, &U[z * 4 + n]); b = mul(&a, &U[z * 4 + m]); d = mul(&b, &U[yn * 4 + n]); add(&q, &d);
  z = up[yn][m]; a = dmul(&U[yn * 4 + n], &U[yn * 4 + m]); b = mul(&a, &U[z * 4 + n]); d = muld(&b, &U[x * 4 + m]); add(&q, &d);
  M f, h = dag(&q); c tr = 0; for (int i = 0; i < 9; i++) ((c *)&f)[i] = (((c *)&q)[i] - ((c *)&h)[i]) / (8.f * I); for (int i = 0; i < 3; i++) tr += f.m[i][i]; for (int i = 0; i < 3; i++) f.m[i][i] -= tr / 3; return f; }
static double trp(const M *a, const M *b) { double s = 0; for (int i = 0; i < 3; i++) for (int j = 0; j < 3; j++) s += crealf(a->m[i][j] * b->m[j][i]); return s; }
int main(int n, char **v) { L = atoi(v[1]); T = atoi(v[2]); double beta = atof(v[3]); int sw = atoi(v[4]); double tf = atof(v[5]); unsigned long long sd = atoll(v[6]); V = L * L * L * T;
  U = calloc(V * 4L, sizeof(M)); up = malloc(V * sizeof *up); dn = malloc(V * sizeof *dn); par = malloc(V); int d[4] = {L, L, L, T}, st[4] = {1, L, L * L, L * L * L};
  for (int x = 0; x < V; x++) { int p = 0; for (int m = 0; m < 4; m++) { int k = x / st[m] % d[m]; p += k; up[x][m] = x + (k == d[m] - 1 ? -(d[m] - 1) : 1) * st[m]; dn[x][m] = x + (k == 0 ? d[m] - 1 : -1) * st[m]; for (int i = 0; i < 3; i++) U[x * 4 + m].m[i][i] = 1; } par[x] = p & 1; }
  int nt = omp_get_max_threads(); unsigned long long *s = malloc(nt * 64); for (int i = 0; i < nt; i++) { s[i * 8] = (sd * 7919 + i + 1) * 0x9E3779B97F4A7C15ULL; for (int k = 0; k < 20; k++) rnd(&s[i * 8]); }
  double t0 = omp_get_wtime(), avg = 0; int na = 0;
  for (int i = 1; i <= sw; i++) { sweep(beta, 0, s); for (int k = 0; k < 3; k++) sweep(beta, 1, s); double p = plaq(); if (i > sw / 2) { avg += p; na++; } if (i % (sw / 12 + 1) == 0) { printf("sweep %d plaq %.5f  %.0fs\n", i, p, omp_get_wtime() - t0); fflush(stdout); } }
  printf("mean plaquette %.5f\n", avg / na); double eps = .05, prev = 0, tp = 0; float *q = malloc(V * 4L); int steps = (int)(tf / eps + .5);
  for (int i = 1; i <= steps; i++) { flow(eps); if (i % 5 && i != steps) continue; double E = 0, Q = 0;
#pragma omp parallel for reduction(+:E,Q)
    for (int x = 0; x < V; x++) { M f[6]; int k = 0; double e = 0; for (int m = 0; m < 4; m++) for (int o = m + 1; o < 4; o++) { f[k] = clover(x, m, o); e += trp(&f[k], &f[k]); k++; } /* 01 02 03 12 13 23 */
      double r = (trp(&f[0], &f[5]) - trp(&f[1], &f[4]) + trp(&f[2], &f[3])) / (4 * M_PI * M_PI); q[x] = r; E += e; Q += r; }
    double t = i * eps, y = t * t * E / V; if (prev < .3 && y >= .3) printf(">> t0/a^2 = %.3f\n", tp + (t - tp) * (.3 - prev) / (y - prev)); prev = y; tp = t; if (i % 5 == 0) { char nm[200]; snprintf(nm, 200, "%s.t%.2f", v[7], t); FILE *g = fopen(nm, "wb"); fwrite(q, 4, V, g); fclose(g); } if (i % 10 == 0 || i == steps) { printf("flow t %.2f  t^2E %.4f  Q %.3f  %.0fs\n", t, y, Q, omp_get_wtime() - t0); fflush(stdout); } }
  FILE *f = fopen(v[7], "wb"); fwrite(q, 4, V, f); fclose(f); return 0; }
