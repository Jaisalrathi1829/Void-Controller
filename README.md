# Void

**A local control center for Bose headphones and earbuds, on Windows and Android.**
No account, no cloud, no telemetry: Void talks to your headphones over
Bluetooth and nothing else.

[**Download the latest version →**](https://github.com/Jaisalrathi1829/Void-Controller/releases/latest)

| Windows 10 (1809+) / 11 | Android 9+ (arm64) |
| --- | --- |
| `Void_<version>_x64-setup.exe` | `Void-<version>-android-arm64.apk` |

---

## Highlights

- **Noise control**: Quiet, Aware and your custom modes (Immersion and Cinema
  on models that have them), with a noise-cancellation slider for custom
  modes. You can create new custom modes and turn Wind Block on or off.
- **Equalizer**: the headphones' own three-band EQ (bass, mid, treble).
- **Profiles**: save a mode and EQ together and apply both with one tap.
- **Battery**: a single level for headphones, or right, left and case for earbuds.
- **Now playing**: whatever is playing on the PC, with artwork, seeking and
  controls. When the headphones are playing from your phone, you can control
  that too.
- **Two devices at once**: turn multipoint on or off, see which paired devices
  are connected, and rename your headphones.
- **Earbuds**: touch controls, in-ear detection (pause when you take them
  out) and Find my buds.
- **Widgets**: a desktop widget on Windows and a home-screen widget on Android,
  both for modes and EQ.
- **Voice feedback** (optional): spoken confirmations through your headphones
  ("Quiet mode activated."), generated on your device by the Kokoro voice
  model, which is bundled with the app.
- **Your device in light**: a 3D point cloud of your headphones or earbuds.
  The points scatter while Void searches and pull together once it's
  connected. Their colour follows the noise mode, and you can tap them to
  send a ripple.
- Light and dark themes, a system tray icon, start with Windows,
  notifications, and a "disconnected" state that follows the real audio
  connection.

## Supported devices

Void reads the model from the device and shows only what that model can do.

| | Models |
| --- | --- |
| **Tested on hardware** | QuietComfort Headphones (Windows and Android), QuietComfort 35 II (Android) |
| **Supported from protocol documentation** | QuietComfort Ultra Headphones (2nd Gen), QuietComfort Headphones (2nd Gen), QuietComfort 45, QuietComfort 35, QuietComfort Ultra Earbuds (2nd Gen), QuietComfort Earbuds, Ultra Open Earbuds |
| **Recognized** | Every other Bose headphone and earbud: QuietComfort Ultra (1st Gen), QuietComfort Earbuds II, Sport Earbuds and the rest. Void asks the device what it supports when it connects and offers only that. |

The full per-model breakdown is in the [capability matrix](docs/capability-matrix.md).

## What "works" means here

- **A change only counts once the device confirms it.** Every command is read
  back from the headphones. If they don't report the change, Void shows it as
  unconfirmed rather than done.
- **Nothing is guessed.** Features a model doesn't report are hidden, not shown
  as if they work.
- **Tested so far:** the QuietComfort Headphones on Windows 11 and on a
  Samsung Galaxy S24 Ultra, and the QuietComfort 35 II on the phone. Earbud
  features follow the protocol documentation and have not yet been run on
  real earbuds.

## Privacy and safety

- Void makes no network requests at all. Everything runs on your device.
- It never modifies firmware and never sends raw Bluetooth data. Every request
  goes through a fixed, typed set of commands. See [security](docs/security.md).
- Bluetooth addresses never leave the app's native layer. Logs and screenshots
  show a salted hash instead.

## Installing

- **Windows:** run the installer. New versions install over old ones.
- **Android:** open the APK on your phone and allow installing from that
  source when Android asks. New versions install over old ones.

What changed in each version is in the [Releases](https://github.com/Jaisalrathi1829/Void-Controller/releases).

## More

[Android notes](docs/android.md) · [Voice feedback](docs/voice-feedback.md) ·
[Troubleshooting](docs/troubleshooting.md) · [Architecture](docs/architecture.md)

Built with Tauri, Rust and React. The Bose protocol layer is
[bose-bmap](https://github.com/aaronsb/bosectl) (MIT). Credits and licences
for all third-party code are in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

*Void is an independent project. It is not affiliated with or endorsed by Bose.*
