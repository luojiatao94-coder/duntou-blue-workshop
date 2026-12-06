import { mixColor } from "./textile.js";
import { drawDesignedTextile } from "./motifs.js";

const WIDTH = 960;
const HEIGHT = 632;
const SERIF = '"Source Han Serif SC", "Noto Serif CJK SC", SimSun, serif';
const SANS = '"Microsoft YaHei", "PingFang SC", sans-serif';

function wood(ctx, x, y, width, height) {
  const tone = ctx.createLinearGradient(x, y, x, y + height);
  tone.addColorStop(0, "#aa8665");
  tone.addColorStop(.2, "#91674a");
  tone.addColorStop(1, "#573d31");
  ctx.fillStyle = tone;
  ctx.fillRect(x, y, width, height);
  ctx.fillStyle = "rgba(255,229,188,.18)";
  ctx.fillRect(x + 2, y + 2, width - 4, 2);
  ctx.strokeStyle = "#593d31";
  ctx.strokeRect(x, y, width, height);
}

export function drawLoom(canvas, textile, cloth, gesture = null) {
  const ctx = canvas.getContext("2d");
  const room = ctx.createRadialGradient(470, 230, 36, 480, 290, 570);
  room.addColorStop(0, "#eee9dc");
  room.addColorStop(1, "#c6c6b6");
  ctx.fillStyle = room;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  ctx.save();
  ctx.shadowColor = "#34302951";
  ctx.shadowBlur = 31;
  ctx.shadowOffsetX = 20;
  ctx.shadowOffsetY = 20;
  wood(ctx, 193, 56, 52, 515);
  wood(ctx, 715, 56, 52, 515);
  wood(ctx, 183, 64, 594, 43);
  wood(ctx, 180, 515, 600, 46);
  ctx.restore();
  wood(ctx, 229, 146, 502, 23);
  wood(ctx, 222, 454, 516, 28);

  ctx.lineWidth = 1;
  for (let index = 0; index <= 125; index += 1) {
    ctx.strokeStyle = index % 5 ? "#9694849e" : "#fff9ebdc";
    ctx.beginPath();
    ctx.moveTo(314 + index * 2.65, 165);
    ctx.lineTo(290 + index * 3.04, 455);
    ctx.stroke();
  }

  const wovenHeight = 286 * cloth.rows.length / cloth.rowCount;
  if (wovenHeight) {
    ctx.save();
    ctx.shadowColor = "#423f34aa";
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 7;
    ctx.fillStyle = cloth.color;
    ctx.fillRect(304, 169, 352, wovenHeight);
    ctx.restore();
    textile(ctx, cloth, 304, 169, 352, 286);
  }

  const line = Math.min(444, 165 + wovenHeight);
  const bar = line + (gesture?.press ?? 0) * 15;
  const start = cloth.rows.length % 2 ? 675 : 285;
  const x = start + (960 - 2 * start) * (gesture?.shuttle ?? 0);
  if (gesture?.shuttle > 0) {
    ctx.strokeStyle = gesture.yarn === "indigo" ? "#233d64" : "#fff4d8";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(start, line - 12);
    ctx.lineTo(x, bar - 12);
    ctx.stroke();
  }
  wood(ctx, 249, bar, 462, 12);
  ctx.beginPath();
  ctx.moveTo(x - 30, bar - 10);
  ctx.quadraticCurveTo(x, bar - 28, x + 34, bar - 10);
  ctx.quadraticCurveTo(x + 1, bar + 3, x - 30, bar - 10);
  ctx.fillStyle = "#51392d";
  ctx.fill();
  ctx.fillStyle = "#bd945d";
  ctx.fillRect(x - 14, bar - 15, 32, 5);
}

function drawHangingCloth(ctx, textile, cloth, sceneX, sceneWidth, length, sway, top) {
  const width = 245;
  const drop = 287;
  ctx.save();
  // This origin sits on the upper edge of the illustrated foreground bamboo pole.
  ctx.translate(sceneX, top);
  ctx.scale(sceneWidth / width, length);
  ctx.shadowColor = "#25252160";
  ctx.shadowBlur = 15;
  ctx.shadowOffsetX = 9;
  ctx.shadowOffsetY = 10;
  ctx.beginPath();
  ctx.moveTo(width - 12, 1);
  ctx.quadraticCurveTo(width + 1, -2, width + 5, 8);
  ctx.bezierCurveTo(width + 5, 89, width + 23 - sway * .3, 169, width + 10, 235);
  ctx.quadraticCurveTo(width - 7, 244, width - 31, 227);
  ctx.closePath();
  ctx.fillStyle = mixColor(cloth.color, "#232834", .37);
  ctx.fill();
  ctx.shadowColor = "transparent";

  ctx.beginPath();
  ctx.moveTo(0, 4);
  ctx.bezierCurveTo(23, -2, width - 25, -3, width, 3);
  ctx.bezierCurveTo(width - 8, 89, width + 9 + sway * .6, 209, width - 6 + sway, drop - 11);
  ctx.quadraticCurveTo(width * .53 + sway, drop + 10, 2 + sway, drop - 2);
  ctx.bezierCurveTo(-5 + sway * .6, 215, 5, 99, 0, 4);
  ctx.closePath();
  ctx.fillStyle = cloth.color;
  ctx.fill();
  ctx.clip();
  textile(ctx, cloth, -17, -3, width + 34, drop + 10);
  const folds = ctx.createLinearGradient(0, 0, width, 0);
  for (const [stop, color] of [[0, "#15191655"], [.13, "#fff3d633"], [.34, "#10162628"],
    [.53, "#fff5e330"], [.74, "#111b3a40"], [1, "#f2f5ee24"]]) {
    folds.addColorStop(stop, color);
  }
  ctx.fillStyle = folds;
  ctx.fillRect(-17, -3, width + 34, drop + 10);
  const drape = ctx.createLinearGradient(0, 0, 0, 25);
  drape.addColorStop(0, "#f4e8c752");
  drape.addColorStop(.38, "#141b3440");
  drape.addColorStop(1, "transparent");
  ctx.fillStyle = drape;
  ctx.fillRect(0, 0, width, 25);
  ctx.restore();
}

function measureHangingBatch(count) {
  const gap = 19;
  const width = Math.min(245, (724 - gap * (count - 1)) / count);
  const span = count * width + gap * (count - 1);
  return { gap, width, span };
}

function drawHangingBatch(ctx, textile, cloth, sway, pose) {
  const count = cloth.batchCount ?? 1;
  const { gap, width, span } = measureHangingBatch(count);
  const spread = pose ? .33 + .67 * pose.spread : 1;
  const rise = pose?.rise ?? 1;
  const left = 483.5 - span * spread / 2;
  const top = 223 + 119 * (1 - rise);
  for (let index = 0; index < count; index++) {
    const x = left + index * (width + gap) * spread;
    const length = (count === 1 ? 1 : .94 + (index % 3) * .03) * (.68 + .32 * rise);
    drawHangingCloth(ctx, textile, cloth, x, width * spread, length, index % 2 ? sway * -.8 : sway, top);
  }
}

export function createYard(canvas, textile) {
  const ctx = canvas.getContext("2d");
  const picture = new Image();
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let currentCloth;
  let hung = false;
  let gesturePose = null;
  let sway = 0;
  let animation = 0;

  function fitBatch() {
    const count = currentCloth?.batchCount ?? 1;
    const { span } = measureHangingBatch(count);
    const visibleWidth = HEIGHT * canvas.clientWidth / canvas.clientHeight;
    canvas.toggleAttribute("data-fit-batch", count > 1 && visibleWidth < span + 38);
  }

  function draw() {
    if (!picture.complete || !picture.naturalWidth) {
      ctx.fillStyle = "#d6d2c4";
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
      return;
    }
    ctx.drawImage(picture, 0, 0, WIDTH, HEIGHT);
    if (currentCloth && (hung || gesturePose)) {
      drawHangingBatch(ctx, textile, currentCloth, sway, hung ? null : gesturePose);
    }
  }

  picture.addEventListener("load", draw);
  const observer = new ResizeObserver(fitBatch);
  observer.observe(canvas);

  function paint(cloth, isHung) {
    currentCloth = cloth;
    hung = isHung;
    const count = cloth.batchCount ?? 1;
    fitBatch();
    canvas.setAttribute("aria-label", hung ? `晒场挂着 ${count} 条蓝布` : `晒场竹竿待挂 ${count} 条蓝布`);
    if (!picture.getAttribute("src")) picture.src = "/assets/yard-illustration.jpg";
    draw();
  }

  function animateHang() {
    cancelAnimationFrame(animation);
    sway = 0;
    if (reducedMotion.matches) return;
    const start = performance.now();
    function frame(now) {
      if (canvas.hidden || !hung) {
        sway = 0;
        return;
      }
      const progress = Math.min(1, (now - start) / 1550);
      sway = 14 * Math.sin(progress * Math.PI * 4.5) * (1 - progress) ** 2;
      draw();
      if (progress < 1) animation = requestAnimationFrame(frame);
    }
    animation = requestAnimationFrame(frame);
  }

  return {
    paint,
    animateHang,
    setGesturePose(pose) {
      gesturePose = pose;
      if (!canvas.hidden) draw();
    },
  };
}

export function drawPostcard(canvas, textile, cloth, dips, motifs) {
  const ctx = canvas.getContext("2d");
  const { width, height } = canvas;
  ctx.fillStyle = "#f7efde";
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = "#1e3a6e";
  ctx.fillRect(0, 0, width, 16);
  ctx.font = `600 39px ${SANS}`;
  ctx.fillText("墩头蓝", 76, 124);
  ctx.font = `500 82px ${SERIF}`;
  ctx.fillText("一块布的旅程", 70, 244);
  ctx.strokeStyle = "#a9a38d";
  ctx.lineWidth = 2;
  ctx.strokeRect(72, 290, width - 144, 770);
  ctx.fillStyle = "#e9dfc9";
  ctx.fillRect(76, 294, width - 152, 762);

  const clothWidth = 492;
  const clothX = (width - clothWidth) / 2;
  ctx.save();
  ctx.shadowColor = "#16243e63";
  ctx.shadowBlur = 36;
  ctx.shadowOffsetX = 15;
  ctx.shadowOffsetY = 19;
  ctx.fillStyle = cloth.color;
  ctx.fillRect(clothX, 347, clothWidth, 656);
  ctx.restore();
  drawDesignedTextile(ctx, textile, cloth, { x: clothX, y: 347, width: clothWidth, height: 656 }, motifs);

  ctx.fillStyle = "#1e3a6e";
  ctx.font = `500 41px ${SERIF}`;
  ctx.fillText("广东河源 · 和平墩头", 76, 1160);
  ctx.font = `500 30px ${SANS}`;
  const batchNote = cloth.batchCount > 1 ? `  ·  ${cloth.batchCount} 条蓝布` : "";
  ctx.fillText(`${cloth.rows.length} 行织纹  ·  ${dips} 次浸染${batchNote}`, 76, 1223);
}
