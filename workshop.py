"""Persistent workshop state and transitions for one visitor's cloth."""

import json
import re
import secrets
import sqlite3
from contextlib import closing
from time import time_ns


BLUE_STEPS = ("#768fb2", "#42638c", "#263f68")
LEGACY_DEPTHS = (0.0, 0.38, 0.68, 1.0)
MOTIFS = frozenset((
    "square", "circle", "star", "rounded-square", "plus", "triangle",
    "clover", "daisy", "crescent", "heart", "drop", "diamond",
    "stellar-rings", "petal-rosette", "feather-rays", "firework", "leaf-bloom", "ice-flowers",
))
SETUP = {
    "undyedColor": "#eee1c9",
    "outOfVatColor": "#718854",
    "soakMs": 850,
    "oxidationMs": 3000,
    "maxDips": len(BLUE_STEPS),
    "maxBatchCount": 8,
    "rowCount": 12,
    "motifLimit": 40,
    "dyeCurve": {
        "maxSoakMs": 5500,
        "halfDepthMs": 2100,
        "gainLimit": 0.82,
        "palette": (
            (0.0, "#eee1c9"),
            (0.18, "#b5c7da"),
            *zip(LEGACY_DEPTHS[1:], BLUE_STEPS),
        ),
    },
}


class StateConflict(Exception):
    def __init__(self, message, snapshot):
        super().__init__(message)
        self.snapshot = snapshot


def undyed_batch():
    return {
        "dips": 0,
        "dyeDepth": 0.0,
        "dyeSamples": [],
        "dipStartedAt": 0,
        "liftAfter": 0,
        "gestureDip": False,
        "oxidationUntil": 0,
        "hung": False,
    }


def new_cloth(revision=0):
    return {
        "revision": revision,
        "clothId": secrets.token_hex(6),
        "rows": [],
        "batchCount": 1,
        "motifs": [],
        **undyed_batch(),
    }


def now_ms():
    return time_ns() // 1_000_000


def restore_dye(state):
    """Fill new fields in older SQLite records without changing their existing blue."""
    state.setdefault("dyeDepth", LEGACY_DEPTHS[state["dips"]])
    state.setdefault("dyeSamples", [])
    state.setdefault("dipStartedAt", state["liftAfter"] - SETUP["soakMs"] if state["liftAfter"] else 0)
    state.setdefault("gestureDip", False)
    state.setdefault("batchCount", 1)


def dye_depth(previous_depth, soak_ms):
    curve = SETUP["dyeCurve"]
    duration = min(curve["maxSoakMs"], max(0, soak_ms))
    gain = curve["gainLimit"] * duration / (duration + curve["halfDepthMs"])
    return round(previous_depth + (1 - previous_depth) * gain, 6)


def dye_color(depth):
    palette = SETUP["dyeCurve"]["palette"]
    for (start, first), (end, second) in zip(palette, palette[1:]):
        if depth <= end:
            ratio = (depth - start) / (end - start)
            channels = (
                (int(first[i:i + 2], 16), int(second[i:i + 2], 16)) for i in (1, 3, 5)
            )
            return "#" + "".join(f"{int(a + (b - a) * ratio + 0.5):02x}" for a, b in channels)
    return palette[-1][1]


def snapshot(state, now):
    restore_dye(state)
    state.pop("patternSample", None)
    return {
        **state,
        "motifs": state.get("motifs", []),
        "serverTime": now,
        "settings": SETUP,
        "color": dye_color(state["dyeDepth"]),
    }


def validate_layout(layout):
    if not isinstance(layout, list) or len(layout) > SETUP["motifLimit"]:
        raise ValueError("Invalid motif count")
    seen = set()
    normalized = []
    for layer in layout:
        if not isinstance(layer, dict):
            raise ValueError("Invalid motif layer")
        identifier, motif = layer.get("id"), layer.get("motif")
        if (not isinstance(identifier, str) or not re.fullmatch(r"[0-9a-z-]{1,36}", identifier)
                or identifier in seen or not isinstance(motif, str) or motif not in MOTIFS):
            raise ValueError("Invalid motif identity")
        clean = {"id": identifier, "motif": motif}
        locked = layer.get("locked", False)
        if type(locked) is not bool:
            raise ValueError("Invalid motif lock")
        if locked:
            clean["locked"] = True
        for key, minimum in (("x", 0), ("y", 0), ("size", 0.10)):
            value = layer.get(key)
            if type(value) not in (int, float) or not minimum <= value <= 1:
                raise ValueError("Invalid motif geometry")
            clean[key] = round(value, 4)
        seen.add(identifier)
        normalized.append(clean)
    return normalized


def advance(state, action, yarn, now, *, layout=None, batch_count=None, layer_id=None, locked=None,
            gesture_dip=False, gesture_soak_ms=None):
    if action == "reweave":
        return new_cloth(state["revision"] + 1)

    restore_dye(state)
    finished = len(state["rows"]) == SETUP["rowCount"]
    if action == "weave" and not finished and yarn in ("cotton", "indigo"):
        state["rows"].append(yarn)
    elif action == "reset-dye" and finished and (state["dips"] or state["liftAfter"]):
        state.update(undyed_batch())
    elif (action == "dip" and finished and not state["liftAfter"]
          and state["oxidationUntil"] <= now and state["dips"] < SETUP["maxDips"]):
        if type(gesture_dip) is not bool:
            raise ValueError("Invalid gesture mode")
        if batch_count is not None:
            if type(batch_count) is not int or not 1 <= batch_count <= SETUP["maxBatchCount"]:
                raise StateConflict(f"布匹数量须为 1 至 {SETUP['maxBatchCount']} 之间的整数。", snapshot(state, now))
            if state["dips"] and batch_count != state["batchCount"]:
                raise StateConflict("重新浸染后才可以调整同批布匹的数量。", snapshot(state, now))
            state["batchCount"] = batch_count
        state["dipStartedAt"] = now
        state["liftAfter"] = max(1, now) if gesture_dip else now + SETUP["soakMs"]
        state["gestureDip"] = gesture_dip
        state["hung"] = False
    elif action == "lift" and 0 < state["liftAfter"] <= now:
        duration = max(0, min(SETUP["dyeCurve"]["maxSoakMs"], now - state["dipStartedAt"]))
        if state["gestureDip"]:
            if gesture_soak_ms is not None and (type(gesture_soak_ms) is not int or gesture_soak_ms < 0):
                raise ValueError("Invalid tracked soak time")
            duration = min(duration, gesture_soak_ms or 0)
        state["dipStartedAt"] = 0
        state["liftAfter"] = 0
        state["gestureDip"] = False
        if duration:
            state["dyeDepth"] = dye_depth(state["dyeDepth"], duration)
            state["dips"] += 1
            state["dyeSamples"].append({
                "dip": state["dips"],
                "soakMs": duration,
                "depth": state["dyeDepth"],
            })
            state["oxidationUntil"] = now + SETUP["oxidationMs"]
    elif (action == "hang" and state["dips"] and not state["hung"]
          and not state["liftAfter"] and state["oxidationUntil"] <= now):
        state["hung"] = True
    elif action == "motif-layout" and state["hung"]:
        next_layout = validate_layout(layout)
        before = [layer for layer in state.get("motifs", []) if layer.get("locked")]
        after = [layer for layer in next_layout if layer.get("locked")]
        if before != after:
            raise StateConflict("请先解锁图层，再修改该纹样。", snapshot(state, now))
        state["motifs"] = next_layout
    elif action == "motif-lock" and state["hung"] and type(locked) is bool:
        layer = next((item for item in state.get("motifs", []) if item["id"] == layer_id), None)
        if layer is None:
            raise StateConflict("当前纹样已不存在。", snapshot(state, now))
        if locked:
            layer["locked"] = True
        else:
            layer.pop("locked", None)
    else:
        raise StateConflict("这一步还不能进行，请按当前工序继续。", snapshot(state, now))
    state["revision"] += 1
    return state


class WorkshopStore:
    def __init__(self, database):
        self.database = database
        with closing(sqlite3.connect(database)) as db, db:
            db.execute("CREATE TABLE IF NOT EXISTS cloth (id TEXT PRIMARY KEY, state TEXT NOT NULL)")

    def _load(self, db, session):
        row = db.execute("SELECT state FROM cloth WHERE id = ?", (session,)).fetchone()
        return json.loads(row[0]) if row else None

    def read(self, session):
        with closing(sqlite3.connect(self.database)) as db, db:
            state = self._load(db, session)
            if state is None:
                session = secrets.token_hex(24)
                state = new_cloth()
                db.execute("INSERT INTO cloth VALUES (?, ?)", (session, json.dumps(state)))
        return session, snapshot(state, now_ms())

    def change(self, session, request):
        with closing(sqlite3.connect(self.database)) as db, db:
            db.execute("BEGIN IMMEDIATE")
            state = self._load(db, session)
            if state is None:
                raise ValueError("请先重新打开工作坊。")
            now = now_ms()
            if type(request.get("revision")) is not int or request["revision"] != state["revision"]:
                raise StateConflict("作品已在其他页面更新，当前进度已同步。", snapshot(state, now))
            state = advance(state, request.get("action"), request.get("yarn"), now,
                            layout=request.get("motifs"), batch_count=request.get("batchCount"),
                            layer_id=request.get("layerId"), locked=request.get("locked"),
                            gesture_dip=request.get("gestureDip", False), gesture_soak_ms=request.get("gestureSoakMs"))
            state.pop("patternSample", None)
            db.execute("UPDATE cloth SET state = ? WHERE id = ?", (json.dumps(state), session))
        return snapshot(state, now)
