"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {state,simulate,pumpPair,density,counts}=require("../physics");
function near(a,b,tol=1e-11){
  assert.ok(Math.abs(a-b)<=tol,"difference "+(a-b)+" greater than "+tol);
}
test("convolution agrees with an independently sampled complex input field",()=>{
  const sigma=1.4, linewidth=2.3;
  const sample=f=>{
    const x=2*f/linewidth,a=Math.exp(-.25*(f/sigma)**2)/(1+x*x);
    return [a,x*a];
  };
  for(const sum of [-4,-1,0,1,4]){
    let re=0,im=0;
    const step=.001;
    for(let k=-20000;k<=20000;k++){
      const [a,b]=sample(k*step),[u,v]=sample(sum-k*step);
      re+=step*(a*u-b*v);im+=step*(a*v+b*u);
    }
    const [r,t]=pumpPair(sum,sigma,linewidth);
    near(re,r,1e-10);near(im,t,1e-10);
  }
});
test("complex pair state and continuous density have unit mass",()=>{
  const s=state({phase:.8},193);
  let m=0,total=0;
  for(let i=0;i<s.size;i++)for(let j=0;j<s.size;j++){
    const q=i*s.size+j,k=j*s.size+i;
    m+=s.re[q]**2+s.im[q]**2;
    total+=density(s,i,j)*s.step*s.step*(i%192?1:.5)*(j%192?1:.5);
    near(s.re[q],s.re[k]);near(s.im[q],s.im[k]);
  }
  near(m,1);near(total,1);
});
test("purity equals two-source visibility, single-pair overlap is complete",()=>{
  for(const phase of [-2.5,-.25,0,1.8,2.5]){
    const s=simulate({phase});
    near(s.at(0).pair,0);
    near(1-2*s.at(0).independent,s.purity);
    assert.ok(s.purity>0 && s.purity<1);
    near(s.schmidt*s.purity,1);
  }
});
test("a sum-phase mask leaves all single-pair coincidences and JSI invariant",()=>{
  const a=simulate(),b=simulate({phase:1.6});
  for(let t=-600;t<=600;t+=10)near(a.at(t).pair,b.at(t).pair);
  for(let i=0;i<a.size;i+=3)for(let j=0;j<a.size;j+=3)near(density(a,i,j),density(b,i,j));
  assert.ok(a.purity-b.purity>.4);
});
test("two-source curve agrees with a direct four-index amplitude calculation",()=>{
  // Trace over idlers j,l after interference. The cross term is a phase-shifted
  // product F_ij F_kl conj(F_kj F_il) summed over all four frequencies.
  const n=17,s=simulate({phase:.8},n,4);
  const cmul=([a,b],[x,y])=>[a*x-b*y,b*x+a*y];
  const amp=(i,j,sign=1)=>[s.re[i*n+j],sign*s.im[i*n+j]];
  for(const delay of [-93,0,345]){
    let total=0;
    for(let i=0;i<n;i++)for(let k=0;k<n;k++){
      const x=2*Math.PI*(s.f[i]-s.f[k])*delay*.001;
      for(let j=0;j<n;j++)for(let l=0;l<n;l++){
        const left=cmul(amp(i,j),amp(k,l));
        const right=cmul(amp(k,j,-1),amp(i,l,-1));
        const [real,imag]=cmul(left,right);
        total+=real*Math.cos(x)-imag*Math.sin(x);
      }
    }
    near((1-total)/2,s.at(delay).independent);
  }
});
test("193-point and 385-point grids agree in the displayed window",()=>{
  for(const cfg of [{pump:.35,width:1,phase:0},{pump:1,width:3,phase:.8},{pump:5,width:14,phase:2.5}]){
    const a=simulate(cfg,193),b=simulate(cfg,385);
    near(a.purity,b.purity,1e-5);
    for(let t=0;t<=600;t+=30) for(const key of ["pair","independent"]){
      near(a.at(t)[key],b.at(t)[key],2e-5);
      near(a.at(t)[key],a.at(-t)[key]);
    }
  }
});
test("broader effective pump increases purity in the two example settings",()=>{
  const a=simulate(),b=simulate({width:14,pump:5});
  assert.ok(b.purity>.99&&a.purity<.84);
});
test("counts are reproducible and bounded for a fixed seed",()=>{
  const s=simulate(),rows=[0,10,30,100,300].map(delay=>({delay,...s.at(delay)}));
  const a=counts(rows,23);
  assert.deepEqual(a,counts(rows,23));assert.notDeepEqual(a,counts(rows,22));
  assert.equal(a[0].pair,0);
  for(const r of a)for (const key of ["pair","independent"])
    assert.ok(Number.isInteger(r[key])&&r[key]>=0&&r[key]<=200);
  const one=counts([{delay:0,pair:1,independent:0}],5,10);
  assert.equal(one[0].pair,10);assert.equal(one[0].independent,0);
});
test("invalid parameter sets are rejected",()=>{
  for(const cfg of [{width:0},{pump:Infinity},{phase:NaN},{pump:.1},{phase:3}])
    assert.throws(()=>state(cfg),RangeError);
  assert.throws(()=>state({},20),RangeError);
  assert.throws(()=>simulate().at(NaN),RangeError);
  assert.throws(()=>counts([],0,-1),RangeError);
});
