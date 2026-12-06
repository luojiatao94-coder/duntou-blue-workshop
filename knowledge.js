import { cards, sources } from "./knowledge-cards.js";

function shuffle(items) {
  const deck = [...items];
  for (let i = deck.length - 1; i > 0; i--) {
    const other = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[other]] = [deck[other], deck[i]];
  }
  return deck;
}

function paragraph(text) {
  const node = document.createElement("p");
  node.textContent = text;
  return node;
}

export function setupKnowledgeBox(launch, dialog) {
  const query = (selector) => dialog.querySelector(selector);
  const faces = [...dialog.querySelectorAll("[data-face]")];
  const pouch = query("#knowledge-draw");
  const cover = query("#knowledge-flip");
  const page = query("#knowledge-page");
  const headline = query("#knowledge-story-title");
  const navigation = query("#knowledge-navigation");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let deck = [];
  let current;
  let turning;

  function show(view, focus) {
    dialog.dataset.view = view;
    for (const face of faces) face.hidden = face.dataset.face !== view;
    navigation.hidden = view !== "reading";
    dialog.scrollTop = 0;
    focus?.focus({ preventScroll: true });
  }

  function draw() {
    if (!deck.length) {
      deck = shuffle(cards);
      const last = deck.length - 1;
      if (deck[last] === current) [deck[0], deck[last]] = [deck[last], deck[0]];
    }
    current = deck.pop();
    const number = `第 ${current.id} 签`;
    query("#bookmark-number").textContent = number;
    cover.setAttribute("aria-label", `翻看书签，${number}`);
    query("#knowledge-theme").textContent = `${current.topic}  /  ${number}`;
    headline.textContent = current.title;
    query("#knowledge-story").replaceChildren(...current.body.map(paragraph));
    const details = query("#knowledge-details");
    details.replaceChildren(...current.details.map(paragraph));
    details.hidden = !current.details.length;
    const source = query("#knowledge-source");
    source.textContent = "资料来源：";
    for (const part of current.source.split(/(\[\d+\])/)) {
      const reference = part.startsWith("[") && sources[part.slice(1, -1)];
      if (!reference) {
        source.append(part);
        continue;
      }
      const link = document.createElement("a");
      link.href = reference.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = part;
      link.setAttribute("aria-label", reference.title);
      source.append(link);
    }
  }

  async function turn(from, view, focus) {
    if (turning) return;
    if (!motion.matches) {
      const animation = from.animate([
        { transform: "perspective(900px) rotateY(0deg)", opacity: 1 },
        { transform: "perspective(900px) rotateY(84deg)", opacity: .35 },
      ], { duration: 150, easing: "ease-in" });
      turning = animation;
      await animation.finished.catch(() => {});
      if (turning !== animation) return;
      turning = null;
    }
    if (dialog.open) show(view, focus);
  }

  launch.addEventListener("click", () => {
    show("pouch");
    dialog.showModal();
    pouch.focus({ preventScroll: true });
  });
  pouch.addEventListener("click", () => {
    draw();
    show("cover", cover);
  });
  cover.addEventListener("click", () => turn(cover, "reading", headline));
  query("#knowledge-front").addEventListener("click", () => turn(page, "cover", cover));
  query("#knowledge-again").addEventListener("click", () => show("pouch", pouch));
  dialog.addEventListener("close", () => {
    turning?.cancel();
    turning = null;
    query(".knowledge-notes").open = false;
    launch.focus({ preventScroll: true });
  });
}
