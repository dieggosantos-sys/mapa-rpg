import {getApp} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {getAuth,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import {getDatabase,ref,onValue,query,orderByKey,limitToLast} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js';

const el=(t,texto,classe)=>{const e=document.createElement(t);if(texto)e.textContent=texto;if(classe)e.className=classe;return e};
// Visual: pedra, ferro, pergaminho e um fio de luz fria
const css=el('style',`
@import url('https://fonts.googleapis.com/css2?family=Cinzel:wght@600;900&family=EB+Garamond:wght@500;700&display=swap');
:root{--bg:#0b0a09;--fg:#d9ccb0;--card:#17130f;--ac:#6e1418;--ouro:#9c7a3c;--arco:#5fb3a8}
body{font:500 17px 'EB Garamond',Georgia,serif;background:radial-gradient(ellipse at top,#241b12,#0b0a09 65%) fixed;color:var(--fg)}
body>aside{background:linear-gradient(#17130f,#0f0d0b);border:1px solid var(--ouro);border-radius:2px;box-shadow:inset 0 0 0 4px #0b0a09,inset 0 0 0 5px #9c7a3c55,0 10px 30px #000}
h1,h2{font-family:Cinzel,serif;color:#c9a45c;text-shadow:0 2px 3px #000}
button{font:600 14px Cinzel,serif;letter-spacing:0;color:#e6d8b8;clip-path:none;border-radius:2px;border:1px solid var(--ouro);background:linear-gradient(#2a231b,#15110d);box-shadow:inset 0 1px 0 #ffffff14}
button.on{background:linear-gradient(#7a1a1f,#3d0a0d);box-shadow:0 0 8px #5fb3a866}
input,textarea,select{background:#0e0c0a;color:var(--fg);border:1px solid #5a4a2e;border-radius:2px}
.carta{border:1px solid #5a4a2e;border-left:3px solid var(--arco)}
#wrap{border:6px solid #2b2118;border-radius:2px;outline:1px solid var(--ouro);box-shadow:0 0 0 3px #0b0a09,0 0 24px #5fb3a822,0 20px 40px #000}
.dado{background:linear-gradient(140deg,#4a4036,#17130f);color:#f0dfb4;font:900 18px Cinzel,serif;box-shadow:none;filter:drop-shadow(0 0 5px #5fb3a8)}
#abaPainel{background:#120f0c!important;color:var(--fg)!important;border-left-color:var(--ouro)!important}
#nav{background:#0f0d0b;border-top-color:var(--ouro);box-shadow:none}
.veu{position:fixed;inset:0;z-index:100;display:grid;place-items:center;background:#080706;transition:opacity .6s}
.livro{position:relative;width:min(240px,62vw);aspect-ratio:3/4;perspective:1200px}
.pagina,.capa{position:absolute;inset:0;display:grid;place-content:center;text-align:center;padding:18px;font:900 24px Cinzel,serif}
.pagina{background:radial-gradient(#e3d3a8,#a98f5e);color:#3a2a14}
.capa{background:linear-gradient(135deg,#4a1012,#1c0708);color:#c9a45c;border:6px double #9c7a3c;transform-origin:left;backface-visibility:hidden;animation:abrir 1.6s .7s ease-in-out forwards}
@keyframes abrir{to{transform:rotateY(-160deg)}}
#salao{z-index:60;background:radial-gradient(#241b12,#080706);overflow:auto}
#salao>div{width:min(360px,90vw);display:grid;gap:10px;text-align:center;padding:24px;border:6px double var(--ouro);background:#120f0c}
#rolagemMesa{position:fixed;z-index:55;transform:translate(-50%,-50%);pointer-events:none;text-align:center;width:min(340px,90vw);padding:14px;background:#0b0a09e6;border:1px solid var(--ouro)}
#rolagemMesa .dados{display:flex;flex-wrap:wrap;justify-content:center;gap:8px}
#rolagemMesa strong{display:block;margin-top:8px;font:900 20px Cinzel,serif;color:#c9a45c}
@media(prefers-reduced-motion:reduce){.capa{animation-duration:.01s;animation-delay:0s}}`);
document.body.append(css);

// livro se abrindo a cada entrada (toque para pular)
const veu=el('div','','veu'),livro=el('div','','livro');
livro.append(el('div','Que a aventura comece','pagina'),el('div',CONFIG.titulo,'capa'));
veu.append(livro);document.body.append(veu);
const fechar=()=>{veu.style.opacity=0;setTimeout(()=>veu.remove(),600)};
veu.onclick=fechar;setTimeout(fechar,2800);

// salão: participar da sessão
function salao(){
  const s=el('div','','veu'),q=el('div');s.id='salao';
  const meus=mestre?[]:E.personagens.filter(podeEditar),escolha=el('select'),nome=el('input'),entrar=el('button',mestre?'👑 Conduzir a sessão':'⚔️ Participar da Sessão');
  q.append(el('h2','Salão da Mesa'));
  if(!mestre){
    for(const p of meus){const o=el('option',p.nome);o.value=p.id;escolha.append(o)}
    const novo=el('option','+ Novo personagem');novo.value='';escolha.append(novo);
    nome.placeholder='Nome do personagem';nome.maxLength=20;
    escolha.onchange=()=>nome.hidden=!!escolha.value;nome.hidden=!!escolha.value;
    q.append(escolha,nome);
  }
  entrar.onclick=()=>{
    if(!mestre){
      if(escolha.value)sel=escolha.value;
      else{if(!nome.value.trim())return nome.focus();novoPersonagem();atual().nome=nome.value.trim();salvar()}
      tela();
    }
    s.remove();
  };
  q.append(entrar);s.append(q);document.body.append(s);
}
if(window.mesaPronta)setTimeout(salao,300);else addEventListener('mesa-pronta',()=>setTimeout(salao,300),{once:true});

// dados girando sobre a mesa, para todos
let some,gira;
function naMesa(dados,nome,final,estilo){
  $('rolagemMesa')?.remove();clearTimeout(some);clearInterval(gira);
  const caixa=el('div'),linha=el('div','','dados'),texto=el('strong',nome);caixa.id='rolagemMesa';
  const els=dados.map(([f])=>el('div','','dado rolando d'+f));els.forEach((d,k)=>window.vestir?.(d,dados[k][0],estilo));linha.append(...els);caixa.append(linha,texto);document.body.append(caixa);
  const r=$('wrap').getBoundingClientRect();
  caixa.style.left=(r.width?r.left+r.width/2:innerWidth/2)+'px';
  caixa.style.top=(r.height?Math.max(120,Math.min(innerHeight-120,r.top+r.height/2)):innerHeight/2)+'px';
  gira=setInterval(()=>els.forEach((d,k)=>d.textContent=1+Math.floor(Math.random()*dados[k][0])),80);
  some=setTimeout(()=>{
    clearInterval(gira);els.forEach((d,k)=>{d.classList.remove('rolando');d.textContent=dados[k][1]??'⚔'});
    if(final)texto.textContent=nome+' · '+final;
    some=setTimeout(()=>caixa.remove(),2500);
  },1300);
}

let parar=[];
onAuthStateChanged(getAuth(getApp()),u=>{
  parar.forEach(f=>f());parar=[];if(!u)return;
  const db=getDatabase(getApp());let ultima,turno;
  parar.push(onValue(query(ref(db,'rolagens'),orderByKey(),limitToLast(1)),s=>{
    const [k,v]=Object.entries(s.val()||{})[0]||['',null];
    if(ultima===undefined||!v||k===ultima){ultima=k;return}
    ultima=k;
    const dados=[...v.t.matchAll(/d(\d+)=(\d+)/g)].map(m=>[+m[1],+m[2]]);
    const nome=v.t.includes(': d')?v.t.slice(0,v.t.lastIndexOf(': d')):E.personagens.find(p=>p.dono===v.uid)?.nome||'Alguém';
    naMesa(dados,nome,'Total '+v.t.split('→').pop().trim(),v.dado);
  }));
  parar.push(onValue(ref(db,'publico/turno'),s=>{
    const t=JSON.stringify(s.val()),antes=turno;turno=t;
    if(antes===undefined||antes===t||!s.val())return;
    setTimeout(()=>{const p=E.personagens[s.val().vez||0];if(p)naMesa([[20]],p.nome,p.dono===u.uid?'é a sua vez!':'é a vez')},400);
  }));
});
