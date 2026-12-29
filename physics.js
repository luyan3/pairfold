// Frequencies in GHz, delays in ps. The two photons have their own cavity
// carrier removed. A same-pair HOM measurement assumes ideal carrier translation.
(function (root) {
  "use strict";
  const TAU = 2 * Math.PI;
  const defaults = Object.freeze({ pump: 1.0, width: 3.0, phase: 0.0 });
  const limits = {pump:[0.35,5], width:[1,14], phase:[-2.5,2.5]};

  // Pump power is Gaussian with standard deviation sigma. The field passes
  // through 1/(1-2 i f / width). Self-convolve the complex transmitted field.
  // Substitution f = s/2 + t leaves a Gaussian in t. Symmetry halves the work.
  function pumpPair(s, sigma, width) {
    const steps = Math.ceil(7 * sigma / Math.min(0.0625, width / 20));
    const dt = 7 * sigma / steps;
    let re = 0, im = 0;
    for (let i = 0; i < steps; i++) {
      const t = (i + .5) * dt;
      const u = 1 + (4 * t * t - s * s) / (width * width), v = 2 * s / width;
      const weight = Math.exp(-0.5 * (t / sigma) ** 2) / (u*u + v*v);
      re += weight * u;
      im += weight * v;
    }
    const k = 2 * dt * Math.exp(-s*s/(8*sigma*sigma));
    return [k * re, k * im];
  }

  function state(settings = {}, size = 129, halfSpan = 8) {
    const cfg = {...defaults, ...settings};
    for (const [key,[lower,upper]] of Object.entries(limits)) {
      if (!Number.isFinite(cfg[key]) || cfg[key] < lower || cfg[key] > upper)
        throw new RangeError(key + " outside model range");
    }
    if (!Number.isInteger(size) || !(size % 2) || size < 17 || size > 513 ||
        !Number.isFinite(halfSpan) || halfSpan <= 0 || halfSpan > 40)
      throw new RangeError("Invalid frequency grid");
    const step = 2 * halfSpan / (size - 1);
    const f = Float64Array.from({length:size}, (_,i) => (i - (size - 1) / 2) * step);
    const re = new Float64Array(size * size), im = re.slice();
    const envelope = Array.from({length:size}, (_,k) => pumpPair(k*step,cfg.pump,cfg.width));
    let norm = 0;
    for (let i=0; i<size; i++) for (let j=0; j<size; j++) {
      const k = i+j-(size-1), s = k*step;
      const [pr, pi] = envelope[Math.abs(k)];
      // Keep the phase experiment independent of the pump convolution. It is
      // an ideal quadratic mask on the pair envelope, not a pulse compressor.
      const phi = cfg.phase * s * s / 2;
      const c = Math.cos(phi), d = Math.sin(phi), imag = k < 0 ? -pi : pi;
      const b = pr*c - imag*d, e = pr*d + imag*c;
      // Equal collected cavity linewidths of 2 GHz (power FWHM).
      const u = 1 - f[i]*f[j], v = s;
      const w = Math.sqrt((i===0 || i===size-1 ? .5 : 1) *
                          (j===0 || j===size-1 ? .5 : 1)) / (u*u + v*v);
      const q = i*size+j;
      re[q] = (b*u-e*v)*w;
      im[q] = (b*v+e*u)*w;
      norm += re[q]*re[q] + im[q]*im[q];
    }
    const inv = 1 / Math.sqrt(norm);
    for (let i=0;i<re.length;i++) { re[i]*=inv; im[i]*=inv; }
    return {size, step, f, re, im, cfg, halfSpan};
  }

  // Sum along bands of constant frequency difference. The two interferograms
  // then need only N cosines per delay. conj(F_ji) occurs in the same-pair term.
  function reduce({size:n, re:a, im:b}) {
    const pair = new Float64Array(n), independent = pair.slice();
    for (let i=0; i<n; i++) {
      const m = i*n;
      for (let j=0; j<=i; j++) {
        const p = j*n, factor = i===j ? 1 : 2;
        pair[i-j] += factor * (a[m+j]*a[p+i] + b[m+j]*b[p+i]);
        let r=0, t=0;
        for (let k=0; k<n; k++) {
          r += a[m+k]*a[p+k] + b[m+k]*b[p+k];
          t += b[m+k]*a[p+k] - a[m+k]*b[p+k];
        }
        independent[i-j] += factor * (r*r+t*t);
      }
    }
    const purity = Math.min(1,independent.reduce((s,v)=>s+v,0));
    return {pair, independent, purity, schmidt:1/purity};
  }

  function probability(weights, step, delay) {
    if (!Number.isFinite(delay)) throw new RangeError("Invalid delay");
    let overlap = weights[0];
    const x = TAU * step * delay * .001;
    for (let k=1;k<weights.length;k++) overlap+=weights[k]*Math.cos(k*x);
    return Math.max(0,(1-overlap)/2);
  }

  function simulate(settings = {}, size, halfSpan) {
    const field=state(settings,size,halfSpan);
    const modes=reduce(field);
    const at = delay => ({
      pair: probability(modes.pair,field.step,delay),
      independent: probability(modes.independent,field.step,delay)
    });
    return {...field,...modes,at};
  }
  // Undo edge quadrature weights and bin widths for the physical density.
  function density(s,i,j) {
    const q=i*s.size+j;
    const edge = k=>(k===0||k===s.size-1) ? 2 : 1;
    return (s.re[q]**2+s.im[q]**2)*edge(i)*edge(j)/(s.step*s.step);
  }
  function counts(rows,seed,events=200) {
    if (!Number.isInteger(events) || events<1 || events>100000) throw new RangeError("Invalid trial count");
    let s=seed>>>0;
    function split(p) {
      let hits=0;
      for(let j=0;j<events;j++) {
        s=(s+0x9e3779b9)>>>0;
        let z=s;
        z=Math.imul(z^(z>>>16),0x21f0aaad);
        z=Math.imul(z^(z>>>15),0x735a2d97);
        if (((z^(z>>>15))>>>0)/4294967296 < p) hits++;
      }
      return hits;
    }
    return rows.map(({delay,pair,independent})=>({
      delay,events,pair:split(pair),independent:split(independent)
    }));
  }
  const lib={defaults, pumpPair, state, simulate, density, counts};
  if (typeof module!=="undefined" && module.exports) module.exports=lib;
  else root.Pairfold=lib;
})(globalThis);
