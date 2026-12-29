// ==========================================
// dados.js
// Personalização dos dados poliédricos,
// acabamento visual e identificação de críticos.
// ==========================================

const CHAVE='meus-dados';

// Padrão verde-floresta com números dourados.
const padrao={
  cor:'#344b32',
  num:'#e8d4a1',
  fim:'metal',
  canto:'vivo'
};

let meu={...padrao};

try{
  meu={...padrao,...JSON.parse(localStorage.getItem(CHAVE))};
}catch(e){
  // Se o armazenamento estiver indisponível ou inválido, usa o padrão.
}

window.meuDado=meu;

// ==========================================
// FORMAS DOS POLIEDROS
// Caixa de desenho 100x100: [contorno, faces]
// ==========================================

const F={
  4:['50,4 96,88 4,88',[
    ['50,4 4,88 50,62',.12],
    ['50,4 96,88 50,62',-.2],
    ['4,88 96,88 50,62',-.4]
  ]],
  6:['50,4 92,27 92,73 50,96 8,73 8,27',[
    ['50,4 92,27 50,50 8,27',.25],
    ['8,27 50,50 50,96 8,73',-.1],
    ['92,27 92,73 50,96 50,50',-.35]
  ]],
  8:['50,3 94,50 50,97 6,50',[
    ['50,3 6,50 50,62',.1],
    ['50,3 94,50 50,62',-.15],
    ['6,50 50,97 50,62',-.3],
    ['94,50 50,97 50,62',-.45]
  ]],
  10:['50,3 95,42 92,60 50,97 8,60 5,42',[
    ['50,3 5,42 8,60 26,62',.1],
    ['50,3 95,42 92,60 74,62',-.2],
    ['8,60 50,97 50,74 26,62',-.3],
    ['92,60 50,97 50,74 74,62',-.45],
    ['50,3 74,62 50,74 26,62',.2]
  ]],
  12:['50,3 79,12 96,37 96,66 79,90 50,98 21,90 4,66 4,37 21,12',[
    ['50,3 79,12 72,39 50,24 28,39 21,12',.2],
    ['96,37 96,66 79,90 65,69 72,39 79,12',-.2],
    ['4,37 4,66 21,90 35,69 28,39 21,12',0],
    ['21,90 50,98 79,90 65,69 35,69',-.4],
    ['50,24 72,39 65,69 35,69 28,39',.1]
  ]],
  20:['50,3 92,26 92,74 50,97 8,74 8,26',[
    ['50,3 8,26 50,22',.2],
    ['50,3 92,26 50,22',.05],
    ['8,26 50,22 22,68',.1],
    ['8,26 22,68 8,74',-.15],
    ['92,26 50,22 78,68',-.15],
    ['92,26 78,68 92,74',-.3],
    ['22,68 8,74 50,97',-.3],
    ['22,68 78,68 50,97',-.4],
    ['78,68 92,74 50,97',-.5],
    ['50,22 78,68 22,68',.15]
  ]]
};

// O D100 usa a silhueta de um D10, como no código original.
F[100]=F[10];

// ==========================================
// DESENHO SVG DE CADA DADO
// ==========================================

const desenho=(f,e)=>{
  const [borda,faces]=F[f]||F[20];
  const junta=e.canto==='redondo'?'round':'miter';
  const w=e.canto==='redondo'?7:2;
  const op={resina:1,metal:1,cristal:.6,pedra:1}[e.fim]??1;

  let s=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-4 -4 108 108">
    <defs>
      <linearGradient id="m" x2="1" y2="1">
        <stop offset="0" stop-color="#fff" stop-opacity=".55"/>
        <stop offset=".45" stop-color="#fff" stop-opacity="0"/>
        <stop offset=".55" stop-color="#fff" stop-opacity=".3"/>
        <stop offset="1" stop-color="#000" stop-opacity=".4"/>
      </linearGradient>
    </defs>
    <polygon points="${borda}" fill="${e.cor}" fill-opacity="${op}" stroke="${e.cor}" stroke-width="${w}" stroke-linejoin="${junta}"/>`;

  for(const [p,l] of faces){
    s+=`<polygon points="${p}" fill="${l>0?'#fff':'#000'}" fill-opacity="${Math.abs(l)}" stroke="#fff" stroke-opacity="${e.fim==='cristal'?.7:.3}"/>`;
  }

  if(e.fim==='metal'){
    s+=`<polygon points="${borda}" fill="url(#m)"/>`;
  }

  if(e.fim==='pedra'){
    for(let k=0;k<26;k++){
      s+=`<circle cx="${22+k*37%57}" cy="${24+k*53%51}" r="${1+k%3*.6}" fill="${k%2?'#fff':'#000'}" fill-opacity=".25"/>`;
    }
  }

  return `url("data:image/svg+xml,${encodeURIComponent(s+'</svg>')}")`;
};

// ==========================================
// APLICAR VISUAL A UM DADO
// ==========================================

window.vestir=(d,f,e)=>{
  e={...padrao,...(e||meu)};

  // Validação das cores para evitar valores CSS inválidos.
  for(const k of ['cor','num']){
    if(!/^#[0-9a-f]{6}$/i.test(e[k])) e[k]=padrao[k];
  }

  if(!['resina','metal','cristal','pedra'].includes(e.fim)) e.fim=padrao.fim;
  if(!['vivo','redondo'].includes(e.canto)) e.canto=padrao.canto;

  d.style.setProperty('background-image',desenho(f,e),'important');
  d.style.setProperty('color',e.num,'important');
};

// Descobre o número de faces pelo título ou pela classe CSS.
function faceDoDado(d){
  const titulo=String(d.title||'').match(/(\d+)/);
  const classe=String(d.className||'').match(/\bd(\d+)\b/);
  return Number(titulo?.[1]||classe?.[1]||20);
}

function estiloSalvo(d){
  try{
    return d.dataset.estiloDado?JSON.parse(d.dataset.estiloDado):null;
  }catch(e){
    return null;
  }
}

// Atualiza dados da ficha e dados compartilhados na rolagem sobre a mesa.
function aplicarVisualDados(){
  document.querySelectorAll('#mesa .dado').forEach(d=>{
    window.vestir(d,faceDoDado(d));
  });

  document.querySelectorAll('#rolagemMesa .dado').forEach(d=>{
    window.vestir(d,faceDoDado(d),estiloSalvo(d)||meu);
  });
}

// ==========================================
// ESTILO DO PAINEL DE PERSONALIZAÇÃO
// ==========================================

const css=document.createElement('style');
css.textContent=`
.dado{
  width:64px!important;
  height:64px!important;
  clip-path:none!important;
  border-radius:0!important;
  border:0!important;
  box-shadow:none!important;
  background-color:transparent!important;
  background-size:contain!important;
  background-repeat:no-repeat!important;
  background-position:center!important;
  display:grid!important;
  place-items:center!important;
  text-shadow:0 1px 2px #000;
  filter:drop-shadow(0 5px 5px #000a)!important;
}

.dado.d4{
  align-items:end!important;
  padding-bottom:10px;
  box-sizing:border-box;
}

#previa{
  display:flex;
  flex-wrap:wrap;
  gap:6px;
  justify-content:center;
  margin:12px 0 4px;
  padding:10px;
  border:1px solid #88734a;
  border-radius:6px;
  background:#101b13;
}

#pDados details{
  color:#e8dfc5;
  border:1px solid #9c8050;
  border-radius:6px;
  padding:10px;
  background:linear-gradient(145deg,#243426,#142017);
}

#pDados summary{
  cursor:pointer;
  color:#dfc58e;
  font:700 14px Cinzel,serif;
}

#pDados .linha{
  display:flex;
  align-items:center;
  justify-content:space-between;
  gap:12px;
  margin:10px 0;
  color:#e8dfc5;
}

#pDados .linha input[type=color]{
  width:46px;
  height:34px;
  padding:2px;
  border:1px solid #a88a55;
  border-radius:4px;
  background:#111d15;
}

#pDados .linha select{
  min-width:125px;
  padding:6px;
}

.critico{
  display:block;
  width:100%;
  text-align:center;
  margin-top:6px;
  font:900 24px Cinzel,serif;
  text-shadow:0 2px 3px #000;
}

.critico.bom{color:#e4c36c}
.critico.ruim{color:#e46f5e}
`;
document.body.append(css);

// ==========================================
// PAINEL "MEUS DADOS"
// ==========================================

const painel=document.createElement('details');
const titulo=document.createElement('summary');
const previa=document.createElement('div');

titulo.textContent='🎨 Personalizar meus dados';
previa.id='previa';
painel.append(titulo);

const campo=(nome,chave,opcoes)=>{
  const l=document.createElement('label');
  const i=document.createElement(opcoes?'select':'input');
  l.className='linha';

  if(opcoes){
    for(const [v,t] of opcoes){
      const o=document.createElement('option');
      o.value=v;
      o.textContent=t;
      i.append(o);
    }
  }else{
    i.type='color';
  }

  i.value=meu[chave];

  i.oninput=()=>{
    meu[chave]=i.value;
    window.meuDado=meu;
    try{
      localStorage.setItem(CHAVE,JSON.stringify(meu));
    }catch(e){}
    mostrar();
  };

  l.append(nome,i);
  painel.append(l);
};

function mostrar(){
  previa.replaceChildren(...[4,6,8,10,12,20,100].map(f=>{
    const d=document.createElement('div');
    d.className='dado d'+f;
    d.textContent=f;
    window.vestir(d,f);
    return d;
  }));

  aplicarVisualDados();
}

campo('Cor do dado','cor');
campo('Cor dos números','num');
campo('Acabamento','fim',[
  ['resina','Resina'],
  ['metal','Metal'],
  ['cristal','Cristal'],
  ['pedra','Pedra']
]);
campo('Cantos','canto',[
  ['vivo','Afiados'],
  ['redondo','Arredondados']
]);

painel.append(previa);

const destino=$('pDados')||$('abaPainel');
if(destino){
  destino.append(painel);
}else{
  console.warn('dados.js: não encontrei #pDados nem #abaPainel para inserir a personalização dos dados.');
}

mostrar();

// Observa criação e atualização dos dados na ficha e na rolagem compartilhada.
new MutationObserver(aplicarVisualDados).observe(document.body,{
  childList:true,
  subtree:true,
  attributes:true,
  attributeFilter:['class']
});

// ==========================================
// CRÍTICO E FALHA CRÍTICA
// O bônus não entra nesta verificação.
// ==========================================

function conferir(dados,onde,depois){
  const d=[...dados];
  const pronto=d.length>0&&d.every(e=>!e.classList.contains('rolando'));

  const texto=!pronto?'':
    d.every(e=>Number(e.textContent)===faceDoDado(e))
      ?'✨ Crítico!'
      :d.every(e=>e.textContent==='1')
        ?'💀 Falha Crítica!'
        :'';

  let m=onde.querySelector(':scope>.critico');

  if(!texto){
    m?.remove();
    return;
  }

  if(!m){
    m=document.createElement('strong');
    depois?depois.after(m):onde.append(m);
  }

  const classe='critico '+(texto.includes('Falha')?'ruim':'bom');
  if(m.textContent!==texto||m.className!==classe){
    m.textContent=texto;
    m.className=classe;
  }
}

function atualizarCriticos(){
  const dadosFicha=document.querySelectorAll('#mesa .dado');
  const total=$('total');

  if(total?.parentElement){
    conferir(dadosFicha,total.parentElement,total);
  }

  const caixa=$('rolagemMesa');
  if(caixa){
    conferir(caixa.querySelectorAll('.dado'),caixa);
  }
}

new MutationObserver(atualizarCriticos).observe(document.body,{
  childList:true,
  subtree:true,
  characterData:true,
  attributes:true,
  attributeFilter:['class']
});

// Aplicação inicial para dados que já existiam antes de dados.js carregar.
aplicarVisualDados();
atualizarCriticos();
