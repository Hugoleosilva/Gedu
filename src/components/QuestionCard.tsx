import React from 'react';
import { Lightbulb, Volume2 } from 'lucide-react';
import { DIFFICULTY_META, OptionKey, Question, THEME_META, ThemeId } from '../types';

interface QuestionCardProps {
  question: Question;
  selectedOption: OptionKey | null;
  focusedIndex: number;
  revealed: boolean;
  isSpeaking?: boolean;
  onSelectOption?: (option: OptionKey) => void;
  /** 1º clique marca a opção; o 2º clique na mesma opção confirma (onSelectOption). */
  onFocusOption?: (index: number) => void;
  onReplayAudio?: () => void;
  hideOptions?: boolean;
}

const OPTION_KEYS: OptionKey[] = ['A', 'B', 'C', 'D'];

export function ThemeBadgeIcon({ theme }: { theme: ThemeId }) {
  const meta = THEME_META[theme];
  return (
    <div
      className="theme-icon-circle"
      style={{
        background: `linear-gradient(145deg, ${meta.color}, ${meta.bgMid})`,
        boxShadow: `0 4px 12px ${meta.color}66`,
      }}
      aria-hidden="true"
    >
      <span className="theme-icon-emoji">{meta.emoji}</span>
    </div>
  );
}

export const QuestionCard: React.FC<QuestionCardProps> = ({
  question,
  selectedOption,
  focusedIndex,
  revealed,
  isSpeaking,
  onSelectOption,
  onFocusOption,
  onReplayAudio,
  hideOptions = false,
}) => {
  const meta = THEME_META[question.tema];
  const diffMeta = DIFFICULTY_META[question.nivel] || DIFFICULTY_META.estrela1;

  return (
    <div
      className="quiz-card animate-card-in"
      style={
        {
          '--theme-dark': meta.bgDark,
          '--theme-mid': meta.bgMid,
          '--theme-color': meta.color,
          '--theme-badge': meta.badgeBg,
        } as React.CSSProperties
      }
    >
      <div className="quiz-card-header">
        <div className="quiz-card-badge-wrap">
          <ThemeBadgeIcon theme={question.tema} />
        </div>

        <div className="quiz-card-ribbon">
          <span className="quiz-card-ribbon-top">{meta.shortTop}</span>
          <span
            className="quiz-card-ribbon-bottom"
            style={{ background: `linear-gradient(180deg, ${meta.color}, ${meta.bgMid})` }}
          >
            {meta.shortBottom}
          </span>
        </div>

        <div className="quiz-card-meta-right">
          <span className="quiz-card-stars" title={diffMeta.label}>
            {diffMeta.stars}
          </span>
          {onReplayAudio && (
            <button
              type="button"
              className={`audio-replay-btn ${isSpeaking ? 'speaking' : ''}`}
              onClick={onReplayAudio}
              title="Ouvir pergunta novamente"
            >
              <Volume2 size={18} />
            </button>
          )}
        </div>
      </div>

      <div className="quiz-card-body">
        {question.bandeira && (
          <div className="question-flag-showcase">
            <img
              src={`/bandeiras/${question.bandeira.toLowerCase()}.png`}
              alt="Bandeira do país"
              className="question-flag-img"
            />
          </div>
        )}

        <p className="quiz-card-question">{question.pergunta}</p>

        {!hideOptions && (
          <div className="quiz-options-list">
            {OPTION_KEYS.map((key, idx) => {
              const isCorrect = question.correta === key;
              const isSelected = selectedOption === key;
              const isFocused = !revealed && focusedIndex === idx;

              let stateClass = '';
              if (revealed) {
                if (isCorrect) stateClass = 'option-correct';
                else if (isSelected) stateClass = 'option-wrong';
                else stateClass = 'option-dim';
              } else if (isFocused) {
                stateClass = 'option-focused';
              }

              return (
                <button
                  key={key}
                  type="button"
                  disabled={revealed}
                  onClick={() => {
                    if (isFocused || !onFocusOption) onSelectOption?.(key);
                    else onFocusOption(idx);
                  }}
                  className={`quiz-option-row ${stateClass}`}
                >
                  <span className="quiz-option-letter">{key}</span>
                  <span className="quiz-option-text">{question.opcoes[key]}</span>
                  {isFocused && <span className="quiz-option-confirm-pill">CONFIRMAR?</span>}
                </button>
              );
            })}
          </div>
        )}

        {revealed && (
          <div className="quiz-answer-reveal animate-pop">
            <div className="quiz-answer-tag">RESPOSTA CERTA:</div>
            <div className="quiz-answer-value">
              {question.correta}) {question.opcoes[question.correta]}
            </div>
            {question.explicacao && (
              <div className="prof-tip-box">
                <Lightbulb size={20} color="#fde047" className="prof-tip-icon" />
                <span>
                  <strong>Dica do Prof.:</strong> {question.explicacao}
                </span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
