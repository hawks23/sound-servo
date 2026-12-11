// Send lowercase m to move both motors together once.
constexpr int melodyStep = 40;
constexpr int melodyDirection = 41;
constexpr int bassStep = 1;
constexpr int bassDirection = 2;

void setup() {
  for (int pin : {melodyStep, melodyDirection, bassStep, bassDirection}) {
    pinMode(pin, OUTPUT);
    digitalWrite(pin, LOW);
  }
  Serial.begin(115200);
}

void loop() {
  if (Serial.read() != 'm') {
    delay(1);
    return;
  }

  Serial.println("Testing both motors for one second...");
  for (int step = 0; step < 50; ++step) {
    digitalWrite(melodyStep, HIGH);
    digitalWrite(bassStep, HIGH);
    delay(10);
    digitalWrite(melodyStep, LOW);
    digitalWrite(bassStep, LOW);
    delay(10);
  }
  Serial.println("Done. Send m to repeat.");
}
