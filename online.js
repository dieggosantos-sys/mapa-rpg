import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  onAuthStateChanged,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import {
  getDatabase,
  ref,
  set,
  get,
  push,
  onValue,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js';

// ==========================================
// main.js
// Arquivo principal: autenticação, Firebase,
// sincronização e carregamento dos módulos.
// ==========================================

const app = initializeApp({
  apiKey: 'AIzaSyC8QWixj_CAJfW98A-4aybjZNpvRKMnxyc',
  authDomain: 'mesa-rpg-d59ac.firebaseapp.com',
  databaseURL: 'https://mesa-rpg-d59ac-default-rtdb.firebaseio.com',
  projectId: 'mesa-rpg-d59ac',
  storageBucket: 'mesa-rpg-d59ac.firebasestorage.app',
  messagingSenderId: '723540778209',
  appId: '1:723540778209:web:9fb76b757178bf3ae52ba0',
});

const auth=getAuth(app);
const db=getDatabase(app);

// Compartilha a mesma instância do Firebase com os módulos carregados depois.
// Isso evita que extras.js tente recuperar/criar uma instância diferente.
window.MAPA_RPG_FIREBASE=Object.freeze({
  app,auth,db,
  ref,set,get,push,onValue,onAuthStateChanged
});

let uid;
let chefe=false;
let pronto=false;
let agendado=false;

// Estado mínimo da sessão exposto aos módulos clássicos da interface.
window.MAPA_RPG_SESSAO={uid:null,mestre:false,pronto:false};

const R={};
const cache={};

const tela0=document.createElement('div');
tela0.style.cssText=
  'position:fixed;inset:0;z-index:9;display:grid;place-content:center;gap:12px;background:var(--bg);text-align:center;padding:20px';

const aviso=document.createElement('div');
const entrar=document.createElement('button');

entrar.textContent='Entrar com Google';
aviso.textContent='Entre para jogar.';

entrar.onclick=()=>
  signInWithPopup(auth,new GoogleAuthProvider()).catch(
    e=>aviso.textContent='Não foi possível entrar: '+e.code
  );

tela0.append(aviso,entrar);
document.body.append(tela0);

const falha=e=>{
  const mensagem=$('msg');
  if(mensagem){
    mensagem.textContent='Erro no banco: '+(e.code||e.message)+'. Confira as regras.';
  }
  console.error('Falha no Firebase:',e);
};

// ==========================================
// NORMALIZAÇÃO DOS DADOS PARA O FIREBASE
// ==========================================

const norm=v=>
  Array.isArray(v)
    ?v.length?v.map(norm):null
    :v&&typeof v==='object'
      ?Object.fromEntries(
        Object.keys(v)
          .sort()
          .map(k=>[k,norm(v[k])])
          .filter(([,x])=>x!==null&&x!==undefined)
      )
      :v;

const txt=v=>JSON.stringify(norm(v)??null);

function desejado(){
  const d={};

  if(chefe){
    d['publico/terrenos']=E.terrenos;
    const iniciativa=window.mesaIniciativaAtual;
    d['publico/turno']=iniciativa?.ativo?{
      rodada:iniciativa.rodada,
      vez:E.vez,
      iniciativa:true,
      pronto:iniciativa.pronto,
      atorId:iniciativa.ator?.id||null,
      atorTipo:iniciativa.ator?.tipo||null,
      atorNome:iniciativa.ator?.nome||null
    }:{rodada:E.rodada,vez:E.vez};
    d['publico/cidades']=E.cidades;

    E.mapa.forEach((l,j)=>d['publico/mapa/'+j]=l);
    E.nevoa.forEach((l,j)=>d['publico/nevoa/'+j]=l);

    d.visiveis=E.inimigos
      .filter(q=>q.visivel)
      .map(({id,nome,icone,chefe,x,y,boneco})=>({
        id,nome,icone,chefe,x,y,boneco
      }));

    for(const k of ['inimigos','tipos','diario','eventos']){
      d['mestre/'+k]=E[k];
    }
  }

  E.personagens.forEach((p,k)=>{
    // Só o mestre pode atribuir personagens antigos sem proprietário.
    // Jogadores nunca devem reivindicar bonecos alheios ao carregar a campanha.
    if(chefe&&!p.dono)p.dono=uid;
    if(chefe)p.ord=k;
    else p.ord??=Date.now();
    if(chefe||p.dono===uid)d['personagens/'+p.id]=p;
  });

  return d;
}

function enviar(){
  if(!pronto)return;

  const d=desejado();
  const mud=[];

  for(const [c,v] of Object.entries(d)){
    if(cache[c]!==txt(v))mud.push([c,txt(v)]);
  }

  for(const c of Object.keys(cache)){
    if(
      c.startsWith('personagens/')&&
      !(c in d)&&
      (chefe||JSON.parse(cache[c])?.dono===uid)
    ){
      mud.push([c,'null']);
    }
  }

  for(const [c,t] of mud){
    if(t==='null')delete cache[c];
    else cache[c]=t;
  }

  for(const [c,t] of mud){
    set(ref(db,c),JSON.parse(t)).catch(falha);
  }
}

// ==========================================
// RECONSTRUIR ESTADO LOCAL A PARTIR DO FIREBASE
// ==========================================

function montar(){
  agendado=false;

  const pub=R.publico||{};
  const m=R.mestre||{};
  const lista=o=>Object.values(o||{});

  E=ajustar({
    terrenos:pub.terrenos||{...CONFIG.terrenos},
    mapa:[...(pub.mapa||[])],
    nevoa:[...(pub.nevoa||[])],
    cidades:lista(pub.cidades),
    rodada:pub.turno?.rodada,
    vez:pub.turno?.vez,
    personagens:lista(R.personagens).sort((a,b)=>a.ord-b.ord),
    inimigos:chefe
      ?lista(m.inimigos)
      :lista(R.visiveis).map(q=>({...q,visivel:true,vida:1,max:1,npc:true})),
    tipos:lista(m.tipos),
    diario:m.diario||'',
    eventos:lista(m.eventos),
    rolagens:Object.keys(R.rolagens||{})
      .filter(k=>k>(pub.limpouDados||''))
      .sort()
      .reverse()
      .slice(0,30)
      .map(k=>R.rolagens[k].t),
  });

  for(const c of Object.keys(cache))delete cache[c];

  const guarda=(c,v)=>{
    if(v!==undefined&&v!==null)cache[c]=txt(v);
  };

  for(const k of ['terrenos','turno','cidades']){
    guarda('publico/'+k,pub[k]);
  }

  for(const k of ['mapa','nevoa']){
    (pub[k]||[]).forEach((l,j)=>guarda('publico/'+k+'/'+j,l));
  }

  guarda('visiveis',R.visiveis);

  for(const [k,v] of Object.entries(m)){
    guarda('mestre/'+k,v);
  }

  for(const [k,v] of Object.entries(R.personagens||{})){
    guarda('personagens/'+k,v);
  }

  if(
    /INPUT|TEXTAREA/.test(document.activeElement?.tagName)&&
    document.activeElement.type!=='file'
  ){
    desenhar();
  }else{
    tela();
  }
}

// ==========================================
// AUTENTICAÇÃO E SINCRONIZAÇÃO
// ==========================================

onAuthStateChanged(auth,async u=>{
  if(!u)return;

  uid=u.uid;
  window.MAPA_RPG_SESSAO.uid=uid;
  aviso.textContent='Carregando a mesa…';
  entrar.hidden=true;

  try{
    await get(ref(db,'mestre'));
    chefe=true;
  }catch(e){
    chefe=false;
  }
  window.MAPA_RPG_SESSAO.mestre=chefe;

  const nos=['publico','personagens','rolagens',chefe?'mestre':'visiveis'];
  const vistos=new Set();
  const local=E;

  nos.forEach(n=>{
    onValue(ref(db,n),s=>{
      R[n]=s.val();
      vistos.add(n);

      if(vistos.size<nos.length)return;

      if(!pronto){
        pronto=true;
        window.MAPA_RPG_SESSAO.pronto=true;
        mestre=chefe;
        document.body.classList.toggle('mestre',mestre);
        tool='mover';
        tela0.remove();
        window.mesaPronta=true;
        dispatchEvent(new Event('mesa-pronta'));

        if(!chefe)$('modo').hidden=true;

        // Primeira entrada do mestre: publica dados já existentes neste aparelho.
        if(chefe&&!R.publico){
          E=local;
          E.personagens.forEach(p=>p.dono=uid);
          salvar();
          tela();
          return;
        }
      }

      if(!agendado){
        agendado=true;
        setTimeout(montar);
      }
    },e=>{
      aviso.textContent='Sem acesso ao banco. Confira as regras. ('+e.code+')';
    });
  });
});

salvar=enviar;
podeEditar=p=>!!p&&(chefe||!!uid&&p.dono===uid);

// Salva também a aparência escolhida pelo jogador para que os outros
// recebam a mesma skin ao visualizar a rolagem.
aoRolar=t=>{
  if(pronto){
    push(ref(db,'rolagens'),{
      t,
      uid,
      dado:window.meuDado||null
    }).catch(falha);
  }
};

// ==========================================
// CARREGAMENTO DOS MÓDULOS DO PROJETO
// Os nomes abaixo correspondem aos arquivos .js.
// medieval.js = tema medieval + sessão + animação compartilhada.
// dados.js = aparência, preferências e críticos dos dados.
// ==========================================

const BUILD_ID='2027-01-01-design-06';
window.MAPA_RPG_BUILD=BUILD_ID;
document.documentElement.dataset.mapaRpgBuild=BUILD_ID;
console.info('[Mapa RPG] Build carregado:',BUILD_ID);

const MODULOS=[
  {arquivo:'tema.js'},
  {arquivo:'ficha.js'},
  {arquivo:'medieval.js'},
  {arquivo:'inimigos.js'},
  {arquivo:'mundo.js'},
  {arquivo:'loja.js'},
  {arquivo:'dados.js'},
  {arquivo:'abas.js'},
  {arquivo:'cenas.js'},
  {arquivo:'efeitos.js'},
  {arquivo:'backup.js'},
  {arquivo:'jogo.js'},
  {arquivo:'extras.js'},
  {arquivo:'organizar.js'},
  {arquivo:'mapa3d.js'},
  {arquivo:'relevo.js'},
  {arquivo:'design.js'},
];

(async()=>{
  for(const modulo of MODULOS){
    try{
      const endereco=new URL(modulo.arquivo,import.meta.url);
      // O parâmetro de versão impede que o navegador reutilize uma cópia
      // antiga do módulo depois de substituir os arquivos do programa.
      endereco.searchParams.set('v',BUILD_ID);
      await import(endereco.href);
    }catch(e){
      console.error('Falha ao carregar '+modulo.arquivo,e);
      const mensagem=$('msg');
      if(mensagem){
        const detalhe=e?.message||String(e);
        mensagem.textContent='Erro ao carregar '+modulo.arquivo+': '+detalhe;
        mensagem.dataset.erroModulo=modulo.arquivo;
        mensagem.title=e?.stack||detalhe;
      }
    }
  }

  // Acabamento geral aplicado por último para respeitar o tema.
  const css=document.createElement('style');
  css.textContent=`
    body{gap:10px}
    body>aside{padding:12px}
    h2{font-size:18px;margin:10px 0 6px}
    .bar,#tools{gap:6px}
    button,select,input:not([type=checkbox]):not([type=color]){
      min-height:40px;
      box-sizing:border-box;
    }
    .carta{
      padding:10px;
      margin:8px 0;
      border-radius:8px;
      display:flex;
      flex-wrap:wrap;
      gap:6px;
      align-items:center;
    }
    .carta>div,.carta>label,.carta>progress,.carta>details{flex:1 1 100%}
    .carta>button{flex:1 1 auto}
    #ficha{gap:8px}
    #ficha input:not([type=color]){max-width:100%}
  `;
  document.body.append(css);
  try{
    tela();
  }catch(e){
    console.error('[Mapa RPG] Falha na renderização após carregar os módulos:',e);
    const mensagem=$('msg');
    if(mensagem){
      mensagem.textContent='Os módulos foram carregados, mas a interface falhou ao atualizar: '+(e?.message||String(e));
      mensagem.title=e?.stack||mensagem.textContent;
      mensagem.dataset.erroModulo='renderizacao-final';
    }
  }
})();
