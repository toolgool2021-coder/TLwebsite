"use strict";

// Decorative layers share the sky's light sprites and the player's analyser.
// Each canvas is sized on demand and drawn only while its section is on screen.
window.createPortfolio = ({glow,star,noise}, enabled, readBass) => {
  const {PI,sin,cos,min,max,pow} = Math;
  const tau = PI*2;
  const root = document.documentElement;
  const layers = new Map();
  const visible = new Set();
  let raf = 0, last = 0, beat = 0, accent;
  const fract = n => n-Math.floor(n);

  // The four illustrations occupy 793 × 496 quadrants in projects.webp.
  function reflection(ctx,t,x,y,color) {
    ctx.strokeStyle=color;
    for (let i=0;i<3;i++) {
      const u=fract(t*.42+i/3);
      ctx.globalAlpha=.65*sin(PI*u);
      ctx.lineWidth=1.9-u;
      ctx.beginPath();
      ctx.ellipse(x,y,18+u*218,2+u*19,0,0,tau);
      ctx.stroke();
    }
  }

  function nexora(ctx,t) {
    const red="#ff311c";
    // Two flashes following the bevels of the N.
    for (const [x,y,dx,dy] of [[177,392,133,-282],[536,355,113,-299]]) {
      const u=fract(t*.36+x*.005);
      const px=x+dx*u, py=y+dy*u;
      ctx.globalAlpha=sin(PI*u);
      const beam=ctx.createLinearGradient(px,py,px-dx*.33,py-dy*.33);
      beam.addColorStop(0,"#fff3c5");
      beam.addColorStop(.35,red);
      beam.addColorStop(1,"transparent");
      ctx.strokeStyle=beam;
      ctx.lineWidth=3;
      ctx.beginPath();
      ctx.moveTo(px,py);
      ctx.lineTo(px-dx*.33,py-dy*.33);
      ctx.stroke();
      star(ctx,px,py,19+beat*12,red,.27);
      glow(ctx,px,py,104,red);
    }
    for (let i=0;i<24;i++) {
      const u=fract(t*(.08+.13*noise(i))+i*.618);
      const x=u*960-80, y=noise(i+3)*490+90-u*295;
      if (x>220 && x<560) continue;
      ctx.globalAlpha=.8*sin(PI*u);
      ctx.strokeStyle=red;
      ctx.lineWidth=1+beat;
      ctx.beginPath();
      ctx.moveTo(x-46,y+14);
      ctx.lineTo(x,y);
      ctx.stroke();
      glow(ctx,x,y,14,red);
    }
    reflection(ctx,t,435,416,red);
  }

  function prism(ctx,t) {
    const violet="#c782ff";
    for (let i=0;i<2;i++) {
      const phase=t*1.29+i*PI;
      for (let j=0;j<48;j++) {
        const a=phase-j*.018;
        const x=400+327*cos(a), y=208+141*sin(a)-70*cos(a);
        ctx.globalAlpha=(1-j/48)**2;
        if (!j) star(ctx,x,y,15+8*beat,violet,t);
        glow(ctx,x,y,23-j*.32,violet);
      }
    }
    ctx.globalAlpha=.52+.32*sin(t*3)+.16*beat;
    star(ctx,400,223,38+beat*27,violet,.09);
    glow(ctx,400,223,120,violet);
    reflection(ctx,t,325,429,violet);
  }

  function school(ctx,t) {
    // Project the moving highlight onto the tilted calendar grid.
    ctx.save();
    ctx.transform(1,.116,-.34,1,313,185);
    for (let i=0;i<12;i++) {
      const col=i%4, row=Math.floor(i/4);
      const u=fract((t*2.5-i)/12);
      if (u>.25) continue;
      const x=col*58, y=row*52;
      ctx.globalAlpha=sin(u*PI*4);
      glow(ctx,x,y,62,"#269aff");
      ctx.fillStyle="#83cbff";
      if (ctx.roundRect) {
        ctx.beginPath();
        ctx.roundRect(x-19,y-16,38,32,6);
        ctx.fill();
      } else ctx.fillRect(x-19,y-16,38,32);
    }
    ctx.restore();
    ctx.globalAlpha=.6+.4*cos(t*2);
    star(ctx,358,39,16+beat*10,"#97e5ff",-.2);
    reflection(ctx,t,395,409,"#52cdff");
  }

  function island(ctx,t) {
    for (let i=0;i<46;i++) {
      const u=fract(i*.618+t*(.065+.055*noise(i)));
      const x=56+680*noise(i+43)+32*sin(t*1.1+i+u*9);
      const y=425-395*u+18*cos(i+t*1.5);
      ctx.globalAlpha=sin(PI*u)*(.62+.38*sin(i+t*3));
      const r=5+19*noise(i+21)+beat*6;
      glow(ctx,x,y,r,"#ceff39");
      if (i%7===0) star(ctx,x,y,r*.45,"#ffdf4f",t*.54);
    }
    // Tumbling leaves detach from the outer branches.
    for (let i=0;i<7;i++) {
      const u=fract(t*.177+i/7);
      const side=i%2 ? 1 : -1;
      ctx.save();
      ctx.translate(400+side*(124+85*noise(i)+u*128)+24*sin(u*10+i),109+u*290);
      ctx.rotate(i+u*5+sin(t*2+i));
      ctx.scale(1,.65+.35*cos(u*20));
      ctx.globalAlpha=sin(PI*u)**.6;
      ctx.fillStyle=i%3 ? "#b3dc25" : "#ffcb43";
      ctx.beginPath();
      ctx.moveTo(-10,0);
      ctx.quadraticCurveTo(0,-10,10,0);
      ctx.quadraticCurveTo(0,10,-10,0);
      ctx.fill();
      ctx.restore();
    }
    reflection(ctx,t,391,425,"#a7cd38");
  }

  function wave(ctx,t,w,h) {
    // Strands of light drift in and out of phase behind the two headings.
    ctx.strokeStyle=accent;
    const lines=w<500 ? 10 : 16;
    for (let i=0;i<lines;i++) {
      const v=i/(lines-1);
      const yAt=u=>h*(.5+(.18+beat*.065)*sin(u*9+t*1.6+v*2.4)+.12*cos(13*u-t+v*3)+.12*(v-.5));
      ctx.beginPath();
      for (let j=0;j<=96;j++) {
        const u=j/96;
        ctx.lineTo(u*w,yAt(u));
      }
      if (i%3===0) {
        const head=fract(t*.17+v*.68);
        ctx.globalAlpha=.9;
        glow(ctx,head*w,yAt(head),15+beat*14,accent);
      }
      ctx.globalAlpha=.12+.24*pow(cos(v*5+t),4);
      ctx.lineWidth=i%4===0 ? 1.65 : .8;
      ctx.stroke();
    }
  }

  const plane = new Path2D(document.querySelector("#plane path").getAttribute("d"));
  let launchTime=0;
  function flight(ctx,t,w,h) {
    for (let i=0;i<68;i++) {
      const u=fract(noise(i+16)+t*(.035+noise(i)*.04));
      const x=w*noise(i+3)+24*sin(i+t*.8);
      ctx.globalAlpha=sin(u*PI)**2*(.55+.42*cos(i+t*2));
      if (i%7===0) star(ctx,x,h*(1-u),5+6*noise(i+7),accent,t*.4);
      else glow(ctx,x,h*(1-u),4+9*noise(i+17),accent);
    }
    // The paper plane loops above the heading and leaves a tapering trail.
    const u=fract((t-launchTime)/7);
    function path(p) {
      const a=(p-.5)*tau;
      return [w*(1.35*p-.16-.32*sin(a)*Math.exp(-a*a*.52)), h*(.17+.105*cos(2*a)-.024*sin(a))];
    }
    ctx.strokeStyle=accent;
    ctx.lineCap="round";
    const [x,y]=path(u);
    let px=x, py=y;
    for (let i=1;i<=85;i++) {
      const [nx,ny]=path(u-i*.003);
      ctx.globalAlpha=(1-i/85)**1.5;
      ctx.lineWidth=2.4-i*.022;
      ctx.beginPath();
      ctx.moveTo(px,py);
      ctx.lineTo(nx,ny);
      ctx.stroke();
      if (i%3===0) glow(ctx,nx,ny,9,accent);
      px=nx; py=ny;
    }
    const [tx,ty]=path(u+.001);
    ctx.globalAlpha=1;
    glow(ctx,x,y,48+beat*18,accent);
    ctx.translate(x,y);
    ctx.rotate(Math.atan2(ty-y,tx-x)+PI*.23);
    const scale=min(1.6,w/850+.58);
    ctx.scale(scale,scale);
    ctx.translate(-12,-12);
    ctx.strokeStyle="#fff";
    ctx.lineWidth=1.6;
    ctx.lineJoin="round";
    ctx.stroke(plane);
  }

  const resize = new ResizeObserver(entries => {
    for (const {target} of entries) layers.get(target).dirty=true;
  });
  const observer = new IntersectionObserver(entries => {
    for (const {target,isIntersecting} of entries) {
      const layer=layers.get(target);
      layer.host.classList.toggle("in-view",isIntersecting);
      if (isIntersecting) visible.add(layer);
      else visible.delete(layer);
    }
    refresh();
  });
  function add(host,draw,offset=0) {
    const canvas=document.createElement("canvas");
    canvas.className="art-motion";
    canvas.setAttribute("aria-hidden","true");
    const ctx=canvas.getContext("2d");
    if (!ctx) return;
    host.append(canvas);
    const layer={host,ctx,draw,time:offset,dirty:true};
    layers.set(canvas,layer);
    resize.observe(canvas);
    observer.observe(canvas);
    return layer;
  }

  function fit(layer) {
    const {canvas}=layer.ctx;
    const w=canvas.clientWidth, h=canvas.clientHeight;
    if (!w || !h) return;
    const ratio=min(devicePixelRatio,1.6,1400/w,700/h);
    canvas.width=Math.round(w*ratio);
    canvas.height=Math.round(h*ratio);
    layer.w=w; layer.h=h;
    layer.dirty=false;
  }

  function frame(now) {
    raf=requestAnimationFrame(frame);
    if (last && now-last<31) return;
    const dt=last ? min((now-last)/1000,.1) : 0;
    last=now;
    beat+=(readBass()-beat)*min(1,dt*15);
    for (const layer of visible) {
      if (layer.dirty) fit(layer);
      if (layer.dirty) continue;
      const {ctx,draw,w,h}=layer;
      ctx.clearRect(0,0,ctx.canvas.width,ctx.canvas.height);
      ctx.save();
      ctx.scale(ctx.canvas.width/w,ctx.canvas.height/h);
      ctx.globalCompositeOperation="lighter";
      layer.time+=dt;
      draw(ctx,layer.time,w,h);
      ctx.restore();
    }
  }
  function refresh() {
    const running=enabled() && visible.size && !document.hidden && !document.querySelector("dialog[open]");
    if (!running) {
      cancelAnimationFrame(raf);
      last=raf=0;
      return;
    }
    const color=getComputedStyle(root).getPropertyValue("--accent").trim();
    accent=/^#[\da-f]{6}$/i.test(color) ? color : "#cba6ff";
    if (!raf) raf=requestAnimationFrame(frame);
  }
  const dialogs=new MutationObserver(refresh);
  document.querySelectorAll("dialog").forEach(el=>dialogs.observe(el,{attributes:true,attributeFilter:["open"]}));

  const groups=new IntersectionObserver(entries=>{
    for (const {target,isIntersecting} of entries) target.classList.toggle("in-view",isIntersecting);
  });
  document.querySelectorAll(".social-grid,.team-grid,footer").forEach(el=>groups.observe(el));
  document.querySelectorAll(".social-card").forEach((el,i)=>el.style.setProperty("--order",i));

  const covers={nexora,prism,school,island};
  for (const cover of document.querySelectorAll(".cover[data-art]")) {
    const art=cover.dataset.art;
    const draw=covers[art];
    if (!draw) continue;
    add(cover,(ctx,t,w,h)=>{
      // Match the 201% sprite crop including the overlap between quadrants.
      ctx.scale(w*2.01/1586,h*2.01/992);
      ctx.translate(art==="prism" || art==="island" ? -4 : 0,art==="school" || art==="island" ? -2.5 : 0);
      draw(ctx,t);
    });
  }
  add(document.querySelector("#socials .section-heading"),wave);
  add(document.querySelector("#people .section-heading"),wave,2.1);
  const closing=add(document.querySelector(".closing"),flight,.65);
  document.addEventListener("tl:copied",()=>{
    if (closing && enabled()) launchTime=closing.time-.8;
  });
  return {refresh};
};
