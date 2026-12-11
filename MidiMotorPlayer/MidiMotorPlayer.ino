// One USB line supplies both step rates in Hz: melody,bass. Zero means rest.
#include <esp_timer.h>

class Motor {
 public:
  Motor(int step, int direction) : stepPin(step), directionPin(direction) {}

  void begin() {
    pinMode(stepPin, OUTPUT);
    digitalWrite(stepPin, LOW);
    pinMode(directionPin, OUTPUT);
    digitalWrite(directionPin, LOW);
    esp_timer_create_args_t config = {};
    config.callback = pulse;
    config.arg = this;
    config.name = "motor-step";
    ESP_ERROR_CHECK(esp_timer_create(&config, &timer));
  }

  void setRate(unsigned int hz) {
    if (hz == rate) return;  // A change in the other voice leaves this timer alone.
    if (rate) ESP_ERROR_CHECK(esp_timer_stop(timer));
    rate = hz;
    if (rate) ESP_ERROR_CHECK(esp_timer_start_periodic(timer, (1000000UL + hz / 2) / hz));
  }

 private:
  static void pulse(void *context) {
    Motor *motor = static_cast<Motor *>(context);
    digitalWrite(motor->stepPin, HIGH);
    delayMicroseconds(10);
    digitalWrite(motor->stepPin, LOW);
  }

  const int stepPin;
  const int directionPin;
  esp_timer_handle_t timer = nullptr;
  unsigned int rate = 0;
};

Motor melody(40, 41);
Motor bass(1, 2);
unsigned long lastMessage = 0;
constexpr unsigned long timeoutMs = 1500;

bool readRate(const char *&cursor, unsigned int &rate) {
  rate = 0;
  if (*cursor < '0' || *cursor > '9') return false;
  while (*cursor >= '0' && *cursor <= '9') {
    rate = rate * 10 + (*cursor++ - '0');
    if (rate > 440) return false;
  }
  return true;
}

void handleLine(const char *line) {
  if (strcmp(line, "?") == 0) {
    melody.setRate(0);
    bass.setRate(0);
    Serial.println("MIDI-MOTOR-2");
    return;
  }
  unsigned int melodyHz, bassHz;
  if (!readRate(line, melodyHz) || *line++ != ',' || !readRate(line, bassHz) || *line != '\0') return;
  lastMessage = millis();
  melody.setRate(melodyHz);
  bass.setRate(bassHz);
}

void setup() {
  melody.begin();
  bass.begin();
  Serial.begin(115200);
}

void loop() {
  static char line[16];
  static size_t length = 0;
  static bool overflow = false;
  while (Serial.available()) {
    int c = Serial.read();
    if (c == '\n') {
      line[length] = '\0';
      if (!overflow) handleLine(line);
      length = 0;
      overflow = false;
    } else if (c != '\r') {
      if (length < sizeof(line) - 1) line[length++] = c;
      else overflow = true;
    }
  }
  if (millis() - lastMessage >= timeoutMs) {
    melody.setRate(0);
    bass.setRate(0);
  }
  delay(1);
}
