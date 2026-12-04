# Sidepad

Turns an old iPad into a macro pad and widget board for an Omarchy/Hyprland Linux desktop. The laptop runs a small Python server;
the iPad opens a web page in Safari. Nothing is installed on the iPad, and there's no
account or cloud. Tested layout target: iPad Air (1st gen) on iOS 12.5.7.

## Use

1. `./install.sh` (user service `sidepad`, command `~/.local/bin/sidepad`).
2. Allow the port once: `sudo ufw allow from 192.168.0.0/16 to any port 7340 proto tcp`
3. On the iPad (same Wi-Fi), open Safari at `http://<laptop hostname>.local:7340`
   (`install.sh` prints the exact address).
4. A notification on the laptop shows a 6-digit code (or run `sidepad code`). Type it on the iPad.
5. Optional: Share → Add to Home Screen (full screen, own icon), and set
   Auto-Lock to Never so the pad stays on.

`sidepad forget` unpairs every device. Logs: `journalctl --user -u sidepad`.

## Customise

Edit `~/.config/sidepad/config.json` (made from `config.default.json` on first run). It is
reloaded on save; tap Reload in the pad's settings (gear) to see the changes.

Each page has `items`. A button has `id`, `label`, `icon` (built-in name or a short text such
as "1") and a `do`:

| do | what it does |
|---|---|
| `{"builtin": "media.playpause"}` | also `media.next`, `media.prev`, `volume.up`, `volume.down`, `volume.mute`, `mic.mute` |
| `{"cmd": ["omarchy-launch-browser"]}` | runs a program through Hyprland (`uwsm-app`) |
| `{"url": "https://..."}` | opens a link in the default browser |
| `{"workspace": 3}` | switches workspace |
| `{"move_to_workspace": 3}` | sends the focused window there |
| `{"dispatch": "hl.dsp.window.close()"}` | any Hyprland Lua dispatch |

Widgets: `{"widget": "clock" | "nowplaying" | "system" | "weather" | "timer", "w": cols, "h": rows}`.
The grid is 6 columns wide in landscape and 4 in portrait.
Weather uses Open-Meteo (no key): set `"weather": {"lat": .., "lon": .., "name": "..."}`.

Icons: play pause prev next volup voldown mute mic camera lock globe terminal folder code
music tv mail calendar video chat branch send expand float close.

## Security

- LAN clients only (private, loopback or link-local addresses), and only Host names that a LAN
  device would use (`*.local`, an IP, localhost), which stops DNS-rebinding attacks.
- Requests from other websites are refused (Origin check on every POST).
- Every API call needs the pairing token, which the pad keeps in localStorage and sends as a
  header (iOS 12 Safari drops cookies set by fetch; an HttpOnly cookie is still set as a fallback). Codes rotate every
  5 minutes, work once, and lock an address out for 5 minutes after 5 wrong tries. Only
  hashes of the tokens are stored, in `~/.local/state/sidepad/tokens.json`.
- The iPad only sends a button id; the commands stay in the laptop's config.
- `sidepad code` and `forget` only work from the laptop itself.
- Plain HTTP on the LAN: someone sniffing your Wi-Fi could see the token. Fine for home use.

## License

MIT
