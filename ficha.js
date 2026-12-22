const estilo=document.createElement('style');
estilo.textContent=`#ftexto{width:100%;min-height:140px;box-sizing:border-box}`;
document.head.append(estilo);

// caixa de texto da ficha
const caixa=document.createElement('textarea');
caixa.id='ftexto';caixa.maxLength=6000;
caixa.placeholder='Cole a ficha aqui. Ex.:\nPODERES:\n- Voo\nForça: 18';
$('del').before(caixa);
function mostrar(){
  if(document.activeElement!==caixa)caixa.value=atual()?.texto||'';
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
// botão fixo no canto, visível para todos os jogadores
cheia.style.cssText='position:fixed;left:10px;bottom:10px;z-index:50;padding:10px 14px';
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
