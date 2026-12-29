// Aparência dos dados: formato de cada poliedro, cores e acabamento
const CHAVE='meus-dados',padrao={cor:'#7a1a1f',num:'#f0dfb4',fim:'resina',canto:'vivo'};
let meu={...padrao};
try{meu={...padrao,...JSON.parse(localStorage.getItem(CHAVE))}}catch(e){}
window.meuDado=meu;

// contorno e faces (caixa 100x100): [pontos, luz]; luz >0 clareia, <0 escurece
const F={
 4:['50,4 96,88 4,88',[['50,4 4,88 50,62',.12],['50,4 96,88 50,62',-.2],['4,88 96,88 50,62',-.4]]],
 6:['50,4 92,27 92,73 50,96 8,73 8,27',[['50,4 92,27 50,50 8,27',.25],['8,27 50,50 50,96 8,73',-.1],['92,27 92,73 50,96 50,50',-.35]]],
 8:['50,3 94,50 50,97 6,50',[['50,3 6,50 50,62',.1],['50,3 94,50 50,62',-.15],['6,50 50,97 50,62',-.3],['94,50 50,97 50,62',-.45]]],
 10:['50,3 95,42 92,60 50,97 8,60 5,42',[['50,3 5,42 8,60 26,62',.1],['50,3 95,42 92,60 74,62',-.2],['8,60 50,97 50,74 26,62',-.3],['92,60 50,97 50,74 74,62',-.45],['50,3 74,62 50,74 26,62',.2]]],
 12:['50,3 79,12 96,37 96,66 79,90 50,98 21,90 4,66 4,37 21,12',[['50,3 79,12 72,39 50,24 28,39 21,12',.2],['96,37 96,66 79,90 65,69 72,39 79,12',-.2],['4,37 4,66 21,90 35,69 28,39 21,12',0],['21,90 50,98 79,90 65,69 35,69',-.4],['50,24 72,39 65,69 35,69 28,39',.1]]],
 20:['50,3 92,26 92,74 50,97 8,74 8,26',[['50,3 8,26 50,22',.2],['50,3 92,26 50,22',.05],['8,26 50,22 22,68',.1],['8,26 22,68 8,74',-.15],['92,26 50,22 78,68',-.15],['92,26 78,68 92,74',-.3],['22,68 8,74 50,97',-.3],['22,68 78,68 50,97',-.4],['78,68 92,74 50,97',-.5],['50,22 78,68 22,68',.15]]]
};
F[100]=F[10];
const desenho=(f,e)=>{
  const [borda,faces]=F[f]||F[20],junta=e.canto==='redondo'?'round':'miter',w=e.canto==='redondo'?7:2;
  const op={resina:1,metal:1,cristal:.6,pedra:1}[e.fim]||1;
  let s=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-4 -4 108 108"><defs><linearGradient id="m" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset=".55" stop-color="#fff" stop-opacity=".3"/><stop offset="1" stop-color="#000" stop-opacity=".4"/></linearGradient></defs><polygon points="${borda}" fill="${e.cor}" fill-opacity="${op}" stroke="${e.cor}" stroke-width="${w}" stroke-linejoin="${junta}"/>`;
  for(const [p,l] of faces)s+=`<polygon points="${p}" fill="${l>0?'#fff':'#000'}" fill-opacity="${Math.abs(l)}" stroke="#fff" stroke-opacity="${e.fim==='cristal'?.7:.3}"/>`;
  if(e.fim==='metal')s+=`<polygon points="${borda}" fill="url(#m)"/>`;
  if(e.fim==='pedra')for(let k=0;k<26;k++)s+=`<circle cx="${22+k*37%57}" cy="${24+k*53%51}" r="${1+k%3*.6}" fill="${k%2?'#fff':'#000'}" fill-opacity=".25"/>`;
  return `url("data:image/svg+xml,${encodeURIComponent(s+'</svg>')}")`;
};
window.vestir=(d,f,e)=>{
  e={...padrao,...(e||meu)};
  // só aceita cores no formato #rrggbb (podem vir de outro jogador)
  for(const k of ['cor','num'])if(!/^#[0-9a-f]{6}$/i.test(e[k]))e[k]=padrao[k];
  d.style.setProperty('background-image',desenho(f,e),'important');
  d.style.setProperty('color',e.num,'important');
};

const css=document.createElement('style');
css.textContent=`.dado{width:64px!important;height:64px!important;clip-path:none!important;border-radius:0!important;border:0!important;box-shadow:none!important;
background-color:transparent!important;background-size:contain!important;background-repeat:no-repeat!important;background-position:center!important;
display:grid!important;place-items:center!important;text-shadow:0 1px 2px #000;filter:drop-shadow(0 5px 5px #000a)!important}
.dado.d4{align-items:end!important;padding-bottom:10px;box-sizing:border-box}
#previa{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin:8px 0}`;
document.body.append(css);

// painel "Meus dados"
const painel=document.createElement('details'),titulo=document.createElement('summary'),previa=document.createElement('div');
titulo.textContent='🎨 Personalizar meus dados';previa.id='previa';painel.append(titulo);
const campo=(nome,chave,opcoes)=>{
  const l=document.createElement('label'),i=document.createElement(opcoes?'select':'input');l.className='linha';
  if(opcoes)for(const [v,t] of opcoes){const o=document.createElement('option');o.value=v;o.textContent=t;i.append(o)}else i.type='color';
  i.value=meu[chave];
  i.oninput=()=>{meu[chave]=i.value;try{localStorage.setItem(CHAVE,JSON.stringify(meu))}catch(e){}mostrar()};
  l.append(nome,i);painel.append(l);
};
function mostrar(){
  previa.replaceChildren(...[4,6,8,10,12,20,100].map(f=>{const d=document.createElement('div');d.className='dado d'+f;d.textContent=f;vestir(d,f);return d}));
  document.querySelectorAll('#mesa .dado').forEach(d=>vestir(d,Number(d.title.slice(1))));
}
campo('Cor do dado','cor');campo('Cor dos números','num');
campo('Acabamento','fim',[['resina','Resina'],['metal','Metal'],['cristal','Cristal'],['pedra','Pedra']]);
campo('Cantos','canto',[['vivo','Afiados'],['redondo','Arredondados']]);
painel.append(previa);$('pDados').append(painel);mostrar();
new MutationObserver(()=>document.querySelectorAll('#mesa .dado').forEach(d=>vestir(d,Number(d.title.slice(1))))).observe($('mesa'),{childList:true});

// Crítico (todos os dados no máximo) e Falha Crítica (todos em 1); o bônus não conta
const aviso=document.createElement('style');
aviso.textContent=`.critico{display:block;width:100%;text-align:center;margin-top:6px;font:900 24px Cinzel,serif;text-shadow:0 2px 3px #000}
.critico.bom{color:#ffd23f}.critico.ruim{color:#ff5a4a}`;
document.body.append(aviso);
function conferir(dados,onde,depois){
  const d=[...dados];
  const pronto=d.length&&d.every(e=>!e.classList.contains('rolando'));
  const texto=!pronto?'':d.every(e=>Number(e.textContent)===Number(e.className.match(/\bd(\d+)\b/)?.[1]))?'✨ Crítico!'
    :d.every(e=>e.textContent==='1')?'💀 Falha Crítica!':'';
  let m=onde.querySelector(':scope>.critico');
  if(!texto)return m?.remove();
  if(!m){m=document.createElement('strong');depois?depois.after(m):onde.append(m)}
  const classe='critico '+(texto.includes('Falha')?'ruim':'bom');
  if(m.textContent!==texto){m.textContent=texto;m.className=classe}
}
new MutationObserver(()=>{
  // no painel de dados de quem rolou
  conferir(document.querySelectorAll('#mesa .dado'),$('total').parentElement,$('total'));
  // na rolagem que aparece sobre a mesa para todos
  const caixa=$('rolagemMesa');
  if(caixa)conferir(caixa.querySelectorAll('.dado'),caixa);
}).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
