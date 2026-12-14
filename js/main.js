import { Engine } from './engine.js?v=5';
import { Cinema } from './fx.js?v=5';
import { Listener } from './audio.js?v=5';
import { LABELS, PALETTES } from './concepts.js?v=5';
import { listen, plan, assign, Recorder } from './plan.js?v=5';

const $ = s => document.querySelector(s);
const gsap = window.gsap;
const small = Math.min(innerWidth, innerHeight) < 700 || (navigator.hardwareConcurrency || 8) <= 4;
const wait = ms => new Promise(r => setTimeout(r, ms));

let engine;
try { engine = new Engine($('#gl'), small ? 256 : 512); }
catch (err) { $('#hint').textContent = 'Este navegador não roda a simulação. Use o Chrome ou o Edge atualizados num computador.'; throw err; }
const cinema = new Cinema(engine);
const ear = new Listener();

// oito capítulos. Quatro formas calmas e quatro atratores caóticos
const CHAPTERS = [
  { key: 0, name: 'Esfera', jp: '球', sub: 'o começo', calm: true, cam: [3.3, 0.12], palette: 'noite' },
  { key: 1, name: 'Aizawa', jp: '渦', sub: 'o redemoinho', calm: false, cam: [3.2, 0.42], palette: 'rosa' },
  { key: 3, name: 'Campo', jp: '波', sub: 'a onda', calm: true, cam: [3.3, 0.8], palette: 'mar' },
  { key: 2, name: 'Lorenz', jp: '蝶', sub: 'a borboleta', calm: false, cam: [3.1, 0.08], palette: 'fogo' },
  { key: 4, name: 'Galáxia', jp: '銀河', sub: 'o rio de prata', calm: true, cam: [3.4, 0.78], palette: 'calmo' },
  { key: 5, name: 'Thomas', jp: '迷', sub: 'o labirinto', calm: false, cam: [3.7, 0.25], palette: 'selva' },
  { key: 6, name: 'Hélice', jp: '螺旋', sub: 'a espiral', calm: true, cam: [3.0, 0.05], palette: 'sacro' },
  { key: 7, name: 'Halvorsen', jp: '嵐', sub: 'a tempestade', calm: false, cam: [3.7, 0.45], palette: 'quente' },
];
CHAPTERS.forEach(() => $('#dots').append(document.createElement('li')));

// cores. Uma paleta por música, com pequenas variações de tom em cada parte
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
function shade([r, g, b], dh, lift) {
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  let h = 0, s = 0;
  if (d) { s = d / (1 - Math.abs(2 * l - 1)); h = (max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4) / 6; }
  h = (h + dh + 1) % 1; const L = Math.min(0.9, l + lift), S = Math.min(1, s * (1 + lift));
  const c = (1 - Math.abs(2 * L - 1)) * S, x = c * (1 - Math.abs((h * 6) % 2 - 1)), m = L - c / 2;
  const [R, G, B] = [[c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x]][Math.floor(h * 6) % 6];
  return [R + m, G + m, B + m];
}
let base = PALETTES.noite, tint = 0, glow = 0;
const colors = base.map(hex);
function applyColors(d = 2.5) { base.forEach((h, i) => { const [r, g, b] = shade(hex(h), tint, glow); gsap.to(colors[i], { 0: r, 1: g, 2: b, duration: d, ease: 'sine.inOut', overwrite: true }); }); }
const paint = p => { base = p; applyColors(3); };

const cam = { yaw: 0.6, pitch: 0.12, dist: 3.3, zoom: 1, dolly: 1, vy: 0, vp: 0, shiftX: 0, shiftY: 0, aperture: 0.55, punch: 0 };
let chapter = 0, since = 0, locked = false, mood = null;

function label(i) {
  const c = CHAPTERS[i], el = $('#chapter');
  el.querySelector('.num').textContent = `${String(i + 1).padStart(2, '0')}  ${String(CHAPTERS.length).padStart(2, '0')}`;
  el.querySelector('.jp').textContent = c.jp;
  el.querySelector('.sub').textContent = c.sub;
  const name = el.querySelector('.name');
  name.replaceChildren(...[...c.name].map(ch => Object.assign(document.createElement('i'), { textContent: ch })));
  gsap.fromTo(name.children, { yPercent: 105, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 1.3, ease: 'expo.out', stagger: 0.045 });
  gsap.fromTo(el.querySelectorAll('.num,.jp,.sub'), { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 1.2, stagger: 0.1, ease: 'power3.out', delay: 0.2 });
  [...$('#dots').children].forEach((d, j) => d.classList.toggle('on', j === i));
}
function go(i, duration = 3.4, show = true) {
  chapter = (i + CHAPTERS.length) % CHAPTERS.length; since = 0;
  const c = CHAPTERS[chapter];
  engine.go(c.key, gsap, duration);
  gsap.to(cam, { dist: c.cam[0], pitch: c.cam[1], duration: Math.max(2.5, duration + 1), ease: 'power2.inOut' });
  gsap.to(cam, { aperture: c.calm ? 0.75 : 0.5, duration: 3 });
  if (!locked) paint(PALETTES[c.palette]);
  if (show) label(chapter);
}
function next() {
  const calm = mood ?? (ear.live ? ear.long < 0.32 : null);
  for (let k = 1; k <= CHAPTERS.length; k++) {
    const j = (chapter + k) % CHAPTERS.length;
    if (calm === null || CHAPTERS[j].calm === calm) return go(j);
  }
}

// anotações da IA
let notes = [];
const svg = $('#notes'), ANCHORS = [[0.5, 0.45, 0.35], [-0.55, -0.15, 0.5], [0.25, -0.55, -0.4]];
function setNotes(list) {
  svg.replaceChildren();
  notes = list.map((text, i) => {
    const line = document.createElementNS(svg.namespaceURI, 'polyline'), dot = document.createElementNS(svg.namespaceURI, 'circle'), t = document.createElementNS(svg.namespaceURI, 'text');
    line.style.stroke = ['#d9a35b', '#57c9d4', '#8f8f9a'][i]; dot.setAttribute('r', 2.5); dot.style.fill = line.style.stroke; t.textContent = text.toUpperCase();
    svg.append(line, dot, t);
    gsap.from([line, dot, t], { opacity: 0, duration: 1.2, delay: i * 0.25 });
    return { line, dot, t };
  });
}
function drawNotes(vp) {
  const w = innerWidth, h = innerHeight;
  notes.forEach(({ line, dot, t }, i) => {
    const [x, y, z] = ANCHORS[i];
    const cx = vp[0] * x + vp[4] * y + vp[8] * z + vp[12], cy = vp[1] * x + vp[5] * y + vp[9] * z + vp[13], cw = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
    const px = (cx / cw * 0.5 + 0.5) * w, py = (0.5 - cy / cw * 0.5) * h;
    const tx = w - Math.max(80, w * 0.12), ty = h * (0.22 + i * 0.08);
    line.setAttribute('points', `${px},${py} ${tx - 110},${ty} ${tx - 10},${ty}`);
    dot.setAttribute('cx', px); dot.setAttribute('cy', py);
    t.setAttribute('x', tx); t.setAttribute('y', ty + 4);
  });
}
const status = s => ($('#status').textContent = s);

// IA. Primeiro ouve trechos da música toda para escolher a paleta, depois segue escutando ao vivo
let worker, aiReady = false, aiBusy = false, session = 0, lastAsk = 0, smooth = LABELS.map(() => 0);
let clipQueue = [], clipScores = [], clipDone = null;
const readyWaiters = [];
function startAI() {
  if (worker) return;
  worker = new Worker('js/ai-worker.js?v=5', { type: 'module' });
  worker.onerror = () => status('a IA não carregou, seguindo só com o som');
  worker.onmessage = ({ data }) => {
    if (data.type === 'progress') { const t = `baixando a IA ${data.mb} de ${data.total} MB`; status(t); prepStep(t, true); }
    else if (data.type === 'ready') { aiReady = true; status('IA escutando'); readyWaiters.splice(0).forEach(f => f()); sendClip(); }
    else if (data.type === 'error') { aiBusy = false; clipQueue = []; clipDone?.(null); status('a IA falhou, seguindo só com o som'); }
    else if (typeof data.id === 'string') { clipScores.push(data.scores); aiBusy = false; sendClip(); }
    else {
      aiBusy = false;
      if (data.id !== session) return;
      smooth = smooth.map((v, i) => v * 0.6 + data.scores[i] * 0.4);
      const top = smooth.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]).slice(0, 3);
      setNotes(top.map(([v, i]) => `${LABELS[i].pt}  ${Math.round(v * 100)}%`));
      if (!locked) { paint(LABELS[top[0][1]].palette); mood = LABELS[top[0][1]].calm; if (!script && CHAPTERS[chapter].calm !== mood && since > 6) next(); }
    }
  };
  worker.postMessage({ type: 'init', prompts: LABELS.map(l => l.en) });
}
function sendClip() {
  if (!aiReady || aiBusy) return;
  if (clipQueue.length) { aiBusy = true; const audio = clipQueue.shift(); worker.postMessage({ type: 'audio', audio, id: 'clip' }, [audio.buffer]); }
  else if (clipScores.length && clipDone) {
    const avg = LABELS.map((_, i) => clipScores.reduce((s, c) => s + c[i], 0) / clipScores.length);
    clipScores = []; const f = clipDone; clipDone = null; f(avg);
  }
}
function songMood(clips) {
  startAI(); clipQueue = clips; clipScores = [];
  const p = new Promise(r => (clipDone = r)); sendClip(); return p;
}
function useMood(scores) {
  if (!scores) return;
  const top = scores.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]).slice(0, 3), best = LABELS[top[0][1]];
  locked = true; mood = best.calm; paint(best.palette);
  smooth = scores.slice();
  setNotes(top.map(([v, i]) => `${LABELS[i].pt}  ${Math.round(v * 100)}%`));
  if (script && script.calm !== best.calm) { assign(script, best.calm); drawTimeline(); }
}
function askAI(t) {
  if (!aiReady || aiBusy || clipQueue.length || !ear.live || t - lastAsk < 4) return;
  const audio = ear.snapshot(); if (!audio) return;
  aiBusy = true; lastAsk = t;
  worker.postMessage({ type: 'audio', audio, id: session }, [audio.buffer]);
}

// roteiro. Cada parte da música ganha um capítulo, um tom e um nível de euforia
let script = null, rec = null, livePlan = null, secAhead = -1, secNow = -1, lastBeat = -1, beatPulse = 0, clearNext = false, replanAt = 0;
const dir = { tension: 0, eu: 0 };
const LEAD = 1.8;
const sectionAt = t => script ? script.sections.findIndex(s => t >= s.start && t < s.end) : -1;
function resetDirector() { secAhead = secNow = lastBeat = -1; dir.tension = 0; }
function impact(s, prev) {
  label(chapter);
  const jump = prev ? s.energy - prev.energy : 0;
  if (s.euphoric || jump > 0.25) {
    cinema.shock(0.5, 0.5, 1 + jump); mouse.kick = 1; clearNext = true;
    gsap.to(cam, { yaw: cam.yaw + (Math.random() < 0.5 ? -1 : 1) * (0.8 + Math.random() * 0.6), duration: 1.7, ease: 'expo.out' });
    gsap.fromTo(cam, { dolly: 1.4 }, { dolly: 1, duration: 2.2, ease: 'expo.out' });
  } else if (jump < -0.2) gsap.fromTo(cam, { dolly: 0.82 }, { dolly: 1, duration: 8, ease: 'sine.out' });
}
function onBeat(b, s) {
  beatPulse = s.euphoric ? 1 : 0.25 + s.energy * 0.35;
  // cortes secos no primeiro tempo a cada dois compassos durante a euforia
  if (s.euphoric && b % 8 === 0) {
    cam.yaw += (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 0.9);
    cam.pitch = Math.max(-0.6, Math.min(1.1, cam.pitch + (Math.random() - 0.5) * 0.6));
    clearNext = true;
  }
}
function direct(t) {
  if (t == null || !script) return false;
  const ah = sectionAt(t + LEAD);
  if (ah >= 0 && ah !== secAhead) {
    secAhead = ah; const s = script.sections[ah];
    if (CHAPTERS[s.chapter] && s.chapter !== chapter) go(s.chapter, LEAD + 0.4, false); else chapter = s.chapter;
    tint = s.tint; glow = s.euphoric ? 0.1 : 0; applyColors(LEAD);
  }
  const now = sectionAt(t);
  playhead(t);
  if (now < 0) return false;
  if (now !== secNow) { const prev = script.sections[secNow]; secNow = now; impact(script.sections[now], prev); }
  const s = script.sections[now], k = (t - s.start) / (s.end - s.start);
  dir.tension += ((s.build ? Math.pow(Math.max(0, k - 0.3) / 0.7, 2) : 0) - dir.tension) * 0.05;
  dir.eu += ((s.euphoric ? 1 : s.energy * 0.35) - dir.eu) * 0.04;
  if (script.period) { const b = Math.floor((t - script.beat0) / script.period); if (b !== lastBeat && b >= 0) { lastBeat = b; onBeat(b, s); } }
  return true;
}
// sem roteiro (primeira vez no YouTube) reconhece partes que já tocaram
function liveNext(t) {
  if (rec && livePlan) {
    const v = rec.recent(t, 4);
    if (v) {
      const z = v.map((x, d) => (x - livePlan.mu[d]) / livePlan.sd[d]);
      let best = null, bd = 0.6;
      for (const s of livePlan.sections.slice(0, -1)) { const d = Math.sqrt(s.vec.reduce((a, x, i) => a + (x - z[i]) ** 2, 0) / z.length); if (d < bd) { bd = d; best = s; } }
      if (best && best.chapter !== chapter) return go(best.chapter);
    }
  }
  next();
}
function drawTimeline() {
  const sc = script || livePlan, tl = $('#timeline');
  const total = script ? script.dur : (player?.getDuration?.() || livePlan?.dur || 1);
  tl.hidden = !sc;
  if (!sc) return;
  tl.querySelector('.segs').replaceChildren(...sc.sections.map(s => {
    const d = document.createElement('div');
    d.style.width = `${(s.end - s.start) / total * 100}%`;
    d.style.opacity = 0.18 + s.energy * 0.7;
    d.className = s.euphoric ? 'eu' : s.build ? 'build' : '';
    d.title = `${CHAPTERS[s.chapter].name}`;
    return d;
  }));
  tl.dataset.total = total;
}
function playhead(t) { const tl = $('#timeline'); if (!tl.hidden) tl.querySelector('.head').style.left = `${Math.min(100, t / tl.dataset.total * 100)}%`; }
const store = {
  get: id => { try { return JSON.parse(localStorage.getItem('hibiki:' + id)); } catch { return null; } },
  set: (id, v) => { try { localStorage.setItem('hibiki:' + id, JSON.stringify(v)); } catch {} },
};
function saveRecording() {
  if (!rec) return;
  const p = plan(rec.song(), mood ?? false);
  if (p && p.dur > 45) store.set(rec.id, { ...p, partial: true, mood: smooth });
}

// primeira escuta completa de um arquivo
const prep = $('#prep');
function prepStep(text, keep) { if (!prep.hidden && (!keep || prep.dataset.ai)) prep.querySelector('.step').textContent = text; }
function prepBar(p) { prep.querySelector('.meter i').style.transform = `scaleX(${p})`; }
async function prepare(file) {
  prep.hidden = false; prep.querySelector('.stats').replaceChildren(); prepBar(0); delete prep.dataset.ai;
  gsap.fromTo(prep.children, { opacity: 0, y: 14 }, { opacity: 1, y: 0, stagger: 0.08, duration: 0.9, ease: 'power3.out' });
  startAI();
  prepStep('lendo o arquivo');
  await ear.init();
  const buf = await ear.ctx.decodeAudioData(await file.arrayBuffer());
  prepStep('ouvindo cada segundo e medindo o pulso');
  const song = await listen(buf, prepBar);
  prepStep('encontrando as partes e os refrões');
  const sc = plan(song) || { sections: [{ start: 0, end: song.dur, energy: 0.5, cluster: 0, chapter: 0, tint: 0, vec: [] }], dur: song.dur, period: 0, beat0: 0, bpm: song.bpm };
  prepBar(1);
  // a IA ouve três trechos que representam a música
  prepStep('a IA está ouvindo o clima da música'); prep.dataset.ai = 1;
  const x = buf.getChannelData(0), sr = buf.sampleRate, clip = t => x.slice(Math.max(0, Math.floor((t - 3.5) * sr)), Math.floor((t + 3.5) * sr));
  const loudest = sc.sections.reduce((a, b) => (b.energy > a.energy ? b : a));
  const times = [(loudest.start + loudest.end) / 2, song.dur * 0.2, song.dur * 0.6];
  const result = await Promise.race([songMood(times.map(clip)), wait(aiReady ? 30000 : 9000).then(() => 'late')]);
  if (result === 'late') { clipDone = s => useMood(s); prepStep('a IA ainda está carregando, as cores chegam durante a música'); }
  else useMood(result);
  if (result !== 'late') assign(sc, mood ?? false);
  const stats = [[sc.bpm || '?', 'batidas por minuto'], [sc.sections.length, 'partes'], [sc.sections.filter(s => s.euphoric).length, 'momentos de euforia']];
  prep.querySelector('.stats').replaceChildren(...stats.map(([n, l]) => { const d = document.createElement('div'); d.innerHTML = `<b>${n}</b><span>${l}</span>`; return d; }));
  gsap.from(prep.querySelectorAll('.stats div'), { opacity: 0, y: 16, stagger: 0.12, duration: 1, ease: 'expo.out' });
  prepStep('roteiro pronto');
  await wait(2600);
  await gsap.to(prep, { opacity: 0, duration: 0.8 });
  prep.hidden = true; prep.style.opacity = '';
  return sc;
}

// letreiro de abertura
function titleCard(title, artist) {
  const card = $('#card'), h = card.querySelector('h2'), p = card.querySelector('p');
  if (!title) return;
  h.replaceChildren(...title.slice(0, 60).split(' ').map(word => {
    const w = document.createElement('span'); w.className = 'word';
    for (const ch of word) w.append(Object.assign(document.createElement('i'), { textContent: ch }));
    return w;
  }));
  p.textContent = artist || '';
  gsap.killTweensOf([card, p, h, ...h.querySelectorAll('i')]);
  gsap.timeline()
    .set(card, { opacity: 1, filter: 'blur(0px)' })
    .fromTo(h.querySelectorAll('i'), { yPercent: 110, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 1.1, ease: 'expo.out', stagger: 0.03 })
    .fromTo(p, { opacity: 0, letterSpacing: '1em' }, { opacity: 0.7, letterSpacing: '.42em', duration: 1.6, ease: 'power3.out' }, '-=.9')
    .fromTo(h, { scale: 1 }, { scale: 1.06, duration: 5, ease: 'none' }, 0)
    .to(card, { opacity: 0, filter: 'blur(16px)', duration: 1, ease: 'power2.in' }, 4);
}

let source = '', paused = false, videoOn = false, player, videoId, ytT = 0;
function newSong(title, artist, sc = null) {
  saveRecording();
  session++; setNotes([]); ear.clear(); resetDirector();
  if (!sc) { locked = false; mood = null; smooth = LABELS.map(() => 0); }
  script = sc; rec = null; livePlan = null; tint = 0; glow = 0; applyColors(1);
  drawTimeline();
  cinema.shock(0.5, 0.5, 0.8);
  gsap.fromTo(cam, { zoom: 0.35 }, { zoom: 1, duration: 4, ease: 'expo.out' });
  titleCard(title, artist);
  if (!sc) go(0);
}
function songTime(dt) {
  if (source === 'file') return $('#audio').currentTime;
  if (source === 'yt' && player?.getCurrentTime) {
    const r = player.getCurrentTime();
    if (!paused) ytT += dt;
    if (paused || Math.abs(ytT - r) > 0.35) ytT = r;
    return ytT;
  }
  return null;
}
function playing() {
  gsap.to('#hero', { opacity: 0, y: 30, duration: 0.7, onComplete: () => { $('#hero').style.display = 'none'; sync(); } });
  gsap.to('#chapter', { opacity: 1, duration: 1, delay: 0.4 });
  gsap.to(cam, { shiftX: 0, shiftY: 0, duration: 2.6, ease: 'power3.inOut' });
  if (ear.live) startAI();
  wake();
}
function home() {
  saveRecording();
  silenceVideo(); $('#audio').pause(); ear.stop(); session++; setNotes([]); locked = false; mood = null;
  script = null; rec = null; livePlan = null; drawTimeline(); tint = glow = 0;
  const hero = $('#hero'); hero.style.display = '';
  source = ''; paused = false; sync(); status('');
  gsap.killTweensOf(hero); gsap.to(hero, { opacity: 1, y: 0, duration: 0.6 });
  gsap.to('#chapter', { opacity: 0, duration: 0.4 });
  go(0); layout(1.4); wake();
}
function sync() {
  $('#player').classList.toggle('off', !(source === 'yt' && videoOn));
  $('#btnVideo').hidden = source !== 'yt';
  $('#btnVideo').textContent = videoOn ? 'Ocultar vídeo' : 'Mostrar vídeo';
  $('#btnPause').hidden = !(source === 'yt' || source === 'file');
  $('#btnPause').textContent = paused ? 'Continuar' : 'Pausar';
  $('#btnHome').hidden = !source;
}
function togglePause() {
  if (source === 'yt') paused ? player.playVideo() : player.pauseVideo();
  else if (source === 'file') paused ? $('#audio').play() : $('#audio').pause();
  else return;
  paused = !paused; sync();
}
function silenceVideo() { player?.pauseVideo?.(); videoId = null; }
function youtubeId(v) {
  v = v.trim();
  if (/^[\w-]{11}$/.test(v)) return v;
  try {
    const u = new URL(/^https?:/.test(v) ? v : 'https://' + v);
    if (u.hostname === 'youtu.be') return u.pathname.slice(1, 12);
    if (/(^|\.)youtube(-nocookie)?\.com$/.test(u.hostname)) return u.searchParams.get('v') || u.pathname.match(/\/(shorts|live|embed)\/([\w-]{11})/)?.[2];
  } catch {}
  return null;
}
function startVideoSong(d) {
  const saved = store.get(d.video_id);
  if (saved?.sections?.length) {
    if (saved.mood) { useMood(saved.mood); }
    newSong(d.title, d.author, saved);
    status(saved.partial ? 'roteiro da escuta anterior' : 'roteiro salvo');
    if (saved.partial && (player.getDuration?.() || 0) > saved.dur + 20) rec = new Recorder(d.video_id);
  } else {
    newSong(d.title, d.author);
    rec = new Recorder(d.video_id);
    status('primeira escuta, montando o roteiro enquanto toca');
  }
}
function loadVideo(id) {
  if (player) return player.loadVideoById(id);
  player = new YT.Player('yt', {
    videoId: id, playerVars: { autoplay: 1, playsinline: 1 },
    events: {
      onStateChange: e => {
        const d = e.target.getVideoData();
        if (e.data === YT.PlayerState.PLAYING || e.data === YT.PlayerState.PAUSED) { paused = e.data === YT.PlayerState.PAUSED; sync(); }
        if (e.data === YT.PlayerState.ENDED) saveRecording();
        if (e.data === YT.PlayerState.PLAYING && d.video_id !== videoId) { videoId = d.video_id; startVideoSong(d); }
      },
      onError: () => status('esse vídeo não permite tocar fora do YouTube'),
    },
  });
}
$('#form').onsubmit = async e => {
  e.preventDefault();
  const id = youtubeId($('#url').value);
  if (!id) return status('não reconheci esse link do YouTube');
  if (!window.YT?.Player) return status('o player do YouTube ainda não carregou');
  $('#audio').pause();
  if (!ear.stream?.getVideoTracks().length) {
    try { await ear.useStream(await ear.askTab()); ear.stream.getAudioTracks()[0].onended = () => { ear.stop(); status('escuta desligada'); }; }
    catch { ear.stop(); status('sem a escuta da aba o ritmo é imaginário'); }
  }
  videoId = null; source = 'yt'; paused = false; playing(); loadVideo(id); sync();
};
$('#file').onchange = async e => {
  const file = e.target.files[0]; if (!file) return;
  e.target.value = '';
  saveRecording(); silenceVideo(); $('#audio').pause(); ear.stop(); source = ''; script = null; rec = null; sync();
  gsap.to('#hero', { opacity: 0, y: 30, duration: 0.6, onComplete: () => ($('#hero').style.display = 'none') });
  gsap.to(cam, { shiftX: 0, shiftY: 0, duration: 2.6, ease: 'power3.inOut' });
  let sc;
  try { sc = await prepare(file); }
  catch (err) { console.error(err); prep.hidden = true; status('não consegui ler esse arquivo'); home(); return; }
  const el = $('#audio'); el.src = URL.createObjectURL(file);
  await ear.useElement(el);
  source = 'file'; paused = false; playing(); sync();
  newSong(file.name.replace(/\.\w+$/, '').replace(/[_-]+/g, ' '), '', sc);
  status(`roteiro de ${sc.sections.length} partes`);
  await el.play();
};
$('#audio').onended = () => { if (source === 'file') { paused = true; sync(); status('fim'); } };
$('#btnMic').onclick = async () => {
  try { silenceVideo(); $('#audio').pause(); await ear.useStream(await ear.askMic()); source = 'mic'; playing(); sync(); newSong('', ''); }
  catch { status('não consegui usar o microfone'); }
};
$('#btnDemo').onclick = () => { saveRecording(); silenceVideo(); $('#audio').pause(); ear.stop(); script = null; rec = null; drawTimeline(); source = 'demo'; playing(); sync(); go(chapter + 1); };
$('#btnPause').onclick = togglePause;
$('#btnVideo').onclick = () => { videoOn = !videoOn; sync(); };
$('#btnHome').onclick = home;
$('#btnEnter').onclick = () => { home(); $('#url').focus(); };
$('#btnMethod').onclick = () => $('#method').showModal();
$('#btnCinema').onclick = () => {
  const on = document.body.classList.toggle('cinema'); $('#btnCinema').setAttribute('aria-pressed', on);
  gsap.to('.bar', { scaleY: on ? 1 : 0, duration: 1.2, ease: 'power4.inOut' });
};
const full = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
$('#btnFull').onclick = full;
addEventListener('pagehide', saveRecording);

let idleTimer;
function wake() {
  document.body.classList.remove('idle'); clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    if ($('#hero').style.display === 'none' && !$('#method').open && !document.activeElement?.matches('input')) document.body.classList.add('idle');
    else wake();
  }, 4000);
}

// mouse
const mouse = { nx: 0, ny: 0, power: 0, down: false, moved: 0, px: 0, py: 0, kick: 0 };
addEventListener('pointermove', e => {
  const nx = e.clientX / innerWidth * 2 - 1, ny = 1 - e.clientY / innerHeight * 2;
  const sp = Math.hypot(nx - mouse.nx, ny - mouse.ny);
  mouse.nx = nx; mouse.ny = ny;
  if (e.target.id === 'gl') mouse.power = Math.min(1, mouse.power + sp * 6);
  if (mouse.down) {
    mouse.moved += Math.abs(e.clientX - mouse.px) + Math.abs(e.clientY - mouse.py);
    cam.vy -= (e.clientX - mouse.px) * 0.0012; cam.vp += (e.clientY - mouse.py) * 0.0009;
  }
  mouse.px = e.clientX; mouse.py = e.clientY; wake();
});
const gl = $('#gl');
gl.addEventListener('pointerdown', e => { mouse.down = true; mouse.moved = 0; mouse.px = e.clientX; mouse.py = e.clientY; gl.setPointerCapture(e.pointerId); });
gl.addEventListener('pointerup', e => {
  if (mouse.down && mouse.moved < 6) { cinema.shock(e.clientX / innerWidth, 1 - e.clientY / innerHeight, 1); mouse.kick = 1; }
  mouse.down = false;
});
gl.addEventListener('pointercancel', () => (mouse.down = false));
gl.addEventListener('wheel', e => { e.preventDefault(); cam.zoom = Math.min(2.4, Math.max(0.5, cam.zoom * Math.exp(-e.deltaY * 0.001))); wake(); }, { passive: false });
gl.addEventListener('dblclick', () => gsap.to(cam, { zoom: 1, duration: 1.6, ease: 'expo.inOut' }));
addEventListener('keydown', e => {
  wake();
  if (e.target.matches('input') || $('#method').open) return;
  if (e.code === 'Space' || e.key === 'ArrowRight') { e.preventDefault(); go(chapter + 1); }
  if (e.key === 'ArrowLeft') go(chapter - 1);
  if (e.key === 'f') full();
  if (e.key === 'p') togglePause();
  if (e.key === 'c') $('#btnCinema').click();
  if (e.key === 'v' && source === 'yt') $('#btnVideo').click();
  if (e.key === 'Escape' && !document.fullscreenElement) home();
});
[...$('#dots').children].forEach((d, i) => (d.onclick = () => go(i)));

function layout(d = 0) {
  const open = $('#hero').style.display !== 'none', wide = innerWidth > 900;
  gsap.to(cam, { shiftX: open && wide ? 0.38 : 0, shiftY: open && !wide ? 0.32 : 0, duration: d });
}
addEventListener('resize', () => { engine.resize(); cinema.resize(); layout(0.4); });

// câmera
const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
function matrices(eye, at, roll, fov, aspect) {
  const z = norm(sub(eye, at)), x = norm(cross([Math.sin(roll), Math.cos(roll), 0], z)), y = cross(z, x);
  const view = [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1];
  const t = 1 / Math.tan(fov / 2), n = 0.05, f = 40, p = new Float32Array(16);
  p[0] = t / aspect; p[5] = t; p[10] = (f + n) / (n - f); p[11] = -1; p[14] = 2 * f * n / (n - f);
  p[8] = -cam.shiftX; p[9] = -cam.shiftY;
  const vp = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += p[r + k * 4] * view[k + c * 4]; vp[r + c * 4] = s; }
  return { vp, x, y, z };
}

let prev = performance.now(), time = 0, slow = 0, frames = 0, quality = 1;
function loop(now) {
  const real = (now - prev) / 1000, dt = Math.min(0.04, real); prev = now; time += dt; since += dt;
  slow += real; if (++frames === 90) { if (slow / frames > 0.028 && quality > 0.3 && !document.hidden) { quality *= 0.8; engine.drawCount = engine.count * quality | 0; } slow = 0; frames = 0; }
  const a = ear.update(time);
  const t = songTime(dt);
  if (rec && t != null && !paused && ear.live) {
    rec.push(t, ear.spec, a.level);
    if (time > replanAt) { replanAt = time + 10; livePlan = plan(rec.song(), mood ?? false); if (!script) drawTimeline(); }
  }
  const directed = !paused && direct(t);
  if (!directed) {
    dir.tension *= 0.95; dir.eu += (a.level * 0.5 - dir.eu) * 0.02;
    if (t != null && !script) playhead(t);
    if (!paused && source && ((a.surge && since > 9) || since > (ear.live ? 26 : 16))) liveNext(t ?? 0);
  }
  askAI(time);

  const eu = dir.eu, tension = dir.tension;
  beatPulse *= 0.86;
  cam.yaw += dt * (0.05 + a.level * 0.2 + eu * 0.22) + cam.vy; cam.vy *= 0.93;
  cam.pitch = Math.max(-1.2, Math.min(1.3, cam.pitch + cam.vp)); cam.vp *= 0.93;
  cam.punch += (Math.max(a.kick, beatPulse * (0.4 + eu * 0.6)) - cam.punch) * 0.3; mouse.kick *= 0.9;
  const dist = cam.dist / cam.zoom * cam.dolly * (1 - cam.punch * 0.05) * (1 - tension * 0.28);
  const at = [Math.sin(time * 0.43) * 0.02, Math.sin(time * 0.31) * 0.02, 0];
  const eye = [Math.sin(cam.yaw) * Math.cos(cam.pitch) * dist, Math.sin(cam.pitch) * dist, Math.cos(cam.yaw) * Math.cos(cam.pitch) * dist];
  const aspect = innerWidth / innerHeight;
  const fov = 0.78 * (1 - cam.punch * 0.03) * (1 + eu * 0.08), { vp, x, y, z } = matrices(eye, at, Math.sin(time * 0.13) * (0.06 + eu * 0.08), fov, aspect);

  const tf = Math.tan(fov / 2), mx = (mouse.nx + cam.shiftX) * tf * aspect, my = (mouse.ny + cam.shiftY) * tf;
  const ray = norm([x[0] * mx + y[0] * my - z[0], x[1] * mx + y[1] * my - z[1], x[2] * mx + y[2] * my - z[2]]);
  const mp = eye.map((v, i) => v + ray[i] * dist);
  mouse.power *= 0.95;

  engine.step({ time, dt: paused ? dt * 0.15 : dt, kick: Math.max(a.kick * (0.7 + eu * 0.5), mouse.kick), mid: a.mid, high: a.high, voice: a.voice, speed: 0.3 + a.level * 0.9 + eu * 0.7, tension, mouse: [...mp, mouse.down ? -1.1 : mouse.power], audio: a.tex });
  cinema.begin();
  engine.fade(clearNext ? 0.9 : 0.26 - eu * 0.1); clearNext = false;
  engine.draw({ vp, focus: dist, aperture: cam.aperture * (1 + a.voice * 0.3) * (1 - eu * 0.35), voice: a.voice, high: a.high, gain: (small ? 1.1 : 0.42) * (0.82 + eu * 0.3), colors });
  cinema.end({ time, kick: Math.min(1, a.kick + eu * 0.2), voice: a.voice, aspect, mx: mouse.nx * 0.5 + 0.5, my: mouse.ny * 0.5 + 0.5 }, dt);
  if (notes.length && innerWidth > 900) drawNotes(vp);
  requestAnimationFrame(loop);
}

layout(0);
go(0); sync(); $('#chapter').style.opacity = 0;
requestAnimationFrame(loop);
gsap.from('#hero > *', { opacity: 0, y: 24, duration: 1.1, stagger: 0.09, ease: 'power3.out', delay: 0.3 });
gsap.from('header > *', { opacity: 0, y: -12, duration: 0.8, stagger: 0.1 });
window.hibiki = { go, cam, engine, get script() { return script; }, dir };
