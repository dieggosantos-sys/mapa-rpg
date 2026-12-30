// visão, paredes, portas, armadilhas, arrastar, sons, mapas e inventários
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

const el = (t, txt) => {
  const e = document.createElement(t);
  if (txt) e.textContent = txt;
  return e;
};
const gravar = (c, v) =>
  set(ref(getDatabase(getApp()), c), v).catch(
    (e) => ($('msg').textContent = 'Não salvou: ' + e.code),
  );
let M = {},
  ab = {},
  arm = {},
  mapas = {},
  porta = null,
  arrasto = null,
  ignorar = false,
  parede = false;
let cfg = { teste: 12, chave: '', dano: 5 };
const k = (i, j) => i + '_' + j,
  salvarM = () => {
    gravar('publico/mundo', M);
    tela();
  };
const bloqueia = (i, j) => M.paredes?.[k(i, j)] || (M.portas?.[k(i, j)] && !ab[k(i, j)]);
function livre(a, b, c2, d) {
  // linha reta sem parede nem porta fechada
  const n = Math.max(Math.abs(c2 - a), Math.abs(d - b)) * 4;
  for (let t = 1; t < n; t++) {
    const i = Math.floor(a + 0.5 + ((c2 - a) * t) / n),
      j = Math.floor(b + 0.5 + ((d - b) * t) / n);
    if ((i !== c2 || j !== d) && (i !== a || j !== b) && bloqueia(i, j)) return false;
  }
  return true;
}
const luz = (p) => ((p.itens || []).some((i) => /tocha|lanterna/i.test(i.nome)) ? 3 : 0);
function ve(p, i, j) {
  const dx = i - p.x,
    dy = j - p.y,
    d = Math.hypot(dx, dy),
    escuro = M.amb === 'escuro';
  if (d < 1.5) return true;
  if (d > (escuro ? 4 : 3) + luz(p)) return false;
  if (escuro) {
    const a = Math.atan2(dy, dx) - (p.dir ?? Math.PI / 2);
    if (Math.cos(a) < 0.7) return false;
  }
  return livre(p.x, p.y, i, j);
}

// sons gerados no navegador
let au, chuva, tema;
addEventListener('pointerdown', () => {
  au = au || new AudioContext();
  au.resume();
  ambiente();
});
function ruido(vol, corte, laco) {
  const b = au.createBuffer(1, au.sampleRate, au.sampleRate),
    d = b.getChannelData(0);
  for (let n = 0; n < d.length; n++) d[n] = Math.random() * 2 - 1;
  const s = au.createBufferSource(),
    f = au.createBiquadFilter(),
    g = au.createGain();
  s.buffer = b;
  s.loop = laco;
  f.frequency.value = corte;
  g.gain.value = vol;
  s.connect(f).connect(g).connect(au.destination);
  s.start();
  return s;
}
function tom(freq, fim, dur, vol) {
  const o = au.createOscillator(),
    g = au.createGain();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(freq, au.currentTime);
  o.frequency.linearRampToValueAtTime(fim, au.currentTime + dur);
  g.gain.value = vol;
  o.connect(g).connect(au.destination);
  o.start();
  o.stop(au.currentTime + dur);
}
function ambiente() {
  if (!au) return;
  if (M.chuva && !chuva) chuva = ruido(0.08, 1800, true);
  if (!M.chuva && chuva) {
    chuva.stop();
    chuva = null;
  }
  if (M.tema && !tema) {
    let n = 0;
    tema = setInterval(() => tom([55, 55, 65, 49][n++ % 4], 50, 0.45, (M.vol ?? 50) * 0.0024), 500);
  }
  if (!M.tema && tema) {
    clearInterval(tema);
    tema = null;
  }
}

// desenho por cima do mapa
const desenharAntes = desenhar;
desenhar = () => {
  desenharAntes();
  const icone = (t, i, j) => {
    x.font = '28px system-ui';
    x.textAlign = 'center';
    x.fillStyle = '#fff';
    x.fillText(t, i * S + 20, j * S + 30);
  };
  for (let i = 0; i < W; i++)
    for (let j = 0; j < H; j++) {
      if (!mestre && E.nevoa[j]?.[i] === '1') continue;
      if (M.paredes?.[k(i, j)]) {
        x.fillStyle = '#3b3632';
        x.fillRect(i * S, j * S, S, S);
        x.strokeStyle = '#8a8078';
        x.strokeRect(i * S + 3, j * S + 3, S - 6, S - 6);
      }
      if (M.portas?.[k(i, j)])
        icone(ab[k(i, j)] ? '▫️' : M.portas[k(i, j)].trancada ? '🔒' : '🚪', i, j);
      if (mestre && arm[k(i, j)]) icone(arm[k(i, j)].usada ? '✖' : '⚠️', i, j);
    }
  if (!mestre && M.amb && M.amb !== 'claro') {
    const meus = E.personagens.filter(podeEditar);
    x.fillStyle = '#020304';
    for (let i = 0; i < W; i++)
      for (let j = 0; j < H; j++)
        if (!meus.some((p) => ve(p, i, j))) x.fillRect(i * S, j * S, S, S);
  }
  x.font = 'bold 14px system-ui';
  if (arrasto?.moveu) {
    x.strokeStyle = '#ffe36e';
    x.lineWidth = 4;
    x.strokeRect(arrasto.i * S + 2, arrasto.j * S + 2, S - 4, S - 4);
    x.lineWidth = 1;
  }
};

function mover(o, i, j) {
  if (o.x === i && o.y === j) return;
  if (!mestre && (bloqueia(i, j) || !livre(o.x, o.y, i, j))) {
    $('msg').textContent = 'Há uma parede ou porta no caminho.';
    return;
  }
  const motivo = window.podeAndar?.(o, i, j);
  if (motivo) {
    $('msg').textContent = motivo;
    return;
  }
  o.dir = Math.atan2(j - o.y, i - o.x);
  o.x = i;
  o.y = j;
  salvar();
  tela();
}
const peca = (i, j) =>
  (mestre && E.inimigos.find((o) => o.x === i && o.y === j)) ||
  E.personagens.find((o) => o.x === i && o.y === j && (mestre || podeEditar(o)));
c.addEventListener(
  'touchstart',
  (e) => {
    const [i, j] = casa(e.touches[0]);
    if (tool === 'm_parede' || (tool === 'mover' && peca(i, j))) e.preventDefault();
  },
  { passive: false },
);
c.addEventListener('pointerdown', (e) => {
  const [i, j] = casa(e);
  if (tool === 'm_parede' && mestre) {
    parede = true;
    M.paredes = { ...M.paredes, [k(i, j)]: true };
    desenhar();
    return;
  }
  const o = tool === 'mover' && peca(i, j);
  if (o) arrasto = { id: o.id, x: i, y: j, i, j };
});
c.addEventListener('pointermove', (e) => {
  const [i, j] = casa(e);
  if (parede) {
    M.paredes[k(i, j)] = true;
    desenhar();
  }
  if (arrasto) {
    arrasto.i = i;
    arrasto.j = j;
    arrasto.moveu = arrasto.moveu || i !== arrasto.x || j !== arrasto.y;
    desenhar();
  }
});
addEventListener('pointercancel', () => {
  arrasto = null;
  parede = false;
});
addEventListener('pointerup', (e) => {
  if (parede) {
    parede = false;
    salvarM();
  }
  const a = arrasto;
  arrasto = null;
  if (!a) return;
  if (a.moveu) {
    ignorar = true;
    setTimeout(() => (ignorar = false), 50);
    const o = [...E.inimigos, ...E.personagens].find((o) => o.id === a.id);
    if (o) mover(o, a.i, a.j);
    desenhar();
  } else if (e.pointerType === 'touch') {
    c.onclick(e);
    ignorar = true;
    setTimeout(() => (ignorar = false), 400);
  }
});

function tentar(chave) {
  const p = atual() || E.personagens.find(podeEditar),
    d = M.portas?.[porta];
  if (!p || !d) return;
  const [i, j] = porta.split('_').map(Number);
  if (Math.max(Math.abs(p.x - i), Math.abs(p.y - j)) > 1)
    return ($('msg').textContent = 'Chegue ao lado da porta.');
  if (!chave) {
    const n = 1 + Math.floor(Math.random() * 20);
    aoRolar(p.nome + ': d20=' + n + ' → ' + n);
    if (n < d.teste)
      return ($('msg').textContent = 'Tirou ' + n + '. Precisava de ' + d.teste + '.');
  }
  gravar('aberturas/' + porta, true);
  $('msg').textContent = 'A porta abriu!';
}
const cliqueAntes = c.onclick;
c.onclick = (e) => {
  if (ignorar) return;
  const [i, j] = casa(e),
    q = k(i, j);
  if (tool.startsWith('m_')) {
    if (!mestre) return;
    if (tool === 'm_porta') {
      M.portas = { ...M.portas, [q]: { teste: cfg.teste, chave: cfg.chave } };
      gravar('aberturas/' + q, null);
      salvarM();
    }
    if (tool === 'm_arm') {
      arm[q] = { dano: cfg.dano };
      gravar('mestre/armadilhas', arm);
      tela();
    }
    if (tool === 'm_apagar') {
      delete M.paredes?.[q];
      delete M.portas?.[q];
      delete arm[q];
      gravar('mestre/armadilhas', arm);
      salvarM();
    }
    return;
  }
  const d = M.portas?.[q];
  if (d && tool === 'mover') {
    porta = q;
    if (mestre) {
      abaE = 'pMundo';
      return tela();
    }
    if (!ab[q]) {
      const p = atual() || E.personagens.find(podeEditar),
        tem =
          d.chave && (p?.itens || []).some((o) => o.nome.toLowerCase() === d.chave.toLowerCase());
      const b = tem
        ? botao('🔑 Usar ' + d.chave, () => tentar(true))
        : d.trancada
          ? ''
          : botao('🎲 Tentar abrir', () => tentar(false));
      return $('msg').replaceChildren(
        d.trancada && !tem ? 'Porta trancada. ' : 'Porta fechada. ',
        b,
      );
    }
  }
  const p = atual();
  if (
    !mestre &&
    p &&
    tool === 'mover' &&
    podeEditar(p) &&
    !E.personagens.some((o) => o.x === i && o.y === j)
  )
    return mover(p, i, j);
  cliqueAntes(e);
};

// armadilhas: o aparelho do mestre confere, assim elas ficam escondidas
function verificar() {
  if (!mestre) return;
  for (const p of E.personagens) {
    const q = k(p.x, p.y),
      a = arm[q];
    if (a && !a.usada) {
      a.usada = true;
      p.vida = Math.max(0, p.vida - a.dano);
      gravar('mestre/armadilhas', arm);
      M.disparo = {
        t: Date.now(),
        txt: '⚠️ ' + p.nome + ' caiu numa armadilha: -' + a.dano + ' de vida',
      };
      salvar();
      salvarM();
    }
  }
}

// painel do mestre
const aba = el('button', '🏰 Masmorra'),
  sec = el('section');
aba.dataset.p = sec.id = 'pMundo';
sec.hidden = true;
aba.onclick = () => {
  abaE = 'pMundo';
  tool = 'mover';
  tela();
};
$('abasE').append(aba);
$('esq').append(sec);
const texto = (rot, chave, tipo) => {
  const l = el('label', rot),
    i = el('input');
  i.type = tipo || 'text';
  i.value = cfg[chave];
  i.style.width = '100%';
  i.oninput = () => (cfg[chave] = tipo ? Number(i.value) : i.value);
  l.append(i);
  return l;
};
function item(pid, n, f) {
  const p = E.personagens.find((o) => o.id === pid);
  if (!p?.itens?.[n]) return;
  f(p.itens[n]);
  p.itens = p.itens.filter((o) => o.qtd > 0);
  salvar();
  tela();
}
function painel() {
  const amb = el('select');
  for (const [v, n] of [
    ['claro', '☀️ Claro'],
    ['penumbra', '🌘 Penumbra'],
    ['escuro', '🌑 Escuridão'],
  ]) {
    const o = el('option', n);
    o.value = v;
    amb.append(o);
  }
  amb.value = M.amb || 'claro';
  amb.onchange = () => {
    M.amb = amb.value;
    amb.blur();
    salvarM();
  };
  const fer = el('div');
  fer.className = 'bar';
  fer.append(
    ...[
      ['mover', '✋ Mover'],
      ['m_parede', '🧱 Parede'],
      ['m_porta', '🚪 Porta'],
      ['m_arm', '⚠️ Armadilha'],
      ['m_apagar', '🧽 Apagar'],
    ].map(([v, n]) =>
      botao(
        n,
        () => {
          tool = v;
          tela();
        },
        tool === v,
      ),
    ),
    botao(M.chuva ? '🌧️ Parar chuva' : '🌧️ Chuva', () => {
      M.chuva = !M.chuva;
      salvarM();
    }),
    botao(M.tema ? '🔇 Parar tema' : '👹 Tema de chefe', () => {
      M.tema = !M.tema;
      salvarM();
    }),
  );
  const vol = el('input'),
    rotVol = el('label', '🔊 Volume da música do chefe: ' + (M.vol ?? 50) + '%');
  vol.type = 'range';
  vol.min = 0;
  vol.max = 100;
  vol.step = 5;
  vol.value = M.vol ?? 50;
  vol.style.width = '100%';
  vol.oninput = () => {
    M.vol = Number(vol.value);
    rotVol.firstChild.textContent = '🔊 Volume da música do chefe: ' + M.vol + '%';
  };
  vol.onchange = () => {
    vol.blur();
    salvarM();
  };
  rotVol.append(vol);
  const d = M.portas?.[porta],
    sel_ = d
      ? carta(
          linha('🚪 Porta selecionada (teste ' + d.teste + ')'),
          botao(ab[porta] ? 'Fechar' : 'Abrir', () =>
            gravar('aberturas/' + porta, ab[porta] ? null : true),
          ),
          botao(d.trancada ? 'Liberar' : 'Trancar', () => {
            d.trancada = !d.trancada;
            if (d.trancada) gravar('aberturas/' + porta, null);
            salvarM();
          }),
        )
      : '';
  const nome = el('input'),
    preco = el('input'),
    arq = el('input');
  nome.placeholder = 'Nome do país ou cidade';
  preco.placeholder = 'Preço';
  preco.type = 'number';
  arq.type = 'file';
  arq.accept = 'image/*';
  arq.onchange = async () => {
    const f = arq.files[0];
    if (!f || !nome.value.trim()) {
      arq.value = '';
      return ($('msg').textContent = 'Escreva o nome antes de escolher a imagem.');
    }
    const b = await createImageBitmap(f),
      z = Math.min(1, 1600 / Math.max(b.width, b.height)),
      t = el('canvas');
    t.width = b.width * z;
    t.height = b.height * z;
    t.getContext('2d').drawImage(b, 0, 0, t.width, t.height);
    const id = novoId(),
      n = nome.value.trim();
    await gravar('publico/mapas/' + id, { nome: n, img: t.toDataURL('image/jpeg', 0.8) });
    await gravar('publico/loja/itens/' + id, {
      icone: '🗺️',
      nome: 'Mapa: ' + n,
      preco: Math.max(0, preco.value | 0),
      tipo: 'comum',
      valor: 0,
      desc: 'Mostra ' + n,
    });
    arq.blur();
    $('msg').textContent = 'Mapa criado. Marque-o numa barraquinha em Mercadorias.';
    tela();
  };
  const bolsas = E.personagens.map((p) =>
    carta(
      linha('🎒 ' + p.nome),
      ...(p.itens || []).map((o, n) =>
        carta(
          campo('Nome', o.nome, (v) => item(p.id, n, (i) => (i.nome = v || i.nome)), 'text'),
          campo('Qtd', o.qtd, (v) =>
            item(p.id, n, (i) => (i.qtd = Math.max(0, Math.min(v, i.qtd + 15 - ocupados(p))))),
          ),
          ...(o.tipo === 'comum'
            ? []
            : [campo('Cura', o.valor, (v) => item(p.id, n, (i) => (i.valor = Math.max(1, v))))]),
          botao('Remover', () => item(p.id, n, (i) => (i.qtd = 0))),
        ),
      ),
    ),
  );
  sec.replaceChildren(
    el('h2', 'Ambiente'),
    amb,
    fer,
    rotVol,
    texto('Teste da porta (d20)', 'teste', 'number'),
    texto('Nome da chave que abre', 'chave'),
    texto('Dano da armadilha', 'dano', 'number'),
    sel_,
    el('h2', 'Mapas à venda'),
    nome,
    preco,
    arq,
    ...Object.entries(mapas).map(([id, m]) =>
      carta(
        linha('🗺️ ' + m.nome),
        botao('Excluir', () => {
          gravar('publico/mapas/' + id, null);
          gravar('publico/loja/itens/' + id, null);
        }),
      ),
    ),
    el('h2', 'Inventários'),
    ...bolsas,
  );
}
const ocupados = (p) => (p.itens || []).reduce((t, i) => t + i.qtd, 0);

// jogador: girar e ver os mapas comprados
const girar = botao('↻ Girar', () => {
  const p = atual() || E.personagens.find(podeEditar);
  if (p) {
    p.dir = ((p.dir ?? Math.PI / 2) + Math.PI / 2) % (2 * Math.PI);
    salvar();
    tela();
  }
});
const verMapas = botao('🗺️ Meus mapas', () => {
  const tem = Object.entries(mapas).filter(
    ([id]) =>
      mestre || E.personagens.filter(podeEditar).some((p) => p.itens?.some((i) => i.id === id)),
  );
  const v = el('div');
  v.style.cssText =
    'position:fixed;inset:0;z-index:80;overflow:auto;background:#000e;color:#fff;padding:12px;text-align:center';
  v.append(
    botao('✖ Fechar', () => v.remove()),
    ...tem.flatMap(([, m]) => {
      const i = el('img');
      i.src = m.img;
      i.style.maxWidth = '100%';
      return [el('h2', m.nome), i];
    }),
  );
  if (!tem.length) v.append(el('p', 'Você ainda não tem mapas.'));
  document.body.append(v);
});
$('zoom').after(girar, verMapas);

const telaAntes = tela;
tela = () => {
  telaAntes();
  if (
    mestre &&
    !(sec.contains(document.activeElement) && /INPUT|SELECT/.test(document.activeElement.tagName))
  )
    painel();
  setTimeout(verificar);
};

let parar = [];
onAuthStateChanged(getAuth(getApp()), (u) => {
  parar.forEach((f) => f());
  parar = [];
  if (!u) return;
  let visto, antes;
  const ouvir = (c, f) =>
    parar.push(
      onValue(
        ref(getDatabase(getApp()), c),
        (s) => {
          f(s.val() || {});
          tela();
        },
        () => {},
      ),
    );
  ouvir('publico/mundo', (v) => {
    M = v;
    ambiente();
    const t = M.disparo?.t || 0;
    if (visto !== undefined && t !== visto) {
      $('msg').textContent = M.disparo.txt;
      if (au) {
        ruido(0.5, 900, false);
        tom(200, 40, 0.5, 0.3);
      }
    }
    visto = t;
  });
  ouvir('aberturas', (v) => {
    if (antes && au && Object.keys(v).some((q) => !antes[q])) tom(140, 70, 0.9, 0.15);
    antes = ab = v;
  });
  ouvir('mestre/armadilhas', (v) => (arm = v));
  ouvir('publico/mapas', (v) => (mapas = v));
});
