import {
  drawDesignedTextile, drawMotifPreview, hitsMotif, motifBounds, motifGroups, motifName,
} from "./motifs.js";

const BOARD = { x: 155, y: 30, width: 330, height: 440 };
const clamp = (number) => Math.max(0, Math.min(1, number));

export function createPatternEditor(textile, commit) {
  const canvas = document.querySelector("#pattern-art");
  const ctx = canvas.getContext("2d");
  const palette = document.querySelector("#motif-palette");
  const groups = [...document.querySelectorAll("[data-motif-group]")];
  const layers = document.querySelector("#motif-layer");
  const size = document.querySelector("#motif-size");
  const sizeValue = document.querySelector("#motif-size-value");
  const lock = document.querySelector("#motif-lock");
  const moveTop = document.querySelector("#motif-top");
  const moveDown = document.querySelector("#motif-down");
  const remove = document.querySelector("#motif-delete");
  const limitNote = document.querySelector("#motif-limit");
  let cloth, clothId, maximum;
  let saved = [];
  let draft = null;
  let selected = "";
  let busy = false;
  let drag = null;
  let optionsKey = "";

  function items() {
    return draft ?? saved;
  }

  function selectedLayer() {
    return saved.find((layer) => layer.id === selected);
  }

  function editableLayer() {
    const layer = selectedLayer();
    return !busy && !drag && layer && !layer.locked ? layer : null;
  }

  function draw() {
    if (!cloth) return;
    ctx.fillStyle = "#dfded2";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.shadowColor = "#15253b42";
    ctx.shadowBlur = 22;
    ctx.shadowOffsetY = 8;
    ctx.fillStyle = cloth.color;
    ctx.fillRect(BOARD.x, BOARD.y, BOARD.width, BOARD.height);
    ctx.restore();
    drawDesignedTextile(ctx, textile, cloth, BOARD, items());

    const layer = items().find((item) => item.id === selected);
    if (layer) {
      const box = motifBounds(layer, BOARD);
      ctx.save();
      ctx.setLineDash(layer.locked ? [] : [5, 4]);
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = "#162a4a";
      ctx.strokeRect(box.x, box.y, box.size, box.size);
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = "#fff6dd";
      ctx.strokeRect(box.x, box.y, box.size, box.size);
      ctx.restore();
    }
  }

  function updateTools() {
    const list = items();
    const index = list.findIndex((layer) => layer.id === selected);
    const layer = list[index];
    const locked = Boolean(layer?.locked);
    const key = list.map((item) => `${item.id}:${Boolean(item.locked)}`).join(",");
    if (key !== optionsKey) {
      optionsKey = key;
      layers.replaceChildren(
        new Option(list.length ? "选择纹样" : "还没有纹样", ""),
        ...list.map((item, position) => new Option(
          `${position + 1} · ${motifName(item.motif)}${item.locked ? "（已锁定）" : ""}`, item.id,
        )).reverse(),
      );
    }
    layers.value = selected;
    layers.disabled = !list.length;
    lock.disabled = !layer;
    lock.textContent = locked ? "解锁图层" : "锁定图层";
    size.disabled = remove.disabled = !layer || locked;
    moveDown.disabled = locked || index <= 0;
    moveTop.disabled = locked || !layer || index === list.length - 1;
    size.value = layer ? Math.round(layer.size * 100) : 34;
    sizeValue.value = layer ? `${size.value}%` : "—";
    const full = list.length >= maximum;
    limitNote.hidden = !full;
    limitNote.textContent = full ? `最多可放 ${maximum} 个纹样，删除一个后可以继续添加。` : "";
    for (const button of palette.children) button.disabled = full;
    for (const control of [layers, size, lock, remove, moveTop, moveDown, ...palette.children]) {
      if (busy) control.setAttribute("aria-disabled", "true");
      else control.removeAttribute("aria-disabled");
    }
  }

  function render() {
    draw();
    updateTools();
  }

  async function save(next, action = "motif-layout", fields = { motifs: next }) {
    draft = next;
    render();
    try {
      await commit(action, fields);
    } finally {
      draft = null;
      if (!saved.some((layer) => layer.id === selected)) selected = "";
      render();
    }
  }

  function addMotif(motif) {
    if (busy || drag || saved.length >= maximum) return;
    const offset = [0, .10, -.10, .19, -.19][saved.length % 5];
    const layer = { id: crypto.randomUUID(), motif, x: .5 + offset, y: .48 + offset, size: .34 };
    selected = layer.id;
    save([...saved, layer]);
  }

  function selectGroup(group) {
    for (const button of groups) button.setAttribute("aria-pressed", button.dataset.motifGroup === group);
    palette.replaceChildren(...motifGroups[group].map(([id, name]) => {
      const button = document.createElement("button");
      const icon = document.createElement("canvas");
      button.type = "button";
      button.className = "motif-tile";
      button.setAttribute("aria-label", `添加${name}`);
      icon.width = icon.height = 72;
      icon.setAttribute("aria-hidden", "true");
      drawMotifPreview(icon, id);
      button.append(icon, name);
      button.addEventListener("click", () => addMotif(id));
      return button;
    }));
    updateTools();
  }

  function updateLayer(values) {
    return saved.map((layer) => layer.id === selected ? { ...layer, ...values } : layer);
  }

  function reorder(toTop) {
    const current = editableLayer();
    if (!current) return;
    const next = [...saved];
    const index = next.indexOf(current);
    if (toTop ? index === next.length - 1 : index === 0) return;
    const [layer] = next.splice(index, 1);
    next.splice(toTop ? next.length : index - 1, 0, layer);
    save(next);
  }

  function point(event) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / canvas.width, rect.height / canvas.height);
    return {
      x: (event.clientX - rect.left - (rect.width - canvas.width * scale) / 2) / scale,
      y: (event.clientY - rect.top - (rect.height - canvas.height * scale) / 2) / scale,
    };
  }

  function hitLayer({ x, y }) {
    if (x < BOARD.x || x > BOARD.x + BOARD.width || y < BOARD.y || y > BOARD.y + BOARD.height) return undefined;
    return saved.findLast((layer) => hitsMotif(layer, BOARD, x, y));
  }

  function move(event) {
    const at = point(event);
    const x = clamp(drag.layer.x + (at.x - drag.at.x) / BOARD.width);
    const y = clamp(drag.layer.y + (at.y - drag.at.y) / BOARD.height);
    draft = x === drag.layer.x && y === drag.layer.y ? null : updateLayer({ x, y });
    draw();
  }

  for (const button of groups) {
    button.addEventListener("click", () => selectGroup(button.dataset.motifGroup));
  }
  layers.addEventListener("change", () => {
    if (!busy && !drag) selected = layers.value;
    render();
  });
  size.addEventListener("input", () => {
    if (!editableLayer()) {
      updateTools();
      return;
    }
    draft = updateLayer({ size: size.valueAsNumber / 100 });
    sizeValue.value = `${size.value}%`;
    draw();
  });
  size.addEventListener("change", () => {
    if (editableLayer() && draft) save(draft);
  });
  lock.addEventListener("click", () => {
    const layer = selectedLayer();
    if (busy || drag || !layer) return;
    const locked = !layer.locked;
    save(updateLayer({ locked }), "motif-lock", { layerId: layer.id, locked });
  });
  moveTop.addEventListener("click", () => reorder(true));
  moveDown.addEventListener("click", () => reorder(false));
  remove.addEventListener("click", () => {
    if (!editableLayer()) return;
    const next = saved.filter((layer) => layer.id !== selected);
    selected = next.at(-1)?.id ?? "";
    save(next);
  });
  canvas.addEventListener("pointerdown", (event) => {
    if (busy || drag || event.button !== 0) return;
    const at = point(event);
    const layer = hitLayer(at);
    selected = layer ? layer.id : "";
    if (layer && !layer.locked) {
      drag = { at, layer, pointer: event.pointerId };
      canvas.setPointerCapture(event.pointerId);
      canvas.setAttribute("data-dragging", "");
    } else {
      canvas.removeAttribute("data-draggable");
    }
    render();
  });
  canvas.addEventListener("pointermove", (event) => {
    if (drag?.pointer === event.pointerId) {
      move(event);
    } else {
      const layer = hitLayer(point(event));
      canvas.toggleAttribute("data-draggable", !busy && Boolean(layer && !layer.locked));
    }
  });
  canvas.addEventListener("pointerup", (event) => {
    if (drag?.pointer !== event.pointerId) return;
    move(event);
    drag = null;
    canvas.removeAttribute("data-dragging");
    if (draft) save(draft);
  });
  canvas.addEventListener("lostpointercapture", (event) => {
    if (drag?.pointer !== event.pointerId) return;
    drag = draft = null;
    canvas.removeAttribute("data-dragging");
    render();
  });
  canvas.addEventListener("keydown", (event) => {
    const directions = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const direction = directions[event.key];
    const layer = editableLayer();
    if (!direction || !layer) return;
    event.preventDefault();
    const distance = event.shiftKey ? .05 : .01;
    save(updateLayer({ x: clamp(layer.x + distance * direction[0]), y: clamp(layer.y + distance * direction[1]) }));
  });

  selectGroup("basic");
  return {
    paint(nextCloth, work) {
      if (clothId !== work.clothId) {
        clothId = work.clothId;
        drag = draft = null;
        canvas.removeAttribute("data-dragging");
        selected = work.motifs.at(-1)?.id ?? "";
      }
      cloth = nextCloth;
      saved = work.motifs;
      maximum = work.settings.motifLimit;
      if (selected && !items().some((layer) => layer.id === selected)) selected = "";
      render();
    },
    setBusy(nextBusy) {
      busy = nextBusy;
      updateTools();
    },
  };
}
