// Imagens de inimigos, chefes e NPCs
const tipoDe = (q) => q.nome.replace(/ \d+$/, '');
const mesmos = (q) => (q.npc ? E.inimigos.filter((o) => o.npc && tipoDe(o) === tipoDe(q)) : [q]);

const desenharBase = desenhar;
desenhar = () => {
  // NPC novo herda a imagem dos outros do mesmo tipo
  if (mestre)
    for (const q of E.inimigos)
      if (q.npc && !q.boneco) {
        const o = mesmos(q).find((o) => o.boneco);
        if (o) q.boneco = o.boneco;
      }
  const todos = E.inimigos;
  E.inimigos = todos.filter((q) => !q.boneco);
  try {
    desenharBase();
  } finally {
    E.inimigos = todos;
  }
  for (const q of todos) {
    if (!q.boneco || (!mestre && (!q.visivel || E.nevoa[q.y]?.[q.x] === '1'))) continue;
    const f = foto(q.boneco);
    if (!f) continue;
    const a = q.x * S + 20,
      b = q.y * S + 34,
      max = q.chefe ? 96 : 68,
      k = Math.min(max / f.naturalHeight, (max * 0.85) / f.naturalWidth),
      l = f.naturalWidth * k,
      h = f.naturalHeight * k;
    x.globalAlpha = q.vida ? (q.visivel ? 1 : 0.65) : 0.3;
    x.fillStyle = '#6e1418';
    x.strokeStyle = q.id === selI ? '#ffe36e' : '#9c7a3c';
    x.lineWidth = 3;
    x.beginPath();
    x.ellipse(a, b, q.chefe ? 22 : 16, 7, 0, 0, 7);
    x.fill();
    x.stroke();
    x.lineWidth = 1;
    x.drawImage(f, a - l / 2, b + 2 - h, l, h);
    x.globalAlpha = 1;
  }
};

async function enviarImagem(id, arq) {
  try {
    const b = await createImageBitmap(arq),
      k = Math.min(1, 180 / Math.max(b.width, b.height)),
      t = document.createElement('canvas');
    const w = (t.width = Math.max(1, Math.round(b.width * k))),
      h = (t.height = Math.max(1, Math.round(b.height * k))),
      g = t.getContext('2d');
    g.drawImage(b, 0, 0, w, h);
    semFundo(g, w, h);
    const q = E.inimigos.find((o) => o.id === id);
    if (!q) return;
    const img = t.toDataURL('image/webp', 0.8);
    for (const o of mesmos(q)) o.boneco = img;
    salvar();
    tela();
  } catch (e) {
    $('msg').textContent = 'Não consegui abrir essa imagem.';
  }
}
function controles(q) {
  const d = document.createElement('div'),
    l = document.createElement('label'),
    i = document.createElement('input');
  i.type = 'file';
  i.accept = 'image/*';
  i.onchange = () => {
    if (i.files[0]) enviarImagem(q.id, i.files[0]);
  };
  l.append(q.npc ? '🖼️ Imagem (vale para todos deste tipo) ' : '🖼️ Imagem ', i);
  d.append(l);
  if (q.boneco) {
    const b = botao('Tirar imagem', () => {
      for (const o of mesmos(q)) delete o.boneco;
      salvar();
      tela();
    });
    d.append(b);
  }
  return d;
}
const telaAntes = tela;
tela = () => {
  telaAntes();
  const chefes = E.inimigos.filter((q) => !q.npc),
    npcs = E.inimigos.filter((q) => q.npc);
  [...$('inimigos').children].forEach((c, k) => chefes[k] && c.append(controles(chefes[k])));
  [...$('npcs').children].slice(1).forEach((c, k) => npcs[k] && c.append(controles(npcs[k])));
};
tela();
