// The same row-to-fabric renderer is used from the loom through the finished views.
export function mixColor(from, to, amount) {
  return "#" + [1, 3, 5].map((index) => {
    const start = parseInt(from.slice(index, index + 2), 16);
    const end = parseInt(to.slice(index, index + 2), 16);
    return Math.round(start + (end - start) * amount).toString(16).padStart(2, "0");
  }).join("");
}

function weftColor(color, yarn) {
  return yarn === "indigo" ? mixColor(color, "#12274a", .66) : color;
}

export function createTextile(onReady) {
  const image = new Image();
  const grain = document.createElement("canvas");
  grain.width = 352;
  grain.height = 448;
  let hasGrain = false;

  image.addEventListener("load", () => {
    const { naturalWidth: width, naturalHeight: height } = image;
    const cropWidth = Math.min(width, height * grain.width / grain.height);
    const cropHeight = cropWidth * grain.height / grain.width;
    const ctx = grain.getContext("2d");
    ctx.filter = "grayscale(1) brightness(1.21) contrast(1.14)";
    ctx.drawImage(image, (width - cropWidth) / 2, (height - cropHeight) / 2,
      cropWidth, cropHeight, 0, 0, grain.width, grain.height);
    hasGrain = true;
    onReady();
  });
  image.src = "/assets/cloth-grain.jpg";

  return function paint(ctx, { rows, color, rowCount }, x, y, width, height) {
    if (!rows.length) return;
    const rowHeight = height / rowCount;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, width, rowHeight * rows.length);
    ctx.clip();
    const indigo = weftColor(color, "indigo");
    rows.forEach((yarn, index) => {
      const top = y + rowHeight * index;
      ctx.fillStyle = yarn === "indigo" ? indigo : color;
      ctx.fillRect(x, top, width, rowHeight + .3);
      ctx.fillStyle = "rgba(25,29,35,.1)";
      ctx.fillRect(x, top + rowHeight - 1, width, 1);
    });
    if (hasGrain) {
      ctx.globalAlpha = .68;
      ctx.globalCompositeOperation = "multiply";
      ctx.drawImage(grain, x, y, width, height);
    }
    ctx.restore();
  };
}
