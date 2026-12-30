// Organização visual: agrupa ferramentas e painéis sem recriar os módulos existentes.
import {getApp} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {getDatabase,ref,onValue} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js';

const el=(t,txt)=>{const e=document.createElement(t);if(txt)e.textContent=txt;return e};
const css=el('style',`
body>aside{box-shadow:none!important;border:1px solid #5a4a2e!important;border-radius:12px!important}
body:not(.mestre)>#esq{display:none!important}
body button{border:1px solid #5a4a2e;border-radius:8px;box-shadow:none;clip-path:none}
body button.on{background:#6e1418;border-color:#c9a45c;box-shadow:inset 0 0 0 1px #c9a45c55}
body button.perigo{background:#3a0d0f;border-color:#b0353c;color:#ffd5d5}
body .carta{box-shadow:none;border:1px solid #3d3324;border-radius:10px}
body h1,body h2{text-shadow:none;letter-spacing:0;border-image:none}
body #wrap{box-shadow:none;border-width:3px;outline:0}
#grupos{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin:0 0 10px}
#grupos button{min-height:40px;padding:7px 5px;font-size:12px;line-height:1.2}
#abasE{display:flex!important;flex-wrap:wrap;gap:5px;margin:0 0 10px}
#abasE button{min-height:36px;padding:5px 7px;font-size:12px}
#abasE button.fora{display:none!important}
#painelNavegacao{position:sticky;top:0;z-index:5;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;padding:5px 0 10px;margin:0 0 10px;background:var(--card);border-bottom:1px solid #9c805077}
#painelNavegacao button{min-height:42px;padding:5px 3px;font-size:12px;line-height:1.2}
#painelConteudo>.painel-view[hidden]{display:none!important}
#painelConteudo>.painel-view{min-width:0}
#painelConteudo #pFicha,#painelConteudo #pDados,#painelConteudo #pOrdem{display:block!important}
#painelConteudo #pFicha[hidden],#painelConteudo #pDados[hidden],#painelConteudo #pOrdem[hidden]{display:block!important}
#lista{display:grid!important;grid-template-columns:minmax(0,1fr);gap:7px;width:100%;margin:8px 0}
#lista button{width:100%;min-height:44px;text-align:left;justify-content:flex-start;white-space:normal;line-height:1.25}
#lista small{display:block;padding:7px 2px;opacity:.8}
#ficha{display:flex;flex-direction:column;align-items:stretch;gap:7px}
#ficha>input,#ficha>label{width:100%;box-sizing:border-box}
#ficha input:not([type=color]),#proprietarioPersonagem select{max-width:100%;width:100%;box-sizing:border-box}
#todas .carta{display:grid;grid-template-columns:1fr 1fr;gap:6px}
#todas .carta>button:first-child{grid-column:1/-1;text-align:left}
#heroiXp{min-width:0}
#heroiXp>details{margin:8px 0;padding:10px;border:1px solid #9c8050;border-radius:10px;background:#18251d}
#heroiXp>details>summary{font-weight:700;color:#f0d18a;padding:4px;cursor:pointer}
#heroiXp>details[open]>summary{margin-bottom:10px;border-bottom:1px solid #9c805077;padding-bottom:9px}
#heroiXp input,#heroiXp select,#heroiXp textarea{max-width:100%;box-sizing:border-box}
#pMundo h2,#pEfeitos h2,#pLoja h2,#pJogo h2{cursor:pointer}
#pMundo h2::after,#pEfeitos h2::after,#pLoja h2::after,#pJogo h2::after{content:' ▾'}
body h2.fechado::after{content:' ▸'}
body .dobrado{display:none!important}
body #bolsaBotao{position:static;writing-mode:horizontal-tb;padding:8px 12px}
body #abaBotao{display:none!important}
body #abaPainel{position:static;width:auto;max-width:100%;transform:none;visibility:visible;padding:10px;border:1px solid #9c805077;border-radius:10px;background:transparent!important;transition:none}
#abaPainel select,#abaPainel input,#abaPainel textarea{max-width:100%;box-sizing:border-box}
#msg:not(:empty){position:fixed;right:12px;bottom:80px;z-index:65;max-width:min(340px,85vw);padding:10px 14px;background:#17130f;border:1px solid #c9a45c;border-radius:10px}
body #msg.sumiu{display:none}
@media(max-width:760px){#grupos{grid-template-columns:repeat(2,minmax(0,1fr))}#painelNavegacao button{font-size:11px}}
`);
document.head.append(css);

// Ferramentas do mestre: categorias por finalidade. Cada categoria abre uma
// das páginas já existentes, preservando seus botões e eventos.
const GRUPOS={
  '🗺️ Preparar mapa':['pMapa','pMundo'],
  '👹 Criaturas':['pIni'],
  '⚔️ Combate':['pJogo'],
  '📜 Narrativa':['pEfeitos','pSes'],
  '🛒 Mercado':['pLoja']
};
const grupos=el('div');grupos.id='grupos';$('abasE').before(grupos);
for(const [nome,paginas] of Object.entries(GRUPOS)){
  const b=el('button',nome);
  b.onclick=()=>{const p=paginas.find(id=>$(id));if(p){abaE=p;tool='mover';tela()}};
  grupos.append(b);
}

// Barra superior de navegação do painel direito.
const dir=$('dir');
const abasAntigas=dir.querySelector(':scope > .bar');
if(abasAntigas)abasAntigas.hidden=true;
const navegacao=el('div');navegacao.id='painelNavegacao';
const conteudo=el('div');conteudo.id='painelConteudo';
const viewPersonagens=el('section');viewPersonagens.className='painel-view';viewPersonagens.id='painelViewPersonagens';
const viewCombate=el('section');viewCombate.className='painel-view';viewCombate.id='painelViewCombate';
const viewDados=el('section');viewDados.className='painel-view';viewDados.id='painelViewDados';
viewPersonagens.append($('pFicha'));
viewCombate.append($('pOrdem'));
const iniciativaJogador=$('painelIniciativaJogador');
if(iniciativaJogador)viewCombate.append(iniciativaJogador);
viewDados.append($('pDados'));
conteudo.append(viewPersonagens,viewCombate,viewDados);
dir.append(navegacao,conteudo);

// Gestão compacta de propriedade: permite ao mestre corrigir personagens
// antigos que possam ter ficado vinculados à conta errada.
const donoLinha=el('label','👤 Proprietário do personagem');
const donoSelect=el('select');
donoLinha.id='proprietarioPersonagem';
donoLinha.append(donoSelect);
donoLinha.style.cssText='display:flex;flex-direction:column;gap:5px;width:100%;margin:8px 0';
$('ficha').append(donoLinha);
let contasDaMesa={};
function atualizarProprietario(){
  const personagem=E.personagens.find(p=>p.id===sel);
  donoLinha.hidden=!mestre||!personagem;
  if(!mestre||!personagem)return;
  const opcoes=new Map();
  const uidMestre=window.MAPA_RPG_SESSAO?.uid;
  if(uidMestre)opcoes.set(uidMestre,'Mestre — minha conta');
  for(const [id,f] of Object.entries(contasDaMesa)){
    const nome=f?.nome||f?.nomePersonagem||f?.displayName||('Jogador '+id.slice(-6));
    opcoes.set(id,nome+(id===uidMestre?' — mestre':''));
  }
  if(personagem.dono&&!opcoes.has(personagem.dono))
    opcoes.set(personagem.dono,'Conta atual · '+personagem.dono.slice(-8));
  donoSelect.replaceChildren(...[...opcoes].map(([id,nome])=>{
    const o=el('option',nome);o.value=id;return o;
  }));
  donoSelect.value=personagem.dono||uidMestre||'';
}
donoSelect.onchange=()=>{
  const personagem=E.personagens.find(p=>p.id===sel);
  if(!mestre||!personagem||!donoSelect.value)return;
  personagem.dono=donoSelect.value;
  salvar();
  $('msg').textContent='Personagem vinculado ao novo proprietário.';
};
onValue(ref(getDatabase(getApp()),'fichas'),snapshot=>{
  contasDaMesa=snapshot.val()||{};
  atualizarProprietario();
},()=>{});

let chavePainel='jogadores';
let modoPainelAnterior=null;
function configurarPainel(){
  const ehMestre=!!mestre;
  if(modoPainelAnterior!==ehMestre){
    chavePainel=ehMestre?'jogadores':'personagem';
    modoPainelAnterior=ehMestre;
  }
  const opcoes=ehMestre?[
    {key:'jogadores',label:'👥 Jogadores',view:viewPersonagens},
    {key:'combate',label:'⚔️ Combate',view:viewCombate},
    {key:'dados',label:'🎲 Dados',view:viewDados}
  ]:[
    {key:'personagem',label:'🧙 Meu personagem',view:viewPersonagens},
    {key:'combate',label:'⚔️ Combate',view:viewCombate},
    {key:'dados',label:'🎲 Dados',view:viewDados}
  ];
  if(!opcoes.some(o=>o.key===chavePainel))chavePainel=opcoes[0].key;
  // A caixa de progressão do extras.js é pessoal para jogadores e administrativa
  // para o mestre: fica junto do personagem para jogador e junto do combate para mestre.
  const xp=$('heroiXp');
  if(xp){
    if(ehMestre)viewCombate.append(xp);
    else viewPersonagens.append(xp);
  }
  navegacao.replaceChildren(...opcoes.map(o=>{
    const b=el('button',o.label);
    b.classList.toggle('on',o.key===chavePainel);
    b.setAttribute('aria-pressed',String(o.key===chavePainel));
    b.onclick=()=>{chavePainel=o.key;configurarPainel()};
    return b;
  }));
  for(const o of opcoes)o.view.hidden=o.key!==chavePainel;
  // O painelMestre() antigo ainda alterna estes atributos. A navegação nova é
  // quem controla a visibilidade, então os conteúdos internos ficam habilitados.
  $('pFicha').hidden=false;$('pDados').hidden=false;$('pOrdem').hidden=false;
  $('prox').hidden=!ehMestre;$('zerar').hidden=!ehMestre;
}

// Os botões usados pelo menu inferior no celular ainda têm os IDs antigos.
// Redireciona-os para as novas abas do painel sem alterar o restante do menu.
$('abaFicha').onclick=()=>{chavePainel=mestre?'jogadores':'personagem';configurarPainel()};
$('abaDados').onclick=()=>{chavePainel='dados';configurarPainel()};
$('abaOrdem').onclick=()=>{chavePainel='combate';configurarPainel()};

// A ficha longa é criada de forma assíncrona em ficha.js. Integra quando existir.
(function integrarFichaCompleta(tentativa=0){
  const painel=$('abaPainel');
  const abrir=[...$('pFicha').querySelectorAll('button')].find(b=>b.textContent.includes('ficha completa'));
  if(painel&&abrir){abrir.replaceWith(painel)}
  else if(tentativa<60)setTimeout(()=>integrarFichaCompleta(tentativa+1),150);
})();

// Botões de acesso rápido existentes continuam no mesmo local.
const barraMapa=$('zoom').parentElement;
const cheia=[...document.body.children].find(b=>b.tagName==='BUTTON'&&b.textContent.includes('Tela cheia'));
if(cheia){cheia.removeAttribute('style');barraMapa.append(cheia)}
if($('bolsaBotao'))barraMapa.append($('bolsaBotao'));

// Girar só aparece na escuridão.
const girar=()=>[...barraMapa.children].find(b=>b.textContent.includes('Girar'));
if(girar())girar().hidden=true;
onValue(ref(getDatabase(getApp()),'publico/mundo/amb'),s=>{if(girar())girar().hidden=s.val()!=='escuro'},()=>{});

// Recolhe grupos longos nas ferramentas, sem esconder o conteúdo operacional principal.
const fechadas=new Set();
function arrumar(){
  for(const id of ['pMundo','pEfeitos','pLoja','pJogo']){
    let fechada=false;
    for(const f of $(id)?.children||[]){
      if(f.tagName==='H2'){fechada=fechadas.has(f.textContent);f.classList.toggle('fechado',fechada)}
      else f.classList.toggle('dobrado',fechada);
    }
  }
  for(const b of document.querySelectorAll('button'))b.classList.toggle('perigo',/^(🗑|Remover|Excluir|Descartar)/.test(b.textContent));
}
document.addEventListener('click',e=>{
  const h=e.target.closest('#pMundo>h2,#pEfeitos>h2,#pLoja>h2,#pJogo>h2');if(!h)return;
  if(!fechadas.delete(h.textContent))fechadas.add(h.textContent);
  arrumar();
});

// Mensagens temporárias continuam visíveis tempo suficiente para leitura.
let some;
new MutationObserver(()=>{
  const m=$('msg');m.classList.remove('sumiu');clearTimeout(some);
  if(!m.querySelector('button'))some=setTimeout(()=>m.classList.add('sumiu'),5000);
}).observe($('msg'),{childList:true,characterData:true,subtree:true});

const telaAntes=tela;
tela=()=>{
  telaAntes();
  const atual=Object.values(GRUPOS).findIndex(g=>g.includes(abaE));
  [...grupos.children].forEach((b,k)=>b.classList.toggle('on',k===atual));
  for(const b of $('abasE').children)b.classList.toggle('fora',!Object.values(GRUPOS)[atual]?.includes(b.dataset.p));
  configurarPainel();
  atualizarProprietario();
  arrumar();
};
let agendado;
new MutationObserver(()=>{clearTimeout(agendado);agendado=setTimeout(arrumar,30)}).observe(document.body,{childList:true,subtree:true});
tela();
