# Pairfold

[Open the experiment](https://luyan3.github.io/pairfold/) • [中文实验说明](docs/zh.md) · [8 photonics labs · 硅光实验手册](https://luyan3.github.io/mzi-studio/labs/#pairfold)

Two photons leave one silicon ring. They give a perfect Hong–Ou–Mandel dip in this model. Build a second, identical ring and interfere one heralded photon from each. With the starting settings the visibility drops to **57.5%**.

![The joint spectrum and two different coincidence curves at the same pump settings](docs/pairfold.png)

## A phase change you cannot see in the intensity

Choose **Intensity**. Click **Remove added phase**, then **Add phase**. The intensity image and the same-pair dip stay fixed. The other dip moves. Choose **Phase** to see what changed.

The calculation conditions on a photon pair from each required source. In the two-source experiment, the idlers are detected without resolving their frequencies. The two **signal** photons meet at a balanced beam splitter. In the same-pair experiment, the signal and idler of one ring are brought to the same carrier frequency by ideal translation before they meet.

| Additional phase curvature (rad/GHz²) | Same-pair coincidence at zero delay | Two-source coincidence at zero delay | Heralded purity |
| ---: | ---: | ---: | ---: |
| 0.8 | 0 | 21.27% | 57.46% |
| 0 | 0 | 8.48% | 83.04% |

Here the incident pump has a Gaussian intensity standard deviation of 1 GHz. The pump resonance FWHM is 3 GHz. Both collected linewidths are 2 GHz. The table uses the entire modeled collection window.

Drag on the delay plot or select the plot with Tab and use the arrow keys. **Sample counts** shows one binomial realization with 200 accepted trials at each of 41 delays for each arrangement. The input state is held fixed during a scan. Turn sampling off and on to increment the seed. Markers are simulated counts divided by 200. The cursor reads the noiseless curves.

[What can zero coincidences in 200 trials tell us?](https://github.com/luyan3/pairfold/issues/1) · 200 次都没有符合事件，能说明什么？

## Files and use

The browser version works offline. Download and extract this repository, then open [index.html](index.html). Everything runs on the device. The only bundled font is [Bricolage Grotesque](https://github.com/ateliertriay/bricolage), under the [SIL Open Font License](assets/OFL.txt).

Export writes a 601-point delay scan (2 ps steps), a complex joint spectral amplitude (JSA) table, a settings JSON and, with sampling on, the raw counts. The JSA CSV uses continuous-density units. Integrate its intensity with trapezoidal weights, including half weight at each frequency boundary.

The same solver runs under Node.js with no packages. Save the exported JSON in the repository root to replay a result.

~~~js
const model = require("./physics");
const run = require("./pairfold-settings.json");
const s = model.simulate(run.cfg, run.size, run.halfSpanGHz);
console.log(s.purity, s.at(run.delayPs));
~~~

[Trace out the idler with QuTiP](examples/qutip) to check the purity from the complex amplitude. Using the square root of the intensity alone gives 83.16% for both settings. The example also mixes the two settings, giving 63.92% visibility for the independent sources.

## Model

Use ordinary frequency offsets $x,y$ in GHz from the signal and idler resonances. We assume perfect matching of the resonance centers to twice the pump frequency. For a power linewidth $w$, set $L_w(x)=(1-2ix/w)^{-1}$. The incident pump field is Gaussian. Its intracavity field and self-convolution are

$$
p(x)=e^{-x^2/(4\sigma^2)}L_{w_p}(x),\qquad
B(s)=\int p(u)p(s-u)\,du.
$$

With $s=x+y$ and $w_s=w_i=2$ GHz the normalized state is

$$
F(x,y)=C B(s)L_{w_s}(x)L_{w_i}(y)e^{ics^2/2}.
$$

The phase curvature $c$ acts on the **pair envelope after convolution**. This ideal phase experiment isolates a change in correlations. A chirped input pump would instead enter the convolution and could also change the intensity. The pump and cavity model follows [Vernon et al., Eqs. 3–4](https://arxiv.org/pdf/1703.10626#page=2).

Absorb the square roots of the integration weights into a matrix $A$. The signal density matrix is $\rho=AA^\dagger$. Its purity is $P=\mathrm{Tr}(\rho^2)$, and $K=1/P$ is the effective Schmidt number for this pure biphoton state.

For a delay $t$ in ns define $D_{ij}=\cos(2\pi(f_i-f_j)t)$. Here $A$ is symmetric, so the exchange weights are real. The coincidence probabilities are

$$
p_{\mathrm{pair}}(t)=\frac{1-\sum_{ij}A_{ij}A^*_{ji}D_{ij}}{2},
\qquad
p_{\mathrm{two}}(t)=\frac{1-\sum_{ij}|\rho_{ij}|^2D_{ij}}{2}.
$$

At zero delay, the first sum is one by exchange symmetry. The second is $P$. The distinguishable reference probability is 1/2, even if the finite plotted interval ends before a curve reaches that reference. See [Ou, Eq. 34](https://arxiv.org/pdf/0708.0077#page=18) for spectral exchange and [the two-source interference analysis in Sec. II C](https://arxiv.org/pdf/1705.10953#page=3).

### Numerical checks

The app uses 193 samples per frequency over ±8 GHz. The picture crops to ±4 GHz. The collection boundary matters for broad pumps and Lorentzian wings. Refining the grid keeps that boundary fixed. The convolution integral uses midpoint quadrature in the shifted coordinate $u-s/2$ over ±7 pump standard deviations. The solver combines terms at the same difference frequency before scanning delay. The frequency grid makes the result periodic at large simulated delays. The interface only shows ±600 ps.

~~~sh
node --test
# Optional independent check with Python 3, NumPy and SciPy installed
python tests/reference.py
~~~

Tests include an explicit four-index two-source sum, phase invariance, normalization, a 193 vs 385 point comparison and reproducible counting. [The independent check](tests/reference.py) integrates the complex pump over the real line and obtains purity from the fourth powers of the singular values. It compares five settings with the browser algorithm on the same collection grid.

The simulation covers a single collected resonance pair in the low-gain limit. It omits multipair emission, detector backgrounds, propagation loss, polarization mismatch, timing jitter and nonideal frequency translation. It predicts conditional probabilities, not photon rates or fabricated-device performance.

## License

[MIT](LICENSE) © 2026 luyan3. The bundled Bricolage Grotesque font remains under the [SIL Open Font License 1.1](assets/OFL.txt).
