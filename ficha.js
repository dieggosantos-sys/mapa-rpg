const estilo=document.createElement('style');
estilo.textContent=`
#ftexto{width:100%;min-height:140px;box-sizing:border-box}
.heroi{margin-top:12px;padding:14px;color:#2b1a0c;border:4px double #8a6420;border-radius:10px;overflow-wrap:anywhere;
 background:linear-gradient(160deg,#fff6da,#e6c98d);box-shadow:inset 0 0 30px #8a5a2066,0 8px 18px #0008}
.heroi img{display:block;margin:0 auto 8px;max-width:140px;max-height:180px}
.heroi h3{margin:0 -14px 10px;padding:8px;text-align:center;font:30px Bangers,Impact,sans-serif;letter-spacing:2px;color:#ffd96b;
 background:linear-gradient(#b5262f,#6e0f16);border-block:3px solid #e8b84a;text-shadow:2px 2px 0 #000}
.heroi h4{margin:12px 0 4px;font:700 15px Cinzel,Georgia,serif;color:#8e1b23;border-bottom:2px solid #b98a35;text-transform:uppercase}
.heroi .item{display:flex;justify-content:space-between;gap:10px;padding:3px 0;border-bottom:1px dotted #8a6420}
.heroi .item span:last-child{text-align:right}
.heroi p{margin:4px 0}`;
document.head.append(estilo);

const caixa=document.createElement('textarea');
caixa.id='ftexto';caixa.maxLength=6000;
caixa.placeholder='Cole a ficha aqui. Ex.:\nPODERES:\n- Voo\nForça: 18';
$('del').before(caixa);
const carta_=document.createElement('div');
$('pFicha').append(carta_);

function el(tag,texto,classe){const e=document.createElement(tag);if(texto)e.textContent=texto;if(classe)e.className=classe;return e}
function mostrar(){
  const p=atual();
  if(document.activeElement!==caixa)caixa.value=p?.texto||'';
  carta_.replaceChildren();carta_.className='';
  if(!p?.texto)return;
  carta_.className='heroi';
  const foto=p.boneco||p.img;
  if(foto){const i=el('img');i.src=foto;i.alt='';carta_.append(i)}
  carta_.append(el('h3',p.nome));
  for(const bruta of p.texto.split('\n')){
    const t=bruta.replace(/[*#_]/g,'').trim();
    if(!t)continue;
    const par=t.match(/^([^:]{1,30}):\s*(.+)$/);
    if(/^[-•]/.test(t))carta_.append(el('p','✦ '+t.slice(1).trim()));
    else if(t.endsWith(':')||(t.length<30&&t===t.toUpperCase()&&/[A-ZÀ-Ú]{3}/.test(t)))carta_.append(el('h4',t.replace(/:$/,'')));
    else if(par){const d=el('div','','item');d.append(el('strong',par[1]),el('span',par[2]));carta_.append(d)}
    else carta_.append(el('p',t));
  }
}
caixa.onchange=()=>{const p=atual();if(!p)return;p.texto=caixa.value;salvar();caixa.blur();tela()};

const anterior=tela;
tela=()=>{anterior();mostrar()};
tela();

$('fimg').parentElement.firstChild.textContent='Imagem (só o rosto) ';
$('fboneco').parentElement.firstChild.textContent='Importar boneco (corpo inteiro) ';

// modo tela cheia com painel lateral
const cheiaCss=document.createElement('style');
cheiaCss.textContent=`
#seta{display:none}
body[data-cheia]{display:block;padding:6px!important;max-width:none!important}
body[data-cheia]>#esq,body[data-cheia]>#nav,body[data-cheia] h1{display:none!important}
body[data-cheia]>main{display:block!important}
body[data-cheia] #wrap{max-height:calc(100dvh - 70px);border-width:6px}
body[data-cheia] canvas:not([style*="250%"]){width:min(100%,calc((100dvh - 82px) * ${CONFIG.largura / CONFIG.altura}))!important;margin:auto}
body[data-cheia]>#dir{display:block!important;position:fixed;top:0;right:0;bottom:0;z-index:6;width:min(330px,85vw);
 box-sizing:border-box;overflow-y:auto;transform:translateX(110%);transition:transform .25s}
body[data-cheia][data-gaveta]>#dir{transform:none}
body[data-cheia]>#seta{display:block;position:fixed;right:0;top:50%;z-index:7;width:40px;height:72px;padding:0;font-size:22px;border-radius:12px 0 0 12px}
body[data-cheia][data-gaveta]>#seta{right:min(330px,85vw)}`;
document.head.append(cheiaCss);

const cheia=document.createElement('button'),seta=document.createElement('button');
seta.id='seta';seta.textContent='◀';seta.setAttribute('aria-label','Abrir ou fechar ficha, dados e ordem');
document.body.append(seta,cheia);
// botão fixo no canto, visível para todos os jogadores (também na tela cheia)
cheia.style.cssText='position:fixed;left:10px;bottom:60px;z-index:50;padding:10px 14px';
function modoCheio(on){
  if(on){document.body.dataset.cheia='1';document.documentElement.requestFullscreen?.().catch(()=>{})}
  else{delete document.body.dataset.cheia;if(document.fullscreenElement)document.exitFullscreen()}
  delete document.body.dataset.gaveta;seta.textContent='◀';
  cheia.textContent=on?'✖ Sair da tela cheia':'⛶ Tela cheia';
}
cheia.onclick=()=>modoCheio(!document.body.dataset.cheia);
seta.onclick=()=>{
  const abrir=!document.body.dataset.gaveta;
  if(abrir)document.body.dataset.gaveta='1';else delete document.body.dataset.gaveta;
  seta.textContent=abrir?'▶':'◀';
};
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement&&document.body.dataset.cheia)modoCheio(false)});
modoCheio(false);

