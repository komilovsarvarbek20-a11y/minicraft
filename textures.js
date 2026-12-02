const BLOCKS = {
  AIR: 0,
  GRASS: 1,
  DIRT: 2,
  STONE: 3,
  WOOD: 4,
  LEAVES: 5,
  SAND: 6,
  WATER: 7,
  PLANKS: 8,
  COBBLESTONE: 9,
  COAL_ORE: 10,
  IRON_ORE: 11,
  GOLD_ORE: 12,
  CRAFTING_TABLE: 13,
  GLASS: 14,
  BRICK: 15
};

const ITEM_META = {
  [BLOCKS.GRASS]:          { name: "O't bloki",       color: '#4ade80', icon: '🟩', solid: true, hardness: 0.45 },
  [BLOCKS.DIRT]:           { name: "Tuproq",          color: '#92400e', icon: '🟫', solid: true, hardness: 0.4 },
  [BLOCKS.STONE]:          { name: "Tosh",            color: '#94a3b8', icon: '🪨', solid: true, hardness: 1.1, drop: BLOCKS.COBBLESTONE },
  [BLOCKS.WOOD]:           { name: "Daraxt yog'ochi", color: '#78350f', icon: '🪵', solid: true, hardness: 0.7 },
  [BLOCKS.LEAVES]:         { name: "Barglar",         color: '#16a34a', icon: '🌿', solid: true, hardness: 0.2 },
  [BLOCKS.SAND]:           { name: "Qum",             color: '#fde047', icon: '🟨', solid: true, hardness: 0.35 },
  [BLOCKS.WATER]:          { name: "Suv",             color: '#38bdf8', icon: '💧', solid: false, transparent: true },
  [BLOCKS.PLANKS]:         { name: "Taxta",           color: '#d97706', icon: '🟧', solid: true, hardness: 0.5 },
  [BLOCKS.COBBLESTONE]:    { name: "Chaqmoqtosh",     color: '#64748b', icon: '🧱', solid: true, hardness: 1.0 },
  [BLOCKS.COAL_ORE]:       { name: "Ko'mir rudasi",   color: '#1e293b', icon: '⚫', solid: true, hardness: 1.3 },
  [BLOCKS.IRON_ORE]:       { name: "Temir rudasi",    color: '#cbd5e1', icon: '⚪', solid: true, hardness: 1.5 },
  [BLOCKS.GOLD_ORE]:       { name: "Oltin rudasi",    color: '#facc15', icon: '🟡', solid: true, hardness: 1.6 },
  [BLOCKS.CRAFTING_TABLE]: { name: "Ish stoli",       color: '#b45309', icon: '🛠️', solid: true, hardness: 0.6 },
  [BLOCKS.GLASS]:          { name: "Shisha",          color: '#bae6fd', icon: '🪟', solid: true, transparent: true, hardness: 0.25 },
  [BLOCKS.BRICK]:          { name: "G'isht",          color: '#dc2626', icon: '🟥', solid: true, hardness: 1.1 },
  101: { name: "Yog'och tayoq (Stick)", color: '#a16207', icon: '🥢', solid: false, isItem: true },
  102: { name: "Tosh Kirka (Pickaxe)",  color: '#94a3b8', icon: '⛏️', solid: false, isItem: true, toolPower: 2.5 },
  103: { name: "Qovurilgan Go'sht",     color: '#f87171', icon: '🍖', solid: false, isItem: true, food: 6 }
};

const RECIPES = [
  { id: 'planks',   name: "4x Taxta",        inputs: { [BLOCKS.WOOD]: 1 }, output: { id: BLOCKS.PLANKS, count: 4 } },
  { id: 'table',    name: "1x Ish stoli",    inputs: { [BLOCKS.PLANKS]: 4 }, output: { id: BLOCKS.CRAFTING_TABLE, count: 1 } },
  { id: 'sticks',   name: "4x Yog'och tayoq",inputs: { [BLOCKS.PLANKS]: 2 }, output: { id: 101, count: 4 } },
  { id: 'pickaxe',  name: "1x Tosh Kirka",   inputs: { [BLOCKS.COBBLESTONE]: 3, 101: 2 }, output: { id: 102, count: 1 } },
  { id: 'brick',    name: "2x G'isht bloki", inputs: { [BLOCKS.COBBLESTONE]: 2, [BLOCKS.DIRT]: 1 }, output: { id: BLOCKS.BRICK, count: 2 } },
  { id: 'glass',    name: "2x Shisha",       inputs: { [BLOCKS.SAND]: 2, [BLOCKS.COAL_ORE]: 1 }, output: { id: BLOCKS.GLASS, count: 2 } }
];

class TextureAtlas {
  static createBlockTexture(type) {
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');

    const drawNoise = (baseColor, variance = 18, speckColor = null, speckChance = 0) => {
      ctx.fillStyle = baseColor;
      ctx.fillRect(0, 0, 64, 64);
      for (let y = 0; y < 64; y += 4) {
        for (let x = 0; x < 64; x += 4) {
          const delta = Math.floor((Math.random() - 0.5) * variance * 2);
          ctx.fillStyle = delta > 0 ? `rgba(255,255,255,${delta / 255})` : `rgba(0,0,0,${-delta / 255})`;
          ctx.fillRect(x, y, 4, 4);
          if (speckColor && Math.random() < speckChance) {
            ctx.fillStyle = speckColor;
            ctx.fillRect(x, y, 4, 4);
          }
        }
      }
    };

    switch (type) {
      case BLOCKS.GRASS:
        drawNoise('#38a169', 22, '#68d391', 0.15);
        break;
      case BLOCKS.DIRT:
        drawNoise('#744210', 20, '#5f370e', 0.2);
        break;
      case BLOCKS.STONE:
        drawNoise('#718096', 24, '#4a5568', 0.2);
        break;
      case BLOCKS.COBBLESTONE:
        drawNoise('#64748b', 30);
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 3;
        ctx.strokeRect(2, 2, 28, 28);
        ctx.strokeRect(32, 4, 30, 26);
        ctx.strokeRect(4, 32, 34, 30);
        break;
      case BLOCKS.WOOD:
        drawNoise('#6b3e16', 16);
        ctx.fillStyle = 'rgba(30, 15, 5, 0.35)';
        for (let x = 6; x < 64; x += 12) ctx.fillRect(x, 0, 3, 64);
        break;
      case BLOCKS.LEAVES:
        drawNoise('#228b22', 28, '#14532d', 0.25);
        break;
      case BLOCKS.SAND:
        drawNoise('#ecc94b', 16, '#fef08a', 0.2);
        break;
      case BLOCKS.WATER:
        drawNoise('#0284c7', 12, '#7dd3fc', 0.18);
        break;
      case BLOCKS.PLANKS:
        drawNoise('#b7791f', 14);
        ctx.fillStyle = '#744210';
        ctx.fillRect(0, 15, 64, 2);
        ctx.fillRect(0, 31, 64, 2);
        ctx.fillRect(0, 47, 64, 2);
        break;
      case BLOCKS.COAL_ORE:
        drawNoise('#718096', 20, '#0f172a', 0.22);
        break;
      case BLOCKS.IRON_ORE:
        drawNoise('#718096', 20, '#f1f5f9', 0.2);
        break;
      case BLOCKS.GOLD_ORE:
        drawNoise('#718096', 20, '#facc15', 0.2);
        break;
      case BLOCKS.CRAFTING_TABLE:
        drawNoise('#9c4221', 15);
        ctx.fillStyle = '#fbd38d';
        ctx.fillRect(8, 8, 48, 48);
        ctx.strokeStyle = '#744210';
        ctx.lineWidth = 3;
        ctx.strokeRect(8, 8, 48, 48);
        ctx.beginPath();
        ctx.moveTo(32, 8); ctx.lineTo(32, 56);
        ctx.moveTo(8, 32); ctx.lineTo(56, 32);
        ctx.stroke();
        break;
      case BLOCKS.GLASS:
        ctx.fillStyle = 'rgba(186, 230, 253, 0.35)';
        ctx.fillRect(0, 0, 64, 64);
        ctx.strokeStyle = '#e0f2fe';
        ctx.lineWidth = 4;
        ctx.strokeRect(2, 2, 60, 60);
        break;
      case BLOCKS.BRICK:
        drawNoise('#b91c1c', 16);
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(0, 14, 64, 3);
        ctx.fillRect(0, 30, 64, 3);
        ctx.fillRect(0, 46, 64, 3);
        ctx.fillRect(30, 0, 3, 14);
        ctx.fillRect(14, 17, 3, 13);
        ctx.fillRect(46, 33, 3, 13);
        break;
      default:
        drawNoise('#ffffff', 10);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    return tex;
  }
}