// Tela cheia com painel lateral (ficha, dados e vez)
(() => {
  if (document.getElementById('seta')) return; // já instalado no código principal
  const id = x => document.getElementById(x);
  const proporcao = typeof CONFIG !== 'undefined' ? CONFIG.largura / CONFIG.altura : 16 / 9;

  const css = document.createElement('style');
  css.textContent = `
#seta{display:none}
body[data-cheia]{display:block;padding:6px!important;max-width:none!important}
body[data-cheia]>#esq,body[data-cheia]>#nav,body[data-cheia] h1{display:none!important}
body[data-cheia]>main{display:block!important}
body[data-cheia] #wrap{max-height:calc(100dvh - 70px);border-width:6px}
body[data-cheia] canvas:not([style*="250%"]){width:min(100%,calc((100dvh - 82px) * ${proporcao}))!important;margin:auto}
body[data-cheia]>#dir{display:block!important;position:fixed;top:0;right:0;bottom:0;z-index:6;width:min(330px,85vw);
 box-sizing:border-box;overflow-y:auto;transform:translateX(110%);transition:transform .25s}
body[data-cheia][data-gaveta]>#dir{transform:none}
body[data-cheia]>#seta{display:block;position:fixed;right:0;top:50%;z-index:7;width:40px;height:72px;padding:0;font-size:22px;border-radius:12px 0 0 12px}
body[data-cheia][data-gaveta]>#seta{right:min(330px,85vw)}`;
  document.head.append(css);

  const botao = document.createElement('button');
  const seta = document.createElement('button');
  seta.id = 'seta';
  seta.textContent = '◀';
  seta.setAttribute('aria-label', 'Abrir ou fechar ficha, dados e ordem');
  document.body.append(seta);
  if (id('zoom')) id('zoom').after(botao);
  else document.body.prepend(botao);

  function modoCheio(ligar) {
    if (ligar) {
      document.body.dataset.cheia = '1';
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      delete document.body.dataset.cheia;
      if (document.fullscreenElement) document.exitFullscreen();
    }
    delete document.body.dataset.gaveta;
    seta.textContent = '◀';
    botao.textContent = ligar ? '✖ Sair da tela cheia' : '⛶ Tela cheia';
  }

  botao.onclick = () => modoCheio(!document.body.dataset.cheia);
  seta.onclick = () => {
    const abrir = !document.body.dataset.gaveta;
    if (abrir) document.body.dataset.gaveta = '1';
    else delete document.body.dataset.gaveta;
    seta.textContent = abrir ? '▶' : '◀';
  };
  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement && document.body.dataset.cheia) modoCheio(false);
  });
  modoCheio(false);
})();
