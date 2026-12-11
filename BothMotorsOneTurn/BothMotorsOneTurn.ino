// Set this to the actual "Pulse/rev" switch setting shared by both drivers.
constexpr int pulsesPerRev = 200;
constexpr int melodyStep = 40, melodyDir = 41;
constexpr int bassStep = 1, bassDir = 2;

void setup() {
  const int pins[] = {melodyStep, melodyDir, bassStep, bassDir};
  for (int pin : pins) {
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

  Serial.println("Starting one turn on both motors.");
  const int rampSteps = pulsesPerRev / 5;
  for (int i = 0; i < pulsesPerRev; ++i) {
    const int ramp = min(rampSteps, min(i, pulsesPerRev - 1 - i));
    // Ramp from 0.5 to 2 revolutions per second, then slow before stopping.
    const int halfPeriodUs = (1000000L - 750000L * ramp / rampSteps) / pulsesPerRev;
    digitalWrite(melodyStep, HIGH);
    digitalWrite(bassStep, HIGH);
    delayMicroseconds(halfPeriodUs);
    digitalWrite(melodyStep, LOW);
    digitalWrite(bassStep, LOW);
    delayMicroseconds(halfPeriodUs);
  }
  Serial.print("Pulses sent to each driver: ");
  Serial.println(pulsesPerRev);
}
