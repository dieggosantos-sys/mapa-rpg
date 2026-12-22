import {getApp} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {getAuth,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import {getDatabase,ref,set,onValue} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js';

const css=`
@import url('https://fonts.googleapis.com/css2?family=Bangers&family=Cinzel:wght@700&family=Crimson+Text:wght@400;700&display=swap');
:root{color-scheme:light;--bg:#2a170c;--fg:#2b1a0c;--card:#f3e3bd;--ac:#8e1b23;--ouro:#e8b84a}
body{font:16px 'Crimson Text',Georgia,serif;min-height:100vh;
 background:radial-gradient(ellipse at 50% 30%,#0000 40%,#000b),repeating-linear-gradient(90deg,#0000 0 138px,#0008 138px 141px),repeating-linear-gradient(178deg,#4a2a14 0 7px,#3d220f 7px 13px,#53311a 13px 17px) fixed;
 max-width:none;align-items:start;grid-template-columns:minmax(0,1fr) 290px}
body.mestre{max-width:none;grid-template-columns:250px minmax(0,1fr) 290px}
body>aside{color:var(--fg);padding:14px;border-radius:6px;border:3px solid #7a5520;
 background:radial-gradient(circle at 30% 20%,#fff6,#0000 60%),linear-gradient(135deg,#f3e3bd,#d9bd85);
 box-shadow:inset 0 0 40px #7a4a1a99,0 10px 24px #000a}
h1,h2{font-family:Bangers,Impact,sans-serif;letter-spacing:3px;color:var(--ouro);text-shadow:2px 2px 0 var(--ac),4px 4px 0 #000}
h1{font-size:44px;text-align:center}
h2{font-size:24px}
main{color:#f3e3bd;min-width:0}
main>.bar{justify-content:center}
button{font-family:Cinzel,Georgia,serif;font-size:13px;color:#ffe9b0;background:linear-gradient(#6b3f1f,#3a200e);
 border:2px solid #b98a35;box-shadow:0 3px 0 #000a,inset 0 1px 0 #fff3;cursor:pointer}
button:hover{filter:brightness(1.25)}
button:active{transform:translateY(2px);box-shadow:none}
button.on{background:linear-gradient(#b5262f,#6e0f16);border-color:#ffd96b}
input,textarea{background:#fff8e6;color:var(--fg);border:1px solid #8a6a35}
.carta{border:2px solid #9a7230;box-shadow:2px 4px 8px #0006}
#wrap{max-height:80vh;border:14px solid #5a3418;border-radius:12px;outline:3px solid var(--ouro);background:#1c1108;
 box-shadow:inset 0 0 0 3px var(--ouro),0 0 0 7px #241206,0 20px 40px #000c}
.dado{background:linear-gradient(135deg,#ffe28a,#b9781c);color:#2b1a0c;font:700 18px Cinzel,serif}
#todas progress,.carta progress{accent-color:var(--ac)}
li.atual{outline-color:var(--ac);background:#fff3}
#nav{display:none}
@media(min-width:761px) and (max-width:1100px){body,body.mestre{grid-template-columns:1fr 1fr}main{grid-column:1/-1;order:-1}}
@media(max-width:760px){
 body,body.mestre{grid-template-columns:minmax(0,1fr);padding:8px 8px 90px}
 body>main,body>aside{display:none}
 body[data-v=mapa]>main,body[data-v=mestre]>#esq,body[data-v=dir]>#dir{display:block}
 h1{font-size:32px}
 #wrap{max-height:68vh;border-width:6px}
 #nav{display:flex;position:fixed;left:0;right:0;bottom:0;z-index:5;gap:4px;padding:6px 6px calc(6px + env(safe-area-inset-bottom,0px));
  background:linear-gradient(#4a2a14,#1c0f06);border-top:3px solid var(--ouro)}
 #nav button{flex:1;min-height:52px;padding:4px;font-size:11px}
 body:not(.mestre) #nav .so{display:none}
}`;
const estilo=document.createElement('style');estilo.textContent=css;document.head.append(estilo);

// menu do celular
document.querySelector('body>aside:not(#esq)').id='dir';
const nav=document.createElement('nav');nav.id='nav';
const itens=[['🗺️ Mapa','mapa'],['🦸 Ficha','dir','abaFicha'],['🎲 Dados','dir','abaDados'],['⚔️ Ordem','dir','abaOrdem',1],['👑 Mestre','mestre',null,1]];
for(const [nome,vista,aba,so] of itens){
  const b=document.createElement('button');b.textContent=nome;if(so)b.className='so';
  b.onclick=()=>{
    if(aba)$(aba).click();
    document.body.dataset.v=vista;
    for(const o of nav.children)o.classList.toggle('on',o===b);
    scrollTo(0,0);
  };
  nav.append(b);
}
document.body.append(nav);nav.firstChild.click();

// imagem do mapa (o mestre envia, todos veem)
const db=getDatabase(getApp()),onde=ref(db,'publico/fundo');
const avisar=t=>$('msg').textContent=t;
function mostrar(src){
  if(!src)src=CONFIG.imagem;
  if(!src){temFundo=false;desenhar();return}
  fundo.onload=()=>{temFundo=true;desenhar()};
  fundo.src=src;
}
const rotulo=document.createElement('label'),arquivo=document.createElement('input');
arquivo.type='file';arquivo.accept='image/*';
rotulo.append(`🖼️ Imagem do mapa (proporção ${CONFIG.largura}:${CONFIG.altura}) `,arquivo);
const tirar=document.createElement('button');tirar.textContent='Tirar imagem do mapa';
$('mestreBar').prepend(rotulo,tirar);
arquivo.onchange=async()=>{
  const f=arquivo.files[0];arquivo.value='';if(!f)return;
  try{
    avisar('Enviando o mapa…');
    const b=await createImageBitmap(f),k=Math.min(1,1800/Math.max(b.width,b.height)),t=document.createElement('canvas');
    t.width=Math.round(b.width*k);t.height=Math.round(b.height*k);
    t.getContext('2d').drawImage(b,0,0,t.width,t.height);
    await set(onde,t.toDataURL('image/jpeg',.82));
    avisar('Mapa enviado!');
  }catch(e){avisar('Não consegui enviar a imagem: '+(e.code||e.message))}
};
tirar.onclick=()=>set(onde,null).catch(e=>avisar('Erro: '+(e.code||e.message)));
onAuthStateChanged(getAuth(getApp()),u=>{
  if(u)onValue(onde,s=>mostrar(s.val()),e=>avisar('Sem acesso à imagem do mapa: '+e.code));
});
