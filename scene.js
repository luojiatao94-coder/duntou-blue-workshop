const WIDTH = 960;
const HEIGHT = 632;
const CENTER = 480;
const CLOTH_TOP = 105;
const CLOTH_HEIGHT = 307;
const HOIST_LEFT = 338;
const HOIST_WIDTH = 273;
const CLOTH_GAP = 12;
const VAT_Y = 435;
const VAT_RADIUS = 317;
const VAT_DEPTH = 75;

export const DIP_DISTANCE = 173;

function makeLayer() {
  const layer = document.createElement("canvas");
  layer.width = WIDTH;
  layer.height = HEIGHT;
  return layer;
}

function randomSource(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function gradient(ctx, x0, y0, x1, y1, colors) {
  const fill = ctx.createLinearGradient(x0, y0, x1, y1);
  for (const [offset, color] of colors) fill.addColorStop(offset, color);
  return fill;
}

function ellipse(ctx, x, y, rx, ry, color) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

function drawBackdrop(ctx) {
  const wash = ctx.createRadialGradient(458, 208, 45, 467, 293, 612);
  wash.addColorStop(0, "#f1ecdd");
  wash.addColorStop(.68, "#dcded2");
  wash.addColorStop(1, "#b7c2b5");
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  const rand = randomSource(571);
  for (let i = 0; i < 13000; i += 1) {
    ctx.fillStyle = i % 3 === 0 ? "rgba(255,249,224,.23)" : "rgba(54,62,51,.10)";
    ctx.fillRect(rand() * WIDTH, rand() * HEIGHT, .5 + rand() * 1.6, .5 + rand());
  }
}

function drawVatBack(ctx) {
  const ground = ctx.createRadialGradient(CENTER, 568, 20, CENTER, 568, 348);
  ground.addColorStop(0, "rgba(36,43,33,.37)");
  ground.addColorStop(1, "rgba(36,43,33,0)");
  ctx.save();
  ctx.translate(CENTER, 568);
  ctx.scale(1, .17);
  ctx.translate(-CENTER, -568);
  ellipse(ctx, CENTER, 568, 348, 348, ground);
  ctx.restore();

  const rim = gradient(ctx, 150, 385, 800, 490, [
    [0, "#322621"], [.22, "#715039"], [.53, "#a17b52"], [.82, "#68503a"], [1, "#332722"],
  ]);
  ellipse(ctx, CENTER, VAT_Y, VAT_RADIUS, VAT_DEPTH, rim);
  ellipse(ctx, CENTER, VAT_Y + 3, VAT_RADIUS - 13, VAT_DEPTH - 10, "#211c1b");
  ellipse(ctx, CENTER, VAT_Y + 12, VAT_RADIUS - 23, VAT_DEPTH - 20, gradient(ctx, 300, 399, 597, 490, [
    [0, "#171e26"], [.36, "#293d4d"], [.72, "#202b38"], [1, "#111921"],
  ]));
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(CENTER, VAT_Y + 12, VAT_RADIUS - 24, VAT_DEPTH - 21, 0, 0, Math.PI * 2);
  ctx.clip();
  const rand = randomSource(181);
  for (let i = 0; i < 42; i += 1) {
    const x = 190 + rand() * 580;
    const y = 397 + rand() * 89;
    const long = 3 + rand() * 51;
    ctx.strokeStyle = i % 3 === 0 ? "rgba(186,214,220,.23)" : "rgba(141,178,189,.12)";
    ctx.lineWidth = .5 + rand() * 1.4;
    ctx.beginPath();
    ctx.ellipse(x, y, long, 1 + rand() * 3, 0, .15, .8 * Math.PI);
    ctx.stroke();
  }
  ctx.restore();
}

function rimY(x) {
  return VAT_Y + VAT_DEPTH * Math.sqrt(Math.max(0, 1 - ((x - CENTER) / VAT_RADIUS) ** 2));
}

function drawVatFront(ctx) {
  ctx.beginPath();
  ctx.ellipse(CENTER, VAT_Y, VAT_RADIUS, VAT_DEPTH, 0, Math.PI, 0, true);
  ctx.bezierCurveTo(795, 485, 776, 550, 748, 563);
  ctx.bezierCurveTo(640, 622, 321, 622, 212, 563);
  ctx.bezierCurveTo(184, 550, 166, 485, 163, VAT_Y);
  ctx.closePath();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = gradient(ctx, 140, 480, 820, 565, [
    [0, "#342521"], [.17, "#6b4532"], [.39, "#8e6648"], [.59, "#795039"], [.8, "#63422e"], [1, "#332823"],
  ]);
  ctx.fillRect(151, 429, 660, 206);

  const rand = randomSource(434);
  for (let i = 0; i < 370; i += 1) {
    const x = 152 + rand() * 658;
    const y = 435 + rand() * 177;
    const len = 3 + rand() * 42;
    const end = x + (CENTER - x) * len / 950;
    ctx.lineWidth = .4 + rand() * 2;
    ctx.strokeStyle = i % 3 ? "rgba(39,25,19,.18)" : "rgba(255,200,132,.17)";
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + (end - x) * .8 + 1, y + len * .66, end, y + len);
    ctx.stroke();
  }
  for (let x = 174; x < 799; x += 28) {
    const end = CENTER + (x - CENTER) * .88;
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = "rgba(35,25,23,.51)";
    ctx.beginPath();
    ctx.moveTo(x, rimY(x));
    ctx.quadraticCurveTo(x + (end - x) * .45, 536, end, 617);
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.ellipse(CENTER, VAT_Y, VAT_RADIUS, VAT_DEPTH, 0, 0, Math.PI);
  ctx.strokeStyle = "#a8825b";
  ctx.lineWidth = 17;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(CENTER, VAT_Y + 5, VAT_RADIUS - 4, VAT_DEPTH, 0, 0, Math.PI);
  ctx.strokeStyle = "rgba(60,38,27,.62)";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(CENTER, 501, 300, 72, 0, 0, Math.PI);
  ctx.strokeStyle = "#473931";
  ctx.lineWidth = 9;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(CENTER, 499, 300, 69, 0, 0, Math.PI);
  ctx.strokeStyle = "#746453";
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.restore();
}

function clothOutline(ctx, y) {
  ctx.beginPath();
  ctx.moveTo(356, y + 3);
  ctx.bezierCurveTo(370, y + 11, 387, y + 11, 414, y + 6);
  ctx.bezierCurveTo(471, y - 1, 522, y + 17, 594, y + 4);
  ctx.bezierCurveTo(601, y + 59, 585, y + 101, 591, y + 154);
  ctx.bezierCurveTo(595, y + 213, 607, y + 252, 590, y + 300);
  ctx.bezierCurveTo(549, y + 321, 533, y + 290, 485, y + 300);
  ctx.bezierCurveTo(445, y + 310, 417, y + 324, 364, y + 302);
  ctx.bezierCurveTo(376, y + 241, 352, y + 212, 360, y + 153);
  ctx.bezierCurveTo(369, y + 112, 343, y + 37, 356, y + 3);
  ctx.closePath();
}

function measureBatch(count) {
  const width = Math.min(HOIST_WIDTH, (520 - CLOTH_GAP * (count - 1)) / count);
  const span = width * count + CLOTH_GAP * (count - 1);
  return { width, span, left: HOIST_LEFT + (HOIST_WIDTH - span) / 2 };
}

function drawCloth(ctx, textile, state) {
  const { offset, color, wet } = state;
  const y = CLOTH_TOP + offset;
  ctx.save();
  ctx.save();
  ctx.shadowColor = "rgba(27,31,26,.30)";
  ctx.shadowBlur = 24;
  ctx.shadowOffsetX = 12;
  ctx.shadowOffsetY = 13;
  clothOutline(ctx, y);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();

  clothOutline(ctx, y);
  ctx.clip();
  textile(ctx, state, 342, y + 4, 268, CLOTH_HEIGHT - 2);

  ctx.fillStyle = gradient(ctx, 349, y, 605, y, [
    [0, "rgba(33,27,20,.18)"], [.08, "rgba(255,248,222,.16)"], [.18, "transparent"],
    [.295, "rgba(29,29,24,.27)"], [.36, "rgba(255,248,222,.12)"], [.46, "transparent"],
    [.54, "rgba(42,38,29,.14)"], [.65, "rgba(255,248,222,.13)"], [.74, "transparent"],
    [.85, "rgba(38,32,26,.24)"], [.92, "rgba(255,248,222,.13)"], [1, "rgba(27,26,22,.19)"],
  ]);
  ctx.fillRect(341, y - 2, 270, CLOTH_HEIGHT + 22);
  ctx.fillStyle = gradient(ctx, CENTER, y, CENTER, y + CLOTH_HEIGHT, [
    [0, "rgba(46,31,21,.26)"], [.16, "transparent"], [.71, "transparent"],
    [1, wet ? "rgba(13,34,42,.29)" : "rgba(39,35,29,.10)"],
  ]);
  ctx.fillRect(341, y - 2, 270, CLOTH_HEIGHT + 22);
  ctx.restore();
}

function drawHoist(ctx, left, width, y, ceiling) {
  const knots = [left + width * .194, left + width * .839];
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = "#777462";
  ctx.beginPath();
  ctx.moveTo(knots[0] - 4, ceiling);
  ctx.lineTo(knots[0], y - 10);
  ctx.moveTo(knots[1] + 4, ceiling);
  ctx.lineTo(knots[1], y - 10);
  ctx.stroke();

  ctx.fillStyle = gradient(ctx, left, y - 14, left, y + 2,
    [[0, "#c3a37c"], [.42, "#8c6747"], [1, "#584333"]]);
  ctx.beginPath();
  ctx.roundRect(left, y - 13, width, 12, 5);
  ctx.fill();
  for (const x of knots) {
    ctx.strokeStyle = "#5d584a";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(x, y - 8, 4, 7, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawRipples(ctx, amount) {
  if (amount <= 0) return;
  ctx.save();
  ctx.globalAlpha = amount;
  for (const size of [34, 57, 83]) {
    ctx.beginPath();
    ctx.ellipse(CENTER, VAT_Y + 11, size * (1.3 - .24 * amount), size * .12, 0, 0, 2 * Math.PI);
    ctx.strokeStyle = "rgba(171,203,204,.43)";
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  ctx.restore();
}

export function createScene(canvas, textile) {
  const ctx = canvas.getContext("2d");
  const backdrop = makeLayer();
  const vatBack = makeLayer();
  const foreground = makeLayer();
  drawBackdrop(backdrop.getContext("2d"));
  drawVatBack(vatBack.getContext("2d"));
  drawVatFront(foreground.getContext("2d"));

  let state = { offset: 0, color: "#eee1c9", rows: [], rowCount: 12, wet: false, ripple: 0 };
  let scale = 1;
  let left = 0;
  let top = 0;
  let density = 1;

  function paint(next = state) {
    state = next;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(backdrop, 0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, left, top);
    ctx.drawImage(vatBack, 0, 0);
    drawRipples(ctx, state.ripple);
    const count = state.batchCount ?? 1;
    const batch = measureBatch(count);
    for (let index = 0; index < count; index++) {
      ctx.save();
      ctx.translate(batch.left + index * (batch.width + CLOTH_GAP), 0);
      ctx.scale(batch.width / HOIST_WIDTH, 1);
      ctx.translate(-HOIST_LEFT, 0);
      drawCloth(ctx, textile, state);
      ctx.restore();
    }
    drawHoist(ctx, batch.left, batch.span, CLOTH_TOP + state.offset, -top / scale);
    ctx.drawImage(foreground, 0, 0);
  }

  function resize() {
    const box = canvas.getBoundingClientRect();
    density = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.round(box.width * density));
    canvas.height = Math.max(1, Math.round(box.height * density));
    scale = Math.min(canvas.width / WIDTH, canvas.height / HEIGHT);
    left = (canvas.width - WIDTH * scale) / 2;
    top = (canvas.height - HEIGHT * scale) / 2;
    paint();
  }

  function pointer(event) {
    const box = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - box.left) * density - left) / scale,
      y: ((event.clientY - box.top) * density - top) / scale,
    };
  }

  function isOverCloth(point) {
    const topEdge = CLOTH_TOP + state.offset - 14;
    const { left, span } = measureBatch(state.batchCount ?? 1);
    return point.x >= left - 5 && point.x <= left + span + 5
      && point.y >= topEdge && point.y <= Math.min(topEdge + CLOTH_HEIGHT + 24, rimY(point.x));
  }

  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();
  return { paint, pointer, isOverCloth, dispose: () => observer.disconnect() };
}
