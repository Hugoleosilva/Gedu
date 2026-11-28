import React, { useState } from 'react';
import {
  Camera,
  Check,
  Compass,
  Dices,
  Flame,
  Gamepad2,
  Globe2,
  GraduationCap,
  Keyboard,
  Layers,
  Maximize,
  MessageSquareText,
  Minimize,
  Play,
  Sparkles,
  Trophy,
  User,
  Users,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import {
  ALL_THEME_IDS,
  DIFFICULTY_META,
  DescubraFilter,
  DifficultyFilter,
  ENGLISH_THEME_ID,
  EnglishYearFilter,
  InputMode,
  PlayerConfig,
  Question,
  THEME_META,
  ThemeId,
  getChallengeBonusForTarget,
} from '../types';
import { ConnectedGamepad } from '../hooks/useGamepads';
import { soundEngine } from '../utils/sound';
import { getBestBoardSoloTurns, getBestSoloScore } from '../utils/records';
import { PlayerAvatar, resizeAvatarFile } from './PlayerAvatar';

interface MenuScreenProps {
  questions: Question[];
  totalCardsCount: number;
  englishYear: EnglishYearFilter;
  onEnglishYearChange: (year: EnglishYearFilter) => void;
  descubraCount: number;
  descubraFlagsCount: number;
  descubraWhoCount: number;
  gamepads: ConnectedGamepad[];
  lastPressedPad: number | null;
  players: PlayerConfig[];
  playerCount: number;
  soloPlayerIndex: number;
  descubraSolo: boolean;
  descubraFilter: DescubraFilter;
  x1Solo: boolean;
  inputMode: InputMode;
  selectedThemes: ThemeId[];
  difficulty: DifficultyFilter;
  x1TargetScore: 10 | 15 | 20;
  x1ChallengesEnabled: boolean;
  descubraTargetScore: 15 | 25 | 40;
  muted: boolean;
  readOptionsAudio: boolean;
  isFullscreen: boolean;
  onPlayerCountChange: (count: number) => void;
  onSoloPlayerIndexChange: (index: number) => void;
  onDescubraSoloChange: (solo: boolean) => void;
  onDescubraFilterChange: (filter: DescubraFilter) => void;
  onX1SoloChange: (solo: boolean) => void;
  onUpdatePlayer: (index: number, patch: Partial<PlayerConfig>) => void;
  onInputModeChange: (mode: InputMode) => void;
  onToggleTheme: (themeId: ThemeId) => void;
  onSelectAllThemes: () => void;
  onDifficultyChange: (level: DifficultyFilter) => void;
  onX1TargetChange: (target: 10 | 15 | 20) => void;
  onX1ChallengesToggle: (enabled: boolean) => void;
  onDescubraTargetChange: (target: 15 | 25 | 40) => void;
  onToggleMute: () => void;
  onToggleReadOptions: () => void;
  onToggleFullscreen: () => void;
  onStartBoard: () => void;
  onStartDescubra: () => void;
  onStartX1: () => void;
  onOpenCards: () => void;
}

export const MenuScreen: React.FC<MenuScreenProps> = ({
  questions,
  totalCardsCount,
  englishYear,
  onEnglishYearChange,
  descubraCount,
  descubraFlagsCount,
  descubraWhoCount,
  gamepads,
  lastPressedPad,
  players,
  playerCount,
  soloPlayerIndex,
  descubraSolo,
  descubraFilter,
  x1Solo,
  inputMode,
  selectedThemes,
  difficulty,
  x1TargetScore,
  x1ChallengesEnabled,
  descubraTargetScore,
  muted,
  readOptionsAudio,
  isFullscreen,
  onPlayerCountChange,
  onSoloPlayerIndexChange,
  onDescubraSoloChange,
  onDescubraFilterChange,
  onX1SoloChange,
  onUpdatePlayer,
  onInputModeChange,
  onToggleTheme,
  onSelectAllThemes,
  onDifficultyChange,
  onX1TargetChange,
  onX1ChallengesToggle,
  onDescubraTargetChange,
  onToggleMute,
  onToggleReadOptions,
  onToggleFullscreen,
  onStartBoard,
  onStartDescubra,
  onStartX1,
  onOpenCards,
}) => {
  const [selectedTab, setSelectedTab] = useState<'board' | 'descubra' | 'x1'>('board');
  const [editingAvatarIdx, setEditingAvatarIdx] = useState<number | null>(null);

  const isAllThemes = selectedThemes.length === ALL_THEME_IDS.length;

  const countForThemeAndDifficulty = (themeId: ThemeId) =>
    questions.filter(
      (q) => q.tema === themeId && (difficulty === 'misto' || q.nivel === difficulty)
    ).length;

  const activePoolCount = questions.filter(
    (q) =>
      selectedThemes.includes(q.tema) && (difficulty === 'misto' || q.nivel === difficulty)
  ).length;

  const bestX1Solo = getBestSoloScore('x1_solo');
  const bestDescubraSolo = getBestSoloScore('descubra_solo');
  const bestBoardSolo = getBestBoardSoloTurns();

  const isSoloSelected =
    (selectedTab === 'board' && playerCount === 1) ||
    (selectedTab === 'x1' && x1Solo) ||
    (selectedTab === 'descubra' && descubraSolo);
  const isTwoPlayerMode =
    (selectedTab === 'x1' && !x1Solo) || (selectedTab === 'descubra' && !descubraSolo);
  const activePlayers = isSoloSelected
    ? players
    : isTwoPlayerMode
      ? players.slice(0, 2)
      : players.slice(0, playerCount);
  const challengeBonus = getChallengeBonusForTarget(x1TargetScore);

  const handleAvatarUpload = async (idx: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await resizeAvatarFile(file);
      onUpdatePlayer(idx, { avatarDataUrl: dataUrl });
      setEditingAvatarIdx(null);
    } catch {
      // ignore invalid file
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="menu-shell">
      {/* Barra superior limpa */}
      <header className="tv-topbar">
        <div className="topbar-left">
          <div className="layout-toggle">
            <button
              type="button"
              className={inputMode === 'joystick' ? 'active' : ''}
              onClick={() => onInputModeChange('joystick')}
            >
              <Gamepad2 size={15} /> Joystick
            </button>
            <button
              type="button"
              className={inputMode === 'keyboard' ? 'active' : ''}
              onClick={() => onInputModeChange('keyboard')}
            >
              <Keyboard size={15} /> Teclado
            </button>
          </div>

          {gamepads.map((gp) => (
            <span
              key={gp.index}
              className={`pad-chip ${lastPressedPad === gp.index ? 'pad-chip-active' : ''}`}
            >
              J{gp.index + 1} conectado
            </span>
          ))}
        </div>

        <div className="topbar-right">
          <button
            type="button"
            className={`icon-pill-btn ${readOptionsAudio ? 'pill-active-green' : ''}`}
            onClick={onToggleReadOptions}
            title="Ativar ou desativar leitura em áudio das opções A, B, C, D"
          >
            <MessageSquareText size={16} />
            <span>Áudio Opções: {readOptionsAudio ? 'ON' : 'OFF'}</span>
          </button>

          <button type="button" className="icon-pill-btn" onClick={onOpenCards}>
            <Layers size={16} />
            <span>Cartas ({totalCardsCount})</span>
          </button>

          <button
            type="button"
            className="icon-pill-btn"
            onClick={onToggleMute}
            title={muted ? 'Ativar som' : 'Silenciar'}
          >
            {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>

          <button
            type="button"
            className="icon-pill-btn"
            onClick={onToggleFullscreen}
            title="Tela Cheia na TV (F11)"
          >
            {isFullscreen ? <Minimize size={16} /> : <Maximize size={16} />}
            <span>{isFullscreen ? 'Sair' : 'Tela Cheia'}</span>
          </button>
        </div>
      </header>

      <main className="menu-main">
        {/* Hero Ilha da Aventura — GEDU + Nível na mesma linha */}
        <section className="hero-banner">
          <div className="hero-crest">
            <div className="crest-ball">🧭</div>
            <div className="crest-titles">
              <div className="crest-title-line">
                <h1 className="crest-name">GEDU</h1>
                <span className="crest-eyebrow">GAME EDUCATION • APRENDER BRINCANDO</span>
              </div>
            </div>
          </div>

          {/* Seletor de Nível de Dificuldade (na mesma linha!) */}
          <div className="hero-difficulty-box">
            <span className="config-label">
              <GraduationCap size={16} color="#fde047" /> Nível:
            </span>
            <div className="segmented-btns">
              {(['misto', 'estrela1', 'estrela2', 'estrela3'] as DifficultyFilter[]).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  className={difficulty === lvl ? 'active' : ''}
                  onClick={() => {
                    onDifficultyChange(lvl);
                    soundEngine.playStep(1);
                  }}
                  title={DIFFICULTY_META[lvl].label}
                >
                  {DIFFICULTY_META[lvl].shortLabel}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Seleção dos 7 Temas Educativos — tudo em 1 linha limpa! */}
        <section className="themes-picker-panel">
          <div className="themes-picker-header">
            <div className="themes-picker-title">
              <h3>🎒 Temas da Aventura</h3>
              <span className="themes-counter-badge">
                {isAllThemes
                  ? `Todos os 7 • ${activePoolCount} cartas`
                  : `${selectedThemes.length}/3 temas • ${activePoolCount} cartas`}
              </span>
              <span className="setup-hint themes-inline-hint">
                Escolha até 3 matérias ou clique em "Todos os 7"
              </span>
            </div>
            <button
              type="button"
              className={`all-themes-btn ${isAllThemes ? 'active' : ''}`}
              onClick={() => {
                onSelectAllThemes();
                soundEngine.playStep(3);
              }}
            >
              <Sparkles size={14} />
              <span>{isAllThemes ? 'Todos os 7 Ativos ✓' : 'Todos os 7'}</span>
            </button>
          </div>

          <div className="themes-grid-7">
            {ALL_THEME_IDS.map((t) => {
              const meta = THEME_META[t];
              const isSelected = selectedThemes.includes(t);
              const isMaxReached = !isAllThemes && !isSelected && selectedThemes.length >= 3;
              const count = countForThemeAndDifficulty(t);

              return (
                <button
                  key={t}
                  type="button"
                  className={`theme-select-chip ${isSelected ? 'selected' : ''} ${
                    isMaxReached ? 'max-locked' : ''
                  }`}
                  style={
                    {
                      '--t-color': meta.color,
                      '--t-dark': meta.bgDark,
                    } as React.CSSProperties
                  }
                  onClick={() => {
                    if (isMaxReached) return;
                    onToggleTheme(t);
                    soundEngine.playStep(isSelected ? 0 : 2);
                  }}
                  title={
                    isMaxReached
                      ? 'Máximo de 3 temas atingido. Clique em um tema ativo para trocar ou use Todos os 7.'
                      : `${meta.name} (${count} cartas no nível atual)`
                  }
                >
                  <span className="theme-chip-left">
                    <span className="theme-chip-emoji">{meta.emoji}</span>
                    <span className="theme-chip-name">{meta.legendLabel}</span>
                  </span>
                  <span className="theme-chip-right">
                    <strong className="theme-chip-count">{count}</strong>
                    {isSelected && <Check size={13} color={meta.badgeBg} strokeWidth={3.2} />}
                  </span>
                </button>
              );
            })}
          </div>

          {selectedThemes.includes(ENGLISH_THEME_ID) && (
            <div className="english-year-row">
              <span className="config-label">
                {THEME_META[ENGLISH_THEME_ID].emoji} Inglês — Ano escolar:
              </span>
              <div className="segmented-btns">
                {([1, 2, 'todos'] as EnglishYearFilter[]).map((y) => (
                  <button
                    key={String(y)}
                    type="button"
                    className={englishYear === y ? 'active' : ''}
                    onClick={() => {
                      onEnglishYearChange(y);
                      soundEngine.playStep(1);
                    }}
                  >
                    {y === 'todos' ? 'Ambos' : `${y}º Ano`}
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* 3 Modos Oficiais: TABULEIRO, DESCUBRA-ME e X1 */}
        <section className="modes-grid modes-grid-3">
          {/* MODO 1: TABULEIRO */}
          <div
            className={`mode-card mode-board ${selectedTab === 'board' ? 'mode-selected' : ''}`}
            onClick={() => {
              setSelectedTab('board');
              soundEngine.playStep(1);
            }}
          >
            <div className="mode-card-top">
              <div className="mode-icon-box board-icon">
                <Dices size={24} />
              </div>
              <div>
                <span className="mode-badge">MODO 1 • 60 CASAS • 1 A 4P</span>
                <h2>TABULEIRO</h2>
              </div>
            </div>
            <p className="mode-desc">
              Gire o dado na Ilha da Aventura, avance casa por casa e responda cartas A–D com áudio e
              Dica do Prof.!
            </p>
            <div className="mode-config-row" onClick={(e) => e.stopPropagation()}>
              <span className="config-label">
                <Users size={14} /> Jogadores:
              </span>
              <div className="segmented-btns">
                {[1, 2, 3, 4].map((n) => (
                  <button
                    key={n}
                    type="button"
                    className={playerCount === n ? 'active' : ''}
                    onClick={() => {
                      setSelectedTab('board');
                      onPlayerCountChange(n);
                    }}
                  >
                    {n === 1 ? '1P Solo' : `${n}P`}
                  </button>
                ))}
              </div>
            </div>
            {playerCount === 1 && (
              <div className="mode-config-row" onClick={(e) => e.stopPropagation()}>
                <span className="config-label">
                  <Trophy size={14} color="#facc15" /> Recorde Solo:
                </span>
                <span className="record-mini-badge">
                  {bestBoardSolo !== null ? `${bestBoardSolo} jogadas` : 'Sem recorde'}
                </span>
              </div>
            )}
            <button
              type="button"
              className="btn-start-mode btn-start-board"
              onClick={(e) => {
                e.stopPropagation();
                onStartBoard();
              }}
            >
              <Play size={18} fill="currentColor" />
              {playerCount === 1 ? 'JOGAR TABULEIRO SOLO' : 'JOGAR TABULEIRO'}
            </button>
          </div>

          {/* MODO 2: DESCUBRA-ME */}
          <div
            className={`mode-card mode-descubra ${selectedTab === 'descubra' ? 'mode-selected' : ''}`}
            onClick={() => {
              setSelectedTab('descubra');
              soundEngine.playClueReveal(1);
            }}
          >
            <div className="mode-card-top">
              <div className="mode-icon-box descubra-icon">
                <Globe2 size={24} />
              </div>
              <div>
                <span className="mode-badge descubra-badge">
                  MODO 2 • {descubraCount} MISTÉRIOS
                </span>
                <h2>DESCUBRA-ME</h2>
              </div>
            </div>
            <p className="mode-desc">
              Adivinhe países pelas bandeiras ({descubraFlagsCount}) ou descubra Animais, Planetas e
              Profissões ({descubraWhoCount})!
            </p>

            <div className="mode-config-row mode-config-nowrap" onClick={(e) => e.stopPropagation()}>
              <span className="config-label">
                <Compass size={14} /> Tema:
              </span>
              <div className="segmented-btns segmented-compact">
                <button
                  type="button"
                  className={descubraFilter === 'todos' ? 'active' : ''}
                  onClick={() => {
                    setSelectedTab('descubra');
                    onDescubraFilterChange('todos');
                  }}
                >
                  Todos
                </button>
                <button
                  type="button"
                  className={descubraFilter === 'bandeiras' ? 'active' : ''}
                  onClick={() => {
                    setSelectedTab('descubra');
                    onDescubraFilterChange('bandeiras');
                  }}
                >
                  🌍 Bandeiras
                </button>
                <button
                  type="button"
                  className={descubraFilter === 'quem_sou_eu' ? 'active' : ''}
                  onClick={() => {
                    setSelectedTab('descubra');
                    onDescubraFilterChange('quem_sou_eu');
                  }}
                >
                  🦁 Quem Sou?
                </button>
              </div>
            </div>

            <div className="mode-config-row" onClick={(e) => e.stopPropagation()}>
              <span className="config-label">
                <User size={14} /> Formato:
              </span>
              <div className="segmented-btns">
                <button
                  type="button"
                  className={descubraSolo ? 'active' : ''}
                  onClick={() => {
                    setSelectedTab('descubra');
                    onDescubraSoloChange(true);
                  }}
                >
                  1P Solo
                </button>
                <button
                  type="button"
                  className={!descubraSolo ? 'active' : ''}
                  onClick={() => {
                    setSelectedTab('descubra');
                    onDescubraSoloChange(false);
                  }}
                >
                  2P X1
                </button>
              </div>
            </div>

            {descubraSolo ? (
              <div className="mode-config-row" onClick={(e) => e.stopPropagation()}>
                <span className="config-label">
                  <Trophy size={14} color="#facc15" /> Recorde Solo:
                </span>
                <span className="record-mini-badge">
                  {bestDescubraSolo > 0 ? `${bestDescubraSolo} pts` : 'Sem recorde'}
                </span>
              </div>
            ) : (
              <div className="mode-config-row" onClick={(e) => e.stopPropagation()}>
                <span className="config-label">
                  <Globe2 size={14} /> Meta:
                </span>
                <div className="segmented-btns">
                  {([15, 25, 40] as const).map((pts) => (
                    <button
                      key={pts}
                      type="button"
                      className={descubraTargetScore === pts ? 'active' : ''}
                      onClick={() => {
                        setSelectedTab('descubra');
                        onDescubraTargetChange(pts);
                      }}
                    >
                      {pts} pts
                    </button>
                  ))}
                </div>
              </div>
            )}

            <button
              type="button"
              className="btn-start-mode btn-start-descubra"
              onClick={(e) => {
                e.stopPropagation();
                onStartDescubra();
              }}
            >
              <Globe2 size={18} />
              {descubraSolo ? 'JOGAR DESCUBRA-ME SOLO' : 'JOGAR DESCUBRA-ME'}
            </button>
          </div>

          {/* MODO 3: X1 */}
          <div
            className={`mode-card mode-buzzer ${selectedTab === 'x1' ? 'mode-selected' : ''}`}
            onClick={() => {
              setSelectedTab('x1');
              soundEngine.playSiren(0);
            }}
          >
            <div className="mode-card-top">
              <div className="mode-icon-box buzzer-icon">
                <Flame size={24} />
              </div>
              <div>
                <span className="mode-badge buzzer-badge">MODO 3 • SIRENES & 3 DESAFIOS</span>
                <h2>X1</h2>
              </div>
            </div>
            <p className="mode-desc">
              {x1Solo
                ? '3 vidas, cartas A–D com áudio, Combo 🔥 e Hall da Fama para bater recordes!'
                : 'Pergunta no áudio! Bata a sirene e responda em 5s — com 3 Desafios valendo bônus!'}
            </p>
            <div className="mode-config-row" onClick={(e) => e.stopPropagation()}>
              <span className="config-label">
                <User size={14} /> Formato:
              </span>
              <div className="segmented-btns">
                <button
                  type="button"
                  className={x1Solo ? 'active' : ''}
                  onClick={() => {
                    setSelectedTab('x1');
                    onX1SoloChange(true);
                  }}
                >
                  1P Solo
                </button>
                <button
                  type="button"
                  className={!x1Solo ? 'active' : ''}
                  onClick={() => {
                    setSelectedTab('x1');
                    onX1SoloChange(false);
                  }}
                >
                  2P X1
                </button>
              </div>
            </div>

            {x1Solo ? (
              <div className="mode-config-row" onClick={(e) => e.stopPropagation()}>
                <span className="config-label">
                  <Trophy size={14} color="#facc15" /> Recorde Solo:
                </span>
                <span className="record-mini-badge">
                  {bestX1Solo > 0 ? `${bestX1Solo} pts` : 'Sem recorde'}
                </span>
              </div>
            ) : (
              <>
                <div className="mode-config-row" onClick={(e) => e.stopPropagation()}>
                  <span className="config-label">
                    <Zap size={14} /> Meta:
                  </span>
                  <div className="segmented-btns">
                    {([10, 15, 20] as const).map((pts) => (
                      <button
                        key={pts}
                        type="button"
                        className={x1TargetScore === pts ? 'active' : ''}
                        onClick={() => {
                          setSelectedTab('x1');
                          onX1TargetChange(pts);
                        }}
                      >
                        {pts} pts
                      </button>
                    ))}
                  </div>
                </div>
                <div className="mode-config-row" onClick={(e) => e.stopPropagation()}>
                  <span className="config-label">
                    <Flame size={14} /> 3 Desafios (+{challengeBonus} pts):
                  </span>
                  <div className="segmented-btns">
                    <button
                      type="button"
                      className={x1ChallengesEnabled ? 'active' : ''}
                      onClick={() => onX1ChallengesToggle(true)}
                    >
                      ON
                    </button>
                    <button
                      type="button"
                      className={!x1ChallengesEnabled ? 'active' : ''}
                      onClick={() => onX1ChallengesToggle(false)}
                    >
                      OFF
                    </button>
                  </div>
                </div>
              </>
            )}

            <button
              type="button"
              className="btn-start-mode btn-start-buzzer"
              onClick={(e) => {
                e.stopPropagation();
                onStartX1();
              }}
            >
              <Zap size={18} fill="currentColor" />
              {x1Solo ? 'JOGAR X1 SOLO' : 'JOGAR X1'}
            </button>
          </div>
        </section>

        {/* Configuração dos Jogadores, Avatares e Controles */}
        <section className="players-setup-panel">
          <div className="setup-header">
            <h3>
              {isSoloSelected
                ? `Quem vai jogar Solo? (${players[soloPlayerIndex]?.name})`
                : `Jogadores, Avatares e Controles (${
                    isTwoPlayerMode ? '2 Jogadores' : `${playerCount} Jogadores`
                  })`}
            </h3>
            <span className="setup-hint">
              {isSoloSelected
                ? 'Clique no card para escolher • Clique na foto para trocar o avatar'
                : 'Clique na foto para trocar o avatar (salvo automaticamente)'}
            </span>
          </div>

          <div className="players-cards-grid">
            {activePlayers.map((p, idx) => {
              const isFlashing = p.gamepadIndex !== null && lastPressedPad === p.gamepadIndex;
              const isSoloActive = isSoloSelected && soloPlayerIndex === idx;
              return (
                <div
                  key={p.id}
                  onClick={isSoloSelected ? () => onSoloPlayerIndexChange(idx) : undefined}
                  className={`player-setup-card ${isFlashing ? 'player-pad-flash' : ''} ${
                    isSoloSelected ? 'player-solo-pickable' : ''
                  } ${isSoloActive ? 'player-solo-selected' : ''}`}
                  style={{ '--p-color': p.color } as React.CSSProperties}
                >
                  <button
                    type="button"
                    className="avatar-clickable-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditingAvatarIdx(idx);
                    }}
                    title={`Clique para trocar ou remover o avatar de ${p.name}`}
                  >
                    <PlayerAvatar player={p} size={52} active={isSoloActive} />
                  </button>

                  <div className="player-setup-fields">
                    <input
                      type="text"
                      value={p.name}
                      maxLength={16}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => onUpdatePlayer(idx, { name: e.target.value })}
                      className="player-name-input"
                      aria-label={`Nome do Jogador ${idx + 1}`}
                    />
                    {isSoloSelected ? (
                      <div className={`player-keyboard-badge ${isSoloActive ? 'solo-picked-pill' : ''}`}>
                        <Trophy size={14} />
                        <span>{isSoloActive ? 'Jogando Solo!' : 'Clique para jogar Solo'}</span>
                      </div>
                    ) : inputMode === 'keyboard' ? (
                      <div className="player-keyboard-badge">
                        <Keyboard size={14} />
                        <span>
                          {isTwoPlayerMode
                            ? `Teclado: Seta ${idx === 0 ? '←' : '→'} + Enter`
                            : 'Teclado: Setas + Enter'}
                        </span>
                      </div>
                    ) : (
                      <select
                        className="player-pad-select"
                        value={p.gamepadIndex === null ? 'any' : String(p.gamepadIndex)}
                        onChange={(e) =>
                          onUpdatePlayer(idx, {
                            gamepadIndex: e.target.value === 'any' ? null : Number(e.target.value),
                          })
                        }
                      >
                        <option value="any">Qualquer Joystick</option>
                        {Array.from({ length: activePlayers.length }).map((_, padIdx) => {
                          const found = gamepads.find((g) => g.index === padIdx);
                          return (
                            <option key={padIdx} value={padIdx}>
                              Joystick {padIdx + 1} {found ? '(conectado)' : '(aguardando)'}
                            </option>
                          );
                        })}
                      </select>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      {/* Modal limpo ao clicar na foto do jogador */}
      {editingAvatarIdx !== null && players[editingAvatarIdx] && (
        <div className="victory-overlay" onClick={() => setEditingAvatarIdx(null)}>
          <div
            className="victory-card animate-pop avatar-modal-card"
            onClick={(e) => e.stopPropagation()}
          >
            <PlayerAvatar player={players[editingAvatarIdx]} size={126} active />
            <h2 style={{ fontSize: '1.6rem', fontWeight: 900 }}>
              Avatar de {players[editingAvatarIdx].name}
            </h2>
            <p style={{ fontSize: '0.95rem' }}>
              Envie uma foto ou avatar divertido (fica salvo automaticamente neste navegador!).
            </p>
            <div className="victory-actions">
              <label className="action-btn-primary" style={{ cursor: 'pointer', padding: '12px 20px' }}>
                <Camera size={18} />
                <span>
                  {players[editingAvatarIdx].avatarDataUrl ? 'Trocar Foto' : 'Escolher Foto'}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={(e) => handleAvatarUpload(editingAvatarIdx, e)}
                />
              </label>

              {players[editingAvatarIdx].avatarDataUrl && (
                <button
                  type="button"
                  className="icon-pill-btn danger"
                  style={{ padding: '12px 18px' }}
                  onClick={() => {
                    onUpdatePlayer(editingAvatarIdx, { avatarDataUrl: null });
                    setEditingAvatarIdx(null);
                  }}
                >
                  <X size={17} />
                  <span>Remover Foto</span>
                </button>
              )}

              <button
                type="button"
                className="icon-pill-btn"
                style={{ padding: '12px 18px' }}
                onClick={() => setEditingAvatarIdx(null)}
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
