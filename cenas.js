// ───── Cenários do mestre (abas e setas) e mapa maior ─────
import { getApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {
  getAuth,
  onAuthStateChanged,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import {
  getDatabase,
  ref,
  get,
  set,
  update,
  onValue,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js';

const el = (tag, texto) => {
  const e = document.createElement(tag);
  if (texto) e.textContent = texto;
  return e;
};

const db = getDatabase(getApp());
const banco = (caminho) => ref(db, caminho);
const gerarId = () => Date.now().toString(36);
const avisar = (texto) => ($('msg').textContent = texto);
const erro = (e) => avisar('Não consegui trocar o cenário: ' + (e.code || e.message));

// Mantém a mesma estrutura pública usada por online.js ao sincronizar inimigos.
// A lista é filtrada para que os jogadores recebam apenas inimigos visíveis.
function prepararInimigosVisiveis(inimigos) {
  return Object.values(inimigos || {})
    .filter((q) => q && q.visivel)
    .map(({ id, nome, icone, chefe, x, y, boneco }) => ({
      id, nome, icone, chefe, x, y, boneco,
    }));
}

let cenas = {};
let atualId = null;
let ocupado = false;
let parar = [];

// ───── Visual ─────
const css = el('style');
css.textContent = `
#cenas { display: flex; gap: 4px; overflow-x: auto; margin: 4px 0 }
#cenas button { white-space: nowrap; flex: none }
#moldura { position: relative }
#moldura > button {
  position: absolute; top: 50%; transform: translateY(-50%); z-index: 4;
  width: 44px; height: 72px; font-size: 24px; opacity: .85;
}
#anterior { left: 4px }
#proximo { right: 4px }

@media (min-width: 1001px) {
  body, body.mestre { max-width: none !important; gap: 8px; padding: 8px }
  body { grid-template-columns: minmax(0, 1fr) 270px !important }
  body.mestre { grid-template-columns: 230px minmax(0, 1fr) 270px !important }
  main h1 { display: none }
  #wrap { max-height: calc(100dvh - 150px) !important }

  body[data-largo]:not([data-cheia]) {
    grid-template-columns: minmax(0, 1fr) !important;
    max-width: 92vw !important;
    margin-inline: auto !important;
  }
  body[data-largo]:not([data-cheia]) > aside { display: none !important }
}

@media (max-width: 1000px) { #largo { display: none } }`;
document.body.append(css);

// ───── Barra de cenários e setas ─────
const barra = el('div');
const moldura = el('div');
barra.id = 'cenas';
moldura.id = 'moldura';
$('wrap').before(barra, moldura);

const volta = botao('◀', () => passo(-1));
const segue = botao('▶', () => passo(1));
volta.id = 'anterior';
segue.id = 'proximo';
moldura.append(volta, $('wrap'), segue);

// ───── Botão do mapa grande ─────
const largo = botao('⬌ Mapa grande', () => {
  const corpo = document.body;

  if (corpo.dataset.largo) delete corpo.dataset.largo;
  else corpo.dataset.largo = '1';

  largo.textContent = corpo.dataset.largo ? '⬌ Mostrar painéis' : '⬌ Mapa grande';
});
largo.id = 'largo';
$('zoom').after(largo);

// ───── Cenários ─────
const ordem = () => Object.entries(cenas).sort((a, b) => a[1].ordem - b[1].ordem);

// guarda o que está na mesa agora
async function foto() {
  const [pub, aberturas, mestreDados] = await Promise.all(
    ['publico', 'aberturas', 'mestre'].map(async (c) => (await get(banco(c))).val() || {}),
  );

  return {
    mapa: pub.mapa ?? null,
    nevoa: pub.nevoa ?? null,
    cidades: pub.cidades ?? null,
    fundo: pub.fundo ?? null,
    mundo: pub.mundo ?? null,
    cena: pub.cena ?? null,
    clima: pub.clima ?? null,
    relevo: pub.relevo ?? null,
    aberturas,
    armadilhas: mestreDados.armadilhas ?? null,
    inimigos: mestreDados.inimigos ?? null,
    lugares: Object.fromEntries(E.personagens.map((p) => [p.id, { x: p.x, y: p.y }])),
  };
}

// na primeira vez, a mesa atual vira o Cenário 1
async function garantir() {
  if (atualId && cenas[atualId]) return;

  const id = gerarId();
  cenas[id] = { nome: 'Cenário 1', ordem: Date.now() };
  atualId = id;
  await update(banco('mestre'), { ['cenas/' + id]: cenas[id], cenaAtual: id });
}

async function ir(id) {
  if (ocupado || !mestre || id === atualId || !cenas[id]) return;
  if (!confirm('Levar a mesa para "' + cenas[id].nome + '"?')) return;
  ocupado = true;

  try {
    const d = cenas[id].dados || {};
    const mudancas = {
      'mestre/cenaAtual': id,
      ['mestre/cenas/' + atualId + '/dados']: await foto(),
      aberturas: d.aberturas ?? null,
      visiveis: prepararInimigosVisiveis(d.inimigos),
    };

    for (const k of ['mapa', 'nevoa', 'cidades', 'fundo', 'mundo', 'cena', 'clima', 'relevo']) {
      mudancas['publico/' + k] = d[k] ?? null;
    }
    for (const k of ['armadilhas', 'inimigos']) {
      mudancas['mestre/' + k] = d[k] ?? null;
    }
    for (const p of E.personagens) {
      const lugar = d.lugares?.[p.id];
      if (!lugar) continue;
      mudancas['personagens/' + p.id + '/x'] = lugar.x;
      mudancas['personagens/' + p.id + '/y'] = lugar.y;
    }

    selI = null;
    tool = 'mover';
    await update(ref(db), mudancas);
    avisar('Cenário: ' + cenas[id].nome);
  } catch (e) {
    erro(e);
  }
  ocupado = false;
}

async function passo(n) {
  try {
    await garantir();
  } catch (e) {
    return erro(e);
  }

  const lista = ordem();
  const alvo = lista[lista.findIndex(([id]) => id === atualId) + n];

  if (alvo) ir(alvo[0]);
  else avisar(n > 0 ? 'Este é o último cenário. Use + Cenário.' : 'Este é o primeiro cenário.');
}

// ───── Criar, renomear e excluir ─────
async function novo() {
  const nome = prompt('Nome do novo cenário');
  if (!nome) return;

  try {
    await garantir();
    await set(banco('mestre/cenas/' + gerarId()), { nome, ordem: Date.now() });
  } catch (e) {
    erro(e);
  }
}

async function renomear() {
  try {
    await garantir();
    const nome = prompt('Novo nome', cenas[atualId].nome);
    if (nome) await set(banco('mestre/cenas/' + atualId + '/nome'), nome);
  } catch (e) {
    erro(e);
  }
}

function excluir() {
  const nome = prompt('Digite o nome do cenário a excluir (não pode ser o atual)');
  if (!nome) return;

  const achado = ordem().find(([id, v]) => id !== atualId && v.nome === nome);
  if (achado) set(banco('mestre/cenas/' + achado[0]), null).catch(erro);
  else avisar('Não achei esse cenário.');
}

// ───── Tela ─────
function desenharAbas() {
  const lista = ordem();
  const n = lista.findIndex(([id]) => id === atualId);

  barra.hidden = volta.hidden = segue.hidden = !mestre;
  volta.disabled = n <= 0;
  segue.disabled = n < 0 || n >= lista.length - 1;

  barra.replaceChildren(
    ...lista.map(([id, v]) => botao(v.nome, () => ir(id), id === atualId)),
    botao('+ Cenário', novo),
    botao('✏️', renomear),
    botao('🗑️', excluir),
  );
}

const telaAntes = tela;
tela = () => {
  telaAntes();
  desenharAbas();
};

// ───── Banco de dados ─────
onAuthStateChanged(getAuth(getApp()), (u) => {
  parar.forEach((f) => f());
  parar = [];
  if (!u) return;

  // só os mestres conseguem ler estes caminhos
  const ouvir = (caminho, receber) =>
    parar.push(
      onValue(
        banco(caminho),
        (s) => {
          receber(s.val());
          desenharAbas();
        },
        () => {},
      ),
    );

  ouvir('mestre/cenas', (v) => (cenas = v || {}));
  ouvir('mestre/cenaAtual', (v) => (atualId = v));
});

desenharAbas();
