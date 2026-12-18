"use strict";

(() => {
  const root = document.documentElement;
  const hero = document.querySelector(".hero");
  const stage = hero.querySelector(".sculpture");
  const landscape = hero.querySelector(".landscape");
  let metal = stage.querySelector(".metal");
  const aura = stage.querySelector(".aura");
  const ctx = aura.getContext("2d");
  const sky = window.createSky?.();
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const { PI, sin, cos, exp, pow, min, max } = Math;
  const TAU = 2 * PI;
  const clamp = (x, lo = 0, hi = 1) => min(hi,max(lo,x));
  const colors = { ember: [1,.105,.026], ice: [.055,.58,1], gold: [1,.55,.074], space: [.51,.18,1] };
  const trails = {ember:"#ff3510", ice:"#32afff", gold:"#ffb121", space:"#b16bff"};
  const theme = () => root.dataset.theme || "ember";
  const enabled = () => !root.classList.contains("no-effects") && !reduce.matches;
  const frame = {
    rotation: [0,.24,-.17], zoom:.64, lift:0, time:0, spread:0, flash:0, light:[0,0],
    fire: [...colors[theme()]], ice:0, gold:0
  };
  let render;
  const atlasUrl = new URL("images/rotation.webp",document.currentScript.src);
  let size = 0, height = 0, scale = 1, cssWidth = 0;
  let visible = true, raf = 0, last = 0, elapsed = 0;
  let angle = 0, velocity = 0, pointerX = 0, pointerY = 0;
  let drag = null, moved = false, scroll = 0, pulseAge = 10;
  const signDuration = 3.06;
  let beat = 0, signAge = Infinity;
  let slow = 0, loadingAtlas = false;
  const peaks = window.createCrown?.heights || [];

  // The optional turntable uses the same mesh, rendered by tools/render-atlas.py.
  function useAtlas() {
    if (loadingAtlas) return;
    loadingAtlas = true;
    const sheet = new Image();
    sheet.onload = () => {
      const fallback = document.createElement("canvas");
      fallback.className = "metal";
      fallback.setAttribute("aria-hidden","true");
      metal.replaceWith(fallback);
      metal = fallback;
      const context = metal.getContext("2d");
      stage.classList.add("baked");
      render = state => {
        const index = (Math.round(state.rotation[0]*112/PI)%56+56)%56;
        const pixels = metal.width;
        const width = pixels*state.zoom/.64;
        context.setTransform(1,0,0,1,0,0);
        context.clearRect(0,0,pixels,pixels);
        context.translate(pixels/2,(1-state.lift)*pixels/2);
        context.rotate(-state.rotation[2]);
        context.drawImage(sheet,index%8*576,Math.floor(index/8)*496,576,496,
          -width*.45,-width*296/640,width*.9,width*496/640);
      };
      resize();
    };
    sheet.onerror = () => {
      if (!render || metal.getContext("webgl")?.isContextLost()) {
        stage.classList.add("still");
        stage.disabled = true;
      }
    };
    sheet.src = atlasUrl.href;
  }

  // A tight canvas around the object avoids rendering the empty half of the page.
  function resize() {
    const w = landscape.clientWidth, h = landscape.clientHeight;
    const portrait = getComputedStyle(landscape).getPropertyValue("--stacked").trim() === "1";
    cssWidth = portrait ? min(w*.88,h*.93) : min(w*.414,h*.94);
    const x = landscape.offsetLeft + w*(portrait ? .50 : .745);
    const y = landscape.offsetTop + h*(portrait ? .448 : .438);
    stage.style.cssText = `left:${x}px;top:${y}px;width:${cssWidth}px`;
    sky?.resize(x,y,cssWidth);
    const pixels = min(1280,Math.round(cssWidth*1.2*min(2,devicePixelRatio)));
    if (metal.width !== pixels || metal.height !== pixels) {
      metal.width = pixels;
      metal.height = pixels;
    }
    size = aura.width = Math.ceil(cssWidth*1.47*min(1.3,devicePixelRatio));
    height = aura.height = Math.round(size/1.15);
    scale = size/1.47;
    schedule();
  }

  function schedule() {
    if (render && !raf && visible && !document.hidden) raf = requestAnimationFrame(tick);
  }

  // The glow sprite is shared by the flares, dust and the orbiting comet.
  const glow = document.createElement("canvas");
  glow.width = glow.height = 96;
  const brush = glow.getContext("2d");
  function tintGlow(color) {
    const gradient = brush.createRadialGradient(48,48,0,48,48,48);
    gradient.addColorStop(0,"white");
    gradient.addColorStop(.045,color+"ef");
    gradient.addColorStop(.18,color+"7c");
    gradient.addColorStop(.55,color+"21");
    gradient.addColorStop(1,color+"00");
    brush.clearRect(0,0,96,96);
    brush.fillStyle = gradient;
    brush.fillRect(0,0,96,96);
  }
  let tint;
  function bloom(x,y,r,alpha) {
    ctx.globalAlpha = clamp(alpha);
    ctx.drawImage(glow,x-r,y-r,r*2,r*2);
  }

  function flare(x,y,rotation,strength) {
    bloom(x,y,scale*.088,strength);
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(rotation);
    ctx.fillStyle = "#fff8ec";
    for (let j=0; j<2; j++) {
      ctx.rotate(PI/2);
      const len = scale*strength*(j ? .047 : .023);
      ctx.beginPath();
      ctx.moveTo(-len,0); ctx.lineTo(0,-1.3); ctx.lineTo(len,0); ctx.lineTo(0,1.3);
      ctx.fill();
    }
    ctx.restore();
  }

  // The metal and the flares use the same projection, including during disassembly.
  function reflections(t) {
    const [yaw,pitch,roll] = frame.rotation;
    const baked = stage.classList.contains("baked");
    const tilt = baked ? .255+.075*cos(yaw*4) : pitch;
    const spread = baked ? 0 : frame.spread;
    for (let i=0;i<peaks.length;i++) {
      const a = yaw + TAU*i/peaks.length, r = 1.296+spread*.265;
      const y = (peaks[i]+spread*(.23+.17*sin((i+1)*7)))*.82-.04;
      const x = r*sin(a), z = r*cos(a);
      const h = y*cos(tilt)+z*sin(tilt);
      const depth = z*cos(tilt)-y*sin(tilt);
      const k = .6*scale/(1-depth/6);
      const sx = k*frame.zoom*(x*cos(roll)-h*sin(roll));
      const sy = -k*(frame.zoom*(x*sin(roll)+h*cos(roll))+frame.lift);
      const strength = pow(max(0,cos(a*3+t*1.6)),14)*clamp(depth+.6) + frame.flash;
      if (strength<.01) continue;
      flare(sx,sy,.32+roll,strength);
    }
  }

  // Sample the actual header logo once, in its 44 × 36 viewBox. Points fly in
  // from different depths, settle on the strokes, then spiral back into orbit.
  const stars = [];
  const outline = new Path2D();
  function sampleLogo() {
    for (const path of document.querySelectorAll(".brand-mark path")) {
      outline.addPath(new Path2D(path.getAttribute("d")));
      const length = path.getTotalLength();
      for (let d=0; d<length; d+=.24) {
        const {x,y} = path.getPointAtLength(d);
        const i = stars.length;
        stars.push({x:x-22, y:y-18, phase:i*2.39996, depth:sin(i*71.7)});
      }
    }
  }
  function smooth(u) {
    const v = clamp(u);
    return v*v*(3-2*v);
  }
  function constellation(t, color) {
    if (!stars.length) sampleLogo();
    const unit = scale*.018;
    const hold = smooth((signAge-.58)/.48) * smooth((2.42-signAge)/.47);
    const hue = theme() === "space" ? "#75dfff" : "#fff2c1";
    ctx.save();
    ctx.translate(0, -scale*(.018+.014*sin(t*2)));
    ctx.rotate(.045*frame.light[0]);
    if (hold>0) {
      ctx.save();
      ctx.scale(unit,unit);
      ctx.translate(-22,-18);
      ctx.lineJoin = ctx.lineCap = "round";
      ctx.strokeStyle = color;
      ctx.globalAlpha = .35*hold;
      ctx.lineWidth = 1.5;
      ctx.stroke(outline);
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = .19;
      ctx.globalAlpha = .92*hold;
      ctx.stroke(outline);
      ctx.restore();
    }
    for (let i=0; i<stars.length; i++) {
      const {x,y,phase,depth} = stars[i];
      const age = signAge-.115*depth;
      const arrive = smooth((age-.11)/.89);
      const depart = smooth((age-2.04)/.82);
      const free = 1-arrive+depart;
      const a = phase + 4.6*(arrive+depart) + t*.5;
      const radius = scale*free*(.4+.13*depth+.11*sin(free*PI));
      const px = x*unit*(1-free) + cos(a)*radius + unit*depth*.6;
      const py = y*unit*(1-free) + sin(a)*radius*.76 + unit*.6*cos(i*73.2);
      const intensity = smooth(age*4)*smooth((2.94-age)*4)*(.57+.43*sin(phase+t*4));
      if (intensity<.05) continue;
      const r = scale*(i%17===0 ? .0036 : .0021)*(1+depth*.42);
      bloom(px,py,r*9,intensity*.78);
      ctx.globalAlpha = intensity;
      ctx.fillStyle = i%3===0 ? hue : "#fff";
      ctx.fillRect(px-r,py-r,2*r,2*r);
    }
    // A travelling glint picks out each point as the constellation locks in.
    for (const [x,y] of [[-20,-9],[0,-15],[20,-9]]) {
      const light = hold*(.55+.45*cos(x*.17-signAge*6));
      if (light<.01) continue;
      flare(x*unit,y*unit,.15+.12*sin(t),light*1.4);
    }
    ctx.restore();
  }

  function atmosphere(t, energy) {
    const color = trails[theme()];
    if (color !== tint) { tintGlow(color); tint = color; }
    ctx.setTransform(1,0,0,1,size/2,height/2);
    ctx.clearRect(-size/2,-height/2,size,height);
    ctx.globalCompositeOperation = "lighter";
    const y = scale*(.13-.6*frame.lift);
    // Narrow luminous trails in front, fading out where the band hides the orbit.
    const phase = t*1.42 + angle*.72;
    const tilt = -.14+.15*sin(t*.69)+frame.light[1]*.11;
    function orbit(a,lane) {
      const r = scale*(.564+lane*.013+frame.spread*.076+beat*.045);
      return [r*cos(a),y+r*(sin(a)*(.21+.02*lane)+cos(a)*tilt+.043*sin(a*3+t*.6+lane*.6))];
    }
    for (let lane=0;lane<3;lane++) {
      const head = phase+lane*.33;
      let prev = orbit(head,lane);
      for (let i=0;i<86;i++) {
        const a = head-i*.051;
        const next = orbit(a,lane);
        const light = clamp(.6+sin(a)*2.3)*pow(1-i/86,1.65);
        if (light>0) {
          if (!i) bloom(...next,scale*(.043+.04*energy),light);
          ctx.strokeStyle = lane === 0 && i<20 ? "#fff6ca" : color;
          ctx.lineWidth = (lane ? .85 : 1.65)*scale/500;
          ctx.globalAlpha = light*(lane ? .68 : .97);
          ctx.beginPath();ctx.moveTo(...prev);ctx.lineTo(...next);ctx.stroke();
          if (i%2===0) bloom(...next,scale*.032,light*.52);
        }
        prev = next;
      }
    }
    for (let i=0; i<145; i++) {
      const phi = i*2.39996;
      const f = (t*(.14+.07*sin(i*92))+i*.618034)%1;
      const radius = (.16+.46*f+.035*cos(i*4.1+t*3))*scale;
      const a = phi+f*1.62+t*.21;
      const x = radius*cos(a), py = radius*sin(a)*.82 + y*.52;
      const opacity = sin(f*PI)**2*(.36+.34*cos(i*3+t*2)+energy*.4);
      if (opacity<.012) continue;
      bloom(x,py,scale*(.005+.015*(i%11===0 ? 1 : .2)),opacity);
      ctx.fillStyle = i%4===0 ? "#fff4dd" : color;
      ctx.globalAlpha = clamp(opacity*1.4);
      ctx.fillRect(x-1,py-1,scale*.0035,scale*.0035);
    }
    if (pulseAge < 1.05) {
      const f = pulseAge/1.05;
      // A collapsing flash and a pressure wave travel out through the orbit.
      const wave = scale*(.095+.53*(1-pow(1-f,2)));
      bloom(0,0,scale*.62,.68*(1-f)**5);
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(0,0,wave,wave*.84,frame.rotation[2],0,TAU);
      ctx.globalAlpha = .76*(1-f)**2;
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.2+4*(1-f);
      ctx.shadowColor = color;
      ctx.shadowBlur = 18;
      ctx.stroke();
      ctx.restore();
      for (let i=0; i<82; i++) {
        const a = i*2.39996;
        const r = (.17+(1-pow(1-f,2))*(.38+.15*sin(i*12.9)))*scale;
        const x = cos(a)*r, py = sin(a)*r*.76;
        ctx.strokeStyle = i%4===0 ? "#fff" : color;
        ctx.globalAlpha = (1-f)**2;
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(x,py);ctx.lineTo(x*(1+.18*(1-f)),py*(1+.18*(1-f)));ctx.stroke();
        bloom(x,py,scale*.025,1-f);
      }
    }
    if (signAge < signDuration) constellation(t,color);
    else reflections(t);
  }

  let analyser, samples;
  const audio = document.getElementById("audioElement");
  // Connect the audio graph only during a user-initiated playback action.
  document.querySelector("#playBtn")?.addEventListener("click", () => {
    if (!window.AudioContext || !audio) return;
    if (!analyser) {
      let context;
      try { context = new AudioContext(); } catch { return; }
      analyser = context.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = .63;
      samples = new Uint8Array(analyser.frequencyBinCount);
      const source = context.createMediaElementSource(audio);
      source.connect(context.destination);
      source.connect(analyser);
    }
    if (analyser.context.state === "suspended") analyser.context.resume().catch(()=>{});
  });

  function readBass() {
    if (!analyser || audio.paused) return 0;
    analyser.getByteFrequencyData(samples);
    return clamp((samples[1]+samples[2]-225)/265);
  }
  const portfolio = sky && window.createPortfolio?.(sky.lights, enabled, readBass);

  function tick(now) {
    raf = 0;
    const active = enabled();
    // Watch sustained frame time, excluding first paint and background-tab pauses.
    const interval = last ? (now-last)/1000 : 0;
    const dt = min(.12, interval);
    if (active && !loadingAtlas && elapsed > .35 && interval < .5) {
      slow = max(0,slow+(interval>.059 ? 1 : -1));
      if (slow>=12) useAtlas();
    }
    last = now;
    const blend = 1-exp(-dt*7);
    if (active) {
      elapsed += dt;
      pulseAge += dt;
      signAge += dt;
    }
    const bass = active ? readBass() : 0;
    beat += (bass-beat)*min(1,dt*20);
    const t = elapsed;
    const scrollTarget = clamp(scrollY/hero.offsetHeight);
    scroll += (scrollTarget-scroll)*blend;
    if (!drag && active) {
      angle += dt*(.62+velocity+beat*.41);
      velocity *= exp(-dt*2.2);
    }

    const intro = active ? pow(1-clamp(t/1.48),3) : 0;
    const kick = active ? sin(PI*clamp(pulseAge/1.12))**2 : 0;
    const impulse = active ? -1.86*pow(1-clamp(pulseAge/1.2),3) : 0;
    const light = frame.light;
    light[0] += (pointerX-light[0])*blend;
    light[1] += (pointerY-light[1])*blend;
    const {fire} = frame;
    const target = theme();
    const mix = active ? blend : 1;
    for (let i=0;i<3;i++) fire[i] += (colors[target][i]-fire[i])*mix;
    frame.gold += (Number(target==="gold")-frame.gold)*mix;
    frame.ice += (Number(target==="ice")-frame.ice)*mix;

    frame.time = t;
    frame.rotation = active ? [
      angle-1.68*intro+impulse+.36*light[0]+scroll*1.65,
      .238+.087*cos(t*1.22)+.19*light[1]-.54*scroll-.56*kick,
      -.202+.116*sin(t*.94)-.088*light[0]-.28*intro+.29*kick
    ] : [.07,.28,-.18];
    frame.lift = active ? .056*sin(t*1.74)-.007-.03*light[1]-.12*intro : -.045;
    frame.spread = .98*intro+kick;
    frame.flash = active ? .14*beat+.46*exp(-pulseAge*4)+.26*intro : 0;
    frame.zoom = active ? .636-.156*intro-.11*kick-.084*scroll+.019*beat : .64;
    const dissolve = smooth((signAge-.1)/.48)*smooth((signDuration-signAge)/.66);
    if (dissolve<1) render(frame);
    if (dissolve || metal.style.opacity) metal.style.opacity = dissolve ? 1-dissolve : "";
    sky?.draw(t,beat*.55+kick,active,analyser && !audio.paused ? samples : null,angle,velocity);
    if (active) {
      atmosphere(t,beat+kick);
      schedule();
    } else {
      ctx.setTransform(1,0,0,1,0,0);
      ctx.clearRect(0,0,size,height);
    }
  }

  function pulse() {
    if (!enabled()) return;
    signAge = Infinity;
    // Keep the orientation continuous even on two rapid presses.
    angle += 1.86*(1-pow(1-clamp(pulseAge/1.2),3));
    pulseAge = 0;
    schedule();
  }

  stage.addEventListener("pointerdown",event => {
    if (!enabled() || event.button!==0 || !event.isPrimary) return;
    stage.classList.add("handled");
    moved = false;
    velocity = 0;
    drag = {id:event.pointerId, start:event.clientX, x:event.clientX, t:event.timeStamp};
    stage.setPointerCapture(event.pointerId);
  });
  hero.addEventListener("pointermove", event => {
    if (!enabled()) return;
    const rect = stage.getBoundingClientRect();
    pointerX = clamp((event.clientX-rect.left)/rect.width*2-1,-1,1);
    pointerY = clamp(1-(event.clientY-rect.top)/rect.height*2,-1,1);
    if (!drag || drag.id!==event.pointerId) return;
    const delta = (event.clientX-drag.x)*TAU/cssWidth;
    if (Math.abs(event.clientX-drag.start)>5) {
      moved=true;
      signAge=Infinity;
    }
    angle += delta;
    velocity = clamp(1000*delta/max(12,event.timeStamp-drag.t),-8,8);
    drag.x = event.clientX;
    drag.t = event.timeStamp;
  });
  stage.addEventListener("lostpointercapture",event => {
    if (drag && event.timeStamp-drag.t>100) velocity = 0;
    drag=null;
    if (event.pointerType!=="mouse") pointerX=pointerY=0;
  });
  hero.addEventListener("pointerleave",()=>{ pointerX=pointerY=0; });
  stage.addEventListener("click",event=>{
    if (!enabled() || (moved && event.detail)) return;
    stage.classList.add("handled");
    if (signAge < 2.8) {
      if (signAge > .95) signAge = max(signAge,2);
      return;
    }
    pulse();
    signAge = 0;
    document.dispatchEvent(new Event("tl:crown"));
  });
  document.addEventListener("tl:preview", pulse);
  document.querySelector(".tl-fireworks")?.addEventListener("click", pulse);
  stage.addEventListener("keydown",event=>{
    if (event.key==="ArrowLeft" || event.key==="ArrowRight") {
      stage.classList.add("handled");
      signAge=Infinity;
      event.preventDefault();
      velocity=event.key==="ArrowLeft" ? -4 : 4;
    }
  });

  function resume() {
    portfolio?.refresh();
    last = 0;
    cancelAnimationFrame(raf);
    raf = 0;
    stage.disabled = !enabled() || stage.classList.contains("still");
    if (stage.disabled) {
      document.body.classList.add("intro-done");
      elapsed = max(elapsed,1.48);
      velocity = pointerX = pointerY = beat = 0;
      pulseAge = signAge = Infinity;
      drag = null;
      metal.style.opacity = "";
    }
    schedule();
  }
  new MutationObserver(changes=>{
    if (changes.some(change=>change.attributeName==="data-theme")) pulse();
    resume();
  }).observe(root,{attributes:true,attributeFilter:["class","data-theme"]});
  document.addEventListener("visibilitychange",resume);
  reduce.addEventListener("change",resume);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;resume();}).observe(hero);
  new ResizeObserver(resize).observe(landscape);
  window.addEventListener("resize", resize);

  // Let the headings and cards animate once as they enter the viewport.
  // Content remains readable if scripts are delayed or animations are disabled.
  function setupPageMotion() {
    // Short-lived sparks mark a fast swipe or pointer movement without replacing the cursor.
    let prevX = 0, prevY = 0, previous = 0;
    function trace(e) {
      if (!enabled() || !e.isPrimary || document.querySelector("dialog[open]")) return;
      const tap = e.type === "pointerdown";
      if (!tap && (e.timeStamp-previous < 32 || Math.hypot(e.clientX-prevX,e.clientY-prevY) < 16)) return;
      prevX = e.clientX;
      prevY = e.clientY;
      previous = e.timeStamp;
      const spark = document.createElement("i");
      spark.setAttribute("aria-hidden","true");
      spark.className = tap ? "tracer ring" : "tracer";
      spark.style.cssText = `left:${prevX}px;top:${prevY}px`;
      document.body.append(spark);
      setTimeout(() => spark.remove(), 560);
    }
    document.addEventListener("pointermove",trace,{passive:true});
    document.addEventListener("pointerdown",trace,{passive:true});

    const title = hero.querySelector("h1");
    const name = title.firstChild;
    title.setAttribute("aria-label", title.textContent);
    name.replaceWith(...Array.from(name.textContent, (character,index) => {
      const letter = document.createElement("i");
      letter.textContent = character;
      letter.setAttribute("aria-hidden","true");
      letter.style.setProperty("--index",index);
      return letter;
    }));

    const reveal = new IntersectionObserver(entries => {
      let stagger = 0;
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const el = entry.target;
        reveal.unobserve(el);
        if (!enabled() || entry.boundingClientRect.top < 0) continue;
        el.style.setProperty("--delay",min(stagger,240)+"ms");
        stagger += 75;
        el.classList.add("enter");
        function finish(event) {
          if (event.target !== el || event.pseudoElement) return;
          el.classList.remove("enter");
          el.removeEventListener("animationend",finish);
          el.removeEventListener("animationcancel",finish);
        }
        el.addEventListener("animationend",finish);
        el.addEventListener("animationcancel",finish);
      }
    }, {rootMargin:"0px 0px -4% 0px"});
    const targets = ".section-heading, .project, .team-card, .social-card, .closing .wrap, .directory-grid a";
    document.querySelectorAll(targets).forEach(el => reveal.observe(el));

    for (const el of document.querySelectorAll(".project, .social-card, .team-card, .directory-grid a")) {
      const cover = el.querySelector(".cover");
      el.addEventListener("pointermove", event => {
        if (event.pointerType === "touch" || !enabled()) return;
        const rect = el.getBoundingClientRect();
        const x = clamp((event.clientX-rect.left)/rect.width);
        const y = clamp((event.clientY-rect.top)/(cover?.offsetHeight || rect.height));
        el.style.setProperty("--x",100*x+"%");
        el.style.setProperty("--y",100*y+"%");
        if (cover) {
          el.style.setProperty("--rx",(0.5-y)*9+"deg");
          el.style.setProperty("--ry",(x-0.5)*11+"deg");
        }
      });
    }
  }

  setupPageMotion();
  if (document.body.classList.contains("missing")) {
    try { root.classList.toggle("no-effects",localStorage.getItem("tl-effects")==="off"); } catch {}
  }
  stage.hidden = false;
  try { render = window.createCrown?.(metal); } catch (e) { console.warn("Crown renderer",e); }
  if (!render) useAtlas();
  else metal.addEventListener("webglcontextlost",useAtlas,{once:true});
  resize();
  resume();
})();
