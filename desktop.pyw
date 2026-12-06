"""Open the local workshop from Windows and keep its Python server up to date."""

import ctypes
import json
import os
import socket
import subprocess
import sys
import time
from ctypes import wintypes
from pathlib import Path
from urllib.error import URLError
from urllib.request import urlopen


ROOT = Path(__file__).resolve().parent
PORT = 8000
URL = f"http://127.0.0.1:{PORT}/"
LOG = ROOT / ".workshop-preview.log"
BACKEND = (ROOT / "server.py", ROOT / "workshop.py")


def preview_ready():
    try:
        with urlopen(URL + "api/site-version", timeout=.5) as response:
            state = json.load(response)
        return state.get("site") == "duntou-blue" and state.get("watched") is True
    except (OSError, URLError, ValueError, AttributeError):
        return False


def port_in_use():
    try:
        with socket.create_connection(("127.0.0.1", PORT), timeout=.5):
            return True
    except OSError:
        return False


def backend_stamp():
    stamp = []
    for path in BACKEND:
        try:
            info = path.stat()
            stamp.append((info.st_mtime_ns, info.st_size))
        except FileNotFoundError:
            stamp.append(None)
    return tuple(stamp)


def stop_worker(worker):
    worker.stdin.close()
    try:
        worker.wait(timeout=6)
    except subprocess.TimeoutExpired:
        worker.kill()
        worker.wait()


def open_workshop():
    for name in ("ProgramFiles", "ProgramFiles(x86)", "LOCALAPPDATA"):
        folder = os.environ.get(name)
        if not folder:
            continue
        chrome = Path(folder) / "Google" / "Chrome" / "Application" / "chrome.exe"
        if chrome.is_file():
            subprocess.Popen([str(chrome), URL])
            return
    os.startfile(URL)


def watch_preview():
    opened = False
    failed = None
    with LOG.open("ab", buffering=0) as log:
        while True:
            stamp = backend_stamp()
            if stamp == failed:
                time.sleep(.45)
                continue
            worker = subprocess.Popen(
                [sys.executable, "-B", str(ROOT / "server.py"), "--port", str(PORT), "--watch-stdin"],
                cwd=ROOT,
                stdin=subprocess.PIPE,
                stdout=log,
                stderr=log,
            )
            changed = False
            try:
                while worker.poll() is None:
                    if backend_stamp() != stamp:
                        changed = True
                        break
                    if not opened and preview_ready():
                        open_workshop()
                        opened = True
                    time.sleep(.4)
            finally:
                stop_worker(worker)
            if not changed:
                if not opened:
                    raise RuntimeError(f"本地工坊未能启动。运行记录保存在\n{LOG}")
                failed = stamp


def main():
    kernel = ctypes.WinDLL("kernel32", use_last_error=True)
    kernel.CreateMutexW.argtypes = (wintypes.LPVOID, wintypes.BOOL, wintypes.LPCWSTR)
    kernel.CreateMutexW.restype = wintypes.HANDLE
    kernel.CloseHandle.argtypes = (wintypes.HANDLE,)
    mutex = kernel.CreateMutexW(None, False, f"Local\\DuntouBluePreview-{PORT}")
    already_open = ctypes.get_last_error() == 183
    if not mutex:
        raise ctypes.WinError()
    try:
        if already_open:
            for _ in range(24):
                if preview_ready():
                    open_workshop()
                    return
                time.sleep(.45)
            raise RuntimeError(f"工坊正在等待本地服务。运行记录保存在\n{LOG}")
        if preview_ready():
            open_workshop()
        elif port_in_use():
            raise RuntimeError(f"本地端口 {PORT} 已有服务在运行。关闭旧服务后再打开桌面入口。")
        else:
            watch_preview()
    finally:
        kernel.CloseHandle(mutex)


if __name__ == "__main__":
    try:
        main()
    except (OSError, RuntimeError) as error:
        ctypes.windll.user32.MessageBoxW(None, str(error), "墩头蓝织染工坊", 0x10)
