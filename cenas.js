// Cenários do mestre (abas e setas) e mapa maior
import {getApp} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {getAuth,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import {getDatabase,ref,get,set,update,onValue} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js';

const el=(t,texto)=>{const e=document.createElement(t);if(texto)e.textContent=texto;return e};
const db=getDatabase(getApp()),banco=c=>ref(db,c),novoNome=()=>Date.now().toString(36);
const erro=e=>$('msg').textContent='Não consegui trocar o cenário: '+(e.code||e.message);
let cenas={},atualId=null,ocupado=false,parar=[];

const css=el('style');css.textContent=`
#cenas{display:flex;gap:4px;overflow-x:auto;margin:4px 0}#cenas button{white-space:nowrap;flex:none}
#moldura{position:relative}
#moldura>button{position:absolute;top:50%;transform:translateY(-50%);z-index:4;width:44px;height:72px;font-size:24px;opacity:.85}
#anterior{left:4px}#proximo{right:4px}
@media(min-width:1001px){
 body,body.mestre{max-width:none!important;gap:8px;padding:8px}
 body{grid-template-columns:minmax(0,1fr) 270px!important}
 body.mestre{grid-template-columns:230px minmax(0,1fr) 270px!important}
 main h1{display:none}
 #wrap{max-height:calc(100dvh - 150px)!important}

 body[data-largo]:not([data-cheia]){
   grid-template-columns:minmax(0,1fr)!important;
   max-width:92vw!important;
   margin-inline:auto!important;
 }
 body[data-largo]:not([data-cheia])>aside{display:none!important}
}
@media(max-width:1000px){#largo{display:none}}`;
document.body.append(css);

const barra=el('div'),moldura=el('div');barra.id='cenas';moldura.id='moldura';
$('wrap').before(barra,moldura);
const volta=botao('◀',()=>passo(-1)),segue=botao('▶',()=>passo(1));volta.id='anterior';segue.id='proximo';
moldura.append(volta,$('wrap'),segue);

const largo=botao('⬌ Mapa grande',()=>{
 const b=document.body;
 if(b.dataset.largo){
   delete b.dataset.largo;
   largo.textContent='⬌ Mapa grande';
 }else{
   b.dataset.largo='1';
   largo.textContent='⬌ Mostrar painéis';
 }
});
largo.id='largo';$('zoom').after(largo);

const ordem=()=>Object.entries(cenas).sort((a,b)=>a[1].ordem-b[1].ordem);

// guarda o que está na mesa agora
async function foto(){
 const [p,a,m]=await Promise.all(['publico','aberturas','mestre'].map(async c=>(await get(banco(c))).val()||{}));
 return {
   mapa:p.mapa??null,
   nevoa:p.nevoa??null,
   cidades:p.cidades??null,
   fundo:p.fundo??null,
   mundo:p.mundo??null,
   cena:p.cena??null,
   clima:p.clima??null,
   aberturas:a,
   armadilhas:m.armadilhas??null,
   inimigos:m.inimigos??null,
   lugares:Object.fromEntries(E.personagens.map(o=>[o.id,{x:o.x,y:o.y}]))
 };
}

async function garantir(){ // na primeira vez, a mesa atual vira o Cenário 1
 if(atualId&&cenas[atualId])return;
 const id=novoNome();cenas[id]={nome:'Cenário 1',ordem:Date.now()};atualId=id;
 await update(banco('mestre'),{['cenas/'+id]:cenas[id],cenaAtual:id});
}

async function ir(id){
 if(ocupado||!mestre||id===atualId||!cenas[id])return;
 if(!confirm('Levar a mesa para "'+cenas[id].nome+'"?'))return;
 ocupado=true;
 try{
   const d=cenas[id].dados||{},lista=Object.values(d.inimigos||{});
   const m={
     'mestre/cenaAtual':id,
     ['mestre/cenas/'+atualId+'/dados']:await foto(),
     aberturas:d.aberturas??null,
     visiveis:lista.filter(q=>q.visivel).map(({id,nome,icone,chefe,x,y})=>({id,nome,icone:icone??null,chefe:chefe??null,x,y}))
   };
   for(const k of ['mapa','nevoa','cidades','fundo','mundo','cena','clima'])m['publico/'+k]=d[k]??null;
   for(const k of ['armadilhas','inimigos'])m['mestre/'+k]=d[k]??null;
   for(const o of E.personagens){
     const l=d.lugares?.[o.id];
     if(l){
       m['personagens/'+o.id+'/x']=l.x;
       m['personagens/'+o.id+'/y']=l.y;
     }
   }
   selI=null;tool='mover';
   await update(ref(db),m);
   $('msg').textContent='Cenário: '+cenas[id].nome;
 }catch(e){erro(e)}
 ocupado=false;
}

async function passo(n){
 try{await garantir()}catch(e){return erro(e)}
 const l=ordem(),alvo=l[l.findIndex(([id])=>id===atualId)+n];
 if(alvo)ir(alvo[0]);
 else $('msg').textContent=n>0?'Este é o último cenário. Use + Cenário.':'Este é o primeiro cenário.';
}

async function novo(){
 const nome=prompt('Nome do novo cenário');
 if(!nome)return;
 try{
   await garantir();
   await set(banco('mestre/cenas/'+novoNome()),{nome,ordem:Date.now()});
 }catch(e){erro(e)}
}

function desenharAbas(){
 const l=ordem(),n=l.findIndex(([id])=>id===atualId);
 barra.hidden=volta.hidden=segue.hidden=!mestre;
 volta.disabled=n<=0;
 segue.disabled=n<0||n>=l.length-1;
 barra.replaceChildren(
   ...l.map(([id,v])=>botao(v.nome,()=>ir(id),id===atualId)),
   botao('+ Cenário',novo),
   botao('✏️',async()=>{
     try{
       await garantir();
       const nome=prompt('Novo nome',cenas[atualId].nome);
       if(nome)await set(banco('mestre/cenas/'+atualId+'/nome'),nome);
     }catch(e){erro(e)}
   }),
   botao('🗑️',()=>{
     const nome=prompt('Digite o nome do cenário a excluir (não pode ser o atual)');
     const a=l.find(([id,v])=>id!==atualId&&v.nome===nome);
     if(a)set(banco('mestre/cenas/'+a[0]),null).catch(erro);
     else if(nome)$('msg').textContent='Não achei esse cenário.';
   })
 );
}

const telaAntes=tela;
tela=()=>{telaAntes();desenharAbas()};

onAuthStateChanged(getAuth(getApp()),u=>{
 parar.forEach(f=>f());
 parar=[];
 if(!u)return;

 // só os mestres conseguem ler estes caminhos
 parar.push(onValue(banco('mestre/cenas'),s=>{
   cenas=s.val()||{};
   desenharAbas();
 },()=>{}));

 parar.push(onValue(banco('mestre/cenaAtual'),s=>{
   atualId=s.val();
   desenharAbas();
 },()=>{}));
});

desenharAbas();
