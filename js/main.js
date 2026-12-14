import { Particles } from './particles.js';
import { ShapeBank, FORMS, FORM_MOTION, motionFor } from './shapes.js';
import { LABELS, DEFAULT_PALETTE, iconsFromText } from './concepts.js';
import { Listener } from './audio.js';

const $ = s => document.querySelector(s);
const gsap = window.gsap;
const small = Math.min(innerWidth, innerHeight) < 700 || (navigator.hardwareConcurrency || 8) <= 4;
const COUNT = small ? 14000 : 34000;

const view = new Particles($('#gl'), COUNT);
const bank = new ShapeBank(COUNT);
const ear = new Listener();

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
  view.morph(icon ? bank.icon(name) : bank.form(name), icon ? motionFor(name) : FORM_MOTION[name], gsap);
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

// anotações com linhas ligando a leitura da IA ao cardume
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
  worker = new Worker('js/ai-worker.js', { type: 'module' });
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
      if (fresh && since > 3) next();
    }
  };
  worker.postMessage({ type: 'init', prompts: LABELS.map(l => l.en) });
}
function askAI(t) {
  if (!aiReady || aiBusy || !ear.live || t - lastAsk < 6) return;
  const audio = ear.snapshot();
  if (!audio) return;
  aiBusy = true; lastAsk = t;
  worker.postMessage({ type: 'audio', audio, id: session }, [audio.buffer]);
}

// fontes de som
function newSong(title) {
  session++; smooth = smooth.map(() => 0); aiIcons = []; used = []; setNotes([]); ear.clear();
  titleIcons = iconsFromText(title, bank);
  next();
}
function playing() {
  gsap.to('#hero', { opacity: 0, y: 30, duration: 0.7, onComplete: () => ($('#hero').style.display = 'none') });
  gsap.to(scene, { shiftX: 0, shiftY: 0, zoom: 1, duration: 2.4, ease: 'power3.inOut' });
  if (ear.live) startAI();
  wake();
}
function home() {
  const hero = $('#hero'); hero.style.display = '';
  gsap.to(hero, { opacity: 1, y: 0, duration: 0.6 }); layout(1.2); $('#url').focus();
}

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
  $('#player').hidden = false;
  if (player) return player.loadVideoById(id);
  player = new YT.Player('yt', {
    videoId: id, playerVars: { autoplay: 1, playsinline: 1 },
    events: {
      onStateChange: e => {
        const d = e.target.getVideoData();
        if (e.data === YT.PlayerState.PLAYING && d.video_id !== videoId) { videoId = d.video_id; newSong(`${d.title} ${d.author}`); }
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
  videoId = null; playing(); loadVideo(id);
  if (!heard) ear.stop();
};
function silenceVideo() { player?.pauseVideo(); $('#player').hidden = true; videoId = null; }
$('#file').onchange = async e => {
  const file = e.target.files[0]; if (!file) return;
  silenceVideo();
  const el = $('#audio'); el.src = URL.createObjectURL(file);
  await ear.useElement(el); await el.play();
  playing(); newSong(file.name.replace(/\.\w+$/, ''));
};
$('#btnMic').onclick = async () => {
  try { silenceVideo(); $('#audio').pause(); await ear.useStream(await ear.askMic()); playing(); newSong(''); }
  catch { status('não consegui usar o microfone'); }
};
$('#btnDemo').onclick = () => {
  silenceVideo(); $('#audio').pause(); ear.stop(); setNotes([]); aiIcons = []; titleIcons = [];
  playing(); status('modo contemplação'); next();
};

$('#themeForm').onsubmit = e => {
  e.preventDefault();
  themeIcons = iconsFromText($('#theme').value, bank); used = [];
  if (!themeIcons.length && $('#theme').value.trim()) status('não achei desenho para esse tema');
  $('#theme').value = ''; if (themeIcons.length) next();
};
$('#btnEnter').onclick = home;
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
addEventListener('pointermove', e => { mouseX = e.clientX / innerWidth - 0.5; mouseY = e.clientY / innerHeight - 0.5; wake(); });
addEventListener('keydown', e => {
  wake();
  if (e.target.matches('input') || $('#method').open) return;
  if (e.code === 'Space') { e.preventDefault(); next(); }
  if (e.key === 'f') full();
});
$('#gl').onclick = () => next();

function layout(d = 0) {
  const heroOpen = $('#hero').style.display !== 'none', wide = innerWidth > 900;
  gsap.to(scene, { shiftX: heroOpen && wide ? innerWidth * 0.18 : 0, shiftY: heroOpen && !wide ? innerHeight * 0.2 : 0, zoom: heroOpen ? (wide ? 0.85 : 0.6) : 1, duration: d });
}
addEventListener('resize', () => { view.resize(); layout(0.4); });

let prev = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - prev) / 1000); prev = now;
  frame.time += dt; since += dt;
  const a = ear.update(frame.time);
  if (a.beat) beats++;
  // troca de forma depois de um tempo, de preferência em cima de uma batida
  if ((since > 9 && a.beat && beats > 8) || since > 14) next();
  askAI(frame.time);
  // desenhos ficam quase de frente, formas abstratas giram
  const targetY = isIcon ? Math.sin(frame.time * 0.35) * 0.38 + mouseX * 0.6 : frame.rotY + dt * 0.22 + mouseX * dt;
  frame.rotY = isIcon ? frame.rotY + (Math.atan2(Math.sin(targetY - frame.rotY), Math.cos(targetY - frame.rotY))) * 0.04 : targetY;
  frame.rotX += (mouseY * 0.35 - frame.rotX) * 0.04;
  const scale = Math.min(view.w, view.h) * 0.36 * scene.zoom;
  view.draw({ ...frame, bass: a.bass, mid: a.mid, high: a.high, kick: a.kick, scale, shiftX: scene.shiftX, shiftY: scene.shiftY });
  drawNotes(scale);
  requestAnimationFrame(loop);
}

await bank.load();
layout(0);
show('esfera', false);
requestAnimationFrame(loop);
gsap.from('#hero > *', { opacity: 0, y: 24, duration: 1, stagger: 0.09, ease: 'power3.out', delay: 0.2 });
gsap.from('header > *', { opacity: 0, y: -12, duration: 0.8, stagger: 0.1 });
window.cardume = { show, bank, scene };
