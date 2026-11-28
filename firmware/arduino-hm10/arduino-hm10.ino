// Kevin the Rover — motor board for an Arduino Nano (ATmega328P) and an HM-10.
//
// The phone sends one ASCII line at a time, at most 20 bytes, ending in '\n':
//   D <left> <right>   each side -100..100, positive is forward
//   S                  stop
// This sketch answers once a second with:
//   B <millivolts>     motor-pack voltage
// If no complete command arrives for 400 ms, the motors coast.
//
// Wiring (Nano):
//   D2  HM-10 TX. The module drives this at 3.3 V, which a Nano reads as high.
//   D3  HM-10 RX, through a divider. The Nano is 5 V and the HM-10 RX pin is not.
//       Nano D3 ---- 1 kΩ ----+---- HM-10 RX
//                             |
//                           2 kΩ
//                             |
//                            GND
//       That is about 3.3 V when D3 is high. Share GND across the Nano, the
//       HM-10, and the motor driver. Do not feed the motors from the Nano 5 V
//       pin. Many HM-10 breakouts want 5 V on VCC and regulate on the board;
//       use the Nano 3.3 V pin only when the breakout says so.
//   Leave D0 and D1 for the USB serial. The HM-10 stays on SoftwareSerial at
//   9600, which is the module's usual transparent-UART speed. Do not send AT
//   commands from here. A stock module advertises as HMSoft on service FFE0,
//   which is what the phone looks for.
//
//   L298N (MOTOR_DRIVER = DRIVER_L298N). Take the ENA and ENB jumpers off so
//   these pins can PWM the enables:
//     D5 ENA, D8 IN1, D9 IN2     left motor
//     D6 ENB, D10 IN3, D11 IN4   right motor
//   TB6612 (MOTOR_DRIVER = DRIVER_TB6612), same pins plus standby:
//     D5 PWMA, D8 AIN1, D9 AIN2
//     D6 PWMB, D10 BIN1, D11 BIN2
//     D12 STBY, held high while the sketch runs
//   If a wheel runs backward, swap that motor's two direction wires.
//
//   A0  midpoint of the pack divider. Defaults below (30 kΩ top, 10 kΩ bottom)
//   read a pack up to about 16 V without taking A0 above 4 V. The top resistor
//   goes to the pack positive, the bottom resistor goes to GND, A0 goes to the
//   joint. Raise R_TOP before connecting a higher pack. Motor ground and Nano
//   ground must be the same node or the reading is meaningless.

#include <SoftwareSerial.h>

const int DRIVER_L298N = 0;
const int DRIVER_TB6612 = 1;
const int MOTOR_DRIVER = DRIVER_L298N;

const int PIN_BLE_RX = 2;
const int PIN_BLE_TX = 3;

const int PIN_LEFT_PWM = 5;
const int PIN_LEFT_A = 8;
const int PIN_LEFT_B = 9;
const int PIN_RIGHT_PWM = 6;
const int PIN_RIGHT_A = 10;
const int PIN_RIGHT_B = 11;
const int PIN_STBY = 12;

const int PIN_BATTERY = A0;
const long R_TOP = 30000L;
const long R_BOTTOM = 10000L;
const long ADC_REF_MV = 5000L;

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

void writeSide(int pwmPin, int pinA, int pinB, int speed) {
  if (speed > 100) speed = 100;
  if (speed < -100) speed = -100;
  if (speed == 0) {
    digitalWrite(pinA, LOW);
    digitalWrite(pinB, LOW);
    analogWrite(pwmPin, 0);
    return;
  }
  if (speed > 0) {
    digitalWrite(pinA, HIGH);
    digitalWrite(pinB, LOW);
  } else {
    digitalWrite(pinA, LOW);
    digitalWrite(pinB, HIGH);
    speed = -speed;
  }
  analogWrite(pwmPin, (int)((long)speed * 255L / 100L));
}

void writeMotors(int left, int right) {
  writeSide(PIN_LEFT_PWM, PIN_LEFT_A, PIN_LEFT_B, left);
  writeSide(PIN_RIGHT_PWM, PIN_RIGHT_A, PIN_RIGHT_B, right);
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
  pinMode(PIN_LEFT_PWM, OUTPUT);
  pinMode(PIN_LEFT_A, OUTPUT);
  pinMode(PIN_LEFT_B, OUTPUT);
  pinMode(PIN_RIGHT_PWM, OUTPUT);
  pinMode(PIN_RIGHT_A, OUTPUT);
  pinMode(PIN_RIGHT_B, OUTPUT);
  if (MOTOR_DRIVER == DRIVER_TB6612) {
    pinMode(PIN_STBY, OUTPUT);
    digitalWrite(PIN_STBY, HIGH);
  }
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
  if (now - lastBatteryMs >= BATTERY_MS) {
    lastBatteryMs = now;
    sendBattery();
  }
}
