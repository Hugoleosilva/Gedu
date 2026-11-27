import { DifficultyFilter, Question, ThemeId } from '../types';

const SEEN_QUESTIONS_KEY = 'gedu_seen_questions_v1';

/**
 * Gera um número inteiro aleatório [0, maxExclusive) usando crypto.getRandomValues
 * para garantir sorteio justo e sem repetições previsíveis.
 */
export function secureRandomInt(maxExclusive: number): number {
  if (maxExclusive <= 1) return 0;
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const arr = new Uint32Array(1);
    const limit = Math.floor(0xffffffff / maxExclusive) * maxExclusive;
    let val = 0;
    do {
      crypto.getRandomValues(arr);
      val = arr[0];
    } while (val >= limit);
    return val % maxExclusive;
  }
  return Math.floor(Math.random() * maxExclusive);
}

export function rollFairDice(): number {
  return secureRandomInt(6) + 1;
}

export function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = secureRandomInt(i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function filterQuestionsByMatch(
  allQuestions: Question[],
  selectedThemes: ThemeId[],
  difficulty: DifficultyFilter
): Question[] {
  return allQuestions.filter((q) => {
    const matchTheme = selectedThemes.length === 0 || selectedThemes.includes(q.tema);
    const matchLevel = difficulty === 'misto' || q.nivel === difficulty;
    return matchTheme && matchLevel;
  });
}

function loadSeenIds(): Set<number> {
  try {
    const raw = localStorage.getItem(SEEN_QUESTIONS_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return new Set(parsed.filter((n) => typeof n === 'number'));
    }
  } catch {
    // ignore
  }
  return new Set();
}

function saveSeenIds(ids: Set<number>) {
  try {
    localStorage.setItem(SEEN_QUESTIONS_KEY, JSON.stringify(Array.from(ids)));
  } catch {
    // ignore
  }
}

export class QuestionDeck {
  private poolQuestions: Question[];
  private fallbackAllQuestions: Question[];
  private usedIds: Set<number>;

  constructor(poolQuestions: Question[], fallbackAllQuestions?: Question[]) {
    this.poolQuestions = shuffleArray(poolQuestions);
    this.fallbackAllQuestions = shuffleArray(fallbackAllQuestions ?? poolQuestions);
    this.usedIds = loadSeenIds();
  }

  drawByTheme(theme: ThemeId, difficulty: DifficultyFilter = 'misto'): Question | null {
    let ofTheme = this.poolQuestions.filter((q) => q.tema === theme);
    if (ofTheme.length === 0) {
      ofTheme = this.fallbackAllQuestions.filter(
        (q) => q.tema === theme && (difficulty === 'misto' || q.nivel === difficulty)
      );
    }
    if (ofTheme.length === 0) {
      ofTheme = this.fallbackAllQuestions.filter((q) => q.tema === theme);
    }
    if (ofTheme.length === 0) return this.drawAny();

    let available = ofTheme.filter((q) => !this.usedIds.has(q.id));
    if (available.length === 0) {
      ofTheme.forEach((q) => this.usedIds.delete(q.id));
      available = ofTheme;
    }

    const picked = available[secureRandomInt(available.length)];
    this.usedIds.add(picked.id);
    saveSeenIds(this.usedIds);
    return picked;
  }

  drawAny(): Question | null {
    const base = this.poolQuestions.length > 0 ? this.poolQuestions : this.fallbackAllQuestions;
    if (base.length === 0) return null;

    let available = base.filter((q) => !this.usedIds.has(q.id));
    if (available.length === 0) {
      base.forEach((q) => this.usedIds.delete(q.id));
      available = base;
    }

    const picked = available[secureRandomInt(available.length)];
    this.usedIds.add(picked.id);
    saveSeenIds(this.usedIds);
    return picked;
  }

  reset() {
    if (this.poolQuestions.length > 0) {
      const seenInPool = this.poolQuestions.filter((q) => this.usedIds.has(q.id)).length;
      if (seenInPool >= this.poolQuestions.length * 0.85) {
        this.poolQuestions.forEach((q) => this.usedIds.delete(q.id));
        saveSeenIds(this.usedIds);
      }
    }
    this.poolQuestions = shuffleArray(this.poolQuestions);
  }
}
