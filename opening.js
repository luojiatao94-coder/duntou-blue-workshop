import { createScene, DIP_DISTANCE } from "./scene.js";
import { mixColor } from "./textile.js";

const WIDTH = 960;
const HEIGHT = 632;
const DURATION = 3000;
const VIEWED_KEY = "duntou-blue:opening-seen";
const COTTON = "#eee1c9";
const GREEN = "#789252";
const INDIGO = "#315b8b";
const ROWS = ["cotton", "cotton", "indigo", "indigo", "cotton", "cotton",
  "cotton", "cotton", "indigo", "indigo", "cotton", "cotton"];

function ease(time, start, end) {
  const progress = Math.max(0, Math.min(1, (time - start) / (end - start)));
  return progress * progress * (3 - 2 * progress);
}

function weavingPaper() {
  const layer = document.createElement("canvas");
  layer.width = WIDTH;
  layer.height = HEIGHT;
  const ctx = layer.getContext("2d");
  const shade = ctx.createRadialGradient(467, 276, 20, 468, 295, 536);
  shade.addColorStop(0, "#354446");
  shade.addColorStop(.72, "#202f37");
  shade.addColorStop(1, "#16252e");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  for (let i = 0; i < 4800; i += 1) {
    ctx.fillStyle = i % 3 ? "#ede2c210" : "#11192029";
    ctx.fillRect((i * 373.37) % WIDTH, (i * i * .93) % HEIGHT, 1.6, 1);
  }
  return layer;
}

function drawThreads(ctx, textile, time) {
  const straighten = ease(time, 25, 630);
  const wovenRows = Math.min(ROWS.length, Math.ceil(ease(time, 280, 955) * ROWS.length));

  for (let i = 0; i < 45; i += 1) {
    const x = 354 + i * 5.5;
    const loose = (1 - straighten) * Math.sin(i * .79) * 62;
    ctx.lineWidth = i % 6 ? 1.15 : 1.7;
    ctx.strokeStyle = i % 4 === 0 ? "#f6e9ca9c" : "#bfb39b78";
    ctx.beginPath();
    ctx.moveTo(x + loose * .3, 91 - (1 - straighten) * 35);
    ctx.bezierCurveTo(x + loose, 195, x - loose, 282, x - loose * .45, 427 + loose * .63);
    ctx.stroke();
  }

  if (wovenRows) {
    ctx.save();
    ctx.shadowColor = "#111b237a";
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 7;
    ctx.fillStyle = COTTON;
    ctx.fillRect(356, 110, 240, 296 * wovenRows / ROWS.length);
    ctx.restore();
    textile(ctx, { rows: ROWS.slice(0, wovenRows), color: COTTON, rowCount: ROWS.length }, 356, 110, 240, 296);
  }

  const threadY = 107 + (296 * wovenRows / ROWS.length);
  ctx.strokeStyle = "#f6e5bdd1";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(226, threadY + 21);
  ctx.quadraticCurveTo(311, threadY - 5, 357, threadY);
  ctx.lineTo(598, threadY);
  ctx.quadraticCurveTo(657, threadY + 3, 709, threadY + 14);
  ctx.stroke();

  for (let i = 0; i < 17; i += 1) {
    const x = 221 + (i * 59) % 490 + Math.sin(time / 500 + i) * 12;
    const y = 134 + (i * 43) % 288 - time * (.006 + (i % 3) * .007);
    ctx.fillStyle = i % 3 ? "#f7e8c851" : "#f7e8c88d";
    ctx.beginPath();
    ctx.ellipse(x, y, 1.7, .85, i, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawDrops(ctx, time) {
  for (const [index, start] of [1660, 1730, 1790, 1870, 1920].entries()) {
    const age = (time - start) / 230;
    if (age < 0 || age >= 1) continue;
    const x = 417 + index * 24;
    const releaseY = 404 + (1 - ease(start, 1450, 1900)) * 38;
    const y = releaseY + (445 - releaseY) * age * age;
    ctx.fillStyle = "#86a4a4b3";
    ctx.beginPath();
    ctx.ellipse(x, y, 1.6 - age * .35, 3.2, -.14, 0, Math.PI * 2);
    ctx.fill();
  }
}

function hasSeenOpening() {
  try {
    return localStorage.getItem(VIEWED_KEY) === "1";
  } catch {
    return false;
  }
}

export function showWorkshopOpening(textile, onEnter) {
  const dialog = document.querySelector("#workshop-opening");
  if (!dialog?.showModal || hasSeenOpening()) return;

  const canvas = document.querySelector("#opening-threads");
  const ctx = canvas.getContext("2d");
  dialog.showModal();
  try {
    localStorage.setItem(VIEWED_KEY, "1");
  } catch {
    // The workshop URL still retains the current step when storage is unavailable.
  }

  const vat = createScene(document.querySelector("#opening-vat"), textile);
  const paper = weavingPaper();
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const stages = [...dialog.querySelectorAll("[data-opening-step]")];
  const start = performance.now();
  let elapsed = reduced.matches ? DURATION : 0;
  let request = 0;
  let activeStage = -1;

  function draw() {
    if (!dialog.open) return;
    if (elapsed >= 980) {
      const offset = DIP_DISTANCE * (ease(elapsed, 1040, 1440) - ease(elapsed, 1450, 1900));
      const wet = mixColor(COTTON, GREEN, ease(elapsed, 1490, 1800));
      const color = mixColor(wet, INDIGO, ease(elapsed, 1870, 2640));
      const ripple = ease(elapsed, 1360, 1540) * (1 - ease(elapsed, 1600, 2310));
      vat.paint({ offset, color, rows: ROWS, rowCount: ROWS.length, wet: elapsed >= 1590, ripple });
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const scale = Math.min(canvas.width / WIDTH, canvas.height / HEIGHT);
    const left = (canvas.width - WIDTH * scale) / 2;
    const top = (canvas.height - HEIGHT * scale) / 2;
    if (elapsed < 1280) {
      canvas.style.opacity = 1 - ease(elapsed, 980, 1280);
      ctx.drawImage(paper, 0, 0, canvas.width, canvas.height);
      ctx.setTransform(scale, 0, 0, scale, left, top);
      drawThreads(ctx, textile, elapsed);
    } else {
      canvas.style.opacity = 1;
      ctx.setTransform(scale, 0, 0, scale, left, top);
      drawDrops(ctx, elapsed);
    }

    const phase = elapsed < 1010 ? 0 : elapsed < 1820 ? 1 : 2;
    if (phase !== activeStage) {
      stages.forEach((stage, i) => stage.classList.toggle("is-active", i === phase));
      activeStage = phase;
    }
    if (elapsed >= 2210) dialog.classList.add("is-indigo");
    if (elapsed >= DURATION) dialog.classList.add("is-settled");
  }

  function resize() {
    const size = canvas.getBoundingClientRect();
    const density = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(size.width * density));
    canvas.height = Math.max(1, Math.round(size.height * density));
    draw();
  }

  function frame(now) {
    if (!dialog.open) return;
    elapsed = reduced.matches ? DURATION : Math.min(DURATION, Math.max(0, now - start));
    draw();
    if (elapsed < DURATION) request = requestAnimationFrame(frame);
  }

  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  if (elapsed < DURATION) request = requestAnimationFrame(frame);
  dialog.addEventListener("close", () => {
    cancelAnimationFrame(request);
    observer.disconnect();
    vat.dispose();
    onEnter();
  }, { once: true });
  return draw;
}
