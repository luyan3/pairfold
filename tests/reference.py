"""Optional independent calculation. Run from repo root using NumPy and SciPy."""
import json
import subprocess
import numpy as np
from scipy.integrate import quad_vec


def solve(pump, width, phase, size=193, halfspan=8):
    f = np.linspace(-halfspan, halfspan, size)
    total = np.linspace(-2*halfspan, 2*halfspan, 2*size-1)

    def cavity(x, w):
        return 1 / (1 - 2j * x / w)

    def pump_field(x):
        return np.exp(-0.25 * (x / pump)**2) * cavity(x, width)

    b, error = quad_vec(lambda x: pump_field(x) * pump_field(total-x),
                        -np.inf, np.inf, epsabs=1e-10, epsrel=1e-11)
    assert error < 1e-7
    b *= np.exp(0.5j * phase * total**2)
    channel = cavity(f, 2.0)
    channel[[0, -1]] /= np.sqrt(2)
    indices = np.arange(size)
    matrix = np.outer(channel, channel) * b[np.add.outer(indices, indices)]
    matrix /= np.linalg.norm(matrix)
    singular_values = np.linalg.svd(matrix, compute_uv=False)
    return np.sum(singular_values**4)


if __name__ == "__main__":
    for settings in [(1, 3, 0), (1, 3, .8), (5, 14, 0), (5, 14, 2.5), (.35, 1, 0)]:
        cfg = dict(zip(["pump", "width", "phase"], settings))
        script = "console.log(require('./physics').simulate(" + json.dumps(cfg) + ",193).purity)"
        observed = float(subprocess.check_output(["node", "-e", script]))
        reference = solve(*settings)
        print(settings, f"JS={observed:.9f}, SVD={reference:.9f}")
        assert abs(observed-reference) < 2e-8
