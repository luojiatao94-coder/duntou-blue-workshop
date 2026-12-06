import { loadHandDetector, palmPosition } from "./lift-gesture.js";

const FRAME_INTERVAL = 40;
const TRACK_LOSS = 330;
const HOLD_TIME = 320;
const INSTRUCTIONS = {
  weave: {
    title: "单手织布",
    search: "把一只张开的手放进画面，左手右手都可以。",
    throw: (direction) => `张开手掌，向${direction > 0 ? "右" : "左"}拨梭。`,
    press: "梭子已到位，向下压手掌。",
    confirm: "保持手掌张开，停一小会儿确认这一行。",
    saving: "正在织入这一行。",
  },
  yard: {
    title: "双手晾布",
    search: "把两只张开的手放到画面中央，准备展开蓝布。",
    spread: "双手先稍微靠拢，再向两侧展开蓝布。",
    raise: "保持双手展开，一起上抬，把布挂上竹竿。",
    saving: "正在挂上蓝布。",
  },
};

function unit(value) {
  return Math.max(0, Math.min(1, value));
}

function gap(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function createLoomGesture(direction = 1) {
  let phase = "throw";
  let origin;
  let confirmAt;
  let confirmPalm;
  let pose = { shuttle: 0, press: 0 };

  return (palm, now) => {
    if (!palm) {
      confirmPalm = undefined;
      return;
    }
    origin ??= palm;

    if (phase === "throw") {
      const vertical = Math.abs(palm.y - origin.y);
      const sideways = (palm.x - origin.x) * direction;
      const horizontal = vertical < sideways * .65 + .045;
      pose = { shuttle: horizontal ? unit((sideways - .025) / .135) : 0, press: 0 };
      if (vertical > .14 || sideways < -.05) origin = palm;
      if (pose.shuttle === 1) {
        phase = "press";
        origin = palm;
      }
    } else if (phase === "press") {
      const vertical = palm.y - origin.y;
      const horizontal = Math.abs(palm.x - origin.x);
      if (vertical < -.03 || horizontal > .15) origin = palm;
      pose = { shuttle: 1, press: horizontal <= .15 ? unit((vertical - .018) / .082) : 0 };
      if (pose.press === 1) {
        phase = "confirm";
        confirmAt = now;
        confirmPalm = palm;
      }
    } else {
      if (!confirmPalm || gap(palm, confirmPalm) > .05) {
        confirmAt = now;
        confirmPalm = palm;
      }
      return { phase, pose, commit: now - confirmAt >= HOLD_TIME };
    }
    return { phase, pose };
  };
}

export function createHangGesture() {
  let phase = "spread";
  let baseline;
  let raisedFrom;
  let spreadFrom;

  return (palms) => {
    const hands = [...palms].sort((a, b) => a.x - b.x);
    const span = hands[1].x - hands[0].x;
    if (phase === "raise" && span < Math.max(.24, spreadFrom - .10)) {
      phase = "spread";
      baseline = undefined;
    }
    if (phase === "spread") {
      // Start with hands near each other so resting wide hands cannot hang the cloth.
      if (span <= .5) baseline = Math.min(baseline ?? span, span);
      const spread = baseline === undefined ? 0 : Math.min(unit((span - baseline) / .20), unit((span - .18) / .22));
      if (spread === 1) {
        phase = "raise";
        raisedFrom = hands.map(hand => hand.y);
        spreadFrom = span;
      }
      return { phase, pose: { spread, rise: 0 } };
    }
    const rise = unit(Math.min(...hands.map((hand, index) => raisedFrom[index] - hand.y)) / .13);
    return { phase, pose: { spread: 1, rise }, commit: rise === 1 };
  };
}

export function createProcessGestures(panel, onPose, onCommit, getShuttleDirection) {
  const title = panel.querySelector("h2");
  const button = panel.querySelector("button");
  const preview = panel.querySelector(".gesture-preview");
  const video = preview.querySelector("video");
  const cursors = [...preview.querySelectorAll(".gesture-cursor")];
  const status = panel.querySelector("[role=status]");
  const steps = [...panel.querySelectorAll("[data-process-action]")];
  const sound = panel.querySelector("input");
  const soundChoice = sound.closest("label");
  let mode;
  let session;
  let busy = false;
  let audio;

  function message(text) {
    if (status.textContent !== text) status.textContent = text;
  }

  function showStep(phase) {
    for (const step of steps) {
      if (step.dataset.processAction === phase) {
        if (!step.hasAttribute("aria-current")) step.setAttribute("aria-current", "step");
      } else {
        step.removeAttribute("aria-current");
      }
    }
  }

  function stop(note = "") {
    const previous = session;
    session = undefined;
    if (previous) {
      cancelAnimationFrame(previous.frame);
      previous.stream?.getTracks().forEach(track => track.stop());
      onPose(previous.mode, null);
    }
    video.pause();
    video.srcObject = null;
    preview.hidden = true;
    for (const cursor of cursors) cursor.hidden = true;
    button.textContent = "开启摄像头";
    button.setAttribute("aria-expanded", "false");
    showStep();
    message(note || (mode ? INSTRUCTIONS[mode].search : ""));
  }

  function prepareSound() {
    if (!sound.checked || !window.AudioContext) return;
    try {
      audio ??= new AudioContext();
      audio.resume().catch(() => {});
    } catch {}
  }

  function playShuttle() {
    if (!sound.checked || audio?.state !== "running") return;
    const now = audio.currentTime;
    for (const [frequency, volume, length] of [[260, .16, .078], [710, .055, .037]]) {
      const source = audio.createOscillator();
      const gain = audio.createGain();
      source.type = "triangle";
      source.frequency.setValueAtTime(frequency, now);
      source.frequency.exponentialRampToValueAtTime(frequency * .72, now + length);
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(.001, now + length);
      source.connect(gain).connect(audio.destination);
      source.start(now);
      source.stop(now + length);
    }
  }

  function track(current, detector) {
    const cues = INSTRUCTIONS[current.mode];
    const weaving = current.mode === "weave";
    let shuttleDirection;
    function newGesture() {
      if (!weaving) return createHangGesture();
      shuttleDirection = getShuttleDirection();
      return createLoomGesture(shuttleDirection);
    }
    let gesture = newGesture();
    let lastSeen = -Infinity;
    let lastFrame = -Infinity;
    let lastVideoTime = -1;
    let pending = false;
    let lastPose;

    function clearPose() {
      if (!lastPose) return;
      lastPose = undefined;
      onPose(current.mode, null);
    }

    async function commit() {
      pending = true;
      message(cues.saving);
      try {
        const saved = await onCommit(current.mode);
        if (saved && weaving) playShuttle();
      } finally {
        pending = false;
        gesture = newGesture();
        clearPose();
      }
    }

    function apply(palms, now) {
      cursors.forEach((cursor, index) => {
        const palm = palms[index];
        cursor.hidden = !palm;
        if (palm) {
          cursor.style.left = `${100 * palm.x}%`;
          cursor.style.top = `${100 * palm.y}%`;
        }
      });
      if (pending) return;
      if (busy) {
        gesture = newGesture();
        clearPose();
        return;
      }
      if (now - lastSeen > TRACK_LOSS) {
        gesture = newGesture();
        clearPose();
      } else if (weaving && (!palms.length || now - lastSeen > 140)) {
        gesture(null, now);
      }
      if (palms.length < current.handCount) {
        message(cues.search);
        showStep();
        return;
      }
      lastSeen = now;
      const result = gesture(weaving ? palms[0] : palms, now);
      showStep(result.phase);
      message(result.phase === "throw" ? cues.throw(shuttleDirection) : cues[result.phase]);
      if (!lastPose || Object.entries(result.pose).some(([key, value]) => Math.abs(lastPose[key] - value) > .006)) {
        lastPose = result.pose;
        onPose(current.mode, lastPose);
      }
      if (result.commit) commit();
    }

    const tick = (now) => {
      if (session !== current) return;
      if (video.readyState >= 2 && video.currentTime !== lastVideoTime && now - lastFrame >= FRAME_INTERVAL) {
        lastFrame = now;
        lastVideoTime = video.currentTime;
        let palms;
        try {
          const result = detector.detectForVideo(video, now);
          palms = result.landmarks
            .map(hand => palmPosition(hand, video.videoWidth / video.videoHeight))
            .filter(Boolean)
            .map(({ x, y }) => ({ x: 1 - x, y }));
        } catch {
          stop("手势识别已中断。可以重新开启摄像头，或使用下方按钮。");
          return;
        }
        apply(palms, now);
      } else if (now - lastFrame > TRACK_LOSS && lastPose && !pending) {
        apply([], now);
      }
      if (session === current) current.frame = requestAnimationFrame(tick);
    };
    current.frame = requestAnimationFrame(tick);
  }

  async function start() {
    if (!mode || busy || document.hidden) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      message("当前页面无法使用摄像头，可以使用下方按钮。");
      return;
    }
    if (mode === "weave") prepareSound();
    const current = { mode, frame: 0, handCount: mode === "weave" ? 1 : 2 };
    session = current;
    button.textContent = "关闭摄像头";
    message("请在浏览器提示中允许使用摄像头。");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false, video: { width: { ideal: 520 }, height: { ideal: 390 }, facingMode: "user" },
      });
      if (session !== current) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      current.stream = stream;
      for (const track of stream.getVideoTracks()) {
        track.addEventListener("ended", () => {
          if (session === current) stop("摄像头已断开。可以重新开启，或使用下方按钮。");
        });
      }
      video.srcObject = stream;
      preview.hidden = false;
      button.setAttribute("aria-expanded", "true");
      message(current.handCount === 1 ? "正在加载单手识别…" : "正在加载双手识别…");
      await video.play();
      if (session !== current) return;
      video.style.aspectRatio = `${video.videoWidth} / ${video.videoHeight}`;
      const detector = await loadHandDetector(current.handCount);
      if (session !== current) return;
      message(INSTRUCTIONS[current.mode].search);
      track(current, detector);
    } catch (error) {
      if (session !== current) return;
      const note = error.name === "NotAllowedError" ? "请在浏览器里允许摄像头，或使用下方按钮。"
        : "摄像头或手势识别暂时不可用，可以使用下方按钮。";
      stop(note);
    }
  }

  button.addEventListener("click", () => {
    if (session) stop();
    else start();
  });
  sound.addEventListener("change", () => {
    if (session?.mode === "weave" && sound.checked) prepareSound();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && session) stop();
  });
  window.addEventListener("pagehide", () => { if (session) stop(); });

  return {
    update(next, nextBusy) {
      busy = nextBusy;
      button.disabled = busy && !session;
      if (mode === next) return;
      mode = next;
      panel.hidden = !mode;
      if (session) stop();
      if (!mode) return;
      title.textContent = INSTRUCTIONS[mode].title;
      soundChoice.hidden = mode !== "weave";
      for (const step of steps) step.hidden = !Object.hasOwn(INSTRUCTIONS[mode], step.dataset.processAction);
      message(INSTRUCTIONS[mode].search);
    },
  };
}
