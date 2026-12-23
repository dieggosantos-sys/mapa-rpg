// Bolsa de moedas, inventário, mercadorias e barraquinhas
import {getApp} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {getAuth,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import {getDatabase,ref,set,onValue,push,runTransaction} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js';

let loja={itens:{},barracas:{}},quem=null,aba='bolsa',colocando=null,editando=null,vaga=null,rascunho={};
const ESPACOS=15,ocupados=p=>(p.itens||[]).reduce((t,i)=>t+i.qtd,0);
const el=(t,texto,classe)=>{const e=document.createElement(t);if(texto)e.textContent=texto;if(classe)e.className=classe;return e};
const gravar=()=>{set(ref(getDatabase(getApp()),'publico/loja'),loja).catch(e=>$('msg').textContent='Não salvou a loja: '+e.code);tela()};
const entrada=(dica,valor,tipo)=>{const i=el('input');i.placeholder=i.title=dica;i.type=tipo||'text';i.value=valor??'';i.style.width='100%';return i};

const css=el('style');css.textContent=`
#bolsaBotao{position:fixed;left:0;top:40%;z-index:41;padding:14px 8px;writing-mode:vertical-rl}
#bolsa{position:fixed;top:0;bottom:0;left:0;z-index:42;width:min(340px,88vw);box-sizing:border-box;overflow-y:auto;padding:12px;
 background:var(--card);color:var(--fg);border-right:2px solid var(--ouro,#9c7a3c)}
#vagas{display:grid;grid-template-columns:repeat(5,1fr);gap:4px;margin:8px 0}
#vagas button{aspect-ratio:1;padding:0;font-size:24px}
#bolsa select,#bolsa input,#pLoja select{box-sizing:border-box;max-width:100%}
#bolsa>*{margin-bottom:8px}#bolsa>select{width:100%}
#vagas button{position:relative}#vagas small{position:absolute;right:3px;bottom:1px;font-size:12px}
#bolsa .vida,#janela .vida{border:2px solid #d9455a}#bolsa .sanidade,#janela .sanidade{border:2px solid #4aa8ff}#bolsa .comum,#janela .comum{border:2px solid #c9a45c}
.equip{display:grid;grid-template-columns:repeat(3,1fr);gap:4px}.equip button{min-height:52px;font-size:12px;overflow:hidden}
#janela{position:fixed;inset:0;z-index:90;display:grid;place-items:center;background:#000b;padding:16px}
#janela>div{width:min(320px,100%);max-height:90dvh;overflow:auto;box-sizing:border-box;padding:16px;text-align:center;background:var(--card);color:var(--fg);border-radius:12px}
#janela .grande{font-size:64px}#janela .acoes{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:10px 0}#janela select{width:100%;margin-bottom:8px}`;
document.body.append(css);
const botaoBolsa=el('button','🎒 Bolsa'),gaveta=el('div');botaoBolsa.id='bolsaBotao';gaveta.id='bolsa';gaveta.hidden=true;
botaoBolsa.onclick=()=>{gaveta.hidden=!gaveta.hidden;bolsa()};
document.body.append(botaoBolsa,gaveta);

// aba do mestre
const abaLoja=el('button','⚖️ Mercadorias'),secao=el('section');abaLoja.dataset.p=secao.id='pLoja';secao.hidden=true;
abaLoja.onclick=()=>{abaE='pLoja';tool='mover';tela()};
$('abasE').append(abaLoja);$('esq').append(secao);

function mercadorias(){
  const it=loja.itens[editando]||{},icone=entrada('Emoji',it.icone||'🧪'),nome=entrada('Nome do item',it.nome),preco=entrada('Preço em moedas',it.preco,'number'),
    tipo=el('select'),valor=entrada('Pontos que o item cura',it.valor,'number'),desc=entrada('Descrição',it.desc);
  for(const [v,n] of [['comum','Item comum'],['vida','Cura vida'],['sanidade','Recupera sanidade']]){const o=el('option',n);o.value=v;tipo.append(o)}
  tipo.value=it.tipo||'comum';
  valor.min=1;const soCura=()=>{valor.hidden=tipo.value==='comum'};tipo.onchange=soCura;soCura();
  const campos={icone,nome,preco,tipo,valor,desc};
  for(const [k,i] of Object.entries(campos)){if(rascunho[k]!==undefined)i.value=rascunho[k];i.addEventListener('input',()=>rascunho[k]=i.value);i.addEventListener('change',()=>rascunho[k]=i.value)}
  soCura();
  const com=(texto,i)=>{const l=el('label',texto);l.style.display='block';l.append(i);return l};
  const rValor=com('❤️ Quantos pontos este item cura',valor),verCura=()=>{rValor.hidden=tipo.value==='comum';soCura()};
  tipo.addEventListener('change',verCura);verCura();
  const nova=entrada('Nome da barraquinha');
  secao.replaceChildren(el('h2',editando?'Editar item':'Nova mercadoria'),com('Emoji',icone),com('Nome',nome),com('🪙 Preço',preco),com('Tipo',tipo),rValor,com('Descrição',desc),
    botao('Salvar mercadoria',()=>{if(!nome.value.trim())return nome.focus();
      if(tipo.value!=='comum'&&!(Number(valor.value)>0)){$('msg').textContent='Defina quantos pontos o item cura antes de salvar.';return valor.focus()}
      loja.itens[editando||novoId()]={icone:icone.value||'📦',nome:nome.value.trim(),preco:Math.max(0,preco.value|0),tipo:tipo.value,valor:tipo.value==='comum'?0:Number(valor.value),desc:desc.value};editando=null;rascunho={};document.activeElement?.blur();gravar()}),
    ...Object.entries(loja.itens).map(([id,i])=>carta(linha(i.icone+' '+i.nome+' · '+i.preco+' 🪙'+(i.tipo==='comum'?'':' · cura '+i.valor+(i.tipo==='vida'?' de vida':' de sanidade'))),
      campo('🪙 Preço',i.preco,v=>{i.preco=Math.max(0,v|0);gravar()}),
      ...(i.tipo==='comum'?[]:[campo('❤️ Cura',i.valor,v=>{i.valor=Math.max(1,v|0);gravar()})]),
      botao('Editar',()=>{editando=id;rascunho={};mercadorias()}),botao('Excluir',()=>{delete loja.itens[id];for(const b of Object.values(loja.barracas))delete b.itens?.[id];gravar()}))),
    el('h2','Barraquinhas'),nova,botao('Criar barraquinha',()=>{if(!nova.value.trim())return nova.focus();loja.barracas[novoId()]={nome:nova.value.trim(),aberta:false};gravar()}),
    ...Object.entries(loja.barracas).map(([id,b])=>{
      const marcas=Object.entries(loja.itens).map(([k,i])=>{const l=el('label',' '+i.icone+' '+i.nome+' · '+i.preco+' 🪙'+(i.tipo==='comum'?'':' · cura '+i.valor),'linha'),m=el('input');m.type='checkbox';m.checked=!!b.itens?.[k];
        m.onchange=()=>{b.itens=b.itens||{};if(m.checked)b.itens[k]=true;else delete b.itens[k];gravar()};l.prepend(m);return l});
      return carta(linha('🏪 '+b.nome+(b.aberta?' (aberta)':' (fechada)')),...marcas,
        botao(b.aberta?'Fechar':'Abrir',()=>{b.aberta=!b.aberta;gravar()}),
        botao(colocando===id?'Toque no mapa…':'Colocar no mapa',()=>{colocando=id;tool='mover';mercadorias()}),
        botao('Excluir',()=>{if(confirm('Excluir '+b.nome+'?')){delete loja.barracas[id];gravar()}}));
    }));
}

// muda o personagem atual pelo id (os dados podem ter sido recarregados)
function mudar(f){const p=E.personagens.find(o=>o.id===quem);if(!p||!podeEditar(p))return;p.itens=p.itens||[];f(p);p.itens=p.itens.filter(i=>i.qtd>0);salvar();tela()}
function dar(p,id){const i=loja.itens[id];if(!i)return;
  if(ocupados(p)>=ESPACOS){$('msg').textContent='A bolsa de '+p.nome+' está cheia.';return}const tem=p.itens.find(o=>o.id===id);if(tem)tem.qtd++;else p.itens.push({id,...i,qtd:1})}
function usar(k){mudar(p=>{
  const i=p.itens[k],v=rolarTexto(i.valor)??(Number(i.valor)||0),max=i.tipo+'Max';
  p[max]=p[max]||Math.max(20,p[i.tipo]);const antes=p[i.tipo];p[i.tipo]=Math.max(antes,Math.min(p[max],antes+v));i.qtd--;
  $('msg').textContent=p.nome+' usou '+i.nome+': '+antes+' → '+p[i.tipo];
})}

let chao={},entregas={},aberto=null;
const banco=c=>ref(getDatabase(getApp()),c),eu=()=>getAuth(getApp()).currentUser?.uid;
const erro=e=>$('msg').textContent='Não consegui: '+(e.code||e.message);
const chave=i=>i.id||i.nome,perto=(a,b)=>Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y))<=1;
function somar(p,item,n=1){const t=p.itens.find(o=>chave(o)===chave(item));if(t)t.qtd+=n;else p.itens.push({...item,qtd:n})}
const tirar=(p,id,n=1)=>{const t=p.itens.find(o=>chave(o)===id);if(t)t.qtd-=n};
const um=({qtd,...i})=>i;
// só quem conseguir apagar o registro fica com o item (evita pegar duas vezes)
async function resgatar(caminho){
  let v;const r=await runTransaction(banco(caminho),atual=>{v=atual;return null},{applyLocally:false});
  return r.committed?v:null;
}
async function receber(caminho,pid){
  const p=E.personagens.find(o=>o.id===pid);if(!p)return;
  if(ocupados(p)>=ESPACOS)return $('msg').textContent='A bolsa está cheia.';
  try{const v=await resgatar(caminho);if(v){quem=pid;mudar(o=>somar(o,v.item))}}catch(e){erro(e)}
}
function largar(p,i){push(banco('chao'),{x:p.x,y:p.y,item:um(i)}).then(()=>mudar(o=>tirar(o,chave(i)))).catch(erro)}
function enviarItem(p,i,alvo){
  if(alvo.dono===eu()){if(ocupados(alvo)>=ESPACOS)return $('msg').textContent='A bolsa de destino está cheia.';
    alvo.itens=alvo.itens||[];somar(alvo,um(i));return mudar(o=>tirar(o,chave(i)))}
  push(banco('entregas'),{de:eu(),para:alvo.dono,pid:alvo.id,origem:p.id,nome:p.nome,item:um(i)})
    .then(()=>mudar(o=>tirar(o,chave(i)))).catch(erro);
}

function janela(p){
  $('janela')?.remove();
  const i=p?.itens?.find(o=>chave(o)===aberto);
  if(!i||gaveta.hidden){aberto=null;return}
  const fundoJ=el('div'),q=el('div','',i.tipo);fundoJ.id='janela';
  const fechar=()=>{aberto=null;fundoJ.remove()};fundoJ.onclick=e=>{if(e.target===fundoJ)fechar()};
  const acoes=el('div','','acoes'),b=(t,f)=>{const n=botao(t,f);acoes.append(n);return n};
  if(i.tipo!=='comum')b('✨ Usar',()=>usar(p.itens.indexOf(i)));
  else for(const [slot,nome] of SLOTS)b('Equipar: '+nome,()=>mudar(o=>{
    o.equip={...o.equip};const antes=o.equip[slot];o.equip[slot]=um(i);tirar(o,chave(i));if(antes)somar(o,antes)}));
  b('⬇️ Largar no chão',()=>largar(p,i));
  if(Object.values(loja.barracas).some(x=>x.aberta)){const v=Math.floor((i.preco||0)/2);
    b('🪙 Vender por '+v,()=>mudar(o=>{o.ouro=(o.ouro||0)+v;tirar(o,chave(i))}))}
  b('🗑️ Descartar 1',()=>{if(confirm('Descartar '+i.nome+'?'))mudar(o=>tirar(o,chave(i)))});
  if(i.qtd>1)b('🗑️ Descartar todos',()=>{if(confirm('Descartar os '+i.qtd+'?'))mudar(o=>tirar(o,chave(i),i.qtd))});
  if(mestre){const m=b('+1',()=>mudar(o=>somar(o,um(i))));m.disabled=ocupados(p)>=ESPACOS}
  const dar_=el('select'),v0=el('option','🤝 Dar 1 para…');v0.value='';dar_.append(v0);
  for(const o of E.personagens.filter(o=>o.id!==p.id&&o.dono)){const op=el('option',o.nome);op.value=o.id;dar_.append(op)}
  dar_.onchange=()=>{const alvo=E.personagens.find(o=>o.id===dar_.value);dar_.blur();if(alvo)enviarItem(p,i,alvo)};
  q.append(el('div',i.icone,'grande'),el('h2',i.nome+' ×'+i.qtd),linha(i.desc||''),
    linha(i.tipo==='comum'?'Item comum':'Cura '+i.valor+(i.tipo==='vida'?' de vida':' de sanidade')),acoes,dar_,botao('Fechar',fechar));
  fundoJ.append(q);document.body.append(fundoJ);
}

const SLOTS=[['arma','⚔️ Arma'],['armadura','🛡️ Armadura'],['amuleto','📿 Amuleto']];
function bolsa(){
  if(gaveta.hidden)return $('janela')?.remove();
  const meus=E.personagens.filter(podeEditar);
  if(!meus.some(p=>p.id===quem))quem=meus[0]?.id;
  const p=meus.find(o=>o.id===quem),escolha=el('select');
  for(const o of meus){const op=el('option',o.nome);op.value=o.id;escolha.append(op)}
  escolha.value=quem;escolha.onchange=()=>{quem=escolha.value;aberto=null;escolha.blur();bolsa()};
  const abas=el('div','','bar');
  abas.append(botao('Inventário',()=>{aba='bolsa';bolsa()},aba==='bolsa'),botao('Barraquinhas',()=>{aba='loja';aberto=null;bolsa()},aba==='loja'));
  gaveta.replaceChildren(botao('✖ Fechar',()=>{gaveta.hidden=true;$('janela')?.remove()}),escolha,abas);
  if(!p)return gaveta.append(linha('Crie um personagem primeiro.'));
  gaveta.append(el('h2','🪙 '+(p.ouro||0)+' moedas'));
  if(aba==='bolsa'){
    for(const [id,v] of Object.entries(entregas).filter(([,v])=>v.pid===p.id))
      gaveta.append(carta(linha('🤝 '+v.nome+' quer te dar '+v.item.icone+' '+v.item.nome),
        botao('Aceitar',()=>receber('entregas/'+id,p.id)),
        botao('Recusar',async()=>{try{const r=await resgatar('entregas/'+id);
          if(r)await push(banco('entregas'),{de:eu(),para:r.de,pid:r.origem,origem:p.id,nome:p.nome+' (devolução)',item:r.item})}catch(e){erro(e)}})));
    const equip=el('div','','equip');
    for(const [slot,nome] of SLOTS){const i=p.equip?.[slot],n=botao(i?i.icone+' '+i.nome:nome,()=>{
      if(ocupados(p)>=ESPACOS)return $('msg').textContent='A bolsa está cheia.';
      mudar(o=>{somar(o,o.equip[slot]);delete o.equip[slot]})});n.disabled=!i;n.title=i?'Toque para tirar':nome;equip.append(n)}
    const grade=el('div');grade.id='vagas';
    for(const i of p.itens||[]){const n=botao(i.icone,()=>{aberto=chave(i);janela(p)});n.className=i.tipo;n.title=i.nome;
      if(i.qtd>1)n.append(el('small','×'+i.qtd));grade.append(n)}
    for(let n=(p.itens||[]).length;n<ESPACOS;n++){const v=el('button');v.disabled=true;grade.append(v)}
    gaveta.append(equip,linha(ocupados(p)+' de '+ESPACOS+' espaços usados'),grade);
    for(const [id,v] of Object.entries(chao).filter(([,v])=>perto(v,p)))
      gaveta.append(botao('🎁 Pegar '+v.item.icone+' '+v.item.nome,()=>receber('chao/'+id,p.id)));
    if(mestre){
      const dando=el('select'),vazio=el('option','+ Dar um item…');dando.append(vazio);
      for(const [id,i] of Object.entries(loja.itens)){const o=el('option',i.icone+' '+i.nome);o.value=id;dando.append(o)}
      dando.onchange=()=>{const id=dando.value;dando.blur();mudar(o=>dar(o,id))};
      const d=el('details');d.append(el('summary','⚙️ Ajustes do mestre'),dando,
        campo('Moedas',p.ouro||0,v=>mudar(o=>o.ouro=Math.max(0,v))),campo('Vida máx.',p.vidaMax||Math.max(20,p.vida),v=>mudar(o=>o.vidaMax=v)),
        campo('San. máx.',p.sanidadeMax||Math.max(20,p.sanidade),v=>mudar(o=>o.sanidadeMax=v)));
      gaveta.append(d);
    }
  }else{
    const abertas=Object.values(loja.barracas).filter(b=>b.aberta);
    if(!abertas.length)gaveta.append(linha('Nenhuma barraquinha aberta.'));
    for(const b of abertas){
      gaveta.append(el('h2','🏪 '+b.nome));
      for(const id of Object.keys(b.itens||{})){const i=loja.itens[id];if(!i)continue;
        const cheia=ocupados(p)>=ESPACOS,comprar=botao(cheia?'Bolsa cheia':'Comprar por '+i.preco+' 🪙',()=>mudar(o=>{if((o.ouro||0)<i.preco||ocupados(o)>=ESPACOS)return;o.ouro-=i.preco;dar(o,id)}));
        comprar.disabled=cheia||(p.ouro||0)<i.preco;
        gaveta.append(carta(linha(i.icone+' '+i.nome+(i.tipo==='comum'?'':' (cura '+i.valor+')')),linha(i.desc||''),comprar))}
    }
  }
  janela(p);
}

const desenharAntes=desenhar;
desenhar=()=>{
  desenharAntes();
  for(const b of Object.values(loja.barracas)){
    if(b.x===undefined||(!mestre&&(!b.aberta||E.nevoa[b.y]?.[b.x]==='1')))continue;
    x.globalAlpha=b.aberta?1:.5;x.font='30px system-ui';x.textAlign='center';x.fillText('🏪',b.x*S+20,b.y*S+31);x.globalAlpha=1;x.font='bold 14px system-ui';
  }
};
const desenharLoja=desenhar;
desenhar=()=>{desenharLoja();x.font='26px system-ui';x.textAlign='center';
  for(const v of Object.values(chao))if(mestre||E.nevoa[v.y]?.[v.x]!=='1')x.fillText('🎁',v.x*S+30,v.y*S+38);
  x.font='bold 14px system-ui'};
const cliqueAntes=c.onclick;
c.onclick=e=>{
  const[i,j]=casa(e);
  if(colocando&&mestre){const b=loja.barracas[colocando];colocando=null;if(b){b.x=i;b.y=j;return gravar()}}
  if(!mestre&&Object.values(loja.barracas).some(b=>b.aberta&&b.x===i&&b.y===j&&E.nevoa[j]?.[i]!=='1')){aba='loja';gaveta.hidden=false;return bolsa()}
  cliqueAntes(e);
};
const telaAntes=tela;
tela=()=>{
  telaAntes();
  const digitando=el=>el.contains(document.activeElement)&&/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)&&document.activeElement.type!=='checkbox';
  if(mestre&&!digitando(secao))mercadorias();
  if(!digitando(gaveta))bolsa();
};
onAuthStateChanged(getAuth(getApp()),u=>{
  botaoBolsa.hidden=!u;
  if(!u)return;
  onValue(banco('publico/loja'),s=>{loja={itens:{},barracas:{},...s.val()};tela()});
  onValue(banco('chao'),s=>{chao=s.val()||{};tela()},erro);
  onValue(banco('entregas'),s=>{entregas=s.val()||{};
    const n=Object.values(entregas).filter(v=>v.para===u.uid).length;botaoBolsa.textContent='🎒 Bolsa'+(n?' ('+n+')':'');tela()},erro);
});
