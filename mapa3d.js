// ───── Barra de ícones e visão 3D do mapa (carrega por último) ─────
import { getApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {
  getAuth,
  onAuthStateChanged,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import {
  getDatabase,
  ref,
  onValue,
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js';

const TRES = 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

let THREE, cena, camera, motor, chao, grupo;
let mundo = {};
let abertas = {};
let ligado = false;
let mudou = true;
const materiais = new Map();
const vista = { giro: 0, altura: 0.9, distancia: 18 };

// ───── Visual ─────
const css = document.createElement('style');
css.textContent = `
#icones {
  position: absolute; left: 6px; bottom: 6px; z-index: 5;
  display: flex; gap: 4px; padding: 4px;
  background: #120f0ce6; border: 1px solid #9c7a3c; border-radius: 12px;
}
#icones button { width: 40px; height: 40px; min-height: 40px; padding: 0; font-size: 20px }
#tres {
  position: absolute; inset: 0; z-index: 3;
  background: #0b0a09; touch-action: none; cursor: grab;
}
#tres[hidden] { display: none }
#tres canvas { display: block }`;
document.body.append(css);

// ───── Área do mapa ─────
let moldura = $('moldura');
if (!moldura) {
  moldura = document.createElement('div');
  moldura.style.position = 'relative';
  $('wrap').before(moldura);
  moldura.append($('wrap'));
}

const tela3d = document.createElement('div');
tela3d.id = 'tres';
tela3d.hidden = true;

const icones = document.createElement('div');
icones.id = 'icones';
moldura.append(tela3d, icones);

// ───── Barra de ícones ─────
function icone(simbolo, nome, acao) {
  const b = document.createElement('button');
  b.textContent = simbolo;
  b.title = nome;
  b.setAttribute('aria-label', nome);
  b.onclick = acao;
  icones.append(b);
  return b;
}

const botaoComTexto = (texto) =>
  [...document.querySelectorAll('button')].find((b) => b.textContent.includes(texto));

const botao3d = icone('🧊', 'Visão 3D', alternar);
icone('✋', 'Mover', () => {
  tool = 'mover';
  tela();
});
icone('📏', 'Régua', () => botaoComTexto('Régua')?.click());
icone('🎒', 'Bolsa', () => $('bolsaBotao')?.click());
icone('⛶', 'Tela cheia', () => botaoComTexto('ela cheia')?.click());

// ───── Ligar e desligar ─────
async function alternar() {
  if (!ligado && !motor) {
    try {
      await preparar();
    } catch (e) {
      console.error(e);
      $('msg').textContent = 'Este aparelho não conseguiu abrir o 3D.';
      return;
    }
  }

  ligado = !ligado;
  mudou = true;
  tela3d.hidden = !ligado;
  botao3d.classList.toggle('on', ligado);
  if (ligado) motor.setAnimationLoop(quadro);
  else motor.setAnimationLoop(null);
}

async function preparar() {
  THREE = await import(TRES);

  motor = new THREE.WebGLRenderer({ antialias: true });
  motor.setPixelRatio(Math.min(devicePixelRatio, 2));
  tela3d.append(motor.domElement);

  cena = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(45, 1, 0.1, 500);
  grupo = new THREE.Group();

  const textura = new THREE.CanvasTexture(c);
  textura.colorSpace = THREE.SRGBColorSpace;
  chao = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: textura }),
  );
  chao.rotation.x = -Math.PI / 2;

  cena.add(chao, grupo);
  vista.distancia = Math.max(W, H) * 1.1;
}

// ───── Miniaturas em pé ─────
function material(chave, imagem, simbolo) {
  const id = chave + '|' + (imagem || simbolo);
  if (materiais.has(id)) return materiais.get(id);

  const quadrado = document.createElement('canvas');
  quadrado.width = quadrado.height = 256;
  const g = quadrado.getContext('2d');
  const textura = new THREE.CanvasTexture(quadrado);
  textura.colorSpace = THREE.SRGBColorSpace;

  if (imagem) {
    const foto = new Image();
    foto.onload = () => {
      const k = Math.min(256 / foto.width, 256 / foto.height);
      const l = foto.width * k;
      const a = foto.height * k;
      g.drawImage(foto, (256 - l) / 2, 256 - a, l, a);
      textura.needsUpdate = true;
    };
    foto.src = imagem;
  } else {
    g.font = '200px system-ui';
    g.textAlign = 'center';
    g.textBaseline = 'bottom';
    g.fillText(simbolo, 128, 250);
  }

  const novo = new THREE.SpriteMaterial({
    map: textura,
    transparent: true,
    alphaTest: 0.1,
    depthTest: false, // a miniatura nunca fica escondida atrás das árvores
  });
  materiais.set(id, novo);
  return novo;
}

// o jogador não pode ver o que está na névoa ou no escuro
function escondido(i, j) {
  if (mestre) return false;
  if (E.nevoa[j]?.[i] === '1') return true;
  const cor = c.getContext('2d').getImageData(i * S + 2, j * S + 2, 1, 1).data;
  return cor.join() === '2,3,4,255';
}

const lugar = (i, j) => [i + 0.5 - W / 2, j + 0.5 - H / 2];

// ───── Montagem da cena ─────
function bloco(i, j, altura, cor) {
  const peca = new THREE.Mesh(
    new THREE.BoxGeometry(1, altura, 1),
    new THREE.MeshBasicMaterial({ color: cor }),
  );
  const borda = new THREE.LineSegments(
    new THREE.EdgesGeometry(peca.geometry),
    new THREE.LineBasicMaterial({ color: '#9c8f7c' }),
  );
  const [x3, z3] = lugar(i, j);
  peca.position.set(x3, altura / 2, z3);
  peca.add(borda);
  grupo.add(peca);
}

function montar() {
  mudou = false;
  chao.scale.set(W, H, 1);
  chao.material.map.needsUpdate = true;

  // o relevo tem o próprio cache: sai do grupo sem ser descartado
  grupo.children.filter((o) => o.userData.relevo).forEach((o) => grupo.remove(o));

  // libera a memória dos blocos antigos
  grupo.traverse((o) => {
    if (o.isSprite) return;
    o.geometry?.dispose();
    o.material?.dispose();
  });
  grupo.clear();
  window.relevo3d?.(THREE, grupo, escondido);

  for (const chave of Object.keys(mundo.paredes || {})) {
    const [i, j] = chave.split('_').map(Number);
    if (!escondido(i, j)) bloco(i, j, 1.2, '#4a433c');
  }

  for (const chave of Object.keys(mundo.portas || {})) {
    const [i, j] = chave.split('_').map(Number);
    if (!escondido(i, j)) bloco(i, j, abertas[chave] ? 0.08 : 1, '#6b3f1f');
  }

  const pecas = [
    ...E.personagens.map((p) => [p, p.boneco || p.img, '🧙', 1.3]),
    ...E.inimigos
      .filter((q) => mestre || q.visivel)
      .map((q) => [q, q.boneco, q.icone || '👹', q.chefe ? 2.2 : 1.2]),
  ];

  for (const [o, imagem, simbolo, tamanho] of pecas) {
    if (escondido(o.x, o.y)) continue;
    const mini = new THREE.Sprite(material(o.id, imagem, simbolo));
    const [x3, z3] = lugar(o.x, o.y);
    mini.center.set(0.5, 0);
    mini.scale.set(tamanho, tamanho, 1);
    mini.position.set(x3, 0, z3);
    mini.renderOrder = 1;
    grupo.add(mini);
  }
}

function quadro() {
  const { width, height } = tela3d.getBoundingClientRect();
  if (!width || !height) return;

  motor.setSize(width, height);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();

  const raio = vista.distancia * Math.cos(vista.altura);
  camera.position.set(
    raio * Math.sin(vista.giro),
    vista.distancia * Math.sin(vista.altura),
    raio * Math.cos(vista.giro),
  );
  camera.lookAt(0, 0, 0);

  if (mudou) montar();
  motor.render(cena, camera);
}

// ───── Girar e aproximar ─────
const dedos = new Map();
const limitar = (v, min, max) => Math.min(max, Math.max(min, v));
const zoom3d = (fator) => (vista.distancia = limitar(vista.distancia * fator, 5, 60));

const abertura = () => {
  const [a, b] = [...dedos.values()];
  return Math.hypot(a.x - b.x, a.y - b.y);
};

tela3d.addEventListener('pointerdown', (e) => {
  tela3d.setPointerCapture(e.pointerId);
  dedos.set(e.pointerId, { x: e.clientX, y: e.clientY });
});

tela3d.addEventListener('pointermove', (e) => {
  const antes = dedos.get(e.pointerId);
  if (!antes) return;

  const separacao = dedos.size === 2 ? abertura() : 0;
  dedos.set(e.pointerId, { x: e.clientX, y: e.clientY });

  if (dedos.size === 2) {
    zoom3d(separacao / (abertura() || 1));
  } else {
    vista.giro -= (e.clientX - antes.x) * 0.008;
    vista.altura = limitar(vista.altura + (e.clientY - antes.y) * 0.006, 0.25, 1.5);
  }
});

for (const tipo of ['pointerup', 'pointercancel']) {
  tela3d.addEventListener(tipo, (e) => dedos.delete(e.pointerId));
}

tela3d.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    zoom3d(e.deltaY > 0 ? 1.1 : 0.9);
  },
  { passive: false },
);

// ───── Atualização ─────
const desenharAntes = desenhar;
desenhar = () => {
  desenharAntes();
  mudou = true;
};

onAuthStateChanged(getAuth(getApp()), (u) => {
  if (!u) return;
  const ouvir = (caminho, receber) =>
    onValue(
      ref(getDatabase(getApp()), caminho),
      (s) => {
        receber(s.val() || {});
        mudou = true;
      },
      () => {},
    );

  ouvir('publico/mundo', (v) => (mundo = v));
  ouvir('aberturas', (v) => (abertas = v));
});
