// Bolsa de moedas, inventário, mercadorias e barraquinhas
import {getApp} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {getAuth,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import {getDatabase,ref,set,onValue} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js';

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
#bolsa select,#bolsa input,#pLoja select{box-sizing:border-box;max-width:100%}`;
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

function bolsa(){
  if(gaveta.hidden)return;
  const meus=E.personagens.filter(podeEditar);
  if(!meus.some(p=>p.id===quem))quem=meus[0]?.id;
  const p=meus.find(o=>o.id===quem),escolha=el('select');
  for(const o of meus){const op=el('option',o.nome);op.value=o.id;escolha.append(op)}
  escolha.value=quem;escolha.onchange=()=>{quem=escolha.value;bolsa()};
  const abas=el('div','','bar');
  abas.append(botao('Inventário',()=>{aba='bolsa';bolsa()},aba==='bolsa'),botao('Barraquinhas',()=>{aba='loja';bolsa()},aba==='loja'));
  gaveta.replaceChildren(botao('✖ Fechar',()=>{gaveta.hidden=true}),escolha,abas);
  if(!p)return gaveta.append(linha('Crie um personagem primeiro.'));
  gaveta.append(el('h2','🪙 '+(p.ouro||0)+' moedas'));
  if(aba==='bolsa'){
    if(mestre){
      gaveta.append(campo('Moedas',p.ouro||0,v=>mudar(o=>o.ouro=Math.max(0,v))),campo('Vida máx.',p.vidaMax||Math.max(20,p.vida),v=>mudar(o=>o.vidaMax=v)),
        campo('San. máx.',p.sanidadeMax||Math.max(20,p.sanidade),v=>mudar(o=>o.sanidadeMax=v)));
      const dando=el('select'),vazio=el('option','+ Dar um item…');dando.append(vazio);
      for(const [id,i] of Object.entries(loja.itens)){const o=el('option',i.icone+' '+i.nome);o.value=id;dando.append(o)}
      dando.onchange=()=>{const id=dando.value;dando.blur();mudar(o=>dar(o,id))};gaveta.append(dando);
    }
    // cada unidade ocupa um espaço
    const unidades=(p.itens||[]).flatMap((i,k)=>Array(i.qtd).fill(k)),grade=el('div');grade.id='vagas';
    if(vaga>=unidades.length)vaga=null;
    for(let n=0;n<Math.max(ESPACOS,unidades.length);n++){
      const i=p.itens?.[unidades[n]],q=botao(i?i.icone:'',()=>{vaga=n;bolsa()},vaga===n);
      q.title=i?i.nome:'Espaço vazio';q.disabled=!i;grade.append(q)}
    gaveta.append(linha(unidades.length+' de '+ESPACOS+' espaços usados'),grade);
    const k=unidades[vaga],i=p.itens?.[k];
    if(i){const c=carta(linha(i.icone+' '+i.nome+(i.tipo==='comum'?'':' (cura '+i.valor+')')),linha(i.desc||''));
      if(i.tipo!=='comum')c.append(botao('Usar',()=>usar(k)));
      if(mestre){const mais=botao('+1',()=>mudar(o=>{if(ocupados(o)<ESPACOS)o.itens[k].qtd++}));mais.disabled=unidades.length>=ESPACOS;
        c.append(mais,botao('−1',()=>mudar(o=>o.itens[k].qtd--)),botao('Remover todos',()=>mudar(o=>o.itens[k].qtd=0)))}
      gaveta.append(c)}
  }else{
    const abertas=Object.values(loja.barracas).filter(b=>b.aberta);
    if(!abertas.length)gaveta.append(linha('Nenhuma barraquinha aberta.'));
    for(const b of abertas){
      gaveta.append(el('h2','🏪 '+b.nome));
      for(const id of Object.keys(b.itens||{})){const i=loja.itens[id];if(!i)continue;
        const comprar=botao('Comprar por '+i.preco+' 🪙',()=>mudar(o=>{if((o.ouro||0)<i.preco||ocupados(o)>=ESPACOS)return;o.ouro-=i.preco;dar(o,id)}));
        comprar.disabled=(p.ouro||0)<i.preco||ocupados(p)>=ESPACOS;
        if(ocupados(p)>=ESPACOS)comprar.textContent='Bolsa cheia';comprar.style.opacity=comprar.disabled?.45:1;
        gaveta.append(carta(linha(i.icone+' '+i.nome+(i.tipo==='comum'?'':' (cura '+i.valor+')')),linha(i.desc||''),comprar))}
    }
  }
}

const desenharAntes=desenhar;
desenhar=()=>{
  desenharAntes();
  for(const b of Object.values(loja.barracas)){
    if(b.x===undefined||(!mestre&&(!b.aberta||E.nevoa[b.y]?.[b.x]==='1')))continue;
    x.globalAlpha=b.aberta?1:.5;x.font='30px system-ui';x.textAlign='center';x.fillText('🏪',b.x*S+20,b.y*S+31);x.globalAlpha=1;x.font='bold 14px system-ui';
  }
};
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
  if(u)onValue(ref(getDatabase(getApp()),'publico/loja'),s=>{loja={itens:{},barracas:{},...s.val()};tela()});
});
