import { ALL_THEME_IDS, ThemeId } from '../types';

export interface BoardSpace {
  index: number; // 0 = PARTIDA, 1..60 = casas da Trilha da Aventura, 61 = TESOURO (CHEGADA)
  x: number; // 0..1000 (viewBox 1000 x 560)
  y: number; // 0..560
  theme: ThemeId | null;
  type: 'start' | 'normal' | 'finish';
}

// Trilha da Ilha da Aventura com 60 casas numeradas (1 a 60) + PARTIDA (0) + TESOURO (61)
// Distribuída em 4 corredores limpos ao redor da Ilha Central do Gedu em (500, 326)
const RAW_COORDS: [number, number][] = [
  // 0: PARTIDA (Praia Oeste)
  [64, 280],

  // 1..4: Sobe pela esquerda rumo ao topo
  [108, 232],
  [108, 180],
  [112, 128],
  [136, 82],

  // 5..18: Trilha superior (esquerda -> direita, y=72)
  [184, 72],
  [232, 72],
  [280, 72],
  [328, 72],
  [376, 72],
  [424, 72],
  [472, 72],
  [520, 72],
  [568, 72],
  [616, 72],
  [664, 72],
  [712, 72],
  [760, 72],
  [808, 76],

  // 19..21: Curva superior direita
  [852, 98],
  [864, 146],
  [832, 182],

  // 22..33: Trilha do meio-alto (direita -> esquerda, y=182)
  [784, 182],
  [736, 182],
  [688, 182],
  [640, 182],
  [592, 182],
  [544, 182],
  [496, 182],
  [448, 182],
  [400, 182],
  [352, 182],
  [304, 182],
  [256, 182],

  // 34..40: Desce pelo vale esquerdo até a trilha inferior
  [208, 192],
  [172, 228],
  [162, 278],
  [162, 330],
  [162, 382],
  [164, 434],
  [190, 476],

  // 41..53: Trilha inferior (esquerda -> direita, y=486)
  [238, 486],
  [286, 486],
  [334, 486],
  [382, 486],
  [430, 486],
  [478, 486],
  [526, 486],
  [574, 486],
  [622, 486],
  [670, 486],
  [718, 486],
  [766, 486],
  [814, 480],

  // 54..60: Reta final serpenteando até o Castelo do Tesouro
  [858, 458],
  [878, 412],
  [852, 368],
  [804, 356],
  [788, 310],
  [828, 282],
  [876, 280],

  // 61: CHEGADA / TESOURO (Leste)
  [934, 280],
];

export const FINISH_INDEX = RAW_COORDS.length - 1; // 61
export const TOTAL_NUMBERED_SPACES = FINISH_INDEX - 1; // 60

/**
 * Monta as 60 casas alternando dinamicamente as cores dos temas escolhidos (1 a 3 temas, ou todos os 7!).
 */
export function buildBoardSpaces(selectedThemes: ThemeId[]): BoardSpace[] {
  const cycle: ThemeId[] = selectedThemes.length > 0 ? selectedThemes : ALL_THEME_IDS;

  return RAW_COORDS.map(([x, y], index) => {
    if (index === 0) {
      return { index, x, y, theme: null, type: 'start' };
    }
    const theme = cycle[(index - 1) % cycle.length];
    if (index === RAW_COORDS.length - 1) {
      return { index, x, y, theme, type: 'finish' };
    }
    return {
      index,
      x,
      y,
      theme,
      type: 'normal',
    };
  });
}
