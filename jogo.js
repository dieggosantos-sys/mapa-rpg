// ───── XP e níveis, combate por turnos e condições ─────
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
  runTransaction,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js';

const PADRAO = {
  niveis: [100, 250, 450, 700, 1000],
  vidaNivel: 5,
  ativo: false,
  passos: 5,
  defesa: 10,
};
const CONDICOES = {
  veneno: ['☠️', 'Veneno', 2],
  sangra: ['🩸', 'Sangrando', 3],
  fogo: ['🔥', 'Queimando', 4],
  atordoado: ['💫', 'Atordoado', 0],
};

let regras = { ...PADRAO };
let eu, turno;
let inicio = {}; // posição de cada personagem no começo do turno
let atacou = false;

const el = (tag, texto) => {
  const e = document.createElement(tag);
  if (texto) e.textContent = texto;
  return e;
};
const banco = (caminho) => ref(getDatabase(getApp()), caminho);
const avisar = (texto) => ($('msg').textContent = texto);
const gravarRegras = (mudanca) => {
  regras = { ...regras, ...mudanca };
  set(banco('publico/jogo'), regras).catch((e) => avisar('Não salvou: ' + e.code));
  tela();
};

// ───── XP e níveis ─────
const nivelDe = (p) => 1 + regras.niveis.filter((n) => (p.xp || 0) >= n).length;
const resumoXp = (p) =>
  `${p.nome}: nível ${nivelDe(p)} · ${p.xp || 0}/${regras.niveis[nivelDe(p) - 1] ?? 'máx.'} XP`;

function darXp(quantidade, lista) {
  if (!quantidade) return avisar('Digite a quantidade de XP.');
  for (const p of lista) p.xp = Math.max(0, (p.xp || 0) + quantidade);
  salvar();
  tela();
}

function premiarNiveis() {
  let mudou = false;
  for (const p of E.personagens) {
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

// ───── Combate ─────
const daVez = () => {
  const estado=window.mesaIniciativaAtual;
  if(estado?.ativo){
    if(!estado.pronto||estado.ator?.tipo!=='personagem')return undefined;
    return E.personagens.find(p=>p.id===estado.ator.id);
  }
  return E.personagens[E.vez];
};
const distancia = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

// A iniciativa compartilhada é controlada por extras.js.

function atacar(p, alvo) {
  const d20 = rolarTexto('1d20');
  const acertou = d20 >= regras.defesa;
  const dado = p.dano || '1d6';
  const dano = acertou ? (rolarTexto(dado) ?? 1) : 0;
  const texto = `${p.nome} ➜ ${alvo.nome}: d20=${d20} → ${acertou ? dano + ' de dano' : 'errou'}`;
  atacou = true;
  push(banco('rolagens'), { t: texto, uid: eu, ataque: { alvo: alvo.id, dano } }).catch((e) =>
    avisar('Não atacou: ' + e.code),
  );
  avisar(texto);
  tela();
}

// limita o movimento do jogador (atordoado, fora da vez ou longe demais)
const salvarAntes = salvar;
salvar = () => {
  if (!mestre) {
    for (const p of E.personagens.filter((o) => o.dono === eu)) {
      const de = inicio[p.id];
      if (!de || (p.x === de.x && p.y === de.y)) continue;
      const motivo = p.cond?.atordoado
        ? 'Você está atordoado.'
        : regras.ativo && daVez()?.id !== p.id
          ? 'Espere a sua vez.'
          : regras.ativo && distancia(p, de) > regras.passos
            ? `Você só anda ${regras.passos} quadrados por turno.`
            : '';
      if (motivo) {
        Object.assign(p, de);
        avisar(motivo);
      } else if (!regras.ativo) inicio[p.id] = { x: p.x, y: p.y };
    }
  }
  salvarAntes();
};

// ───── Condições ─────
// cada condição guarda quantos turnos faltam (true = até o mestre tirar)
const escolhidas = {}; // turnos escolhidos antes de aplicar
let anterior; // quem estava jogando e em qual rodada
window.reiniciarEstadoTurno=()=>{anterior=undefined;turno=undefined;atacou=false};

function alternar(alvo, chave, turnos) {
  alvo.cond = { ...alvo.cond };

  if (alvo.cond[chave]) delete alvo.cond[chave];
  else alvo.cond[chave] = turnos > 0 ? turnos : true;

  salvar();
  tela();
}

// aplica o dano e desconta um turno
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

// personagens: no fim do próprio turno; inimigos: a cada rodada nova
function conferirTurno() {
  const estado=window.mesaIniciativaAtual;
  const ator=estado?.ativo?estado.ator:daVez();
  const agora={
    id:ator?.id,
    tipo:ator?.tipo||'personagem',
    rodada:estado?.ativo?estado.rodada:E.rodada
  };
  const antes=anterior;
  anterior=agora;
  if(!antes||(antes.id===agora.id&&antes.rodada===agora.rodada))return;

  if(estado?.ativo){
    const personagem=antes.tipo==='personagem'
      ?E.personagens.find(p=>p.id===antes.id)
      :null;
    const inimigo=antes.tipo==='inimigo'
      ?E.inimigos.find(q=>q.id===antes.id)
      :null;
    if(personagem)passarTurno(personagem);
    if(inimigo)passarTurno(inimigo);
  }else{
    const personagem=E.personagens.find(p=>p.id===antes.id);
    if(personagem)passarTurno(personagem);
    if(agora.rodada>antes.rodada)E.inimigos.forEach(passarTurno);
  }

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

    const linhaCondicao = el('div');
    linhaCondicao.style.cssText = 'display:flex;gap:4px;width:100%';
    linhaCondicao.append(
      ligar,
      botao('−', () => mudar(Number(entrada.value) - 1)),
      entrada,
      botao('+', () => mudar(Number(entrada.value) + 1)),
    );
    return linhaCondicao;
  });
}

const desenharAntes = desenhar;
desenhar = () => {
  desenharAntes();
  x.font = '14px system-ui';
  x.textAlign = 'center';
  for (const alvo of [...E.personagens, ...E.inimigos]) {
    const icones = Object.keys(alvo.cond || {})
      .map((k) => CONDICOES[k]?.[0])
      .join('');
    if (icones) x.fillText(icones, alvo.x * S + 20, alvo.y * S + 10);
  }
  x.font = 'bold 14px system-ui';
};

// ───── Tabela de XP por nível (só o mestre vê e muda) ─────
function mudarNivelMaximo(maximo) {
  document.activeElement?.blur();
  const total = Math.min(30, Math.max(2, Math.floor(maximo) || 2)) - 1;
  const lista = regras.niveis.slice(0, total);

  // níveis novos repetem a última diferença
  while (lista.length < total) {
    const ultimo = lista.at(-1) ?? 0;
    const passo = ultimo - (lista.at(-2) ?? 0) || 100;
    lista.push(ultimo + passo);
  }
  gravarRegras({ niveis: lista });
}

function mudarXpDoNivel(indice, valor) {
  document.activeElement?.blur();
  const lista = [...regras.niveis];
  lista[indice] = Math.floor(valor);

  const emOrdem = lista.every((xp, k) => xp > (k ? lista[k - 1] : 0));
  if (!emOrdem) {
    avisar('Cada nível precisa de mais XP que o anterior.');
    return tela();
  }
  gravarRegras({ niveis: lista });
}

function tabelaDeXp() {
  return [
    campo('Nível máximo', regras.niveis.length + 1, mudarNivelMaximo),
    linha('XP total necessário para chegar a cada nível:'),
    ...regras.niveis.map((xp, k) => campo(`Nível ${k + 2}`, xp, (v) => mudarXpDoNivel(k, v))),
  ];
}

// ───── Painel do mestre ─────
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
  const inimigo = alvo
    ? carta(linha('👹 ' + alvo.nome), ...controlesDeCondicao(alvo))
    : linha('Selecione um inimigo para aplicar condições.');

  secao.replaceChildren(
    el('h2', 'Experiência'),
    quanto,
    botao('⭐ Dar XP a todos', () => darXp(Number(quanto.value), E.personagens)),
    ...tabelaDeXp(),
    campo('Vida ganha por nível', regras.vidaNivel, (v) => gravarRegras({ vidaNivel: v })),
    el('h2', 'Combate'),
    linha('Inicie a iniciativa pelo painel de combate. Cada jogador rola na própria ficha.'),
    botao('⏹️ Encerrar combate', () => {
      if(window.encerrarIniciativa)window.encerrarIniciativa();
      else gravarRegras({ ativo: false });
    }),
    campo('Passos por turno', regras.passos, (v) => gravarRegras({ passos: v })),
    campo('Defesa (d20 para acertar)', regras.defesa, (v) => gravarRegras({ defesa: v })),
    el('h2', 'Personagens'),
    linha('Ajuste os turnos ao lado de cada condição (0 = até tirar).'),
    ...fichas,
    inimigo,
  );
}

// ───── Barra do jogador, acima do mapa ─────
const barra = el('div');
barra.id = 'barraJogo';
$('msg').before(barra);

function barraJogador() {
  const meus = mestre ? [] : E.personagens.filter((p) => p.dono === eu);
  barra.replaceChildren(...meus.map((p) => linha(resumoXp(p))));
  const p = daVez();
  if (!regras.ativo || !meus.includes(p)) return;
  const alvos = E.inimigos.filter((q) => distancia(p, q) <= (p.alcance || 1));
  const escolha = el('select');
  for (const q of alvos) {
    const o = el('option', q.nome);
    o.value = q.id;
    escolha.append(o);
  }
  const bater = botao('⚔️ Atacar', () => {
    const q = alvos.find((a) => a.id === escolha.value);
    if (q && !atacou && !p.cond?.atordoado) atacar(p, q);
  });
  bater.disabled = atacou || !alvos.length || !!p.cond?.atordoado;
  barra.append(carta(linha(`Sua vez! Ande até ${regras.passos} quadrados.`), escolha, bater));
}

// ───── Atualização da tela ─────
const telaAntes = tela;
tela = () => {
  telaAntes();
  const estado=window.mesaIniciativaAtual;
  const agora=estado?.ativo
    ?`${estado.rodada}-${estado.indice}-${estado.ator?.id||'aguardando'}`
    :`${E.rodada}-${E.vez}`;
  if (agora !== turno) {
    turno = agora;
    atacou = false;
    inicio = Object.fromEntries(E.personagens.map((p) => [p.id, { x: p.x, y: p.y }]));
  }
  for (const p of E.personagens) inicio[p.id] ??= { x: p.x, y: p.y };
  if (mestre) {
    setTimeout(conferirTurno);
    setTimeout(premiarNiveis);
    painelMestreJogo();
  }
  barraJogador();
};

// ───── Banco de dados ─────
onAuthStateChanged(getAuth(getApp()), (u) => {
  if (!u) return;
  eu = u.uid;
  onValue(banco('publico/jogo'), (s) => {
    regras = { ...PADRAO, ...s.val() };
    tela();
  });

  // o aparelho do mestre aplica o dano dos ataques (uma vez só)
  let primeira = true;
  const vistos = new Set();
  onValue(banco('rolagens'), (s) => {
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
