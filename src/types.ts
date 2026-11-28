export type ThemeId = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export type DifficultyLevel = 'estrela1' | 'estrela2' | 'estrela3';
export type DifficultyFilter = 'misto' | DifficultyLevel;

export type OptionKey = 'A' | 'B' | 'C' | 'D';

export interface Question {
  id: number;
  tema: ThemeId;
  nivel: DifficultyLevel;
  pergunta: string;
  opcoes: Record<OptionKey, string>;
  correta: OptionKey;
  explicacao: string;
  bandeira?: string; // Código ISO-2 (ex: "br", "jp") para mostrar a bandeira real PNG na carta
  audio?: string;
  ano?: SchoolYear; // Ano escolar do conteúdo (usado no Inglês: 1º ou 2º ano)
}

export type SchoolYear = 1 | 2;
export type EnglishYearFilter = 'todos' | SchoolYear;

export const ENGLISH_THEME_ID: ThemeId = 5;

/** Remove do Inglês as cartas que não são do ano escolhido (os outros temas não mudam). */
export function filterByEnglishYear(questions: Question[], year: EnglishYearFilter): Question[] {
  if (year === 'todos') return questions;
  return questions.filter((q) => q.tema !== ENGLISH_THEME_ID || q.ano === year);
}

export interface QuestionBank {
  temas: Record<string, string>;
  perguntas: Question[];
}

export type DescubraCategoria =
  | 'Bandeiras'
  | 'Animais'
  | 'Planetas'
  | 'Profissões'
  | 'Objetos & Personagens';

export type DescubraFilter = 'todos' | 'bandeiras' | 'quem_sou_eu';

export interface DescubraMeItem {
  id: number;
  nome: string;
  aliases?: string[];
  categoria: DescubraCategoria;
  subtitulo: string;
  emoji?: string;
  bandeira?: string; // Código ISO-2 para bandeira real em /bandeiras/<code>.png
  dicaExtra: string;
  dicas: string[];
  explicacao: string;
}

export interface DescubraMeBank {
  itens: DescubraMeItem[];
}

export type GameMode =
  | 'menu'
  | 'board'
  | 'descubra'
  | 'descubra_solo'
  | 'x1'
  | 'x1_solo'
  | 'cards';

export type InputMode = 'joystick' | 'keyboard';

export interface PlayerConfig {
  id: number;
  name: string;
  color: string;
  colorDark: string;
  colorLight: string;
  gamepadIndex: number | null;
  avatarDataUrl: string | null;
}

export interface ThemeMeta {
  id: ThemeId;
  name: string;
  legendLabel: string;
  shortTop: string;
  shortBottom: string;
  emoji: string;
  color: string;
  bgDark: string;
  bgMid: string;
  badgeBg: string;
  ring: string;
}

export const ALL_THEME_IDS: ThemeId[] = [1, 2, 3, 4, 5, 6, 7];

export const DIFFICULTY_META: Record<
  DifficultyFilter,
  { label: string; shortLabel: string; stars: string; subtitle: string; color: string; bg: string }
> = {
  misto: {
    label: 'Misto (Todos os Níveis)',
    shortLabel: 'Misto',
    stars: '✨',
    subtitle: '1º ao 4º Ano',
    color: '#38bdf8',
    bg: 'rgba(56, 189, 248, 0.18)',
  },
  estrela1: {
    label: 'Estrela 1 — Fácil (1º–2º Ano)',
    shortLabel: '⭐ Fácil',
    stars: '⭐',
    subtitle: '1º–2º Ano',
    color: '#4ade80',
    bg: 'rgba(34, 197, 94, 0.18)',
  },
  estrela2: {
    label: 'Estrela 2 — Médio (2º–3º Ano)',
    shortLabel: '⭐⭐ Médio',
    stars: '⭐⭐',
    subtitle: '2º–3º Ano',
    color: '#facc15',
    bg: 'rgba(250, 204, 21, 0.18)',
  },
  estrela3: {
    label: 'Estrela 3 — Desafio (3º–4º Ano)',
    shortLabel: '⭐⭐⭐ Desafio',
    stars: '⭐⭐⭐',
    subtitle: '3º–4º Ano',
    color: '#fb7185',
    bg: 'rgba(244, 63, 94, 0.18)',
  },
};

export const THEME_META: Record<ThemeId, ThemeMeta> = {
  1: {
    id: 1,
    name: 'Matemática Divertida',
    legendLabel: 'Matemática',
    shortTop: 'GEDU • DESAFIO',
    shortBottom: 'MATEMÁTICA',
    emoji: '🧮',
    color: '#f97316',
    bgDark: '#431407',
    bgMid: '#c2410c',
    badgeBg: '#fdba74',
    ring: '#fed7aa',
  },
  2: {
    id: 2,
    name: 'Português & Leitura',
    legendLabel: 'Português',
    shortTop: 'GEDU • LEITURA',
    shortBottom: 'PORTUGUÊS',
    emoji: '📚',
    color: '#0ea5e9',
    bgDark: '#082f49',
    bgMid: '#0369a1',
    badgeBg: '#7dd3fc',
    ring: '#bae6fd',
  },
  3: {
    id: 3,
    name: 'Ciências & Natureza',
    legendLabel: 'Ciências',
    shortTop: 'GEDU • NATUREZA',
    shortBottom: 'CIÊNCIAS',
    emoji: '🌿',
    color: '#22c55e',
    bgDark: '#052e16',
    bgMid: '#15803d',
    badgeBg: '#86efac',
    ring: '#bbf7d0',
  },
  4: {
    id: 4,
    name: 'Mundo & Sociedade',
    legendLabel: 'Mundo',
    shortTop: 'HISTÓRIA E GEO',
    shortBottom: 'MUNDO & SOC.',
    emoji: '🏛️',
    color: '#a855f7',
    bgDark: '#3b0764',
    bgMid: '#7e22ce',
    badgeBg: '#d8b4fe',
    ring: '#e9d5ff',
  },
  5: {
    id: 5,
    name: 'Inglês Kids',
    legendLabel: 'Inglês',
    shortTop: 'HELLO WORLD!',
    shortBottom: 'INGLÊS KIDS',
    emoji: '🗣️',
    color: '#ec4899',
    bgDark: '#500724',
    bgMid: '#be185d',
    badgeBg: '#f9a8d4',
    ring: '#fbcfe8',
  },
  6: {
    id: 6,
    name: 'Bandeiras & Países',
    legendLabel: 'Bandeiras',
    shortTop: 'VOLTA AO MUNDO',
    shortBottom: 'BANDEIRAS',
    emoji: '🌍',
    color: '#14b8a6',
    bgDark: '#042f2e',
    bgMid: '#0f766e',
    badgeBg: '#5eead4',
    ring: '#99f6e4',
  },
  7: {
    id: 7,
    name: 'Curiosidades & Lógica',
    legendLabel: 'Lógica',
    shortTop: 'O QUE É, O QUE É?',
    shortBottom: 'LÓGICA & CURIOS.',
    emoji: '💡',
    color: '#eab308',
    bgDark: '#422006',
    bgMid: '#a16207',
    badgeBg: '#fef08a',
    ring: '#fef9c3',
  },
};

export const PLAYER_PRESETS: Omit<PlayerConfig, 'name' | 'gamepadIndex' | 'avatarDataUrl'>[] = [
  {
    id: 0,
    color: '#22c55e',
    colorDark: '#14532d',
    colorLight: '#86efac',
  },
  {
    id: 1,
    color: '#38bdf8',
    colorDark: '#0c4a6e',
    colorLight: '#bae6fd',
  },
  {
    id: 2,
    color: '#f43f5e',
    colorDark: '#881337',
    colorLight: '#fda4af',
  },
  {
    id: 3,
    color: '#facc15',
    colorDark: '#713f12',
    colorLight: '#fef08a',
  },
];

export function getChallengeBonusForTarget(targetScore: 10 | 15 | 20): number {
  if (targetScore === 10) return 3;
  if (targetScore === 15) return 5;
  return 7;
}
