#!/usr/bin/env bash
# Installs Sidepad as a user service and a `sidepad` command.
set -euo pipefail
cd "$(dirname "$(readlink -f "$0")")"
mkdir -p ~/.config/systemd/user ~/.local/bin
sed "s|@DIR@|$PWD|" sidepad.service > ~/.config/systemd/user/sidepad.service
ln -sf "$PWD/sidepad.py" ~/.local/bin/sidepad
chmod +x sidepad.py
systemctl --user daemon-reload
systemctl --user enable --now sidepad
systemctl --user restart sidepad
echo "Sidepad is running. On the iPad, open http://$(hostname).local:7340 in Safari."
echo "If the iPad can't connect, open the port: sudo ufw allow from 192.168.0.0/16 to any port 7340 proto tcp"
