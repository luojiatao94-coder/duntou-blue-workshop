import { drawDesignedTextile } from "./motifs.js";

// Crop and mask coordinates refer to the original mockup photographs.
const PRODUCTS = {
  tote: {
    name: "帆布手提袋", file: "tote.png", ground: "#e6ded4",
    crop: [185, 14, 1166, 995], thumbnail: [340, 30, 856, 976],
    surface: [420, 364, 690, 589],
    edge: `M 428 366
      C 625 379 915 374 1100 367
      C 1108 383 1110 420 1103 446
      C 1107 535 1107 748 1098 853
      C 1094 907 1072 936 1045 947
      C 997 955 553 952 496 949
      C 451 944 435 896 431 847
      C 424 761 418 554 424 441
      C 420 417 420 383 428 366 Z`,
  },
  notebook: {
    name: "布面笔记本", file: "notebook.jpg", ground: "#e7e6e4",
    crop: [74, 6, 812, 615],
    surface: [0, 0, 330, 440],
    corners: [[221, 148], [513, 39], [782, 378], [481, 522]],
  },
  fan: {
    name: "布面团扇", file: "fan.jpg", ground: "#ebede6",
    crop: [0, 427, 844, 1229], thumbnail: [20, 440, 802, 1000],
    surface: [42, 466, 757, 762],
    edge: `M 396 469
      C 444 464 468 487 492 497
      C 549 493 600 500 644 531
      C 691 563 704 607 719 647
      C 732 668 768 688 789 740
      C 816 802 783 884 766 927
      C 768 1011 746 1070 705 1105
      C 685 1123 640 1135 617 1150
      C 589 1173 579 1196 538 1211
      C 483 1235 435 1231 378 1213
      C 380 1199 385 1178 390 1159
      C 394 1136 384 1127 360 1115
      C 327 1096 301 1106 281 1120
      C 271 1130 268 1167 261 1190
      C 227 1191 184 1155 158 1124
      C 132 1087 133 1054 106 1025
      C 75 997 54 972 46 939
      C 30 884 55 831 65 802
      C 79 746 61 721 85 657
      C 109 602 150 578 193 560
      C 232 546 245 520 275 497
      C 304 474 344 465 396 469 Z`,
  },
  bookmark: {
    name: "竹木书签", file: "bookmark.jpg", ground: "#d8c1a9",
    crop: [116, 0, 1304, 1024], thumbnail: [282, 0, 940, 1024],
    surface: [0, 0, 170, 543],
    corners: [[534, 318], [657, 213], [1050, 585], [925, 704]],
    edge: `M 657 217 L 1048 585 L 925 702 L 643 432
      C 652 414 649 390 630 368 C 654 344 653 324 638 302
      C 643 281 672 275 657 217 Z`,
  },
  folding: {
    name: "竹骨折扇", file: "folding.jpg", ground: "#a7752d",
    crop: [20, 120, 1240, 976], thumbnail: [113, 307, 1095, 717],
    surface: [127, 347, 1036, 590],
    edge: `M 131 931 L 131 838 L 145 801 L 150 750 L 171 711 L 178 673
      L 211 618 L 230 586 L 251 565 L 271 533 L 308 501 L 334 474 L 370 451
      L 392 436 L 432 414 L 471 392 L 495 384 L 555 364 L 597 358
      L 647 350 L 690 352 L 731 351 L 775 362 L 817 367 L 855 383
      L 896 395 L 930 416 L 965 427 L 996 454 L 1034 480 L 1066 517
      L 1093 540 L 1123 581 L 1159 629 L 865 799
      C 833 739 755 688 675 686 C 594 681 530 720 491 775
      C 465 812 452 874 451 932 Z`,
  },
  shoulder: {
    name: "月牙肩背包", file: "shoulder.jpg", ground: "#d6c6b9",
    crop: [116, 0, 1304, 1024], thumbnail: [380, 14, 755, 983],
    surface: [405, 513, 687, 457],
    edge: `M 488 524 L 523 525 C 525 545 528 568 537 592
      C 542 603 561 599 567 590 L 558 534
      C 698 588 825 589 1008 516
      C 1013 544 1022 559 1030 575 C 1045 650 1077 754 1087 839
      C 1098 909 1056 956 1019 965 L 495 967
      C 443 968 409 933 406 882 C 400 828 423 729 445 648
      C 459 607 461 564 488 524 Z`,
  },
  drawstring: {
    name: "束口手提袋", file: "drawstring.jpg", ground: "#d8c6b5",
    crop: [116, 0, 1304, 1024], thumbnail: [345, 7, 830, 986],
    surface: [430, 377, 645, 604],
    edge: `M 535 382
      C 591 375 622 410 669 398 C 728 418 776 392 818 401
      C 872 403 918 387 976 380 C 981 418 972 443 975 463
      C 1014 519 1042 591 1058 669 C 1073 761 1095 910 1049 970
      C 1046 978 1036 979 1028 979 L 475 979
      C 432 978 430 927 432 883 C 427 800 445 672 478 588
      C 495 540 522 491 543 463 C 539 440 531 412 535 382 Z`,
  },
  bow: {
    name: "蝴蝶结托特包", file: "bow.jpg", ground: "#d5c3b4",
    crop: [116, 0, 1304, 1024], thumbnail: [411, 14, 708, 965],
    surface: [490, 397, 550, 562],
    edge: `M 492 402 Q 610 397 752 403 Q 920 398 1038 401 L 1032 882
      Q 1030 927 1007 951 Q 1000 957 989 955 L 541 955
      Q 524 955 515 944 Q 497 923 498 879 Z
      M 722 436 Q 729 431 753 445 Q 767 441 777 445 Q 785 440 804 434
      Q 809 437 811 458 Q 813 465 782 463 L 813 486 L 803 496
      Q 790 485 769 468 L 760 468 Q 750 479 726 495 L 719 487
      Q 737 475 748 463 Q 726 467 720 460 Z`,
  },
};

function photoFrame(ctx, image, crop, ground) {
  const [x, y, width, height] = crop;
  const scale = Math.min(ctx.canvas.width / width, ctx.canvas.height / height);
  const left = (ctx.canvas.width - width * scale) / 2;
  const top = (ctx.canvas.height - height * scale) / 2;
  ctx.fillStyle = ground;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.drawImage(image, x, y, width, height, left, top, width * scale, height * scale);
  return [scale, 0, 0, scale, left - x * scale, top - y * scale];
}

function traceQuad(ctx, corners) {
  ctx.beginPath();
  ctx.moveTo(...corners[0]);
  for (const point of corners.slice(1)) ctx.lineTo(...point);
  ctx.closePath();
}

function drawProjectedTextile(ctx, artwork, corners) {
  const [[ax, ay], [bx, by], [cx, cy], [dx, dy]] = corners;
  const { width, height } = artwork;
  const vx = (dx - ax) / height;
  const vy = (dy - ay) / height;
  // Overlapping strips follow the perspective without a visible diagonal seam.
  for (let row = 0; row < height; row += 4) {
    const t = row / height;
    const left = ax + row * vx;
    const top = ay + row * vy;
    const right = bx + (cx - bx) * t;
    const end = by + (cy - by) * t;
    const strip = Math.min(4, height - row);
    ctx.save();
    ctx.transform((right - left) / width, (end - top) / width, vx, vy, left, top);
    ctx.drawImage(artwork, 0, row, width, strip, -2, 0, width + 4, strip + 1);
    ctx.restore();
  }
}

export function createStudio(canvas, textile, onChange) {
  const options = [...document.querySelectorAll("[data-studio-product]")];
  const photos = new Map();
  const artwork = document.createElement("canvas");
  const projection = document.createElement("canvas");
  projection.width = canvas.width;
  projection.height = canvas.height;
  const print = projection.getContext("2d");
  const ctx = canvas.getContext("2d");
  let selected = "tote";

  function loadPhoto(id) {
    if (photos.has(id)) return;
    const product = PRODUCTS[id];
    const photo = new Image();
    const entry = { photo, state: "loading" };
    photos.set(id, entry);
    photo.addEventListener("load", () => {
      entry.state = "ready";
      const thumb = options.find((button) => button.dataset.studioProduct === id).querySelector("canvas");
      photoFrame(thumb.getContext("2d"), photo, product.thumbnail ?? product.crop, product.ground);
      thumb.hidden = false;
      if (selected === id) onChange();
    }, { once: true });
    photo.addEventListener("error", () => {
      entry.state = "error";
      if (selected === id) onChange();
    }, { once: true });
    photo.src = `/assets/studio/${product.file}`;
  }

  for (const button of options) {
    button.addEventListener("click", () => {
      const id = button.dataset.studioProduct;
      if (button.disabled) return;
      selected = id;
      if (photos.get(id)?.state === "error") photos.delete(id);
      for (const option of options) option.setAttribute("aria-pressed", option === button);
      onChange();
    });
  }

  function paint(cloth, motifs) {
    loadPhoto(selected);
    for (const option of options) loadPhoto(option.dataset.studioProduct);
    const product = PRODUCTS[selected];
    const { photo, state } = photos.get(selected);
    canvas.setAttribute("aria-label", `${product.name}上的蓝布作品预览`);
    if (state !== "ready") {
      ctx.fillStyle = product.ground;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      return;
    }

    const frame = photoFrame(ctx, photo, product.crop, product.ground);
    const [x, y, width, height] = product.surface;
    if (artwork.width !== width) artwork.width = width;
    if (artwork.height !== height) artwork.height = height;
    drawDesignedTextile(artwork.getContext("2d"), textile, cloth, { x: 0, y: 0, width, height }, motifs);

    print.clearRect(0, 0, projection.width, projection.height);
    print.save();
    print.setTransform(...frame);
    if (product.edge) print.clip(new Path2D(product.edge), "evenodd");
    if (product.corners) {
      traceQuad(print, product.corners);
      print.clip();
      drawProjectedTextile(print, artwork, product.corners);
    } else {
      print.drawImage(artwork, x, y);
    }
    print.restore();

    ctx.save();
    ctx.globalCompositeOperation = "multiply";
    ctx.drawImage(projection, 0, 0);
    ctx.restore();
  }

  return {
    paint,
    get name() { return PRODUCTS[selected].name; },
    get state() { return photos.get(selected)?.state ?? "loading"; },
    setBusy(busy) {
      for (const option of options) option.disabled = busy;
    },
  };
}
