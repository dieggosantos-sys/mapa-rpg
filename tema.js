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

// Tema "Cavaleiros do Arco": pedra e ouro forjado + energia ciano de super-herói
const css = `
@import url('https://fonts.googleapis.com/css2?family=Cinzel:wght@700;900&family=Rajdhani:wght@500;700&display=swap');
:root{color-scheme:dark;--bg:#080b16;--fg:#e8eefc;--card:#141b30;--ac:#d92645;--ouro:#f0c35a;--arco:#43e0ff;
 --canto:polygon(10px 0,100% 0,100% calc(100% - 10px),calc(100% - 10px) 100%,0 100%,0 10px)}
body{font:500 17px Rajdhani,system-ui,sans-serif;color:var(--fg);min-height:100vh;max-width:none;align-items:start;
 grid-template-columns:minmax(0,1fr) 300px;
 background:radial-gradient(ellipse at 50% 0,#43e0ff26,#0000 60%),radial-gradient(ellipse at 50% 100%,#d9264526,#0000 55%),
 repeating-linear-gradient(0deg,#0000 0 63px,#ffffff0a 63px 64px),repeating-linear-gradient(90deg,#0000 0 63px,#ffffff0a 63px 64px),#080b16 fixed}
body.mestre{max-width:none;grid-template-columns:260px minmax(0,1fr) 300px}
body>aside{color:var(--fg);padding:14px;border:2px solid var(--ouro);border-radius:4px 18px;
 background:linear-gradient(160deg,#1a2340f2,#0c1122f7);box-shadow:inset 0 0 0 4px #080b16,inset 0 0 0 5px #43e0ff55,0 0 18px #43e0ff33}
h1,h2{font-family:Cinzel,Georgia,serif;font-weight:900;letter-spacing:2px;color:var(--ouro);text-shadow:0 2px 0 #000,0 0 14px #43e0ffaa}
h1{font-size:40px;text-align:center}
h2{font-size:21px;border-bottom:2px solid;border-image:linear-gradient(90deg,var(--ouro),var(--arco),#0000) 1;padding-bottom:4px}
main{color:var(--fg);min-width:0}
main>.bar{justify-content:center}
button{font:700 14px Rajdhani,system-ui,sans-serif;letter-spacing:1px;color:#fff;cursor:pointer;border:0;border-radius:0;
 clip-path:var(--canto);background:linear-gradient(#2a3a66,#141d38);box-shadow:inset 0 0 0 1px var(--ouro),inset 0 -3px 0 #43e0ff99}
button:hover{filter:brightness(1.35)}
button:active{transform:translateY(2px)}
button:focus-visible{outline:2px solid var(--arco);outline-offset:-4px}
button.on{background:linear-gradient(#d92645,#73101f);box-shadow:inset 0 0 0 2px var(--ouro)}
input,textarea,select{background:#0a1020;color:var(--fg);border:1px solid #4a6a9a;border-radius:3px}
input:focus,textarea:focus,select:focus{outline:2px solid var(--arco)}
.carta{border:1px solid var(--ouro);border-left:4px solid var(--arco);box-shadow:0 4px 12px #0008}
#wrap{max-height:80vh;border:8px solid #252e48;border-radius:6px 26px;outline:2px solid var(--ouro);background:#05070f;
 box-shadow:inset 0 0 0 2px var(--arco),0 0 26px #43e0ff55,0 20px 40px #000c}
.dado{background:radial-gradient(circle at 35% 30%,#fff3c4,#f0c35a 45%,#9a6414);color:#160f04;font:900 18px Cinzel,serif;
 box-shadow:0 0 14px #f0c35a88}
progress{accent-color:var(--arco)}
li.atual{outline:2px solid var(--arco);background:#43e0ff22;box-shadow:0 0 12px #43e0ff77}

/* ficha e carta de herói no mesmo estilo */
body .heroi,body .cartaH{color:var(--fg);border:2px solid var(--ouro);border-radius:4px 22px;
 background:linear-gradient(165deg,#1d2a50,#0b1020 70%);box-shadow:inset 0 0 0 4px #0b1020,inset 0 0 0 5px var(--arco),0 0 22px #43e0ff55}
body .heroi h3,body .cartaH h2{font:900 24px Cinzel,serif;color:#fff;background:linear-gradient(90deg,#73101f,#d92645,#73101f);
 border-block:2px solid var(--ouro);text-shadow:0 2px 0 #000}
body .heroi h4,body .cartaH h3{color:var(--arco);border-bottom-color:var(--ouro)}
body .heroi .item{border-bottom-color:#43e0ff55}
body .cartaH .status div{border-color:var(--ouro);background:#43e0ff14}
body .cartaH .status b{color:var(--ouro)}

#nav{display:none}
@media(min-width:761px) and (max-width:1100px){body,body.mestre{grid-template-columns:1fr 1fr}main{grid-column:1/-1;order:-1}}
@media(max-width:760px){
 body,body.mestre{grid-template-columns:minmax(0,1fr);padding:8px 8px 90px}
 body>main,body>aside{display:none}
 body[data-v=mapa]>main,body[data-v=mestre]>#esq,body[data-v=dir]>#dir{display:block}
 h1{font-size:28px}
 #wrap{max-height:68vh;border-width:5px}
 #nav{display:flex;position:fixed;left:0;right:0;bottom:0;z-index:5;gap:4px;padding:6px 6px calc(6px + env(safe-area-inset-bottom,0px));
  background:#0b1020;border-top:2px solid var(--ouro);box-shadow:0 -4px 16px #43e0ff44}
 #nav button{flex:1;min-height:52px;padding:4px;font-size:12px}
 body:not(.mestre) #nav .so{display:none}
 /* botões flutuantes acima do menu */
 #cartaBotao{bottom:calc(76px + env(safe-area-inset-bottom,0px))!important}
 body>button[style*="fixed"]{bottom:calc(128px + env(safe-area-inset-bottom,0px))!important}
}
@media(prefers-reduced-motion:reduce){button:active{transform:none}}`;
const estilo = document.createElement('style');
estilo.textContent = css;
document.head.append(estilo);

// menu do celular
document.querySelector('body>aside:not(#esq)').id = 'dir';
const nav = document.createElement('nav');
nav.id = 'nav';
const itens = [
  ['🗺️ Mapa', 'mapa'],
  ['🦸 Ficha', 'dir', 'abaFicha'],
  ['🎲 Dados', 'dir', 'abaDados'],
  ['⚔️ Ordem', 'dir', 'abaOrdem', 1],
  ['👑 Mestre', 'mestre', null, 1],
];
for (const [nome, vista, aba, so] of itens) {
  const b = document.createElement('button');
  b.textContent = nome;
  if (so) b.className = 'so';
  b.onclick = () => {
    if (aba) $(aba).click();
    document.body.dataset.v = vista;
    for (const o of nav.children) o.classList.toggle('on', o === b);
    scrollTo(0, 0);
  };
  nav.append(b);
}
document.body.append(nav);
nav.firstChild.click();

// imagem do mapa (o mestre envia, todos veem)
const db = getDatabase(getApp()),
  onde = ref(db, 'publico/fundo');
const avisar = (t) => ($('msg').textContent = t);
function mostrar(src) {
  if (!src) src = CONFIG.imagem;
  if (!src) {
    temFundo = false;
    desenhar();
    return;
  }
  fundo.onload = () => {
    temFundo = true;
    desenhar();
  };
  fundo.onerror = () => {
    temFundo = false;
    desenhar();
    avisar('Não achei a imagem do mapa.');
  };
  fundo.src = src;
}
const rotulo = document.createElement('label'),
  arquivo = document.createElement('input');
arquivo.type = 'file';
arquivo.accept = 'image/*';
rotulo.append(`🖼️ Imagem do mapa (proporção ${CONFIG.largura}:${CONFIG.altura}) `, arquivo);
const tirar = document.createElement('button');
tirar.textContent = 'Tirar imagem do mapa';
$('mestreBar').prepend(rotulo, tirar);
arquivo.onchange = async () => {
  const f = arquivo.files[0];
  arquivo.value = '';
  if (!f) return;
  try {
    avisar('Enviando o mapa…');
    const b = await createImageBitmap(f),
      k = Math.min(1, 1800 / Math.max(b.width, b.height)),
      t = document.createElement('canvas');
    t.width = Math.round(b.width * k);
    t.height = Math.round(b.height * k);
    t.getContext('2d').drawImage(b, 0, 0, t.width, t.height);
    await set(onde, t.toDataURL('image/jpeg', 0.82));
    avisar('Mapa enviado!');
  } catch (e) {
    avisar('Não consegui enviar a imagem: ' + (e.code || e.message));
  }
};
tirar.onclick = () => set(onde, null).catch((e) => avisar('Erro: ' + (e.code || e.message)));
onAuthStateChanged(getAuth(getApp()), (u) => {
  if (u)
    onValue(
      onde,
      (s) => mostrar(s.val()),
      (e) => avisar('Sem acesso à imagem do mapa: ' + e.code),
    );
});
