// ───── Visão 3D aprimorada do mapa ─────
// Modelos procedurais: paredes de pedra, portas com dobradiças,
// texturas PBR e integração direta com o relevo 3D.
import { getApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getAuth, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import { getDatabase, ref, onValue } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js';

const TRES = 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

let THREE, cena, camera, motor, chao, grupo;
let mundo = {};
let abertas = {};
let ligado = false;
let mudou = true;
const materiais = new Map();
const texturas = new Map();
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
  background: radial-gradient(ellipse at 50% 25%, #28323a, #0b0a09 75%);
  touch-action: none; cursor: grab;
}
#tres[hidden] { display: none }
#tres canvas { display: block }`;
document.head.append(css);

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

// ───── Texturas procedurais de alta resolução ─────
function texturaProcedural(tipo) {
  if (texturas.has(tipo)) return texturas.get(tipo);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d');
  let seed = tipo.split('').reduce((n, c) => n + c.charCodeAt(0) * 17, 83);
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  if (tipo === 'pedra') {
    const fundo = ctx.createLinearGradient(0, 0, 512, 512);
    fundo.addColorStop(0, '#766f65');
    fundo.addColorStop(0.5, '#514b45');
    fundo.addColorStop(1, '#393632');
    ctx.fillStyle = fundo;
    ctx.fillRect(0, 0, 512, 512);
    const alturas = 7;
    for (let y = 0; y < alturas; y++) {
      const h = 512 / alturas;
      let x = -((y % 2) * 34);
      while (x < 512) {
        const w = 72 + rand() * 74;
        const yy = y * h + 3;
        const grad = ctx.createLinearGradient(x, yy, x + w, yy + h);
        const tom = Math.floor(82 + rand() * 62);
        grad.addColorStop(0, `rgb(${tom + 20},${tom + 16},${tom + 8})`);
        grad.addColorStop(0.45, `rgb(${tom},${tom - 3},${tom - 10})`);
        grad.addColorStop(1, `rgb(${tom - 26},${tom - 27},${tom - 29})`);
        ctx.fillStyle = grad;
        ctx.fillRect(x + 2, yy + 2, w - 4, h - 4);
        ctx.strokeStyle = '#292722';
        ctx.lineWidth = 4;
        ctx.strokeRect(x + 2, yy + 2, w - 4, h - 4);
        ctx.strokeStyle = '#b5aa96';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x + 7, yy + 5);
        ctx.lineTo(x + w - 9, yy + 5);
        ctx.stroke();
        x += w;
      }
    }
    for (let i = 0; i < 1500; i++) {
      const v = rand() > 0.5 ? 215 : 15;
      ctx.fillStyle = `rgba(${v},${v},${v},${0.025 + rand() * 0.08})`;
      ctx.fillRect(rand() * 512, rand() * 512, 1 + rand() * 3, 1 + rand() * 3);
    }
  } else if (tipo === 'madeira') {
    const fundo = ctx.createLinearGradient(0, 0, 512, 0);
    fundo.addColorStop(0, '#32170c');
    fundo.addColorStop(0.18, '#75421f');
    fundo.addColorStop(0.45, '#4a2814');
    fundo.addColorStop(0.72, '#85502a');
    fundo.addColorStop(1, '#35180d');
    ctx.fillStyle = fundo;
    ctx.fillRect(0, 0, 512, 512);
    for (let x = 0; x < 512; x += 86) {
      ctx.strokeStyle = '#241108';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 512);
      ctx.stroke();
      ctx.strokeStyle = '#b47a43';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + 4, 0);
      ctx.lineTo(x + 4, 512);
      ctx.stroke();
      for (let g = 0; g < 9; g++) {
        const xx = x + 12 + rand() * 66;
        const amp = 2 + rand() * 8;
        ctx.strokeStyle = `rgba(25,10,4,${0.18 + rand() * 0.28})`;
        ctx.lineWidth = 1 + rand() * 2;
        ctx.beginPath();
        ctx.moveTo(xx, 0);
        for (let y = 0; y <= 512; y += 32)
          ctx.lineTo(xx + Math.sin(y * 0.025 + g) * amp, y);
        ctx.stroke();
      }
      if (rand() > 0.45) {
        const kx = x + 42 + rand() * 20;
        const ky = 80 + rand() * 350;
        ctx.strokeStyle = '#291209';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(kx, ky, 11, 24, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#a66a39';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(kx, ky, 5, 15, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  } else if (tipo === 'metal') {
    const grad = ctx.createLinearGradient(0, 0, 512, 512);
    grad.addColorStop(0, '#d2c6a4');
    grad.addColorStop(0.25, '#625d51');
    grad.addColorStop(0.55, '#b4a98a');
    grad.addColorStop(1, '#35352f');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 320; i++) {
      ctx.strokeStyle = `rgba(20,18,14,${rand() * 0.22})`;
      ctx.beginPath();
      const x = rand() * 512;
      const y = rand() * 512;
      ctx.moveTo(x, y);
      ctx.lineTo(x + rand() * 45, y + rand() * 3 - 1.5);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(8, motor?.capabilities?.getMaxAnisotropy?.() || 4);
  texturas.set(tipo, tex);
  return tex;
}

function material3d(tipo) {
  if (materiais.has(tipo)) return materiais.get(tipo);
  let mat;
  if (tipo === 'pedra') mat = new THREE.MeshStandardMaterial({ map: texturaProcedural('pedra'), roughness: 0.94 });
  else if (tipo === 'madeira') mat = new THREE.MeshStandardMaterial({ map: texturaProcedural('madeira'), roughness: 0.82 });
  else if (tipo === 'metal') mat = new THREE.MeshStandardMaterial({ map: texturaProcedural('metal'), roughness: 0.38, metalness: 0.72 });
  else if (tipo === 'madeiraEscura') mat = new THREE.MeshStandardMaterial({ color: '#382014', map: texturaProcedural('madeira'), roughness: 0.86 });
  else mat = new THREE.MeshStandardMaterial({ color: tipo, roughness: 0.9 });
  materiais.set(tipo, mat);
  return mat;
}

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

  motor = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  motor.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  motor.outputColorSpace = THREE.SRGBColorSpace;
  motor.toneMapping = THREE.ACESFilmicToneMapping;
  motor.toneMappingExposure = 1.12;
  motor.shadowMap.enabled = true;
  motor.shadowMap.type = THREE.PCFSoftShadowMap;
  tela3d.append(motor.domElement);

  cena = new THREE.Scene();
  cena.background = new THREE.Color('#171c20');
  cena.fog = new THREE.Fog('#171c20', 28, 72);
  camera = new THREE.PerspectiveCamera(43, 1, 0.1, 500);
  grupo = new THREE.Group();

  const hemisferica = new THREE.HemisphereLight('#dce8ff', '#493522', 1.75);
  const ambiente = new THREE.AmbientLight('#fff0d9', 0.28);
  const sol = new THREE.DirectionalLight('#fff0d6', 2.6);
  sol.position.set(-12, 20, 10);
  sol.castShadow = true;
  sol.shadow.mapSize.set(1536, 1536);
  sol.shadow.camera.left = -W;
  sol.shadow.camera.right = W;
  sol.shadow.camera.top = H;
  sol.shadow.camera.bottom = -H;
  sol.shadow.bias = -0.00025;
  sol.shadow.normalBias = 0.035;
  cena.add(hemisferica, ambiente, sol);

  const texturaMapa = new THREE.CanvasTexture(c);
  texturaMapa.colorSpace = THREE.SRGBColorSpace;
  chao = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshStandardMaterial({ map: texturaMapa, roughness: 1, metalness: 0 }),
  );
  chao.rotation.x = -Math.PI / 2;
  chao.position.y = -0.035;
  chao.receiveShadow = true;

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
    foto.onerror = () => {
      g.font = '190px system-ui';
      g.textAlign = 'center';
      g.textBaseline = 'bottom';
      g.fillText(simbolo, 128, 250);
      textura.needsUpdate = true;
    };
    foto.src = imagem;
  } else {
    g.font = '200px system-ui';
    g.textAlign = 'center';
    g.textBaseline = 'bottom';
    g.fillText(simbolo, 128, 250);
  }

  const novo = new THREE.SpriteMaterial({ map: textura, transparent: true, alphaTest: 0.1, depthWrite: false });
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

function colocar(geometria, material, posicao, pai = grupo, sombra = true) {
  const obj = new THREE.Mesh(geometria, material);
  obj.position.set(...posicao);
  obj.castShadow = sombra;
  obj.receiveShadow = true;
  pai.add(obj);
  return obj;
}

// ───── Paredes de alvenaria texturizadas (duas malhas instanciadas) ─────
function paredes3d() {
  const lista = Object.keys(mundo.paredes || {}).map((chave) => {
    const [i, j] = chave.split('_').map(Number);
    return { i, j, pos: lugar(i, j) };
  }).filter((o) => !escondido(o.i, o.j));
  if (!lista.length) return;

  const matriz = new THREE.Object3D();
  const corpo = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1.015, 1.28, 1.015),
    material3d('pedra'),
    lista.length,
  );
  const topo = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1.06, 0.12, 1.06),
    material3d('#aaa08c'),
    lista.length,
  );
  for (let n = 0; n < lista.length; n++) {
    const { pos } = lista[n];
    matriz.position.set(pos[0], 0.64, pos[1]);
    matriz.updateMatrix();
    corpo.setMatrixAt(n, matriz.matrix);
    matriz.position.set(pos[0], 1.34, pos[1]);
    matriz.updateMatrix();
    topo.setMatrixAt(n, matriz.matrix);
  }
  corpo.castShadow = topo.castShadow = true;
  corpo.receiveShadow = topo.receiveShadow = true;
  corpo.instanceMatrix.needsUpdate = topo.instanceMatrix.needsUpdate = true;
  corpo.computeBoundingSphere();
  topo.computeBoundingSphere();
  grupo.add(corpo, topo);
}

// ───── Porta de madeira: batente, tábuas, ferragens e dobradiça móvel ─────
function porta3d(i, j, aberta) {
  const [x3, z3] = lugar(i, j);
  const conjunto = new THREE.Group();
  conjunto.position.set(x3, 0, z3);
  const madeira = material3d('madeira');
  const escura = material3d('madeiraEscura');
  const metal = material3d('metal');
  const pedra = material3d('pedra');

  // Moldura robusta com soleira e travessa superior.
  colocar(new THREE.BoxGeometry(0.12, 1.55, 0.2), escura, [-0.44, 0.775, 0], conjunto);
  colocar(new THREE.BoxGeometry(0.12, 1.55, 0.2), escura, [0.44, 0.775, 0], conjunto);
  colocar(new THREE.BoxGeometry(1.0, 0.14, 0.22), madeira, [0, 1.53, 0], conjunto);
  colocar(new THREE.BoxGeometry(1.0, 0.08, 0.28), pedra, [0, 0.04, 0], conjunto);

  const dobradica = new THREE.Group();
  dobradica.position.set(-0.385, 0.08, 0.02);
  const folha = new THREE.Group();
  colocar(new THREE.BoxGeometry(0.77, 1.38, 0.105), madeira, [0.385, 0.69, 0], folha);

  // Rebaixos decorativos nas duas folhas da porta.
  for (const y of [0.36, 0.99]) {
    colocar(new THREE.BoxGeometry(0.56, 0.43, 0.025), escura, [0.385, y, 0.066], folha);
    colocar(new THREE.BoxGeometry(0.49, 0.36, 0.018), madeira, [0.385, y, 0.083], folha);
  }
  // Travessas e pregos metálicos.
  for (const y of [0.17, 1.2])
    colocar(new THREE.BoxGeometry(0.78, 0.09, 0.14), escura, [0.385, y, 0.015], folha);
  for (const y of [0.28, 0.58, 0.91, 1.18]) {
    const dobr = colocar(new THREE.BoxGeometry(0.08, 0.16, 0.055), metal, [0.06, y, 0.09], folha);
    dobr.rotation.z = 0.08;
  }
  const puxador = colocar(new THREE.SphereGeometry(0.055, 12, 10), metal, [0.68, 0.72, 0.105], folha);
  puxador.scale.set(1, 1, 0.42);
  const argola = colocar(new THREE.TorusGeometry(0.045, 0.012, 7, 14), metal, [0.68, 0.63, 0.12], folha);
  argola.rotation.x = Math.PI / 2;

  dobradica.add(folha);
  // A folha gira em torno do eixo da dobradiça quando a porta abre.
  dobradica.rotation.y = aberta ? -Math.PI * 0.47 : 0;
  conjunto.add(dobradica);

  for (const y of [0.34, 1.13]) {
    colocar(new THREE.BoxGeometry(0.1, 0.18, 0.045), metal, [-0.385, y, 0.12], conjunto);
  }
  grupo.add(conjunto);
}

// ───── Montagem da cena ─────
function montar() {
  mudou = false;
  chao.scale.set(W, H, 1);
  chao.material.map.needsUpdate = true;

  // Descarta apenas geometrias temporárias. Materiais/texturas são cacheados;
  // o grupo do relevo é preservado, pois o módulo relevo.js reutiliza sua malha.
  for (const filho of grupo.children) {
    if (filho.userData?.relevo3d) continue;
    filho.traverse((o) => {
      if (o.isSprite) return;
      o.geometry?.dispose();
    });
  }
  grupo.clear();

  // O relevo agora é realmente inserido na cena 3D (antes era apenas desenhado no mapa 2D).
  if (typeof window.relevo3d === 'function') window.relevo3d(THREE, grupo, escondido);

  paredes3d();

  for (const chave of Object.keys(mundo.portas || {})) {
    const [i, j] = chave.split('_').map(Number);
    if (!escondido(i, j)) porta3d(i, j, !!abertas[chave]);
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
    mini.position.set(x3, 0.015, z3);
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
  camera.lookAt(0, 0.35, 0);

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
