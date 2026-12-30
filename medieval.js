import {getApp} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {getAuth,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import {getDatabase,ref,onValue,query,orderByKey,limitToLast} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js';

// ==========================================
// medieval.js
// Interface medieval, abertura da sessão,
// animação compartilhada dos dados e turnos.
// ==========================================

const el=(t,texto,classe)=>{
  const e=document.createElement(t);
  if(texto!==undefined && texto!==null) e.textContent=texto;
  if(classe) e.className=classe;
  return e;
};

// ==========================================
// TEMA: FANTASIA MEDIEVAL / D&D
// ==========================================

const css=el('style',`
@import url('https://fonts.googleapis.com/css2?family=Cinzel:wght@500;600;700;800;900&family=EB+Garamond:wght@500;600;700&display=swap');

:root{
  --bg:#101a13;
  --fg:#e8dfc5;
  --card:#1b281d;
  --verde:#263d29;
  --verde-claro:#526b43;
  --folha:#91a76a;
  --madeira:#55391f;
  --madeira-clara:#95663b;
  --ouro:#c3a16a;
  --ouro-claro:#dfc58e;
  --pergaminho:#d6c49b;
  --vermelho:#762b29;
  --arco:#93a66c;
}

body{
  font:500 17px 'EB Garamond',Georgia,serif;
  background:
    radial-gradient(ellipse at 50% 0%,#30462e 0%,transparent 48%),
    radial-gradient(ellipse at 100% 100%,#263a29 0%,transparent 45%),
    linear-gradient(145deg,#101a13,#0b120d 70%);
  background-attachment:fixed;
  color:var(--fg);
}

body>aside{
  background:linear-gradient(145deg,#243326,#152119 65%,#111a13);
  border:1px solid var(--ouro);
  border-radius:7px;
  box-shadow:
    inset 0 0 0 4px #101a13,
    inset 0 0 0 5px #c3a16a55,
    0 12px 35px #000b;
}

h1,h2{
  font-family:Cinzel,serif;
  color:#d2b77e;
  text-shadow:0 2px 4px #000;
  letter-spacing:1px;
}

button{
  font:700 14px Cinzel,serif;
  letter-spacing:.4px;
  color:#eee3c6;
  border:1px solid #a88a55;
  border-radius:5px;
  background:linear-gradient(145deg,#344a32,#1b2a1d 75%);
  box-shadow:inset 0 1px 0 #ffffff20,0 3px 7px #0006;
  transition:all .2s ease;
}

button:hover{
  background:linear-gradient(145deg,#506642,#263c29);
  border-color:#dfc38b;
  box-shadow:0 0 10px #82965c55;
}

button.on{
  background:linear-gradient(145deg,#853b32,#52201e);
  border-color:#c39a64;
  box-shadow:0 0 10px #b17d4566;
}

input,textarea,select{
  background:#111d15;
  color:var(--fg);
  border:1px solid #7b6945;
  border-radius:4px;
  font-family:'EB Garamond',serif;
}

input:focus,textarea:focus,select:focus{
  outline:1px solid var(--ouro);
  box-shadow:0 0 8px #c3a16a55;
}

.carta{
  background:linear-gradient(120deg,#1d2a20,#17231a);
  border:1px solid #87744c;
  border-left:4px solid var(--folha);
  border-radius:4px;
  box-shadow:0 4px 12px #0005;
}

/* Moldura de madeira antiga ao redor do mapa */
#wrap{
  position:relative;
  isolation:isolate;
  border:14px solid transparent;
  border-radius:8px;
  background:
    linear-gradient(#101810,#101810) padding-box,
    repeating-linear-gradient(
      135deg,
      #392516 0px,
      #674326 7px,
      #8b6037 12px,
      #4a301d 19px,
      #a47743 23px,
      #50331f 30px
    ) border-box;
  outline:2px solid #c9a66a;
  outline-offset:3px;
  box-shadow:
    0 0 0 3px #182319,
    0 0 0 5px #a88650,
    0 0 0 8px #34251a,
    0 15px 38px #000c;
}

/* Folhas ornamentais nos cantos da moldura */
#wrap::before{
  content:'❧';
  position:absolute;
  top:-27px;
  left:-24px;
  z-index:20;
  pointer-events:none;
  font:900 34px Georgia,serif;
  color:#a7b477;
  transform:rotate(-28deg);
  text-shadow:
    12px 8px 0 #82965c,
    24px -1px 0 #657d43,
    4px 17px 0 #b0b985,
    1px 2px 3px #172013;
}

#wrap::after{
  content:'❧';
  position:absolute;
  bottom:-27px;
  right:-24px;
  z-index:20;
  pointer-events:none;
  font:900 34px Georgia,serif;
  color:#a7b477;
  transform:rotate(152deg);
  text-shadow:
    12px 8px 0 #82965c,
    24px -1px 0 #657d43,
    4px 17px 0 #b0b985,
    1px 2px 3px #172013;
}

/* Aparência de reserva dos dados; dados.js aplica as faces SVG */
.dado{
  background:linear-gradient(145deg,#526447,#243526);
  color:#f4e7c5;
  font:900 18px Cinzel,serif;
  border:1px solid #b99a61;
  border-radius:5px;
  box-shadow:inset 0 1px 3px #ffffff30,0 4px 8px #0008;
  filter:drop-shadow(0 0 4px #82965c66);
}

#abaPainel{
  background:#17241a!important;
  color:var(--fg)!important;
  border-left-color:var(--ouro)!important;
}

#nav{
  background:linear-gradient(#1d2a20,#101a13);
  border-top:1px solid var(--ouro);
  box-shadow:0 -5px 15px #0006;
}

/* Livro de abertura */
.veu{
  position:fixed;
  inset:0;
  z-index:100;
  display:grid;
  place-items:center;
  background:radial-gradient(ellipse at center,#263b28,#0b120d 75%);
  transition:opacity .6s;
}

.livro{
  position:relative;
  width:min(240px,62vw);
  aspect-ratio:3/4;
  perspective:1200px;
  filter:drop-shadow(0 15px 25px #000b);
}

.pagina,.capa{
  position:absolute;
  inset:0;
  display:grid;
  place-content:center;
  text-align:center;
  padding:18px;
  font:900 24px Cinzel,serif;
}

.pagina{
  background:radial-gradient(#e9dbb9,#c0a875);
  color:#3c3220;
  border:3px solid #9a7d4d;
}

.capa{
  background:linear-gradient(145deg,#40583b,#1a2b1c 65%,#101b13);
  color:#d5bb7e;
  border:7px double #b99a61;
  outline:2px solid #52391f;
  transform-origin:left;
  backface-visibility:hidden;
  animation:abrir 1.6s .7s ease-in-out forwards;
  box-shadow:inset 0 0 20px #0008;
}

@keyframes abrir{to{transform:rotateY(-160deg)}}

/* Salão da sessão */
#salao{
  z-index:60;
  background:radial-gradient(ellipse at center,#30442d,#101a13 80%);
  overflow:auto;
}

#salao>div{
  width:min(360px,90vw);
  display:grid;
  gap:10px;
  text-align:center;
  padding:24px;
  border:6px double var(--ouro);
  border-radius:6px;
  background:linear-gradient(145deg,#243426,#142017);
  box-shadow:0 12px 35px #000b;
}

/* Resultado de rolagem compartilhado */
#rolagemMesa{
  position:fixed;
  z-index:55;
  transform:translate(-50%,-50%);
  pointer-events:none;
  text-align:center;
  width:min(340px,90vw);
  padding:14px;
  background:#142017ed;
  border:2px solid var(--ouro);
  border-radius:6px;
  box-shadow:0 8px 25px #000b;
}

#rolagemMesa .dados{
  display:flex;
  flex-wrap:wrap;
  justify-content:center;
  gap:8px;
}

#rolagemMesa strong{
  display:block;
  margin-top:8px;
  font:900 20px Cinzel,serif;
  color:#d5bb7e;
}

@media(prefers-reduced-motion:reduce){
  .capa{animation-duration:.01s;animation-delay:0s}
  button{transition:none}
}
`);
document.body.append(css);

// ==========================================
// LIVRO DE ABERTURA
// ==========================================

const veu=el('div','','veu');
const livro=el('div','','livro');

livro.append(
  el('div','Que a aventura comece','pagina'),
  el('div',CONFIG.titulo,'capa')
);

veu.append(livro);
document.body.append(veu);

const fechar=()=>{
  veu.style.opacity=0;
  setTimeout(()=>veu.remove(),600);
};

veu.onclick=fechar;
setTimeout(fechar,2800);

// ==========================================
// SALÃO: PARTICIPAR DA SESSÃO
// ==========================================

function salao(){
  const s=el('div','','veu');
  const q=el('div');
  s.id='salao';

  const meus=mestre?[]:E.personagens.filter(podeEditar);
  const escolha=el('select');
  const nome=el('input');
  const entrar=el('button',mestre?'👑 Conduzir a sessão':'⚔️ Participar da Sessão');

  q.append(el('h2','Salão da Mesa'));

  if(!mestre){
    for(const p of meus){
      const o=el('option',p.nome);
      o.value=p.id;
      escolha.append(o);
    }

    const novo=el('option','+ Novo personagem');
    novo.value='';
    escolha.append(novo);

    nome.placeholder='Nome do personagem';
    nome.maxLength=20;

    escolha.onchange=()=>{nome.hidden=!!escolha.value};
    nome.hidden=!!escolha.value;

    q.append(escolha,nome);
  }

  entrar.onclick=()=>{
    if(!mestre){
      if(escolha.value){
        sel=escolha.value;
      }else{
        if(!nome.value.trim())return nome.focus();
        novoPersonagem();
        atual().nome=nome.value.trim();
        salvar();
      }
      tela();
    }
    s.remove();
  };

  q.append(entrar);
  s.append(q);
  document.body.append(s);
}

if(window.mesaPronta){
  setTimeout(salao,300);
}else{
  addEventListener('mesa-pronta',()=>setTimeout(salao,300),{once:true});
}

// ==========================================
// ANIMAÇÃO COMPARTILHADA DOS DADOS
// ==========================================

let some,gira;

function naMesa(dados,nome,final,estilo){
  $('rolagemMesa')?.remove();
  clearTimeout(some);
  clearInterval(gira);

  const caixa=el('div');
  const linha=el('div','','dados');
  const texto=el('strong',nome);
  caixa.id='rolagemMesa';

  const els=dados.map(([f])=>el('div','','dado rolando d'+f));

  els.forEach((d,k)=>{
    // Guarda a aparência de quem rolou para dados.js poder aplicar
    // a skin mesmo se dados.js terminar de carregar depois deste módulo.
    if(estilo && typeof estilo==='object'){
      try{d.dataset.estiloDado=JSON.stringify(estilo)}catch(e){}
    }
    window.vestir?.(d,dados[k][0],estilo);
  });

  linha.append(...els);
  caixa.append(linha,texto);
  document.body.append(caixa);

  const mapa=$('wrap');
  const r=mapa?.getBoundingClientRect();

  caixa.style.left=(r?.width?r.left+r.width/2:innerWidth/2)+'px';
  caixa.style.top=(r?.height?Math.max(120,Math.min(innerHeight-120,r.top+r.height/2)):innerHeight/2)+'px';

  gira=setInterval(()=>{
    els.forEach((d,k)=>{
      d.textContent=1+Math.floor(Math.random()*dados[k][0]);
    });
  },80);

  some=setTimeout(()=>{
    clearInterval(gira);

    els.forEach((d,k)=>{
      d.classList.remove('rolando');
      d.textContent=dados[k][1]??'⚔';
    });

    if(final)texto.textContent=nome+' · '+final;
    some=setTimeout(()=>caixa.remove(),2500);
  },1300);
}

// ==========================================
// FIREBASE: ROLAGENS E TURNOS
// ==========================================

let parar=[];

onAuthStateChanged(getAuth(getApp()),u=>{
  parar.forEach(f=>f());
  parar=[];
  if(!u)return;

  const db=getDatabase(getApp());
  let ultima,turno;

  parar.push(onValue(
    query(ref(db,'rolagens'),orderByKey(),limitToLast(1)),
    s=>{
      const [k,v]=Object.entries(s.val()||{})[0]||['',null];
      if(ultima===undefined||!v||k===ultima){ultima=k;return}
      ultima=k;

      const bruto=String(v.t||'');
      const dados=[...bruto.matchAll(/d(\d+)=(\d+)/g)].map(m=>[+m[1],+m[2]]);
      const nome=bruto.includes(': d')
        ?bruto.slice(0,bruto.lastIndexOf(': d'))
        :E.personagens.find(p=>p.dono===v.uid)?.nome||'Alguém';

      naMesa(dados,nome,'Total '+bruto.split('→').pop().trim(),v.dado);
    }
  ));

  parar.push(onValue(ref(db,'publico/turno'),s=>{
    const valor=s.val();
    const t=JSON.stringify(valor);
    const antes=turno;
    turno=t;

    if(antes===undefined||antes===t||!valor)return;

    setTimeout(()=>{
      if(valor.iniciativa){
        if(!valor.pronto||!valor.atorNome)return;
        const p=E.personagens.find(o=>o.id===valor.atorId);
        const texto=valor.atorTipo==='inimigo'
          ?'vez dos inimigos'
          :p?.dono===u.uid?'é a sua vez!':'é a vez';
        naMesa([[20]],valor.atorNome,texto);
        return;
      }

      const p=E.personagens[valor.vez||0];
      if(p){
        naMesa(
          [[20]],
          p.nome,
          p.dono===u.uid?'é a sua vez!':'é a vez'
        );
      }
    },400);
  }));
});
