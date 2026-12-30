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

// aba lateral: todos veem; cada jogador edita a sua; os mestres editam todas
(async()=>{
  const base='https://www.gstatic.com/firebasejs/10.12.2/firebase-';
  const [A,U,D]=await Promise.all(['app','auth','database'].map(n=>import(base+n+'.js')));
  while(!A.getApps().length)await new Promise(r=>setTimeout(r,200));
  const auth=U.getAuth(A.getApp()),db=D.getDatabase(A.getApp());
  const MESTRES=['brunnogomesos@gmail.com','dieggo.gamers@gmail.com'];
  const novo=(tag,texto)=>{const e=document.createElement(tag);if(texto)e.textContent=texto;return e};

  const css=novo('style',`
#abaBotao{position:fixed;right:0;top:28%;z-index:41;padding:14px 8px;writing-mode:vertical-rl}
#abaPainel{position:fixed;top:0;right:0;bottom:0;z-index:40;width:min(380px,88vw);box-sizing:border-box;overflow-y:auto;
 padding:14px 14px 90px;background:#0f1529;color:#e8eefc;border-left:2px solid #f0c35a;transform:translateX(105%);visibility:hidden;transition:.25s}
#abaPainel.aberta{transform:none;visibility:visible}
#abaPainel.aberta+#abaBotao{right:min(380px,88vw)}
#abaPainel>*{display:block;width:100%;box-sizing:border-box;margin:0 0 10px}
#abaPainel img{width:130px;height:130px;margin:0 auto 10px;border-radius:50%;border:3px solid #f0c35a;object-fit:cover}
#abaPainel textarea{height:55vh;white-space:pre-wrap}
#abaPainel [hidden]{display:none}`);
  document.head.append(css);

  const painel=novo('div'),botao=novo('button','📜 Fichas'),lista=novo('select'),img=novo('img'),
    arquivo=novo('input'),nome=novo('input'),texto=novo('textarea'),gravar=novo('button','Salvar ficha'),aviso=novo('div');
  painel.id='abaPainel';botao.id='abaBotao';
  arquivo.type='file';arquivo.accept='image/*';arquivo.title='Foto do rosto';
  nome.placeholder='Nome do personagem';nome.maxLength=60;
  texto.maxLength=20000;
  painel.append(lista,img,arquivo,nome,texto,gravar,aviso);
  document.body.append(painel,botao);
  botao.onclick=()=>painel.classList.toggle('aberta');

  let eu,mestre=false,fichas={},vendo,foto='',mudou=false,parar;
  function mostrar(forcar){
    if(!eu)return;
    lista.replaceChildren();
    // Mestre pode consultar todas as fichas; jogador só vê a própria.
    const ids=mestre?new Set([eu.uid,...Object.keys(fichas)]):[eu.uid];
    for(const id of ids){
      const o=novo('option',(fichas[id]?.nome||'Sem nome')+(id===eu.uid?' (minha)':''));
      o.value=id;lista.append(o);
    }
    lista.hidden=!mestre;
    lista.value=vendo;
    const pode=mestre||vendo===eu.uid;
    arquivo.hidden=gravar.hidden=!pode;
    nome.readOnly=texto.readOnly=!pode;
    if(mudou&&!forcar)return; // não apaga o que está sendo digitado
    const f=fichas[vendo]||{};
    nome.value=f.nome||'';texto.value=f.texto||'';foto=f.foto||'';
    img.src=foto;img.hidden=!foto;mudou=false;
  }
  lista.onchange=()=>{vendo=lista.value;aviso.textContent='';mostrar(true)};
  nome.oninput=texto.oninput=()=>mudou=true;
  arquivo.onchange=async()=>{
    const f=arquivo.files[0];arquivo.value='';if(!f)return;
    try{
      const b=await createImageBitmap(f),l=Math.min(b.width,b.height),c=document.createElement('canvas');
      c.width=c.height=256;
      c.getContext('2d').drawImage(b,(b.width-l)/2,(b.height-l)/2,l,l,0,0,256,256);
      foto=c.toDataURL('image/jpeg',.85);img.src=foto;img.hidden=false;mudou=true;
      aviso.textContent='Toque em Salvar ficha para enviar a foto.';
    }catch{aviso.textContent='Não consegui abrir essa imagem.'}
  };
  gravar.onclick=async()=>{
    try{
      await D.set(D.ref(db,'fichas/'+vendo),{nome:nome.value,texto:texto.value,foto});
      mudou=false;aviso.textContent='Ficha salva!';
    }catch(e){aviso.textContent='Não salvou: '+(e.code||e.message)}
  };
  U.onAuthStateChanged(auth,u=>{
    parar?.();eu=u;fichas={};mudou=false;botao.hidden=!u;
    if(!u){painel.classList.remove('aberta');return}
    vendo=u.uid;mestre=u.emailVerified&&MESTRES.includes(u.email);
    mostrar(true);
    parar=D.onValue(D.ref(db,'fichas'),s=>{fichas=s.val()||{};mostrar()},e=>aviso.textContent='Sem acesso às fichas: '+e.code);
  });
})();
