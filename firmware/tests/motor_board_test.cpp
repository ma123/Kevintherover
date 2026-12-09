#include "Arduino.h"
unsigned long fakeMillis = 0;
int pinMode_[32], digital_[32], analog_[32];
// What the Arduino core sets before setup(): phase-correct 8-bit PWM, prescaler 64.
uint8_t TCCR1A = 0x01, TCCR1B = 0x03, TCCR2A = 0x01, TCCR2B = 0x04;
FakeSerial Serial;
#include "sketch.cpp"  // the .ino, copied by run.sh
#include <cassert>
// Duty a channel gets, as signed PWM 0..255: + forward, - reverse.
static int duty(int a, int b) {
  if (digital_[b] == LOW && digital_[a] == LOW) return 0;
  if (digital_[b] == LOW) return analog_[a];
  return -(255 - analog_[a]);
}
static int left() { return duty(PIN_LF_A, PIN_LF_B); }
static int right() { return duty(PIN_RF_A, PIN_RF_B); }
static void feed(const char* text) { ble.in += text; loop(); }
static void at(unsigned long ms) { fakeMillis = ms; loop(); }
int main() {
  setup();
  assert(TCCR1A == 0x01 && TCCR1B == (0x03 | 0x08));   // Timer1: fast PWM 8-bit, /64
  assert(TCCR2A == (0x01 | 0x02) && TCCR2B == 0x04);   // Timer2: fast PWM, /64
  printf("timers: fast PWM /64 on Timer1 and Timer2: ok\n");

  // Start: ramps 10 % per 20 ms, does not jump to full.
  fakeMillis = 1000; feed("D 100 100\n");
  int first = left();
  assert(first == pwmFor(10) && right() == pwmFor(10));
  for (unsigned long t = 1020; t <= 1180; t += 20) { feed("D 100 100\n"); at(t); }
  assert(left() == 255);
  printf("ramp: starts at %d, full after 180 ms: ok\n", first);

  // Slowing down is immediate.
  fakeMillis = 1200; feed("D 30 30\n");
  assert(left() == pwmFor(30));
  // Reversal goes through 0 at once, then ramps the other way.
  fakeMillis = 1210; feed("D -100 -100\n");
  assert(left() == 0);
  at(1230); assert(left() == -pwmFor(10));
  printf("slow down and reversal: ok\n");

  // S stops at once from any speed.
  for (unsigned long t = 1250; t <= 1450; t += 20) { feed("D -100 -100\n"); at(t); }
  assert(left() == -255);
  feed("S\n");
  assert(left() == 0 && right() == 0);
  at(1600); assert(left() == 0);
  printf("stop is immediate: ok\n");

  // Watchdog while a reversal sits at 0: must not start the wheels again.
  fakeMillis = 2000; feed("D 50 50\n");
  for (unsigned long t = 2020; t <= 2080; t += 20) { feed("D 50 50\n"); at(t); }
  fakeMillis = 2090; feed("D -50 -50\n");
  assert(left() == 0);
  for (unsigned long t = 2100; t <= 2480; t += 20) at(t);   // no more commands
  assert(left() < 0);                                       // the new direction ramped up
  at(2491); assert(left() == 0 && right() == 0);            // 400 ms after the last line
  at(2600); assert(left() == 0);
  printf("watchdog during a reversal: ok\n");

  // Watchdog while driving.
  fakeMillis = 3000; feed("D 40 -40\n");
  at(3020); at(3040); at(3060); assert(left() > 0 && right() < 0);
  at(3401); assert(left() == 0 && right() == 0);
  printf("watchdog after 400 ms: ok\n");

  // MIN_PWM spreads 1..100 over MIN_PWM..255.
  assert(pwmFor(1) == MIN_PWM && pwmFor(100) == 255);
  printf("pwm: 1%% -> %d, 50%% -> %d, 100%% -> %d: ok\n", pwmFor(1), pwmFor(50), pwmFor(100));

  // Sides as before (SWAP_SIDES 0): A key gives left back, right forward.
  fakeMillis = 4000; feed("D -50 50\n");
  assert(left() < 0 && right() > 0);
  printf("A key: left back, right forward: ok\n");
  return 0;
}
