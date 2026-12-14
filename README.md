# Cardume

**Particles that listen to music and become pictures.**

Paste a YouTube link and 34,000 particles jump to the beat while an AI running inside your browser listens and picks what to draw.

![Cardume](assets/preview.jpg)

## What it does

* Reads bass, mids, highs and beats 60 times per second
* Runs a CLAP audio model in a Web Worker to recognize mood, genre and instruments, live and on your own machine
* Turns any of 4,134 vector drawings into a moving 3D point cloud (hearts beat, waves roll, wings flap, flames flicker)
* Morphs between shapes with GSAP and raw WebGL2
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
