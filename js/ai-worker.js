// CLAP compara o áudio com descrições em texto, tudo dentro do navegador
import { AutoTokenizer, AutoProcessor, ClapTextModelWithProjection, ClapAudioModelWithProjection, env }
  from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js';
env.allowLocalModels = false;
const ID = 'Xenova/clap-htsat-unfused';
let processor, audioModel, textVecs;
const norm = v => { const n = Math.hypot(...v); return v.map(x => x / n); };

async function init(prompts) {
  const seen = {};
  const progress_callback = p => {
    if (p.status !== 'progress' || !p.file.endsWith('.onnx')) return;
    seen[p.file] = [p.loaded, p.total];
    const [a, b] = Object.values(seen).reduce((s, v) => [s[0] + v[0], s[1] + v[1]], [0, 0]);
    postMessage({ type: 'progress', mb: Math.round(a / 1e6), total: Math.round(b / 1e6) });
  };
  const opts = { dtype: 'q8', progress_callback };
  const tokenizer = await AutoTokenizer.from_pretrained(ID);
  const textModel = await ClapTextModelWithProjection.from_pretrained(ID, opts);
  const { text_embeds } = await textModel(tokenizer(prompts, { padding: true, truncation: true }));
  textVecs = text_embeds.tolist().map(norm);
  await textModel.dispose();
  processor = await AutoProcessor.from_pretrained(ID);
  audioModel = await ClapAudioModelWithProjection.from_pretrained(ID, opts);
  postMessage({ type: 'ready' });
}

onmessage = async ({ data }) => {
  try {
    if (data.type === 'init') return await init(data.prompts);
    const { audio_embeds } = await audioModel(await processor(data.audio));
    const a = norm(audio_embeds.tolist()[0]);
    const sims = textVecs.map(t => t.reduce((s, x, i) => s + x * a[i], 0));
    const max = Math.max(...sims), exp = sims.map(s => Math.exp((s - max) * 30)), sum = exp.reduce((x, y) => x + y);
    postMessage({ type: 'result', scores: exp.map(e => e / sum), id: data.id });
  } catch (err) { postMessage({ type: 'error', message: String(err.message || err), id: data.id }); }
};
