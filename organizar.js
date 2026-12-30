// Organização e visual limpo (carrega por último; não substitui os outros arquivos)
import { getApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {
  getDatabase,
  ref,
  onValue,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js';

const el = (t, txt) => {
  const e = document.createElement(t);
  if (txt) e.textContent = txt;
  return e;
};
const css = el(
  'style',
  `
body>aside{box-shadow:none!important;border:1px solid #5a4a2e!important;border-radius:10px!important}
body button{border:1px solid #5a4a2e;border-radius:8px;box-shadow:none;clip-path:none}
body button.on{background:#6e1418;border-color:#c9a45c;box-shadow:none}
body button.perigo{background:#3a0d0f;border-color:#b0353c;color:#ffd5d5}
body .carta{box-shadow:none;border:1px solid #3d3324;border-radius:10px}
body h1,body h2{text-shadow:none;letter-spacing:0;border-image:none}
body #wrap{box-shadow:none;border-width:3px;outline:0}
#grupos{display:flex;gap:4px;margin-bottom:6px}#grupos button{flex:1;min-height:44px}
body #abasE .fora{display:none!important}
body .dobrado{display:none!important}
#pMundo h2,#pEfeitos h2,#pLoja h2{cursor:pointer}
#pMundo h2::after,#pEfeitos h2::after,#pLoja h2::after{content:' ▾'}
body h2.fechado::after{content:' ▸'}
body #bolsaBotao{position:static;writing-mode:horizontal-tb;padding:8px 12px}
body #abaBotao{display:none!important}
body #abaPainel{position:static;width:auto;transform:none;visibility:visible;padding:0;border:0;background:transparent!important;transition:none}
#msg:not(:empty){position:fixed;right:12px;bottom:80px;z-index:65;max-width:min(320px,80vw);padding:10px 14px;background:#17130f;border:1px solid #c9a45c;border-radius:10px}
body #msg.sumiu{display:none}`,
);
document.body.append(css);

// mestre: 6 abas em 3 grupos
const GRUPOS = {
  '🗺️ Construir': ['pMapa', 'pMundo', 'pRelevo'],
  '👹 Personagens': ['pIni', 'pLoja', 'pJogo'],
  '🎭 Narrar': ['pEfeitos', 'pSes', 'pBackup'],
};
const grupos = el('div');
grupos.id = 'grupos';
$('abasE').before(grupos);
for (const [nome, paginas] of Object.entries(GRUPOS)) {
  const b = el('button', nome);
  b.onclick = () => {
    const p = paginas.find((id) => $(id));
    if (p) {
      abaE = p;
      tool = 'mover';
      tela();
    }
  };
  grupos.append(b);
}

// botões do mapa num lugar só
const barraMapa = $('zoom').parentElement;
const cheia = [...document.body.children].find(
  (b) => b.tagName === 'BUTTON' && b.textContent.includes('Tela cheia'),
);
if (cheia) {
  cheia.removeAttribute('style');
  barraMapa.append(cheia);
}
if ($('bolsaBotao')) barraMapa.append($('bolsaBotao'));
if ($('nav') && $('bolsaBotao')) {
  const b = el('button', '🎒 Bolsa');
  b.onclick = () => $('bolsaBotao').click();
  $('nav').append(b);
}

// uma ficha só: a ficha completa passa para dentro da aba História
(function unir(n) {
  const painel = $('abaPainel'),
    abrir = [...$('pFicha').querySelectorAll('button')].find((b) =>
      b.textContent.includes('ficha completa'),
    );
  if (painel && abrir) abrir.replaceWith(painel);
  else if (n < 50) setTimeout(() => unir(n + 1), 200);
})(0);

// Girar só aparece na escuridão
const girar = () => [...barraMapa.children].find((b) => b.textContent.includes('Girar'));
if (girar()) girar().hidden = true;
onValue(
  ref(getDatabase(getApp()), 'publico/mundo/amb'),
  (s) => {
    if (girar()) girar().hidden = s.val() !== 'escuro';
  },
  () => {},
);

// seções que abrem e fecham, e botões de excluir em vermelho
const fechadas = new Set();
function arrumar() {
  for (const id of ['pMundo', 'pEfeitos', 'pLoja']) {
    let fechada = false;
    for (const f of $(id)?.children || []) {
      if (f.tagName === 'H2') {
        fechada = fechadas.has(f.textContent);
        f.classList.toggle('fechado', fechada);
      } else f.classList.toggle('dobrado', fechada);
    }
  }
  for (const b of document.querySelectorAll('button'))
    b.classList.toggle('perigo', /^(🗑|Remover|Excluir|Descartar)/.test(b.textContent));
}
document.addEventListener('click', (e) => {
  const h = e.target.closest('#pMundo>h2,#pEfeitos>h2,#pLoja>h2');
  if (!h) return;
  if (!fechadas.delete(h.textContent)) fechadas.add(h.textContent);
  arrumar();
});

// avisos somem sozinhos (os que têm botão ficam)
let some;
new MutationObserver(() => {
  const m = $('msg');
  m.classList.remove('sumiu');
  clearTimeout(some);
  if (!m.querySelector('button')) some = setTimeout(() => m.classList.add('sumiu'), 5000);
}).observe($('msg'), { childList: true, characterData: true, subtree: true });

const telaAntes = tela;
tela = () => {
  telaAntes();
  const atual = Object.values(GRUPOS).findIndex((g) => g.includes(abaE));
  [...grupos.children].forEach((b, k) => b.classList.toggle('on', k === atual));
  for (const b of $('abasE').children)
    b.classList.toggle('fora', !Object.values(GRUPOS)[atual]?.includes(b.dataset.p));
  arrumar();
};
let agendado;
new MutationObserver(() => {
  clearTimeout(agendado);
  agendado = setTimeout(arrumar, 30);
}).observe(document.body, { childList: true, subtree: true });
tela();
