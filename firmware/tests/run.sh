#!/usr/bin/env bash
# Builds the motor board sketch on the computer against a small Arduino stand-in
# (Arduino.h here) and checks parsing, the ramp, stops, and the watchdog.
# Needs g++. Does not replace a build with the Arduino IDE for the Nano.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
cp "$here/Arduino.h" "$here/SoftwareSerial.h" "$here/motor_board_test.cpp" "$work/"
cp "$here/../arduino-hm10/arduino-hm10.ino" "$work/sketch.cpp"
g++ -std=c++17 -Wall -Wextra -I"$work" -o "$work/test" "$work/motor_board_test.cpp"
"$work/test"
echo "firmware checks passed"
