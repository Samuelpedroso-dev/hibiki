import { Particles } from './particles.js?v=3';
import { Cinema } from './fx.js?v=3';
import { Journey } from './lines.js?v=3';
import { ShapeBank, FORMS, FORM_MOTION, motionFor } from './shapes.js?v=3';
import { LABELS, DEFAULT_PALETTE, iconsFromText } from './concepts.js?v=3';
import { Listener } from './audio.js?v=3';

const $ = s => document.querySelector(s);
const gsap = window.gsap;
const small = Math.min(innerWidth, innerHeight) < 700 || (navigator.hardwareConcurrency || 8) <= 4;
const COUNT = small ? 60000 : 180000;

const view = new Particles($('#gl'), COUNT);
const bank = new ShapeBank(COUNT);
const ear = new Listener();
const journey = new Journey(view.gl, (v, f) => view.program(v, f));
const cinema = new Cinema(view);

// mouse. mover empurra, segurar atrai, arrastar gira a câmera, rolar aproxima, clicar solta uma onda
const mouse = { x: 0, y: 0, px: 0, py: 0, power: 0, down: false, moved: 0 };
const cam = { yaw: 0, pitch: 0, vy: 0, vp: 0, zoom: 1, whip: 0, punch: 0 };
const clip = (x, y) => [x / innerWidth * 2 - 1, 1 - y / innerHeight * 2];
function burst(x, y, power = 1) {
  cinema.shock(x / innerWidth, 1 - y / innerHeight, power);
  cinema.emit(...clip(x, y), 0, 0, 140 * power | 0, Math.random());
}

// três jeitos de ver
const MODES = { viagem: { lines: 1, show: 0.12, trail: 0.2 }, misto: { lines: 0.85, show: 0.8, trail: 0.4 }, formas: { lines: 0, show: 1, trail: 0.62 } };
const look = { ...MODES.misto };
let mode = 'misto', quality = 1, travel = 0, hue = 0;
function setMode(m) {
  mode = m; gsap.to(look, { ...MODES[m], duration: 1.2 });
  document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === m));
}

const hex = h => ({ r: parseInt(h.slice(1, 3), 16) / 255, g: parseInt(h.slice(3, 5), 16) / 255, b: parseInt(h.slice(5), 16) / 255 });
const colors = DEFAULT_PALETTE.map(hex);
const paint = p => p.forEach((h, i) => gsap.to(colors[i], { ...hex(h), duration: 2.5 }));

const scene = { shiftX: 0, shiftY: 0, zoom: 0.55 };
const frame = { time: 0, rotY: 0, rotX: 0, colors };
const DOTS = 6;
for (let i = 0; i < DOTS; i++) $('#dots').append(document.createElement('li'));

let themeIcons = [], titleIcons = [], aiIcons = [], used = [], step = 0, beats = 0, since = 0, current = 'esfera', isIcon = false;

function show(name, icon) {
  current = name; isIcon = icon; since = 0; beats = 0;
  view.morph(icon ? bank.icon(name) : bank.form(name), icon ? motionFor(name) : FORM_MOTION[name], gsap, 1.3);
  [...$('#dots').children].forEach((d, i) => d.classList.toggle('on', i === step % DOTS));
  const el = $('#shapeName');
  gsap.to(el, { opacity: 0, y: 8, duration: 0.3, onComplete: () => {
    el.textContent = name.replace(/-1$/, '').replaceAll('-', ' ');
    gsap.to(el, { opacity: 1, y: 0, duration: 0.6 });
  } });
  pickAnchors();
}

function next() {
  step++;
  const pool = [...themeIcons, ...titleIcons, ...aiIcons];
  // sem pistas, passeia por todo o banco
  const wantIcon = pool.length ? step % 4 !== 0 : step % 2 === 0;
  if (!wantIcon) return show(FORMS[(step >> 1) % FORMS.length], false);
  if (!pool.length) return show(bank.names[Math.random() * bank.names.length | 0], true);
  let name = pool.find(n => !used.includes(n) && bank.has(n));
  if (!name) { used = []; name = pool.find(n => n !== current && bank.has(n)) || pool[0]; }
  used.push(name); show(name, true);
}

// anotações com linhas ligando a leitura da IA à nuvem
let notes = [], anchors = [];
const svg = $('#notes');
function pickAnchors() {
  anchors = [0, 1, 2].map(() => Math.random() * COUNT * 0.9 | 0);
}
function setNotes(list) {
  svg.replaceChildren();
  notes = list.map((text, i) => {
    const line = document.createElementNS(svg.namespaceURI, 'polyline'), label = document.createElementNS(svg.namespaceURI, 'text');
    line.style.stroke = ['#e0a458', '#4fd1d9', '#8f8f9a'][i]; label.textContent = text.toUpperCase();
    svg.append(line, label);
    gsap.from([line, label], { opacity: 0, duration: 1, delay: i * 0.25 });
    return { line, label };
  });
}
function drawNotes(scale) {
  if (!notes.length) return;
  const w = view.w, h = view.h, cy = Math.cos(frame.rotY), sy = Math.sin(frame.rotY);
  notes.forEach(({ line, label }, i) => {
    const k = anchors[i] * 3, x = view.to[k], y = view.to[k + 1], z = view.to[k + 2];
    const rx = x * cy + z * sy, rz = -x * sy + z * cy, p = 3.2 / (3.2 - rz);
    const px = w / 2 + scene.shiftX + rx * scale * p, py = h / 2 - scene.shiftY - y * scale * p;
    const tx = w - Math.max(70, w * 0.13), ty = h * (0.2 + i * 0.09);
    line.setAttribute('points', `${px},${py} ${tx - 90},${ty} ${tx - 8},${ty}`);
    label.setAttribute('x', tx); label.setAttribute('y', ty + 4);
    label.style.display = line.style.display = w < 900 ? 'none' : '';
  });
}

const status = t => ($('#status').textContent = t);

// IA
let worker, aiReady = false, aiBusy = false, session = 0, lastAsk = 0, smooth = LABELS.map(() => 0);
function startAI() {
  if (worker) return;
  status('carregando a IA');
  worker = new Worker('js/ai-worker.js?v=3', { type: 'module' });
  worker.onerror = () => { status('a IA não carregou, seguindo só com o ritmo'); };
  worker.onmessage = ({ data }) => {
    if (data.type === 'progress') status(`baixando a IA ${data.mb} de ${data.total} MB`);
    else if (data.type === 'ready') { aiReady = true; status('IA pronta, escutando'); }
    else if (data.type === 'error') { aiBusy = false; status('a IA falhou, seguindo só com o ritmo'); console.error(data.message); }
    else {
      aiBusy = false;
      if (data.id !== session) return;
      smooth = smooth.map((v, i) => v * 0.45 + data.scores[i] * 0.55);
      const top = smooth.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]).slice(0, 3);
      const best = LABELS[top[0][1]];
      const fresh = !aiIcons.includes(best.icons[0]);
      aiIcons = [...new Set([...best.icons, ...LABELS[top[1][1]].icons.slice(0, 2)])];
      paint(best.palette);
      setNotes(top.map(([v, i]) => `${LABELS[i].pt} ${Math.round(v * 100)}%`));
      status('IA escutando ao vivo');
      if (fresh && since > 2) next();
    }
  };
  worker.postMessage({ type: 'init', prompts: LABELS.map(l => l.en) });
}
function askAI(t) {
  if (!aiReady || aiBusy || !ear.live || t - lastAsk < 3.5) return;
  const audio = ear.snapshot();
  if (!audio) return;
  aiBusy = true; lastAsk = t;
  worker.postMessage({ type: 'audio', audio, id: session }, [audio.buffer]);
}

// fontes de som
function titleCard(title, artist) {
  const card = $('#card'), h = card.querySelector('h2'), small = card.querySelector('p');
  if (!title) return;
  h.replaceChildren(...title.slice(0, 60).split(' ').map(word => {
    const w = document.createElement('span'); w.className = 'word';
    for (const ch of word) { const c = document.createElement('i'); c.textContent = ch; w.append(c); }
    return w;
  }));
  small.textContent = artist || '';
  gsap.killTweensOf([card, small, ...h.querySelectorAll('i')]);
  gsap.timeline()
    .set(card, { opacity: 1 })
    .fromTo(h.querySelectorAll('i'), { yPercent: 110, rotateX: -90, opacity: 0 }, { yPercent: 0, rotateX: 0, opacity: 1, duration: 1, ease: 'expo.out', stagger: 0.028 })
    .fromTo(small, { opacity: 0, letterSpacing: '1em' }, { opacity: 0.75, letterSpacing: '.42em', duration: 1.4, ease: 'power3.out' }, '-=.8')
    .fromTo(h, { scale: 1 }, { scale: 1.07, duration: 4.5, ease: 'none' }, 0)
    .to(card, { opacity: 0, filter: 'blur(14px)', duration: 0.9, ease: 'power2.in' }, 3.6)
    .set(card, { filter: 'none' });
}
function newSong(title, artist) {
  burst(innerWidth / 2, innerHeight / 2, 1); gsap.fromTo(cam, { zoom: 0.25 }, { zoom: 1, duration: 2.8, ease: 'expo.out' });
  titleCard(title, artist);
  session++; smooth = smooth.map(() => 0); aiIcons = []; used = []; setNotes([]); ear.clear();
  titleIcons = iconsFromText(`${title} ${artist || ''}`, bank);
  next();
}
function playing() {
  gsap.to('#hero', { opacity: 0, y: 30, duration: 0.7, onComplete: () => ($('#hero').style.display = 'none') });
  gsap.to(scene, { shiftX: 0, shiftY: 0, zoom: 1, duration: 2.4, ease: 'power3.inOut' });
  if (ear.live) startAI();
  wake();
}
function home() {
  silenceVideo(); $('#audio').pause(); ear.stop(); session++; setNotes([]); aiIcons = []; titleIcons = []; themeIcons = [];
  const hero = $('#hero'); hero.style.display = '';
  source = ''; paused = false; sync(); status('modo contemplação');
  gsap.killTweensOf(hero); gsap.to(hero, { opacity: 1, y: 0, duration: 0.6 });
  show('esfera', false); layout(1.2); wake();
}

let source = '', paused = false, videoOn = false;
function sync() {
  $('#player').classList.toggle('off', !(source === 'yt' && videoOn));
  $('#btnVideo').hidden = source !== 'yt';
  $('#btnVideo').textContent = videoOn ? 'Ocultar vídeo' : 'Mostrar vídeo';
  $('#btnPause').hidden = !(source === 'yt' || source === 'file');
  $('#btnPause').textContent = paused ? 'Continuar' : 'Pausar';
  $('#btnHome').hidden = $('#hero').style.display !== 'none' && !source;
}
function togglePause() {
  if (source === 'yt') paused ? player.playVideo() : player.pauseVideo();
  else if (source === 'file') paused ? $('#audio').play() : $('#audio').pause();
  else return;
  paused = !paused; sync();
}
$('#btnPause').onclick = togglePause;
$('#btnVideo').onclick = () => { videoOn = !videoOn; sync(); };
$('#btnHome').onclick = home;
$('#btnCinema').onclick = () => {
  const on = document.body.classList.toggle('cinema'); $('#btnCinema').setAttribute('aria-pressed', on);
  gsap.to('.bar', { scaleY: on ? 1 : 0, duration: 1.1, ease: 'power4.inOut' });
};
document.querySelectorAll('[data-mode]').forEach(b => (b.onclick = () => setMode(b.dataset.mode)));

let player, videoId;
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
function loadVideo(id) {
  if (player) return player.loadVideoById(id);
  player = new YT.Player('yt', {
    videoId: id, playerVars: { autoplay: 1, playsinline: 1 },
    events: {
      onStateChange: e => {
        const d = e.target.getVideoData();
        if (e.data === YT.PlayerState.PLAYING || e.data === YT.PlayerState.PAUSED) { paused = e.data === YT.PlayerState.PAUSED; sync(); }
        if (e.data === YT.PlayerState.PLAYING && d.video_id !== videoId) { videoId = d.video_id; newSong(d.title, d.author); }
      },
      onError: () => status('esse vídeo não permite tocar fora do YouTube, tente outro'),
    },
  });
}
$('#form').onsubmit = async e => {
  e.preventDefault();
  const id = youtubeId($('#url').value);
  if (!id) return status('não reconheci esse link do YouTube');
  if (!window.YT?.Player) return status('o player do YouTube ainda não carregou');
  $('#audio').pause();
  let heard = false;
  if (ear.stream?.getVideoTracks().length) heard = true; // a aba já está compartilhada
  else {
    try { await ear.useStream(await ear.askTab()); heard = true; ear.stream.getAudioTracks()[0].onended = () => { ear.stop(); status('escuta desligada'); }; }
    catch { status('sem a escuta da aba as formas seguem um ritmo imaginário'); }
  }
  videoId = null; source = 'yt'; paused = false; playing(); loadVideo(id); sync();
  if (!heard) ear.stop();
};
function silenceVideo() { player?.pauseVideo?.(); videoId = null; }
$('#file').onchange = async e => {
  const file = e.target.files[0]; if (!file) return;
  silenceVideo();
  const el = $('#audio'); el.src = URL.createObjectURL(file);
  await ear.useElement(el); await el.play();
  source = 'file'; paused = false;
  playing(); sync(); newSong(file.name.replace(/\.\w+$/, '').replace(/[_-]+/g, ' '), '');
  e.target.value = '';
};
$('#btnMic').onclick = async () => {
  try { silenceVideo(); $('#audio').pause(); await ear.useStream(await ear.askMic()); source = 'mic'; playing(); sync(); newSong(''); }
  catch { status('não consegui usar o microfone'); }
};
$('#btnDemo').onclick = () => {
  silenceVideo(); $('#audio').pause(); ear.stop(); setNotes([]); aiIcons = []; titleIcons = [];
  source = 'demo'; playing(); sync(); status('modo contemplação'); next();
};

$('#themeForm').onsubmit = e => {
  e.preventDefault();
  themeIcons = iconsFromText($('#theme').value, bank); used = [];
  if (!themeIcons.length && $('#theme').value.trim()) status('não achei desenho para esse tema');
  $('#theme').value = ''; if (themeIcons.length) next();
};
$('#btnEnter').onclick = () => { home(); $('#url').focus(); };
$('#btnMethod').onclick = () => $('#method').showModal();
const full = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
$('#btnFull').onclick = full;

// a interface some sozinha para virar quadro
let idleTimer;
function wake() {
  document.body.classList.remove('idle'); clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    if ($('#hero').style.display === 'none' && !$('#method').open && !document.activeElement?.matches('input')) document.body.classList.add('idle');
    else wake();
  }, 4500);
}
let mouseX = 0, mouseY = 0;
addEventListener('pointermove', e => {
  const [x, y] = clip(e.clientX, e.clientY);
  mouseX = e.clientX / innerWidth - 0.5; mouseY = e.clientY / innerHeight - 0.5;
  const dx = x - mouse.x, dy = y - mouse.y, speed = Math.hypot(dx, dy);
  mouse.x = x; mouse.y = y; mouse.power = Math.min(1.4, mouse.power + speed * 5 + 0.1);
  if (speed > 0.004 && e.target.id === 'gl') cinema.emit(x, y, dx * 4, dy * 4, Math.min(12, 2 + speed * 90 | 0), performance.now() / 4000 % 1);
  if (mouse.down) {
    mouse.moved += Math.abs(e.clientX - mouse.px) + Math.abs(e.clientY - mouse.py);
    cam.vy = (e.clientX - mouse.px) * 0.006; cam.vp = (e.clientY - mouse.py) * 0.004;
  }
  mouse.px = e.clientX; mouse.py = e.clientY; wake();
});
$('#gl').addEventListener('pointerdown', e => { mouse.down = true; mouse.moved = 0; mouse.px = e.clientX; mouse.py = e.clientY; [mouse.x, mouse.y] = clip(e.clientX, e.clientY); $('#gl').setPointerCapture(e.pointerId); });
$('#gl').addEventListener('pointerup', e => { if (mouse.down && mouse.moved < 6) { burst(e.clientX, e.clientY); next(); } mouse.down = false; });
$('#gl').addEventListener('pointercancel', () => (mouse.down = false));
$('#gl').addEventListener('wheel', e => { e.preventDefault(); cam.zoom = Math.min(2.2, Math.max(0.45, cam.zoom * Math.exp(-e.deltaY * 0.001))); wake(); }, { passive: false });
$('#gl').addEventListener('dblclick', () => gsap.to(cam, { yaw: 0, pitch: 0, zoom: 1, duration: 1.4, ease: 'expo.inOut' }));
addEventListener('keydown', e => {
  wake();
  if (e.target.matches('input') || $('#method').open) return;
  if (e.code === 'Space') { e.preventDefault(); next(); }
  if (e.key === 'f') full();
  if (e.key === 'p') togglePause();
  if (e.key === 'c') $('#btnCinema').click();
  if (e.key === 'v' && source === 'yt') $('#btnVideo').click();
  if (e.key === 'Escape' && !document.fullscreenElement) home();
  if ('123'.includes(e.key)) setMode(Object.keys(MODES)[e.key - 1]);
});

function layout(d = 0) {
  const heroOpen = $('#hero').style.display !== 'none', wide = innerWidth > 900;
  gsap.to(scene, { shiftX: heroOpen && wide ? innerWidth * 0.18 : 0, shiftY: heroOpen && !wide ? innerHeight * 0.2 : 0, zoom: heroOpen ? (wide ? 0.85 : 0.6) : 1, duration: d });
}
addEventListener('resize', () => { view.resize(); cinema.resize(); layout(0.4); });

let prev = performance.now(), slow = 0, frames = 0;
function loop(now) {
  const real = (now - prev) / 1000, dt = Math.min(0.05, real); prev = now;
  frame.time += dt; since += dt;
  // se a máquina não der conta, desenha um pouco menos
  slow += real; if (++frames === 90) { if (slow / frames > 0.027 && quality > 0.3 && !document.hidden) quality *= 0.8; slow = 0; frames = 0; }
  const a = ear.update(frame.time);
  if (a.beat) beats++;
  // troca de desenho na virada do trecho ou depois de algumas batidas
  if (!paused && ((a.surge && since > 2.5) || (since > 6 && a.beat && beats > 6) || since > 11)) next();
  askAI(frame.time);
  travel += dt * (1 + a.level * 9 + a.kick * 14);
  hue += dt * (0.008 + a.voice * 0.03) + (a.surge ? 0.17 : 0);
  // câmera. soco no bumbo, chicote na virada, inércia do arrasto e um tremor de mão
  if (a.surge) { gsap.to(cam, { whip: cam.whip + Math.PI * 0.75, duration: 1.8, ease: 'expo.inOut' }); cinema.shock(0.5, 0.5, 0.6); }
  cam.punch += (a.kick - cam.punch) * 0.35;
  cam.yaw += cam.vy; cam.pitch = Math.max(-1.1, Math.min(1.1, cam.pitch + cam.vp)); cam.vy *= 0.92; cam.vp *= 0.92;
  mouse.power *= mouse.down ? 1 : 0.96;
  const cursor = [mouse.x, mouse.y, mouse.down ? 1.2 : mouse.power, mouse.down ? 1 : 0];
  const shake = a.kick * a.kick * 7;
  const targetY = isIcon ? Math.sin(frame.time * 0.5) * 0.45 + mouseX * 0.6 : frame.rotY + dt * (0.2 + a.level * 1.4) + mouseX * dt;
  frame.rotY = isIcon ? frame.rotY + Math.atan2(Math.sin(targetY - frame.rotY), Math.cos(targetY - frame.rotY)) * 0.06 : targetY;
  frame.rotX += (mouseY * 0.35 - frame.rotX) * 0.04;
  const scale = Math.min(view.w, view.h) * 0.36 * scene.zoom * (1 + cam.punch * 0.12) * cam.zoom;
  cinema.begin();
  view.fade(look.trail, a.tex);
  journey.draw({ time: frame.time, travel, kick: a.kick, snare: a.snare, hat: a.hat, voice: a.voice, pitch: a.pitch, hue, amount: look.lines, dpr: view.dpr,
    aspect: view.w / view.h, roll: Math.sin(frame.time * 0.11) * 1.4 + cam.whip, lookX: mouseX + cam.yaw, lookY: mouseY + cam.pitch, cursor, dist: 2.2 / cam.zoom - cam.punch * 0.35 }, quality);
  view.draw({ ...frame, ...a, rotY: frame.rotY + cam.yaw, rotX: frame.rotX + cam.pitch, scale, cursor,
    shiftX: scene.shiftX + Math.sin(frame.time * 47) * shake + Math.sin(frame.time * 0.7) * 5,
    shiftY: scene.shiftY + Math.cos(frame.time * 39) * shake + Math.cos(frame.time * 0.9) * 4, show: look.show, quality });
  cinema.end({ time: frame.time, kick: a.kick, voice: a.voice, aspect: view.w / view.h, mx: mouse.x * 0.5 + 0.5, my: mouse.y * 0.5 + 0.5 }, dt);
  drawNotes(scale);
  requestAnimationFrame(loop);
}

await bank.load();
layout(0);
show('esfera', false);
setMode('misto'); sync();
requestAnimationFrame(loop);
gsap.from('#hero > *', { opacity: 0, y: 24, duration: 1, stagger: 0.09, ease: 'power3.out', delay: 0.2 });
gsap.from('header > *', { opacity: 0, y: -12, duration: 0.8, stagger: 0.1 });
window.hibiki = { show, bank, scene, setMode };
