const ASSETS = "/assets/hand-tracking";
const FRAME_INTERVAL = 30;
const TRACK_GAP = 160;
const LOST_HAND_LIMIT = 600;
const FINGERS = [[5, 6, 8], [9, 10, 12], [13, 14, 16], [17, 18, 20]];

export function palmPosition(hand, aspect) {
  if (hand?.length !== 21) return null;
  const wrist = hand[0];
  const distance = (a, b) => Math.hypot((a.x - b.x) * aspect, a.y - b.y);
  const extended = FINGERS.filter(([base, joint, tip]) => {
    const span = distance(hand[base], hand[joint]);
    return distance(hand[tip], wrist) > distance(hand[joint], wrist) + span * .38
      && distance(hand[tip], hand[base]) > span * 1.35;
  });
  if (extended.length < 2) return null;
  const palm = [wrist, hand[5], hand[9], hand[13], hand[17]];
  return {
    x: palm.reduce((total, point) => total + point.x, 0) / palm.length,
    y: palm.reduce((total, point) => total + point.y, 0) / palm.length,
  };
}

const detectors = new Map();

export function loadHandDetector(numHands) {
  if (!detectors.has(numHands)) {
    detectors.set(numHands, import(`${ASSETS}/vision_bundle.mjs`).then(async ({ FilesetResolver, HandLandmarker }) => {
      const files = await FilesetResolver.forVisionTasks(`${ASSETS}/wasm`);
      return HandLandmarker.createFromOptions(files, {
        baseOptions: { modelAssetPath: `${ASSETS}/hand_landmarker.task`, delegate: "CPU" },
        runningMode: "VIDEO",
        numHands,
      });
    }).catch((error) => {
      detectors.delete(numHands);
      throw error;
    }));
  }
  return detectors.get(numHands);
}

export function createDyeGesture() {
  let anchor;
  let previous;
  let expected;

  return {
    reset() {
      anchor = previous = expected = undefined;
    },
    update(hand, action, aspect = 1) {
      const palm = palmPosition(hand, aspect);
      if (!palm || !action) return { palm };
      const direction = action === "dip" ? 1 : -1;
      if (expected !== action) {
        anchor = action === "lift" && previous ? previous : palm;
        expected = action;
      }
      const sideways = Math.abs(palm.x - anchor.x) * aspect > .24;
      const downJump = action === "dip" && previous && palm.y - previous.y > .32;
      if (sideways || downJump || (palm.y - anchor.y) * direction < 0) anchor = palm;
      previous = palm;
      const travel = (palm.y - anchor.y) * direction;
      const distance = action === "dip" ? .14 : .115;
      const movement = Math.min(1, Math.max(0, (travel - .012) / (distance - .012)));
      return { palm, movement };
    },
  };
}

export function createTrackedSoak(start) {
  let lastSeen = start;
  let continuous = true;
  let elapsed = 0;
  return {
    sample(now, found) {
      if (found) {
        const delta = now - lastSeen;
        if (continuous && delta > 0 && delta <= TRACK_GAP) elapsed += delta;
        lastSeen = now;
      }
      continuous = found;
    },
    lost(now) { return now - lastSeen >= LOST_HAND_LIMIT; },
    get elapsed() { return Math.floor(elapsed); },
  };
}

export function createDyeGestures(panel, getAction, onAction, onPosition) {
  const toggle = panel.querySelector("button");
  const status = panel.querySelector("#gesture-status");
  const preview = panel.querySelector("#gesture-preview");
  const video = preview.querySelector("video");
  const cursor = preview.querySelector(".gesture-cursor");
  const steps = panel.querySelectorAll("[data-gesture-action]");
  const movement = createDyeGesture();
  let session = null;
  let water = null;
  let pending = false;
  let active = false;
  let currentPhase = "";
  let busy = false;
  let gestureDip = false;
  let feedback = "";

  function message(text) {
    if (status.textContent !== text) status.textContent = text;
  }

  function paint() {
    toggle.textContent = session ? "关闭摄像头" : "开启摄像头";
    toggle.disabled = !session && currentPhase === "dyed";
    toggle.setAttribute("aria-expanded", String(!preview.hidden));
    if (!session) {
      message(currentPhase === "dyed" ? "浸染已完成，可以去晒场。"
        : feedback || "可选择开启摄像头，也可直接使用操作台。");
    }
  }

  function showStep(action) {
    const selected = action ?? { dipping: "dip", soaking: "lift", lifting: "lift" }[currentPhase];
    for (const step of steps) {
      if (step.dataset.gestureAction === selected) {
        if (!step.hasAttribute("aria-current")) step.setAttribute("aria-current", "step");
      } else {
        step.removeAttribute("aria-current");
      }
    }
  }

  async function submit(action, fields) {
    pending = true;
    try {
      return await onAction(action, fields);
    } finally {
      pending = false;
    }
  }

  function releaseWater(note) {
    if (water && note && !water.release) water.release = note;
    if (!water?.release || water.failed || !gestureDip || busy || pending) return;
    feedback = water.release;
    message(feedback);
    onPosition(0, true);
    const bath = water;
    submit("lift", { gestureSoakMs: bath.clock.elapsed }).then((saved) => {
      if (water === bath && saved) water = null;
      else if (water === bath) bath.failed = true;
    });
  }

  function stop(note = "") {
    const previous = session;
    session = null;
    if (previous) {
      cancelAnimationFrame(previous.frame);
      previous.stream?.getTracks().forEach((track) => track.stop());
    }
    video.pause();
    video.srcObject = null;
    preview.hidden = true;
    cursor.hidden = true;
    movement.reset();
    onPosition(null);
    feedback = note;
    if (water) releaseWater(note ? note + " 已停止计时并提布。" : "已停止手势浸染，正在提布。");
    paint();
  }

  function track(current, detector) {
    let lastFrame = -Infinity;
    let lastVideoTime = -1;
    let wasTracking = false;

    function updatePosition(hand, now) {
      const action = getAction();
      const { palm, movement: travel } = movement.update(hand, action, video.videoWidth / video.videoHeight);
      if (water && !water.release) water.clock.sample(now, Boolean(palm));
      cursor.hidden = !palm;
      if (palm) {
        cursor.style.left = `${100 * (1 - palm.x)}%`;
        cursor.style.top = `${100 * palm.y}%`;
      }
      showStep(action);
      if (pending || water?.release) return;
      if (!action) {
        if (wasTracking) {
          onPosition(null);
          movement.reset();
          wasTracking = false;
        }
        const wait = {
          soaking: "布在染液中，稍后即可上抬提布。",
          oxidizing: "布已出缸，正在氧化变蓝。",
          "invalid-count": "先填写有效的布匹数量，再下压浸布。",
        };
        if (wait[currentPhase]) message(wait[currentPhase]);
        return;
      }
      if (!palm) {
        if (action === "dip" && wasTracking) {
          onPosition(null);
          movement.reset();
          wasTracking = false;
        }
        message(water ? "手掌离开画面，浸染计时已暂停。" : "请将手掌放入画面。");
        return;
      }
      wasTracking = true;
      const atEnd = action === "dip" ? travel >= 1 : travel >= .86;
      if (!atEnd) {
        onPosition(action === "dip" ? travel : 1 - travel);
        message(action === "dip" ? "下压手掌，让布随手入缸。" : "上抬手掌，让布随手出缸。");
        return;
      }
      if (action === "dip") {
        onPosition(1);
        water = { clock: createTrackedSoak(now) };
        message("布已入缸。想结束时直接抬手。");
        submit("dip", { gestureDip: true }).then((saved) => {
          if (!saved) water = null;
          else releaseWater();
        });
      } else if (water) {
        releaseWater("布已出缸，正在氧化变蓝。");
      } else {
        onPosition(0, true);
        submit("lift", {});
      }
    }

    const tick = (now) => {
      if (session !== current) return;
      if (video.readyState >= 2 && video.currentTime !== lastVideoTime && now - lastFrame >= FRAME_INTERVAL) {
        lastFrame = now;
        lastVideoTime = video.currentTime;
        let hand;
        try {
          hand = detector.detectForVideo(video, now).landmarks[0];
        } catch {
          stop("手势识别已中断。可重新开启摄像头，或使用操作台。");
          return;
        }
        updatePosition(hand, now);
      }
      if (water?.release) {
        releaseWater();
      } else if (water?.clock.lost(now)) {
        releaseWater("持续未检测到手掌，已停止计时并提布。");
      }
      if (session === current) current.frame = requestAnimationFrame(tick);
    };
    current.frame = requestAnimationFrame(tick);
  }

  async function start() {
    if (!active || currentPhase === "dyed" || document.hidden) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      feedback = "当前页面无法使用摄像头。仍可使用操作台。";
      paint();
      return;
    }
    const current = { frame: 0 };
    session = current;
    feedback = "";
    paint();
    message("请在浏览器提示中允许使用摄像头。");
    let opened = false;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { width: { ideal: 480 }, height: { ideal: 360 }, facingMode: "user" },
      });
      if (session !== current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      opened = true;
      current.stream = stream;
      for (const track of stream.getVideoTracks()) {
        track.addEventListener("ended", () => {
          if (session === current) stop("摄像头已断开。");
        });
      }
      video.srcObject = stream;
      preview.hidden = false;
      paint();
      message("正在加载手势识别…");
      await video.play();
      if (session !== current) return;
      video.style.aspectRatio = `${video.videoWidth} / ${video.videoHeight}`;
      const detector = await loadHandDetector(1);
      if (session !== current) return;
      message("请将手掌放入画面，上下移动。");
      track(current, detector);
    } catch (error) {
      if (session !== current) return;
      if (opened) stop("手势识别暂时无法启动。可以重试，或使用操作台。");
      else if (error.name === "NotAllowedError") stop("摄像头权限未开启。仍可使用操作台。");
      else stop("摄像头不可用。仍可使用操作台。");
    }
  }

  toggle.addEventListener("click", () => {
    if (session) stop();
    else start();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && session) stop();
  });
  window.addEventListener("pagehide", () => {
    if (session) stop();
  });
  return {
    get soakMs() { return water?.clock.elapsed ?? 0; },
    update(visible, phase, nextBusy, submergedByGesture) {
      if (!visible) feedback = "";
      active = visible;
      currentPhase = phase;
      busy = nextBusy;
      gestureDip = submergedByGesture;
      if (!gestureDip && !pending) water = null;
      panel.hidden = !visible;
      showStep(getAction());
      if (session && (!visible || phase === "dyed")) stop();
      else paint();
    },
  };
}
