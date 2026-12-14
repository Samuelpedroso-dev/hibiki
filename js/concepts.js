// Ponte entre o que se ouve ou se lê e os desenhos do banco
const P = {
  calmo: ['#4f8dff', '#8a7bff', '#c9b8ff'], quente: ['#ffb347', '#ff6a5f', '#ff4fa3'],
  noite: ['#4aa8ff', '#8f6bff', '#ff62c0'], selva: ['#38e0b0', '#8be36b', '#f4e27a'],
  fogo: ['#ff3d3d', '#ff8a2b', '#ffd36b'], sacro: ['#ffd98a', '#fff3d6', '#9fb8ff'],
  mar: ['#27d3ff', '#3f7bff', '#7ff0e0'], rosa: ['#ff77b7', '#d26bff', '#ffc2d9'],
};
const L = (pt, en, icons, palette) => ({ pt, en, icons, palette: P[palette] });
export const DEFAULT_PALETTE = P.noite;
export const LABELS = [
  L('piano calmo', 'calm solo piano music', ['grand-piano', 'piano-keys', 'feather', 'moon'], 'calmo'),
  L('violão', 'acoustic guitar music', ['guitar', 'campfire', 'leaf-swirl', 'sunrise'], 'quente'),
  L('rock', 'loud rock music with electric guitar and drums', ['guitar', 'drum-kit', 'lightning-storm', 'burning-skull'], 'fogo'),
  L('metal', 'aggressive heavy metal music', ['dragon-head', 'burning-skull', 'flame', 'spiked-dragon-head'], 'fogo'),
  L('eletrônica', 'energetic electronic dance music', ['lightning-arc', 'sound-waves', 'vintage-robot', 'atom'], 'noite'),
  L('lofi', 'relaxing lofi hip hop beat', ['coffee-cup', 'cat', 'heavy-rain', 'headphones'], 'calmo'),
  L('rap', 'rap music with a person rapping', ['microphone', 'crown', 'modern-city', 'money-stack'], 'noite'),
  L('pop', 'upbeat pop song with vocals', ['microphone', 'musical-notes', 'balloons', 'heart-wings'], 'rosa'),
  L('romântica', 'romantic love song', ['hearts', 'rose', 'love-letter', 'big-diamond-ring'], 'rosa'),
  L('triste', 'sad melancholic music', ['broken-heart', 'heavy-rain', 'falling-leaf', 'moon'], 'calmo'),
  L('adoração', 'christian worship song with a congregation singing', ['church', 'dove', 'holy-grail', 'angel-wings', 'open-book'], 'sacro'),
  L('coral', 'a choir singing', ['angel-wings', 'church', 'dove', 'sun'], 'sacro'),
  L('orquestra', 'epic orchestral film music', ['castle', 'eagle-emblem', 'crown', 'galaxy'], 'sacro'),
  L('clássica', 'classical music with violins', ['violin', 'musical-score', 'feather', 'rose'], 'sacro'),
  L('jazz', 'jazz music with saxophone', ['saxophone', 'martini', 'modern-city', 'moon'], 'quente'),
  L('samba', 'brazilian samba music with percussion', ['drum', 'palm-tree', 'sun', 'party-popper'], 'selva'),
  L('forró e sertanejo', 'brazilian country music with accordion', ['cowboy-boot', 'horse-head', 'campfire', 'guitar'], 'quente'),
  L('funk', 'brazilian funk party music with heavy bass', ['speaker', 'party-popper', 'sound-waves', 'crown'], 'rosa'),
  L('reggae', 'reggae music', ['palm-tree', 'sun', 'island', 'sailboat'], 'selva'),
  L('ambiente', 'ambient atmospheric soundscape', ['galaxy', 'ringed-planet', 'moon-orbit', 'fluffy-cloud'], 'calmo'),
  L('mar', 'the sound of ocean waves', ['big-wave', 'sperm-whale', 'sailboat', 'sea-turtle'], 'mar'),
  L('chuva', 'the sound of rain and thunder', ['heavy-rain', 'lightning-storm', 'umbrella', 'raining'], 'mar'),
  L('natureza', 'birds singing in a forest', ['freedom-dove', 'butterfly', 'oak', 'forest'], 'selva'),
  L('fala', 'a person talking', ['talk', 'conversation', 'open-book', 'microphone'], 'calmo'),
];
// palavra do título ou tema (sem acento) para desenhos
const W = {
  'amor,love,coracao,heart,paixao': 'hearts,heart-wings,rose', 'saudade,triste,sad,cry,chorar,lagrimas': 'broken-heart,heavy-rain',
  'mar,sea,ocean,oceano,praia,beach,onda,wave,agua,water': 'big-wave,sperm-whale,sailboat', 'ceu,sky,heaven,nuvem,cloud': 'fluffy-cloud,angel-wings',
  'sol,sun,verao,summer': 'sun,palm-tree', 'lua,moon,noite,night,luar': 'moon,night-sky', 'estrela,star,stars,estrelas': 'falling-star,galaxy',
  'universo,space,espaco,cosmos,galaxia,galaxy,astronauta': 'galaxy,ringed-planet,rocket', 'fogo,fire,flame,burn,chama': 'flame,campfire',
  'chuva,rain,tempestade,storm': 'heavy-rain,lightning-storm', 'flor,flower,rosa,rose,primavera': 'rose,butterfly-flower',
  'deus,god,jesus,cristo,senhor,lord,graca,grace,louvor,fe,faith,hosana,aleluia': 'church,dove,holy-grail,open-book', 'cruz,cross': 'holy-grail,dove,church',
  'anjo,angel': 'angel-wings', 'dragao,dragon': 'dragon-head,sea-dragon', 'lobo,wolf': 'wolf-howl,wolf-head', 'leao,lion': 'lion', 'gato,cat': 'cat', 'cachorro,dog': 'sitting-dog',
  'passaro,bird,voar,fly,asas,wings,liberdade,freedom': 'freedom-dove,butterfly,angel-wings', 'rei,king,rainha,queen,coroa,crown': 'crown,castle',
  'guerra,war,luta,fight,batalha': 'crossed-swords,knight-banner', 'cidade,city,rua,street': 'modern-city', 'estrada,road,viagem,drive,carro,car': 'road,city-car',
  'casa,home,lar': 'house', 'tempo,time,relogio': 'alarm-clock,hourglass', 'sonho,dream,sonhar,dormir,sleep': 'moon,fluffy-cloud,night-sleep',
  'dinheiro,money,rich': 'money-stack,crown', 'danca,dance,dancar,festa,party': 'party-popper,musical-notes', 'montanha,mountain': 'mountains',
  'arvore,tree,floresta,forest': 'oak,forest', 'fantasma,ghost': 'ghost', 'robo,robot': 'vintage-robot', 'neve,snow,inverno,winter,natal,christmas': 'snowflake-1,snowman',
};
const DICT = {};
for (const [words, icons] of Object.entries(W)) for (const w of words.split(',')) DICT[w] = icons.split(',');
const STOP = new Set('official oficial video videoclipe clipe audio lyric lyrics letra remix live vivo feat version versao music musica full album remastered remaster cover instrumental with from that this your para como mais minha meu voce part hour hours mix'.split(' '));

export function iconsFromText(text, bank) {
  const out = [];
  for (const w of (text || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().split(/[^a-z]+/)) {
    if (!w || STOP.has(w)) continue;
    if (DICT[w]) out.push(...DICT[w]);
    else if (w.length >= 4) {
      const hit = bank.has(w) ? w : bank.names.find(n => n.split('-')[0] === w);
      if (hit) out.push(hit);
    }
  }
  return [...new Set(out)].filter(n => bank.has(n));
}
