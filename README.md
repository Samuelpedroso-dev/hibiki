# HIBIKI 響

**Hibiki means resonance. Music turned into light you can touch.**

Paste a YouTube link and 180,000 particles and hundreds of 3D light lines react to the beat while an AI running inside your browser listens and picks what to draw.

![HIBIKI](assets/preview.jpg)

## What it does

* Reads 128 frequency bands, kick, snare, hats and an estimate of the voice 60 times per second
* Flies you through crossing coloured lines, each tied to its own slice of the sound
* Runs a CLAP audio model in a Web Worker to recognize mood, genre and instruments, live and on your own machine
* Turns any of 4,134 vector drawings into a moving 3D point cloud (hearts beat, waves roll, wings flap, flames flicker)
* Morphs between shapes with GSAP and raw WebGL2
* Cinematic finish with bloom, anamorphic streaks, chromatic aberration, film grain, shockwaves and a moving camera
* Mouse pushes, pulls, orbits and zooms the scene
* Works with YouTube, audio files or a microphone
* Hides the interface when idle, so you can leave it open as a living picture

## Run it

Open the published page in Chrome or Edge on a computer. For YouTube, share the current tab when the browser asks and keep tab audio enabled.

Locally

```
python3 -m http.server 8000
```

Then open `http://localhost:8000`.

The AI model is about 160 MB, downloaded on first use and cached by the browser. No audio leaves your computer. The model hears sound, it does not understand lyrics.

## Credits

Drawings from [game-icons.net](https://game-icons.net) by Lorc, Delapouite and contributors, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Animation by [GSAP](https://gsap.com). Inference by [Transformers.js](https://github.com/huggingface/transformers.js) with [CLAP](https://huggingface.co/Xenova/clap-htsat-unfused).

Built by [Samuel Pedroso](https://github.com/Samuelpedroso-dev).
