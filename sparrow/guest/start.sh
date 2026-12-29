#!/bin/sh
# Starts X on the page's framebuffer, and Sparrow with the demo PSBT open
export DISPLAY=:0
Xorg :0 -nolisten tcp >/var/tmp/xorg.log 2>&1 &
until xwininfo -root >/dev/null 2>&1; do sleep 0.2; done
runuser -u user -- openbox >/dev/null 2>&1 &
runuser -u user -- env HOME=/home/user /opt/sparrowwallet/bin/Sparrow -n signet /opt/trial/demo.psbt >/var/tmp/sparrow.log 2>&1 &
until xwininfo -root -tree | grep -q "Sparrow - demo.psbt"; do sleep 0.5; done
echo sparrow-ready
wait
