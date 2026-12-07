// Kevin the Rover — motor test for the Nano with two L9110S (same pins as arduino-hm10).
// Lift the wheels off the table first. Open the Serial Monitor at 115200.
//
// One motor at a time, every phase for 2 s with a pause between:
//   1. forward 100 %   A=HIGH, B=LOW
//   2. reverse 100 %   A=LOW,  B=HIGH   (no PWM: if this does not reverse, it is wiring)
//   3. forward  50 %   A=PWM,  B=LOW
//   4. reverse  50 %   A=inverted PWM, B=HIGH   (what the drive sketch does for S, A, D)
// Write down which phase turns the wrong way or not at all.

struct Motor {
  const char* name;
  int pinA;
  int pinB;
};

const Motor MOTORS[] = {
  {"left front  (A=D5,  B=D6)", 5, 6},
  {"left rear   (A=D3,  B=D7)", 3, 7},
  {"right front (A=D9,  B=D10)", 9, 10},
  {"right rear  (A=D11, B=D8)", 11, 8},
};

const unsigned long PHASE_MS = 2000;
const unsigned long PAUSE_MS = 700;

void off(const Motor& motor) {
  digitalWrite(motor.pinA, LOW);
  digitalWrite(motor.pinB, LOW);
}

void phase(const Motor& motor, const __FlashStringHelper* label, int a, int b, bool pwmA) {
  Serial.print(F("  "));
  Serial.println(label);
  digitalWrite(motor.pinB, b);
  if (pwmA) {
    analogWrite(motor.pinA, a);
  } else {
    digitalWrite(motor.pinA, a);
  }
  delay(PHASE_MS);
  off(motor);
  delay(PAUSE_MS);
}

void setup() {
  Serial.begin(115200);
  for (const Motor& motor : MOTORS) {
    pinMode(motor.pinA, OUTPUT);
    pinMode(motor.pinB, OUTPUT);
    off(motor);
  }
  Serial.println(F("Kevin motor test. Wheels up!"));
  delay(2000);
}

void loop() {
  for (const Motor& motor : MOTORS) {
    Serial.println(motor.name);
    phase(motor, F("1 forward 100%  A=HIGH B=LOW"), HIGH, LOW, false);
    phase(motor, F("2 reverse 100%  A=LOW  B=HIGH"), LOW, HIGH, false);
    phase(motor, F("3 forward 50%   A=PWM 128, B=LOW"), 128, LOW, true);
    phase(motor, F("4 reverse 50%   A=PWM 127 (inverted), B=HIGH"), 127, HIGH, true);
  }
  Serial.println(F("Again in 5 s."));
  delay(5000);
}
