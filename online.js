import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  onAuthStateChanged,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import {
  getDatabase,
  ref,
  set,
  get,
  push,
  onValue,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js';

const app = initializeApp({
  apiKey: 'AIzaSyC8QWixj_CAJfW98A-4aybjZNpvRKMnxyc',
  authDomain: 'mesa-rpg-d59ac.firebaseapp.com',
  databaseURL: 'https://mesa-rpg-d59ac-default-rtdb.firebaseio.com',
  projectId: 'mesa-rpg-d59ac',
  storageBucket: 'mesa-rpg-d59ac.firebasestorage.app',
  messagingSenderId: '723540778209',
  appId: '1:723540778209:web:9fb76b757178bf3ae52ba0',
});
const auth = getAuth(app),
  db = getDatabase(app);
let uid,
  chefe = false,
  pronto = false,
  agendado = false;

const R = {},
  cache = {};

const tela0 = document.createElement('div');
tela0.style.cssText =
  'position:fixed;inset:0;z-index:9;display:grid;place-content:center;gap:12px;background:var(--bg);text-align:center;padding:20px';
const aviso = document.createElement('div'),
  entrar = document.createElement('button');
entrar.textContent = 'Entrar com Google';
aviso.textContent = 'Entre para jogar.';
entrar.onclick = () =>
  signInWithPopup(auth, new GoogleAuthProvider()).catch(
    (e) => (aviso.textContent = 'Não foi possível entrar: ' + e.code),
  );
tela0.append(aviso, entrar);
document.body.append(tela0);

const falha = (e) =>
  ($('msg').textContent = 'Erro no banco: ' + (e.code || e.message) + '. Confira as regras.');

// ───── forma estável (o Firebase ordena as chaves e descarta listas vazias) ─────
const norm = (v) =>
  Array.isArray(v)
    ? v.length
      ? v.map(norm)
      : null
    : v && typeof v === 'object'
      ? Object.fromEntries(
          Object.keys(v)
            .sort()
            .map((k) => [k, norm(v[k])])
            .filter(([, x]) => x !== null && x !== undefined),
        )
      : v;

const txt = (v) => JSON.stringify(norm(v) ?? null);

function desejado() {
  const d = {};
  if (chefe) {
    d['publico/terrenos'] = E.terrenos;
    d['publico/turno'] = { rodada: E.rodada, vez: E.vez };
    d['publico/cidades'] = E.cidades;
    E.mapa.forEach((l, j) => (d['publico/mapa/' + j] = l));
    E.nevoa.forEach((l, j) => (d['publico/nevoa/' + j] = l));
    d.visiveis = E.inimigos
      .filter((q) => q.visivel)
      .map(({ id, nome, icone, chefe, x, y, boneco, estados }) => ({
        id,
        nome,
        icone,
        chefe,
        x,
        y,
        boneco,
        estados,
      }));
    for (const k of ['inimigos', 'tipos', 'diario', 'eventos']) d['mestre/' + k] = E[k];
  }
  E.personagens.forEach((p, k) => {
    if (!p.dono) p.dono = uid;
    if (chefe) p.ord = k;
    else p.ord ??= Date.now();
    if (chefe || p.dono === uid) d['personagens/' + p.id] = p;
  });
  return d;
}

function enviar() {
  if (!pronto) return;
  const d = desejado(),
    mud = [];
  for (const [c, v] of Object.entries(d)) if (cache[c] !== txt(v)) mud.push([c, txt(v)]);
  for (const c of Object.keys(cache))
    if (c.startsWith('personagens/') && !(c in d) && (chefe || JSON.parse(cache[c])?.dono === uid))
      mud.push([c, 'null']);
  for (const [c, t] of mud) {
    if (t === 'null') delete cache[c];
    else cache[c] = t;
  }
  for (const [c, t] of mud) set(ref(db, c), JSON.parse(t)).catch(falha);
}

function montar() {
  agendado = false;
  const pub = R.publico || {},
    m = R.mestre || {},
    lista = (o) => Object.values(o || {});
  E = ajustar({
    terrenos: pub.terrenos || { ...CONFIG.terrenos },
    mapa: [...(pub.mapa || [])],
    nevoa: [...(pub.nevoa || [])],
    cidades: lista(pub.cidades),
    rodada: pub.turno?.rodada,
    vez: pub.turno?.vez,
    personagens: lista(R.personagens).sort((a, b) => a.ord - b.ord),
    inimigos: chefe
      ? lista(m.inimigos)
      : lista(R.visiveis).map((q) => ({ ...q, visivel: true, vida: 1, max: 1, npc: true })),
    tipos: lista(m.tipos),
    diario: m.diario || '',
    eventos: lista(m.eventos),
    rolagens: Object.keys(R.rolagens || {})
      .filter((k) => k > (pub.limpouDados || ''))
      .sort()
      .reverse()
      .slice(0, 30)
      .map((k) => R.rolagens[k].t),
  });
  for (const c of Object.keys(cache)) delete cache[c];
  const guarda = (c, v) => {
    if (v !== undefined && v !== null) cache[c] = txt(v);
  };
  for (const k of ['terrenos', 'turno', 'cidades']) guarda('publico/' + k, pub[k]);
  for (const k of ['mapa', 'nevoa'])
    (pub[k] || []).forEach((l, j) => guarda('publico/' + k + '/' + j, l));
  guarda('visiveis', R.visiveis);
  for (const [k, v] of Object.entries(m)) guarda('mestre/' + k, v);
  for (const [k, v] of Object.entries(R.personagens || {})) guarda('personagens/' + k, v);
  if (
    /INPUT|TEXTAREA/.test(document.activeElement?.tagName) &&
    document.activeElement.type !== 'file'
  )
    desenhar();
  else tela();
}

onAuthStateChanged(auth, async (u) => {
  if (!u) return;
  uid = u.uid;
  aviso.textContent = 'Carregando a mesa…';
  entrar.hidden = true;
  try {
    await get(ref(db, 'mestre'));
    chefe = true;
  } catch (e) {
    chefe = false;
  }
  const nos = ['publico', 'personagens', 'rolagens', chefe ? 'mestre' : 'visiveis'],
    vistos = new Set(),
    local = E;
  nos.forEach((n) =>
    onValue(
      ref(db, n),
      (s) => {
        R[n] = s.val();
        vistos.add(n);
        if (vistos.size < nos.length) return;
        if (!pronto) {
          pronto = true;
          mestre = chefe;
          tool = 'mover';
          tela0.remove();
          window.mesaPronta = true;
          dispatchEvent(new Event('mesa-pronta'));
          if (!chefe) $('modo').hidden = true;
          // primeira vez do mestre: leva para a nuvem o que já estava salvo neste aparelho
          if (chefe && !R.publico) {
            E = local;
            E.personagens.forEach((p) => (p.dono = uid));
            salvar();
            tela();
            return;
          }
        }
        if (!agendado) {
          agendado = true;
          setTimeout(montar);
        }
      },
      (e) => {
        aviso.textContent = 'Sem acesso ao banco. Confira as regras. (' + e.code + ')';
      },
    ),
  );
});
salvar = enviar;
podeEditar = (p) => chefe || p.dono === uid;

aoRolar = (t) => {
  if (pronto) push(ref(db, 'rolagens'), { t, uid, dado: window.meuDado || null }).catch(falha);
};

// ───── carrega os outros códigos, um de cada vez e nesta ordem ─────
(async () => {
  for (const m of [
    'tema',
    'ficha',
    'medieval',
    'inimigos',
    'mundo',
    'loja',
    'dados',
    'abas',
    'cenas',
    'efeitos',
    'backup',
    'jogo',
    'extras',
    'organizar',
    'mapa3d',
  ])
    try {
      await import('./' + m + '.js');
    } catch (e) {
      console.error(m, e);
      $('msg').textContent = 'Erro ao carregar ' + m + '.js';
    }
  // acabamento limpo (vem por último para valer sobre os temas)
  const css = document.createElement('style');
  css.textContent = `body{gap:10px}body>aside{padding:12px}h2{font-size:18px;margin:10px 0 6px}
.bar,#tools{gap:6px}button,select,input:not([type=checkbox]):not([type=color]){min-height:40px;box-sizing:border-box}
.carta{padding:10px;margin:8px 0;border-radius:8px;display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.carta>div,.carta>label,.carta>progress,.carta>details{flex:1 1 100%}.carta>button{flex:1 1 auto}
#ficha{gap:8px}#ficha input:not([type=color]){max-width:100%}`;
  document.body.append(css);
  tela();
})();
