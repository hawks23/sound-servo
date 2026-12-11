// Melody from channel 1 of "Alone - two-motor demo.mid".
constexpr int stepPin = 40;
constexpr int directionPin = 41;
constexpr unsigned long microsPerQuarterNote = 422535;

struct Note {
  unsigned int startEighth;
  unsigned int endEighth;
  unsigned int frequencyHz;
};

// Times are measured in eighth notes from the start. Pitches are one octave lower.
const Note melody[] = {
  {0, 1, 294},
  {2, 3, 294},
  {4, 5, 294},
  {6, 7, 370},
  {7, 8, 392},
  {8, 15, 330},
  {15, 16, 294},
  {16, 17, 370},
  {18, 19, 392},
  {20, 21, 370},
  {22, 23, 294},
  {23, 24, 392},
  {24, 25, 370},
  {26, 27, 370},
  {27, 28, 392},
  {28, 29, 440},
  {29, 30, 392},
  {30, 31, 294},
  {32, 33, 370},
  {34, 35, 370},
  {36, 37, 370},
  {38, 39, 440},
  {39, 40, 294},
  {40, 43, 330},
  {43, 44, 440},
  {45, 46, 440},
  {46, 47, 392},
  {47, 48, 330},
  {48, 49, 370},
  {49, 50, 392},
  {50, 51, 370},
  {51, 52, 392},
  {52, 54, 370},
  {54, 55, 294},
  {56, 57, 370},
  {57, 58, 392},
  {58, 59, 370},
  {59, 60, 392},
  {60, 61, 440},
  {62, 64, 294},
};

void waitForEighth(unsigned long songStart, unsigned int eighth) {
  unsigned long targetMs = (eighth * microsPerQuarterNote + 1000UL) / 2000UL;
  while (millis() - songStart < targetMs) {
    delay(1);
  }
}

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

  Serial.println("Playing Alone melody...");
  unsigned long songStart = millis();
  for (const Note &note : melody) {
    waitForEighth(songStart, note.startEighth);
    tone(stepPin, note.frequencyHz);
    waitForEighth(songStart, note.endEighth);
    noTone(stepPin);
  }
  digitalWrite(stepPin, LOW);
  Serial.println("Done. Send m to play again.");
}
