import { Engine } from './engine.js?v=4';
import { Cinema } from './fx.js?v=4';
import { Listener } from './audio.js?v=4';
import { LABELS, PALETTES } from './concepts.js?v=4';

const $ = s => document.querySelector(s);
const gsap = window.gsap;
const small = Math.min(innerWidth, innerHeight) < 700 || (navigator.hardwareConcurrency || 8) <= 4;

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

const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const colors = PALETTES.noite.map(hex);
const paint = p => p.forEach((h, i) => gsap.to(colors[i], { ...hex(h), duration: 3, ease: 'sine.inOut' }));

const cam = { yaw: 0.6, pitch: 0.12, dist: 3.3, zoom: 1, vy: 0, vp: 0, shiftX: 0, shiftY: 0, aperture: 0.55, punch: 0 };
let chapter = 0, since = 0, aiPalette = false, mood = null;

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
function go(i) {
  chapter = (i + CHAPTERS.length) % CHAPTERS.length; since = 0;
  const c = CHAPTERS[chapter];
  engine.go(c.key, gsap, 3.4);
  gsap.to(cam, { dist: c.cam[0], pitch: c.cam[1], duration: 4.5, ease: 'power2.inOut' });
  gsap.to(cam, { aperture: c.calm ? 0.75 : 0.5, duration: 3 });
  if (!aiPalette) paint(PALETTES[c.palette]);
  label(chapter);
}
// escolhe o próximo capítulo com o clima da música
function next() {
  const calm = mood ?? (ear.live ? ear.long < 0.32 : null);
  for (let k = 1; k <= CHAPTERS.length; k++) {
    const j = (chapter + k) % CHAPTERS.length;
    if (calm === null || CHAPTERS[j].calm === calm) return go(j);
  }
}

// anotações ligando a leitura da IA à nuvem, como num diagrama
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

// IA que escuta no navegador
let worker, aiReady = false, aiBusy = false, session = 0, lastAsk = 0, smooth = LABELS.map(() => 0);
function startAI() {
  if (worker) return;
  status('carregando a IA');
  worker = new Worker('js/ai-worker.js?v=4', { type: 'module' });
  worker.onerror = () => status('a IA não carregou, seguindo só com o som');
  worker.onmessage = ({ data }) => {
    if (data.type === 'progress') status(`baixando a IA ${data.mb} de ${data.total} MB`);
    else if (data.type === 'ready') { aiReady = true; status('IA escutando'); }
    else if (data.type === 'error') { aiBusy = false; status('a IA falhou, seguindo só com o som'); }
    else {
      aiBusy = false;
      if (data.id !== session) return;
      smooth = smooth.map((v, i) => v * 0.5 + data.scores[i] * 0.5);
      const top = smooth.map((v, i) => [v, i]).sort((a, b) => b[0] - a[0]).slice(0, 3);
      const best = LABELS[top[0][1]];
      aiPalette = true; paint(best.palette); mood = best.calm;
      setNotes(top.map(([v, i]) => `${LABELS[i].pt}  ${Math.round(v * 100)}%`));
      if (CHAPTERS[chapter].calm !== mood && since > 6) next();
    }
  };
  worker.postMessage({ type: 'init', prompts: LABELS.map(l => l.en) });
}
function askAI(t) {
  if (!aiReady || aiBusy || !ear.live || t - lastAsk < 3.5) return;
  const audio = ear.snapshot(); if (!audio) return;
  aiBusy = true; lastAsk = t;
  worker.postMessage({ type: 'audio', audio, id: session }, [audio.buffer]);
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

let source = '', paused = false, videoOn = false, player, videoId;
function newSong(title, artist) {
  session++; smooth = smooth.map(() => 0); aiPalette = false; mood = null; setNotes([]); ear.clear();
  cinema.shock(0.5, 0.5, 0.8);
  gsap.fromTo(cam, { zoom: 0.35 }, { zoom: 1, duration: 4, ease: 'expo.out' });
  titleCard(title, artist); go(0);
}
function playing() {
  gsap.to('#hero', { opacity: 0, y: 30, duration: 0.7, onComplete: () => { $('#hero').style.display = 'none'; sync(); } });
  gsap.to('#chapter', { opacity: 1, duration: 1, delay: 0.4 });
  gsap.to(cam, { shiftX: 0, shiftY: 0, duration: 2.6, ease: 'power3.inOut' });
  if (ear.live) startAI();
  wake();
}
function home() {
  silenceVideo(); $('#audio').pause(); ear.stop(); session++; setNotes([]); aiPalette = false; mood = null;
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
  silenceVideo();
  const el = $('#audio'); el.src = URL.createObjectURL(file);
  await ear.useElement(el); await el.play();
  source = 'file'; paused = false; playing(); sync();
  newSong(file.name.replace(/\.\w+$/, '').replace(/[_-]+/g, ' '), '');
  e.target.value = '';
};
$('#btnMic').onclick = async () => {
  try { silenceVideo(); $('#audio').pause(); await ear.useStream(await ear.askMic()); source = 'mic'; playing(); sync(); newSong('', ''); }
  catch { status('não consegui usar o microfone'); }
};
$('#btnDemo').onclick = () => { silenceVideo(); $('#audio').pause(); ear.stop(); source = 'demo'; playing(); sync(); go(chapter + 1); };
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

// a interface some sozinha
let idleTimer;
function wake() {
  document.body.classList.remove('idle'); clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    if ($('#hero').style.display === 'none' && !$('#method').open && !document.activeElement?.matches('input')) document.body.classList.add('idle');
    else wake();
  }, 4000);
}

// mouse. Mover afasta, segurar cria um redemoinho, arrastar gira, rolar aproxima, clicar solta uma onda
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

// matemática da câmera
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
  if (!paused && source && ((a.surge && since > 9) || since > (ear.live ? 26 : 16))) next();
  askAI(time);

  // câmera dirigida. Órbita lenta, empurrão no bumbo e mão levemente trêmula
  cam.yaw += dt * (0.05 + a.level * 0.22) + cam.vy; cam.vy *= 0.93;
  cam.pitch = Math.max(-1.2, Math.min(1.3, cam.pitch + cam.vp)); cam.vp *= 0.93;
  cam.punch += (a.kick - cam.punch) * 0.3; mouse.kick *= 0.9;
  const dist = cam.dist / cam.zoom * (1 - cam.punch * 0.05);
  const at = [Math.sin(time * 0.43) * 0.02, Math.sin(time * 0.31) * 0.02, 0];
  const eye = [Math.sin(cam.yaw) * Math.cos(cam.pitch) * dist, Math.sin(cam.pitch) * dist, Math.cos(cam.yaw) * Math.cos(cam.pitch) * dist];
  const aspect = innerWidth / innerHeight;
  const fov = 0.78 * (1 - cam.punch * 0.03), { vp, x, y, z } = matrices(eye, at, Math.sin(time * 0.13) * 0.06, fov, aspect);

  // raio do mouse até a profundidade do centro da cena
  const tf = Math.tan(fov / 2), mx = (mouse.nx + cam.shiftX) * tf * aspect, my = (mouse.ny + cam.shiftY) * tf;
  const dir = norm([x[0] * mx + y[0] * my - z[0], x[1] * mx + y[1] * my - z[1], x[2] * mx + y[2] * my - z[2]]);
  const mp = eye.map((v, i) => v + dir[i] * dist);
  mouse.power *= 0.95;
  const mouseV = [...mp, mouse.down ? -1.1 : mouse.power];

  engine.step({ time, dt: paused ? dt * 0.15 : dt, kick: Math.max(a.kick, mouse.kick), mid: a.mid, high: a.high, voice: a.voice, speed: 0.35 + a.level * 1.1, mouse: mouseV, audio: a.tex });
  cinema.begin();
  engine.fade(0.26);
  engine.draw({ vp, focus: dist, aperture: cam.aperture * (1 + a.voice * 0.3), voice: a.voice, high: a.high, gain: small ? 1.1 : 0.42, colors });
  cinema.end({ time, kick: a.kick, voice: a.voice, aspect, mx: mouse.nx * 0.5 + 0.5, my: mouse.ny * 0.5 + 0.5 }, dt);
  if (notes.length && innerWidth > 900) drawNotes(vp);
  requestAnimationFrame(loop);
}

layout(0);
go(0); sync(); $('#chapter').style.opacity = 0;
requestAnimationFrame(loop);
gsap.from('#hero > *', { opacity: 0, y: 24, duration: 1.1, stagger: 0.09, ease: 'power3.out', delay: 0.3 });
gsap.from('header > *', { opacity: 0, y: -12, duration: 0.8, stagger: 0.1 });
window.hibiki = { go, cam, engine };
