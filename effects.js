"use strict";

// All sky positions use CSS pixels. The crown supplies the clock and projection center,
// so scrolling away or hiding the tab suspends both layers together.
(() => {
  const root = document.documentElement;
  const event = () => root.dataset.event;
  const { PI, sin, cos, min, max, pow, exp } = Math;
  const tau = PI*2;
  const fract = n => n - Math.floor(n);
  const noise = n => fract(sin(n*125.76 + 9.867)*42356.217);
  const fire = ["#ffd16c","#ff8659","#fff0c7","#ffb575"];
  const frost = ["#e0fdff","#b0ecff","#8dc6ff","#fffcff"];
  const nebula = ["#ba83ff","#78dbff","#f6e6ff","#827bff"];
  const rose = ["#ff6381","#ffbcd7","#ff8587","#fff0df"];
  const magic = ["#ffad57","#ffa340","#c890ff","#ffe0a6"];
  const palettes = { newyear:fire, winter:frost, halloween:magic, valentine:rose, nooruz:rose, independence:fire };
  const palette = () => palettes[event()] || ({ice:frost, gold:fire, space:nebula}[root.dataset.theme] || ["#ff4328","#ff9965","#fff4db"]);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const enabled = () => !document.hidden && !root.classList.contains("no-effects") && !reduced.matches;
  const hero = document.querySelector(".hero");
  const launch = hero.querySelector(".tl-fireworks");

  function disk(ctx,x,y,r) {
    ctx.beginPath();
    ctx.arc(x,y,r,0,tau);
    ctx.fill();
  }
  // Reuse small light sprites for the hundreds of individual sparks.
  const lights = new Map();
  function glow(ctx,x,y,r,color) {
    if (!lights.has(color)) {
      const c = document.createElement("canvas");
      c.width = c.height = 96;
      const b = c.getContext("2d");
      const g = b.createRadialGradient(48,48,0,48,48,48);
      g.addColorStop(0,"#fff");
      g.addColorStop(.055,color);
      g.addColorStop(.23,color+"85");
      g.addColorStop(.6,color+"20");
      g.addColorStop(1,color+"00");
      b.fillStyle = g;
      b.fillRect(0,0,96,96);
      lights.set(color,c);
    }
    ctx.drawImage(lights.get(color),x-r,y-r,r*2,r*2);
  }

  function star(ctx,x,y,r,color,turn=0) {
    glow(ctx,x,y,r*2.3,color);
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(turn);
    ctx.fillStyle = "#fffbe9";
    ctx.beginPath();
    for (let i=0;i<4;i++) {
      ctx.lineTo(0,-r);
      ctx.quadraticCurveTo(0,0,r,0);
      ctx.rotate(PI/2);
    }
    ctx.fill();
    ctx.restore();
  }

  const heart = new Path2D("M0 9C-2 6-13 0-8-6Q-4-10 0-5Q4-10 8-6C13 0 2 6 0 9Z");
  const petal = new Path2D("M0 0Q-10-5-3-12L0-10 3-12Q10-5 0 0");
  const snow = new Path2D();
  for (let i=0; i<6; i++) {
    const c=cos(i*PI/3),s=sin(i*PI/3);
    snow.moveTo(0,0);
    snow.lineTo(11*c,11*s);
    for (const d of [-3,3]) {
      snow.moveTo(6*c,6*s);
      snow.lineTo(9*c-d*s,9*s+d*c);
    }
  }

  function bat(ctx,phase) {
    const flap = 5+sin(phase)*10;
    ctx.fillStyle = "#0c0716";
    for (const side of [-1,1]) {
      ctx.save();
      ctx.scale(side,1);
      ctx.beginPath();
      ctx.moveTo(0,-2);
      ctx.quadraticCurveTo(7,-flap-5,18,-flap);
      ctx.quadraticCurveTo(13,-flap+2,12,2-flap*.25);
      ctx.quadraticCurveTo(7,-flap*.3,6,4);
      ctx.quadraticCurveTo(3,2,0,7);
      ctx.lineTo(0,-3);ctx.lineTo(2.7,-6);ctx.lineTo(2,0);
      ctx.fill();
      ctx.restore();
    }
  }

  function particle(ctx,theme,x,y,r,angle,color) {
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(angle);
    ctx.scale(r,r);
    ctx.fillStyle = color;
    if (theme === "winter" || theme === "newyear") {
      ctx.strokeStyle = "#deefff";
      ctx.lineWidth = 1.3;
      ctx.stroke(snow);
    } else if (theme === "halloween") {
      bat(ctx,angle*14);
    } else if (theme === "nooruz") {
      ctx.scale(.72+.26*sin(2*angle),1);
      ctx.fill(petal);
    } else if (theme === "valentine") {
      ctx.fill(heart);
      ctx.fillStyle = "#fff9";
      disk(ctx,-4,-4,1.35);
    } else {
      ctx.fillRect(-3,-7,6,14);
    }
    ctx.restore();
  }

  // Build a small, mottled lunar surface once. Its glow drifts with the sky.
  let lunar;
  function moon(ctx,x,y,r) {
    if (!lunar) {
      lunar=document.createElement("canvas");
      lunar.width=lunar.height=256;
      const surface=lunar.getContext("2d");
      const pixels=surface.createImageData(256,256);
      function field(x,y) {
        const k=Math.floor(x)+Math.floor(y)*256;
        const u=fract(x), v=fract(y);
        return (1-v)*((1-u)*noise(k)+u*noise(k+1)) + v*((1-u)*noise(k+256)+u*noise(k+257));
      }
      for(let j=0;j<256;j++) for(let i=0;i<256;i++) {
        const d=Math.hypot(i-128,j-128)/128;
        if(d>1) continue;
        const ground=field(i/58,j/58)*.54+field(i/20,j/20)*.24+
          field(i/7,j/7)*.14+field(i/3,j/3)*.08;
        const sea=max(0,.56-ground)*1.25;
        const heat=1-d*d*.65-sea+.22*(1-j/128)+.08*noise(i+256*j);
        const k=4*(j*256+i);
        pixels.data[k]=255-sea*112;
        pixels.data[k+1]=97+114*heat;
        pixels.data[k+2]=18+94*heat;
        pixels.data[k+3]=min(1,(1-d)*65)*255;
      }
      surface.putImageData(pixels,0,0);
    }
    ctx.drawImage(lunar,x-r,y-r,2*r,2*r);
  }

  function tunduk(ctx,x,y,r,t) {
    ctx.save();
    ctx.translate(x,y);
    ctx.fillStyle="#ffca42";
    ctx.strokeStyle="#ffdd88";
    ctx.lineWidth=r*.07;
    ctx.beginPath();ctx.arc(0,0,r*.7,0,tau);ctx.stroke();
    ctx.save();
    ctx.clip();
    for (let j=-1;j<=1;j++) {
      for (const sign of [-1,1]) {
        ctx.beginPath();
        ctx.moveTo(-sign*r,.92*r+j*r*.18);
        ctx.quadraticCurveTo(-sign*.35*r,-.56*r+j*r*.18,sign*r,-.54*r+j*r*.18);
        ctx.stroke();
      }
    }
    ctx.restore();
    ctx.rotate(t*.08);
    ctx.beginPath();
    for (let i=0; i<40; i++) {
      ctx.moveTo(-r*.05,-r*.78);
      ctx.lineTo(0,-r*1.19);
      ctx.lineTo(r*.05,-r*.78);
      ctx.rotate(tau/40);
    }
    ctx.fill();
    ctx.restore();
  }

  // A small additive buffer softens the aurora's folds before compositing.
  const veil=document.createElement("canvas");
  veil.width=320;
  veil.height=128;
  const ink=veil.getContext("2d");
  const ribbon=ink.createLinearGradient(0,0,320,0);
  ribbon.addColorStop(0,"#6244ea");
  ribbon.addColorStop(.42,"#428bff");
  ribbon.addColorStop(.75,"#19f6b9");
  ribbon.addColorStop(1,"#9773ff");
  function aurora(ctx,w,h,t,festive) {
    ink.clearRect(0,0,320,128);
    ink.globalCompositeOperation="lighter";
    ink.strokeStyle=ribbon;
    ink.lineWidth=2.3;
    for(let i=0;i<38;i++) {
      const v=i/38;
      ink.globalAlpha=.15*pow(1-v,2.5);
      ink.beginPath();
      for(let j=-20;j<=90;j++) {
        const a=j/90;
        const base=53+10*cos(a*13+t*.49)+9*sin(a*7+t*.9);
        const folds=33+13*cos(a*8+t*.5)+7*sin(a*21+t*.91);
        ink.lineTo(a*320+v*35,base-v*folds+sin(v*4+a*14+t)*3);
      }
      ink.stroke();
    }
    ctx.globalAlpha=festive ? .32 : .68;
    ctx.drawImage(veil,0,0,w,h);
  }

  function flowers(ctx,w,h,t) {
    ctx.save();
    ctx.translate(w,max(118,h*.24));
    ctx.rotate(.035*sin(t*1.3));
    const size=min(w*.65,h*.53,550);
    ctx.strokeStyle="#543040";
    ctx.lineWidth=5;
    ctx.beginPath();ctx.moveTo(0,0);ctx.bezierCurveTo(-size*.45,0,-size*.6,-size*.24,-size,-size*.1);ctx.stroke();
    for (let i=0;i<14;i++) {
      const u=i/14;
      const x=-u*size, y=-size*u*u*(.72-.62*u);
      const bx=x-.09*size, by=y+(.18*noise(i)-.07)*size;
      ctx.lineWidth=1.5;
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(bx,by);ctx.stroke();
      for (let j=0;j<3;j++) {
        const px=bx+cos(j*2.4)*9, py=by+sin(j*2.4)*9;
        for (let k=0;k<5;k++) {
          particle(ctx,"nooruz",px,py,(.38+.48*noise(i+j))*min(1,size/360),k*tau/5+i+t*.065,rose[1+(i+j+k)%3]);
        }
        ctx.fillStyle="#ffd062";
        disk(ctx,px,py,1.9);
      }
    }
    ctx.restore();
  }

  // Orbiting arcs with a traveling flare and small satellite stars.
  function orbit(ctx,x,y,r,t,color,power,spectrum) {
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(-.48+.1*sin(t*.37));
    ctx.scale(1,.78);
    ctx.strokeStyle=color;
    // Mirror the bass-to-treble spectrum across the two halves of the orbit.
    if (spectrum) {
      ctx.lineWidth=max(1.2,r*.007);
      ctx.lineCap="round";
      for (let i=0;i<144;i++) {
        const a=i*tau/144;
        const bin=1+Math.floor(90*pow(min(i,144-i)/72,2));
        const level=pow(spectrum[bin]/255,2);
        if (level<.01) continue;
        const dx=r*cos(a), dy=r*sin(a);
        ctx.globalAlpha=.35+.65*level;
        ctx.beginPath();
        ctx.moveTo(1.03*dx,1.03*dy);
        ctx.lineTo((1.04+.14*level)*dx,(1.04+.14*level)*dy);
        ctx.stroke();
      }
    }
    for (let i=0;i<3;i++) {
      const a=t*(i===1?-.53:.36)+i*2.2;
      const radius=r*(1+i*.044);
      ctx.lineWidth=i===0?1.5:.8;
      for(let j=0;j<14;j++) {
        ctx.globalAlpha=(1-j/14)*(.34+power*.5);
        ctx.beginPath();
        ctx.arc(0,0,radius,a-(j+1)*.14,a-j*.14);
        ctx.stroke();
      }
      ctx.globalAlpha=.95;
      star(ctx,radius*cos(a),radius*sin(a),i===0?9:5,color,t*.65);
    }
    ctx.restore();
  }

  // Short trails show the direction of a spin. In space the stars also drift
  // towards the camera, stretching out when the crown releases a pulse.
  function starlight(ctx,x,y,size,t,power,angle,speed) {
    const space = root.dataset.theme === "space";
    const spin = min(1,Math.abs(speed)/6);
    if (!space && spin<.02) return;
    const colors = space ? nebula : palette();
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(size,size*.82);
    ctx.lineCap = "round";
    for (let i=0;i<96;i++) {
      const z = fract(i*.618+t*(.12+.09*noise(i)));
      const r = .18+.68*z*z;
      const a = i*2.4+angle*(.18+.36*noise(i+22));
      const tail = a-speed*.028*z;
      const inner = r*(space ? 1-.36*power*z-.012 : 1);
      ctx.globalAlpha = min(1,4*z,4-4*z)*min(1,spin+(space ? .52+power : 0));
      ctx.strokeStyle = colors[i%colors.length];
      ctx.lineWidth = (.8+1.25*z)/size;
      ctx.beginPath();
      ctx.moveTo(inner*cos(tail),inner*sin(tail));
      ctx.lineTo(r*cos(a),r*sin(a));
      ctx.stroke();
    }
    ctx.restore();
  }

  window.createSky = () => {
    const canvas=document.createElement("canvas");
    canvas.className="sky";
    canvas.setAttribute("aria-hidden","true");
    hero.querySelector(".landscape").after(canvas);
    const ctx=canvas.getContext("2d");
    if(!ctx) return null;
    let w,h,x,y,size,last=-1,interval=.031;
    function resize(cx,cy,scale) {
      w=canvas.clientWidth;
      h=canvas.clientHeight;
      if (!w || !h) return;
      x=cx; y=cy; size=scale;
      // Keep the crown crisp, reducing only the background workload on slower GPUs.
      const lite = hero.querySelector(".sculpture").classList.contains("baked");
      canvas.classList.toggle("lite",lite);
      interval=lite ? .041 : .031;
      const ratio=min(1.5,devicePixelRatio,(lite?1024:1560)/w,(lite?740:1040)/h);
      canvas.width=Math.round(w*ratio);
      canvas.height=Math.round(h*ratio);
      ctx.setTransform(ratio,0,0,ratio,0,0);
      last=-1;
    }
    function draw(t,power,active,spectrum,angle,speed) {
      if(!w || !h || (active && t>=last && t-last<interval && last>=0)) return;
      last=active?t:-1;
      ctx.clearRect(0,0,w,h);
      if(!active) return;
      const theme=event();
      const colors=palette();
      const center=x-size*.34, top=max(h*.23,y-size*.34)+4*sin(t*.51);
      ctx.save();
      ctx.globalCompositeOperation="lighter";
      if (theme==="winter" || theme==="newyear") aurora(ctx,w,h,t,theme==="newyear");
      ctx.globalAlpha=.45;
      if(theme==="halloween" || theme==="independence") glow(ctx,center,top,size*.45,"#ff701c");
      if(theme==="valentine" || theme==="nooruz") glow(ctx,x+.2*size,y-.2*size,size*.6,"#ed367e");
      for(let i=0;i<86;i++) {
        const px=w*noise(i+19), py=h*(.09+.57*noise(i+87));
        const k=.5+.5*sin(t*(1+noise(i+29))+i*1.7);
        ctx.globalAlpha=k*(px<w*.49 ? .4 : .85)*min(1,py/(h*.2));
        if(i%8===0) star(ctx,px,py,2.2+4.2*k,colors[i%colors.length],t*.12+i);
        else {
          ctx.fillStyle=colors[i%colors.length];
          disk(ctx,px,py,.55+noise(i+42));
        }
      }
      // Meteor showers, with the tails tapering in the direction of travel.
      for(let i=0;i<4;i++) {
        const u=fract(t*.17+i*.25);
        if(u>.27)continue;
        const v=u/.27;
        const px=w*(.68+.13*i-.67*v),py=h*(.08+.54*v);
        ctx.globalAlpha=sin(v*PI)*.78;
        const gradient=ctx.createLinearGradient(px,py,px+w*.14,py-h*.115);
        gradient.addColorStop(0,"#fff");
        gradient.addColorStop(.22,colors[i%colors.length]);
        gradient.addColorStop(1,"transparent");
        ctx.strokeStyle=gradient;
        ctx.lineWidth=1.5;
        ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(px+w*.14,py-h*.115);ctx.stroke();
        glow(ctx,px,py,11,colors[i%colors.length]);
      }
      starlight(ctx,x,y,size,t,power,angle,speed);
      orbit(ctx,x,y,size*(.538+power*(spectrum ? .032 : .08)),t,colors[0],power,spectrum);
      ctx.globalAlpha=1;
      ctx.globalCompositeOperation="source-over";
      if(theme==="halloween") moon(ctx,center,top,size*.133);
      if(theme==="independence") tunduk(ctx,center,top,size*.12,t);
      if(theme==="nooruz") flowers(ctx,w,h,t);
      if(theme==="halloween") {
        for(let i=0;i<12;i++) {
          const u=fract(t*(.08+noise(i)*.044)+i*.129);
          const px=w*1.24*u-w*.12;
          const py=top+h*(.09*sin(i+t*1.4)+.12*noise(i+7)-.045);
          ctx.save();
          ctx.translate(px,py);ctx.rotate(.2*cos(i+t*1.4));
          const s=(.42+.76*noise(i+77))*min(1,w/520);
          ctx.scale(s,s);
          bat(ctx,t*10+i);
          ctx.restore();
        }
      } else if(theme) {
        const count=w>730?56:30;
        for(let i=0;i<count;i++) {
          const f=fract(t*(.055+noise(i)*.104)+i*.618);
          const px=w*noise(i+14)+sin(t*.9+i+f*6)*31;
          const py=h*(theme==="valentine"?1-f:f);
          const intensity=sin(PI*f)**2*(.24+.72*noise(i+3));
          ctx.globalAlpha=intensity*(w>740&&px<w*.48 ? .44 : 1);
          const s=(.25+.71*noise(i+33))*min(1,w/430);
          if(theme==="newyear" && i%2===0) star(ctx,px,py,12*s,"#ffc259",t*.56+i);
          else particle(ctx,theme,px,py,s,i+sin(i)*t,colors[i%colors.length]);
        }
      }
      ctx.restore();
    }
    return {resize,draw,lights:{glow,star,noise}};
  };

  // Short, user-triggered celebrations above the page. Never intercept taps or scrolling.
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  canvas.id = "tlSpaceCanvas";
  canvas.setAttribute("aria-hidden","true");
  if (!ctx || !launch) return;
  // A sparse layer along the margins carries the holiday through the rest of the page.
  const drift = document.createElement("div");
  drift.className = "season-drift";
  drift.setAttribute("aria-hidden","true");
  document.querySelector(".header").after(drift);
  const shapes = {newyear:"winter", winter:"winter", halloween:"bat", valentine:"valentine",
                  nooruz:"petal", independence:"custom", custom:"custom"};
  function weather() {
    drift.replaceChildren();
    const shape = shapes[event()];
    if (!shape) return;
    for (let i=0; i<18; i++) {
      const icon=hero.querySelector(".tl-event-icon").cloneNode(true);
      icon.querySelector("use").setAttribute("href","#badge-"+shape);
      const distance=1+noise(i)*11;
      icon.style.setProperty(i%2?"left":"right",distance+"%");
      icon.style.setProperty("--size",(8+noise(i+49)*12)+"px");
      icon.style.animationDuration=9+noise(i+60)*10+"s";
      icon.style.animationDelay=-noise(i+38)*18+"s";
      drift.append(icon);
    }
  }
  new MutationObserver(weather).observe(root,{attributes:true,attributeFilter:["data-event"]});
  weather();
  launch.hidden = false;
  let raf = 0;
  function stop() {
    cancelAnimationFrame(raf);
    raf = 0;
    canvas.remove();
  }
  function celebrate(full = true) {
    if (!enabled() || !event() || (raf && !full)) return;
    stop();
    const theme=event(), colors=palette();
    const w=innerWidth,h=innerHeight,ratio=min(1.5,devicePixelRatio,1900/w);
    canvas.width=w*ratio;
    canvas.height=h*ratio;
    ctx.scale(ratio,ratio);
    document.body.append(canvas);
    const rect=hero.querySelector(".sculpture").getBoundingClientRect();
    const cx=rect.left+rect.width/2, cy=rect.top+rect.height/2;
    canvas.style.maskImage="linear-gradient(transparent,black 16%,black 85%,transparent)";
    const fireworks=theme==="newyear" || theme==="independence";
    let start;
    function draw(now) {
      if(!enabled() || event()!==theme) return stop();
      start ??= now;
      const t=(now-start)/1000;
      const rounds=full?5:2;
      if(t>(fireworks?2.1+(rounds-1)*.32:2.6)) return stop();
      ctx.clearRect(0,0,w,h);
      if(fireworks) {
        ctx.globalCompositeOperation="lighter";
        for(let j=0;j<rounds;j++) {
          const age=t-j*.32;
          if(age<0 || age>2.1) continue;
          const tx=w*[.18,.82,.46,.68,.29][j], ty=h*[.32,.24,.16,.42,.19][j];
          const color=["#ffc13e","#ff5551","#fadd8d","#83dfff","#ff9566"][j];
          if(age<.45) {
            const v=age/.45;
            for(let i=0;i<16;i++) {
              const p=1-max(0,v-i*.008);
              ctx.globalAlpha=1-i/16;
              glow(ctx,tx+sin(3*p)*w*.06,ty+(h-ty)*p*p,i?5:16,color);
            }
            continue;
          }
          const u=(age-.45)/1.65, radius=min(w*.29,h*.23,240);
          ctx.globalAlpha=.75*(1-u)**5;
          glow(ctx,tx,ty,radius*.72,color);
          for(let i=0;i<64;i++) {
            const a=i*2.39996;
            const range=radius*(.5+.55*noise(i));
            const d=range*(1-exp(-u*5));
            const end=range*(1-exp(-max(0,u-.067)*5));
            const px=tx+cos(a)*d, py=ty+sin(a)*d+radius*.52*u*u;
            ctx.globalAlpha=pow(1-u,1.4)*(.7+.3*cos(i+t*18));
            ctx.strokeStyle=i%3===0?"#fff3c7":color;
            ctx.lineWidth=1.8-u;
            ctx.beginPath();
            ctx.moveTo(tx+cos(a)*end,ty+sin(a)*end+radius*.52*max(0,u-.067)**2);
            ctx.lineTo(px,py);
            ctx.stroke();
            glow(ctx,px,py,7,color);
          }
        }
      } else {
        const count=full?84:42;
        for(let i=0;i<count;i++) {
          const u=(t-.5*noise(i))/2.1;
          if(u<=0 || u>=1) continue;
          const a=i*2.4;
          const d=(1-pow(1-u,3))*min(w,h)*(.15+.58*noise(i+9));
          const px=cx+d*cos(a)+sin(i+t*3)*u*40;
          const py=cy+d*sin(a)+h*u*u*(theme==="halloween"||theme==="valentine"?-.49:.36);
          ctx.globalAlpha=min(1,u*9,(1-u)*2);
          particle(ctx,theme,px,py,(.42+noise(i+79))*min(1,u*12),theme==="halloween"?sin(t+i)*.8:i+t,colors[i%colors.length]);
        }
      }
      raf=requestAnimationFrame(draw);
    }
    raf=requestAnimationFrame(draw);
  }

  launch.addEventListener("click",()=>celebrate());
  document.addEventListener("tl:midnight",()=>celebrate());
  document.addEventListener("tl:crown",()=>celebrate(false));
  document.addEventListener("visibilitychange",()=>{ if(document.hidden) stop(); });
  document.getElementById("holidays")?.addEventListener("click", stop);
  new IntersectionObserver(([entry])=>{ if (!entry.isIntersecting) stop(); }).observe(hero);
  document.addEventListener("tl:preview",()=>{
    stop();
    if (scrollY<hero.clientHeight*.4) celebrate(false);
  });
  // One welcome sequence, only on the first screen. The calendar can also be previewed at any time.
  if (["newyear","independence"].includes(event())) {
    const initial=event();
    setTimeout(()=>{
      if (initial===event() && scrollY<40 && !document.querySelector("dialog[open]")) celebrate(false);
    },1200);
  }
})();
