// EDITE AQUI. Depois de mudar, use "Restaurar config.js" na página.
const CONFIG = {
  titulo: "Mapa da Campanha",
  imagem: "mapa.png", // imagem de fundo; use "" para não usar
  largura: 24,   // quadrados na horizontal
  altura: 16,    // quadrados na vertical
  terrenos: {    // código de 1 letra: [nome, cor]; o primeiro é o chão padrão
    g: ["Campo", "#7f9f62"],
    f: ["Floresta", "#3f6b4a"],
    a: ["Água", "#3d7189"],
    m: ["Montanha", "#8b8580"],
    d: ["Deserto", "#c8ac6c"],
    r: ["Estrada", "#9b7656"]
  },
  cidades: [],
  personagens: [],
  npcs: [ // [grupo, emoji, nome, vida]: adicione linhas à vontade
    ["Civis", "🧑", "Cidadão", 10],
    ["Civis", "👩", "Cidadã", 10],
    ["Civis", "🧒", "Criança", 6],
    ["Civis", "🧓", "Idoso", 8],
    ["Civis", "🧑‍🎓", "Estudante", 10],
    ["Civis", "🧑‍💼", "Executivo", 10],
    ["Civis", "🧑‍🍳", "Cozinheiro", 12],
    ["Civis", "🧑‍⚕️", "Médico", 12],
    ["Civis", "🧑‍🔧", "Mecânico", 14],
    ["Combate", "👮", "Policial", 20],
    ["Combate", "🛡️", "Soldado de armadura", 35],
    ["Combate", "🪖", "Militar", 25],
    ["Combate", "🗡️", "Bandido", 16],
    ["Combate", "🏹", "Arqueiro", 18],
    ["Combate", "🕵️", "Agente", 22],
    ["Combate", "🥷", "Assassino", 20],
    ["Combate", "🧙", "Ocultista", 18],
    ["Monstros", "🧟", "Zumbi", 22],
    ["Monstros", "👻", "Assombração", 18],
    ["Monstros", "💀", "Esqueleto", 15],
    ["Monstros", "🐺", "Lobo", 18],
    ["Monstros", "🕷️", "Aranha gigante", 24],
    ["Monstros", "🦇", "Morcego", 8],
    ["Monstros", "🐍", "Serpente", 14],
    ["Monstros", "🧛", "Vampiro", 40],
    ["Monstros", "👹", "Demônio", 50],
    ["Monstros", "👁️", "Observador", 45],
    ["Monstros", "🐙", "Criatura abissal", 70],
    ["Monstros", "🤖", "Autômato", 40],
    ["Monstros", "🐉", "Dragão", 120]
  ]
};
