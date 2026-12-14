// Snow and sparkles, drawn on one canvas that floats over the page.
// Nothing here runs for people who have "reduce motion" turned on.

const canvas = document.getElementById("sky");
const ctx = canvas.getContext("2d");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

let width = 0;
let height = 0;
let flakes = [];
let sparks = [];
let snowing = false;
let frameId = 0;
let lastTime = 0;

/** True when animation is allowed on this device. */
export function canAnimate() {
  return !reducedMotion.matches;
}

function newFlake(anywhere) {
  // "depth" makes near flakes bigger, faster and brighter than far ones.
  const depth = Math.random();
  return {
    x: Math.random() * width,
    y: anywhere ? Math.random() * height : -8,
    r: 0.6 + depth * 1.6,
    fall: 16 + depth * 34,
    sway: 5 + Math.random() * 14,
    phase: Math.random() * Math.PI * 2,
    alpha: 0.22 + depth * 0.5,
  };
}

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const wanted = Math.round(Math.min(110, Math.max(36, (width * height) / 11000)));
  while (flakes.length < wanted) flakes.push(newFlake(true));
  flakes.length = wanted;
}

function frame(time) {
  const dt = Math.min(0.05, (time - lastTime) / 1000 || 0);
  lastTime = time;
  ctx.clearRect(0, 0, width, height);

  if (snowing) {
    for (const f of flakes) {
      f.y += f.fall * dt;
      f.phase += dt * (0.5 + f.r * 0.25);
      if (f.y > height + 8) Object.assign(f, newFlake(false));
      ctx.globalAlpha = f.alpha;
      ctx.fillStyle = "#e9ecf5";
      ctx.beginPath();
      ctx.arc(f.x + Math.sin(f.phase) * f.sway, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  for (const s of sparks) {
    s.life -= dt;
    s.vy += 70 * dt; // a little gravity
    s.vx *= 1 - 1.6 * dt;
    s.vy *= 1 - 1.6 * dt;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    const t = Math.max(0, s.life / s.span);
    ctx.globalAlpha = t;
    ctx.fillStyle = s.gold ? "#f2c96b" : "#fff6dc";
    // A four-pointed glint, like the sparks on the ray.
    const r = s.r * (0.4 + 0.6 * t);
    ctx.beginPath();
    ctx.moveTo(s.x, s.y - r * 2.4);
    ctx.quadraticCurveTo(s.x, s.y, s.x + r * 2.4, s.y);
    ctx.quadraticCurveTo(s.x, s.y, s.x, s.y + r * 2.4);
    ctx.quadraticCurveTo(s.x, s.y, s.x - r * 2.4, s.y);
    ctx.quadraticCurveTo(s.x, s.y, s.x, s.y - r * 2.4);
    ctx.fill();
  }
  sparks = sparks.filter((s) => s.life > 0);
  ctx.globalAlpha = 1;

  frameId = snowing || sparks.length ? requestAnimationFrame(frame) : 0;
}

function start() {
  if (frameId || document.hidden) return;
  lastTime = 0;
  frameId = requestAnimationFrame(frame);
}

/** Turn the snowfall on or off. */
export function setSnow(on) {
  snowing = on && canAnimate();
  if (snowing) start();
}

/** A burst of sparkles at a point on the screen (viewport coordinates). */
export function burst(x, y, count = 28) {
  if (!canAnimate()) return;
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 40 + Math.random() * 190;
    const span = 0.7 + Math.random() * 0.9;
    sparks.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 30,
      r: 1 + Math.random() * 2.2,
      life: span,
      span,
      gold: Math.random() < 0.6,
    });
  }
  start();
}

window.addEventListener("resize", resize);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    cancelAnimationFrame(frameId);
    frameId = 0;
  } else if (snowing || sparks.length) {
    start();
  }
});
reducedMotion.addEventListener("change", () => {
  if (!canAnimate()) {
    snowing = false;
    sparks = [];
  }
});

resize();
