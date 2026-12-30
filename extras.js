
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

import {getApp} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {getAuth,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import {getDatabase,ref,set,onValue} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js';


// ============================================================
//  02. VARIÁVEIS E FUNÇÕES GERAIS
// ============================================================

const el=(t,txt)=>{
  const e=document.createElement(t);
  if(txt)e.textContent=txt;
  return e;
};

const gravar=(c,v)=>
  set(ref(getDatabase(getApp()),c),v)
    .catch(e=>$('msg').textContent='Não salvou: '+e.code);

let niveis=[100],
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

const escolhido=()=>
  E.inimigos.find(o=>o.id===selI)||atual();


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

$('dir').prepend(caixa);

const faixa=el('div');

faixa.id='ordemIni';

$('wrap').parentElement.before(faixa);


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
//  08. SISTEMA DE INICIATIVA E COMBATE
// ============================================================

function listaIniciativaOrdenada(){

  if(!Array.isArray(ini?.lista))return [];

  return ini.lista
    .map((item,ordem)=>{

      if(item.tipo==='personagem'){
        const p=E.personagens.find(o=>o.id===item.id);
        const n=Number.isInteger(p?.rolagemIniciativa)
          ?p.rolagemIniciativa
          :null;

        return {
          id:item.id,
          tipo:'personagem',
          nome:p?.nome||item.nome||'Personagem',
          n,
          ordem
        };
      }

      if(item.tipo==='inimigo'){
        const q=E.inimigos.find(o=>o.id===item.id);
        return {
          id:item.id,
          tipo:'inimigo',
          nome:q?.nome||item.nome||'Inimigo',
          n:Number.isInteger(item.n)?item.n:null,
          ordem
        };
      }

      // Compatibilidade visual com iniciativas antigas.
      return {
        id:item.id||'legado-'+ordem,
        tipo:item.tipo||'inimigo',
        nome:item.nome||'Participante',
        n:Number.isInteger(item.n)?item.n:null,
        ordem
      };

    })
    .sort((a,b)=>{
      if(a.n===null&&b.n!==null)return 1;
      if(b.n===null&&a.n!==null)return -1;
      return (b.n??0)-(a.n??0)||a.ordem-b.ordem;
    });

}

function iniciativaCompleta(){
  const lista=listaIniciativaOrdenada();
  return lista.length>0&&lista.every(o=>o.n!==null);
}

function atualizarIniciativaGlobal(){
  const atores=listaIniciativaOrdenada();
  const pronto=iniciativaCompleta();
  const indice=Math.max(0,Math.min(atores.length-1,Number(ini?.vez)||0));

  window.mesaIniciativaAtual=ini?{
    ativo:true,
    pronto,
    atores,
    indice,
    rodada:Number(ini.rodada)||1,
    ator:pronto?atores[indice]||null:null
  }:null;
}

function rolarIniciativaJogador(id){

  if(mestre||!ini)
    return $('msg').textContent='Aguarde o mestre iniciar a iniciativa.';

  const p=E.personagens.find(o=>o.id===id);

  if(!p||p.dono!==uid)
    return $('msg').textContent='Você só pode rolar a iniciativa do seu personagem.';

  if(!ini.lista?.some(o=>o.id===id&&o.tipo==='personagem'))
    return $('msg').textContent='Este personagem não participa da iniciativa atual.';

  if(Number.isInteger(p.rolagemIniciativa))
    return $('msg').textContent='Sua iniciativa já foi rolada. O mestre pode encerrar e iniciar outro combate para sortear novamente.';

  const n=1+Math.floor(Math.random()*20);
  p.rolagemIniciativa=n;
  salvar();
  $('msg').textContent=p.nome+' tirou '+n+' na iniciativa.';
  tela();
}

// O mestre rola cada inimigo separadamente; o resultado fica no estado
// compartilhado da iniciativa e entra na mesma classificação dos jogadores.
function rolarIniciativaInimigo(id){

  if(!mestre||!ini)
    return $('msg').textContent='Inicie o combate antes de rolar os inimigos.';

  const item=ini.lista?.find(o=>o.id===id&&o.tipo==='inimigo');
  const inimigo=E.inimigos.find(o=>o.id===id);

  if(!item||!inimigo)
    return $('msg').textContent='Este inimigo não participa da iniciativa atual.';

  if(Number.isInteger(item.n))
    return $('msg').textContent='A iniciativa de '+inimigo.nome+' já foi rolada.';

  const n=1+Math.floor(Math.random()*20);
  ini={...ini,lista:ini.lista.map(o=>
    o.id===id&&o.tipo==='inimigo'?{...o,n}:o
  )};

  atualizarIniciativaGlobal();
  gravar('publico/iniciativa',ini);
  $('msg').textContent=inimigo.nome+' tirou '+n+' na iniciativa.';
  tela();
}

// Quando um inimigo/NPC é duplicado durante um combate, ele entra na
// iniciativa como participante pendente para o mestre também rolar seu d20.
window.adicionarInimigoNaIniciativa=(inimigo)=>{
  if(!mestre||!ini||!inimigo||!inimigo.visivel||!(inimigo.vida>0))return;
  if(ini.lista?.some(o=>o.id===inimigo.id&&o.tipo==='inimigo'))return;
  ini={...ini,lista:[...(ini.lista||[]),{
    id:inimigo.id,
    tipo:'inimigo',
    nome:inimigo.nome,
    n:null
  }]};
  atualizarIniciativaGlobal();
  gravar('publico/iniciativa',ini);
};

function avancarIniciativa(){

  if(!mestre||!ini)return;

  const ordem=listaIniciativaOrdenada();

  if(!iniciativaCompleta())
    return $('msg').textContent='Aguarde todos os jogadores e o mestre rolarem a iniciativa dos inimigos.';

  if(!ordem.length)return;

  let vez=(Number(ini.vez)||0)+1;
  let rodada=Number(ini.rodada)||1;

  if(vez>=ordem.length){
    vez=0;
    rodada++;
  }

  ini={...ini,vez,rodada};
  gravar('publico/iniciativa',ini);
  tela();
}

function reiniciarIniciativa(){
  if(!mestre||!ini)return;
  ini={...ini,vez:0,rodada:1};
  gravar('publico/iniciativa',ini);
  window.reiniciarEstadoTurno?.();
  tela();
}

function encerrarIniciativa(){
  if(!mestre)return;

  E.personagens.forEach(p=>delete p.rolagemIniciativa);
  E.rodada=1;
  E.vez=0;
  ini=null;
  window.mesaIniciativaAtual=null;
  turnoPublicado='';
  salvar();
  gravar('publico/iniciativa',null);
  gravar('publico/jogo/ativo',false);
  window.reiniciarEstadoTurno?.();
  tela();
}

window.avancarIniciativa=avancarIniciativa;
window.reiniciarIniciativa=reiniciarIniciativa;
window.encerrarIniciativa=encerrarIniciativa;

function iniciativa(){

  if(!mestre)return;

  const inimigos=E.inimigos.filter(q=>q.visivel&&q.vida>0);
  const lista=[
    ...E.personagens.map(p=>({
      id:p.id,
      tipo:'personagem',
      nome:p.nome,
      n:null
    })),
    ...inimigos.map(q=>({
      id:q.id,
      tipo:'inimigo',
      nome:q.nome,
      n:null
    }))
  ];

  if(!lista.length)
    return $('msg').textContent='Adicione ao menos um personagem ou inimigo antes de iniciar o combate.';

  E.personagens.forEach(p=>delete p.rolagemIniciativa);
  E.rodada=1;
  E.vez=0;

  ini={lista,vez:0,rodada:1};
  turnoPublicado='';
  atualizarIniciativaGlobal();
  salvar();
  gravar('publico/iniciativa',ini);
  gravar('publico/jogo/ativo',true);
  window.reiniciarEstadoTurno?.();
  $('msg').textContent='Combate iniciado! Os jogadores rolam nas próprias fichas e o mestre rola cada inimigo no painel Combate.';
  tela();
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
      const resultado=Number.isInteger(p.rolagemIniciativa)
        ?'Iniciativa: '+p.rolagemIniciativa
        :'Iniciativa: aguardando rolagem';

      if(mestre){
        d.append(linha(resultado));
      }else if(p.dono===uid){
        const rolar=botao(
          Number.isInteger(p.rolagemIniciativa)
            ?'🎲 Resultado: '+p.rolagemIniciativa
            :'🎲 Iniciativa',
          ()=>rolarIniciativaJogador(p.id)
        );
        rolar.disabled=Number.isInteger(p.rolagemIniciativa);
        d.append(rolar);
      }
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
  // MONTAGEM DO PAINEL
  // --------------------------------

  const proximo=botao('⏭️ Próximo',avancarIniciativa);
  proximo.disabled=!ini||!iniciativaCompleta();

  const rolagensInimigos=el('div');
  if(ini){
    const participantes=ini.lista?.filter(o=>o.tipo==='inimigo')||[];
    if(participantes.length){
      rolagensInimigos.append(el('h3','Iniciativa dos inimigos'));
      participantes.forEach(item=>{
        const inimigo=E.inimigos.find(q=>q.id===item.id);
        const nome=inimigo?.nome||item.nome||'Inimigo';
        const rolado=Number.isInteger(item.n);
        const b=botao(
          rolado?'🎲 '+nome+': '+item.n:'🎲 Rolar '+nome,
          ()=>rolarIniciativaInimigo(item.id)
        );
        b.disabled=rolado;
        rolagensInimigos.append(b);
      });
    }
  }

  caixa.replaceChildren(

    el('h2','Combate'),

    estados,

    botao('⚔️ Iniciar iniciativa',iniciativa),

    rolagensInimigos,

    proximo,

    botao('↺ Reiniciar rodada',reiniciarIniciativa),

    botao('Encerrar combate',encerrarIniciativa),


    el('h2','Experiência'),

    linha(
      'XP para cada nível (ex.: 100, 200, 350). O último se repete.'
    ),

    tab,
    qtd,
    quem,

    botao('🏆 Dar XP',()=>{
      darXp(
        E.personagens.filter(
          p=>!quem.value||p.id===quem.value
        ),
        Number(qtd.value)
      );
    }),

    ...cartas,


    el('h2','Sussurro'),

    para,
    msg,

    botao('🤫 Enviar',()=>{

      if(para.value&&msg.value.trim()){

        gravar('sussurros/'+para.value,{
          t:Date.now(),
          texto:msg.value.trim()
        });

        msg.value='';

        $('msg').textContent='Sussurro enviado.';

      }

    })

  );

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

  faixa.replaceChildren(
    ...ordem.map((o,k)=>{

      const s=el(
        'span',
        o.n===null
          ?'… · '+o.nome+' (aguardando)'
          :o.n+' · '+o.nome
      );

      if(pronta&&k===(Number(ini?.vez)||0))
        s.className='vez';
      else if(o.n===null)
        s.className='pendente';

      return s;

    })
  );

};


// ============================================================
//  16. FIREBASE — SINCRONIZAÇÃO EM TEMPO REAL
// ============================================================

let parar=[],
    pisca;

onAuthStateChanged(
  getAuth(getApp()),
  u=>{

    parar.forEach(f=>f());

    parar=[];

    if(!u)return;

    uid=u.uid;


    // Função de escuta do Firebase

    const ouvir=(c,f)=>
      parar.push(
        onValue(
          ref(getDatabase(getApp()),c),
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

tela();

// ============================================================
//  FIM DO SISTEMA
// ============================================================
