# Audio Sources and Design

The game uses local Web Audio synthesis and a CC0 beam sample.

References consulted

- University of Texas at Austin, [Wave dispersion through a Slinky](https://lecturedemos.ph.utexas.edu/demo/149)
- Frank S. Crawford, [Slinky whistlers](https://esp.mit.edu/download/a6655f18-3dbc-4f7c-a0a3-3605953e7c39/M14117_slinky_whistlers.pdf)
- A Sound Effect, "How To Design Supreme Sci-Fi Weapon Sound Effects": https://www.asoundeffect.com/supreme-scifi-weapon-sound-effects/
- Kenney Sci-fi Sounds (CC0), potential future sample source: https://kenney.nl/assets/sci-fi-sounds
- Kenney Impact Sounds (CC0), potential future sample source: https://kenney.nl/assets/impact-sounds

The forward phaser and array use [Laser Beam by frosty ham](https://opengameart.org/content/laser-beam) (CC0). The forward discharge crossfades two copies into 600 ms. Each array discharge lasts 340 ms. The fan, spread, lance and Wayfarer use shorter variations.

Disruptors sweep from 3150 Hz toward 710 Hz. Enemy bolts settle lower, and Borg beams have a pronounced modulated edge. Coincident enemy volleys share a cue. Shield hits use a low, rippling 315–112 Hz sweep and filtered noise. Hull and gate strikes use metallic resonances. Photon launches use the player disruptor pitched down one octave over a 176–72 Hz bass sweep, including during Weapons Overload. Phaser effects share a 6 dB gain reduction. Quantum torpedoes retain the spring latch, descending thrust and charge tone. Torpedo impacts combine filtered noise and a 95–27 Hz sweep.

Below 25% shields a low siren rises on an accelerating curve over 1.12 seconds, repeating every 1.6 seconds. The five-second ambush warning plays six ascending sweeps with a quick reset. The shield alert ducks while the ambush warning is active.

See MUSIC_NOTICE.md. Native music playback has its own volume and does not pass through the Web Audio effects limiter. At 0% music volume, effects remain audible if master Sound is on.

Comm alert: a quiet two-note rising chirp (about 1.2 to 2 kHz, synthesized from sine oscillators) plays when a transmission or message card appears. It is skipped for ship's-log briefings and the opening mission line, and rate-limited to one chirp per 0.4 seconds.

Dialogue is rendered locally with [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) and bundled as mono WAV files in `assets/dialogue`. Recurring characters keep the same voice across their hails and returns. Radio dialogue has a light filter, and Borg transmissions add subtle modulation. In-flight subtitles stay visible for the spoken line. Continue, Skip, and the Sound toggle stop the current clip.
