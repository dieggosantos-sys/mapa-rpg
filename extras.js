
// ============================================================
//  SISTEMA RPG — FERRAMENTAS E PAINEL DO MESTRE
// ============================================================
//  Funcionalidades:
//  • Ferramentas laterais
//  • Painel do mestre
//  • Sistema de combate e iniciativa
//  • Distribuição de XP e níveis
//  • Poderes dos personagens
//  • Estados de combate
//  • Régua de distância
//  • Sinalização no mapa
//  • Mensagens secretas (sussurros)
//  • Sincronização com Firebase
// ============================================================


// ============================================================
//  01. IMPORTAÇÕES DO FIREBASE
// ============================================================

// Reutiliza o Firebase inicializado por online.js, sem importar uma segunda
// cópia do SDK nem procurar novamente a instância padrão.
const firebase=window.MAPA_RPG_FIREBASE;
if(!firebase){
  throw new Error('A instância do Firebase não foi disponibilizada por online.js. Confira se online.js é carregado antes de extras.js.');
}


// ============================================================
//  02. VARIÁVEIS E FUNÇÕES GERAIS
// ============================================================

const el=(t,txt)=>{
  const e=document.createElement(t);
  if(txt)e.textContent=txt;
  return e;
};

const gravar=(c,v)=>
  firebase.set(firebase.ref(firebase.db,c),v)
    .catch(e=>$('msg').textContent='Não salvou: '+e.code);

let niveis=[100],
    gruposPainelAbertos={combate:true,experiencia:false,sussurro:false},
    ini=null,
    sinal=null,
    regua=null,
    medindo=false,
    espera,
    segurou=false,
    uid,
    turnoPublicado='';

const precisa=n=>
  niveis[Math.min(n,niveis.length)-1]||100;

function grupoDobrav(elKey,titulo,conteudo){
  const d=el('details'),resumo=el('summary',titulo);
  d.open=!!gruposPainelAbertos[elKey];
  d.append(resumo,...conteudo);
  d.addEventListener('toggle',()=>{gruposPainelAbertos[elKey]=d.open;});
  return d;
}

const escolhido=()=>
  E.inimigos.find(o=>o.id===selI)||atual();

// Insere um nó antes de uma referência somente quando ela ainda é filha
// direta do contêiner. Se a referência foi movida por outra aba/módulo,
// anexa o nó ao contêiner em vez de lançar a exceção do insertBefore.
function inserirAntesSeguro(pai,novo,referencia){
  if(!pai||!novo)return false;
  if(referencia&&referencia.parentNode===pai){
    pai.insertBefore(novo,referencia);
  }else{
    pai.appendChild(novo);
  }
  return true;
}


// ============================================================
//  03. ESTILIZAÇÃO E ORGANIZAÇÃO VISUAL
// ============================================================

const css=el('style');

css.textContent=`

body.mestre #esq{
  padding:8px;
}

body.mestre #esq button{
  min-height:30px!important;
  padding:3px 6px;
  font-size:12px;
}

#tudo,#ferr{
  display:none;
}


/* --------------------------------
   TELAS MENORES
-------------------------------- */

@media(max-width:760px){

  body.mestre #ferr{
    display:block;
    position:fixed;
    left:0;
    top:45%;
    z-index:46;
    padding:12px 6px;
    writing-mode:vertical-rl;
  }

  body.mestre #esq{
    display:block!important;
    position:fixed;
    top:0;
    left:0;
    bottom:0;
    width:min(330px,90vw);
    overflow:hidden auto;
    z-index:45;
    box-sizing:border-box;
    transform:translateX(-110%);
    visibility:hidden;
  }

  body.mestre[data-esq="1"] #esq{
    transform:none;
    visibility:visible;
  }

  body.mestre[data-esq="1"] #ferr{
    left:min(330px,90vw);
  }

}


/* --------------------------------
   TELAS MAIORES
-------------------------------- */

@media(min-width:761px){

  body.mestre:not([data-largo]):not([data-cheia]){
    grid-template-columns:minmax(0,1fr)!important;
  }

  body.mestre:not([data-largo]):not([data-cheia])>main{
    width:95%;
    margin:0 auto;
  }

  body.mestre:not([data-largo]):not([data-cheia])>#esq{
    display:block!important;
    position:fixed;
    top:0;
    left:0;
    bottom:0;
    width:min(330px,90vw);
    overflow:hidden auto;
    z-index:45;
    box-sizing:border-box;
    transform:translateX(-110%);
    visibility:hidden;
  }

  body.mestre[data-esq="1"]:not([data-largo]):not([data-cheia])>#esq{
    transform:none;
    visibility:visible;
  }

  body.mestre:not([data-largo]):not([data-cheia])>#ferr{
    display:block;
    position:fixed;
    left:0;
    top:45%;
    z-index:46;
    writing-mode:vertical-rl;
    padding:14px 6px;
  }

  body.mestre[data-esq="1"]:not([data-largo]):not([data-cheia])>#ferr{
    left:min(330px,90vw);
  }


  /* Organização dos botões das ferramentas */

  body.mestre #esq #tools{
    display:grid!important;
    grid-template-columns:repeat(3,minmax(0,1fr));
    gap:6px;
  }

  body.mestre #esq #tools[hidden]{
    display:none!important;
  }

  body.mestre #esq .sub,
  body.mestre #esq #abasE,
  body.mestre #esq #grupos{
    flex-wrap:wrap;
  }

  body.mestre #esq button{
    min-width:0;
    overflow-wrap:anywhere;
  }


  /* Painel lateral direito */

  body.mestre:not([data-cheia])>#dir{
    display:block!important;
    position:fixed;
    top:0;
    right:0;
    bottom:0;
    width:min(360px,90vw);
    overflow-y:auto;
    z-index:45;
    box-sizing:border-box;
    transform:translateX(110%);
    visibility:hidden;
  }

  body.mestre.aberto:not([data-cheia])>#dir{
    transform:none;
    visibility:visible;
  }

  body.mestre:not([data-cheia])>#tudo{
    display:block;
    position:fixed;
    right:0;
    top:45%;
    z-index:46;
    writing-mode:vertical-rl;
    padding:14px 8px;
  }

  body.mestre.aberto:not([data-cheia])>#tudo{
    right:min(360px,90vw);
  }

  body.mestre #dir>.bar:first-of-type{
    display:none;
  }

  body.mestre #dir #pFicha,
  body.mestre #dir #pDados,
  body.mestre #dir #pOrdem{
    display:block!important;
  }

}


/* --------------------------------
   ORDEM DE INICIATIVA
-------------------------------- */

#ordemIni{
  display:flex;
  gap:4px;
  overflow-x:auto;
  justify-content:safe center;
  margin:4px 0;
}

#ordemIni>*{
  flex:none;
  padding:4px 10px;
  border:1px solid #9c7a3c;
  border-radius:6px;
}

#ordemIni .vez{
  background:#6e1418;
}

#ordemIni .pendente{
  opacity:.65;
  border-style:dashed;
}


/* --------------------------------
   CAMPOS DO PAINEL
-------------------------------- */

#heroiXp input,
#heroiXp select,
#heroiXp textarea{
  width:100%;
  box-sizing:border-box;
  margin:2px 0;
}

`;

document.body.append(css);


// ============================================================
//  04. BOTÃO DE FERRAMENTAS — LATERAL ESQUERDA
// ============================================================

const ferr=el('button','🧰 Ferramentas');

ferr.id='ferr';

document.body.append(ferr);

ferr.onclick=()=>{
  document.body.dataset.esq=
    document.body.dataset.esq?'':'1';
};


// ============================================================
//  05. BOTÃO DO PAINEL — LATERAL DIREITA
// ============================================================

const tudo=el('button','📋 Painel');

tudo.id='tudo';

document.body.append(tudo);

tudo.onclick=()=>{
  document.body.dataset.aberto=
    document.body.dataset.aberto?'':'1';
};

new MutationObserver(()=>{
  document.body.classList.toggle(
    'aberto',
    !!document.body.dataset.aberto&&mestre
  );
}).observe(document.body,{
  attributes:true,
  attributeFilter:['data-aberto','class']
});


// ============================================================
//  06. CRIAÇÃO DAS ÁREAS DO PAINEL
// ============================================================

const caixa=el('div');

caixa.id='heroiXp';

// O painel lateral direito não possui id fixo em todas as versões do HTML.
// Procura o contêiner correto e usa alternativas seguras para não interromper o módulo.
const painelDireito = $('dir')
  || document.querySelector('body > aside:not(#esq)')
  || $('esq')
  || document.body;
// Coloca o painel no início do contêiner direito usando uma referência
// validada. Caso a estrutura HTML seja diferente, usa append como alternativa.
inserirAntesSeguro(painelDireito,caixa,painelDireito.firstChild);

const faixa=el('div');
faixa.id='ordemIni';

// A barra de iniciativa fica antes da moldura do mapa. Se o mapa tiver sido
// reorganizado por outro módulo, a barra é anexada ao contêiner principal.
const wrap=$('wrap');
const molduraMapa=wrap?.parentNode;
const areaMapa=molduraMapa?.parentNode||document.querySelector('main')||document.body;
inserirAntesSeguro(areaMapa,faixa,molduraMapa);


// ============================================================
//  07. SISTEMA DE EXPERIÊNCIA E NÍVEIS
// ============================================================

function darXp(alvos,n){

  if(!(n>0))
    return $('msg').textContent='Informe a quantidade de XP.';

  for(const p of alvos){

    p.nivel=p.nivel||1;
    p.xp=(p.xp||0)+n;

    while(p.xp>=precisa(p.nivel)){
      p.xp-=precisa(p.nivel);
      p.nivel++;
    }

  }

  $('msg').textContent='+'+n+' XP entregue.';

  salvar();
  tela();
}


// ============================================================
//  08. SISTEMA DE INICIATIVA E COMBATE — V2
// ============================================================

const novoIdIniciativa=()=>Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,9);

function rolagemDoPersonagem(p){
  if(!p||!Number.isInteger(p.rolagemIniciativa))return null;
  if(ini?.id&&p.rolagemIniciativaSessao!==ini.id)return null;
  return p.rolagemIniciativa;
}

function participanteVivo(item){
  if(item.tipo==='personagem'){
    const p=E.personagens.find(o=>o.id===item.id);
    return !!p&&(!Number.isFinite(Number(p.vida))||Number(p.vida)>0);
  }
  if(item.tipo==='inimigo'){
    const q=E.inimigos.find(o=>o.id===item.id);
    return !!q&&Number(q.vida)>0;
  }
  return false;
}

function listaIniciativaOrdenada(){
  if(!Array.isArray(ini?.lista))return [];
  return ini.lista.map((item,ordem)=>{
    if(item.tipo==='personagem'){
      const p=E.personagens.find(o=>o.id===item.id);
      return {
        id:item.id,tipo:'personagem',nome:p?.nome||item.nome||'Personagem',
        n:rolagemDoPersonagem(p),ordem:Number.isInteger(item.ordem)?item.ordem:ordem,
        vivo:participanteVivo(item)
      };
    }
    if(item.tipo==='inimigo'){
      const q=E.inimigos.find(o=>o.id===item.id);
      return {
        id:item.id,tipo:'inimigo',nome:q?.nome||item.nome||'Inimigo',
        n:Number.isInteger(item.n)?item.n:null,
        ordem:Number.isInteger(item.ordem)?item.ordem:ordem,
        vivo:participanteVivo(item)
      };
    }
    return {
      id:item.id||'legado-'+ordem,tipo:item.tipo||'inimigo',
      nome:item.nome||'Participante',n:Number.isInteger(item.n)?item.n:null,
      ordem,vivo:true
    };
  }).sort((a,b)=>{
    if(a.n===null&&b.n!==null)return 1;
    if(b.n===null&&a.n!==null)return -1;
    // Em caso de empate, mantém a ordem definida pelo mestre ao iniciar o combate.
    return (b.n??0)-(a.n??0)||a.ordem-b.ordem;
  });
}

function todosRolados(){
  const lista=listaIniciativaOrdenada();
  return lista.length>0&&lista.every(o=>o.n!==null||!o.vivo);
}

function atoresAtivos(){
  return listaIniciativaOrdenada().filter(o=>o.n!==null&&o.vivo);
}

function iniciativaCompleta(){
  if(!ini)return false;
  return !!ini.emCombate||todosRolados();
}

function atualizarIniciativaGlobal(){
  if(!ini){window.mesaIniciativaAtual=null;return}

  let ordenados=listaIniciativaOrdenada();
  const concluida=todosRolados();

  // A primeira rodada só começa quando todos os participantes iniciais rolam.
  // Depois disso, novos inimigos entram como pendentes sem congelar a batalha.
  if(mestre&&!ini.emCombate&&concluida){
    const primeiro=ordenados.find(o=>o.vivo&&o.n!==null);
    ini={
      ...ini,emCombate:true,vez:0,
      atualId:primeiro?.id||null,
      atualTipo:primeiro?.tipo||null
    };
    gravar('publico/iniciativa',ini);
  }

  ordenados=listaIniciativaOrdenada();
  const pronto=!!ini.emCombate||concluida;
  const atores=pronto?ordenados.filter(o=>o.n!==null&&o.vivo):ordenados;
  let indice=-1,ator=null;

  if(pronto&&atores.length){
    if(ini.atualId){
      indice=atores.findIndex(o=>o.id===ini.atualId&&o.tipo===ini.atualTipo);
    }
    if(indice<0){
      indice=Math.max(0,Math.min(atores.length-1,Number(ini.vez)||0));
      ator=atores[indice]||null;
    }else ator=atores[indice]||null;
  }

  window.mesaIniciativaAtual={
    ativo:true,pronto,rolagensConcluidas:concluida,
    aguardando:ordenados.filter(o=>o.n===null&&o.vivo),
    ordem:ordenados,atores,indice,rodada:Number(ini.rodada)||1,ator,
    sessao:ini.id||null
  };
}

function rolarIniciativaJogador(id){
  if(mestre||!ini)return $('msg').textContent='Aguarde o mestre iniciar a iniciativa.';
  const p=E.personagens.find(o=>o.id===id);
  if(!p||p.dono!==uid)return $('msg').textContent='Você só pode rolar a iniciativa do seu personagem.';
  if(!participanteVivo({id,tipo:'personagem'}))return $('msg').textContent='Personagem derrotado não precisa rolar iniciativa.';
  if(!ini.lista?.some(o=>o.id===id&&o.tipo==='personagem'))
    return $('msg').textContent='Este personagem não participa deste combate.';
  if(rolagemDoPersonagem(p)!==null)
    return $('msg').textContent='A iniciativa deste personagem já foi rolada.';

  const n=1+Math.floor(Math.random()*20);
  p.rolagemIniciativa=n;
  p.rolagemIniciativaSessao=ini.id||null;
  salvar();
  $('msg').textContent=p.nome+' tirou '+n+' na iniciativa.';
  tela();
}

function rolarIniciativaInimigo(id){
  if(!mestre||!ini)return $('msg').textContent='Inicie o combate antes de rolar os inimigos.';
  const item=ini.lista?.find(o=>o.id===id&&o.tipo==='inimigo');
  const inimigo=E.inimigos.find(o=>o.id===id);
  if(!item||!inimigo)return $('msg').textContent='Este inimigo não participa da iniciativa atual.';
  if(!(inimigo.vida>0))return $('msg').textContent='Inimigo derrotado não precisa rolar iniciativa.';
  if(Number.isInteger(item.n))return $('msg').textContent='A iniciativa de '+inimigo.nome+' já foi rolada.';

  const n=1+Math.floor(Math.random()*20);
  ini={...ini,lista:ini.lista.map(o=>o.id===id&&o.tipo==='inimigo'?{...o,n}:o)};
  atualizarIniciativaGlobal();
  gravar('publico/iniciativa',ini);
  $('msg').textContent=inimigo.nome+' tirou '+n+' na iniciativa.';
  tela();
}

window.adicionarInimigoNaIniciativa=(inimigo)=>{
  if(!mestre||!ini||!inimigo||!inimigo.visivel||!(inimigo.vida>0))return;
  if(ini.lista?.some(o=>o.id===inimigo.id&&o.tipo==='inimigo'))return;
  const ordem=Math.max(-1,...(ini.lista||[]).map(o=>Number.isInteger(o.ordem)?o.ordem:-1))+1;
  ini={...ini,lista:[...(ini.lista||[]),{
    id:inimigo.id,tipo:'inimigo',nome:inimigo.nome,n:null,ordem
  }]};
  atualizarIniciativaGlobal();
  gravar('publico/iniciativa',ini);
  $('msg').textContent=inimigo.nome+' entrou na iniciativa. Role o d20 dele no painel de combate.';
};

function avancarIniciativa(atualizarTela=true){
  if(!mestre||!ini)return false;
  atualizarIniciativaGlobal();
  const estado=window.mesaIniciativaAtual;
  if(!estado?.pronto){
    $('msg').textContent='Aguarde todos os participantes iniciais rolarem a iniciativa.';
    return false;
  }
  const atores=atoresAtivos();
  if(!atores.length){$('msg').textContent='Não há participantes vivos com iniciativa rolada.';return false;}

  let indiceAtual=atores.findIndex(o=>o.id===ini.atualId&&o.tipo===ini.atualTipo);
  // Se o ator atual foi derrotado/removido, o próximo da lista ocupa a posição dele.
  if(indiceAtual<0)indiceAtual=Math.max(-1,Math.min(atores.length-1,(Number(ini.vez)||0)-1));
  let proximo=indiceAtual+1;
  let rodada=Number(ini.rodada)||1;
  if(proximo>=atores.length){proximo=0;rodada++;}
  const ator=atores[proximo];

  ini={...ini,emCombate:true,vez:proximo,rodada,atualId:ator.id,atualTipo:ator.tipo};
  atualizarIniciativaGlobal();
  gravar('publico/iniciativa',ini);
  if(atualizarTela)tela();
  return true;
}

let processandoPedidoPassarVez=false;
function solicitarPassarVez(id){
  if(mestre||!ini)return $('msg').textContent='Não há um turno de jogador ativo para passar.';
  const estado=window.mesaIniciativaAtual;
  const p=E.personagens.find(o=>o.id===id);
  if(!p||p.dono!==uid)return $('msg').textContent='Você só pode passar a vez do seu próprio personagem.';
  if(!estado?.ativo||!estado.pronto)return $('msg').textContent='Aguarde todos concluírem as rolagens iniciais.';
  if(estado.ator?.tipo!=='personagem'||estado.ator.id!==id)
    return $('msg').textContent='Você só pode passar a vez quando for a vez do seu personagem.';
  if(p.solicitacaoPassarVez)return $('msg').textContent='Sua solicitação já foi enviada.';

  p.solicitacaoPassarVez={
    sessao:ini.id||null,personagem:id,token:Date.now()+'-'+Math.random().toString(36).slice(2,8)
  };
  salvar();
  $('msg').textContent='Pedido enviado. O turno será avançado pelo mestre.';
  tela();
}

function processarPedidoPassarVez(){
  if(!mestre||!ini||processandoPedidoPassarVez)return false;
  const pedidos=E.personagens.filter(p=>p.solicitacaoPassarVez);
  if(!pedidos.length)return false;
  const estado=window.mesaIniciativaAtual;
  const atual=estado?.pronto?estado.ator:null;
  const pedidoValido=!!atual&&atual.tipo==='personagem'&&pedidos.some(p=>{
    const req=p.solicitacaoPassarVez;
    return p.id===atual.id&&p.dono&&(
      typeof req==='string'||!req.sessao||req.sessao===ini.id
    );
  });
  pedidos.forEach(p=>delete p.solicitacaoPassarVez);

  processandoPedidoPassarVez=true;
  try{
    salvar();
    if(pedidoValido){
      $('msg').textContent=atual.nome+' passou a vez.';
      return avancarIniciativa(false);
    }
    $('msg').textContent='Pedido ignorado: não era a vez desse personagem ou pertencia a outro combate.';
    return false;
  }finally{processandoPedidoPassarVez=false;}
}

function reiniciarIniciativa(){
  if(!mestre||!ini)return;
  const atores=atoresAtivos();
  if(!atores.length)return $('msg').textContent='Não há participantes ativos na iniciativa.';
  const primeiro=atores[0];
  ini={...ini,emCombate:true,vez:0,rodada:1,atualId:primeiro.id,atualTipo:primeiro.tipo};
  atualizarIniciativaGlobal();
  gravar('publico/iniciativa',ini);
  window.reiniciarEstadoTurno?.();
  $('msg').textContent='Ordem reiniciada. A vez voltou ao primeiro participante.';
  tela();
}

function refazerRolagensIniciativa(){
  if(!mestre||!ini)return;
  if(!confirm('Refazer todas as rolagens de iniciativa deste combate?'))return;
  E.personagens.forEach(p=>{
    delete p.rolagemIniciativa;
    delete p.rolagemIniciativaSessao;
    delete p.solicitacaoPassarVez;
  });
  ini={
    ...ini,id:novoIdIniciativa(),emCombate:false,vez:0,rodada:1,
    atualId:null,atualTipo:null,
    lista:(ini.lista||[]).map(o=>({...o,n:null}))
  };
  salvar();
  atualizarIniciativaGlobal();
  gravar('publico/iniciativa',ini);
  window.reiniciarEstadoTurno?.();
  $('msg').textContent='Iniciativas zeradas. Todos precisam rolar novamente.';
  tela();
}

function removerParticipanteIniciativa(id,tipo){
  if(!mestre||!ini)return;
  const item=ini.lista?.find(o=>o.id===id&&o.tipo===tipo);
  if(!item)return;
  if(!confirm('Remover '+(item.nome||'este participante')+' da iniciativa?'))return;
  const eraAtual=ini.atualId===id&&ini.atualTipo===tipo;
  const indiceAnterior=Math.max(0,Number(ini.vez)||0);
  ini={...ini,lista:ini.lista.filter(o=>!(o.id===id&&o.tipo===tipo))};
  if(eraAtual){
    ini.atualId=null;ini.atualTipo=null;
    const restantes=atoresAtivos();
    if(restantes.length){
      let proximo=indiceAnterior;
      if(proximo>=restantes.length){proximo=0;ini.rodada=(Number(ini.rodada)||1)+1;}
      const ator=restantes[proximo];
      ini={...ini,vez:proximo,atualId:ator.id,atualTipo:ator.tipo};
    }
  }
  atualizarIniciativaGlobal();
  gravar('publico/iniciativa',ini);
  $('msg').textContent=(item.nome||'Participante')+' removido da ordem.';
  tela();
}

function encerrarIniciativa(){
  if(!mestre)return;
  E.personagens.forEach(p=>{
    delete p.rolagemIniciativa;
    delete p.rolagemIniciativaSessao;
    delete p.solicitacaoPassarVez;
  });
  E.rodada=1;E.vez=0;ini=null;window.mesaIniciativaAtual=null;turnoPublicado='';
  salvar();gravar('publico/iniciativa',null);gravar('publico/jogo/ativo',false);
  window.reiniciarEstadoTurno?.();
  $('msg').textContent='Combate encerrado.';
  tela();
}

window.avancarIniciativa=avancarIniciativa;
window.reiniciarIniciativa=reiniciarIniciativa;
window.encerrarIniciativa=encerrarIniciativa;

function iniciativa(){
  if(!mestre)return;
  if(ini&&!confirm('Iniciar um novo combate e substituir a iniciativa atual?'))return;
  const personagensVivos=E.personagens.filter(p=>!Number.isFinite(Number(p.vida))||Number(p.vida)>0);
  const inimigos=E.inimigos.filter(q=>q.visivel&&q.vida>0);
  const lista=[
    ...personagensVivos.map((p,ordem)=>({id:p.id,tipo:'personagem',nome:p.nome,n:null,ordem})),
    ...inimigos.map((q,ordem)=>({id:q.id,tipo:'inimigo',nome:q.nome,n:null,ordem:personagensVivos.length+ordem}))
  ];
  if(!lista.length)return $('msg').textContent='Adicione ao menos um personagem ou inimigo visível e vivo.';

  E.personagens.forEach(p=>{
    delete p.rolagemIniciativa;
    delete p.rolagemIniciativaSessao;
    delete p.solicitacaoPassarVez;
  });
  E.rodada=1;E.vez=0;
  ini={id:novoIdIniciativa(),versao:2,emCombate:false,lista,vez:0,rodada:1,atualId:null,atualTipo:null};
  turnoPublicado='';salvar();atualizarIniciativaGlobal();gravar('publico/iniciativa',ini);
  gravar('publico/jogo/ativo',true);window.reiniciarEstadoTurno?.();
  $('msg').textContent='Combate iniciado! Jogadores rolam na aba Dados; o mestre rola os inimigos no painel Combate.';
  tela();
}

// Painel do jogador, reunindo rolagem, ordem e passagem de turno na aba DADOS.
const areaIniciativaJogador=el('div');
areaIniciativaJogador.id='painelIniciativaJogador';
areaIniciativaJogador.style.cssText='margin:10px 0;padding:12px;border:1px solid #c9a45c;border-radius:10px;background:linear-gradient(145deg,#243426,#142017);color:#f0e8d4';
// O painel do jogador fica no mesmo bloco da sub-aba "Rolar".
// Usamos appendChild no contêiner atual em vez de uma referência irmã que
// possa ter sido movida durante a montagem das sub-abas.
const ancoraPainelIniciativa=$('total')||$('mesa')||$('pDados');
const areaRolagem=ancoraPainelIniciativa?.parentNode||$('pDados');
if(areaRolagem)areaRolagem.appendChild(areaIniciativaJogador);

function atualizarPainelIniciativaJogador(){
  if(mestre){areaIniciativaJogador.hidden=true;return;}
  const estado=window.mesaIniciativaAtual;
  if(!estado?.ativo){areaIniciativaJogador.hidden=true;return;}
  const meus=E.personagens.filter(p=>p.dono===uid&&estado.ordem?.some(o=>o.id===p.id&&o.tipo==='personagem'));
  areaIniciativaJogador.hidden=false;
  const conteudo=[el('strong','⚔️ Iniciativa e turno')];
  if(!meus.length){
    conteudo.push(el('p','Nenhum personagem seu foi incluído neste combate.'));
    areaIniciativaJogador.replaceChildren(...conteudo);return;
  }
  conteudo.push(el('p',estado.pronto
    ?'Rodada '+estado.rodada+' · Vez de '+(estado.ator?.nome||'—')
    :'Aguardando todos os participantes rolarem a iniciativa.'));

  meus.forEach(p=>{
    const linhaJogador=el('div');
    linhaJogador.style.cssText='display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding:7px 0;border-top:1px solid #ffffff24';
    const valor=rolagemDoPersonagem(p);
    const texto=el('span',(p.nome||'Personagem')+' · '+(valor===null?'aguardando':'🎲 '+valor));
    const acao=valor===null?botao('🎲 Rolar 1d20',()=>rolarIniciativaJogador(p.id)):el('span','Rolado');
    if(valor!==null)acao.style.opacity='.75';
    linhaJogador.append(texto,acao);conteudo.push(linhaJogador);
  });

  const atual=estado.ator;
  if(estado.pronto&&atual){
    const minhaVez=atual.tipo==='personagem'&&meus.some(p=>p.id===atual.id);
    const status=el('p',minhaVez?'É a sua vez! Você pode agir ou passar a vez.':
      (atual.tipo==='inimigo'?'Vez de '+atual.nome+'. Aguarde a ação do mestre.':'Agora é a vez de '+atual.nome+'.'));
    status.style.fontWeight='bold';conteudo.push(status);
    const pedido=meus.some(p=>p.solicitacaoPassarVez);
    if(minhaVez){
      const passar=botao(pedido?'⏳ Pedido enviado':'⏭️ Passar a vez',()=>solicitarPassarVez(atual.id));
      passar.disabled=pedido;passar.style.width='100%';conteudo.push(passar);
    }
  }

  const ordem=el('div');
  ordem.style.cssText='margin-top:8px;padding-top:8px;border-top:1px solid #ffffff24';
  ordem.append(el('strong','Ordem do combate'));
  estado.ordem?.forEach((o,k)=>{
    const valor=!o.vivo?'derrotado':o.n===null?'aguardando':o.n;
    const linhaOrdem=el('div',(k+1)+'º · '+o.nome+' — '+valor);
    linhaOrdem.style.cssText='padding:3px 6px;border-radius:5px;'+(estado.pronto&&o.id===atual?.id&&o.tipo===atual?.tipo?'background:#80651b;color:#fff;font-weight:bold;':'');
    ordem.append(linhaOrdem);
  });
  conteudo.push(ordem);
  areaIniciativaJogador.replaceChildren(...conteudo);
}

// ============================================================
//  09. PAINEL DE PERSONAGENS E MESTRE
// ============================================================

function painel(){

  const meus=E.personagens.filter(
    p=>mestre||podeEditar(p)
  );

  const cartas=meus.map(p=>{

    const n=p.nivel||1;

    const barra=el('progress');

    barra.max=precisa(n);
    barra.value=p.xp||0;

    const d=carta(
      linha(
        '⭐ '+p.nome+
        ' · nível '+n+
        ' · XP '+(p.xp||0)+'/'+precisa(n)
      ),
      barra,

      ...(p.poderes||[]).map((t,k)=>{

        const l=linha('✦ '+t);

        if(mestre){
          l.append(
            botao('✖',()=>{
              p.poderes.splice(k,1);
              salvar();
              tela();
            })
          );
        }

        return l;

      })
    );

    if(mestre){

      const i=el('input');

      i.placeholder='Novo poder (Enter)';

      i.onchange=()=>{

        const t=i.value.trim();

        if(!t)return;

        p.poderes=[...(p.poderes||[]),t];

        i.blur();

        salvar();
        tela();

      };

      d.append(i);

    }

    const participa=ini?.lista?.some(o=>o.id===p.id&&o.tipo==='personagem');
    if(participa){
      const resultado=rolagemDoPersonagem(p);
      d.append(linha('Iniciativa: '+(resultado===null?'aguardando':resultado)));
    }

    return d;

  });


  if(!mestre)
    return caixa.replaceChildren(...cartas);


  // --------------------------------
  // CONFIGURAÇÃO DE XP
  // --------------------------------

  const tab=el('input');

  tab.value=niveis.join(', ');

  tab.onchange=()=>{

    const v=tab.value
      .split(/[,; ]+/)
      .map(Number)
      .filter(n=>n>0);

    if(v.length){
      tab.blur();
      gravar('publico/xpNiveis',v);
    }

  };


  // --------------------------------
  // QUANTIDADE DE XP
  // --------------------------------

  const qtd=el('input');

  qtd.type='number';
  qtd.placeholder='Quantidade de XP';


  // --------------------------------
  // ESCOLHA DO PERSONAGEM
  // --------------------------------

  const quem=el('select');

  for(const[v,n]of[
    ['','Todo o grupo'],
    ...E.personagens.map(p=>[p.id,p.nome])
  ]){

    const o=el('option',n);

    o.value=v;

    quem.append(o);

  }


  // --------------------------------
  // ESTADOS DE COMBATE
  // --------------------------------

  const estados=el('div');

  estados.className='bar';

  estados.append(
    ...[
      ['🤢','Envenenado'],
      ['💫','Atordoado'],
      ['🛌','Caído'],
      ['🔥','Queimando']
    ].map(([i,n])=>
      botao(i+' '+n,()=>{

        const o=escolhido();

        if(!o)
          return $('msg').textContent='Selecione um herói ou inimigo.';

        o.estados=o.estados?.includes(i)
          ?o.estados.filter(a=>a!==i)
          :[...(o.estados||[]),i];

        salvar();
        tela();

      })
    )
  );


  // --------------------------------
  // SISTEMA DE SUSSURROS
  // --------------------------------

  const para=el('select');

  for(const p of E.personagens){

    const o=el('option',p.nome);

    o.value=p.dono||'';

    para.append(o);

  }

  const msg=el('textarea');

  msg.placeholder='Mensagem secreta';
  msg.maxLength=600;


  // --------------------------------
  // --------------------------------
  // PAINEL CENTRAL DE INICIATIVA
  // --------------------------------

  const estadoIni=window.mesaIniciativaAtual;
  const painelIniciativa=el('div');
  painelIniciativa.style.cssText='padding:10px;margin:8px 0;border:1px solid #9c8050;border-radius:9px;background:#19251d;color:#f0e8d4';
  painelIniciativa.append(el('h3','⚔️ Ordem de iniciativa'));

  if(!ini){
    painelIniciativa.append(el('p','Nenhum combate iniciado.'));
  }else{
    const status=!estadoIni?.pronto
      ?'Aguardando as rolagens iniciais.'
      :'Rodada '+estadoIni.rodada+' · Vez de '+(estadoIni.ator?.nome||'—');
    painelIniciativa.append(el('p',status));
    const listaPainel=el('div');
    (estadoIni?.ordem||listaIniciativaOrdenada()).forEach((item,k)=>{
      const linhaItem=el('div');
      linhaItem.style.cssText='display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;padding:6px 0;border-top:1px solid #ffffff20';
      const valor=!item.vivo?'derrotado':item.n===null?'aguardando':String(item.n);
      const atual=estadoIni?.pronto&&estadoIni.ator?.id===item.id&&estadoIni.ator?.tipo===item.tipo;
      const nome=(k+1)+'º '+item.nome+' · '+(item.tipo==='inimigo'?'Inimigo/NPC':'Jogador')+' · '+valor+(item.vivo?'':' · derrotado');
      const texto=el('span',(atual?'▶ ':'')+nome);
      if(atual){texto.style.fontWeight='bold';texto.style.color='#ffe36e';}
      linhaItem.append(texto);
      if(item.tipo==='inimigo'&&item.n===null&&item.vivo){
        linhaItem.append(botao('🎲 Rolar 1d20',()=>rolarIniciativaInimigo(item.id)));
      }
      linhaItem.append(botao('✖',()=>removerParticipanteIniciativa(item.id,item.tipo)));
      listaPainel.append(linhaItem);
    });
    painelIniciativa.append(listaPainel);
    const empates=(estadoIni?.ordem||[]).filter((o,k,a)=>o.n!==null&&a.some((x,j)=>j!==k&&x.n===o.n));
    if(empates.length){
      const nota=el('small','Empates: mantêm a ordem de inclusão na batalha.');
      nota.style.opacity='.75';painelIniciativa.append(nota);
    }
    if(estadoIni?.aguardando?.length){
      const aviso=el('small',estadoIni.aguardando.length+' participante(s) aguardando rolagem. A batalha continua normalmente se a rodada já começou.');
      aviso.style.display='block';aviso.style.marginTop='6px';painelIniciativa.append(aviso);
    }
  }

  const iniciar=botao('⚔️ Iniciar iniciativa',iniciativa);
  iniciar.disabled=!!ini;
  const proximo=botao('⏭️ Próximo participante',avancarIniciativa);
  proximo.disabled=!estadoIni?.pronto||!atoresAtivos().length;
  const voltar=botao('↺ Voltar ao primeiro da ordem',reiniciarIniciativa);
  voltar.disabled=!ini||!estadoIni?.pronto;
  const refazer=botao('🎲 Refazer todas as rolagens',refazerRolagensIniciativa);
  refazer.disabled=!ini;
  const encerrar=botao('Encerrar combate',encerrarIniciativa);
  encerrar.disabled=!ini;

  const combate=grupoDobrav('combate','⚔️ Combate e iniciativa',[
    estados,painelIniciativa,iniciar,proximo,voltar,refazer,encerrar
  ]);
  const experiencia=grupoDobrav('experiencia','⭐ Experiência, níveis e poderes',[
    linha('XP para cada nível (ex.: 100, 200, 350). O último se repete.'),
    tab,qtd,quem,
    botao('🏆 Dar XP',()=>{
      darXp(
        E.personagens.filter(p=>!quem.value||p.id===quem.value),
        Number(qtd.value)
      );
    }),
    ...cartas
  ]);
  const sussurro=grupoDobrav('sussurro','🤫 Mensagens privadas',[
    para,msg,
    botao('🤫 Enviar',()=>{
      if(para.value&&msg.value.trim()){
        gravar('sussurros/'+para.value,{t:Date.now(),texto:msg.value.trim()});
        msg.value='';
        $('msg').textContent='Sussurro enviado.';
      }
    })
  ]);
  caixa.replaceChildren(combate,experiencia,sussurro);

}


// ============================================================
//  10. DESENHO DE VIDA E ESTADOS NO MAPA
// ============================================================

const desenharAntes=desenhar;

desenhar=()=>{

  desenharAntes();

  const oculto=o=>
    !mestre&&(
      E.nevoa[o.y]?.[o.x]==='1'||
      x.getImageData(
        o.x*S+2,
        o.y*S+2,
        1,
        1
      ).data.join()==='2,3,4,255'
    );

  const todos=[
    ...E.personagens,
    ...E.inimigos.filter(q=>mestre||q.visivel)
  ].filter(o=>!oculto(o));

  x.textAlign='center';


  // --------------------------------
  // BARRAS DE VIDA E ESTADOS
  // --------------------------------

  for(const o of todos){

    const heroi=E.personagens.includes(o);

    const max=heroi
      ?o.vidaMax||Math.max(20,o.vida)
      :o.max;

    if(heroi||mestre){

      const f=Math.max(
        0,
        Math.min(1,o.vida/max)
      );

      x.fillStyle='#000c';

      x.fillRect(
        o.x*S+4,
        o.y*S+1,
        32,
        5
      );

      x.fillStyle=
        f>.5?'#3c5':
        f>.25?'#eb3':
        '#e33';

      x.fillRect(
        o.x*S+5,
        o.y*S+2,
        30*f,
        3
      );

    }

    if(o.estados){

      x.font='13px system-ui';
      x.fillStyle='#fff';

      x.fillText(
        o.estados.join(''),
        o.x*S+20,
        o.y*S+18
      );

    }

  }


  // --------------------------------
  // DESENHO DA RÉGUA
  // --------------------------------

  if(regua){

    const[a,b,d,e]=regua;

    const n=Math.max(
      Math.abs(d-a),
      Math.abs(e-b)
    );

    x.strokeStyle='#ffe36e';
    x.lineWidth=3;

    x.beginPath();

    x.moveTo(
      a*S+20,
      b*S+20
    );

    x.lineTo(
      d*S+20,
      e*S+20
    );

    x.stroke();

    x.setLineDash([6,6]);

    x.beginPath();

    x.arc(
      a*S+20,
      b*S+20,
      Math.hypot(d-a,e-b)*S,
      0,
      7
    );

    x.stroke();

    x.setLineDash([]);

    x.font='bold 18px system-ui';

    x.fillStyle='#000c';

    x.fillRect(
      d*S-30,
      e*S-24,
      100,
      22
    );

    x.fillStyle='#fff';

    x.fillText(
      n+' qd · '+n*1.5+' m',
      d*S+20,
      e*S-7
    );

  }


  // --------------------------------
  // DESENHO DO SINAL NO MAPA
  // --------------------------------

  if(sinal){

    const r=10+(Date.now()/12)%34;

    x.strokeStyle='#43e0ff';
    x.lineWidth=5;

    x.beginPath();

    x.arc(
      sinal.i*S+20,
      sinal.j*S+20,
      r,
      0,
      7
    );

    x.stroke();

    x.font='bold 14px system-ui';
    x.fillStyle='#fff';

    x.fillText(
      sinal.nome,
      sinal.i*S+20,
      sinal.j*S-4
    );

  }

  x.lineWidth=1;
  x.font='bold 14px system-ui';

};


// ============================================================
//  11. FERRAMENTA DE RÉGUA
// ============================================================

const bRegua=botao('📏 Régua',()=>{

  tool=tool==='regua'?'mover':'regua';

  regua=null;

  tela();

});

$('zoom').after(bRegua);


// ============================================================
//  12. SINALIZAÇÃO POR TOQUE PROLONGADO
// ============================================================

c.addEventListener('pointerdown',e=>{

  const[i,j]=casa(e);

  segurou=false;


  // Modo régua

  if(tool==='regua'){

    medindo=true;

    regua=[i,j,i,j];

    return desenhar();

  }


  // Modo movimentação e sinalização

  if(tool==='mover'){

    const px=e.clientX;
    const py=e.clientY;

    const solta=()=>{

      clearTimeout(espera);

      removeEventListener('pointerup',solta);

      removeEventListener('pointercancel',solta);

      c.removeEventListener('pointermove',mexe);

    };

    const mexe=m=>{

      if(Math.hypot(
        m.clientX-px,
        m.clientY-py
      )>12)solta();

    };

    clearTimeout(espera);

    espera=setTimeout(()=>{

      segurou=true;

      solta();

      gravar('sinais/ultimo',{

        i,
        j,
        t:Date.now(),

        nome:
          atual()?.nome||
          (mestre?'Mestre':'Jogador')

      });

    },600);

    addEventListener('pointerup',solta);

    addEventListener('pointercancel',solta);

    c.addEventListener('pointermove',mexe);

  }

});


// ============================================================
//  13. MOVIMENTAÇÃO DA RÉGUA
// ============================================================

c.addEventListener('pointermove',e=>{

  if(medindo){

    const[i,j]=casa(e);

    regua[2]=i;
    regua[3]=j;

    desenhar();

  }

});

addEventListener('pointerup',()=>{
  medindo=false;
});


// ============================================================
//  14. CONTROLE DE CLIQUES NO MAPA
// ============================================================

const cliqueAntes=c.onclick;

c.onclick=e=>{

  if(tool==='regua'||segurou)return;

  cliqueAntes(e);

};


// ============================================================
//  15. ATUALIZAÇÃO DA TELA
// ============================================================

const telaAntes=tela;

tela=()=>{

  atualizarIniciativaGlobal();

  // O mestre recebe a solicitação pela ficha sincronizada do jogador.
  // A validação ocorre antes de desenhar a ordem para já mostrar o próximo.
  if(processarPedidoPassarVez())atualizarIniciativaGlobal();

  const estado=window.mesaIniciativaAtual;
  if(estado?.ativo&&estado.pronto&&mestre){
    E.rodada=estado.rodada;
    const indice=estado.ator?.tipo==='personagem'
      ?E.personagens.findIndex(p=>p.id===estado.ator.id)
      :-1;
    E.vez=indice>=0?indice:0;
    const chave=[estado.rodada,estado.indice,estado.ator?.id].join(':');
    if(chave!==turnoPublicado){
      turnoPublicado=chave;
      salvar();
    }
  }else if(!estado?.ativo){
    turnoPublicado='';
  }

  telaAntes();

  if(tool==='regua')
    c.style.touchAction='none';
  else
    regua=null;

  bRegua.classList.toggle(
    'on',
    tool==='regua'
  );

  if(!(
    caixa.contains(document.activeElement)&&
    /INPUT|SELECT|TEXTAREA/.test(
      document.activeElement.tagName
    )
  )){
    painel();
  }

  const ordem=listaIniciativaOrdenada();
  const pronta=iniciativaCompleta();
  const estadoAtual=window.mesaIniciativaAtual;

  faixa.replaceChildren(
    ...ordem.map((o,k)=>{

      const s=el(
        'span',
        o.n===null
          ?'… · '+o.nome+' (aguardando)'
          :o.n+' · '+o.nome
      );

      if(pronta&&estadoAtual?.ator?.id===o.id&&estadoAtual?.ator?.tipo===o.tipo)
        s.className='vez';
      else if(o.n===null)
        s.className='pendente';

      return s;

    })
  );

  atualizarPainelIniciativaJogador();
};


// ============================================================
//  16. FIREBASE — SINCRONIZAÇÃO EM TEMPO REAL
// ============================================================

let parar=[],
    pisca;

firebase.onAuthStateChanged(
  firebase.auth,
  u=>{

    parar.forEach(f=>f());

    parar=[];

    if(!u)return;

    uid=u.uid;


    // Função de escuta do Firebase

    const ouvir=(c,f)=>
      parar.push(
        firebase.onValue(
          firebase.ref(firebase.db,c),
          s=>f(s.val()),
          ()=>{}
        )
      );


    // --------------------------------
    // XP E NÍVEIS
    // --------------------------------

    ouvir('publico/xpNiveis',v=>{

      niveis=v||[100];

      tela();

    });


    // --------------------------------
    // INICIATIVA
    // --------------------------------

    ouvir('publico/iniciativa',v=>{

      ini=v;

      tela();

    });


    // --------------------------------
    // SINAIS NO MAPA
    // --------------------------------

    ouvir('sinais/ultimo',v=>{

      if(!v||Date.now()-v.t>8000)return;

      sinal=v;

      clearInterval(pisca);

      pisca=setInterval(desenhar,60);

      setTimeout(()=>{

        if(sinal===v){

          clearInterval(pisca);

          sinal=null;

          desenhar();

        }

      },3000);

    });


    // --------------------------------
    // RECEBIMENTO DE SUSSURROS
    // --------------------------------

    ouvir('sussurros/'+uid,v=>{

      if(
        !v||
        localStorage.getItem('sussurro')==v.t
      )return;

      const d=el('div');

      d.style.cssText=`
        position:fixed;
        inset:0;
        z-index:90;
        display:grid;
        place-content:center;
        gap:12px;
        background:#000d;
        color:#fff;
        text-align:center;
        padding:24px;
      `;

      d.append(

        el('h2','🤫 O mestre sussurra…'),

        el('p',v.texto),

        botao('Fechar',()=>{

          localStorage.setItem(
            'sussurro',
            v.t
          );

          d.remove();

        })

      );

      document.body.append(d);

    });

  }
);


// ============================================================
//  17. INICIALIZAÇÃO FINAL
// ============================================================
// Não chamamos tela() durante a avaliação do módulo. online.js faz uma
// renderização única depois de carregar todos os módulos, evitando que esta
// importação seja marcada como falha por uma exceção de renderização de outro
// módulo chamado indiretamente pela cadeia de funções tela().

// ============================================================
//  FIM DO SISTEMA
// ============================================================
