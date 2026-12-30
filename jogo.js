// ═══════════════════════════════════════════════════════════════
//  JOGO: experiência, níveis, iniciativa, turnos e condições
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
  push,
  onValue,
  query,
  orderByKey,
  limitToLast,
  runTransaction,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js';

// ───── 1. Regras e estado ─────
const PADRAO = {
  niveis: [100, 250, 450, 700, 1000],
  vidaNivel: 5,
  ativo: false, // há combate?
  passos: 5,
  defesa: 10,
  fila: [], // ordem de iniciativa: { id, nome, n }
  pos: 0, // de quem é a vez na fila
  turno: 0, // contador, para avisar quando a vez muda
};

// ícone, nome, dano por turno
const CONDICOES = {
  veneno: ['☠️', 'Veneno', 2],
  sangra: ['🩸', 'Sangrando', 3],
  fogo: ['🔥', 'Queimando', 4],
  atordoado: ['💫', 'Atordoado', 0],
  caido: ['🛌', 'Caído', 0],
};

let regras = { ...PADRAO };
let regrasLidas = false;
let eu;
let chaveTurno; // identifica o turno atual
let inicio = {}; // posição de cada herói no começo do turno
let atacou = false;
let alvoEscolhido = '';

// ───── 2. Ajudantes ─────
const el = (tag, texto) => {
  const e = document.createElement(tag);
  if (texto) e.textContent = texto;
  return e;
};
const banco = (caminho) => ref(getDatabase(getApp()), caminho);
const avisar = (texto) => ($('msg').textContent = texto);
const distancia = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const porId = (id) => E.personagens.find((p) => p.id === id) || E.inimigos.find((q) => q.id === id);

function gravarRegras(mudanca) {
  regras = { ...regras, ...mudanca };
  set(banco('publico/jogo'), regras).catch((e) => avisar('Não salvou: ' + e.code));
  tela();
}

const emCombate = () => regras.ativo && regras.fila.length > 0;
const daVez = () => (emCombate() ? porId(regras.fila[regras.pos]?.id) : E.personagens[E.vez]);

// ───── 3. Experiência e níveis ─────
const nivelDe = (p) => 1 + regras.niveis.filter((n) => (p.xp || 0) >= n).length;
const resumoXp = (p) =>
  `⭐ ${p.nome}: nível ${nivelDe(p)} · ${p.xp || 0}/${regras.niveis[nivelDe(p) - 1] ?? 'máx.'} XP`;

function darXp(quantidade, lista) {
  if (!quantidade) return avisar('Digite a quantidade de XP.');
  for (const p of lista) p.xp = Math.max(0, (p.xp || 0) + quantidade);
  avisar(`+${quantidade} XP entregue.`);
  salvar();
  tela();
}

function premiarNiveis() {
  if (!regrasLidas) return;
  let mudou = false;

  for (const p of E.personagens) {
    // converte o XP do sistema antigo (que guardava p.nivel separado)
    if (p.nivel) {
      if (p.nivel > nivelDe(p))
        p.xp = (regras.niveis[p.nivel - 2] ?? regras.niveis.at(-1)) + (p.xp || 0);
      p.nivelPago ??= nivelDe(p);
      delete p.nivel;
      mudou = true;
    }

    const nivel = nivelDe(p);
    const pago = p.nivelPago || 1;
    if (nivel <= pago) continue;

    const bonus = (nivel - pago) * regras.vidaNivel;
    p.vidaMax = (p.vidaMax || Math.max(20, p.vida)) + bonus;
    p.vida += bonus;
    p.nivelPago = nivel;
    mudou = true;
    avisar(`🎉 ${p.nome} subiu para o nível ${nivel}!`);
  }
  if (mudou) salvar();
}

// ───── 4. Turnos ─────
// cada condição guarda quantos turnos faltam (true = até o mestre tirar)
function passarTurno(alvo) {
  const ativas = Object.entries(alvo.cond || {});
  if (!ativas.length) return;

  const dano = ativas.reduce((t, [k]) => t + (CONDICOES[k]?.[2] || 0), 0);
  if (dano && alvo.vida > 0) {
    if (alvo.max) ferir(alvo, dano);
    else alvo.vida = Math.max(0, alvo.vida - dano);
  }
  alvo.cond = Object.fromEntries(
    ativas.map(([k, v]) => [k, v === true ? v : v - 1]).filter(([, v]) => v),
  );
}

function novaRodada() {
  E.rodada++;
  for (const q of E.inimigos) {
    if (q.porTurno && q.vida > 0) ferir(q, q.porTurno);
    // quem não está na fila desconta as condições por rodada
    if (!emCombate() || !regras.fila.some((f) => f.id === q.id)) passarTurno(q);
  }
}

function avancarTurno() {
  if (!mestre || !E.personagens.length) return;
  const atual = daVez();
  if (atual) passarTurno(atual);

  if (emCombate()) {
    let pos = regras.pos;
    // pula quem saiu da mesa e inimigos derrotados
    for (let k = 0; k < regras.fila.length; k++) {
      pos = (pos + 1) % regras.fila.length;
      if (pos === 0) novaRodada();
      const o = porId(regras.fila[pos].id);
      if (o && (E.personagens.includes(o) || o.vida > 0)) break;
    }
    const heroi = E.personagens.findIndex((p) => p.id === regras.fila[pos].id);
    if (heroi >= 0) E.vez = heroi;
    salvar();
    gravarRegras({ pos, turno: regras.turno + 1 });
  } else {
    E.vez = (E.vez + 1) % E.personagens.length;
    if (E.vez === 0) novaRodada();
    salvar();
    tela();
  }
}

function iniciativa() {
  const participantes = [...E.personagens, ...E.inimigos.filter((q) => q.visivel && q.vida > 0)];
  if (!participantes.length) return avisar('Não há ninguém para lutar.');

  const sorteio = new Map(participantes.map((o) => [o.id, rolarTexto('1d20')]));
  const maior = (a, b) => sorteio.get(b.id) - sorteio.get(a.id);
  participantes.sort(maior);
  E.personagens.sort(maior);

  const fila = participantes.map((o) => ({ id: o.id, nome: o.nome, n: sorteio.get(o.id) }));
  E.vez = Math.max(
    0,
    E.personagens.findIndex((p) => p.id === fila[0].id),
  );
  E.rodada = 1;
  salvar();
  gravarRegras({ ativo: true, fila, pos: 0, turno: regras.turno + 1 });
  avisar('Iniciativa: ' + fila.map((f) => `${f.nome} ${f.n}`).join(', '));
}

const encerrarCombate = () => gravarRegras({ ativo: false, fila: [], pos: 0 });

$('prox').onclick = avancarTurno;
$('zerar').onclick = () => {
  E.vez = 0;
  E.rodada = 1;
  salvar();
  gravarRegras({ pos: 0, turno: regras.turno + 1 });
};

// usado pelo mundo.js antes de mover uma peça; devolve o motivo do bloqueio
window.podeAndar = (p, i, j) => {
  if (mestre) return '';
  if (p.cond?.atordoado) return 'Você está atordoado.';
  if (!emCombate()) return '';
  if (daVez()?.id !== p.id) return 'Espere a sua vez.';
  if (distancia(inicio[p.id] ?? p, { x: i, y: j }) > regras.passos)
    return `Você só anda ${regras.passos} quadrados por turno.`;
  return '';
};

// ───── 5. Ataques ─────
function atacar(p, alvo) {
  const d20 = rolarTexto('1d20');
  const dano = d20 >= regras.defesa ? (rolarTexto(p.dano || '1d6') ?? 1) : 0;
  const texto = `${p.nome} ➜ ${alvo.nome}: d20=${d20} → ${dano ? dano + ' de dano' : 'errou'}`;

  atacou = true;
  push(banco('rolagens'), { t: texto, uid: eu, ataque: { alvo: alvo.id, dano } }).catch((e) =>
    avisar('Não atacou: ' + e.code),
  );
  avisar(texto);
  tela();
}

// ───── 6. Condições ─────
const escolhidas = {}; // turnos escolhidos antes de aplicar

function alternar(alvo, chave, turnos) {
  alvo.cond = { ...alvo.cond };
  if (alvo.cond[chave]) delete alvo.cond[chave];
  else alvo.cond[chave] = turnos > 0 ? turnos : true;
  salvar();
  tela();
}

// uma linha por condição: botão, menos, turnos e mais (0 = até o mestre tirar)
function controlesDeCondicao(alvo) {
  return Object.entries(CONDICOES).map(([chave, [icone, nome]]) => {
    const id = alvo.id + ':' + chave;
    const resta = alvo.cond?.[chave];
    const valor = resta ? (resta === true ? 0 : resta) : (escolhidas[id] ?? 3);

    const mudar = (turnos) => {
      const n = Math.max(0, Math.floor(turnos) || 0);
      escolhidas[id] = n;
      document.activeElement?.blur();
      if (resta) {
        alvo.cond = { ...alvo.cond, [chave]: n > 0 ? n : true };
        salvar();
      }
      tela();
    };

    const entrada = el('input');
    entrada.type = 'number';
    entrada.min = 0;
    entrada.value = valor;
    entrada.title = `Turnos de ${nome} (0 = até tirar)`;
    entrada.style.cssText = 'width:60px;text-align:center';
    entrada.oninput = () => (escolhidas[id] = Math.max(0, Number(entrada.value) || 0));
    entrada.onchange = () => mudar(Number(entrada.value));

    const ligar = botao(
      `${icone} ${nome}` + (resta ? ` (${resta === true ? '∞' : resta})` : ''),
      () => alternar(alvo, chave, Number(entrada.value)),
      !!resta,
    );
    ligar.style.flex = '1';

    const fileira = el('div');
    fileira.style.cssText = 'display:flex;gap:4px;width:100%';
    fileira.append(
      ligar,
      botao('−', () => mudar(Number(entrada.value) - 1)),
      entrada,
      botao('+', () => mudar(Number(entrada.value) + 1)),
    );
    return fileira;
  });
}

// ───── 7. Desenho no mapa ─────
const desenharAntes = desenhar;
desenhar = () => {
  desenharAntes();
  x.font = '14px system-ui';
  x.textAlign = 'center';
  for (const o of [...E.personagens, ...E.inimigos]) {
    if (!mestre && E.nevoa[o.y]?.[o.x] === '1' && !E.personagens.includes(o)) continue;
    const icones = Object.keys(o.cond || {})
      .map((k) => CONDICOES[k]?.[0])
      .join('');
    if (icones) x.fillText(icones, o.x * S + 20, o.y * S + 18);
  }
  x.font = 'bold 14px system-ui';
};

// ───── 8. Tabela de XP (mestre) ─────
function mudarNivelMaximo(maximo) {
  document.activeElement?.blur();
  const total = Math.min(30, Math.max(2, Math.floor(maximo) || 2)) - 1;
  const lista = regras.niveis.slice(0, total);

  // níveis novos repetem a última diferença
  while (lista.length < total) {
    const ultimo = lista.at(-1) ?? 0;
    lista.push(ultimo + (ultimo - (lista.at(-2) ?? 0) || 100));
  }
  gravarRegras({ niveis: lista });
}

function mudarXpDoNivel(indice, valor) {
  document.activeElement?.blur();
  const lista = [...regras.niveis];
  lista[indice] = Math.floor(valor);

  if (!lista.every((xp, k) => xp > (k ? lista[k - 1] : 0))) {
    avisar('Cada nível precisa de mais XP que o anterior.');
    return tela();
  }
  gravarRegras({ niveis: lista });
}

const tabelaDeXp = () => [
  campo('Nível máximo', regras.niveis.length + 1, mudarNivelMaximo),
  linha('XP total necessário para chegar a cada nível:'),
  ...regras.niveis.map((xp, k) => campo(`Nível ${k + 2}`, xp, (v) => mudarXpDoNivel(k, v))),
];

// ───── 9. Aba "Jogo" do mestre ─────
const aba = botao('⚔️ Jogo', () => {
  abaE = 'pJogo';
  tool = 'mover';
  tela();
});
const secao = el('section');
aba.dataset.p = secao.id = 'pJogo';
secao.hidden = true;
$('abasE').append(aba);
$('esq').append(secao);

function painelMestreJogo() {
  if (secao.contains(document.activeElement) && /INPUT/.test(document.activeElement.tagName))
    return;

  const quanto = el('input');
  quanto.type = 'number';
  quanto.placeholder = 'Quantidade de XP';

  const fichas = E.personagens.map((p) =>
    carta(
      linha(resumoXp(p)),
      botao('Dar XP só a este', () => darXp(Number(quanto.value), [p])),
      campo('Dado de dano', p.dano || '1d6', (v) => (p.dano = v), 'text'),
      campo('Alcance', p.alcance || 1, (v) => (p.alcance = v)),
      ...controlesDeCondicao(p),
    ),
  );

  const alvo = E.inimigos.find((o) => o.id === selI);

  secao.replaceChildren(
    el('h2', 'Combate'),
    botao('🎲 Rolar iniciativa', iniciativa),
    botao('⏭️ Próximo turno', avancarTurno),
    botao('⏹️ Encerrar combate', encerrarCombate),
    campo('Passos por turno', regras.passos, (v) => gravarRegras({ passos: v })),
    campo('Defesa (d20 para acertar)', regras.defesa, (v) => gravarRegras({ defesa: v })),
    el('h2', 'Condições do inimigo'),
    alvo
      ? carta(linha('👹 ' + alvo.nome), ...controlesDeCondicao(alvo))
      : linha('Selecione um inimigo para aplicar condições.'),
    el('h2', 'Experiência'),
    quanto,
    botao('⭐ Dar XP a todos', () => darXp(Number(quanto.value), E.personagens)),
    campo('Vida ganha por nível', regras.vidaNivel, (v) => gravarRegras({ vidaNivel: v })),
    ...tabelaDeXp(),
    el('h2', 'Personagens'),
    linha('Ajuste os turnos ao lado de cada condição (0 = até tirar).'),
    ...fichas,
  );
}

// ───── 10. Ordem de iniciativa e barra do jogador ─────
const css = el('style');
css.textContent = `
#ordemIni { display: flex; gap: 4px; overflow-x: auto; justify-content: safe center; margin: 4px 0 }
#ordemIni > * { flex: none; padding: 4px 10px; border: 1px solid #9c7a3c; border-radius: 6px }
#ordemIni .vez { background: #6e1418 }`;
document.body.append(css);

const faixa = el('div');
faixa.id = 'ordemIni';
const barra = el('div');
barra.id = 'barraJogo';
$('msg').before(faixa, barra);

function mostrarOrdem() {
  faixa.replaceChildren(
    ...(emCombate() ? regras.fila : []).map((f, k) => {
      const item = el('span', `${f.n} · ${f.nome}`);
      if (k === regras.pos) item.className = 'vez';
      return item;
    }),
  );

  if (!emCombate()) return;
  const atual = daVez();
  $('vez').textContent = `Rodada ${E.rodada}: vez de ${regras.fila[regras.pos]?.nome}`;
  if (!E.personagens.includes(atual)) $('ordem').querySelector('.atual')?.classList.remove('atual');
}

function barraJogador() {
  const meus = mestre ? [] : E.personagens.filter((p) => p.dono === eu);
  barra.replaceChildren(...meus.map((p) => linha(resumoXp(p))));

  const p = daVez();
  if (!emCombate() || !meus.includes(p)) return;

  const alvos = E.inimigos.filter((q) => distancia(p, q) <= (p.alcance || 1));
  const escolha = el('select');
  for (const q of alvos) {
    const o = el('option', q.nome);
    o.value = q.id;
    escolha.append(o);
  }
  if (alvos.some((q) => q.id === alvoEscolhido)) escolha.value = alvoEscolhido;
  escolha.onchange = () => (alvoEscolhido = escolha.value);

  const bater = botao('⚔️ Atacar', () => {
    const q = alvos.find((a) => a.id === escolha.value);
    if (q && !atacou && !p.cond?.atordoado) atacar(p, q);
  });
  bater.disabled = atacou || !alvos.length || !!p.cond?.atordoado;
  barra.append(carta(linha(`Sua vez! Ande até ${regras.passos} quadrados.`), escolha, bater));
}

// ───── 11. Atualização da tela ─────
function conferirVez() {
  const chave = emCombate() ? 'c' + regras.turno : `l${E.rodada}-${E.vez}`;
  if (chave === chaveTurno) return;

  const mesmoModo = chaveTurno?.[0] === chave[0];
  chaveTurno = chave;
  atacou = false;
  inicio = Object.fromEntries(E.personagens.map((p) => [p.id, { x: p.x, y: p.y }]));

  const p = daVez();
  if (mesmoModo && p) window.anunciarVez?.(p.nome, p.dono === eu);
}

const telaAntes = tela;
tela = () => {
  telaAntes();
  conferirVez();
  for (const p of E.personagens) inicio[p.id] ??= { x: p.x, y: p.y };

  // jogador não passa turno
  $('prox').hidden = $('zerar').hidden = !mestre;

  if (mestre) {
    setTimeout(premiarNiveis);
    painelMestreJogo();
  }
  mostrarOrdem();
  barraJogador();
};

// ───── 12. Banco de dados ─────
onAuthStateChanged(getAuth(getApp()), (u) => {
  if (!u) return;
  eu = u.uid;

  onValue(banco('publico/jogo'), (s) => {
    regras = { ...PADRAO, ...s.val() };
    regrasLidas = true;
    tela();
  });

  // o aparelho do mestre aplica o dano dos ataques (uma vez só)
  let primeira = true;
  const vistos = new Set();
  onValue(query(banco('rolagens'), orderByKey(), limitToLast(40)), (s) => {
    for (const [id, r] of Object.entries(s.val() || {})) {
      if (vistos.has(id)) continue;
      vistos.add(id);
      if (primeira || !mestre || !r.ataque?.dano) continue;

      runTransaction(banco('mestre/processados/' + id), (v) => (v ? undefined : true), {
        applyLocally: false,
      }).then((res) => {
        const alvo = E.inimigos.find((q) => q.id === r.ataque.alvo);
        if (!res.committed || !alvo) return;
        ferir(alvo, Number(r.ataque.dano));
        salvar();
        tela();
      });
    }
    primeira = false;
  });
});
