// Kevin the Rover — motor board for an Arduino Nano (ATmega328P) and an HM-10
// 2x L9110S modules, 4 independent channels (2 left motors, 2 right motors), 8 control pins.

#include <SoftwareSerial.h>

// HM-10 UART pins (keep D0/D1 free for USB)
const int PIN_BLE_RX = 2;  // Nano receives from HM-10 TX (3.3 V logic is OK)
const int PIN_BLE_TX = 4;  // Nano transmits to HM-10 RX via 1k / 2k voltage divider

// L9110S #1 — Left side (2 separate channels)
const int PIN_LF_A = 5;     // Left front motor, pin A (PWM)
const int PIN_LF_B = 6;     // Left front motor, pin B
const int PIN_LR_A = 3;     // Left rear motor, pin A (PWM)
const int PIN_LR_B = 7;     // Left rear motor, pin B (digital)

// L9110S #2 — Right side (2 separate channels)
const int PIN_RF_A = 9;     // Right front motor, pin A (PWM)
const int PIN_RF_B = 10;    // Right front motor, pin B
const int PIN_RR_A = 11;    // Right rear motor, pin A (PWM)
const int PIN_RR_B = 8;     // Right rear motor, pin B (digital)

// Battery voltage divider on A0 (30k top to V+, 10k bottom to GND).
// 0 until the divider is actually soldered in: an unconnected A0 floats and reads
// a made-up voltage (it drifts from ~9 V down to ~6 V), so no `B` line is sent.
#define BATTERY_DIVIDER_FITTED 0
const int PIN_BATTERY = A0;
const long R_TOP = 30000L;
const long R_BOTTOM = 10000L;
const long ADC_REF_MV = 5000L;

// 1: the left and right sides are wired the other way round (A turns right, D turns
// left, W and S are fine). Swaps the two sides here instead of moving the wires. The
// same fix also covers all four motors reversed with the phone looking backwards.
#define SWAP_SIDES 0

// 1: print every line from the HM-10 and what each motor gets on the USB serial
// (Serial Monitor, 115200). Drive lines come 20 times a second, so only changes print.
#define DEBUG_USB 1

const unsigned long WATCHDOG_MS = 400;
const unsigned long BATTERY_MS = 1000;
const int LINE_MAX = 19;

SoftwareSerial ble(PIN_BLE_RX, PIN_BLE_TX);

char line[LINE_MAX + 1];
uint8_t lineLen = 0;
bool dropLine = false;
unsigned long lastCommandMs = 0;
unsigned long lastBatteryMs = 0;
bool coasting = true;

// Single L9110S channel helper: speed in -100..100
void writeMotor(int pinA, int pinB, int speed) {
  if (speed > 100) speed = 100;
  if (speed < -100) speed = -100;

  if (speed == 0) {
    digitalWrite(pinA, LOW);
    digitalWrite(pinB, LOW);
    return;
  }

  // Only pin A needs PWM: forward is A=PWM, B=LOW; reverse holds B HIGH and inverts
  // the PWM on A (L9110S: A=L,B=H drives backwards, A=H,B=H brakes). That is why the
  // rear channels can use the plain digital pins D7 and D8 for B and still reverse
  // smoothly. PWM on a digital B pin would only switch between stop and full speed.
  if (speed > 0) {
    int pwm = (int)((long)speed * 255L / 100L);
    digitalWrite(pinB, LOW);
    analogWrite(pinA, pwm);
  } else {
    int pwm = (int)((long)(-speed) * 255L / 100L);
    digitalWrite(pinB, HIGH);
    analogWrite(pinA, 255 - pwm);
  }
}

#if DEBUG_USB
int lastLeft = 999;
int lastRight = 999;
#endif

void writeMotors(int left, int right) {
#if SWAP_SIDES
  int swapped = left;
  left = right;
  right = swapped;
#endif
#if DEBUG_USB
  if (left != lastLeft || right != lastRight) {
    lastLeft = left;
    lastRight = right;
    Serial.print(F("motors L="));
    Serial.print(left);
    Serial.print(F(" R="));
    Serial.print(right);
    Serial.print(left > 0 ? F("  left: A=PWM B=LOW (forward)") : left < 0 ? F("  left: A=inv-PWM B=HIGH (reverse)") : F("  left: off"));
    Serial.println(right > 0 ? F("  right: A=PWM B=LOW (forward)") : right < 0 ? F("  right: A=inv-PWM B=HIGH (reverse)") : F("  right: off"));
  }
#endif
  writeMotor(PIN_LF_A, PIN_LF_B, left);
  writeMotor(PIN_LR_A, PIN_LR_B, left);
  writeMotor(PIN_RF_A, PIN_RF_B, right);
  writeMotor(PIN_RR_A, PIN_RR_B, right);
  coasting = (left == 0 && right == 0);
}

bool readNumber(const char*& cursor, int& out) {
  while (*cursor == ' ') cursor++;
  int sign = 1;
  if (*cursor == '-') {
    sign = -1;
    cursor++;
  } else if (*cursor == '+') {
    cursor++;
  }
  if (*cursor < '0' || *cursor > '9') return false;
  long value = 0;
  while (*cursor >= '0' && *cursor <= '9') {
    value = value * 10 + (*cursor - '0');
    if (value > 1000) return false;
    cursor++;
  }
  out = (int)(value * sign);
  return true;
}

bool isStop(const char* text) {
  if (text[0] != 'S') return false;
  const char* cursor = text + 1;
  while (*cursor == ' ') cursor++;
  return *cursor == '\0';
}

bool isDrive(const char* text, int& left, int& right) {
  if (text[0] != 'D') return false;
  const char* cursor = text + 1;
  if (!readNumber(cursor, left)) return false;
  if (!readNumber(cursor, right)) return false;
  while (*cursor == ' ') cursor++;
  return *cursor == '\0';
}

void handleLine(const char* text) {
  if (isStop(text)) {
    writeMotors(0, 0);
    lastCommandMs = millis();
    return;
  }
  int left = 0;
  int right = 0;
  if (!isDrive(text, left, right)) return;
  writeMotors(left, right);
  lastCommandMs = millis();
}

void ingest(char next) {
  if (next == '\r') return;
  if (next != '\n') {
    if (lineLen < LINE_MAX) {
      line[lineLen++] = next;
    } else {
      dropLine = true;
    }
    return;
  }
  line[lineLen] = '\0';
#if DEBUG_USB
  static char lastLine[LINE_MAX + 1] = "";
  if (strcmp(line, lastLine) != 0) {
    strcpy(lastLine, line);
    Serial.print(F("got \""));
    Serial.print(line);
    Serial.println(F("\""));
  }
#endif
  if (!dropLine && lineLen > 0) handleLine(line);
  lineLen = 0;
  dropLine = false;
}

long readBatteryMv() {
  if (R_BOTTOM <= 0) return 0;
  long counts = 0;
  for (int sample = 0; sample < 4; sample++) counts += analogRead(PIN_BATTERY);
  counts /= 4;
  long pinMv = counts * ADC_REF_MV / 1023L;
  long mv = pinMv * (R_TOP + R_BOTTOM) / R_BOTTOM;
  if (mv < 0) return 0;
  if (mv > 999999L) return 999999L;
  return mv;
}

void sendBattery() {
  char report[12];
  snprintf(report, sizeof(report), "B %ld\n", readBatteryMv());
  ble.print(report);
}

void setup() {
  pinMode(PIN_LF_A, OUTPUT);
  pinMode(PIN_LF_B, OUTPUT);
  pinMode(PIN_LR_A, OUTPUT);
  pinMode(PIN_LR_B, OUTPUT);

  pinMode(PIN_RF_A, OUTPUT);
  pinMode(PIN_RF_B, OUTPUT);
  pinMode(PIN_RR_A, OUTPUT);
  pinMode(PIN_RR_B, OUTPUT);

#if DEBUG_USB
  Serial.begin(115200);
  Serial.println(F("Kevin motor board: 4 channels, L9110S x2"));
#endif
  writeMotors(0, 0);
  ble.begin(9600);
  lastCommandMs = millis();
  lastBatteryMs = millis();
}

void loop() {
  while (ble.available() > 0) ingest((char)ble.read());

  if (!coasting && millis() - lastCommandMs > WATCHDOG_MS) {
    writeMotors(0, 0);
  }

  unsigned long now = millis();
#if BATTERY_DIVIDER_FITTED
  if (now - lastBatteryMs >= BATTERY_MS) {
    lastBatteryMs = now;
    sendBattery();
  }
#endif
}