#!/bin/sh
# Runs once as root in the guest, to fill the disk image. $1: where build-image.mjs serves this directory
set -eu
VERSION=2.5.7
SHA256=cd52e4949076d4f2c8e5e6c3ea68ecc52a6c64a704b5d1765a3f23126fadabe2
deb=/var/tmp/sparrow.deb

(
  curl -fsSL -o $deb "https://github.com/sparrowwallet/sparrow/releases/download/$VERSION/sparrowwallet_$VERSION-1_arm64.deb"
  echo "$SHA256  $deb" | sha256sum -c -
  # Unpacked, not installed: its postinst wants a desktop environment
  dpkg-deb -x $deb /
  rm $deb
) &
sparrow=$!

apt-get update -qq
DEBIAN_FRONTEND=noninteractive apt-get install -y -qq --no-install-recommends \
  xserver-xorg-core xserver-xorg-video-fbdev xserver-xorg-input-evdev openbox x11-utils \
  libgtk-3-0t64 libxtst6 libxxf86vm1 libgl1 libasound2t64 fonts-dejavu-core >/var/tmp/apt.log 2>&1 \
  || { tail -20 /var/tmp/apt.log; exit 1; }
apt-get clean
wait $sparrow

mkdir -p /opt/trial
curl -fsS -o /opt/trial/start.sh "$1/start.sh"
curl -fsS -o /opt/trial/demo.psbt "$1/demo.psbt"
install -d -o user -g user /home/user/.sparrow /home/user/.sparrow/signet
echo '{"mode":"OFFLINE","qrDensityLevel":"LOW"}' > /home/user/.sparrow/signet/config
chown user:user /home/user/.sparrow/signet/config
sync
