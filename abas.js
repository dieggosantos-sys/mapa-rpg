// Organização em abas e sub-abas
import {getApp} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {getDatabase,ref,set,push} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js';

const el=(t,texto,classe)=>{const e=document.createElement(t);if(texto)e.textContent=texto;if(classe)e.className=classe;return e};
const css=el('style',`
.sub{display:flex;gap:4px;margin:6px 0;padding-bottom:6px;border-bottom:1px solid #4a6a9a}
.sub button{flex:1;min-height:36px;padding:4px;font-size:13px}
[data-s] [data-g]{display:none!important}
[data-s=pin] [data-g=pin],[data-s=cid] [data-g=cid],[data-s=nev] [data-g=nev],[data-s=arq] [data-g=arq],
[data-s=sta] [data-g=sta],[data-s=vis] [data-g=vis],[data-s=not] [data-g=not]{display:inline-block!important}
[data-s] [data-g][hidden]{display:none!important}
.chips{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin:8px 0}
.chips button{min-height:48px}
#escolha{display:none}
#historico>:nth-child(n+11){display:none}
#historico>div{padding:6px 0;border-bottom:1px solid #4a6a9a55}
details summary{cursor:pointer;margin:6px 0}
#abaPainel:not(.aberta)+#abaBotao{display:none}`);
document.head.append(css);

// cria botões de sub-aba; troca(chave) mostra o conteúdo escolhido
function barra(itens,troca){
  const d=el('div','','sub');
  const escolher=k=>{for(const b of d.children)b.classList.toggle('on',b.dataset.k===k);troca(k)};
  for(const [k,n] of itens){const b=el('button',n);b.dataset.k=k;b.onclick=()=>escolher(k);d.append(b)}
  d.escolher=escolher;return d;
}
function paineis(dentro,itens){
  const caixas=Object.fromEntries(itens.map(([k,,...f])=>{const c=el('div');c.append(...f);return[k,c]}));
  const b=barra(itens,k=>{for(const [n,c] of Object.entries(caixas))c.hidden=n!==k});
  dentro.append(b,...Object.values(caixas));b.escolher(itens[0][0]);return b;
}
const filtro=(alvo,itens)=>barra(itens,k=>{alvo.dataset.s=k;tool='mover';tela()});

// Mapa: Pintar, Cidades, Névoa, Arquivo
const mapa=$('pMapa'),sMapa=filtro(mapa,[['pin','🎨 Pintar'],['cid','🏙️ Cidades'],['nev','🌫️ Névoa'],['arq','💾 Arquivo']]);
mapa.prepend(sMapa);
for(const e of $('mestreBar').children)e.dataset.g=['cobrir','revelartudo'].includes(e.id)?'nev':'arq';

// Ficha: Personagem (Status, Visual, Notas), Grupo, História
const ficha=$('ficha');
['sta','vis','sta','sta','vis','vis','vis','not','not'].forEach((g,k)=>ficha.children[k].dataset.g=g);
const sFicha=barra([['sta','❤️ Status'],['vis','🎭 Visual'],['not','📝 Notas']],k=>ficha.dataset.s=k);
const completa=el('button','📜 Abrir ficha completa');completa.onclick=()=>$('abaBotao')?.click();
const sPer=paineis($('pFicha'),[['eu','👤 Meu personagem',$('lista'),sFicha,ficha],['grupo','👥 Jogadores',$('todas')],['hist','📜 Ficha completa',completa]]);
sFicha.escolher('sta');

// Dados: tocar no dado soma um
const chips=el('div','','chips'),campos=[...$('escolha').querySelectorAll('input')];
const nomes=[4,6,8,10,12,20,100];
const pintarChips=()=>nomes.forEach((f,k)=>{const n=Number(campos[k].value);chips.children[k].textContent='d'+f+(n?' ×'+n:'');chips.children[k].classList.toggle('on',n>0)});
nomes.forEach((f,k)=>{const b=el('button');b.onclick=()=>{campos[k].value=Math.min(10,Number(campos[k].value)+1);pintarChips()};chips.append(b)});
const zera=el('button','Zerar');zera.onclick=()=>{campos.forEach(c=>c.value=0);pintarChips()};chips.append(zera);
pintarChips();
const limpar=el('button','🧹 Limpar histórico para todos');
limpar.onclick=()=>{
  if(!confirm('Apagar o histórico de dados da tela de todos?'))return;
  const db=getDatabase(getApp());
  set(ref(db,'publico/limpouDados'),push(ref(db,'rolagens')).key).catch(e=>$('msg').textContent='Não consegui limpar: '+e.code);
};
const pDados=$('pDados');
// O histórico pertence somente à sub-aba "Histórico". Não o mova primeiro
// para "Rolar" e depois novamente para "Histórico", pois isso deixa a
// montagem dependente de mudanças na ordem dos filhos do painel.
const rolagem=[chips,...[...pDados.children].filter(no=>no.id!=='historico')];
paineis(pDados,[['rolar','🎲 Rolar',...rolagem],['his','📖 Histórico',limpar,$('historico')]]);

// Sessão
paineis($('pSes'),[['ano','Anotações',$('diario')],['dano','Dano',$('eventos')]]);

// NPCs: uma sub-aba por grupo
let grupo='Civis';
const sGrupo=el('div');$('catalogo').before(sGrupo);
const abertos=new Set();
const base=tela;
tela=()=>{
  base();
  [...$('tools').children].forEach((b,k,l)=>{if(k)b.dataset.g=k<3?'cid':k<5?'nev':'pin'});
  // o chão padrão vira a borracha: apaga a pintura e mostra o mapa de novo
  const bo=$('tools').children[5+Object.keys(E.terrenos).indexOf(Object.keys(CONFIG.terrenos)[0])];
  if(bo){bo.textContent='🧽 Borracha';bo.style.borderBottom=''}
  const cartas=[...$('catalogo').children],gs=cartas.map(c=>c.firstChild.textContent);
  if(!gs.includes(grupo))grupo=gs[0];
  const b=barra(gs.map(g=>[g,g]),g=>{grupo=g;cartas.forEach((c,k)=>c.hidden=gs[k]!==g)});
  sGrupo.replaceChildren(b);b.escolher(grupo);
  // cartas de inimigo: o que se usa na luta fica à vista, o resto em "Editar"
  [...$('inimigos').children].forEach((c,k)=>{
    const d=el('details');d.append(el('summary','⚙️ Editar'),...[...c.children].slice(5));
    d.open=abertos.has(k);d.ontoggle=()=>d.open?abertos.add(k):abertos.delete(k);c.append(d);
  });
  limpar.hidden=!document.body.classList.contains('mestre');
  // O jogador vê a própria ficha; a lista geral de jogadores fica restrita ao mestre.
  sPer.children[1].hidden=!mestre;
};
sMapa.escolher('pin');
