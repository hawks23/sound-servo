// One unloaded motor. Send m in the USB Serial Monitor to run one test.
constexpr int stepPin = 40;
constexpr int directionPin = 41;
constexpr int pulseCount = 50;
constexpr int halfPeriodMs = 10;

void setup() {
  pinMode(stepPin, OUTPUT);
  digitalWrite(stepPin, LOW);
  pinMode(directionPin, OUTPUT);
  digitalWrite(directionPin, LOW);
  Serial.begin(115200);
}

void loop() {
  if (Serial.read() != 'm') {
    delay(1);
    return;
  }

  Serial.println("Sending 50 step pulses...");
  delay(10);
  for (int pulse = 0; pulse < pulseCount; ++pulse) {
    digitalWrite(stepPin, HIGH);
    delay(halfPeriodMs);
    digitalWrite(stepPin, LOW);
    delay(halfPeriodMs);
  }
  Serial.println("Done. Send m to repeat.");
}
