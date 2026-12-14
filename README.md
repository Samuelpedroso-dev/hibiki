# HIBIKI 響

**Hibiki means resonance. Music turned into light you can touch.**

Paste a YouTube link and a quarter of a million particles react to the beat while an AI running inside your browser listens and picks what to draw.

![HIBIKI](assets/preview.jpg)

## What it does

* 262,144 particles simulated entirely on the GPU, with ping pong float textures and a divergence free flow field
* Eight chapters. Four calm forms (sphere, ring spectrum field, galaxy, double helix) and four strange attractors (Aizawa, Lorenz, Thomas, Halvorsen)
* Listens to the whole song before playing it. It finds the tempo, the sections and the repeated choruses, then writes a script so every song gets its own film. Repeated parts return as the same shape, colours shift slightly inside one palette and the strongest parts become euphoric moments with a build up and a release on the beat
* On YouTube the first listen builds the script live and keeps it in the browser, so the next play is fully planned
* Reads 128 frequency bands, kick, snare, hats and an estimate of the voice 60 times per second
* Runs a CLAP audio model in a Web Worker to recognise the mood of the song and pick the palette and the next chapter
* Real lens depth of field, bloom, film grain, shockwaves and a directed camera, all animated with GSAP
* Mouse pushes, swirls, orbits and zooms the cloud
* Works with YouTube, audio files or a microphone, and hides its interface so it can stay open as a living picture

## Run it

Open the published page in Chrome or Edge on a computer. For YouTube, share the current tab when the browser asks and keep tab audio enabled.

Locally

```
python3 -m http.server 8000
```

Then open `http://localhost:8000`.

The AI model is about 160 MB, downloaded on first use and cached by the browser. No audio leaves your computer. The model hears sound, it does not understand lyrics.

## Credits

Animation by [GSAP](https://gsap.com). Inference by [Transformers.js](https://github.com/huggingface/transformers.js) with [CLAP](https://huggingface.co/Xenova/clap-htsat-unfused).

Built by [Samuel Pedroso](https://github.com/Samuelpedroso-dev).
