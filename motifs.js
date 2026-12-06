const IVORY = "#f8efd9";
const PALE_BLUE = "#bad8e2";
const SIZE = 256;
const TURN = Math.PI * 2;

function outline(ctx, points) {
  ctx.beginPath();
  points.forEach(([x, y], index) => index ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
  ctx.closePath();
  ctx.fill();
}

function dot(ctx, x, y, radius) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, TURN);
  ctx.fill();
}

function star(ctx, points, inner, outer) {
  outline(ctx, Array.from({ length: points * 2 }, (_, index) => {
    const angle = Math.PI * index / points - Math.PI / 2;
    const radius = index % 2 ? inner : outer;
    return [Math.cos(angle) * radius, Math.sin(angle) * radius];
  }));
}

function around(ctx, count, draw, angle = 0) {
  for (let index = 0; index < count; index++) {
    ctx.save();
    ctx.rotate(index * TURN / count + angle);
    draw(index);
    ctx.restore();
  }
}

function simplePetals(ctx, count, width) {
  around(ctx, count, () => {
    ctx.beginPath();
    ctx.ellipse(0, -25, width, 25, 0, 0, TURN);
    ctx.fill();
  });
}

function circleLine(ctx, radius, width, dash = []) {
  ctx.setLineDash(dash);
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, TURN);
  ctx.stroke();
  ctx.setLineDash([]);
}

function stellarRings(ctx) {
  ctx.strokeStyle = PALE_BLUE;
  circleLine(ctx, 46, 2.2);
  circleLine(ctx, 36, 1, [2.2, 2.8]);
  circleLine(ctx, 28, 1.8);
  circleLine(ctx, 16, 1.2, [.6, 2.3]);
  star(ctx, 8, 2.7, 10);
  around(ctx, 12, (index) => {
    ctx.translate(0, index % 2 ? -39 : -32);
    if (index % 3 === 0) star(ctx, 4, 1.1, 5);
    else dot(ctx, 0, 0, index % 2 ? 1.2 : 1.8);
  }, 0.17);
  around(ctx, 24, (index) => dot(ctx, 0, index % 2 ? -48 : -43, .95));
}

function petalRosette(ctx) {
  for (const [count, top, base, width, angle, color] of [
    [12, 48, 22, 12, 0, PALE_BLUE],
    [12, 36, 13, 9, Math.PI / 12, IVORY],
    [6, 21, 3, 6.5, 0, IVORY],
  ]) {
    ctx.fillStyle = color;
    around(ctx, count, () => {
      ctx.beginPath();
      ctx.moveTo(0, -top);
      ctx.quadraticCurveTo(width * .65, -top + 6, width, -top + 14);
      ctx.quadraticCurveTo(width * .67, -base - 5, 0, -base);
      ctx.quadraticCurveTo(-width * .67, -base - 5, -width, -top + 14);
      ctx.quadraticCurveTo(-width * .65, -top + 6, 0, -top);
      ctx.fill();
    }, angle);
  }
  dot(ctx, 0, 0, 2.5);
}

function feather(ctx, base, length, width) {
  ctx.beginPath();
  ctx.moveTo(0, -base);
  ctx.lineTo(0, -base - length);
  ctx.lineWidth = Math.max(.85, width * .14);
  ctx.stroke();
  for (let index = 1; index <= 9; index++) {
    const fraction = index / 10;
    const y = -base - fraction * length;
    const span = width * Math.sin(fraction * Math.PI) ** .85;
    ctx.beginPath();
    ctx.moveTo(-span, y - length * .15);
    ctx.quadraticCurveTo(-span * .45, y - 1, 0, y + length * .09);
    ctx.quadraticCurveTo(span * .45, y - 1, span, y - length * .15);
    ctx.quadraticCurveTo(span * .37, y + length * .12, 0, y + length * .15);
    ctx.quadraticCurveTo(-span * .37, y + length * .12, -span, y - length * .15);
    ctx.fill();
  }
}

function featherRays(ctx) {
  around(ctx, 20, (index) => {
    ctx.fillStyle = ctx.strokeStyle = index % 2 ? PALE_BLUE : IVORY;
    feather(ctx, index % 2 ? 16 : 7, index % 2 ? 20 : 41, index % 2 ? 1.9 : 3.15);
  });
}

function firework(ctx) {
  around(ctx, 28, (index) => {
    const end = [46, 34, 48, 39, 43, 28, 37][index % 7];
    const start = 3 + index % 4 * 3;
    ctx.fillStyle = index % 3 ? IVORY : PALE_BLUE;
    ctx.beginPath();
    ctx.moveTo(0, -start);
    ctx.quadraticCurveTo(3.2, -end + 8, .4, -end);
    ctx.quadraticCurveTo(-1.7, -end + 4, 0, -start);
    ctx.fill();
    if (index % 4 === 1) dot(ctx, 2, -end - 5, 1.4);
  }, .08);
  dot(ctx, 0, 0, 2.6);
}

function leafBloom(ctx) {
  around(ctx, 6, () => {
    ctx.fillStyle = ctx.strokeStyle = IVORY;
    feather(ctx, 8, 25, 8.5);
    ctx.rotate(Math.PI / 6);
    ctx.fillStyle = ctx.strokeStyle = PALE_BLUE;
    feather(ctx, 28, 20, 4.6);
  });
  ctx.strokeStyle = IVORY;
  circleLine(ctx, 5, 1.3);
}

function iceFlowers(ctx) {
  function bloom(x, y, radius, angle, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(radius / 50, radius / 50);
    ctx.rotate(angle);
    ctx.fillStyle = color;
    around(ctx, 7, (index) => {
      const top = index % 2 ? -39 : -50;
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.lineTo(-12, -26);
      ctx.lineTo(-11, top + 7);
      ctx.lineTo(1, top);
      ctx.lineTo(11, top + 9);
      ctx.lineTo(12, -24);
      ctx.closePath();
      ctx.fill();
    });
    dot(ctx, 0, 0, 4);
    ctx.restore();
  }
  around(ctx, 4, () => {
    bloom(0, -27, 17, .22, IVORY);
    bloom(25, -27, 10, -.31, PALE_BLUE);
    bloom(21, -13, 7, .11, IVORY);
  }, Math.PI / 4);
  bloom(0, 0, 12, 0, PALE_BLUE);
}

const BASIC = [
  ["square", "方形", (ctx) => ctx.fillRect(-41, -41, 82, 82)],
  ["circle", "圆形", (ctx) => dot(ctx, 0, 0, 43)],
  ["star", "五角星", (ctx) => star(ctx, 5, 19, 48)],
  ["rounded-square", "圆角方形", (ctx) => {
    ctx.beginPath();
    ctx.roundRect(-42, -42, 84, 84, 12);
    ctx.fill();
  }],
  ["plus", "十字", (ctx) => {
    ctx.fillRect(-11, -43, 22, 86);
    ctx.fillRect(-43, -11, 86, 22);
  }],
  ["triangle", "三角形", (ctx) => outline(ctx, [[0, -46], [47, 36], [-47, 36]])],
  ["clover", "四瓣", (ctx) => simplePetals(ctx, 4, 14)],
  ["daisy", "六瓣花", (ctx) => simplePetals(ctx, 6, 15)],
  ["crescent", "月牙", (ctx) => {
    dot(ctx, -4, 0, 41);
    ctx.globalCompositeOperation = "destination-out";
    dot(ctx, 16, -7, 37);
  }],
  ["heart", "心形", (ctx) => {
    ctx.beginPath();
    ctx.moveTo(0, 42);
    ctx.bezierCurveTo(-82, -10, -40, -62, 0, -26);
    ctx.bezierCurveTo(40, -62, 82, -10, 0, 42);
    ctx.fill();
  }],
  ["drop", "水滴", (ctx) => {
    ctx.beginPath();
    ctx.moveTo(0, -47);
    ctx.bezierCurveTo(13, -30, 35, -1, 35, 13);
    ctx.bezierCurveTo(35, 56, -35, 56, -35, 13);
    ctx.bezierCurveTo(-35, -1, -13, -30, 0, -47);
    ctx.fill();
  }],
  ["diamond", "菱形", (ctx) => outline(ctx, [[0, -48], [32, 0], [0, 48], [-32, 0]])],
];

// Each custom stamp interprets the structure of one of references 2–7.
const SPECIAL = [
  ["stellar-rings", "星环", stellarRings],
  ["petal-rosette", "叠瓣", petalRosette],
  ["feather-rays", "羽芒", featherRays],
  ["firework", "烟火", firework],
  ["leaf-bloom", "叶簇", leafBloom],
  ["ice-flowers", "冰花", iceFlowers],
];

export const motifGroups = { basic: BASIC, special: SPECIAL };
const definitions = new Map([...BASIC, ...SPECIAL].map(([id, name, draw]) => [id, { name, draw }]));
const stamps = new Map();

export function motifName(id) {
  return definitions.get(id).name;
}

function stamp(id) {
  if (stamps.has(id)) return stamps.get(id);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext("2d");
  ctx.save();
  ctx.translate(SIZE / 2, SIZE / 2);
  ctx.scale(SIZE / 100, SIZE / 100);
  ctx.fillStyle = IVORY;
  ctx.lineCap = "round";
  definitions.get(id).draw(ctx);
  ctx.restore();
  const { data } = ctx.getImageData(0, 0, SIZE, SIZE);
  const result = { canvas, data };
  stamps.set(id, result);
  return result;
}

export function drawMotifPreview(canvas, id) {
  canvas.getContext("2d").drawImage(stamp(id).canvas, 2, 2, canvas.width - 4, canvas.height - 4);
}

export function motifBounds(layer, cloth) {
  const size = layer.size * cloth.width;
  return {
    x: cloth.x + layer.x * cloth.width - size / 2,
    y: cloth.y + layer.y * cloth.height - size / 2,
    size,
  };
}

export function hitsMotif(layer, cloth, x, y) {
  const box = motifBounds(layer, cloth);
  const ix = Math.floor((x - box.x) * SIZE / box.size);
  const iy = Math.floor((y - box.y) * SIZE / box.size);
  return ix >= 0 && ix < SIZE && iy >= 0 && iy < SIZE
    && stamp(layer.motif).data[(iy * SIZE + ix) * 4 + 3] > 40;
}

export function drawDesignedTextile(ctx, textile, cloth, bounds, layers) {
  const { x, y, width, height } = bounds;
  textile(ctx, cloth, x, y, width, height);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, width, height);
  ctx.clip();
  for (const layer of layers) {
    const box = motifBounds(layer, bounds);
    ctx.drawImage(stamp(layer.motif).canvas, box.x, box.y, box.size, box.size);
  }
  ctx.restore();
}
