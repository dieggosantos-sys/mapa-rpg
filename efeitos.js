// Cenas, pergaminho do mestre, dano e dados críticos
import {getApp} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {getAuth,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import {getDatabase,ref,set,onValue,query,orderByKey,limitToLast} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js';

const el=(t,txt,cl)=>{const e=document.createElement(t);if(txt)e.textContent=txt;if(cl)e.className=cl;return e};
const db=()=>getDatabase(getApp());
const gravar=(c,v)=>set(ref(db(),c),v).catch(e=>$('msg').textContent='Não salvou: '+e.code);

const css=el('style');css.textContent=`
#tinta,#flash{position:fixed;inset:0;pointer-events:none;z-index:4}
#tinta{mix-blend-mode:soft-light;transition:background 1.5s}
#flash{z-index:75;opacity:0}
#flash.dano{animation:some 1s;background:radial-gradient(#0000 35%,#a00c)}
#flash.ouro{animation:some 2s;background:radial-gradient(#ffd766cc,#c8901a55 40%,#0000 75%)}
#flash.falha{animation:some 2s;background:#2008}
#flash svg{width:100%;height:100%}
@keyframes some{0%,40%{opacity:1}100%{opacity:0}}
.treme{animation:treme .5s}@keyframes treme{20%,60%{transform:translate(-9px,4px)}40%,80%{transform:translate(9px,-4px)}}
#pergaminho{position:fixed;inset:0;z-index:85;display:grid;place-items:center;background:#000a;padding:16px}
#pergaminho>div{width:min(520px,100%);max-height:85vh;overflow:auto;box-sizing:border-box;padding:28px 24px;text-align:center;color:#33230f;
 background:radial-gradient(#efe0b4,#c3a566);border-block:14px solid #6b4a22;border-radius:8px;box-shadow:0 20px 50px #000;animation:desenrola .9s ease-out}
#pergaminho p{white-space:pre-wrap;font:500 20px 'EB Garamond',Georgia,serif;text-align:left}
#pergaminho h2{color:#4a1012;text-shadow:none}
@keyframes desenrola{from{transform:scaleY(.05)}}
#pEfeitos input,#pEfeitos textarea{width:100%;box-sizing:border-box}
#ceu,#neblina,#tochas{position:fixed;pointer-events:none;z-index:3}
#neblina{background:radial-gradient(ellipse at 30% 40%,#cfd8dc77,#0000 55%),radial-gradient(ellipse at 70% 70%,#cfd8dc66,#0000 55%);background-size:160% 160%;animation:deriva 14s ease-in-out infinite alternate}
@keyframes deriva{to{background-position:100% 60%}}
#tochas{background:radial-gradient(#0000 45%,#ff7a1a55);animation:tremula .35s infinite alternate}@keyframes tremula{to{opacity:.55}}
#flash.cura{animation:some 1.4s;background:radial-gradient(#0000 30%,#1fd36a99)}
#flash.raio{animation:some .5s;background:#dfe9ffcc}
#flash.susto{animation:some .7s;background:#fff}
.louco{animation:delirio 2.5s infinite alternate}@keyframes delirio{to{filter:hue-rotate(70deg) blur(1.2px) contrast(1.4)}}
.aviso{position:fixed;inset:0;z-index:84;display:grid;place-content:center;justify-items:center;background:#000d}
.aviso img{max-height:60vh;max-width:80vw}.aviso h2{font-size:40px;color:inherit;text-align:center}
#ampulheta{position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:70;padding:8px 20px;font:900 28px Cinzel,serif;background:#120f0ce6;border:2px solid #9c7a3c;color:#e6d8b8;pointer-events:none}
@media(prefers-reduced-motion:reduce){.treme,.louco,#neblina,#tochas,#pergaminho>div{animation:none}#flash.raio,#flash.susto{display:none}}`;
const tinta=el('div'),flash=el('div');tinta.id='tinta';flash.id='flash';
document.body.append(css,tinta,flash);

// sons curtos gerados no navegador
let au,loop,cena='';
addEventListener('pointerdown',()=>{au=au||new AudioContext();au.resume();fundoSonoro()});
function bip(freq,dur,vol,tipo='sine',quando=0){
  if(!au)return;const o=au.createOscillator(),g=au.createGain(),t=au.currentTime+quando;o.type=tipo;o.frequency.value=freq;
  g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);o.connect(g).connect(au.destination);o.start(t);o.stop(t+dur);
}
let tocando='';
function fundoSonoro(){
  if(!au||tocando===cena)return;tocando=cena;clearInterval(loop);
  if(cena==='taverna')loop=setInterval(()=>{if(Math.random()<.6)bip(90+Math.random()*900,.03,.06,'square')},90); // lareira
  if(cena==='floresta')loop=setInterval(()=>{for(let k=0;k<3;k++)bip(4200,.05,.025,'sine',k*.08)},1400); // grilos
}

const CENAS={ // nome, ambiente, chuva, tema de chefe, cor, clima
  limpa:['☀️ Dia claro','claro',false,false,'',[]],
  taverna:['🍺 Taverna','claro',false,false,'#ff9a2e66',['tochas']],
  floresta:['🌲 Floresta à noite','penumbra',false,false,'#1b3f9e99',['neblina']],
  tempestade:['⛈️ Tempestade','penumbra',true,false,'#3a4a66aa',['chuva','raios']],
  masmorra:['🕯️ Masmorra','escuro',false,false,'#2b1d0e88',['tochas','brasas']],
  batalha:['⚔️ Batalha de chefe','claro',false,true,'#c0101088',['brasas']],
  nevasca:['❄️ Nevasca','penumbra',false,false,'#9cc8ff88',['neve','neblina']],
  pantano:['🐸 Pântano','penumbra',false,false,'#3c6b1e99',['neblina']],
  cemiterio:['🪦 Cemitério','penumbra',false,false,'#4b3a7099',['neblina','raios']],
  vulcao:['🌋 Vulcão','claro',false,false,'#ff4a0077',['brasas']],
  lua:['🩸 Lua de sangue','penumbra',false,true,'#8b0000aa',['neblina']]
};
const CLIMAS={neve:'❄️ Neve',chuva:'🌧️ Chuva',neblina:'🌫️ Neblina',brasas:'✨ Brasas',raios:'⚡ Raios',tochas:'🔥 Tochas'};
let clima={};
function mudarCena(k){
  const [,amb,chuva,tema,,lista]=CENAS[k];
  gravar('publico/cena',k);gravar('publico/clima',Object.fromEntries(lista.map(c=>[c,true])));
  gravar('publico/mundo/amb',amb);gravar('publico/mundo/chuva',chuva);gravar('publico/mundo/tema',tema);
}

// partículas e luz por cima do mapa
const ceu=el('canvas'),nevoeiro=el('div'),tocha=el('div'),g=ceu.getContext('2d');
ceu.id='ceu';nevoeiro.id='neblina';tocha.id='tochas';document.body.append(ceu,nevoeiro,tocha);
let gotas=[],quadro=0;
function animar(){
  const r=$('wrap').getBoundingClientRect(),ativos=['neve','chuva','brasas'].filter(c=>clima[c]);
  for(const e of [ceu,nevoeiro,tocha])Object.assign(e.style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px'});
  ceu.hidden=!r.width||!['neve','chuva','brasas'].some(c=>clima[c]);
  nevoeiro.hidden=!clima.neblina||!r.width;tocha.hidden=!clima.tochas||!r.width;
  if(ceu.width!==(r.width|0)||ceu.height!==(r.height|0)){ceu.width=r.width;ceu.height=r.height}
  g?.clearRect(0,0,ceu.width,ceu.height);
  if(gotas.join()!==ativos.join()&&gotas.tipo!==ativos.join()){gotas=ativos.flatMap(t=>Array.from({length:t==='chuva'?120:70},()=>({t,x:Math.random(),y:Math.random(),v:.5+Math.random()})));gotas.tipo=ativos.join()}
  for(const p of gotas){
    p.y+=p.v*{chuva:.025,neve:.003,brasas:-.004}[p.t];if(p.t!=='chuva')p.x+=Math.sin(p.y*20+p.v*9)*.0015;
    if(p.y>1)p.y=0;if(p.y<0)p.y=1;if(!g)continue;
    g.fillStyle={chuva:'#9cc4ffaa',neve:'#fffd',brasas:'#ff8a2add'}[p.t];
    g.fillRect(p.x*ceu.width,p.y*ceu.height,p.t==='chuva'?1:2+p.v*2,p.t==='chuva'?12:2+p.v*2);
  }
  quadro=Object.values(clima).some(Boolean)?requestAnimationFrame(animar):0;
}
setInterval(()=>{if(clima.raios&&Math.random()<.3){flash.className='';void flash.offsetWidth;flash.className='raio';chiado(.6,400,1.4)}},4000);

// chiados (trovão, vento, sussurro, passos)
function chiado(vol,corte,dur,quando=0){
  if(!au)return;const b=au.createBuffer(1,au.sampleRate*dur,au.sampleRate),d=b.getChannelData(0);
  for(let n=0;n<d.length;n++)d[n]=(Math.random()*2-1)*(1-n/d.length);
  const s=au.createBufferSource(),f=au.createBiquadFilter(),v=au.createGain();s.buffer=b;f.frequency.value=corte;v.gain.value=vol;
  s.connect(f).connect(v).connect(au.destination);s.start(au.currentTime+quando);
}
const temporizadoresEfeitos=new Set();
function agendarEfeito(fn,ms){
  const id=setTimeout(()=>{temporizadoresEfeitos.delete(id);fn()},ms);
  temporizadoresEfeitos.add(id);return id;
}
function repetirEfeito(fn,ms){
  const id=setInterval(fn,ms);temporizadoresEfeitos.add(id);return id;
}
const SONS={
  sino:['🔔 Sino',()=>[0,1.2,2.4].forEach(q=>{bip(440,1.6,.25,'sine',q);bip(1108,1,.08,'sine',q)})],
  uivo:['🐺 Uivo',()=>[300,380,470,520,480,400,320].forEach((f,k)=>bip(f,.5,.12,'triangle',k*.22))],
  porta:['🚪 Rangido',()=>[90,110,95,130,105,70].forEach((f,k)=>bip(f,.25,.18,'sawtooth',k*.14))],
  susto:['😱 Susto',()=>{efeito('susto');chiado(.9,3000,.8);bip(60,1,.6,'sawtooth')}],
  terremoto:['🌍 Terremoto',()=>{let n=0,t;t=repetirEfeito(()=>{efeito('tremor');chiado(.5,180,.6);if(++n>5){clearInterval(t);temporizadoresEfeitos.delete(t)}},500)}],
  vitoria:['🏆 Vitória',()=>{efeito('ouro');[523,523,523,659,784,659,784,1047].forEach((f,k)=>bip(f,.35,.18,'square',k*.17))}]
};
const evento=(tipo,extra)=>gravar('publico/evento',{t:Date.now(),tipo,...extra});
function tela_cheia(titulo,img,cor,tempo){
  const v=el('div',null,'aviso');v.style.color=cor;
  if(img){const i=el('img');i.src=img;v.append(i)}
  v.append(el('h2',titulo));v.onclick=()=>v.remove();document.body.append(v);setTimeout(()=>v.remove(),tempo);
}
let relogio;
function acontecer(d){
  if(SONS[d.tipo])return SONS[d.tipo][1]();
  if(d.tipo==='chefe'){tela_cheia(String(d.nome),d.img,'#ff5a4a',4500);efeito('tremor');[0,.5,1,1.3,1.6].forEach(q=>{bip(55,.45,.6,'sine',q);chiado(.4,200,.3,q)})}
  if(d.tipo==='ampulheta'){
    clearInterval(relogio);$('ampulheta')?.remove();const v=el('div');v.id='ampulheta';document.body.append(v);let n=d.seg|0;
    const passo=()=>{v.textContent='⏳ '+n;if(n<=10)bip(900,.08,.2,'square');if(n--<=0){clearInterval(relogio);v.textContent='⌛ Acabou!';bip(150,1,.4,'sawtooth');setTimeout(()=>v.remove(),2500)}};
    passo();relogio=setInterval(passo,1000);
  }
}

// aba do mestre
const aba=el('button','🎭 Clima'),sec=el('section');aba.dataset.p=sec.id='pEfeitos';sec.hidden=true;
aba.onclick=()=>{abaE='pEfeitos';tool='mover';tela()};$('abasE').append(aba);$('esq').append(sec);
const cenas=el('div',null,'bar'),titulo=el('input'),texto=el('textarea');
cenas.append(...Object.entries(CENAS).map(([k,v])=>botao(v[0],()=>mudarCena(k))));
titulo.placeholder='Título do pergaminho';titulo.maxLength=80;texto.placeholder='O que os jogadores vão ler';texto.rows=7;texto.maxLength=2000;
const tempos=el('div',null,'bar'),eventos=el('div',null,'bar'),climas=el('div',null,'bar'),chefes=el('div',null,'bar');
climas.append(...Object.entries(CLIMAS).map(([k,n])=>botao(n,()=>gravar('publico/clima/'+k,clima[k]?null:true))));
eventos.append(...Object.entries(SONS).map(([k,v])=>botao(v[0],()=>evento(k))));
tempos.append(...[30,60,120].map(n=>botao('⏳ '+n+'s',()=>evento('ampulheta',{seg:n}))));
chefes.append(botao('👑 Anunciar chefe',()=>{
  const q=E.inimigos.find(o=>o.id===selI)||E.inimigos.find(o=>o.chefe);
  if(!q)return $('msg').textContent='Crie ou selecione um chefe primeiro.';
  evento('chefe',{nome:q.nome,img:q.boneco||null})}));
sec.append(el('h2','Clima'),climas,
  el('h2','Limpeza da tela'),
  botao('🧹 Limpar todos os efeitos da tela',limparEfeitosParaTodos),
  el('h2','Momentos'),eventos,chefes,tempos,el('h2','Cenas'),cenas,el('h2','Pergaminho'),titulo,texto,botao('📜 Enviar para todos',()=>{
  if(!texto.value.trim())return texto.focus();
  gravar('publico/pergaminho',{t:Date.now(),titulo:titulo.value.trim(),texto:texto.value.trim()});texto.value='';titulo.value=''}));

let escreve;
function pergaminho(d){
  $('pergaminho')?.remove();clearInterval(escreve);
  const v=el('div'),folha=el('div'),p=el('p');v.id='pergaminho';
  folha.append(el('h2',d.titulo||'Mensagem do mestre'),p,botao('Fechar',()=>{clearInterval(escreve);v.remove()}));v.append(folha);document.body.append(v);
  let n=0;escreve=setInterval(()=>{p.textContent=d.texto.slice(0,++n);if(n>=d.texto.length)clearInterval(escreve)},28);
  p.onclick=()=>{clearInterval(escreve);p.textContent=d.texto}; // toque mostra tudo
  bip(520,.6,.12,'triangle');bip(780,.8,.08,'triangle',.15);
}

// Remove os efeitos visuais e ambientes temporários desta sessão em todos os clientes.
// Não altera personagens, mapa, paredes, portas, armadilhas ou fichas.
function limparEfeitosLocais(){
  ignorarEfeitoSanidade=true;
  clima={};
  if(quadro){cancelAnimationFrame(quadro);quadro=0}
  if(g&&ceu.width&&ceu.height)g.clearRect(0,0,ceu.width,ceu.height);
  ceu.hidden=true;nevoeiro.hidden=true;tocha.hidden=true;
  flash.className='';flash.innerHTML='';flash.style.removeProperty('opacity');
  tinta.style.background='transparent';
  $('wrap')?.classList.remove('treme','louco');
  document.querySelectorAll('.aviso,#pergaminho,#ampulheta').forEach(v=>v.remove());
  clearInterval(escreve);escreve=0;
  clearInterval(relogio);relogio=0;
  clearInterval(sussurro);sussurro=0;
  for(const id of temporizadoresEfeitos){clearTimeout(id);clearInterval(id)}
  temporizadoresEfeitos.clear();
  clearInterval(loop);loop=0;tocando='';cena='';
}

function limparEfeitosParaTodos(){
  // Limpa primeiro neste navegador; o evento abaixo replica a limpeza aos demais.
  limparEfeitosLocais();
  gravar('publico/clima',{});
  gravar('publico/cena',null);
  gravar('publico/mundo/amb','claro');
  gravar('publico/mundo/chuva',false);
  gravar('publico/mundo/tema',false);
  gravar('publico/limparEfeitos',{t:Date.now()});
  $('msg').textContent='Efeitos visuais removidos para todos os jogadores.';
}

function efeito(tipo){
  flash.className='';flash.innerHTML='';void flash.offsetWidth;flash.className=tipo;
  if(['dano','falha','tremor','susto'].includes(tipo)){const w=$('wrap');w.classList.remove('treme');void w.offsetWidth;w.classList.add('treme')}
  if(tipo==='falha')flash.innerHTML='<svg viewBox="0 0 100 100" preserveAspectRatio="none" fill="none" stroke="#fff" stroke-width=".4"><path d="M48 46L30 20 26 2M48 46L75 30 100 24M48 46L60 70 55 100M48 46L20 60 0 74M48 46L85 68 100 90M30 20L12 18M75 30L80 6M60 70L82 100"/></svg>';
  if(tipo==='dano')bip(90,.4,.4,'sawtooth');
  if(tipo==='ouro')[523,659,784,1047].forEach((f,k)=>bip(f,.6,.15,'triangle',k*.1));
  if(tipo==='falha'){bip(180,.3,.3,'square');bip(70,.8,.35,'sawtooth',.2)}
}

// dano, cura, queda, sanidade e passos
let uid,antes={},sussurro,ignorarEfeitoSanidade=false;
const telaAntes=tela;
tela=()=>{
  telaAntes();
  const novo={};let louco=false,passo=null;
  for(const p of E.personagens){
    const a=antes[p.id],meu=p.dono===uid;novo[p.id]={vida:p.vida,x:p.x,y:p.y};
    if(!mestre&&meu&&p.sanidade<=5)louco=true;
    if(!a)continue;
    if(meu||mestre){
      if(p.vida<=0&&a.vida>0){tela_cheia(p.nome+' caiu…',null,'#c33',3500);efeito('dano')}
      else if(p.vida<a.vida)efeito('dano');
      else if(p.vida>a.vida){efeito('cura');[660,880,1320].forEach((f,k)=>bip(f,.5,.1,'sine',k*.12))}
    }
    if((a.x!==p.x||a.y!==p.y)&&(mestre||meu||E.nevoa[p.y]?.[p.x]!=='1'))passo=p;
  }
  antes=novo;
  if(passo){const agua=/água|agua/i.test(E.terrenos[E.mapa[passo.y]?.[passo.x]]?.[0]||'');[0,.22,.44].forEach(q=>chiado(.25,agua?2500:350,agua?.2:.08,q))}
  if(!louco)ignorarEfeitoSanidade=false;
  const mostrarLouco=louco&&!ignorarEfeitoSanidade;
  $('wrap').classList.toggle('louco',mostrarLouco);
  if(mostrarLouco&&!sussurro)sussurro=setInterval(()=>chiado(.15,900+Math.random()*900,.9),2600);
  if(!mostrarLouco&&sussurro){clearInterval(sussurro);sussurro=0}
};

let parar=[];
onAuthStateChanged(getAuth(getApp()),u=>{
  parar.forEach(f=>f());parar=[];if(!u)return;uid=u.uid;
  let visto,ultima,ev;
  parar.push(onValue(ref(db(),'publico/clima'),s=>{clima=s.val()||{};cancelAnimationFrame(quadro);animar()}));
  parar.push(onValue(ref(db(),'publico/evento'),s=>{const d=s.val(),t=d?.t||0;if(ev!==undefined&&t!==ev&&d)acontecer(d);ev=t}));
  parar.push(onValue(ref(db(),'publico/cena'),s=>{cena=s.val()||'';tinta.style.background=CENAS[cena]?.[4]||'';fundoSonoro()}));
  parar.push(onValue(ref(db(),'publico/pergaminho'),s=>{const d=s.val(),t=d?.t||0;if(visto!==undefined&&t!==visto&&d)pergaminho(d);visto=t}));
  let ultimaLimpeza;
  parar.push(onValue(ref(db(),'publico/limparEfeitos'),s=>{
    const t=s.val()?.t||0;
    if(ultimaLimpeza!==undefined&&t&&t!==ultimaLimpeza)limparEfeitosLocais();
    ultimaLimpeza=t;
  }));
  parar.push(onValue(query(ref(db(),'rolagens'),orderByKey(),limitToLast(1)),s=>{
    const [k,v]=Object.entries(s.val()||{})[0]||['',null];
    if(ultima===undefined||!v||k===ultima){ultima=k;return}ultima=k;
    const d20=[...v.t.matchAll(/d20=(\d+)/g)].map(m=>+m[1]);
    const tipo=d20.includes(20)?'ouro':d20.includes(1)?'falha':null;
    if(tipo)agendarEfeito(()=>efeito(tipo),1400); // depois que o dado para
  }));
});
