import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  ArrowRight,
  Crown,
  Dices,
  MessageSquareText,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  DIFFICULTY_META,
  DifficultyFilter,
  InputMode,
  OptionKey,
  PlayerConfig,
  Question,
  THEME_META,
  ThemeId,
} from '../types';
import { buildBoardSpaces, FINISH_INDEX, TOTAL_NUMBERED_SPACES } from '../data/boardPath';
import { QuestionDeck, rollFairDice } from '../utils/deck';
import { soundEngine } from '../utils/sound';
import {
  BoardSoloRecordEntry,
  getBestBoardSoloTurns,
  getBoardSoloRecords,
  saveBoardSoloRecord,
} from '../utils/records';
import { GamepadPressEvent } from '../hooks/useGamepads';
import { Dice3D } from './Dice3D';
import { QuestionCard } from './QuestionCard';
import { BoardSidePlayerCard, LedScoreDisplay } from './ElectronicScoreboard';

interface BoardModeProps {
  questions: Question[];
  allQuestions: Question[];
  selectedThemes: ThemeId[];
  difficulty: DifficultyFilter;
  players: PlayerConfig[];
  inputMode: InputMode;
  muted: boolean;
  readOptionsAudio: boolean;
  lastGamepadEvent: GamepadPressEvent | null;
  gamepadEventSeq: number;
  onToggleMute: () => void;
  onToggleReadOptions: () => void;
  onExit: () => void;
}

type BoardPhase =
  | 'ready_roll'
  | 'rolling'
  | 'moving'
  | 'question'
  | 'result'
  | 'returning'
  | 'victory';

const OPTION_KEYS: OptionKey[] = ['A', 'B', 'C', 'D'];

export const BoardMode: React.FC<BoardModeProps> = ({
  questions,
  allQuestions,
  selectedThemes,
  difficulty,
  players,
  inputMode,
  muted,
  readOptionsAudio,
  lastGamepadEvent,
  gamepadEventSeq,
  onToggleMute,
  onToggleReadOptions,
  onExit,
}) => {
  const boardSpaces = useMemo(() => buildBoardSpaces(selectedThemes), [selectedThemes]);
  const deckRef = useRef<QuestionDeck>(new QuestionDeck(questions, allQuestions));
  const isSolo = players.length === 1;

  const [positions, setPositions] = useState<number[]>(() => players.map(() => 0));
  const [correctCounts, setCorrectCounts] = useState<number[]>(() => players.map(() => 0));
  const [soloTurns, setSoloTurns] = useState(0);
  const [soloTotalQuestions, setSoloTotalQuestions] = useState(0);
  const [bestBoardTurns, setBestBoardTurns] = useState<number | null>(() => getBestBoardSoloTurns());
  const [soloBoardRecords, setSoloBoardRecords] = useState<BoardSoloRecordEntry[]>(() =>
    getBoardSoloRecords()
  );
  const [isNewSoloRecord, setIsNewSoloRecord] = useState(false);
  const [turnIndex, setTurnIndex] = useState(0);
  const [phase, setPhase] = useState<BoardPhase>('ready_roll');

  const [diceValue, setDiceValue] = useState(1);
  const [stepsRemaining, setStepsRemaining] = useState(0);
  const [originPos, setOriginPos] = useState(0);
  const [targetPos, setTargetPos] = useState(0);

  const [activeQuestion, setActiveQuestion] = useState<Question | null>(null);
  const [selectedOption, setSelectedOption] = useState<OptionKey | null>(null);
  const [focusedOptIndex, setFocusedOptIndex] = useState(-1); // -1 = nenhuma opção marcada ainda
  const [wasCorrect, setWasCorrect] = useState<boolean | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [winnerIndex, setWinnerIndex] = useState<number | null>(null);
  const [bannerMsg, setBannerMsg] = useState<string>('');

  const timersRef = useRef<number[]>([]);
  const clearAllTimers = () => {
    timersRef.current.forEach((t) => window.clearTimeout(t));
    timersRef.current = [];
  };
  const schedule = (fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  };

  useEffect(() => {
    return () => {
      clearAllTimers();
      soundEngine.stopNarration();
    };
  }, []);

  const currentPlayer = players[turnIndex];
  const currentPos = positions[turnIndex] ?? 0;

  const isGamepadAllowedForTurn = useCallback(
    (padIndex: number) => {
      if (currentPlayer.gamepadIndex === null) return true;
      return currentPlayer.gamepadIndex === padIndex;
    },
    [currentPlayer]
  );

  const openQuestionForSpace = useCallback(
    (spaceIndex: number) => {
      const space = boardSpaces[spaceIndex];
      const theme: ThemeId = space.theme ?? selectedThemes[0] ?? 1;
      const card = deckRef.current.drawByTheme(theme, difficulty);
      if (!card) return;

      setActiveQuestion(card);
      setSelectedOption(null);
      setFocusedOptIndex(-1);
      setWasCorrect(null);
      setPhase('question');
      soundEngine.playCardFlip();

      schedule(() => {
        soundEngine.speakQuestion(
          card.pergunta,
          card.audio,
          {
            onStart: () => setIsSpeaking(true),
            onEnd: () => setIsSpeaking(false),
          },
          readOptionsAudio ? card.opcoes : null
        );
      }, 320);
    },
    [boardSpaces, selectedThemes, difficulty, readOptionsAudio]
  );

  const handleRollDice = useCallback(() => {
    if (phase !== 'ready_roll') return;
    if (isSolo) setSoloTurns((t) => t + 1);
    setPhase('rolling');
    setBannerMsg('Girando o dado...');

    let ticks = 0;
    const totalTicks = 13;
    const finalRoll = rollFairDice();

    const tickLoop = () => {
      ticks++;
      if (ticks < totalTicks) {
        setDiceValue(rollFairDice());
        soundEngine.playDiceTick();
        schedule(tickLoop, 62 + ticks * 8);
      } else {
        setDiceValue(finalRoll);
        soundEngine.playDiceLand();
        const startPos = positions[turnIndex];
        const destPos = Math.min(FINISH_INDEX, startPos + finalRoll);
        const actualSteps = Math.max(1, destPos - startPos);

        setOriginPos(startPos);
        setTargetPos(destPos);
        setStepsRemaining(actualSteps);
        setPhase('moving');
        setBannerMsg(
          `Tirou ${finalRoll}! Avance ${actualSteps} ${actualSteps === 1 ? 'casa' : 'casas'} na Ilha!`
        );
      }
    };

    tickLoop();
  }, [phase, isSolo, positions, turnIndex]);

  const handleStepForward = useCallback(() => {
    if (phase !== 'moving' || stepsRemaining <= 0) return;

    const nextPos = Math.min(FINISH_INDEX, positions[turnIndex] + 1);
    const nextRemaining = stepsRemaining - 1;

    setPositions((prev) => {
      const copy = [...prev];
      copy[turnIndex] = nextPos;
      return copy;
    });
    setStepsRemaining(nextRemaining);
    soundEngine.playStep(diceValue - nextRemaining);

    if (nextRemaining === 0) {
      setBannerMsg(
        nextPos === FINISH_INDEX
          ? 'CHEGOU AO TESOURO! Acerte a pergunta final para vencer a aventura!'
          : `Casa ${nextPos} — Abrindo desafio...`
      );
      schedule(() => {
        openQuestionForSpace(nextPos);
      }, 500);
    } else {
      setBannerMsg(
        `Faltam ${nextRemaining} ${nextRemaining === 1 ? 'casa' : 'casas'}! Continue avançando!`
      );
    }
  }, [phase, stepsRemaining, positions, turnIndex, diceValue, openQuestionForSpace]);

  const handleConfirmAnswer = useCallback(
    (opt: OptionKey) => {
      if (phase !== 'question' || !activeQuestion) return;

      soundEngine.stopNarration();
      setIsSpeaking(false);
      setSelectedOption(opt);
      const ok = opt === activeQuestion.correta;
      setWasCorrect(ok);
      setPhase('result');

      const correctAnswerText = activeQuestion.opcoes[activeQuestion.correta];
      const nextSoloTotal = soloTotalQuestions + 1;
      if (isSolo) setSoloTotalQuestions(nextSoloTotal);

      if (ok) {
        soundEngine.playCorrect();
        const nextHits = (correctCounts[turnIndex] ?? 0) + 1;
        setCorrectCounts((prev) => prev.map((c, i) => (i === turnIndex ? c + 1 : c)));

        const arrivedAtFinish = positions[turnIndex] >= FINISH_INDEX;
        if (arrivedAtFinish) {
          setBannerMsg(`🏆 TESOURO CONQUISTADO! ${currentPlayer.name} É CAMPEÃO!`);
          schedule(() => {
            if (isSolo) {
              const acc = nextSoloTotal > 0 ? Math.round((nextHits / nextSoloTotal) * 100) : 100;
              const saved = saveBoardSoloRecord({
                playerName: currentPlayer.name,
                turns: Math.max(1, soloTurns),
                hits: nextHits,
                totalQuestions: nextSoloTotal,
                accuracy: acc,
              });
              setIsNewSoloRecord(saved.isNewRecord);
              setSoloBoardRecords(saved.topRecords);
              setBestBoardTurns(getBestBoardSoloTurns());
            }
            setWinnerIndex(turnIndex);
            setPhase('victory');
            soundEngine.playVictory();
            confetti({ particleCount: 160, spread: 95, origin: { y: 0.55 } });
            schedule(() => confetti({ particleCount: 110, spread: 120, origin: { y: 0.4 } }), 650);
          }, 2600);
        } else {
          setBannerMsg(`⭐ MANDOU BEM! ${currentPlayer.name} conquistou a casa ${positions[turnIndex]}!`);
          schedule(() => {
            setActiveQuestion(null);
            setTurnIndex((prev) => (prev + 1) % players.length);
            setPhase('ready_roll');
            setBannerMsg('');
          }, 3400);
        }
      } else {
        soundEngine.playWrong();
        setBannerMsg(
          `Quase lá! Resposta certa: ${correctAnswerText}. Voltando para ${
            originPos === 0 ? 'a Partida' : `a casa ${originPos}`
          }!`
        );
        schedule(() => {
          setActiveQuestion(null);
          setPhase('returning');

          let cursor = positions[turnIndex];
          const stepBackLoop = () => {
            if (cursor > originPos) {
              cursor--;
              const snapshot = cursor;
              setPositions((prev) => {
                const copy = [...prev];
                copy[turnIndex] = snapshot;
                return copy;
              });
              soundEngine.playStepBack();
              schedule(stepBackLoop, 200);
            } else {
              schedule(() => {
                setTurnIndex((prev) => (prev + 1) % players.length);
                setPhase('ready_roll');
                setBannerMsg('');
              }, 480);
            }
          };
          stepBackLoop();
        }, 3600);
      }
    },
    [
      phase,
      activeQuestion,
      positions,
      turnIndex,
      currentPlayer,
      originPos,
      players.length,
      isSolo,
      soloTurns,
      soloTotalQuestions,
      correctCounts,
    ]
  );

  const handleRestart = () => {
    clearAllTimers();
    soundEngine.stopNarration();
    deckRef.current.reset();
    setPositions(players.map(() => 0));
    setCorrectCounts(players.map(() => 0));
    setSoloTurns(0);
    setSoloTotalQuestions(0);
    setIsNewSoloRecord(false);
    setTurnIndex(0);
    setPhase('ready_roll');
    setDiceValue(1);
    setStepsRemaining(0);
    setActiveQuestion(null);
    setWinnerIndex(null);
    setBannerMsg('');
  };

  // Controle por Gamepad (direcional navega + qualquer botão joga dado/avança/confirma)
  useEffect(() => {
    if (!lastGamepadEvent || gamepadEventSeq === 0) return;
    const { action } = lastGamepadEvent;

    if (phase === 'victory') {
      if (action === 'BUZZ' || action === 'START') handleRestart();
      return;
    }

    if (!isGamepadAllowedForTurn(lastGamepadEvent.gamepadIndex)) return;

    if (phase === 'ready_roll') {
      if (action === 'BUZZ' || action === 'START') handleRollDice();
      return;
    }

    if (phase === 'moving') {
      if (
        action === 'RIGHT' ||
        action === 'UP' ||
        action === 'DOWN' ||
        action === 'LEFT' ||
        action === 'BUZZ'
      ) {
        handleStepForward();
      }
      return;
    }

    if (phase === 'question') {
      if (action === 'UP' || action === 'LEFT') setFocusedOptIndex((i) => (i < 0 ? 3 : (i + 3) % 4));
      else if (action === 'DOWN' || action === 'RIGHT') setFocusedOptIndex((i) => (i < 0 ? 0 : (i + 1) % 4));
      else if (action === 'BUZZ' || action === 'START') {
        if (focusedOptIndex >= 0) handleConfirmAnswer(OPTION_KEYS[focusedOptIndex]);
      }
    }
  }, [
    gamepadEventSeq,
    lastGamepadEvent,
    phase,
    isGamepadAllowedForTurn,
    handleRollDice,
    handleStepForward,
    handleConfirmAnswer,
    focusedOptIndex,
  ]);

  // Controle por Teclado (apenas Setas + Enter)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const key = e.key.toLowerCase();

      if (phase === 'ready_roll' && (key === 'enter' || key === ' ')) {
        e.preventDefault();
        handleRollDice();
      } else if (
        phase === 'moving' &&
        (key === 'enter' ||
          key === ' ' ||
          key === 'arrowright' ||
          key === 'arrowup' ||
          key === 'arrowdown' ||
          key === 'arrowleft')
      ) {
        e.preventDefault();
        handleStepForward();
      } else if (phase === 'question') {
        if (key === 'arrowup' || key === 'arrowleft') {
          e.preventDefault();
          setFocusedOptIndex((i) => (i < 0 ? 3 : (i + 3) % 4));
        } else if (key === 'arrowdown' || key === 'arrowright') {
          e.preventDefault();
          setFocusedOptIndex((i) => (i < 0 ? 0 : (i + 1) % 4));
        } else if (key === 'enter') {
          e.preventDefault();
          if (focusedOptIndex >= 0) handleConfirmAnswer(OPTION_KEYS[focusedOptIndex]);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, handleRollDice, handleStepForward, handleConfirmAnswer, focusedOptIndex]);

  const trackPathD = useMemo(() => {
    return boardSpaces.map((sp, i) => `${i === 0 ? 'M' : 'L'} ${sp.x} ${sp.y}`).join(' ');
  }, [boardSpaces]);

  const pinsBySpace = useMemo(() => {
    const map = new Map<number, number[]>();
    positions.forEach((pos, pIdx) => {
      const list = map.get(pos) || [];
      list.push(pIdx);
      map.set(pos, list);
    });
    return map;
  }, [positions]);

  const nextStepIndex = phase === 'moving' ? Math.min(FINISH_INDEX, currentPos + 1) : -1;

  const leftPlayers = players
    .map((player, index) => ({ player, index }))
    .filter(({ index }) => index % 2 === 0);
  const rightPlayers = players
    .map((player, index) => ({ player, index }))
    .filter(({ index }) => index % 2 === 1);

  return (
    <div className="board-mode-shell">
      <header className="board-hud-bar">
        <button type="button" className="icon-pill-btn" onClick={onExit}>
          <ArrowLeft size={18} />
          <span>Menu</span>
        </button>

        <div className="buzzer-show-badge">
          <Dices size={18} color="#fde047" />
          <span>ILHA DA AVENTURA</span>
          <span className="target-pill">{TOTAL_NUMBERED_SPACES} CASAS</span>
          <span className="round-pill">{DIFFICULTY_META[difficulty].shortLabel}</span>
          <span className="round-pill">VEZ: {currentPlayer.name.toUpperCase()}</span>
        </div>

        <div className="topbar-right">
          <button
            type="button"
            className={`icon-pill-btn ${readOptionsAudio ? 'pill-active-green' : ''}`}
            onClick={onToggleReadOptions}
            title="Ler opções A, B, C, D em áudio"
          >
            <MessageSquareText size={17} />
            <span>Áudio Opções: {readOptionsAudio ? 'ON' : 'OFF'}</span>
          </button>
          <button type="button" className="icon-pill-btn" onClick={handleRestart} title="Reiniciar partida">
            <RotateCcw size={18} />
          </button>
          <button type="button" className="icon-pill-btn" onClick={onToggleMute} title="Som">
            {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>
        </div>
      </header>

      {/* Palco 3 Colunas: J1 (Esquerda) + Ilha da Aventura 60 Casas (Centro) + J2/Solo (Direita) */}
      <div className="board-stage">
        <div className="board-arena-3col">
          <aside className="board-side-column">
            {leftPlayers.map(({ player, index }) => (
              <BoardSidePlayerCard
                key={player.id}
                player={player}
                playerNumber={index + 1}
                position={positions[index]}
                totalSpaces={FINISH_INDEX}
                correctCount={correctCounts[index]}
                isTurn={index === turnIndex && phase !== 'victory'}
                side="left"
                compact={players.length > 2}
              />
            ))}
          </aside>

          {/* Tabuleiro Ilha/Trilha da Aventura (60 casas coloridas) */}
          <div className="stadium-board-wrap">
            <svg
              viewBox="0 0 1000 560"
              className="stadium-svg"
              role="img"
              aria-label="Tabuleiro Ilha da Aventura Gedu com 60 casas"
            >
              <defs>
                <linearGradient id="geduOcean" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#0284c7" />
                  <stop offset="50%" stopColor="#0369a1" />
                  <stop offset="100%" stopColor="#0c4a6e" />
                </linearGradient>
                <radialGradient id="geduIslandSand" cx="50%" cy="50%" r="54%">
                  <stop offset="0%" stopColor="#fde68a" />
                  <stop offset="82%" stopColor="#f59e0b" />
                  <stop offset="100%" stopColor="#d97706" />
                </radialGradient>
                <radialGradient id="geduIslandGrass" cx="50%" cy="46%" r="55%">
                  <stop offset="0%" stopColor="#4ade80" />
                  <stop offset="65%" stopColor="#22c55e" />
                  <stop offset="100%" stopColor="#15803d" />
                </radialGradient>
                <filter id="pinShadow" x="-40%" y="-40%" width="180%" height="180%">
                  <feDropShadow dx="0" dy="4" stdDeviation="3" floodColor="#000" floodOpacity="0.6" />
                </filter>
              </defs>

              {/* Oceano tropical vibrante */}
              <rect x="0" y="0" width="1000" height="560" rx="28" fill="url(#geduOcean)" stroke="#38bdf8" strokeWidth="4" />

              {/* Ondinhas suaves no oceano */}
              <g stroke="#bae6fd" strokeWidth="2.4" fill="none" opacity="0.28" strokeLinecap="round">
                <path d="M22 44 Q40 34 58 44 T94 44" />
                <path d="M880 34 Q900 24 920 34 T960 34" />
                <path d="M26 520 Q46 510 66 520 T106 520" />
                <path d="M876 524 Q896 514 916 524 T956 524" />
                <path d="M440 22 Q462 12 484 22 T528 22" />
              </g>

              {/* Praia de areia dourada da Ilha */}
              <rect x="26" y="28" width="948" height="504" rx="46" fill="url(#geduIslandSand)" />

              {/* Gramado verde vibrante da Ilha da Aventura */}
              <rect x="42" y="42" width="916" height="476" rx="38" fill="url(#geduIslandGrass)" />

              {/* Árvores e flores decorativas nas bordas livres */}
              <g opacity="0.88">
                {/* Coqueiro canto superior esquerdo */}
                <circle cx="72" cy="84" r="14" fill="#166534" />
                <circle cx="80" cy="76" r="10" fill="#15803d" />
                {/* Coqueiro canto inferior esquerdo */}
                <circle cx="84" cy="468" r="16" fill="#166534" />
                <circle cx="94" cy="458" r="11" fill="#22c55e" />
                {/* Arbustos canto superior direito */}
                <circle cx="924" cy="96" r="15" fill="#166534" />
                <circle cx="914" cy="108" r="10" fill="#15803d" />
                {/* Flores/estrelinhas no gramado */}
                <circle cx="290" cy="310" r="4" fill="#fef08a" />
                <circle cx="272" cy="350" r="3.5" fill="#f472b6" />
                <circle cx="720" cy="256" r="4" fill="#fef08a" />
                <circle cx="702" cy="390" r="3.8" fill="#38bdf8" />
                <circle cx="315" cy="422" r="3.5" fill="#ffffff" />
              </g>

              {/* Ilha Central / Castelo do Conhecimento GEDU em (500, 326) */}
              <g transform="translate(500, 326)">
                <ellipse cx="0" cy="9" rx="116" ry="62" fill="#052e16" opacity="0.34" />
                <ellipse cx="0" cy="0" rx="112" ry="58" fill="#fef3c7" stroke="#f59e0b" strokeWidth="4" />
                <ellipse cx="0" cy="0" rx="98" ry="47" fill="#0f172a" stroke="#38bdf8" strokeWidth="2.6" />
                {/* Estrelinhas do emblema central */}
                <text x="0" y="-12" textAnchor="middle" fill="#fde047" fontSize="22">
                  ⭐🧭⭐
                </text>
                <text
                  x="0"
                  y="14"
                  textAnchor="middle"
                  fill="#ffffff"
                  fontSize="24"
                  fontWeight="900"
                  letterSpacing="2.5"
                >
                  GEDU
                </text>
                <text
                  x="0"
                  y="32"
                  textAnchor="middle"
                  fill="#7dd3fc"
                  fontSize="10.5"
                  fontWeight="800"
                  letterSpacing="1.6"
                >
                  ILHA DA AVENTURA
                </text>
              </g>

              {/* Trilha de terra / madeira ligando as 60 casas */}
              <path
                d={trackPathD}
                fill="none"
                stroke="#78350f"
                strokeWidth="23"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.72"
              />
              <path
                d={trackPathD}
                fill="none"
                stroke="#fef3c7"
                strokeWidth="2.5"
                strokeDasharray="7 8"
                opacity="0.7"
              />

              {/* Casas 1..60 + PARTIDA + TESOURO */}
              {boardSpaces.map((space) => {
                const isStart = space.type === 'start';
                const isFinish = space.type === 'finish';
                const isNextStep = space.index === nextStepIndex;
                const isInMoveRange =
                  phase === 'moving' && space.index > currentPos && space.index <= targetPos;
                const fill = isStart
                  ? '#0f172a'
                  : isFinish
                    ? '#facc15'
                    : space.theme
                      ? THEME_META[space.theme].color
                      : '#64748b';

                if (isStart || isFinish) {
                  return (
                    <g key={space.index} transform={`translate(${space.x}, ${space.y})`}>
                      {isNextStep && (
                        <circle
                          r="36"
                          fill="none"
                          stroke="#fde047"
                          strokeWidth="5"
                          className="svg-pulse-ring"
                        />
                      )}
                      <rect
                        x="-23"
                        y="-48"
                        width="46"
                        height="96"
                        rx="12"
                        fill={isStart ? '#1e3a8a' : '#f59e0b'}
                        stroke="#ffffff"
                        strokeWidth="3.5"
                      />
                      <text
                        x="0"
                        y="4"
                        textAnchor="middle"
                        fill={isStart ? '#f8fafc' : '#111827'}
                        fontSize="11.5"
                        fontWeight="900"
                        transform={`rotate(${isStart ? -90 : 90})`}
                        letterSpacing="1.3"
                      >
                        {isStart ? 'PARTIDA' : 'TESOURO'}
                      </text>
                    </g>
                  );
                }

                return (
                  <g key={space.index} transform={`translate(${space.x}, ${space.y})`}>
                    {isInMoveRange && <circle r="21.5" fill="#fde047" opacity="0.4" />}
                    {isNextStep && (
                      <circle
                        r="23.5"
                        fill="none"
                        stroke="#fde047"
                        strokeWidth="4.5"
                        className="svg-pulse-ring"
                      />
                    )}
                    <circle
                      r="15"
                      fill={fill}
                      stroke={isNextStep ? '#fde047' : '#ffffff'}
                      strokeWidth={isNextStep ? '3.6' : '2.6'}
                    />
                    <text
                      x="0"
                      y="4.2"
                      textAnchor="middle"
                      fill="#ffffff"
                      fontSize="10.2"
                      fontWeight="900"
                    >
                      {space.index}
                    </text>
                  </g>
                );
              })}

              {/* Pinos dos exploradores */}
              {players.map((p, pIdx) => {
                const pos = positions[pIdx];
                const space = boardSpaces[pos] || boardSpaces[0];
                const siblings = pinsBySpace.get(pos) || [pIdx];
                const slot = siblings.indexOf(pIdx);
                const totalSiblings = siblings.length;
                const offsetAngle = (slot / Math.max(1, totalSiblings)) * Math.PI * 2;
                const spread = totalSiblings > 1 ? 11 : 0;
                const px = space.x + Math.cos(offsetAngle) * spread;
                const py = space.y + Math.sin(offsetAngle) * spread - 9;
                const isTurn = pIdx === turnIndex;

                return (
                  <g
                    key={`pin-${p.id}`}
                    style={{
                      transform: `translate(${px}px, ${py}px)`,
                      transition: 'transform 200ms cubic-bezier(0.34, 1.56, 0.64, 1)',
                    }}
                    filter="url(#pinShadow)"
                  >
                    {isTurn && (
                      <circle
                        cx="0"
                        cy="7"
                        r="16.5"
                        fill="none"
                        stroke="#fef08a"
                        strokeWidth="3.2"
                        opacity="0.95"
                      />
                    )}
                    <path
                      d="M -10 11 L -4.5 -11 Q 0 -16 4.5 -11 L 10 11 Q 0 16 -10 11 Z"
                      fill={p.color}
                      stroke="#ffffff"
                      strokeWidth="2.4"
                    />
                    <circle cx="0" cy="-11" r="6" fill={p.color} stroke="#ffffff" strokeWidth="2.2" />
                    <text x="0" y="6" textAnchor="middle" fill="#ffffff" fontSize="9.5" fontWeight="900">
                      {pIdx + 1}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Coluna Direita (J2/J4 ou Painel LED de Jogadas + Recorde em 1P Solo) */}
          <aside className="board-side-column">
            {isSolo ? (
              <div className="board-side-card board-solo-record-card">
                <div className="side-turn-pill" style={{ background: '#f59e0b', color: '#0f172a' }}>
                  MODO SOLO
                </div>
                <div className="side-arcade-name eb-name-right" style={{ marginTop: 6 }}>
                  RECORDE
                </div>
                <div className="side-led-panel">
                  <LedScoreDisplay value={soloTurns} minDigits={2} height={60} label="JOGADAS" />
                </div>
                <div className="side-led-panel">
                  <LedScoreDisplay
                    value={bestBoardTurns ?? 0}
                    minDigits={2}
                    height={52}
                    color="#facc15"
                    label={bestBoardTurns ? '🏆 RECORDE' : 'SEM RECORDE'}
                  />
                </div>
                <div className="side-stats-row">
                  <span className="side-hits-tag">
                    🎯{' '}
                    {soloTotalQuestions > 0
                      ? `${Math.round(((correctCounts[0] ?? 0) / soloTotalQuestions) * 100)}% acertos`
                      : '0% acertos'}
                  </span>
                </div>
              </div>
            ) : (
              rightPlayers.map(({ player, index }) => (
                <BoardSidePlayerCard
                  key={player.id}
                  player={player}
                  playerNumber={index + 1}
                  position={positions[index]}
                  totalSpaces={FINISH_INDEX}
                  correctCount={correctCounts[index]}
                  isTurn={index === turnIndex && phase !== 'victory'}
                  side="right"
                  compact={players.length > 2}
                />
              ))
            )}
          </aside>
        </div>

        {/* Dock inferior do Dado e Avanço */}
        <div
          className="board-action-dock"
          style={{ '--p-color': currentPlayer.color } as React.CSSProperties}
        >
          <div className="dock-left">
            <div className="dock-turn-avatar" style={{ background: currentPlayer.color }}>
              J{turnIndex + 1}
            </div>
            <div>
              <div className="dock-turn-label">VEZ DE {currentPlayer.name.toUpperCase()}</div>
              <div className="dock-turn-hint">
                {bannerMsg ||
                  (phase === 'ready_roll'
                    ? inputMode === 'keyboard'
                      ? 'Aperte Enter para jogar o dado!'
                      : 'Aperte qualquer botão no joystick para jogar o dado!'
                    : 'Acompanhe a jogada!')}
              </div>
            </div>
          </div>

          <div className="dock-center">
            <Dice3D
              value={diceValue}
              rolling={phase === 'rolling'}
              disabled={phase !== 'ready_roll'}
              onClick={handleRollDice}
              accentColor={currentPlayer.color}
            />

            {phase === 'ready_roll' && (
              <button type="button" className="dock-primary-btn" onClick={handleRollDice}>
                <Dices size={22} />
                <span>JOGAR DADO</span>
              </button>
            )}

            {phase === 'moving' && (
              <button
                type="button"
                className="dock-primary-btn dock-step-btn animate-pulse-soft"
                onClick={handleStepForward}
              >
                <ArrowRight size={22} />
                <span>
                  AVANÇAR CASA ({stepsRemaining} {stepsRemaining === 1 ? 'restante' : 'restantes'})
                </span>
              </button>
            )}
          </div>

          <div className="dock-legend">
            {selectedThemes.slice(0, 4).map((t) => (
              <span key={t} className="legend-chip">
                <i style={{ background: THEME_META[t].color }} />
                {THEME_META[t].emoji} {THEME_META[t].legendLabel}
              </span>
            ))}
            {selectedThemes.length > 4 && (
              <span className="legend-chip">+{selectedThemes.length - 4} temas</span>
            )}
          </div>
        </div>
      </div>

      {/* Modal da Carta de Pergunta */}
      {(phase === 'question' || phase === 'result') && activeQuestion && (
        <div className="card-modal-backdrop">
          <div className="card-modal-container">
            <div
              className="card-modal-banner"
              style={{ borderColor: currentPlayer.color }}
            >
              <span className="modal-player-badge" style={{ background: currentPlayer.color }}>
                {currentPlayer.name} • Casa {positions[turnIndex]}
              </span>
              {phase === 'question' ? (
                <span>
                  {inputMode === 'keyboard'
                    ? 'Use ↑ ↓ para escolher A–D e Enter para confirmar!'
                    : 'Use o direcional e aperte qualquer botão para confirmar!'}
                </span>
              ) : wasCorrect ? (
                <span className="banner-correct-text">{bannerMsg}</span>
              ) : (
                <span className="banner-wrong-text">{bannerMsg}</span>
              )}
            </div>

            <QuestionCard
              question={activeQuestion}
              selectedOption={selectedOption}
              focusedIndex={focusedOptIndex}
              revealed={phase === 'result'}
              isSpeaking={isSpeaking}
              onSelectOption={(opt) => handleConfirmAnswer(opt)}
              onFocusOption={setFocusedOptIndex}
              onReplayAudio={() =>
                soundEngine.speakQuestion(
                  activeQuestion.pergunta,
                  activeQuestion.audio,
                  {
                    onStart: () => setIsSpeaking(true),
                    onEnd: () => setIsSpeaking(false),
                  },
                  readOptionsAudio ? activeQuestion.opcoes : null
                )
              }
            />
          </div>
        </div>
      )}

      {/* Tela de Vitória */}
      {phase === 'victory' && winnerIndex !== null && (
        <div className="victory-overlay">
          <div className="victory-card animate-pop">
            <Crown size={76} color="#facc15" fill="#fde047" />
            <span className="victory-eyebrow">
              {isSolo
                ? isNewSoloRecord
                  ? '🏆 NOVO RECORDE NA ILHA DA AVENTURA!'
                  : '🎉 VOCÊ CHEGOU AO TESOURO!'
                : '🏆 CAMPEÃO DA ILHA DA AVENTURA!'}
            </span>
            <h1 style={{ color: players[winnerIndex].color }}>{players[winnerIndex].name}</h1>
            {isSolo ? (
              <>
                <p>
                  Completou as <strong>60 casas</strong> em <strong>{soloTurns} jogadas</strong> com{' '}
                  <strong>{correctCounts[0]}</strong> acertos!
                </p>
                {soloBoardRecords.length > 0 && (
                  <div className="hof-list hof-modal-list">
                    {soloBoardRecords.map((rec, i) => (
                      <div key={rec.id} className={`hof-row ${i === 0 ? 'hof-first' : ''}`}>
                        <span className="hof-rank">#{i + 1}</span>
                        <span className="hof-name">{rec.playerName}</span>
                        <span className="hof-streak">🎯 {rec.accuracy}%</span>
                        <strong className="hof-score">{rec.turns} jogadas</strong>
                      </div>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <p>
                Chegou ao Tesouro da Ilha com <strong>{correctCounts[winnerIndex]}</strong> perguntas
                acertadas!
              </p>
            )}
            <div className="victory-actions">
              <button type="button" className="btn-start-mode btn-start-board" onClick={handleRestart}>
                JOGAR NOVAMENTE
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
