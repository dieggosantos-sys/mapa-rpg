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
  a: ['🌲 Floresta', '#2f8f3f'],
  w: ['💧 Água', '#2a7fd9'],
  m: ['🪨 Rochas', '#999999'],
  h: ['⛰️ Montanha', '#7a5a3a'],
  r: ['🏚️ Ruínas', '#b08d6a'],
  c: ['🏡 Cabana', '#d9822a'],
  p: ['🌉 Ponte', '#6b3f1f'],
  f: ['🔥 Fogueira', '#ff5522'],
  s: ['🪨 Caminho de pedras', '#b7a78d'],
  q: ['🪵 Cerca de madeira', '#82552e'],
  x: ['💎 Cristais mágicos', '#59d9e8'],
  t: ['🗼 Torre', '#81796d'],
  g: ['🌿 Arbustos', '#398b43'],
  l: ['🌋 Lava', '#f05b20'],
  e: ['🪜 Escadaria', '#a99b80'],
  o: ['🏛️ Colunas', '#c3b79f'],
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
        i: area.x1, j: area.y1, i2: area.x2, j2: area.y2,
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
  const chave = relevo.join('') + mascara.join('') + (corDe || '');

  if (chave !== chavePronta) {
    if (pronto) {
      const materiaisAntigos = new Set();
      const texturasAntigas = new Set();
      pronto.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        const lista = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
        for (const mat of lista) {
          if (materiaisAntigos.has(mat)) continue;
          materiaisAntigos.add(mat);
          for (const tx of [mat.map, mat.emissiveMap, mat.normalMap, mat.roughnessMap]) {
            if (tx && !texturasAntigas.has(tx)) { texturasAntigas.add(tx); tx.dispose(); }
          }
          mat.dispose();
        }
      });
    }
    chavePronta = chave;
    pronto = construir(THREE, visivel);
  }
  grupo.add(pronto);
};

function construir(THREE, visivel) {
  const tudo = new THREE.Group();
  tudo.userData.relevo3d = true;
  const texturas3d = new Map();

  const textura = (tipo) => {
    if (texturas3d.has(tipo)) return texturas3d.get(tipo);
    const cv = document.createElement('canvas');
    cv.width = cv.height = 512;
    const g = cv.getContext('2d');
    let seed = tipo.charCodeAt(0) * 183 + 947;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    if (tipo === 'folha') {
      const grad = g.createLinearGradient(0, 0, 512, 512);
      grad.addColorStop(0, '#9bbd55'); grad.addColorStop(.45, '#397a32'); grad.addColorStop(1, '#173e27');
      g.fillStyle = grad; g.fillRect(0, 0, 512, 512);
      for (let n = 0; n < 1800; n++) {
        const r = 2 + rnd() * 10;
        g.fillStyle = `rgba(${30 + (rnd() * 65 | 0)},${85 + (rnd() * 125 | 0)},${20 + (rnd() * 55 | 0)},${.28 + rnd() * .55})`;
        g.beginPath(); g.ellipse(rnd() * 512, rnd() * 512, r * 1.5, r, rnd() * 3, 0, Math.PI * 2); g.fill();
      }
    } else if (tipo === 'agua') {
      const grad = g.createLinearGradient(0, 0, 512, 512);
      grad.addColorStop(0, '#8bd8e1'); grad.addColorStop(.35, '#247da4'); grad.addColorStop(1, '#123c72');
      g.fillStyle = grad; g.fillRect(0, 0, 512, 512);
      for (let n = 0; n < 95; n++) {
        const y = rnd() * 512, x = rnd() * 512, w = 15 + rnd() * 100;
        g.strokeStyle = `rgba(210,245,255,${.08 + rnd() * .32})`;
        g.lineWidth = .6 + rnd() * 2.3; g.beginPath();
        g.moveTo(x, y); g.bezierCurveTo(x + w * .25, y - 4, x + w * .65, y + 4, x + w, y);
        g.stroke();
      }
    } else if (tipo === 'rocha') {
      g.fillStyle = '#6d6b65'; g.fillRect(0, 0, 512, 512);
      for (let y = 0; y < 512; y += 65) for (let x = 0; x < 512; x += 85) {
        const v = 85 + (rnd() * 75 | 0);
        g.fillStyle = `rgb(${v},${v - 3},${v - 10})`;
        g.fillRect(x + 2, y + 2, 80, 60);
        g.strokeStyle = '#353631'; g.lineWidth = 4; g.strokeRect(x + 2, y + 2, 80, 60);
        g.strokeStyle = 'rgba(235,228,208,.23)'; g.lineWidth = 1;
        g.beginPath(); g.moveTo(x + 7, y + 6); g.lineTo(x + 72, y + 6); g.stroke();
      }
      for (let n = 0; n < 800; n++) {
        g.fillStyle = `rgba(255,255,255,${rnd() * .08})`;
        g.fillRect(rnd() * 512, rnd() * 512, 1 + rnd() * 3, 1 + rnd() * 3);
      }
    } else if (tipo === 'madeira') {
      const grad = g.createLinearGradient(0, 0, 512, 0);
      grad.addColorStop(0, '#3a1d10'); grad.addColorStop(.5, '#946039'); grad.addColorStop(1, '#4b2815');
      g.fillStyle = grad; g.fillRect(0, 0, 512, 512);
      for (let x = 0; x < 512; x += 86) {
        g.strokeStyle = '#2a160d'; g.lineWidth = 4; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 512); g.stroke();
        for (let n = 0; n < 7; n++) {
          const xx = x + 10 + rnd() * 65;
          g.strokeStyle = `rgba(35,15,7,${.12 + rnd() * .25})`; g.lineWidth = 1 + rnd() * 2;
          g.beginPath(); g.moveTo(xx, 0);
          for (let y = 0; y <= 512; y += 32) g.lineTo(xx + Math.sin(y * .025 + n) * 5, y);
          g.stroke();
        }
      }
    } else if (tipo === 'telha') {
      g.fillStyle = '#693326'; g.fillRect(0, 0, 512, 512);
      for (let y = 0; y < 512; y += 42) for (let x = -(y % 2) * 32; x < 512; x += 64) {
        const v = 90 + (rnd() * 65 | 0);
        g.fillStyle = `rgb(${v + 65},${v - 18},${v - 30})`;
        g.beginPath(); g.roundRect(x + 2, y + 2, 60, 38, 8); g.fill();
        g.strokeStyle = '#3c211b'; g.lineWidth = 3; g.stroke();
        g.strokeStyle = 'rgba(255,220,170,.28)'; g.lineWidth = 2;
        g.beginPath(); g.moveTo(x + 8, y + 5); g.lineTo(x + 49, y + 5); g.stroke();
      }
    } else if (tipo === 'lava') {
      const grad = g.createLinearGradient(0, 0, 512, 512);
      grad.addColorStop(0, '#ffde58'); grad.addColorStop(.35, '#f65c12'); grad.addColorStop(1, '#57120a');
      g.fillStyle = grad; g.fillRect(0, 0, 512, 512);
      for (let n = 0; n < 90; n++) {
        g.strokeStyle = `rgba(255,${100 + (rnd() * 130 | 0)},30,${.18 + rnd() * .45})`;
        g.lineWidth = 2 + rnd() * 8; g.beginPath();
        const x = rnd() * 512, y = rnd() * 512;
        g.moveTo(x, y); g.lineTo(x + rnd() * 75 - 35, y + rnd() * 75 - 35); g.stroke();
      }
    } else {
      g.fillStyle = '#777'; g.fillRect(0, 0, 512, 512);
    }
    const tx = new THREE.CanvasTexture(cv);
    tx.colorSpace = THREE.SRGBColorSpace;
    tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
    tx.anisotropy = 4;
    texturas3d.set(tipo, tx);
    return tx;
  };

  const material = {
    bark: new THREE.MeshStandardMaterial({ map: textura('madeira'), color: '#9a673d', roughness: 1 }),
    leaves: new THREE.MeshStandardMaterial({ map: textura('folha'), roughness: .92 }),
    water: new THREE.MeshPhysicalMaterial({ map: textura('agua'), color: '#bcefff', roughness: .22, metalness: .08, transparent: true, opacity: .88, clearcoat: .7, clearcoatRoughness: .18, depthWrite: false }),
    rock: new THREE.MeshStandardMaterial({ map: textura('rocha'), roughness: .97 }),
    mountain: new THREE.MeshStandardMaterial({ map: textura('rocha'), roughness: 1 }),
    snow: new THREE.MeshStandardMaterial({ color: '#e8f3f5', roughness: .9 }),
    ruin: new THREE.MeshStandardMaterial({ map: textura('rocha'), color: '#b1a58d', roughness: 1 }),
    wood: new THREE.MeshStandardMaterial({ map: textura('madeira'), roughness: .86 }),
    roof: new THREE.MeshStandardMaterial({ map: textura('telha'), roughness: .88 }),
    path: new THREE.MeshStandardMaterial({ map: textura('rocha'), color: '#bdb19a', roughness: 1 }),
    fence: new THREE.MeshStandardMaterial({ map: textura('madeira'), color: '#a87948', roughness: .95 }),
    crystal: new THREE.MeshPhysicalMaterial({ color: '#79eafa', emissive: '#147a9a', emissiveIntensity: .7, metalness: .28, roughness: .16, transmission: .22, transparent: true, opacity: .92 }),
    bush: new THREE.MeshStandardMaterial({ map: textura('folha'), color: '#82bd53', roughness: 1 }),
    lava: new THREE.MeshStandardMaterial({ map: textura('lava'), emissive: '#ff4b08', emissiveMap: textura('lava'), emissiveIntensity: 1.35, roughness: .35 }),
    column: new THREE.MeshStandardMaterial({ map: textura('rocha'), color: '#d0c4ad', roughness: .9 }),
    metal: new THREE.MeshStandardMaterial({ color: '#665f50', metalness: .72, roughness: .36 }),
    dark: new THREE.MeshStandardMaterial({ color: '#241914', roughness: .9 }),
    fire: new THREE.MeshStandardMaterial({ color: '#ff9a20', emissive: '#ff4a00', emissiveIntensity: 2.8, roughness: .3 }),
  };

  let paiPeca = tudo;
  const peca = (forma, mat, x3, y3, z3, options = {}) => {
    const malha = new THREE.Mesh(forma, mat);
    malha.position.set(x3, y3, z3);
    if (options.rotation) malha.rotation.set(...options.rotation);
    if (options.scale) malha.scale.set(...options.scale);
    malha.castShadow = options.castShadow !== false;
    malha.receiveShadow = true;
    paiPeca.add(malha);
    return malha;
  };
  const comSelecao = (o, categoria, construirItem) => {
    const anterior = paiPeca;
    const bloco = new THREE.Group();
    bloco.userData.selecao = {
      key: `relevo-estrutura:${categoria}:${o.i}:${o.j}:${o.i2}:${o.j2}`,
      tipo: 'estrutura', categoria, nome: categoria,
      i: Math.floor(o.i / 2), j: Math.floor(o.j / 2),
    };
    paiPeca.add(bloco);
    paiPeca = bloco;
    try { construirItem(); } finally { paiPeca = anterior; }
  };

  // Geometrias compartilhadas em lotes para manter o desempenho em mapas grandes.
  const lotes = {};
  const nomesRelevo = {
    tronco: 'Floresta', copa: 'Floresta', copaBaixa: 'Floresta', agua: 'Água',
    pedra: 'Rochas', monte: 'Montanha', neve: 'Montanha', ruina: 'Ruínas',
    caminho: 'Caminho de pedras', cercaPoste: 'Cerca', cercaX: 'Cerca', cercaZ: 'Cerca',
    cristal: 'Cristais mágicos', arbusto: 'Arbustos', lava: 'Lava', degrau: 'Escadaria',
    coluna: 'Colunas', colunaBase: 'Colunas', colunaTopo: 'Colunas',
  };
  const lote = (nome, x3, y3, z3, escala, cor = '#ffffff', rotacao = [0, 0, 0]) => {
    const i = Math.max(0, Math.min(COL - 1, Math.round((x3 + W / 2) * 2 - 0.5)));
    const j = Math.max(0, Math.min(LIN - 1, Math.round((z3 + H / 2) * 2 - 0.5)));
    const selecao = { key: `relevo:${i}:${j}`, tipo: 'relevo', categoria: nomesRelevo[nome] || 'Relevo', nome: nomesRelevo[nome] || 'Relevo', i: Math.floor(i / 2), j: Math.floor(j / 2), relevoI: i, relevoJ: j };
    (lotes[nome] ??= []).push({ x3, y3, z3, escala, cor, rotacao, selecao });
  };
  const FORMAS = {
    tronco: () => new THREE.CylinderGeometry(.055, .105, .72, 7),
    copa: () => new THREE.ConeGeometry(.46, .82, 8),
    copaBaixa: () => new THREE.ConeGeometry(.55, .72, 8),
    copaRedonda: () => new THREE.IcosahedronGeometry(.34, 1),
    agua: () => { const g = new THREE.PlaneGeometry(.5, .5); g.rotateX(-Math.PI / 2); return g; },
    pedra: () => new THREE.DodecahedronGeometry(.25, 1),
    monte: () => new THREE.ConeGeometry(.58, 1.35, 7),
    neve: () => new THREE.ConeGeometry(.32, .46, 7),
    ruina: () => new THREE.BoxGeometry(.5, 1, .5),
    caminho: () => new THREE.DodecahedronGeometry(.25, 0),
    cercaPoste: () => new THREE.BoxGeometry(.09, .68, .09),
    cercaX: () => new THREE.BoxGeometry(.5, .075, .075),
    cercaZ: () => new THREE.BoxGeometry(.075, .075, .5),
    cristal: () => new THREE.OctahedronGeometry(.22, 0),
    arbusto: () => new THREE.IcosahedronGeometry(.25, 1),
    lava: () => { const g = new THREE.PlaneGeometry(.5, .5); g.rotateX(-Math.PI / 2); return g; },
    degrau: () => new THREE.BoxGeometry(.48, .12, .14),
    coluna: () => new THREE.CylinderGeometry(.13, .17, .85, 9),
    colunaBase: () => new THREE.CylinderGeometry(.22, .22, .12, 9),
    colunaTopo: () => new THREE.CylinderGeometry(.2, .16, .13, 9),
  };

  for (let j = 0; j < LIN; j++) {
    for (let i = 0; i < COL; i++) {
      const tipo = relevo[j][i];
      if (tipo === '.' || !visivel(i, j)) continue;
      const x3 = (i + .5) / 2 - W / 2 + (sorte(i, j) - .5) * .07;
      const z3 = (j + .5) / 2 - H / 2 + (sorte(i, j, 2) - .5) * .07;
      const tam = .82 + sorte(i, j, 3) * .42;

      if (tipo === 'a') {
        lote('tronco', x3, .37 * tam, z3, [tam, tam, tam], '#ffffff');
        lote('copaBaixa', x3, .62 * tam, z3, [tam, tam, tam], cores[j]?.[i] || '#397b36');
        lote('copa', x3, .98 * tam, z3, [.88 * tam, .82 * tam, .88 * tam], cores[j]?.[i] || '#4e913b');
        if (sorte(i, j, 9) > .45) lote('copa', x3 + .1, 1.23 * tam, z3 - .05, [.58 * tam, .65 * tam, .58 * tam], '#6b9b45');
      }
      if (tipo === 'w') lote('agua', (i + .5) / 2 - W / 2, .025, (j + .5) / 2 - H / 2, [1, 1, 1], '#ffffff');
      if (tipo === 'm') {
        lote('pedra', x3, .16 * tam, z3, [tam, tam * .72, tam * .85], '#ffffff', [sorte(i,j,4), sorte(i,j,5), sorte(i,j,6)]);
        if (sorte(i, j, 8) > .7) lote('pedra', x3 + .13, .12, z3 - .12, [.45, .42, .48], '#a8a69d');
      }
      if (tipo === 'h') {
        const tom = sorte(i, j, 4) > .5 ? '#82796c' : '#6c6256';
        lote('monte', x3, .66 * tam, z3, [tam, tam, tam], tom, [0, sorte(i,j,5) * .3, 0]);
        if (sorte(i, j, 7) > .58) lote('neve', x3, 1.1 * tam, z3, [.58 * tam, .62 * tam, .58 * tam], '#ffffff');
      }
      if (tipo === 'r') {
        const alto = .35 + sorte(i, j, 5) * .95;
        lote('ruina', x3, alto / 2, z3, [sorte(i, j, 6) > .5 ? .92 : .36, alto, sorte(i, j, 6) > .5 ? .36 : .92], '#ffffff', [0, sorte(i,j,7) * .12, 0]);
      }
      if (tipo === 's') {
        lote('caminho', x3, .055, z3, [.88 + sorte(i,j,5)*.12, .22, .78 + sorte(i,j,6)*.2], '#ffffff', [sorte(i,j,7)*.2, sorte(i,j,8), 0]);
      }
      if (tipo === 'q') {
        lote('cercaPoste', x3, .34, z3, [1, 1, 1], '#ffffff');
        const vizinhoX = relevo[j]?.[i - 1] === 'q' || relevo[j]?.[i + 1] === 'q';
        const vizinhoZ = relevo[j - 1]?.[i] === 'q' || relevo[j + 1]?.[i] === 'q';
        if (vizinhoX) {
          lote('cercaX', x3, .28, z3, [1, 1, 1], '#ffffff');
          lote('cercaX', x3, .53, z3, [1, 1, 1], '#ffffff');
        }
        if (vizinhoZ) {
          lote('cercaZ', x3, .28, z3, [1, 1, 1], '#ffffff');
          lote('cercaZ', x3, .53, z3, [1, 1, 1], '#ffffff');
        }
      }
      if (tipo === 'x') {
        lote('cristal', x3, .34, z3, [.8, 1.65, .8], '#ffffff', [.08, sorte(i,j,4), .08]);
        if (sorte(i,j,6) > .35) lote('cristal', x3 + .16, .22, z3 - .12, [.45, .98, .45], '#79dff2', [.1, sorte(i,j,8), -.18]);
      }
      if (tipo === 'g') {
        lote('arbusto', x3, .18, z3, [1.05, .72, 1.05], cores[j]?.[i] || '#4b9341');
        lote('arbusto', x3 + .12, .22, z3 + .1, [.62, .62, .62], '#80ad4f');
      }
      if (tipo === 'l') lote('lava', (i + .5) / 2 - W / 2, .035, (j + .5) / 2 - H / 2, [1, 1, 1], '#ffffff');
      if (tipo === 'e') {
        for (let n = 0; n < 4; n++)
          lote('degrau', x3, .08 + n * .13, z3 - .18 + n * .12, [1, 1, 1], '#ffffff');
      }
      if (tipo === 'o') {
        lote('colunaBase', x3, .07, z3, [1, 1, 1], '#ffffff');
        lote('coluna', x3, .51, z3, [1, 1, 1], '#ffffff');
        lote('colunaTopo', x3, .98, z3, [1, 1, 1], '#ffffff');
      }
    }
  }

  const molde = new THREE.Object3D();
  const configLotes = {
    tronco: ['tronco', material.bark],
    copa: ['copa', material.leaves],
    copaBaixa: ['copaBaixa', material.leaves],
    agua: ['agua', material.water],
    pedra: ['pedra', material.rock],
    monte: ['monte', material.mountain],
    neve: ['neve', material.snow],
    ruina: ['ruina', material.ruin],
    caminho: ['caminho', material.path],
    cercaPoste: ['cercaPoste', material.fence],
    cercaX: ['cercaX', material.fence],
    cercaZ: ['cercaZ', material.fence],
    cristal: ['cristal', material.crystal],
    arbusto: ['arbusto', material.bush],
    lava: ['lava', material.lava],
    degrau: ['degrau', material.column],
    coluna: ['coluna', material.column],
    colunaBase: ['colunaBase', material.column],
    colunaTopo: ['colunaTopo', material.column],
  };
  for (const [nome, lista] of Object.entries(lotes)) {
    const [forma, mat] = configLotes[nome];
    const malhas = new THREE.InstancedMesh(FORMAS[forma](), mat, lista.length);
    malhas.userData.mapaInstancias = lista.map((o) => o.selecao);
    malhas.castShadow = true;
    malhas.receiveShadow = true;
    lista.forEach((o, k) => {
      molde.position.set(o.x3, o.y3, o.z3);
      molde.rotation.set(...o.rotacao);
      molde.scale.set(...o.escala);
      molde.updateMatrix();
      malhas.setMatrixAt(k, molde.matrix);
      if (o.cor) malhas.setColorAt(k, new THREE.Color(o.cor));
    });
    malhas.instanceMatrix.needsUpdate = true;
    if (malhas.instanceColor) malhas.instanceColor.needsUpdate = true;
    malhas.computeBoundingSphere();
    tudo.add(malhas);
  }

  // Cabana: fundação, paredes texturizadas, telhado inclinado, porta e janelas.
  for (const o of regioes('c', visivel)) comSelecao(o, 'Cabana', () => {
    const largura = Math.max(.8, o.largura * .88);
    const fundo = Math.max(.8, o.fundo * .88);
    peca(new THREE.BoxGeometry(largura * 1.05, .16, fundo * 1.05), material.column, o.x, .08, o.z);
    peca(new THREE.BoxGeometry(largura * .86, .76, fundo * .86), material.wood, o.x, .53, o.z);
    const porta = peca(new THREE.BoxGeometry(Math.min(.28, largura * .24), .5, .055), material.dark, o.x, .34, o.z + fundo * .435);
    porta.castShadow = false;
    for (const lado of [-1, 1]) {
      const janela = peca(new THREE.BoxGeometry(.2, .2, .035), material.dark, o.x + lado * largura * .25, .65, o.z + fundo * .44);
      janela.castShadow = false;
      peca(new THREE.BoxGeometry(.23, .035, .05), material.column, janela.position.x, .65, janela.position.z + .02);
    }
    const telha = peca(new THREE.BoxGeometry(largura * .57, .13, fundo * 1.02), material.roof, o.x - largura * .22, 1.05, o.z);
    telha.rotation.z = -.48;
    const telha2 = peca(new THREE.BoxGeometry(largura * .57, .13, fundo * 1.02), material.roof, o.x + largura * .22, 1.05, o.z);
    telha2.rotation.z = .48;
    peca(new THREE.BoxGeometry(.12, .62, .12), material.wood, o.x - largura * .38, .57, o.z - fundo * .38);
    peca(new THREE.BoxGeometry(.12, .62, .12), material.wood, o.x + largura * .38, .57, o.z - fundo * .38);
  });

  // Ponte: tábuas individuais, vigas estruturais, postes e corrimãos dos dois lados.
  for (const o of regioes('p', visivel)) comSelecao(o, 'Ponte', () => {
    const horizontal = o.largura >= o.fundo;
    const comprimento = Math.max(.6, horizontal ? o.largura : o.fundo);
    const largura = Math.max(.5, horizontal ? o.fundo : o.largura);
    peca(new THREE.BoxGeometry(horizontal ? comprimento : .16, .16, horizontal ? .16 : comprimento), material.wood, o.x, .2, o.z);
    const n = Math.max(3, Math.floor(comprimento / .16));
    for (let k = 0; k < n; k++) {
      const desloc = -comprimento / 2 + (k + .5) * comprimento / n;
      peca(
        new THREE.BoxGeometry(horizontal ? comprimento / n * .92 : largura * .88, .075, horizontal ? largura * .88 : comprimento / n * .92),
        material.fence,
        o.x + (horizontal ? desloc : 0), .31,
        o.z + (horizontal ? 0 : desloc),
      );
    }
    const postes = Math.max(2, Math.ceil(comprimento / .72));
    for (const lado of [-1, 1]) {
      for (let k = 0; k <= postes; k++) {
        const desloc = -comprimento / 2 + (k / postes) * comprimento;
        const px = o.x + (horizontal ? desloc : lado * largura * .43);
        const pz = o.z + (horizontal ? lado * largura * .43 : desloc);
        peca(new THREE.BoxGeometry(.09, .62, .09), material.wood, px, .53, pz);
      }
      const guarda = new THREE.BoxGeometry(horizontal ? comprimento : .085, .075, horizontal ? .085 : comprimento);
      peca(guarda, material.wood, o.x, .76, o.z + (horizontal ? lado * largura * .43 : 0));
      if (!horizontal) paiPeca.children[paiPeca.children.length - 1].position.x = o.x + lado * largura * .43;
      const guardaBaixa = new THREE.BoxGeometry(horizontal ? comprimento : .07, .065, horizontal ? .07 : comprimento);
      peca(guardaBaixa, material.wood, o.x, .49, o.z + (horizontal ? lado * largura * .43 : 0));
      if (!horizontal) paiPeca.children[paiPeca.children.length - 1].position.x = o.x + lado * largura * .43;
    }
  });

  // Torres: base de pedra, corpo alto, ameias, telhado e entrada escura.
  for (const o of regioes('t', visivel)) comSelecao(o, 'Torre', () => {
    const raio = Math.max(.28, Math.min(o.largura, o.fundo) * .34);
    peca(new THREE.CylinderGeometry(raio * 1.18, raio * 1.28, .22, 10), material.column, o.x, .11, o.z);
    peca(new THREE.CylinderGeometry(raio, raio * 1.08, 2.0, 10), material.ruin, o.x, 1.2, o.z);
    peca(new THREE.ConeGeometry(raio * 1.18, .72, 8), material.roof, o.x, 2.55, o.z);
    for (let n = 0; n < 8; n++) {
      const a = n * Math.PI / 4;
      peca(new THREE.BoxGeometry(.13, .24, .13), material.column, o.x + Math.cos(a) * raio * .92, 2.24, o.z + Math.sin(a) * raio * .92);
    }
    peca(new THREE.BoxGeometry(.18, .62, .045), material.dark, o.x, .43, o.z + raio * 1.01, { castShadow: false });
  });

  // Fogueiras com lenha, pedras ao redor, chama emissiva e luz local.
  for (const o of regioes('f', visivel)) comSelecao(o, 'Fogueira', () => {
    for (let n = 0; n < 8; n++) {
      const a = n * Math.PI / 4;
      peca(new THREE.DodecahedronGeometry(.1, 0), material.rock, o.x + Math.cos(a) * .33, .1, o.z + Math.sin(a) * .33, { scale: [1.2, .75, 1.2] });
    }
    const lenha = peca(new THREE.CylinderGeometry(.055, .055, .62, 7), material.wood, o.x, .16, o.z);
    lenha.rotation.z = Math.PI / 2;
    const lenha2 = peca(new THREE.CylinderGeometry(.055, .055, .62, 7), material.wood, o.x, .19, o.z);
    lenha2.rotation.x = Math.PI / 2;
    const chama = peca(new THREE.ConeGeometry(.22, .72, 7), material.fire, o.x, .55, o.z);
    chama.rotation.z = .08;
    const brilho = new THREE.PointLight('#ff8a2a', 2.2, 4.5);
    brilho.position.set(o.x, .8, o.z);
    paiPeca.add(brilho);
  });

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
