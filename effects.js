"use strict";

// Create a drawing surface only for the short New Year fireworks sequence.
(() => {
  const root = document.documentElement;
  const canvas = document.createElement("canvas");
  canvas.id = "tlSpaceCanvas";
  canvas.setAttribute("aria-hidden", "true");
  const context = canvas.getContext("2d");
  const launch = document.querySelector(".tl-fireworks");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const disabled = () => document.hidden || reduced.matches || root.classList.contains("no-effects");
  let bursts = [];

  function celebrate() {
    if (disabled() || root.dataset.event !== "newyear" || bursts.length) return;
    const width = innerWidth;
    const height = innerHeight;
    const ratio = Math.min(2, devicePixelRatio);
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    context.scale(ratio, ratio);
    document.body.append(canvas);

    const palette = ["#ffe19a", "#94ffe4", "#ffaca1", "#d7eaff", "#ffde80"];
    bursts = palette.map((color, index) => ({
      color, age: -index * .29,
      x: width * ([.20, .78, .48, .86, .32][index] + Math.random() * .08 - .04),
      y: height * (.13 + Math.random() * .32),
      size: Math.min(width * .25, height * .22, 185) * (.75 + Math.random() * .35)
    }));
    let previous = performance.now();
    function draw(now) {
      if (disabled() || root.dataset.event !== "newyear") bursts = [];
      if (!bursts.length) {
        canvas.remove();
        return;
      }
      context.clearRect(0, 0, width, height);
      drawBursts(Math.max(0, now - previous) / 1000);
      previous = now;
      requestAnimationFrame(draw);
    }
    requestAnimationFrame(draw);
  }

  if (launch && context) {
    launch.hidden = false;
    launch.addEventListener("click", celebrate);
    document.addEventListener("tl:midnight", celebrate);
  }

  function drawBursts(delta) {
    context.save();
    context.lineCap = "round";
    for (const burst of bursts) {
      burst.age += delta;
      const t = burst.age;
      if (t < 0 || t > 1.5) continue;
      context.strokeStyle = burst.color;
      context.globalAlpha = (1 - t / 1.5) ** 1.6;
      context.lineWidth = 2.2 - t;
      const radius = burst.size * (1 - Math.exp(-3 * t));
      const tail = radius * (.72 + t * .18);
      context.beginPath();
      for (let i = 0; i < 36; i++) {
        const angle = i * Math.PI / 18;
        const scale = 1 - (i % 3) * .21;
        const dx = Math.cos(angle) * scale, dy = Math.sin(angle) * scale;
        const y = burst.y + 36 * t * t;
        context.moveTo(burst.x + dx * tail, y + dy * tail);
        context.lineTo(burst.x + dx * radius, y + dy * radius);
      }
      context.stroke();
    }
    context.restore();
    bursts = bursts.filter(burst => burst.age < 1.5);
  }
})();
