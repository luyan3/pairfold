# How much purity can a joint intensity image hide?

Both simulated photon pairs have the same joint spectral intensity (JSI).
Using its square root as the two-photon amplitude gives **83.16%**
heralded signal purity for both. The complex amplitudes reveal a 25.58
percentage point difference.

| Added curvature (rad/GHz²) | Signal purity | Purity from √JSI | Two identical sources, p(0) | Same pair, p(0) |
| ---: | ---: | ---: | ---: | ---: |
| 0 | 83.040094% | 83.163442% | 8.479953% | 0% |
| 0.8 | 57.459678% | 83.163442% | 21.270161% | 0% |

The zero setting leaves the pump convolution and cavity phases in place.
Taking √JSI discards those too. The added phase is applied to the pair
envelope after convolution. Its cross term couples the two frequencies.

## Reproduce it

Run these commands from the Pairfold repository root with Node.js and Python on the path.

```sh
python -m pip install "qutip>=5.2,<6"
python examples/qutip/check.py
```

Tested with Python 3.12, QuTiP 5.4.0 and Node.js 24. No plots are needed.
The script runs [the browser's solver](../../physics.js) on the full 193 × 193
grid over ±8 GHz. Its complex coefficients already include the square roots
of the integration weights. The script checks both intensity images and
compares the purities and coincidence probabilities against Pairfold.

```python
# A contains signal rows and idler columns.
psi = qt.Qobj(A.reshape(-1, 1), dims=[list(A.shape), [1, 1]])
rho = psi.ptrace(0)
print(rho.purity())
```

Passing the ket directly to [QuTiP's partial trace](https://qutip.readthedocs.io/en/stable/guide/guide-tensor.html)
avoids forming a 37,249 × 37,249 projector.

## Which photons interfere?

For independent heralded signals on a balanced beam splitter, the ideal
Hong–Ou–Mandel visibility is $V=\mathrm{Tr}(\rho_1\rho_2)$ with frequency-insensitive
heralds and all other modes matched. Identical sources give the purity.
Use one source at each setting and the visibility is **63.921140%**,
so $p(0)=(1-V)/2$ is **18.039430%**.

For the signal and idler from one pair, ideal carrier translation leaves
an exchange-symmetric amplitude at both settings. This gives zero coincidences
at zero delay. All numbers are [conditional model predictions](../../README.md#model)
with one pair per source and no background counts.
