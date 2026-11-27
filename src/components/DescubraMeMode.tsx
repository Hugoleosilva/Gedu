import React, { useCallback, useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Crown,
  Eye,
  Globe2,
  HelpCircle,
  Lightbulb,
  Mic,
  MicOff,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import { DescubraFilter, DescubraMeItem, InputMode, PlayerConfig } from '../types';
import { shuffleArray } from '../utils/deck';
import { soundEngine } from '../utils/sound';
import {
  isVoiceRecognitionSupported,
  matchesSpokenAnswer,
  requestMicrophonePermission,
  voiceRecognizer,
} from '../utils/voiceRecognition';
import { GamepadPressEvent } from '../hooks/useGamepads';
import { X1ElectronicBanner } from './ElectronicScoreboard';

interface DescubraMeModeProps {
  items: DescubraMeItem[];
  categoryFilter: DescubraFilter;
  players: [PlayerConfig, PlayerConfig];
  targetScore: 15 | 25 | 40;
  inputMode: InputMode;
  muted: boolean;
  lastGamepadEvent: GamepadPressEvent | null;
  gamepadEventSeq: number;
  onToggleMute: () => void;
  onExit: () => void;
}

type DescubraPhase = 'ready' | 'clues' | 'answering' | 'judging' | 'feedback' | 'victory';

const ANSWER_SECONDS = 5;
const SEEN_DESCUBRA_KEY = 'gedu_seen_descubra_v1';

function loadSeenDescubra(): Set<number> {
  try {
    const raw = localStorage.getItem(SEEN_DESCUBRA_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return new Set(parsed.filter((n) => typeof n === 'number'));
  } catch {
    // ignore
  }
  return new Set();
}

function saveSeenDescubra(ids: Set<number>) {
  try {
    localStorage.setItem(SEEN_DESCUBRA_KEY, JSON.stringify(Array.from(ids)));
  } catch {
    // ignore
  }
}

export const DescubraMeMode: React.FC<DescubraMeModeProps> = ({
  items,
  categoryFilter,
  players,
  targetScore,
  inputMode,
  muted,
  lastGamepadEvent,
  gamepadEventSeq,
  onToggleMute,
  onExit,
}) => {
  const seenIdsRef = useRef<Set<number>>(loadSeenDescubra());
  const queueRef = useRef<DescubraMeItem[]>(
    shuffleArray(items.filter((p) => !seenIdsRef.current.has(p.id)))
  );
  const cursorRef = useRef<number>(0);

  const [scores, setScores] = useState<[number, number]>([0, 0]);
  const [roundNum, setRoundNum] = useState(0);
  const [phase, setPhase] = useState<DescubraPhase>('ready');

  const [currentMystery, setCurrentMystery] = useState<DescubraMeItem | null>(null);
  // Para Bandeiras: começa em 0 dicas (só a bandeira = 5 pts!) e vai revelando dicas 1..4 (4, 3, 2, 1 pts)
  // Para Quem Sou Eu: começa em 1 dica (4 pts) e vai revelando dicas 2..4 (3, 2, 1 pts)
  const [revealedCount, setRevealedCount] = useState(1);
  const [showExtraHint, setShowExtraHint] = useState(false);

  const [buzzedPlayer, setBuzzedPlayer] = useState<0 | 1 | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(ANSWER_SECONDS);
  const [timeExpired, setTimeExpired] = useState(false);
  const [judgeFocus, setJudgeFocus] = useState<'yes' | 'no'>('yes');
  const [voiceEnabled, setVoiceEnabled] = useState<boolean>(false);
  const [heardText, setHeardText] = useState<string>('');
  const [micActive, setMicActive] = useState<boolean>(false);
  const [micError, setMicError] = useState<string>('');
  const [feedbackState, setFeedbackState] = useState<{
    player: 0 | 1;
    correct: boolean;
    delta: number;
  } | null>(null);
  const [winner, setWinner] = useState<0 | 1 | null>(null);

  const voiceSupported = isVoiceRecognitionSupported();
  const countdownRef = useRef<number | null>(null);
  const nextTimerRef = useRef<number | null>(null);
  const scoresRef = useRef(scores);
  scoresRef.current = scores;

  const clearTimers = () => {
    if (countdownRef.current) {
      window.clearInterval(countdownRef.current);
      countdownRef.current = null;
    }
    if (nextTimerRef.current) {
      window.clearTimeout(nextTimerRef.current);
      nextTimerRef.current = null;
    }
    voiceRecognizer.stop();
    setMicActive(false);
  };

  useEffect(() => {
    return () => {
      clearTimers();
      soundEngine.stopNarration();
    };
  }, []);

  const drawNextMystery = useCallback((): DescubraMeItem | null => {
    if (items.length === 0) return null;
    if (cursorRef.current >= queueRef.current.length) {
      items.forEach((it) => seenIdsRef.current.delete(it.id));
      saveSeenDescubra(seenIdsRef.current);
      queueRef.current = shuffleArray(items);
      cursorRef.current = 0;
    }
    const picked = queueRef.current[cursorRef.current];
    cursorRef.current += 1;
    seenIdsRef.current.add(picked.id);
    saveSeenDescubra(seenIdsRef.current);
    return picked;
  }, [items]);

  const resolvePlayerForGamepad = useCallback(
    (padIndex: number): 0 | 1 | null => {
      if (players[0].gamepadIndex === padIndex) return 0;
      if (players[1].gamepadIndex === padIndex) return 1;
      if (players[0].gamepadIndex === null && padIndex === 0) return 0;
      if (players[1].gamepadIndex === null && padIndex === 1) return 1;
      return padIndex % 2 === 0 ? 0 : 1;
    },
    [players]
  );

  const pointsAtStake = currentMystery
    ? currentMystery.bandeira
      ? Math.max(1, currentMystery.dicas.length + 1 - revealedCount)
      : Math.max(1, currentMystery.dicas.length - revealedCount + 1)
    : 1;

  const startRound = useCallback(() => {
    clearTimers();
    const mystery = drawNextMystery();
    if (!mystery) return;

    const initialRevealed = mystery.bandeira ? 0 : 1;
    const initialPts = mystery.bandeira ? mystery.dicas.length + 1 : mystery.dicas.length;

    setCurrentMystery(mystery);
    setRevealedCount(initialRevealed);
    setShowExtraHint(false);
    setRoundNum((r) => r + 1);
    setBuzzedPlayer(null);
    setSecondsLeft(ANSWER_SECONDS);
    setTimeExpired(false);
    setFeedbackState(null);
    setPhase('clues');

    soundEngine.playClueReveal(0);
    nextTimerRef.current = window.setTimeout(() => {
      if (mystery.bandeira) {
        soundEngine.speakText(
          `De qual país é esta bandeira? Só olhando a bandeira vale ${initialPts} pontos!`
        );
      } else {
        soundEngine.speakText(
          `Quem sou eu? Categoria ${mystery.categoria}. Dica 1: ${mystery.dicas[0]}. Valendo ${initialPts} pontos!`
        );
      }
    }, 280);
  }, [drawNextMystery]);

  const handleRevealNextClue = useCallback(() => {
    if (phase !== 'clues' || !currentMystery) return;
    if (revealedCount >= currentMystery.dicas.length) return;

    const nextCount = revealedCount + 1;
    const nextPoints = currentMystery.bandeira
      ? Math.max(1, currentMystery.dicas.length + 1 - nextCount)
      : Math.max(1, currentMystery.dicas.length - nextCount + 1);
    setRevealedCount(nextCount);
    soundEngine.playClueReveal(nextCount);
    soundEngine.speakText(
      `Dica ${nextCount}: ${currentMystery.dicas[nextCount - 1]}. Agora valendo ${nextPoints} ${
        nextPoints === 1 ? 'ponto' : 'pontos'
      }!`
    );
  }, [phase, currentMystery, revealedCount]);

  const openJudgeScreen = useCallback((expired = false) => {
    if (countdownRef.current) {
      window.clearInterval(countdownRef.current);
      countdownRef.current = null;
    }
    voiceRecognizer.stop();
    setMicActive(false);
    setTimeExpired(expired);
    setJudgeFocus(expired ? 'no' : 'yes');
    setPhase('judging');
  }, []);

  const triggerBuzzer = useCallback(
    (playerIdx: 0 | 1) => {
      if (phase !== 'clues') return;

      soundEngine.stopNarration();
      soundEngine.playSiren(playerIdx);

      setBuzzedPlayer(playerIdx);
      setSecondsLeft(ANSWER_SECONDS);
      setTimeExpired(false);
      setHeardText('');
      setMicError('');
      setPhase('answering');

      let resolvedByVoice = false;

      if (voiceEnabled && currentMystery) {
        const expected = [currentMystery.nome, ...(currentMystery.aliases || [])];
        const stake = pointsAtStake;
        const started = voiceRecognizer.start({
          onTranscript: (primary, allAlternatives) => {
            setHeardText(primary);
            const matched = allAlternatives.some((alt) => matchesSpokenAnswer(alt, expected));
            if (!resolvedByVoice && matched) {
              resolvedByVoice = true;
              clearTimers();
              const updated: [number, number] = [...scoresRef.current] as [number, number];
              updated[playerIdx] = updated[playerIdx] + stake;
              setScores(updated);
              soundEngine.playCorrect();
              setFeedbackState({ player: playerIdx, correct: true, delta: stake });
              setPhase('feedback');

              if (updated[playerIdx] >= targetScore) {
                nextTimerRef.current = window.setTimeout(() => {
                  setWinner(playerIdx);
                  setPhase('victory');
                  soundEngine.playVictory();
                  confetti({ particleCount: 180, spread: 105, origin: { y: 0.55 } });
                }, 2200);
              } else {
                nextTimerRef.current = window.setTimeout(() => {
                  startRound();
                }, 2900);
              }
            }
          },
          onError: (msg) => setMicError(msg),
          onEnd: () => setMicActive(false),
        });
        setMicActive(started);
      }

      let remaining = ANSWER_SECONDS;
      countdownRef.current = window.setInterval(() => {
        if (resolvedByVoice) return;
        remaining -= 1;
        setSecondsLeft(remaining);
        if (remaining > 0) {
          soundEngine.playCountdownTick(remaining);
        } else {
          if (countdownRef.current) {
            window.clearInterval(countdownRef.current);
            countdownRef.current = null;
          }
          voiceRecognizer.stop();
          setMicActive(false);
          // Ao zerar os 5s mantém a resposta oculta até clicar em MOSTRAR RESPOSTA CERTA!
          setTimeExpired(true);
          soundEngine.playTimeUp();
        }
      }, 1000);
    },
    [phase, voiceEnabled, currentMystery, pointsAtStake, targetScore, startRound]
  );

  const submitJudgement = useCallback(
    (correct: boolean) => {
      if (phase !== 'judging' || buzzedPlayer === null) return;

      const updated: [number, number] = [...scores] as [number, number];
      const delta = correct ? pointsAtStake : -1;

      if (correct) {
        updated[buzzedPlayer] = updated[buzzedPlayer] + pointsAtStake;
        soundEngine.playCorrect();
      } else {
        updated[buzzedPlayer] = Math.max(0, updated[buzzedPlayer] - 1);
        soundEngine.playWrong();
      }

      setScores(updated);
      setFeedbackState({ player: buzzedPlayer, correct, delta });
      setPhase('feedback');

      if (updated[buzzedPlayer] >= targetScore) {
        nextTimerRef.current = window.setTimeout(() => {
          setWinner(buzzedPlayer);
          setPhase('victory');
          soundEngine.playVictory();
          confetti({ particleCount: 180, spread: 105, origin: { y: 0.55 } });
          nextTimerRef.current = window.setTimeout(() => {
            confetti({ particleCount: 120, spread: 120, origin: { y: 0.35 } });
          }, 600);
        }, 2100);
      } else {
        nextTimerRef.current = window.setTimeout(() => {
          startRound();
        }, 2900);
      }
    },
    [phase, buzzedPlayer, scores, pointsAtStake, targetScore, startRound]
  );

  const handleRestart = () => {
    clearTimers();
    soundEngine.stopNarration();
    queueRef.current = shuffleArray(items);
    cursorRef.current = 0;
    setScores([0, 0]);
    setRoundNum(0);
    setCurrentMystery(null);
    setRevealedCount(0);
    setBuzzedPlayer(null);
    setFeedbackState(null);
    setWinner(null);
    setPhase('ready');
  };

  // Joysticks
  useEffect(() => {
    if (!lastGamepadEvent || gamepadEventSeq === 0) return;
    const { gamepadIndex, action } = lastGamepadEvent;
    const owner = resolvePlayerForGamepad(gamepadIndex);

    if (phase === 'ready') {
      if (action === 'BUZZ' || action === 'START') startRound();
      return;
    }

    if (phase === 'clues') {
      if (action === 'RIGHT' || action === 'DOWN' || action === 'START') {
        handleRevealNextClue();
      } else if (action === 'UP') {
        setShowExtraHint(true);
      } else if (action === 'BUZZ' && owner !== null) {
        triggerBuzzer(owner);
      }
      return;
    }

    if (phase === 'answering') {
      if (
        action === 'START' ||
        (timeExpired && action === 'BUZZ') ||
        (buzzedPlayer !== null && owner !== null && owner !== buzzedPlayer && action === 'BUZZ')
      ) {
        openJudgeScreen(timeExpired);
      }
      return;
    }

    if (phase === 'judging' && buzzedPlayer !== null) {
      const judgePlayer: 0 | 1 = buzzedPlayer === 0 ? 1 : 0;
      if (owner === judgePlayer) {
        if (action === 'LEFT' || action === 'UP') setJudgeFocus('yes');
        else if (action === 'RIGHT' || action === 'DOWN') setJudgeFocus('no');
        else if (action === 'BUZZ' || action === 'START') submitJudgement(judgeFocus === 'yes');
      }
      return;
    }

    if (phase === 'victory' && (action === 'BUZZ' || action === 'START')) {
      handleRestart();
    }
  }, [
    gamepadEventSeq,
    lastGamepadEvent,
    phase,
    buzzedPlayer,
    judgeFocus,
    timeExpired,
    resolvePlayerForGamepad,
    startRound,
    handleRevealNextClue,
    triggerBuzzer,
    openJudgeScreen,
    submitJudgement,
  ]);

  // Teclado (apenas Setas + Enter)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const key = e.key.toLowerCase();

      if (phase === 'ready' && (key === 'enter' || key === ' ')) {
        e.preventDefault();
        startRound();
      } else if (phase === 'clues') {
        if (key === 'arrowleft') {
          e.preventDefault();
          triggerBuzzer(0);
        } else if (key === 'arrowright') {
          e.preventDefault();
          triggerBuzzer(1);
        } else if (key === 'enter' || key === 'arrowdown' || key === ' ') {
          e.preventDefault();
          handleRevealNextClue();
        } else if (key === 'arrowup') {
          e.preventDefault();
          setShowExtraHint(true);
        }
      } else if (phase === 'answering' && (key === 'enter' || key === ' ')) {
        e.preventDefault();
        openJudgeScreen(timeExpired);
      } else if (phase === 'judging') {
        if (key === 'arrowleft' || key === 'arrowup') {
          e.preventDefault();
          setJudgeFocus('yes');
        } else if (key === 'arrowright' || key === 'arrowdown') {
          e.preventDefault();
          setJudgeFocus('no');
        } else if (key === 'enter') {
          e.preventDefault();
          submitJudgement(judgeFocus === 'yes');
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    phase,
    judgeFocus,
    timeExpired,
    startRound,
    triggerBuzzer,
    handleRevealNextClue,
    openJudgeScreen,
    submitJudgement,
  ]);

  const judgePlayerIndex: 0 | 1 | null = buzzedPlayer === null ? null : buzzedPlayer === 0 ? 1 : 0;
  const hasMoreClues = currentMystery ? revealedCount < currentMystery.dicas.length : false;
  const modeLabel =
    categoryFilter === 'bandeiras'
      ? '🌍 BANDEIRAS & PAÍSES'
      : categoryFilter === 'quem_sou_eu'
        ? '🦁 QUEM SOU EU?'
        : '🌍 BANDEIRAS & QUEM SOU EU?';

  return (
    <div className="buzzer-mode-shell descubra-shell">
      <header className="board-hud-bar buzzer-hud">
        <button type="button" className="icon-pill-btn" onClick={onExit}>
          <ArrowLeft size={18} />
          <span>Menu</span>
        </button>

        <div className="buzzer-show-badge">
          <Globe2 size={18} color="#38bdf8" />
          <span>DESCUBRA-ME • {modeLabel}</span>
          <span className="target-pill">META: {targetScore} PONTOS</span>
          {roundNum > 0 && <span className="round-pill">MISTÉRIO #{roundNum}</span>}
        </div>

        <div className="topbar-right">
          {voiceSupported && (
            <button
              type="button"
              className={`icon-pill-btn ${voiceEnabled ? 'pill-active-green' : ''}`}
              onClick={async () => {
                if (voiceEnabled) {
                  setVoiceEnabled(false);
                  setMicError('');
                  voiceRecognizer.stop();
                  return;
                }
                const perm = await requestMicrophonePermission();
                if (perm.ok) {
                  setMicError('');
                  setVoiceEnabled(true);
                } else {
                  setMicError(perm.error || 'Erro ao liberar microfone.');
                }
              }}
            >
              {voiceEnabled ? <Mic size={17} /> : <MicOff size={17} />}
              <span>Voz (Mic): {voiceEnabled ? 'ON' : 'OFF'}</span>
            </button>
          )}
          <button type="button" className="icon-pill-btn" onClick={handleRestart} title="Reiniciar placar">
            <RotateCcw size={18} />
          </button>
          <button type="button" className="icon-pill-btn" onClick={onToggleMute} title="Som">
            {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>
        </div>
      </header>

      <X1ElectronicBanner
        players={players}
        scores={scores}
        targetScore={targetScore}
        litPlayer={buzzedPlayer}
        modeSubtitle={`ATÉ ${targetScore} PTS`}
      />

      <main className="buzzer-arena">
        {/* SIRENE J1 */}
        <div
          className={`siren-pedestal ${
            buzzedPlayer === 0
              ? 'siren-lit'
              : buzzedPlayer === 1
                ? 'siren-locked'
                : phase === 'clues'
                  ? 'siren-armed'
                  : ''
          }`}
          style={{ '--p-color': players[0].color } as React.CSSProperties}
        >
          <div className="siren-player-title">{players[0].name}</div>
          <button
            type="button"
            className="siren-dome-btn"
            disabled={phase !== 'clues'}
            onClick={() => triggerBuzzer(0)}
          >
            <div className="siren-beacon-rays" />
            <div className="siren-dome-glass">
              <div className="siren-dome-core" />
              <span className="siren-dome-label">
                {buzzedPlayer === 0
                  ? 'BATEU!'
                  : buzzedPlayer === 1
                    ? 'TRAVADO'
                    : phase === 'clues'
                      ? 'EU SEI!'
                      : 'PRONTO'}
              </span>
            </div>
            <div className="siren-base-ring" />
          </button>
          <div className="siren-control-hint">
            {inputMode === 'keyboard' ? 'Seta ←' : 'Joystick 1'}
          </div>

          {phase === 'feedback' && feedbackState?.player === 0 && (
            <div
              className={`${feedbackState.correct ? 'point-plus-badge' : 'pie-splat-badge'} animate-pop`}
            >
              {feedbackState.correct ? `⭐ +${feedbackState.delta} PTS!` : '🎈 -1 PONTO!'}
            </div>
          )}
        </div>

        {/* PALCO CENTRAL */}
        <div className="buzzer-center-stage">
          {phase === 'ready' && (
            <div className="center-ready-card animate-pop">
              <div className="ready-emoji">
                {categoryFilter === 'bandeiras' ? '🌍🏳️' : categoryFilter === 'quem_sou_eu' ? '🦁🚀' : '🌍🦁'}
              </div>
              <h2>Descubra com menos dicas!</h2>
              <p>
                {categoryFilter === 'bandeiras'
                  ? 'Veja a bandeira real do país e vá revelando dicas (continente, língua, curiosidade, capital). Quanto menos dicas precisar, mais pontos ganha!'
                  : 'Bandeiras reais de países e cartas de "Quem Sou Eu?" (Animais, Planetas, Profissões)! Quanto menos dicas abrir, mais pontos você ganha!'}
              </p>
              <button type="button" className="btn-start-mode btn-start-descubra" onClick={startRound}>
                <Play size={22} fill="currentColor" />
                COMEÇAR MISTÉRIO
              </button>
              <span className="tiny-hint">
                {inputMode === 'keyboard'
                  ? 'Enter começa / abre próxima dica • Setas ← e → batem as sirenes'
                  : 'Qualquer botão começa • Direcional → revela a próxima dica'}
              </span>
            </div>
          )}

          {phase === 'clues' && currentMystery && (
            <div className="descubra-clues-card animate-card-in">
              <div className="descubra-top-bar">
                <span className="descubra-intro-text">
                  {currentMystery.bandeira
                    ? '🌍 DE QUAL PAÍS É ESTA BANDEIRA?'
                    : `🔍 QUEM SOU EU? • ${currentMystery.categoria.toUpperCase()}`}
                </span>
                <span className="points-stake-pill">
                  VALENDO +{pointsAtStake} {pointsAtStake === 1 ? 'PONTO' : 'PONTOS'}
                </span>
              </div>

              {currentMystery.bandeira && (
                <div className="descubra-flag-hero animate-pop">
                  <img
                    src={`/bandeiras/${currentMystery.bandeira.toLowerCase()}.png`}
                    alt="Bandeira misteriosa"
                    className="descubra-flag-img"
                  />
                </div>
              )}

              {/* Cards de Dicas Progressivas */}
              <div className="clues-cards-grid">
                {currentMystery.dicas.map((clue, idx) => {
                  const isRevealed = idx < revealedCount;
                  const isLatest = idx === revealedCount - 1;
                  return (
                    <div
                      key={idx}
                      className={`clue-card-box ${
                        isRevealed ? (isLatest ? 'clue-latest' : 'clue-revealed') : 'clue-locked'
                      }`}
                    >
                      <span className="clue-num-badge">DICA {idx + 1}</span>
                      {isRevealed ? (
                        <p className="clue-text">{clue}</p>
                      ) : (
                        <span className="clue-locked-q">?</span>
                      )}
                    </div>
                  );
                })}
              </div>

              {showExtraHint && (
                <div className="extra-hint-banner animate-pop">
                  💡 <strong>Dica Extra:</strong> {currentMystery.dicaExtra}
                </div>
              )}

              <div className="descubra-controls-row">
                {hasMoreClues ? (
                  <button
                    type="button"
                    className="dock-primary-btn"
                    onClick={handleRevealNextClue}
                  >
                    <span>REVELAR DICA {revealedCount + 1}</span>
                    <ArrowRight size={20} />
                  </button>
                ) : (
                  <button type="button" className="mini-pill-action" onClick={startRound}>
                    Ninguém acertou — Próximo mistério
                  </button>
                )}

                {!showExtraHint && (
                  <button
                    type="button"
                    className="mini-pill-action"
                    onClick={() => setShowExtraHint(true)}
                  >
                    <HelpCircle size={16} /> Dica Extra
                  </button>
                )}
              </div>

              <span className="tiny-hint">
                {inputMode === 'keyboard'
                  ? 'Sabe a resposta? Setas ← ou →! Quer outra dica? Aperte Enter ou ↓.'
                  : 'Sabe a resposta? Aperte qualquer botão no joystick! Quer outra dica? Direcional →.'}
              </span>
            </div>
          )}

          {phase === 'answering' && buzzedPlayer !== null && (
            <div
              className="center-countdown-card animate-pop"
              style={{ '--p-color': players[buzzedPlayer].color } as React.CSSProperties}
            >
              <span className="buzzed-who-pill" style={{ background: players[buzzedPlayer].color }}>
                🚨 {players[buzzedPlayer].name.toUpperCase()} BATEU! (VALENDO +{pointsAtStake} PTS)
              </span>

              {timeExpired && <div className="time-expired-banner">⏰ TEMPO ESGOTADO (5s)!</div>}

              <div className={`countdown-ring ${secondsLeft <= 2 ? 'countdown-danger' : ''}`}>
                <span className="countdown-number">{secondsLeft}</span>
                <span className="countdown-unit">{timeExpired ? 'ESGOTADO' : 'SEGUNDOS'}</span>
              </div>

              <p className="countdown-instruction">
                {timeExpired
                  ? 'Tempo encerrado! Clique abaixo para revelar a resposta certa.'
                  : 'Fale sua resposta em voz alta agora!'}
              </p>

              {voiceEnabled && (
                <div className={`mic-live-box ${micActive ? 'mic-listening' : ''}`}>
                  <Mic size={18} />
                  <span>
                    {micError
                      ? `⚠️ ${micError}`
                      : heardText
                        ? `Ouvido: "${heardText}"`
                        : timeExpired
                          ? 'Microfone encerrado.'
                          : micActive
                            ? 'Microfone ouvindo...'
                            : 'Aguardando microfone...'}
                  </span>
                </div>
              )}

              <button
                type="button"
                className="action-btn-primary reveal-early-btn"
                onClick={() => openJudgeScreen(timeExpired)}
              >
                <Eye size={20} />
                <span>
                  {timeExpired ? 'MOSTRAR RESPOSTA CERTA' : 'JÁ RESPONDEU — MOSTRAR RESPOSTA CERTA'}
                </span>
              </button>
            </div>
          )}

          {phase === 'judging' && currentMystery && buzzedPlayer !== null && judgePlayerIndex !== null && (
            <div className="center-judge-card animate-pop">
              {timeExpired && <div className="time-expired-banner">⏰ TEMPO ESGOTADO (5s)!</div>}
              {heardText && (
                <div className="mic-recap-pill">🎙️ Microfone ouviu: "{heardText}"</div>
              )}

              <div className="judge-correct-box">
                <span className="judge-correct-label">A RESPOSTA CERTA É:</span>
                <div className="judge-correct-answer">
                  {currentMystery.emoji ? `${currentMystery.emoji} ` : ''}
                  {currentMystery.nome}
                </div>
                <div className="mystery-submeta">{currentMystery.subtitulo}</div>
                {currentMystery.explicacao && (
                  <div className="prof-tip-box" style={{ marginTop: 10 }}>
                    <Lightbulb size={18} color="#fde047" className="prof-tip-icon" />
                    <span>
                      <strong>Dica do Prof.:</strong> {currentMystery.explicacao}
                    </span>
                  </div>
                )}
              </div>

              <div className="judge-prompt">
                <span
                  className="judge-ref-badge"
                  style={{ background: players[judgePlayerIndex].color }}
                >
                  {players[judgePlayerIndex].name} CONFIRMA:
                </span>
                <strong>
                  {players[buzzedPlayer].name} acertou? (Vale +{pointsAtStake} pts)
                </strong>
              </div>

              <div className="judge-buttons-row">
                <button
                  type="button"
                  className={`judge-btn judge-btn-yes ${judgeFocus === 'yes' ? 'judge-btn-focused' : ''}`}
                  onClick={() => submitJudgement(true)}
                >
                  <CheckCircle2 size={28} />
                  <div>
                    <strong>ACERTOU</strong>
                    <span>
                      +{pointsAtStake} {pointsAtStake === 1 ? 'ponto' : 'pontos'}
                    </span>
                  </div>
                </button>

                <button
                  type="button"
                  className={`judge-btn judge-btn-no ${judgeFocus === 'no' ? 'judge-btn-focused' : ''}`}
                  onClick={() => submitJudgement(false)}
                >
                  <XCircle size={28} />
                  <div>
                    <strong>ERROU</strong>
                    <span>-1 ponto</span>
                  </div>
                </button>
              </div>
            </div>
          )}

          {phase === 'feedback' && feedbackState && currentMystery && (
            <div
              className={`center-feedback-card animate-pop ${
                feedbackState.correct ? 'fb-correct' : 'fb-wrong'
              }`}
            >
              <div className="fb-emoji">{feedbackState.correct ? '🎉⭐' : '🎈💡'}</div>
              <div className="fb-reason">
                {feedbackState.correct
                  ? `ACERTOU! ERA ${currentMystery.nome.toUpperCase()} (+${feedbackState.delta} PTS)`
                  : `QUASE LÁ! ERA ${currentMystery.nome.toUpperCase()} (-1 PT)`}
              </div>
              {currentMystery.explicacao && (
                <div className="prof-tip-box">
                  <Lightbulb size={18} color="#fde047" className="prof-tip-icon" />
                  <span>
                    <strong>Dica do Prof.:</strong> {currentMystery.explicacao}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* SIRENE J2 */}
        <div
          className={`siren-pedestal ${
            buzzedPlayer === 1
              ? 'siren-lit'
              : buzzedPlayer === 0
                ? 'siren-locked'
                : phase === 'clues'
                  ? 'siren-armed'
                  : ''
          }`}
          style={{ '--p-color': players[1].color } as React.CSSProperties}
        >
          <div className="siren-player-title">{players[1].name}</div>
          <button
            type="button"
            className="siren-dome-btn"
            disabled={phase !== 'clues'}
            onClick={() => triggerBuzzer(1)}
          >
            <div className="siren-beacon-rays" />
            <div className="siren-dome-glass">
              <div className="siren-dome-core" />
              <span className="siren-dome-label">
                {buzzedPlayer === 1
                  ? 'BATEU!'
                  : buzzedPlayer === 0
                    ? 'TRAVADO'
                    : phase === 'clues'
                      ? 'EU SEI!'
                      : 'PRONTO'}
              </span>
            </div>
            <div className="siren-base-ring" />
          </button>
          <div className="siren-control-hint">
            {inputMode === 'keyboard' ? 'Seta →' : 'Joystick 2'}
          </div>

          {phase === 'feedback' && feedbackState?.player === 1 && (
            <div
              className={`${feedbackState.correct ? 'point-plus-badge' : 'pie-splat-badge'} animate-pop`}
            >
              {feedbackState.correct ? `⭐ +${feedbackState.delta} PTS!` : '🎈 -1 PONTO!'}
            </div>
          )}
        </div>
      </main>

      {phase === 'victory' && winner !== null && (
        <div className="victory-overlay">
          <div className="victory-card animate-pop">
            <Crown size={76} color="#facc15" fill="#fde047" />
            <span className="victory-eyebrow">🏆 CAMPEÃO DO DESCUBRA-ME GEDU!</span>
            <h1 style={{ color: players[winner].color }}>{players[winner].name}</h1>
            <p>
              Placar final: <strong>{scores[0]}</strong> × <strong>{scores[1]}</strong> pontos!
            </p>
            <div className="victory-actions">
              <button
                type="button"
                className="btn-start-mode btn-start-descubra"
                onClick={handleRestart}
              >
                REVANCHE
              </button>
              <button type="button" className="icon-pill-btn large" onClick={onExit}>
                VOLTAR AO MENU
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
