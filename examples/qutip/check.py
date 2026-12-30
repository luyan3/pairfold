"""Trace out the idler in Pairfold's simulated two-photon state."""
import json
import subprocess
from pathlib import Path

import numpy as np
import qutip as qt
from numpy.testing import assert_allclose


def pairfold(phase):
    """Read the normalized, quadrature-weighted ket from the app's solver."""
    script = """
        const cfg = {pump: 1, width: 3, phase: Number(process.argv[1])};
        const s = require('./physics').simulate(cfg, 193, 8);
        console.log(JSON.stringify({
            re: Array.from(s.re), im: Array.from(s.im), n: s.size,
            purity: s.purity, ...s.at(0)
        }));
    """
    result = json.loads(subprocess.check_output(
        ["node", "-e", script, str(phase)], cwd=Path(__file__).resolve().parents[2]
    ))
    ket = np.asarray(result["re"]) + 1j * np.asarray(result["im"])
    return ket.reshape(result["n"], result["n"]), result


def signal_state(a):
    # Row-major order puts the idler index last. Keep subsystem 0 (signal).
    psi = qt.Qobj(a.reshape(-1, 1), dims=[list(a.shape), [1, 1]])
    rho = psi.ptrace(0)
    assert_allclose(rho.tr(), 1, atol=1e-12, rtol=0)
    return rho


def main():
    if tuple(map(int, qt.__version__.split(".")[:2])) < (5, 2):
        raise RuntimeError("Use QuTiP 5.2 or later for the direct ket partial trace.")

    print("c      purity    sqrt(JSI)    two-source p(0)    same-pair p(0)")
    signals = []
    for c in (0, 0.8):
        a, js = pairfold(c)
        rho = signal_state(a)
        purity = rho.purity()
        # Counterfactual: replace every complex coefficient by its magnitude.
        flat = signal_state(np.abs(a)).purity()
        two = (1 - purity) / 2
        same = np.linalg.norm(a - a.T)**2 / 4
        assert_allclose(
            [purity, two, same], [js["purity"], js["independent"], js["pair"]],
            atol=1e-12, rtol=0,
        )
        if not signals:
            intensity = np.abs(a)**2
        else:
            assert_allclose(np.abs(a)**2, intensity, atol=1e-16, rtol=1e-12)
        signals.append(rho)
        print(f"{c:3.1f}  {purity:10.6%}  {flat:10.6%}    {two:10.6%}         {same:.6%}")

    overlap = (signals[0] * signals[1]).tr().real
    print(f"One source at each setting: visibility = {overlap:.6%}, p(0) = {(1-overlap)/2:.6%}")


if __name__ == "__main__":
    main()
