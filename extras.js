// ═══════════════════════════════════════════════════════════════
//  EXTRAS: painéis laterais, poderes, sussurros, régua e sinais
//  (XP, iniciativa e condições ficam no jogo.js)
// ═══════════════════════════════════════════════════════════════
import { getApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {
  getAuth,
  onAuthStateChanged,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import {
  getDatabase,
  ref,
  set,
  onValue,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js';

// ───── 1. Ajudantes e estado ─────
const el = (tag, texto) => {
  const e = document.createElement(tag);
  if (texto) e.textContent = texto;
  return e;
};
const gravar = (caminho, valor) =>
  set(ref(getDatabase(getApp()), caminho), valor).catch(
    (e) => ($('msg').textContent = 'Não salvou: ' + e.code),
  );

let sinal = null;
let regua = null;
let medindo = false;
let espera;
let segurou = false;
const rascunho = { para: '', texto: '' }; // sussurro sendo escrito

// ───── 2. Visual ─────
const css = el('style');
css.textContent = `
body.mestre #esq { padding: 8px }
body.mestre #esq button { min-height: 30px !important; padding: 3px 6px; font-size: 12px }
#tudo, #ferr { display: none }

/* telas menores */
@media (max-width: 760px) {
  body.mestre #ferr {
    display: block; position: fixed; left: 0; top: 45%; z-index: 46;
    padding: 12px 6px; writing-mode: vertical-rl;
  }
  body.mestre #esq {
    display: block !important; position: fixed; top: 0; left: 0; bottom: 0;
    width: min(330px, 90vw); overflow: hidden auto; z-index: 45; box-sizing: border-box;
    transform: translateX(-110%); visibility: hidden;
  }
  body.mestre[data-esq="1"] #esq { transform: none; visibility: visible }
  body.mestre[data-esq="1"] #ferr { left: min(330px, 90vw) }
}

/* telas maiores */
@media (min-width: 761px) {
  body.mestre:not([data-largo]):not([data-cheia]) { grid-template-columns: minmax(0, 1fr) !important }
  body.mestre:not([data-largo]):not([data-cheia]) > main { width: 95%; margin: 0 auto }
  body.mestre:not([data-largo]):not([data-cheia]) > #esq {
    display: block !important; position: fixed; top: 0; left: 0; bottom: 0;
    width: min(330px, 90vw); overflow: hidden auto; z-index: 45; box-sizing: border-box;
    transform: translateX(-110%); visibility: hidden;
  }
  body.mestre[data-esq="1"]:not([data-largo]):not([data-cheia]) > #esq { transform: none; visibility: visible }
  body.mestre:not([data-largo]):not([data-cheia]) > #ferr {
    display: block; position: fixed; left: 0; top: 45%; z-index: 46;
    writing-mode: vertical-rl; padding: 14px 6px;
  }
  body.mestre[data-esq="1"]:not([data-largo]):not([data-cheia]) > #ferr { left: min(330px, 90vw) }

  body.mestre #esq #tools { display: grid !important; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px }
  body.mestre #esq #tools[hidden] { display: none !important }
  body.mestre #esq .sub, body.mestre #esq #abasE, body.mestre #esq #grupos { flex-wrap: wrap }
  body.mestre #esq button { min-width: 0; overflow-wrap: anywhere }

  body.mestre:not([data-cheia]) > #dir {
    display: block !important; position: fixed; top: 0; right: 0; bottom: 0;
    width: min(360px, 90vw); overflow-y: auto; z-index: 45; box-sizing: border-box;
    transform: translateX(110%); visibility: hidden;
  }
  body.mestre.aberto:not([data-cheia]) > #dir { transform: none; visibility: visible }
  body.mestre:not([data-cheia]) > #tudo {
    display: block; position: fixed; right: 0; top: 45%; z-index: 46;
    writing-mode: vertical-rl; padding: 14px 8px;
  }
  body.mestre.aberto:not([data-cheia]) > #tudo { right: min(360px, 90vw) }
  body.mestre #dir > #heroiPainel + .bar { display: none }
  body.mestre #dir #pFicha, body.mestre #dir #pDados, body.mestre #dir #pOrdem { display: block !important }
}

#heroiPainel input, #heroiPainel select, #heroiPainel textarea {
  width: 100%; box-sizing: border-box; margin: 2px 0;
}`;
document.body.append(css);

// ───── 3. Botões das laterais ─────
function botaoLateral(id, texto, chave) {
  const b = el('button', texto);
  b.id = id;
  b.onclick = () => (document.body.dataset[chave] = document.body.dataset[chave] ? '' : '1');
  document.body.append(b);
}
botaoLateral('ferr', '🧰 Ferramentas', 'esq');
botaoLateral('tudo', '📋 Painel', 'aberto');

new MutationObserver(() =>
  document.body.classList.toggle('aberto', !!document.body.dataset.aberto && mestre),
).observe(document.body, { attributes: true, attributeFilter: ['data-aberto', 'class'] });

// ───── 4. Poderes e sussurros ─────
const caixa = el('div');
caixa.id = 'heroiPainel';
$('dir').prepend(caixa);

function cartaDePoderes(p) {
  const d = carta(
    linha('✨ Poderes de ' + p.nome),
    ...(p.poderes || []).map((t, k) => {
      const l = linha('✦ ' + t + ' ');
      if (mestre)
        l.append(
          botao('✖', () => {
            p.poderes = p.poderes.filter((_, n) => n !== k);
            salvar();
            tela();
          }),
        );
      return l;
    }),
  );

  if (mestre) {
    const novo = el('input');
    novo.placeholder = 'Novo poder (Enter)';
    novo.onchange = () => {
      const t = novo.value.trim();
      if (!t) return;
      p.poderes = [...(p.poderes || []), t];
      novo.blur();
      salvar();
      tela();
    };
    d.append(novo);
  }
  return d;
}

function formularioDeSussurro() {
  const para = el('select');
  for (const p of E.personagens.filter((p) => p.dono)) {
    const o = el('option', p.nome);
    o.value = p.dono;
    para.append(o);
  }
  if (rascunho.para) para.value = rascunho.para;
  para.onchange = () => (rascunho.para = para.value);

  const msg = el('textarea');
  msg.placeholder = 'Mensagem secreta';
  msg.maxLength = 600;
  msg.value = rascunho.texto;
  msg.oninput = () => (rascunho.texto = msg.value);

  const enviar = botao('🤫 Enviar', () => {
    const texto = msg.value.trim();
    if (!para.value || !texto) return;
    gravar('sussurros/' + para.value, { t: Date.now(), texto });
    msg.value = rascunho.texto = '';
    $('msg').textContent = 'Sussurro enviado.';
  });

  return [el('h2', 'Sussurro'), para, msg, enviar];
}

function painel() {
  const meus = E.personagens.filter((p) => mestre || podeEditar(p));
  const cartas = meus.filter((p) => mestre || p.poderes?.length).map(cartaDePoderes);
  caixa.replaceChildren(...cartas, ...(mestre ? formularioDeSussurro() : []));
}

// ───── 5. Barras de vida, régua e sinal no mapa ─────
function escondido(o) {
  if (mestre) return false;
  if (E.nevoa[o.y]?.[o.x] === '1') return true;
  return x.getImageData(o.x * S + 2, o.y * S + 2, 1, 1).data.join() === '2,3,4,255';
}

function desenharVida(o) {
  const heroi = E.personagens.includes(o);
  if (!heroi && !mestre) return;

  const max = heroi ? o.vidaMax || Math.max(20, o.vida) : o.max;
  const f = Math.max(0, Math.min(1, o.vida / max));
  x.fillStyle = '#000c';
  x.fillRect(o.x * S + 4, o.y * S + 1, 32, 5);
  x.fillStyle = f > 0.5 ? '#3c5' : f > 0.25 ? '#eb3' : '#e33';
  x.fillRect(o.x * S + 5, o.y * S + 2, 30 * f, 3);
}

function desenharRegua() {
  const [a, b, d, e] = regua;
  const n = Math.max(Math.abs(d - a), Math.abs(e - b));

  x.strokeStyle = '#ffe36e';
  x.lineWidth = 3;
  x.beginPath();
  x.moveTo(a * S + 20, b * S + 20);
  x.lineTo(d * S + 20, e * S + 20);
  x.stroke();
  x.setLineDash([6, 6]);
  x.beginPath();
  x.arc(a * S + 20, b * S + 20, Math.hypot(d - a, e - b) * S, 0, 7);
  x.stroke();
  x.setLineDash([]);

  x.font = 'bold 18px system-ui';
  x.fillStyle = '#000c';
  x.fillRect(d * S - 30, e * S - 24, 100, 22);
  x.fillStyle = '#fff';
  x.fillText(`${n} qd · ${n * 1.5} m`, d * S + 20, e * S - 7);
}

function desenharSinal() {
  x.strokeStyle = '#43e0ff';
  x.lineWidth = 5;
  x.beginPath();
  x.arc(sinal.i * S + 20, sinal.j * S + 20, 10 + ((Date.now() / 12) % 34), 0, 7);
  x.stroke();
  x.font = 'bold 14px system-ui';
  x.fillStyle = '#fff';
  x.fillText(sinal.nome, sinal.i * S + 20, sinal.j * S - 4);
}

const desenharAntes = desenhar;
desenhar = () => {
  desenharAntes();
  x.textAlign = 'center';
  [...E.personagens, ...E.inimigos.filter((q) => mestre || q.visivel)]
    .filter((o) => !escondido(o))
    .forEach(desenharVida);
  if (regua) desenharRegua();
  if (sinal) desenharSinal();
  x.lineWidth = 1;
  x.font = 'bold 14px system-ui';
};

// ───── 6. Régua e toque longo (sinalizar) ─────
const bRegua = botao('📏 Régua', () => {
  tool = tool === 'regua' ? 'mover' : 'regua';
  regua = null;
  tela();
});
$('zoom').after(bRegua);

function esperarToqueLongo(e, i, j) {
  const { clientX, clientY } = e;
  const soltar = () => {
    clearTimeout(espera);
    removeEventListener('pointerup', soltar);
    removeEventListener('pointercancel', soltar);
    c.removeEventListener('pointermove', mexer);
  };
  const mexer = (m) => {
    if (Math.hypot(m.clientX - clientX, m.clientY - clientY) > 12) soltar();
  };

  clearTimeout(espera);
  espera = setTimeout(() => {
    segurou = true;
    soltar();
    const nome = atual()?.nome || (mestre ? 'Mestre' : 'Jogador');
    gravar('sinais/ultimo', { i, j, t: Date.now(), nome });
  }, 600);

  addEventListener('pointerup', soltar);
  addEventListener('pointercancel', soltar);
  c.addEventListener('pointermove', mexer);
}

c.addEventListener('pointerdown', (e) => {
  const [i, j] = casa(e);
  segurou = false;

  if (tool === 'regua') {
    medindo = true;
    regua = [i, j, i, j];
    return desenhar();
  }
  if (tool === 'mover') esperarToqueLongo(e, i, j);
});

c.addEventListener('pointermove', (e) => {
  if (!medindo) return;
  [regua[2], regua[3]] = casa(e);
  desenhar();
});
addEventListener('pointerup', () => (medindo = false));

const cliqueAntes = c.onclick;
c.onclick = (e) => {
  if (tool !== 'regua' && !segurou) cliqueAntes(e);
};

// ───── 7. Atualização da tela ─────
const telaAntes = tela;
tela = () => {
  telaAntes();

  if (tool === 'regua') c.style.touchAction = 'none';
  else regua = null;
  bRegua.classList.toggle('on', tool === 'regua');

  const foco = document.activeElement;
  if (!(caixa.contains(foco) && /INPUT|SELECT|TEXTAREA/.test(foco.tagName))) painel();
};

// ───── 8. Banco de dados ─────
let parar = [];
let pisca;
let apagar;

function mostrarSussurro(v) {
  if (!v || localStorage.getItem('sussurro') == v.t) return;
  $('sussurro')?.remove();

  const d = el('div');
  d.id = 'sussurro';
  d.style.cssText =
    'position:fixed;inset:0;z-index:90;display:grid;place-content:center;gap:12px;' +
    'background:#000d;color:#fff;text-align:center;padding:24px';
  d.append(
    el('h2', '🤫 O mestre sussurra…'),
    el('p', v.texto),
    botao('Fechar', () => {
      localStorage.setItem('sussurro', v.t);
      d.remove();
    }),
  );
  document.body.append(d);
}

onAuthStateChanged(getAuth(getApp()), (u) => {
  parar.forEach((f) => f());
  parar = [];
  if (!u) return;

  const ouvir = (caminho, receber) =>
    parar.push(
      onValue(
        ref(getDatabase(getApp()), caminho),
        (s) => receber(s.val()),
        () => {},
      ),
    );

  // ignora o sinal antigo da primeira leitura (não depende do relógio do aparelho)
  let ultimo;
  ouvir('sinais/ultimo', (v) => {
    const primeira = ultimo === undefined;
    const novo = v && v.t !== ultimo;
    ultimo = v?.t ?? 0;
    if (primeira || !novo) return;

    sinal = v;
    clearInterval(pisca);
    clearTimeout(apagar);
    pisca = setInterval(desenhar, 60);
    apagar = setTimeout(() => {
      clearInterval(pisca);
      sinal = null;
      desenhar();
    }, 3000);
  });

  ouvir('sussurros/' + u.uid, mostrarSussurro);
});

tela();
