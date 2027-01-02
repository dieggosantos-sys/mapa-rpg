// ───── Design de site e ferramentas do dia a dia (carrega por último) ─────

const el = (tag, texto, classe) => {
  const e = document.createElement(tag);
  if (texto) e.textContent = texto;
  if (classe) e.className = classe;
  return e;
};
const avisar = (texto) => ($('msg').textContent = texto);

// ───── Visual ─────
const css = el('style');
css.textContent = `
:root { --fundo: #0f0e0c; --caixa: #181613; --borda: #332e26; --texto: #e9e2d0;
  --ouro: #c9a45c; --sangue: #7d2027; --raio: 10px; }

body.design { background: var(--fundo) !important; color: var(--texto);
  font: 15px/1.45 system-ui, -apple-system, 'Segoe UI', sans-serif !important;
  padding: 0 12px 12px !important; gap: 12px !important; }
body.design h1 { display: none !important; }
body.design h2 { font: 700 13px system-ui, sans-serif !important; text-transform: uppercase;
  letter-spacing: .08em !important; color: var(--ouro) !important; margin: 16px 0 8px !important; }
body.design > aside { background: var(--caixa) !important; border: 1px solid var(--borda) !important;
  border-radius: 14px !important; box-shadow: none !important; padding: 12px !important; }
body.design button { font: 600 13px system-ui, sans-serif !important; letter-spacing: 0 !important;
  background: #25211b !important; color: var(--texto) !important; border: 1px solid var(--borda) !important;
  border-radius: var(--raio) !important; box-shadow: none !important; clip-path: none !important;
  transition: background .15s, border-color .15s; }
body.design button:hover { background: #322d24 !important; border-color: var(--ouro) !important; filter: none; }
body.design button.on { background: var(--sangue) !important; border-color: var(--ouro) !important; }
body.design button.perigo { background: #33100f !important; border-color: #8f2f34 !important; }
body.design button:disabled { opacity: .45; }
body.design :focus-visible { outline: 2px solid var(--ouro) !important; outline-offset: 2px; }
body.design input:not([type=color]):not([type=checkbox]):not([type=range]), body.design select,
body.design textarea { background: #100e0c !important; color: var(--texto);
  border: 1px solid var(--borda) !important; border-radius: var(--raio) !important; }
body.design .carta { background: #1e1b16 !important; border: 1px solid var(--borda) !important;
  border-radius: 12px !important; box-shadow: none !important; }
body.design #wrap { border: 1px solid var(--borda) !important; border-radius: 14px !important;
  outline: 0 !important; box-shadow: 0 10px 30px #0008 !important; background: #0a0908 !important; }
body.design #wrap::before, body.design #wrap::after { content: none !important; }
body.design * { scrollbar-width: thin; scrollbar-color: #4a4336 transparent; }

/* cabeçalho */
#topo { grid-column: 1 / -1; position: sticky; top: 0; z-index: 30; display: flex; flex-wrap: wrap;
  align-items: center; gap: 8px; margin: 0 -12px; padding: 8px 14px; background: #15130fee;
  border-bottom: 1px solid var(--borda); }
#topo strong { font: 700 18px Cinzel, Georgia, serif; color: var(--ouro); }
#topo .selo { padding: 2px 9px; border: 1px solid var(--ouro); border-radius: 99px; font-size: 12px; }
#topo .espaco { flex: 1; }
#casaAtual { min-width: 70px; font-size: 12px; opacity: .65; }

/* ficha rápida do selecionado */
#escolhido { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin: 6px 0;
  padding: 8px 10px; background: var(--caixa); border: 1px solid var(--ouro); border-radius: 12px; }
#escolhido[hidden] { display: none; }
#escolhido b { margin-right: auto; }
#buscaPersonagem { width: 100%; box-sizing: border-box; padding: 8px; margin: 6px 0; }

#ajuda { position: fixed; inset: 0; z-index: 95; display: grid; place-items: center;
  background: #000c; padding: 16px; }
#ajuda > div { max-width: 420px; padding: 20px; background: var(--caixa);
  border: 1px solid var(--ouro); border-radius: 14px; }
#ajuda p { margin: 8px 0; }

@media (min-width: 1001px) {
  body.design:not([data-cheia]):not([data-largo]) { grid-template-columns: minmax(0,1fr) 320px !important; }
  body.design.mestre:not([data-cheia]):not([data-largo]) { grid-template-columns: 260px minmax(0,1fr) 320px !important; }
  body.design.mestre.sem-esq:not([data-cheia]) { grid-template-columns: minmax(0,1fr) 320px !important; }
  body.design.sem-dir:not([data-cheia]) { grid-template-columns: minmax(0,1fr) !important; }
  body.design.mestre.sem-dir:not([data-cheia]) { grid-template-columns: 260px minmax(0,1fr) !important; }
  body.design.mestre.sem-dir.sem-esq:not([data-cheia]) { grid-template-columns: minmax(0,1fr) !important; }
  body.design.sem-esq:not([data-cheia]) > #esq, body.design.sem-dir:not([data-cheia]) > #dir { display: none !important; }
}
@media (max-width: 760px) { #topo .soPc { display: none; } }`;
document.body.append(css);
document.body.classList.add('design');

// ───── Selecionado ─────
const selecionado = () =>
  E.personagens.find((p) => p.id === sel) || (mestre && E.inimigos.find((q) => q.id === selI));

function desmarcar() {
  sel = null;
  selI = null;
  tool = 'mover';
  tela();
}

const podeMexer = (o) => mestre || (E.personagens.includes(o) && podeEditar(o));

// move usando o mesmo caminho do toque, para respeitar paredes, turnos e limites
function andar(dx, dy) {
  const o = selecionado();
  if (!o || !podeMexer(o)) return;
  const i = o.x + dx;
  const j = o.y + dy;
  if (i < 0 || j < 0 || i >= W || j >= H) return;
  if ([...E.personagens, ...E.inimigos].some((q) => q.x === i && q.y === j)) return;
  const r = c.getBoundingClientRect();
  tool = 'mover';
  cliqueAntes({
    clientX: r.left + ((i + 0.5) / W) * r.width,
    clientY: r.top + ((j + 0.5) / H) * r.height,
  });
}

// ───── Desfazer movimento ─────
const passos = [];
let posicoes = {};
const pecas = () => (mestre ? [...E.personagens, ...E.inimigos] : E.personagens.filter(podeEditar));
const fotografar = () =>
  (posicoes = Object.fromEntries(pecas().map((o) => [o.id, { x: o.x, y: o.y }])));

const salvarAntes = salvar;
salvar = () => {
  salvarAntes();
  for (const o of pecas()) {
    const de = posicoes[o.id];
    if (de && (de.x !== o.x || de.y !== o.y)) passos.push({ id: o.id, ...de });
  }
  passos.splice(0, passos.length - 30);
  fotografar();
};

function desfazer() {
  const passo = passos.pop();
  const o = passo && pecas().find((q) => q.id === passo.id);
  if (!o) return avisar('Nada para desfazer.');
  o.x = passo.x;
  o.y = passo.y;
  posicoes = {}; // não registra o próprio desfazer
  salvar();
  tela();
}

// ───── Cabeçalho ─────
const topo = el('header');
topo.id = 'topo';
const selo = el('span', '', 'selo');
const casaAtual = el('span');
casaAtual.id = 'casaAtual';

function alternarLado(classe) {
  document.body.classList.toggle(classe);
  try {
    localStorage.setItem(classe, document.body.classList.contains(classe) ? '1' : '');
  } catch {
    // sem armazenamento: vale só nesta visita
  }
}
for (const classe of ['sem-esq', 'sem-dir']) {
  try {
    if (localStorage.getItem(classe)) document.body.classList.add(classe);
  } catch {
    // ignora
  }
}

const botaoEsq = botao('☰ Ferramentas', () => alternarLado('sem-esq'));
const botaoDir = botao('▤ Painel', () => alternarLado('sem-dir'));
botaoEsq.classList.add('soPc');
botaoDir.classList.add('soPc');

function ajuda() {
  const veu = el('div');
  veu.id = 'ajuda';
  const caixa = el('div');
  caixa.append(
    el('h2', 'Atalhos'),
    ...[
      'Tocar de novo no boneco selecionado: desmarcar',
      'Esc: desmarcar',
      'Setas: andar um quadrado',
      'Ctrl + Z: desfazer movimento',
      'Ctrl + roda do mouse: zoom',
      'Segurar no mapa: sinal para o grupo',
    ].map((t) => el('p', t)),
    botao('Fechar', () => veu.remove()),
  );
  veu.append(caixa);
  veu.onclick = (e) => e.target === veu && veu.remove();
  document.body.append(veu);
}

topo.append(
  el('strong', '⚔ ' + CONFIG.titulo),
  selo,
  el('span', '', 'espaco'),
  casaAtual,
  botao('↩ Desfazer', desfazer),
  botaoEsq,
  botaoDir,
  botao('❔', ajuda),
);
document.body.prepend(topo);

// ───── Barra do selecionado ─────
const barra = el('div');
barra.id = 'escolhido';
$('wrap').parentElement.before(barra);

function centralizar(o) {
  const mapa = $('wrap');
  mapa.scrollTo({
    left: ((o.x + 0.5) / W) * c.clientWidth - mapa.clientWidth / 2,
    top: ((o.y + 0.5) / H) * c.clientHeight - mapa.clientHeight / 2,
    behavior: 'smooth',
  });
}

function mudarVida(n) {
  const o = selecionado();
  if (!o || !podeMexer(o)) return;
  const maximo = o.max || o.vidaMax || Math.max(20, o.vida);
  o.vida = Math.max(0, Math.min(maximo, o.vida + n));
  salvar();
  tela();
}

function duplicar() {
  const o = E.inimigos.find((q) => q.id === selI);
  if (!o) return;
  const base = o.nome.replace(/ \d+$/, '');
  let n = 2;
  while (E.inimigos.some((q) => q.nome === base + ' ' + n)) n++;
  const copia = { ...o, id: novoId(), nome: base + ' ' + n, x: Math.min(W - 1, o.x + 1) };
  E.inimigos.push(copia);
  selI = copia.id;
  salvar();
  tela();
}

function desenharBarra() {
  const o = selecionado();
  barra.hidden = !o;
  if (!o) return barra.replaceChildren();
  const inimigo = E.inimigos.includes(o);
  barra.replaceChildren(
    el('b', `${inimigo ? '👹' : '🧙'} ${o.nome} · vida ${o.vida}`),
    ...(podeMexer(o) ? [botao('−1', () => mudarVida(-1)), botao('+1', () => mudarVida(1))] : []),
    botao('🎯 Centralizar', () => centralizar(o)),
    ...(mestre && inimigo ? [botao('⧉ Duplicar', duplicar)] : []),
    botao('✕ Desmarcar', desmarcar),
  );
}

// ───── Busca de personagens ─────
const busca = el('input');
busca.id = 'buscaPersonagem';
busca.placeholder = '🔎 Buscar personagem';
function filtrar() {
  const termo = busca.value.trim().toLowerCase();
  for (const b of $('lista').querySelectorAll('button')) {
    b.hidden = !!termo && !b.textContent.toLowerCase().includes(termo);
  }
}
busca.oninput = filtrar;
$('lista').before(busca);

// ───── Zoom ─────
let zoom = 100;
function aplicarZoom(valor) {
  zoom = Math.max(60, Math.min(300, valor));
  c.style.width = zoom + '%';
}
$('zoom').hidden = true;
$('zoom').after(
  botao('➖', () => aplicarZoom(zoom - 25)),
  botao('⤢ Ajustar', () => aplicarZoom(100)),
  botao('➕', () => aplicarZoom(zoom + 25)),
);
$('wrap').addEventListener(
  'wheel',
  (e) => {
    if (!e.ctrlKey) return;
    e.preventDefault();
    aplicarZoom(zoom + (e.deltaY < 0 ? 15 : -15));
  },
  { passive: false },
);

// ───── Tocar de novo para desmarcar ─────
let apertou = null;
let arrastou = false;
let ultimoToque = 0;
c.addEventListener('pointerdown', (e) => {
  apertou = { x: e.clientX, y: e.clientY };
  arrastou = false;
});
c.addEventListener('pointermove', (e) => {
  const [i, j] = casa(e);
  casaAtual.textContent = `casa ${i + 1}, ${j + 1}`;
  if (apertou && e.buttons && Math.hypot(e.clientX - apertou.x, e.clientY - apertou.y) > 8) {
    arrastou = true;
  }
});

const cliqueAntes = c.onclick;
c.onclick = (e) => {
  // o toque no celular dispara duas vezes; a segunda não conta
  const repetido = Date.now() - ultimoToque < 500;
  ultimoToque = Date.now();
  const o = selecionado();
  if (!repetido && !arrastou && tool === 'mover' && o) {
    const [i, j] = casa(e);
    if (o.x === i && o.y === j) return desmarcar();
  }
  cliqueAntes(e);
};

// ───── Teclado ─────
const SETAS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
addEventListener('keydown', (e) => {
  if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
  if (e.key === 'Escape') return $('ajuda') ? $('ajuda').remove() : desmarcar();
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    return desfazer();
  }
  if (SETAS[e.key] && selecionado()) {
    e.preventDefault();
    andar(...SETAS[e.key]);
  }
});

// ───── Atualização da tela ─────
const telaAntes = tela;
tela = () => {
  telaAntes();
  selo.textContent = mestre ? '👑 Mestre' : '🧝 Jogador';
  botaoEsq.hidden = !mestre;
  fotografar();
  desenharBarra();
  filtrar();
};
tela();
