// ───── Backup da campanha: salvar e restaurar ─────
import { getApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {
  getDatabase,
  ref,
  get,
  set,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js';

const NOS = ['publico', 'mestre', 'visiveis', 'personagens', 'fichas', 'aberturas', 'chao'];
const POR_ITEM = ['personagens', 'fichas', 'aberturas', 'chao']; // as regras liberam um item por vez

const banco = (caminho) => ref(getDatabase(getApp()), caminho);
const avisar = (texto) => ($('msg').textContent = texto);
const ler = async (no) => (await get(banco(no))).val();

// ───── Salvar ─────
async function baixar() {
  const dados = {};
  for (const no of NOS) dados[no] = await ler(no);
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([JSON.stringify(dados)], { type: 'application/json' }));
  link.download =
    'backup-mesa-' + new Date().toISOString().slice(0, 16).replace(':', 'h') + '.json';
  link.click();
}

// ───── Restaurar ─────
async function restaurar(arquivo) {
  const dados = JSON.parse(await arquivo.text());
  if (!dados.publico || !dados.personagens) throw new Error('arquivo não é um backup');
  if (!confirm('Substituir a mesa atual por este backup?')) return;
  await baixar(); // cópia de segurança do que está no ar
  for (const no of NOS) {
    if (no === 'chao' && !('chao' in dados)) continue;
    if (!POR_ITEM.includes(no)) {
      await set(banco(no), dados[no] ?? null);
      continue;
    }
    const atuais = Object.keys((await ler(no)) || {});
    // itens do chão não podem ser editados: apaga antes de recriar
    if (no === 'chao') for (const id of atuais) await set(banco(no + '/' + id), null);
    for (const id of new Set([...atuais, ...Object.keys(dados[no] || {})])) {
      await set(banco(no + '/' + id), dados[no]?.[id] ?? null);
    }
  }
  avisar('Backup restaurado!');
}

// ───── Aba do mestre ─────
const aba = botao('💾 Backup', () => {
  abaE = 'pBackup';
  tool = 'mover';
  tela();
});
const secao = document.createElement('section');
aba.dataset.p = secao.id = 'pBackup';
secao.hidden = true;

const titulo = document.createElement('h2');
titulo.textContent = 'Backup da campanha';
const arquivo = document.createElement('input');
arquivo.type = 'file';
arquivo.accept = '.json';
arquivo.onchange = () => {
  const f = arquivo.files[0];
  arquivo.value = '';
  if (f) restaurar(f).catch((e) => avisar('Não restaurou: ' + (e.code || e.message)));
};
const salvarTudo = botao('⬇️ Salvar backup', () =>
  baixar().catch((e) => avisar('Não salvou: ' + (e.code || e.message))),
);

secao.append(titulo, salvarTudo, linha('Restaurar de um arquivo:'), arquivo);
$('abasE').append(aba);
$('esq').append(secao);
