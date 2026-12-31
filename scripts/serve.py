#!/usr/bin/env python3
"""Zero-dependency standalone local HTTP server for PSYCH ATLAS.

Usage:
  python3 scripts/serve.py              # serves on http://127.0.0.1:8765
  python3 scripts/serve.py --open       # serves (or reuses running server) and opens browser
  python3 scripts/serve.py --port 8770  # custom port
"""
import argparse
import functools
import http.server
import mimetypes
import os
import socket
import socketserver
import subprocess
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_HOST = "127.0.0.1"
DEFAULT_PORT = 8765

mimetypes.add_type("application/manifest+json", ".webmanifest")
mimetypes.add_type("application/javascript", ".mjs")
mimetypes.add_type("image/svg+xml", ".svg")


class AtlasHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        # Allow Service Worker & fresh reloads on localhost
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def log_message(self, fmt, *args):
        if os.environ.get("PSYCH_ATLAS_VERBOSE"):
            super().log_message(fmt, *args)


class ReusableThreadingTCPServer(socketserver.ThreadingMixIn, http.server.HTTPServer):
    allow_reuse_address = True
    daemon_threads = True


def is_atlas_running(host: str, port: int) -> bool:
    try:
        with urllib.request.urlopen(f"http://{host}:{port}/manifest.webmanifest", timeout=1.2) as r:
            return r.status == 200 and b"PSYCH ATLAS" in r.read(256)
    except Exception:
        return False


def port_in_use(host: str, port: int) -> bool:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.settimeout(0.5)
        return s.connect_ex((host, port)) == 0


def open_url(url: str):
    # Open in user's default browser without blocking
    try:
        subprocess.Popen(["xdg-open", url], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    except FileNotFoundError:
        import webbrowser
        webbrowser.open(url)


def main():
    ap = argparse.ArgumentParser(description="Standalone local server for PSYCH ATLAS")
    ap.add_argument("--host", default=DEFAULT_HOST)
    ap.add_argument("--port", type=int, default=DEFAULT_PORT)
    ap.add_argument("--open", action="store_true", help="Open in default browser")
    ap.add_argument("--daemon", action="store_true", help="Spawn background server if needed, open browser, and exit")
    args = ap.parse_args()

    url = f"http://{args.host}:{args.port}/"

    if is_atlas_running(args.host, args.port):
        print(f"PSYCH ATLAS already running at {url}")
        if args.open or args.daemon:
            open_url(url)
        return

    port = args.port
    while port_in_use(args.host, port):
        port += 1
    url = f"http://{args.host}:{port}/"

    if args.daemon:
        subprocess.Popen(
            [sys.executable, str(Path(__file__).resolve()), "--host", args.host, "--port", str(port)],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            start_new_session=True,
        )
        # Wait briefly until listening
        for _ in range(30):
            if is_atlas_running(args.host, port):
                break
            import time
            time.sleep(0.1)
        open_url(url)
        print(f"PSYCH ATLAS launched in background at {url}")
        return

    handler = functools.partial(AtlasHandler, directory=str(ROOT))
    server = ReusableThreadingTCPServer((args.host, port), handler)
    print(f"PSYCH ATLAS serving {ROOT} at {url} (Ctrl+C to stop)")
    if args.open:
        open_url(url)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopped.")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
