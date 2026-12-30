"use strict";
const $ = id => document.getElementById(id);
const model = window.Pairfold, initial = {...model.defaults, phase:0.8};
const requested = new URLSearchParams(location.search).get("lang");
let cfg = {...initial}, view="ridge", zh=/^zh/i.test(requested || navigator.language);
let field, rows, savedPhase=initial.phase;
let sampling=false, samples=[], seed=0;
const t = (en,cn)=> zh ? cn : en;
const percent = p=>(100*p).toFixed(1)+"%";
const inks={iris:"#343baa",berry:"#ad154b",soft:"#595674",rule:"#c6c7dd",paper:"#f2f4fc"};
const grid = 193, windowGHz = 8, crop = 4;
const cut = (grid-1)/4;
const spans = Array.from({length:601},(_,i)=>2*i-600);
const params = ["phase","pump","width"];
const round = v=>v.toFixed(3);
const legends = {
  ridge:["Each cut holds the idler frequency fixed. Height gives the joint probability density relative to its peak. Both axes span ±4 GHz.",
    "每条线固定一个闲频频率，高度表示相对峰值的联合概率密度。两轴范围均为 ±4 GHz。"],
  intensity:["Joint intensity relative to the peak, in dB. The two axes show detuning from the signal and idler resonances.",
    "联合强度以峰值为 0 dB。横纵轴分别表示信号光、闲频光相对谐振中心的频率偏移。"],
  phase:["Phase of the complex pair amplitude in radians. White regions lie more than 35 dB below peak intensity.",
    "复振幅的相位，单位为弧度。白色部分的强度比峰值低 35 dB 以上。"]
};

function canvas(el) {
  const w=el.clientWidth,h=el.clientHeight,d=Math.min(3,Math.max(2,devicePixelRatio||1));
  el.width=Math.round(w*d);el.height=Math.round(h*d);
  const c=el.getContext("2d");
  c.scale(d,d);
  c.fillStyle=inks.soft;
  c.textBaseline="middle";c.textAlign="center";
  c.font=(w<410?12:13)+'px Bricolage,"Microsoft YaHei",sans-serif';
  return [c,w,h];
}
function line(c,x,y,x1,y1,color,width=1) {
  c.beginPath();c.moveTo(x,y);c.lineTo(x1,y1);c.strokeStyle=color;c.lineWidth=width;c.stroke();
}
function landscape(c,w,h) {
  const x=(u,v)=>w*(.03+.68*u+.26*v);
  const y=(u,v,z=0)=>h*(.62-.125*u+.244*v-.58*z);
  const pk=model.density(field,2*cut,2*cut);
  const N=cut*2;
  for (let j=0;j<=N;j+=w<450?3:2) {
    const v=j/N, j0=cut+j;
    c.beginPath();
    for(let i=0;i<=N;i++){
      const u=i/N;
      const z=model.density(field,cut+i,j0)/pk;
      c.lineTo(x(u,v),y(u,v,z));
    }
    c.lineTo(x(1,v),y(1,v)+3);
    c.lineTo(x(0,v),y(0,v)+3);
    c.closePath();
    // Occlude the back cuts so that a sharp anti-diagonal ridge reads in depth.
    c.fillStyle=inks.paper;c.fill();
    const stroke=c.createLinearGradient(0,h*.08,0,h*.86);
    stroke.addColorStop(0,"#ef3359");
    stroke.addColorStop(.56,"#a41050");
    stroke.addColorStop(1,"#513276");
    c.strokeStyle=stroke;c.lineWidth=w<450?1:1.35;c.lineJoin="round";
    c.beginPath();
    for(let i=0;i<=N;i++){
      const u=i/N,z=model.density(field,cut+i,j0)/pk;
      c.lineTo(x(u,v),y(u,v,z));
    }
    c.stroke();
  }
  c.fillStyle=inks.soft;
  c.save();
  c.translate(x(0,1),y(0,1)+3);
  c.rotate(Math.atan2(-.125*h,.68*w));
  const fw=Math.hypot(.68*w,.125*h);
  for(let k=0;k<5;k++){
    line(c,fw*k/4,2,fw*k/4,7,inks.soft);
    c.fillText(String(k*2-4),fw*k/4,17);
  }
  c.fillText(t("Signal detuning (GHz)","信号光失谐 (GHz)"),fw*.5,36);
  c.restore();
  c.save();
  c.translate(x(0,0),y(0,0)+5);
  c.rotate(Math.atan2(.244*h,.26*w));
  const side=Math.hypot(.26*w,.244*h);
  for(let k=0;k<2;k++){
    line(c,k*side/2,1,k*side/2,5,inks.soft);
    c.fillText(String(4*k-4),k*side/2,14);
  }
  c.fillText(t("Idler (GHz)","闲频光 (GHz)"),side*.58,30);
  c.restore();
}

function map(c,w,h,phase) {
  const side=Math.floor(Math.min(w-116,h-65)),top=12,left=(w-side-12)/2;
  const key=left+side+13, n=2*cut+1;
  const pk=model.density(field,2*cut,2*cut);
  const colors=phase ? [[61,28,109],[42,98,189],[32,162,173],[255,212,119],
    [249,111,69],[189,30,90],[61,28,109]] : [[246,246,253],[224,210,241],[178,145,218],
    [125,68,160],[170,20,91],[236,54,64],[255,177,57]];
  function paint(u) {
    const x=Math.max(0,Math.min(.999999,u))*(colors.length-1),i=Math.floor(x);
    return colors[i].map((a,k)=>Math.round(a+(colors[i+1][k]-a)*(x-i)));
  }
  const off=document.createElement("canvas");off.width=n;off.height=n;
  const buffer=off.getContext("2d"),pixels=buffer.createImageData(n,n);
  for(let i=0;i<n;i++)for(let j=0;j<n;j++){
    const ii=cut+i,jj=3*cut-j,idx=ii*grid+jj;
    const db=10*Math.log10(model.density(field,ii,jj)/pk);
    const value=phase ? Math.atan2(field.im[idx],field.re[idx])/(2*Math.PI)+.5 : 1+db/35;
    pixels.data.set([...(db<-35 ? [255,255,255] : paint(value)),255],4*(j*n+i));
  }
  buffer.putImageData(pixels,0,0);
  c.imageSmoothingEnabled=!phase;
  c.drawImage(off,left,top,side,side);
  for(let i=0;i<=4;i++){
    const tick=i*crop/2-crop;
    c.fillText(tick,left+i*side/4,top+side+15);
    c.fillText(-tick,left-15,top+i*side/4);
  }
  c.fillText(t("Signal detuning (GHz)","信号光失谐 (GHz)"),left+side/2,top+side+38);
  c.save();c.translate(left-36,top+side/2);c.rotate(-Math.PI/2);
  c.fillText(t("Idler detuning (GHz)","闲频光失谐 (GHz)"),0,0);c.restore();
  for (let i=0;i<side;i++){
    c.fillStyle="rgb("+paint(1-i/side).join(",")+")"; c.fillRect(key,top+i,8,1.2);
  }
  c.fillStyle=inks.soft;c.textAlign="left";
  (phase?["π","0","−π"]:["0 dB","−17.5","−35"]).forEach((v,i)=>c.fillText(v,key+13,top+side*i/2));
}
function drawField() {
  const [c,w,h]=canvas($("field"));
  if(view==="ridge")landscape(c,w,h); else map(c,w,h,view==="phase");
  $("fieldText").textContent=t(...legends[view]);
}
function svg(tag,attrs,text) {
  const el=document.createElementNS("http://www.w3.org/2000/svg",tag);
  for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);
  if(text!==undefined)el.textContent=text;
  return el;
}
function drawCurve() {
  const g=$("curve"),w=g.clientWidth,h=g.clientHeight;
  g.replaceChildren();
  g.setAttribute("viewBox","0 0 "+w+" "+h);
  const l=40,r=w-18,a=36,b=h-51;
  const ticks=sampling ? Math.max(7,Math.ceil(10*Math.max(...samples.map(s=>Math.max(s.pair,s.independent)/s.events)))):5;
  const x=v=>l+(v+600)/1200*(r-l),y=p=>b-p*(b-a)*10/ticks;
  const path=(d,color,width,dash="")=>g.append(svg("path",{d,fill:"none",stroke:color,
    "stroke-width":width,"stroke-dasharray":dash,"stroke-linejoin":"round"}));
  const label=(px,py,text,color=inks.soft,anchor="middle",size=12)=>
    g.append(svg("text",{x:px,y:py,"font-size":size,fill:color,"text-anchor":anchor},text));
  for (let j=0;j<=ticks;j++){
    const yy=y(j/10);
    path("M"+l+","+yy+"H"+r,inks.rule,1,j===0?"":"2 4");
    label(l-8,yy+4,j*10+"%",inks.soft,"end");
  }
  for (let v=-600;v<=600;v+=w<400?300:200) {
    label(x(v),b+18,v<0?"−"+(-v):v);
  }
  label((r+l)/2,b+40,t("Relative delay (ps)","相对延迟 (ps)"),inks.soft,"middle",13);
  for (const [key,color] of [["pair",inks.berry],["independent",inks.iris]]){
    const d=rows.map((row,i)=>(i===0?"M":"L")+round(x(row.delay))+","+round(y(row[key]))).join("");
    path(d,color, key==="pair"?2:3);
    for(const row of samples) g.append(svg("circle",{
      cx:x(row.delay),cy:y(row[key]/row.events),r:2.7,stroke:color,"stroke-width":1.2,fill:inks.paper
    }));
  }
  // Draw leaders on opposite sides so labels remain legible when the dips meet.
  const m=x(0),sz=w<400?12:14;
  const target=y(rows[300].independent);
  const tx=m+(r-l)*.16,ty=Math.max(a+47,Math.min(b-44,target-20));
  path("M"+m+","+target+"L"+(tx-6)+","+(ty-4),inks.iris,1.1);
  label(tx,ty,t("Two sources","独立光源"),inks.iris,"start",sz);
  path("M"+m+","+b+"l"+(-(r-l)*.14)+",-22",inks.berry,1.1);
  label(m-(r-l)*.14-6,b-18,t("Same pair","同一对"),inks.berry,"end",sz);
  g.append(svg("g",{id:"cursor"}));
  const input=$("delay");
  input.style.cssText="left:"+(l-7)+"px;top:"+a+"px;width:"+(r-l+14)+"px;height:"+(b-a+8)+"px";
  input.setAttribute("aria-label",t("Relative delay (ps)","相对延迟 (ps)"));
  const paintCursor=()=>{
    const dt=Number(input.value),p=field.at(dt),xx=x(dt);
    const layer=$("cursor");
    layer.replaceChildren(svg("path",{d:"M"+xx+","+a+"V"+b,stroke:"#7a7791","stroke-width":1}));
    for(const [yy,color] of [[p.pair,inks.berry],[p.independent,inks.iris]])
      layer.append(svg("circle",{cx:xx,cy:y(yy),r:4.7,stroke:inks.paper,"stroke-width":1.6,fill:color}));
    layer.append(svg("path",{d:"M"+xx+","+(a-5)+"l-5,-8h10Z",fill:inks.soft}));
    $("time").textContent=dt+" ps";
    $("one").textContent=percent(p.pair);
    $("two").textContent=percent(p.independent);
    input.setAttribute("aria-valuetext",dt+" ps");
  };
  input.oninput=paintCursor;paintCursor();
}
function redraw() {drawField();drawCurve();}
function run() {
  field=model.simulate(cfg,grid,windowGHz);
  rows=spans.map(delay=>({delay,...field.at(delay)}));
  samples=sampling?model.counts(rows.filter((r,i)=>i%15===0),seed):[];
  $("samplefile").hidden=!sampling;
  $("counts").setAttribute("aria-pressed",sampling);
  $("counts").textContent=sampling?t("Hide counts","隐藏计数"):t("Sample counts","模拟计数");
  params.forEach(key=>{
    const el=$(key); el.value=cfg[key];
    const str=cfg[key].toFixed(key==="width"?1:2)+(key==="phase"?" rad/GHz²":" GHz");
    el.previousElementSibling.value=str;el.setAttribute("aria-valuetext",str);
  });
  $("purity").textContent=percent(field.purity);
  $("schmidt").textContent="K = "+field.schmidt.toFixed(3);
  $("toggle").textContent=cfg.phase===0?t("Add phase","添加相位"):t("Remove added phase","去掉附加相位");
  const value=percent(field.at(0).independent);
  $("observation").textContent=t(
    "At zero delay, the same pair never splits. Photons heralded by two identical rings split "+value+" of the time. Change the pair phase to move only the blue curve.",
    "零延迟时，同一对光子总是从同一端口离开。两个相同微环各自预报的光子有 "+value+" 的概率分开。调节联合谱相位，只有蓝线会变。");
  if(sampling) $("observation").textContent=t(
    "Circles show 200 simulated trials per delay and source arrangement. At zero delay, two independent sources gave "+samples[20].independent+" coincidences. The lines and cursor show probabilities.",
    "每个空心圆代表一种光路在该延迟下的 200 次模拟。零延迟时，两个独立光源有 "+samples[20].independent+" 次符合事件。曲线和光标给出理论概率。");
  redraw();
}
const notes=[
  ["Where the pair comes from","光子对从哪里来"],
  ["Two pump photons in a silicon microring can create a signal and an idler through spontaneous four-wave mixing. The ridges show how likely each frequency combination is. Switch to intensity to see the same distribution from above.",
  "在硅微环中，两个泵浦光子可通过自发四波混频生成一个信号光子和一个闲频光子。切片图展示两种频率的联合分布。选「强度」可从正上方看。"],
  ["Same pair","同一对光子"],
  ["Translate the two carrier frequencies into alignment, then send the photons into opposite inputs of an ideal 50:50 beam splitter. Our pair is symmetric under exchange. At zero delay the two paths to a coincidence cancel, even when the frequencies are strongly correlated.",
  "假设理想频率转换已使两个光子的载频相同。让它们从理想 50:50 分束器的两侧入射。模型中交换两个光子不会改变联合谱振幅。零延迟时，产生符合计数的两条路径振幅相消，即使两个光子的频率高度相关也是如此。"],
  ["Two sources","两个独立光源"],
  ["Detect an idler from each of two identical rings without resolving its frequency. Interfere the two remaining signal photons. The dip visibility is the purity of one heralded signal. Its reciprocal K is the effective number of spectral modes.",
  "用不分辨频率的探测器分别探测两只微环的闲频光子，再让两个信号光子干涉。这时干涉谷的可见度等于一个预报信号光子的谱纯度。纯度的倒数 K 是有效谱模数。"],
  ["A phase-only experiment","只改变相位"],
  ["The first control applies an ideal quadratic phase to the pair envelope after pump convolution. A phase-only change leaves the intensity intact. This is a mathematical intervention, not a model of a particular pulse shaper.",
  "第一个滑块给泵浦卷积后的双光子包络叠加理想二次相位。相位不会改变强度分布。这是数学对照实验，未指定实际的脉冲整形装置。"],
  ["What is fixed","模型条件"],
  ["Both collected resonances have 2 GHz power linewidth. The grid spans ±8 GHz per photon and the plot shows its central ±4 GHz. The calculation conditions on a generated pair and ignores multi-pair events, detector noise, residual mode mismatch and loss.",
  "收集的两个谐振峰功率半高全宽均为 2 GHz。计算网格覆盖 ±8 GHz，图中仅显示中央 ±4 GHz。结果以已产生光子对为条件，忽略多对事件、探测器噪声、残余模式失配和损耗。"]
];
function translate() {
  document.documentElement.lang=zh?"zh-CN":"en";
  document.title=t("Pairfold — Two-photon interference","Pairfold 双光子干涉");
  $("language").textContent=t("中文","English");
  for(const el of document.querySelectorAll("[data-zh]")) el.textContent=zh?el.dataset.zh:el.dataset.en;
  $("explain").replaceChildren(...notes.map((words,i)=>{
    const el=document.createElement(i%2?"p":"h3");el.textContent=t(...words);return el;
  }));
  run();
}
function save(name,content) {
  const a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob([content],{type:name.endsWith(".csv")?"text/csv":"application/json"}));
  a.download="pairfold-"+name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000);
}
$("csv").onclick=()=>save("coincidences.csv","delay_ps,same_pair,two_sources\n"+
  rows.map(r=>[r.delay,r.pair,r.independent].join(",")).join("\n")+"\n");
$("samplefile").onclick=()=>save("counts.csv","delay_ps,trials_per_arrangement,same_pair_counts,two_source_counts,seed\n"+
  samples.map(r=>[r.delay,r.events,r.pair,r.independent,seed].join(",")).join("\n")+"\n");
$("complex").onclick=()=>{
  const lines=["signal_GHz,idler_GHz,JSA_real_per_GHz,JSA_imag_per_GHz,JSI_per_GHz2"];
  const w=i=>(i===0||i===grid-1) ? 0.5 : 1;
  for(let i=0;i<grid;i++)for(let j=0;j<grid;j++){
    const k=i*grid+j,s=1/(field.step*Math.sqrt(w(i)*w(j)));
    lines.push([field.f[i],field.f[j],field.re[k]*s,field.im[k]*s,model.density(field,i,j)].join(","));
  }
  save("amplitudes.csv",lines.join("\n")+"\n");
};
$("settings").onclick=()=>save("settings.json",JSON.stringify({model:"pairfold/1",cfg,
  size:grid,halfSpanGHz:windowGHz,purity:field.purity,schmidt:field.schmidt,countsSeed:sampling?seed:null,
  delayPs:Number($("delay").value),probabilities:field.at(Number($("delay").value))},null,2));
$("notes").onclick=()=>$("guide").showModal();
$("download").onclick=()=>$("exports").showModal();
$("language").onclick=()=>{zh=!zh;translate();};
$("reset").onclick=()=>{cfg={...initial};sampling=false;seed=0;savedPhase=initial.phase;$("delay").value=0;setView("ridge");run();};
$("counts").onclick=()=>{sampling=!sampling;if(sampling)seed++;run();};
$("zero").onclick=()=>{$("delay").value=0;$("delay").oninput();};
$("toggle").onclick=()=>{
  if(cfg.phase){savedPhase=cfg.phase;cfg.phase=0;}else cfg.phase=savedPhase;
  run();
};
$("wide").onclick=()=>{cfg.pump=5;cfg.width=14;cfg.phase=0;run();};
function setView(next) {
  view=next;
  for(const el of document.querySelectorAll("[data-mode]")) el.setAttribute("aria-pressed",el.dataset.mode===view);
  drawField();
}
for(const el of document.querySelectorAll("[data-mode]")) el.onclick=()=>setView(el.dataset.mode);
for(const key of params) $(key).oninput=()=>{cfg[key]=Number($(key).value);run();};
translate();
const observer=new ResizeObserver(redraw);
document.querySelectorAll(".stage").forEach(el=>observer.observe(el));
document.fonts.ready.then(redraw);
