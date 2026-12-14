// O que a IA procura ouvir, com a paleta e o clima de cada coisa
export const PALETTES = {
  calmo: ['#3d6bff', '#7b5cff', '#d6c8ff'], quente: ['#ff9a3c', '#ff5a5f', '#ffd6a0'],
  noite: ['#3aa0ff', '#8a5cff', '#ff5cc8'], selva: ['#2fe0b0', '#7bd85a', '#f2e38a'],
  fogo: ['#ff3a2e', '#ff7a1a', '#ffd35a'], sacro: ['#ffcf7a', '#fff1d0', '#8fb0ff'],
  mar: ['#1fd0ff', '#2f6bff', '#8af2e6'], rosa: ['#ff6fb1', '#c45cff', '#ffd0e2'],
};
const L = (pt, en, palette, calm) => ({ pt, en, palette: PALETTES[palette], calm });
export const LABELS = [
  L('piano calmo', 'calm solo piano music', 'calmo', true), L('violão', 'acoustic guitar music', 'quente', true),
  L('rock', 'loud rock music with electric guitar and drums', 'fogo', false), L('metal', 'aggressive heavy metal music', 'fogo', false),
  L('eletrônica', 'energetic electronic dance music', 'noite', false), L('lofi', 'relaxing lofi hip hop beat', 'calmo', true),
  L('rap', 'rap music with a person rapping', 'noite', false), L('pop', 'upbeat pop song with vocals', 'rosa', false),
  L('romântica', 'romantic love song', 'rosa', true), L('triste', 'sad melancholic music', 'calmo', true),
  L('adoração', 'christian worship song with a congregation singing', 'sacro', true), L('coral', 'a choir singing', 'sacro', true),
  L('orquestra', 'epic orchestral film music', 'sacro', false), L('clássica', 'classical music with violins', 'sacro', true),
  L('jazz', 'jazz music with saxophone', 'quente', true), L('samba', 'brazilian samba music with percussion', 'selva', false),
  L('forró e sertanejo', 'brazilian country music with accordion', 'quente', false), L('funk', 'brazilian funk party music with heavy bass', 'rosa', false),
  L('reggae', 'reggae music', 'selva', true), L('ambiente', 'ambient atmospheric soundscape', 'calmo', true),
  L('mar', 'the sound of ocean waves', 'mar', true), L('chuva', 'the sound of rain and thunder', 'mar', true),
  L('natureza', 'birds singing in a forest', 'selva', true), L('fala', 'a person talking', 'calmo', true),
];
