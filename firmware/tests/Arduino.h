// Host stand-in for the Arduino API the motor sketch uses, for firmware/tests/run.sh.

#pragma once
#include <cstdio>
#include <cstring>
#include <cstdint>
#include <string>
#define F(x) (x)
#define OUTPUT 1
#define LOW 0
#define HIGH 1
#define A0 14
typedef bool boolean;
extern unsigned long fakeMillis;
extern uint8_t TCCR1A, TCCR1B, TCCR2A, TCCR2B;
#define _BV(bit) (1 << (bit))
#define WGM10 0
#define WGM12 3
#define WGM20 0
#define WGM21 1
extern int pinMode_[32], digital_[32], analog_[32];
inline unsigned long millis() { return fakeMillis; }
inline void pinMode(int p, int m) { pinMode_[p] = m; }
inline void digitalWrite(int p, int v) { digital_[p] = v; analog_[p] = -1; }
inline void analogWrite(int p, int v) { analog_[p] = v; digital_[p] = -1; }
inline int analogRead(int) { return 0; }
struct FakeSerial {
  std::string in, out;
  void begin(long) {}
  int available() { return (int)in.size(); }
  int read() { int c = (unsigned char)in[0]; in.erase(0, 1); return c; }
  template <class T> void print(T) {}
  template <class T> void println(T) {}
  void print(const char* s) { out += s; }
};
extern FakeSerial Serial;
struct SoftwareSerial : FakeSerial { SoftwareSerial(int, int) {} };
