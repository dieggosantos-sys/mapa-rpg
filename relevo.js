// ───── Relevo: escaneia a imagem do mapa e levanta o cenário em 3D ─────
import { getApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {
  getAuth,
  onAuthStateChanged,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import {
  getDatabase,
  ref,
  set,
  onValue,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js';

// o relevo tem o dobro da resolução da grade do jogo
const COL = W * 2;
const LIN = H * 2;
const PINCEIS = {
  a: ['🌳 Árvores', '#2f8f3f'],
  w: ['💧 Água', '#2a7fd9'],
  m: ['🪨 Pedras', '#999999'],
  h: ['⛰️ Montanha', '#7a5a3a'],
  r: ['🏚️ Ruínas', '#b08d6a'],
  c: ['🛖 Cabana', '#d9822a'],
  p: ['🌉 Ponte', '#6b3f1f'],
  f: ['🔥 Fogueira', '#ff5522'],
  '.': ['🧽 Apagar', '#000000'],
};

let relevo = vazio();
let cores = []; // cor média da imagem em cada quadradinho
let pintando = false;

function vazio() {
  return Array(LIN).fill('.'.repeat(COL));
}

const banco = () => ref(getDatabase(getApp()), 'publico/relevo');
const avisar = (texto) => ($('msg').textContent = texto);

function guardar() {
  set(banco(), relevo.join('|')).catch((e) => avisar('Não salvou o relevo: ' + e.code));
}

function trocar(i, j, letra) {
  relevo[j] = relevo[j].slice(0, i) + letra + relevo[j].slice(i + 1);
}

// ───── Escaneamento por cores ─────
function reduzir(imagem, largura, altura) {
  // diminui pela metade várias vezes para não criar ruído
  let atual = imagem;
  let l = imagem.naturalWidth;
  let a = imagem.naturalHeight;
  do {
    l = Math.max(largura, Math.floor(l / 2));
    a = Math.max(altura, Math.floor(a / 2));
    const tela_ = document.createElement('canvas');
    tela_.width = l;
    tela_.height = a;
    tela_.getContext('2d').drawImage(atual, 0, 0, l, a);
    atual = tela_;
  } while (l > largura || a > altura);
  return atual.getContext('2d').getImageData(0, 0, largura, altura).data;
}

function lerQuadro(dados, i, j, n) {
  const soma = { r: 0, g: 0, b: 0, agua: 0, rocha: 0, verde: 0, textura: 0 };
  const largura = COL * n;
  const brilho = (p) => (dados[p] + dados[p + 1] + dados[p + 2]) / 3;

  for (let y = j * n; y < (j + 1) * n; y++) {
    for (let xi = i * n; xi < (i + 1) * n; xi++) {
      const p = (y * largura + xi) * 4;
      const [r, g, b] = [dados[p], dados[p + 1], dados[p + 2]];
      const luz = brilho(p);
      const agua = b > r + 25 && b > g * 0.92;
      const vivo = Math.max(r, g, b) - Math.min(r, g, b);
      soma.r += r;
      soma.g += g;
      soma.b += b;
      soma.agua += agua;
      soma.rocha += vivo < 28 && luz > 70 && luz < 190;
      soma.verde += !agua && g > r * 1.18 && g > b * 1.08;
      if (xi) soma.textura += Math.abs(luz - brilho(p - 4));
      if (y) soma.textura += Math.abs(luz - brilho(p - largura * 4));
    }
  }
  for (const k in soma) soma[k] /= n * n;
  return soma;
}

function analisar() {
  const n = 12;
  const dados = reduzir(fundo, COL * n, LIN * n);
  return Array.from({ length: LIN }, (_, j) =>
    Array.from({ length: COL }, (_, i) => lerQuadro(dados, i, j, n)),
  );
}

function escanear(automatico) {
  if (!temFundo) return avisar('Envie primeiro a imagem do mapa.');
  if (automatico !== true && !confirm('Escanear a imagem? O relevo atual será substituído.'))
    return;

  const quadros = analisar();
  relevo = quadros.map((linha_) =>
    linha_
      .map((q) => {
        if (q.agua > 0.5) return 'w';
        if (q.rocha > 0.45) return 'm';
        return q.verde > 0.72 && q.textura < 11 ? 'a' : '.';
      })
      .join(''),
  );
  lerCores(quadros);
  guardar();
  tela();
  avisar('Imagem escaneada. Corrija com os pincéis e toque em 🧊.');
}

function lerCores(quadros) {
  cores = quadros.map((linha_) => linha_.map((q) => `rgb(${q.r | 0},${q.g | 0},${q.b | 0})`));
}

// imagem nova num cenário sem relevo: escaneia sozinho
let carregado = false;
let imagemVista = '';
function escanearSozinho() {
  if (!mestre || !carregado || !temFundo || fundo.src === imagemVista) return;
  imagemVista = fundo.src;
  // espera o cenário terminar de trocar antes de conferir
  setTimeout(() => {
    if (fundo.src === imagemVista && relevo.every((l) => !/[^.]/.test(l))) escanear(true);
  }, 1500);
}

// cada aparelho tira as cores da própria cópia da imagem
let corDe;
function atualizarCores() {
  if (!temFundo || corDe === fundo.src) return;
  corDe = fundo.src;
  lerCores(analisar());
}

// ───── Peças 3D ─────
const sorte = (i, j, k = 1) => Math.abs(Math.sin(i * 12.9 + j * 78.2 + k * 37.7) * 43758) % 1;

// junta quadradinhos vizinhos para virar uma construção só
function regioes(letra, visivel) {
  const vistos = new Set();
  const lista = [];
  for (let j = 0; j < LIN; j++) {
    for (let i = 0; i < COL; i++) {
      if (relevo[j][i] !== letra || vistos.has(j * COL + i) || !visivel(i, j)) continue;
      const fila = [[i, j]];
      const area = { x1: i, x2: i, y1: j, y2: j };
      vistos.add(j * COL + i);
      while (fila.length) {
        const [a, b] = fila.pop();
        area.x1 = Math.min(area.x1, a);
        area.x2 = Math.max(area.x2, a);
        area.y1 = Math.min(area.y1, b);
        area.y2 = Math.max(area.y2, b);
        for (const [c2, d] of [
          [a + 1, b],
          [a - 1, b],
          [a, b + 1],
          [a, b - 1],
        ]) {
          if (relevo[d]?.[c2] !== letra || vistos.has(d * COL + c2) || !visivel(c2, d)) continue;
          vistos.add(d * COL + c2);
          fila.push([c2, d]);
        }
      }
      lista.push({
        largura: (area.x2 - area.x1 + 1) / 2,
        fundo: (area.y2 - area.y1 + 1) / 2,
        x: (area.x1 + area.x2 + 1) / 4 - W / 2,
        z: (area.y1 + area.y2 + 1) / 4 - H / 2,
      });
    }
  }
  return lista;
}

let pronto, chavePronta;

window.relevo3d = (THREE, grupo, escondido) => {
  atualizarCores();
  const visivel = (i, j) => !escondido(i >> 1, j >> 1);
  const mascara = [];
  for (let j = 0; j < LIN; j += 2)
    for (let i = 0; i < COL; i += 2) mascara.push(visivel(i, j) ? 1 : 0);
  const chave = relevo.join('') + mascara.join('') + corDe?.length;

  if (chave !== chavePronta) {
    chavePronta = chave;
    pronto?.traverse((o) => {
      o.geometry?.dispose();
      o.material?.dispose();
    });
    pronto = construir(THREE, visivel);
  }
  grupo.add(pronto);
};

function construir(THREE, visivel) {
  const tudo = new THREE.Group();
  tudo.userData.relevo = true;
  const sol = new THREE.DirectionalLight('#fff1d0', 1.8);
  sol.position.set(-6, 12, -4);
  tudo.add(new THREE.HemisphereLight('#dfe8ff', '#3a2c1c', 1.6), sol);

  const pintura = (cor, extra) => new THREE.MeshLambertMaterial({ color: cor, ...extra });
  const peca = (forma, cor, x3, y3, z3) => {
    const malha = new THREE.Mesh(forma, pintura(cor));
    malha.position.set(x3, y3, z3);
    tudo.add(malha);
    return malha;
  };

  // muitas peças iguais são desenhadas de uma vez (mais leve no celular)
  const lotes = {};
  const lote = (nome, x3, y3, z3, escala, cor) =>
    (lotes[nome] ??= []).push({ x3, y3, z3, escala, cor });

  for (let j = 0; j < LIN; j++) {
    for (let i = 0; i < COL; i++) {
      const tipo = relevo[j][i];
      if (tipo === '.' || !visivel(i, j)) continue;
      const x3 = (i + 0.5) / 2 - W / 2 + (sorte(i, j) - 0.5) * 0.12;
      const z3 = (j + 0.5) / 2 - H / 2 + (sorte(i, j, 2) - 0.5) * 0.12;
      const tam = 0.8 + sorte(i, j, 3) * 0.5;

      if (tipo === 'a') {
        lote('tronco', x3, 0.18 * tam, z3, [1, tam, 1], '#4a3018');
        lote('copa', x3, 0.55 * tam, z3, [tam, tam * 1.1, tam], cores[j]?.[i] || '#35662f');
      }
      if (tipo === 'w')
        lote('agua', (i + 0.5) / 2 - W / 2, 0.02, (j + 0.5) / 2 - H / 2, [1, 1, 1], '#2f7fa8');
      if (tipo === 'm') lote('pedra', x3, 0.1 * tam, z3, [tam, tam * 0.7, tam], '#8d8a82');
      if (tipo === 'h')
        lote(
          'monte',
          x3,
          0.6 * tam,
          z3,
          [tam, tam, tam],
          sorte(i, j, 4) > 0.5 ? '#6f6254' : '#837564',
        );
      if (tipo === 'r') {
        const alto = 0.2 + sorte(i, j, 5) * 1.1;
        lote(
          'ruina',
          x3,
          alto / 2,
          z3,
          [sorte(i, j, 6) > 0.5 ? 1 : 0.35, alto, sorte(i, j, 6) > 0.5 ? 0.35 : 1],
          '#9a917f',
        );
      }
    }
  }

  const FORMAS = {
    tronco: () => new THREE.CylinderGeometry(0.05, 0.08, 0.36, 5),
    copa: () => new THREE.IcosahedronGeometry(0.34, 1),
    agua: () => new THREE.BoxGeometry(0.5, 0.02, 0.5),
    pedra: () => new THREE.DodecahedronGeometry(0.24),
    monte: () => new THREE.ConeGeometry(0.6, 1.3, 6),
    ruina: () => new THREE.BoxGeometry(0.5, 1, 0.5),
  };
  const molde = new THREE.Object3D();
  for (const [nome, lista] of Object.entries(lotes)) {
    const extra = nome === 'agua' ? { transparent: true, opacity: 0.55 } : { flatShading: true };
    const malhas = new THREE.InstancedMesh(FORMAS[nome](), pintura('#ffffff', extra), lista.length);
    lista.forEach((o, k) => {
      molde.position.set(o.x3, o.y3, o.z3);
      molde.scale.set(...o.escala);
      molde.updateMatrix();
      malhas.setMatrixAt(k, molde.matrix);
      malhas.setColorAt(k, new THREE.Color(o.cor));
    });
    tudo.add(malhas);
  }

  for (const o of regioes('c', visivel)) {
    peca(new THREE.BoxGeometry(o.largura * 0.85, 0.7, o.fundo * 0.85), '#9a6a3c', o.x, 0.35, o.z);
    const telhado = peca(new THREE.ConeGeometry(0.72, 0.7, 4), '#8a3b22', o.x, 1.05, o.z);
    telhado.geometry.rotateY(Math.PI / 4);
    telhado.scale.set(o.largura, 1, o.fundo);
  }

  for (const o of regioes('p', visivel)) {
    peca(new THREE.BoxGeometry(o.largura, 0.12, o.fundo), '#7a4f2a', o.x, 0.22, o.z);
    const deitada = o.largura >= o.fundo;
    for (const lado of [-0.5, 0.5]) {
      const grade = new THREE.BoxGeometry(deitada ? o.largura : 0.1, 0.1, deitada ? 0.1 : o.fundo);
      peca(
        grade,
        '#4d2f16',
        o.x + (deitada ? 0 : lado * o.largura),
        0.5,
        o.z + (deitada ? lado * o.fundo : 0),
      );
    }
  }

  for (const o of regioes('f', visivel)) {
    const chama = peca(new THREE.ConeGeometry(0.28, 0.75, 6), '#ff8a1e', o.x, 0.38, o.z);
    chama.material.emissive.set('#ff5a00');
    const brilho = new THREE.PointLight('#ff8a2a', 6, 6);
    brilho.position.set(o.x, 1, o.z);
    tudo.add(brilho);
  }
  return tudo;
}

// ───── Pré-visualização no mapa plano (só o mestre) ─────
const desenharAntes = desenhar;
desenhar = () => {
  desenharAntes();
  escanearSozinho();
  if (!mestre || !tool.startsWith('r_')) return;
  x.globalAlpha = 0.45;
  relevo.forEach((linha_, j) =>
    [...linha_].forEach((tipo, i) => {
      if (tipo === '.') return;
      x.fillStyle = PINCEIS[tipo][1];
      x.fillRect((i * S) / 2, (j * S) / 2, S / 2, S / 2);
    }),
  );
  x.globalAlpha = 1;
};

// ───── Pincel ─────
function pintar(e) {
  const [i, j] = casa(e);
  for (const a of [0, 1]) for (const b of [0, 1]) trocar(i * 2 + a, j * 2 + b, tool.slice(2));
  desenhar();
}

c.addEventListener('pointerdown', (e) => {
  if (!mestre || !tool.startsWith('r_')) return;
  pintando = true;
  pintar(e);
});
c.addEventListener('pointermove', (e) => pintando && pintar(e));
for (const tipo of ['pointerup', 'pointercancel']) {
  addEventListener(tipo, () => {
    if (pintando) guardar();
    pintando = false;
  });
}
const cliqueAntes = c.onclick;
c.onclick = (e) => {
  if (!tool.startsWith('r_')) cliqueAntes(e);
};

// ───── Aba do mestre ─────
const aba = botao('🗻 Relevo', () => {
  abaE = 'pRelevo';
  tool = 'mover';
  tela();
});
const secao = document.createElement('section');
aba.dataset.p = secao.id = 'pRelevo';
secao.hidden = true;
$('abasE').append(aba);
$('esq').append(secao);

function painelRelevo() {
  const titulo = document.createElement('h2');
  titulo.textContent = 'Relevo 3D';
  const pinceis = document.createElement('div');
  pinceis.className = 'bar';
  pinceis.append(
    ...Object.entries(PINCEIS).map(([letra, [nome]]) =>
      botao(
        nome,
        () => {
          tool = 'r_' + letra;
          tela();
        },
        tool === 'r_' + letra,
      ),
    ),
  );
  secao.replaceChildren(
    titulo,
    botao('🔍 Escanear a imagem', escanear),
    linha('Depois corrija ou complete com os pincéis:'),
    pinceis,
    botao('✋ Terminar pintura', () => {
      tool = 'mover';
      tela();
    }),
  );
}

const telaAntes = tela;
tela = () => {
  telaAntes();
  if (tool.startsWith('r_')) c.style.touchAction = 'none';
  if (mestre) painelRelevo();
};

onAuthStateChanged(getAuth(getApp()), (u) => {
  if (!u) return;
  onValue(
    banco(),
    (s) => {
      const linhas = (s.val() || '').split('|');
      relevo = linhas.length === LIN ? linhas.map((l) => l.padEnd(COL, '.')) : vazio();
      carregado = true;
      desenhar();
    },
    () => {},
  );
});
tela();
