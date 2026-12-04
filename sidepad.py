#!/usr/bin/env python3
"""Sidepad: turn an old iPad into a macro pad and widget board for this Linux desktop.

The laptop runs this small server; the iPad opens http://<laptop>.local:7340 in
Safari. Nothing is installed on the iPad. Only the Python standard library is used.

    sidepad.py            run the server
    sidepad.py code       print the current pairing code (asks the running server)
    sidepad.py forget     unpair every device
"""

import hashlib
import hmac
import ipaddress
import json
import os
import re
import secrets
import shlex
import shutil
import subprocess
import sys
import threading
import time
import urllib.parse
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

HERE = os.path.dirname(os.path.abspath(__file__))
WEB = os.path.join(HERE, "web")
PORT = int(os.environ.get("SIDEPAD_PORT", "7340"))
CONFIG_DIR = os.path.expanduser(os.environ.get("SIDEPAD_CONFIG", "~/.config/sidepad"))
STATE_DIR = os.path.expanduser("~/.local/state/sidepad")
CONFIG = os.path.join(CONFIG_DIR, "config.json")
TOKENS = os.path.join(STATE_DIR, "tokens.json")
CODE_LIFE = 300  # a pairing code lasts 5 minutes and works once
COOKIE = "sidepad"

STATIC = {
    "/": ("index.html", "text/html; charset=utf-8"),
    "/app.js": ("app.js", "application/javascript; charset=utf-8"),
    "/app.css": ("app.css", "text/css; charset=utf-8"),
    "/icon.png": ("icon.png", "image/png"),
}


def log(*a):
    print(time.strftime("%H:%M:%S"), *a, flush=True)


# ---- config ---------------------------------------------------------------------------

def load_config():
    if not os.path.exists(CONFIG):
        os.makedirs(CONFIG_DIR, exist_ok=True)
        shutil.copy(os.path.join(HERE, "config.default.json"), CONFIG)
        log("wrote default config to", CONFIG)
    with open(CONFIG) as f:
        return json.load(f)


class Config:
    """Reloads config.json when it changes, so edits show up without a restart."""

    def __init__(self):
        self.mtime = 0
        self.data = {}
        self.lock = threading.Lock()

    def get(self):
        with self.lock:
            try:
                m = os.path.getmtime(CONFIG)
            except OSError:
                m = -1
            if m != self.mtime:
                try:
                    self.data = load_config()
                    self.mtime = os.path.getmtime(CONFIG)
                except (OSError, ValueError) as e:
                    log("config error, keeping the last good one:", e)
            return self.data

    def public(self):
        """Pages for the iPad: labels and layout only, never the commands."""
        c = self.get()
        pages = []
        for p in c.get("pages", []):
            items = []
            for it in p.get("items", []):
                pub = {k: it[k] for k in ("id", "label", "icon", "widget", "w", "h", "color") if k in it}
                if "do" in it:
                    pub["kind"] = "button"
                    b = it["do"].get("builtin", "")
                    if b:
                        pub["builtin"] = b
                items.append(pub)
            pages.append({"name": p.get("name", "Page"), "items": items})
        return {
            "title": c.get("title", "Sidepad"),
            "theme": c.get("theme", "dots"),
            "pages": pages,
            "weather": bool(c.get("weather", {}).get("lat") is not None),
        }

    def action(self, page, item_id):
        for i, p in enumerate(self.get().get("pages", [])):
            if i != page:
                continue
            for it in p.get("items", []):
                if it.get("id") == item_id and "do" in it:
                    return it["do"]
        return None


CFG = Config()


# ---- pairing --------------------------------------------------------------------------

class Pairing:
    def __init__(self):
        self.lock = threading.Lock()
        self.code = ""
        self.made = 0
        self.fails = {}  # ip -> [times]
        self.last_notice = 0
        self.tokens = self._load()

    def _load(self):
        try:
            with open(TOKENS) as f:
                return json.load(f)
        except (OSError, ValueError):
            return {}

    def _save(self):
        os.makedirs(STATE_DIR, exist_ok=True)
        tmp = TOKENS + ".tmp"
        with open(tmp, "w") as f:
            json.dump(self.tokens, f, indent=1)
        os.chmod(tmp, 0o600)
        os.replace(tmp, TOKENS)

    def current(self):
        with self.lock:
            if not self.code or time.time() - self.made > CODE_LIFE:
                self.code = "%06d" % secrets.randbelow(1000000)
                self.made = time.time()
            return self.code, int(CODE_LIFE - (time.time() - self.made))

    def notify(self):
        """Show the code on the laptop when an unpaired device opens the pad."""
        if time.time() - self.last_notice < 30:
            return
        self.last_notice = time.time()
        code, left = self.current()
        run(["notify-send", "-a", "Sidepad", "-u", "critical", "-t", "60000",
             "Sidepad pairing code", "%s %s  (valid %d min)" % (code[:3], code[3:], max(1, left // 60))])

    def try_code(self, ip, code, name):
        with self.lock:
            now = time.time()
            recent = [t for t in self.fails.get(ip, []) if now - t < 300]
            self.fails[ip] = recent
            if len(recent) >= 5:
                return None, "Too many tries. Wait a few minutes."
            valid = self.code and now - self.made <= CODE_LIFE
            if not valid or not hmac.compare_digest(self.code, re.sub(r"\D", "", code or "")):
                recent.append(now)
                return None, "That code didn't match. Check the laptop for the current one."
            self.code = ""  # single use
            token = secrets.token_urlsafe(32)
            self.tokens[hashlib.sha256(token.encode()).hexdigest()] = {
                "name": (name or "iPad")[:60], "ip": ip, "paired": int(now)}
            self._save()
        log("paired", name, "from", ip)
        run(["notify-send", "-a", "Sidepad", "Sidepad", "%s is paired." % (name or "A device")])
        return token, ""

    def check(self, token):
        if not token:
            return False
        return hashlib.sha256(token.encode()).hexdigest() in self.tokens

    def forget(self):
        with self.lock:
            self.tokens = {}
            self._save()


PAIR = Pairing()


# ---- actions --------------------------------------------------------------------------

def run(argv, timeout=5):
    try:
        r = subprocess.run(argv, capture_output=True, text=True, timeout=timeout)
        return r.returncode, r.stdout
    except (OSError, subprocess.TimeoutExpired) as e:
        log("command failed:", argv[0], e)
        return -1, ""


def hypr(lua, legacy=None):
    """Dispatch in Hyprland: Lua form first (0.56+), then the old form."""
    rc, out = run(["hyprctl", "dispatch", lua])
    if (rc != 0 or "ok" not in out) and legacy:
        rc, out = run(["hyprctl", "dispatch"] + legacy)
    return rc == 0


def launch(cmd):
    """Start a program through Hyprland, so it isn't tied to this service."""
    line = cmd if isinstance(cmd, str) else " ".join(shlex.quote(a) for a in cmd)
    line = "uwsm-app -- " + line if shutil.which("uwsm-app") else line
    return hypr("hl.dsp.exec_cmd(%s)" % json.dumps(line), ["exec", line])


def lua_str(s):
    return json.dumps(str(s))


def mpris_players():
    rc, out = run(["busctl", "--user", "list", "--no-legend", "--no-pager"])
    return [l.split()[0] for l in out.splitlines() if l.startswith("org.mpris.MediaPlayer2.")]


def mpris_prop(name, prop):
    rc, out = run(["busctl", "--user", "--json=short", "get-property", name,
                   "/org/mpris/MediaPlayer2", "org.mpris.MediaPlayer2.Player", prop], timeout=2)
    if rc != 0:
        return None
    try:
        return json.loads(out).get("data")
    except ValueError:
        return None


def active_player():
    """The player that is playing, else the last one we used, else any."""
    players = mpris_players()
    if not players:
        return None
    for p in players:
        if mpris_prop(p, "PlaybackStatus") == "Playing":
            MEDIA["last"] = p
            return p
    if MEDIA.get("last") in players:
        return MEDIA["last"]
    return players[0]


MEDIA = {}


def mpris_call(method):
    p = active_player()
    if p:
        run(["busctl", "--user", "call", p, "/org/mpris/MediaPlayer2", "org.mpris.MediaPlayer2.Player", method])


BUILTINS = {
    "media.playpause": lambda: mpris_call("PlayPause"),
    "media.next": lambda: mpris_call("Next"),
    "media.prev": lambda: mpris_call("Previous"),
    "volume.up": lambda: run(["wpctl", "set-volume", "-l", "1.0", "@DEFAULT_AUDIO_SINK@", "5%+"]),
    "volume.down": lambda: run(["wpctl", "set-volume", "@DEFAULT_AUDIO_SINK@", "5%-"]),
    "volume.mute": lambda: run(["wpctl", "set-mute", "@DEFAULT_AUDIO_SINK@", "toggle"]),
    "mic.mute": lambda: run(["wpctl", "set-mute", "@DEFAULT_AUDIO_SOURCE@", "toggle"]),
}


def do_action(act):
    if "builtin" in act:
        f = BUILTINS.get(act["builtin"])
        if not f:
            return False
        f()
        return True
    if "cmd" in act:
        return launch(act["cmd"])
    if "url" in act:
        u = str(act["url"])
        if not re.match(r"^(https?|mailto):", u):
            return False
        return launch(["xdg-open", u])
    if "workspace" in act:
        w = str(act["workspace"])
        return hypr("hl.dsp.focus({ workspace = %s })" % lua_str(w), ["workspace", w])
    if "move_to_workspace" in act:
        w = str(act["move_to_workspace"])
        return hypr("hl.dsp.window.move({ workspace = %s, follow = false })" % lua_str(w), ["movetoworkspacesilent", w])
    if "dispatch" in act:  # raw Hyprland dispatch, for power users
        return hypr(str(act["dispatch"]))
    return False


# ---- live state -----------------------------------------------------------------------

def wp_volume(target):
    rc, out = run(["wpctl", "get-volume", target], timeout=2)
    m = re.search(r"Volume:\s*([\d.]+)", out)
    return {"level": round(float(m.group(1)) * 100) if m else None, "muted": "MUTED" in out}


CPU = {"prev": None}


def cpu_percent():
    with open("/proc/stat") as f:
        parts = [int(x) for x in f.readline().split()[1:]]
    idle, total = parts[3] + parts[4], sum(parts)
    prev, CPU["prev"] = CPU["prev"], (idle, total)
    if not prev or total == prev[1]:
        return None
    return round(100 * (1 - (idle - prev[0]) / (total - prev[1])))


def mem_percent():
    info = {}
    with open("/proc/meminfo") as f:
        for line in f:
            k, v = line.split(":", 1)
            info[k] = int(v.split()[0])
    return round(100 * (1 - info["MemAvailable"] / info["MemTotal"]))


def battery():
    for b in ("BAT0", "BAT1"):
        base = "/sys/class/power_supply/" + b
        try:
            with open(base + "/capacity") as f:
                cap = int(f.read())
            with open(base + "/status") as f:
                st = f.read().strip()
            return {"level": cap, "charging": st in ("Charging", "Full")}
        except OSError:
            continue
    return None


def now_playing():
    p = active_player()
    if not p:
        return None
    meta = mpris_prop(p, "Metadata") or {}
    status = mpris_prop(p, "PlaybackStatus") or ""

    def val(k):
        v = meta.get(k, {})
        v = v.get("data") if isinstance(v, dict) else v
        if isinstance(v, list):
            v = ", ".join(str(x) for x in v)
        return v or ""

    art = val("mpris:artUrl")
    MEDIA["art"] = art
    if art.startswith("file://"):
        art = "/api/art?v=" + hashlib.sha1(art.encode()).hexdigest()[:10]
    elif not art.startswith("http"):
        art = ""
    return {"player": p.split(".")[3] if p.count(".") >= 3 else p, "title": val("xesam:title"),
            "artist": val("xesam:artist"), "album": val("xesam:album"), "art": art,
            "playing": status == "Playing"}


WEATHER = {"at": 0, "data": None}
WMO = {0: "Clear", 1: "Mostly clear", 2: "Partly cloudy", 3: "Cloudy", 45: "Fog", 48: "Fog",
       51: "Drizzle", 53: "Drizzle", 55: "Drizzle", 61: "Rain", 63: "Rain", 65: "Heavy rain",
       71: "Snow", 73: "Snow", 75: "Heavy snow", 80: "Showers", 81: "Showers", 82: "Heavy showers",
       95: "Thunderstorm", 96: "Thunderstorm", 99: "Thunderstorm"}


def weather():
    w = CFG.get().get("weather", {})
    if w.get("lat") is None or w.get("lon") is None:
        return None
    if time.time() - WEATHER["at"] < 900:
        return WEATHER["data"]
    WEATHER["at"] = time.time()
    f = w.get("units", "fahrenheit")
    q = urllib.parse.urlencode({"latitude": w["lat"], "longitude": w["lon"],
                                "current": "temperature_2m,weather_code",
                                "daily": "temperature_2m_max,temperature_2m_min",
                                "temperature_unit": f, "forecast_days": 1, "timezone": "auto"})
    try:
        with urllib.request.urlopen("https://api.open-meteo.com/v1/forecast?" + q, timeout=8) as r:
            d = json.load(r)
        WEATHER["data"] = {
            "place": w.get("name", ""), "temp": round(d["current"]["temperature_2m"]),
            "sky": WMO.get(d["current"]["weather_code"], ""),
            "hi": round(d["daily"]["temperature_2m_max"][0]), "lo": round(d["daily"]["temperature_2m_min"][0]),
            "unit": "°F" if f == "fahrenheit" else "°C"}
    except Exception as e:  # keep the last reading
        log("weather:", e)
        WEATHER["at"] = time.time() - 600  # retry in 5 minutes
    return WEATHER["data"]


def state():
    return {"now": int(time.time() * 1000), "volume": wp_volume("@DEFAULT_AUDIO_SINK@"),
            "mic": wp_volume("@DEFAULT_AUDIO_SOURCE@"), "media": now_playing(),
            "cpu": cpu_percent(), "mem": mem_percent(), "battery": battery(), "weather": weather()}


# ---- HTTP -----------------------------------------------------------------------------

def private_ip(ip):
    try:
        a = ipaddress.ip_address(ip)
    except ValueError:
        return False
    if a.version == 6 and a.ipv4_mapped:
        a = a.ipv4_mapped
    return a.is_private or a.is_loopback or a.is_link_local


HOST_OK = re.compile(r"^(localhost|[a-z0-9-]+\.local|\d{1,3}(\.\d{1,3}){3}|\[[0-9a-f:]+\])(:\d+)?$", re.I)


class Handler(BaseHTTPRequestHandler):
    server_version = "Sidepad"

    def log_message(self, fmt, *args):
        pass

    def ip(self):
        return self.client_address[0]

    def loopback(self):
        try:
            return ipaddress.ip_address(self.ip()).is_loopback
        except ValueError:
            return False

    def token(self):
        # iOS 12 Safari doesn't reliably keep cookies set by fetch, so the pad
        # sends its token in a header (or ?t= for images); the cookie is a fallback.
        t = self.headers.get("X-Sidepad-Token")
        if t:
            return t
        q = urllib.parse.parse_qs(urllib.parse.urlsplit(self.path).query).get("t")
        if q:
            return q[0]
        for part in (self.headers.get("Cookie") or "").split(";"):
            k, _, v = part.strip().partition("=")
            if k == COOKIE:
                return v
        return ""

    def send(self, code, body, ctype="application/json", headers=None):
        if not isinstance(body, bytes):
            body = json.dumps(body).encode()
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        for k, v in (headers or {}).items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)

    def guard(self):
        """LAN only, and only names a LAN device would use (no DNS rebinding)."""
        if not private_ip(self.ip()):
            self.send(403, {"error": "LAN only"})
            return False
        if not HOST_OK.match(self.headers.get("Host", "")):
            self.send(403, {"error": "bad host"})
            return False
        return True

    def body(self):
        n = min(int(self.headers.get("Content-Length") or 0), 4096)
        try:
            return json.loads(self.rfile.read(n) or b"{}")
        except ValueError:
            return {}

    def do_GET(self):
        if not self.guard():
            return
        path = urllib.parse.urlsplit(self.path).path
        if path in STATIC:
            name, ctype = STATIC[path]
            with open(os.path.join(WEB, name), "rb") as f:
                return self.send(200, f.read(), ctype)
        if path == "/api/status":
            paired = PAIR.check(self.token())
            if not paired:
                PAIR.notify()
            return self.send(200, {"paired": paired})
        if path == "/api/code":
            if not self.loopback():
                return self.send(403, {"error": "loopback only"})
            code, left = PAIR.current()
            return self.send(200, {"code": code, "seconds": left})
        if not PAIR.check(self.token()):
            return self.send(401, {"error": "not paired"})
        if path == "/api/config":
            return self.send(200, CFG.public())
        if path == "/api/state":
            return self.send(200, state())
        if path == "/api/art":
            art = MEDIA.get("art", "")
            if art.startswith("file://"):
                p = urllib.parse.unquote(art[7:])
                try:
                    with open(p, "rb") as f:
                        data = f.read(4 << 20)
                    ctype = "image/png" if data[:4] == b"\x89PNG" else "image/jpeg"
                    return self.send(200, data, ctype)
                except OSError:
                    pass
            return self.send(404, {"error": "no art"})
        self.send(404, {"error": "not found"})

    def do_POST(self):
        if not self.guard():
            return
        origin = self.headers.get("Origin")
        if origin and urllib.parse.urlsplit(origin).netloc != self.headers.get("Host"):
            return self.send(403, {"error": "cross-site"})
        path = urllib.parse.urlsplit(self.path).path
        if path == "/api/pair":
            b = self.body()
            token, err = PAIR.try_code(self.ip(), str(b.get("code", "")), str(b.get("name", "")))
            if not token:
                return self.send(403, {"error": err})
            cookie = "%s=%s; Path=/; Max-Age=315360000; HttpOnly; SameSite=Strict" % (COOKIE, token)
            return self.send(200, {"ok": True, "token": token}, headers={"Set-Cookie": cookie})
        if path == "/api/forget":
            if not self.loopback():
                return self.send(403, {"error": "loopback only"})
            PAIR.forget()
            return self.send(200, {"ok": True})
        if not PAIR.check(self.token()):
            return self.send(401, {"error": "not paired"})
        if path == "/api/press":
            b = self.body()
            act = CFG.action(int(b.get("page", -1)), str(b.get("id", "")))
            if act is None:
                return self.send(404, {"error": "no such button"})
            ok = do_action(act)
            return self.send(200 if ok else 500, {"ok": bool(ok)})
        self.send(404, {"error": "not found"})


def client(path, method="GET"):
    req = urllib.request.Request("http://127.0.0.1:%d%s" % (PORT, path), method=method,
                                 headers={"Host": "localhost"})
    with urllib.request.urlopen(req, timeout=5) as r:
        return json.load(r)


def main():
    if len(sys.argv) > 1:
        cmd = sys.argv[1]
        try:
            if cmd == "code":
                d = client("/api/code")
                print("%s %s  (valid %d:%02d)" % (d["code"][:3], d["code"][3:], d["seconds"] // 60, d["seconds"] % 60))
            elif cmd == "forget":
                client("/api/forget", "POST")
                print("Every device is unpaired.")
            else:
                print(__doc__)
                return 2
        except OSError as e:
            print("Sidepad isn't running (%s). Start it: systemctl --user start sidepad" % e)
            return 1
        return 0
    CFG.get()
    srv = ThreadingHTTPServer(("0.0.0.0", PORT), Handler)
    srv.daemon_threads = True
    log("Sidepad on port", PORT, "- open http://%s.local:%d on the iPad" % (os.uname().nodename, PORT))
    srv.serve_forever()


if __name__ == "__main__":
    sys.exit(main())
