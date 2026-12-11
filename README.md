# Motor Music

## Built for the ATech x SICK Buildathon

I built Motor Music with three teammates at the ATech x SICK Buildathon. Inspired by videos of Formula 1 engines playing music, we turned two stepper motors into an instrument that plays Marshmello’s *Alone*. One motor buzzes the melody while the other plays the bass. An ATech ESP32-S3 board controls the pitch of each motor by changing how often it sends a step pulse.

[Listen to the synthesized preview (WAV)](Alone%20-%20listen%20first.wav) · [Download the two-motor arrangement (MIDI)](Alone%20-%20two-motor%20demo.mid)

## Run the player

You can explore the included 13.5-second arrangement on a laptop before connecting the motors. You’ll need Python 3 and desktop Chrome or Edge. The browser reads the MIDI file locally and handles USB playback directly.

1. Download or clone this project and open a terminal in the folder containing this README.
2. On Windows, run the following command. On macOS or Linux, use `python3` in place of `py`.

   ```powershell
   py MotorMusicSite/serve.py
   ```

3. Keep the terminal open. The server opens a local page and prints its address. If your default browser is different, paste the address into Chrome or Edge.
4. Click **Choose file** and open `Alone - two-motor demo.mid`. The two selectors show which MIDI part feeds each motor. For an audible preview without the hardware, open the WAV linked above.

## Play through the motors

The build uses two bipolar stepper motors, a separate microstep driver for each motor, a suitable DC motor supply, and a USB data cable. With power disconnected, check each driver’s coil connections, current setting, and signal-level compatibility with the controller’s 3.3 V outputs. The driver supplies power to its motor.

| Part | STEP pin in firmware | Direction pin in firmware |
| --- | --- | --- |
| Motor 1 · melody | GPIO 40 | GPIO 41 |
| Motor 2 · bass | GPIO 1 | GPIO 2 |

1. Open [MidiMotorPlayer.ino](MidiMotorPlayer/MidiMotorPlayer.ino) in the Arduino IDE with ESP32 board support installed. Select your ESP32-S3 board and USB port, confirm the pin assignments above match your setup, and upload the sketch.
2. Close the Arduino Serial Monitor to free the USB port. Secure the motors, power their drivers, and click **Connect board** in the browser player. Select the board’s USB port.
3. Load [Both motors - one second.mid](Both%20motors%20-%20one%20second.mid) for a short first test. Loading a MIDI file while connected starts playback automatically.
4. Load the *Alone* demo, choose the melody and bass parts, and press **Replay** to hear the arrangement again. Choose **Off** for either motor to hear the other part on its own. **Stop** ends playback.

## How a note becomes a motor pulse

The browser turns the two MIDI parts into timed pairs of step rates. For example, the USB message `330,110` asks the board for 330 pulses per second on the melody motor and 110 on the bass motor. A zero gives that motor a rest. Each motor has its own timer, so the bass can sustain a note while the melody changes above it. The player can shift a part down by whole octaves to keep it within the firmware’s 440 Hz limit.

## Credits

The demo is based on Marshmello’s *Alone*, using a MIDI arrangement credited in the source filename to Sergio Moy. Thomas Barlow’s [MIDI Stepper Motor Music](https://github.com/barlowtj48/MIDI-Stepper-Motor-Music) was a reference for the build. The browser player uses Carter Thaxton’s MIDI parser under its [included MIT license](MotorMusicSite/dist/vendor/LICENSE.txt).
