// Motor de Reconhecimento de Voz em Português (Web Speech API) com tolerância para crianças de 7 anos

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export function isVoiceRecognitionSupported(): boolean {
  return getRecognitionCtor() !== null;
}

export async function requestMicrophonePermission(): Promise<{ ok: boolean; error?: string }> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    return { ok: true };
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach((t) => t.stop());
    return { ok: true };
  } catch (err) {
    const name = err instanceof Error ? err.name : '';
    if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
      return { ok: false, error: 'Microfone bloqueado! Permita no ícone de cadeado da barra de endereço.' };
    }
    if (name === 'NotFoundError') {
      return { ok: false, error: 'Nenhum microfone encontrado neste notebook.' };
    }
    return { ok: false, error: 'Não foi possível acessar o microfone.' };
  }
}

const NUMBER_WORDS: Record<string, string> = {
  zero: '0',
  um: '1',
  uma: '1',
  dois: '2',
  duas: '2',
  tres: '3',
  quatro: '4',
  cinco: '5',
  seis: '6',
  sete: '7',
  oito: '8',
  nove: '9',
  dez: '10',
  onze: '11',
  doze: '12',
  treze: '13',
  quatorze: '14',
  catorze: '14',
  quinze: '15',
  dezesseis: '16',
  dezessete: '17',
  dezoito: '18',
  dezenove: '19',
  vinte: '20',
  trinta: '30',
  quarenta: '40',
  cinquenta: '50',
  sessenta: '60',
  setenta: '70',
  oitenta: '80',
  noventa: '90',
  cem: '100',
};

export function normalizeText(raw: string): string {
  let s = raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  for (const [word, digit] of Object.entries(NUMBER_WORDS)) {
    const re = new RegExp(`\\b${word}\\b`, 'g');
    s = s.replace(re, digit);
  }
  return s;
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

const ALIAS_EXPANSIONS: Record<string, string[]> = {
  'estados unidos': ['eua', 'america', 'united states'],
  'reino unido': ['inglaterra', 'gra bretanha'],
  'coreia do sul': ['coreia'],
  'africa do sul': ['africa'],
  'nova zelandia': ['zelandia'],
  'arabia saudita': ['arabia'],
  'paises baixos': ['holanda'],
  holanda: ['paises baixos'],
  brasil: ['brazil'],
  japao: ['japan'],
  mercurio: ['planeta mercurio'],
  venus: ['planeta venus'],
  terra: ['planeta terra'],
  marte: ['planeta marte'],
  jupiter: ['planeta jupiter'],
  saturno: ['planeta saturno'],
  urano: ['planeta urano'],
  netuno: ['planeta netuno'],
  blue: ['blu', 'azul'],
  red: ['redi', 'vermelho'],
  green: ['grin', 'verde'],
  yellow: ['ielou', 'amarelo'],
  dog: ['dogui', 'cachorro'],
  cat: ['quete', 'gato'],
  apple: ['epol', 'maca'],
};

const STOP_WORDS = new Set([
  'o',
  'a',
  'os',
  'as',
  'um',
  'uma',
  'de',
  'do',
  'da',
  'dos',
  'das',
  'e',
  'em',
  'no',
  'na',
  'eh',
  'reais',
  'horas',
  'silabas',
  'lados',
]);

export function matchesSpokenAnswer(spoken: string, expectedList: string[]): boolean {
  const normSpoken = normalizeText(spoken);
  if (!normSpoken) return false;

  const candidates = new Set<string>();
  for (const exp of expectedList) {
    const n = normalizeText(exp);
    if (!n) continue;
    candidates.add(n);
    if (ALIAS_EXPANSIONS[n]) {
      ALIAS_EXPANSIONS[n].forEach((al) => candidates.add(normalizeText(al)));
    }
    const parts = n.split(' ').filter((w) => w.length >= 4 && !STOP_WORDS.has(w));
    if (parts.length >= 2) {
      candidates.add(parts[parts.length - 1]);
    }
  }

  for (const cand of candidates) {
    if (!cand) continue;
    if (normSpoken === cand) return true;
    if (/^\d+$/.test(cand) && normSpoken.split(' ').includes(cand)) return true;
    if (cand.length >= 3 && normSpoken.includes(cand)) return true;
    if (normSpoken.length >= 3 && cand.includes(normSpoken) && normSpoken.length >= cand.length * 0.65) {
      return true;
    }

    const dist = levenshtein(normSpoken, cand);
    const maxLen = Math.max(normSpoken.length, cand.length);
    if (maxLen >= 4 && 1 - dist / maxLen >= 0.74) {
      return true;
    }

    const spokenWords = normSpoken.split(' ');
    for (const sw of spokenWords) {
      if (sw.length >= 4 && cand.length >= 4) {
        const wd = levenshtein(sw, cand);
        const wl = Math.max(sw.length, cand.length);
        if (1 - wd / wl >= 0.76) return true;
      }
    }
  }

  return false;
}

class VoiceRecognizer {
  private recognition: SpeechRecognitionLike | null = null;

  stop() {
    if (this.recognition) {
      try {
        this.recognition.onresult = null;
        this.recognition.onerror = null;
        this.recognition.onend = null;
        this.recognition.abort();
      } catch {
        // ignore
      }
      this.recognition = null;
    }
  }

  start(callbacks: {
    onTranscript: (primaryText: string, allAlternatives: string[], isFinal: boolean) => void;
    onError?: (friendlyMsg: string) => void;
    onEnd?: () => void;
  }): boolean {
    this.stop();
    const Ctor = getRecognitionCtor();
    if (!Ctor) return false;

    try {
      const rec = new Ctor();
      rec.lang = 'pt-BR';
      rec.continuous = true;
      rec.interimResults = true;
      rec.maxAlternatives = 3;

      rec.onresult = (event) => {
        let primaryCombined = '';
        const altSet = new Set<string>();
        let anyFinal = false;

        for (let i = 0; i < event.results.length; i++) {
          const res = event.results[i];
          const best = res[0]?.transcript || '';
          primaryCombined += (primaryCombined ? ' ' : '') + best;
          if (res.isFinal) anyFinal = true;

          for (let a = 0; a < res.length; a++) {
            const t = (res[a]?.transcript || '').trim();
            if (t) altSet.add(t);
          }
        }

        const primary = primaryCombined.trim();
        if (primary) {
          altSet.add(primary);
          callbacks.onTranscript(primary, Array.from(altSet), anyFinal);
        }
      };

      rec.onerror = (e) => {
        const map: Record<string, string> = {
          'not-allowed': 'Microfone bloqueado pelo navegador. Libere no ícone de cadeado!',
          'service-not-allowed': 'Serviço de voz bloqueado neste navegador. Use Edge ou Chrome.',
          network: 'Reconhecimento de voz precisa de internet (Edge/Chrome).',
          'audio-capture': 'Nenhum microfone ativo encontrado.',
          'no-speech': '',
          aborted: '',
        };
        const msg = map[e.error] ?? `Erro no microfone (${e.error})`;
        if (msg) callbacks.onError?.(msg);
      };

      rec.onend = () => {
        if (this.recognition === rec) {
          this.recognition = null;
          callbacks.onEnd?.();
        }
      };

      this.recognition = rec;
      rec.start();
      return true;
    } catch {
      return false;
    }
  }
}

export const voiceRecognizer = new VoiceRecognizer();
