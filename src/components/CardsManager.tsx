import React, { useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  Lock,
  RotateCcw,
  Upload,
  Volume2,
} from 'lucide-react';
import {
  ALL_THEME_IDS,
  DIFFICULTY_META,
  DifficultyLevel,
  Question,
  THEME_META,
  ThemeId,
} from '../types';
import { soundEngine } from '../utils/sound';

interface CardsManagerProps {
  questions: Question[];
  onImportQuestions: (newQuestions: Question[], mode: 'merge' | 'replace') => void;
  onResetDefault: () => void;
  onBack: () => void;
}

const AI_SAS_PROMPT = `Vou enviar fotos das páginas / resumos do livro do SAS Educação (Anos Iniciais — 1º ao 3º ano, criança de 7 anos).
Transforme o conteúdo dessas páginas em perguntas educativas divertidas e claras para o jogo "Gedu — Game Education", devolvendo APENAS um array JSON válido no formato abaixo.

Use exatamente estes códigos de tema:
1 = Matemática Divertida
2 = Português & Leitura
3 = Ciências & Natureza
4 = Mundo & Sociedade (História e Geografia)
5 = Inglês Kids
6 = Bandeiras & Países (opcional: inclua "bandeira": "br" com código ISO-2)
7 = Curiosidades & Lógica

Use exatamente estes níveis (para 7 anos):
"estrela1" = Estrela 1 — Fácil (1º–2º Ano)
"estrela2" = Estrela 2 — Médio (2º–3º Ano)
"estrela3" = Estrela 3 — Desafio (3º–4º Ano)

Formato exato:
[
  {
    "id": 2001,
    "tema": 3,
    "nivel": "estrela1",
    "pergunta": "Qual parte da planta segura ela firme no solo e puxa água?",
    "opcoes": {
      "A": "Flor",
      "B": "Raiz",
      "C": "Folha",
      "D": "Fruto"
    },
    "correta": "B",
    "explicacao": "A raiz fica debaixo da terra e funciona como um canudinho que puxa água e nutrientes para a planta!"
  }
]

Regras importantes:
- Linguagem simples, alegre e acolhedora para uma criança de 7 anos ler na TV.
- Frases curtas e diretas (sem pegadinhas confusas).
- Nas cartas de Inglês (tema 5), inclua "ano": 1 ou "ano": 2 conforme o ano escolar do conteúdo.
- Sempre incluir o campo "explicacao" (1 frase carinhosa explicando por que a resposta está certa).
- Gere pelo menos 15 cartas cobrindo todos os pontos importantes da prova / capítulo enviado!`;

export const CardsManager: React.FC<CardsManagerProps> = ({
  questions,
  onImportQuestions,
  onResetDefault,
  onBack,
}) => {
  const [filterTheme, setFilterTheme] = useState<ThemeId | 0>(0);
  const [jsonInput, setJsonInput] = useState('');
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  // Modo Anti-Cola: lista oculta por padrão para ninguém ver as respostas na TV!
  const [hideCardsList, setHideCardsList] = useState(true);
  const [hideAnswersOnly, setHideAnswersOnly] = useState(true);
  const [confirmingReset, setConfirmingReset] = useState(false);

  const filtered = filterTheme === 0 ? questions : questions.filter((q) => q.tema === filterTheme);

  const handleCopyPrompt = () => {
    navigator.clipboard?.writeText(AI_SAS_PROMPT);
    setCopiedPrompt(true);
    setTimeout(() => setCopiedPrompt(false), 2500);
  };

  const parseAndImport = (mode: 'merge' | 'replace') => {
    try {
      const cleaned = jsonInput
        .trim()
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/```$/i, '')
        .trim();
      const parsed = JSON.parse(cleaned);
      const list: Question[] = Array.isArray(parsed) ? parsed : parsed.perguntas;
      if (!Array.isArray(list) || list.length === 0) {
        throw new Error('O JSON precisa ser uma lista de cartas ou conter o campo "perguntas".');
      }

      const valid: Question[] = list.map((item, idx) => {
        const tema = Number(item.tema) as ThemeId;
        if (!ALL_THEME_IDS.includes(tema)) {
          throw new Error(`Carta #${idx + 1} tem tema inválido (${item.tema}). Use de 1 a 7.`);
        }
        if (!item.pergunta || !item.opcoes?.A || !item.opcoes?.B || !item.opcoes?.C || !item.opcoes?.D) {
          throw new Error(`Carta #${idx + 1} está incompleta (faltam pergunta ou opções A–D).`);
        }
        const correta = String(item.correta).toUpperCase().trim();
        if (!['A', 'B', 'C', 'D'].includes(correta)) {
          throw new Error(`Carta #${idx + 1} tem resposta correta inválida (${item.correta}).`);
        }
        const rawLevel = String(item.nivel || 'estrela1').toLowerCase().trim();
        const nivel: DifficultyLevel =
          rawLevel === 'estrela2' || rawLevel === 'medio' || rawLevel === '2'
            ? 'estrela2'
            : rawLevel === 'estrela3' || rawLevel === 'desafio' || rawLevel === 'dificil' || rawLevel === '3'
              ? 'estrela3'
              : 'estrela1';

        const id = Number(item.id) || Date.now() + idx;
        return {
          id,
          tema,
          nivel,
          pergunta: String(item.pergunta).trim(),
          opcoes: {
            A: String(item.opcoes.A).trim(),
            B: String(item.opcoes.B).trim(),
            C: String(item.opcoes.C).trim(),
            D: String(item.opcoes.D).trim(),
          },
          correta: correta as 'A' | 'B' | 'C' | 'D',
          explicacao: item.explicacao
            ? String(item.explicacao).trim()
            : `Muito bem! A resposta certa é ${String(item.opcoes[correta as 'A' | 'B' | 'C' | 'D']).trim()}.`,
          bandeira: item.bandeira ? String(item.bandeira).toLowerCase().trim() : undefined,
          ano: Number(item.ano) === 1 || Number(item.ano) === 2 ? (Number(item.ano) as 1 | 2) : undefined,
        };
      });

      onImportQuestions(valid, mode);
      setJsonInput('');
      setStatusMsg({
        type: 'ok',
        text: `${valid.length} carta(s) educativa(s) importada(s) com sucesso (${
          mode === 'merge' ? 'adicionadas ao baralho' : 'baralho substituído'
        })!`,
      });
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'JSON inválido. Verifique a formatação.',
      });
    }
  };

  const handleDownloadJson = () => {
    const temas: Record<string, string> = {};
    ALL_THEME_IDS.forEach((id) => {
      temas[String(id)] = THEME_META[id].name;
    });
    const payload = { temas, perguntas: questions };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'perguntas-gedu.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setJsonInput(reader.result);
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="cards-manager-shell">
      <header className="tv-topbar">
        <button type="button" className="icon-pill-btn" onClick={onBack}>
          <ArrowLeft size={18} />
          <span>Voltar ao Menu</span>
        </button>
        <h2 className="manager-title">📚 Banco de Cartas Gedu ({questions.length} perguntas)</h2>
        <div className="topbar-right">
          <button
            type="button"
            className={`icon-pill-btn ${hideCardsList ? 'pill-active-green' : ''}`}
            onClick={() => setHideCardsList((v) => !v)}
          >
            {hideCardsList ? <Eye size={18} /> : <EyeOff size={18} />}
            <span>{hideCardsList ? 'Mostrar Cartas' : 'Ocultar Cartas (Anti-Cola)'}</span>
          </button>

          {!hideCardsList && (
            <button
              type="button"
              className="icon-pill-btn"
              onClick={() => setHideAnswersOnly((v) => !v)}
            >
              {hideAnswersOnly ? <Eye size={18} /> : <EyeOff size={18} />}
              <span>{hideAnswersOnly ? 'Mostrar Respostas' : 'Ocultar Respostas'}</span>
            </button>
          )}

          <button type="button" className="icon-pill-btn" onClick={handleDownloadJson}>
            <Download size={18} />
            <span>Baixar JSON</span>
          </button>
          <button
            type="button"
            className="icon-pill-btn danger"
            onClick={() => setConfirmingReset(true)}
            title="Volta para o baralho original do Gedu"
          >
            <RotateCcw size={18} />
            <span>Restaurar Padrão</span>
          </button>
        </div>
      </header>

      {confirmingReset && (
        <div className="victory-overlay">
          <div className="victory-card animate-pop" style={{ maxWidth: 500, padding: '28px 26px' }}>
            <RotateCcw size={48} color="#f87171" />
            <h2 style={{ fontSize: '1.6rem', fontWeight: 900 }}>Restaurar baralho padrão?</h2>
            <p style={{ fontSize: '1rem' }}>
              Isso apaga as cartas importadas neste navegador e volta para o banco original de{' '}
              <strong>perguntas.json</strong> do Gedu. Os avatares, nomes e recordes não são apagados.
            </p>
            <div className="victory-actions">
              <button
                type="button"
                className="judge-btn judge-btn-no"
                onClick={() => {
                  onResetDefault();
                  setConfirmingReset(false);
                  setStatusMsg({ type: 'ok', text: 'Baralho padrão restaurado com sucesso!' });
                }}
              >
                <strong>Sim, restaurar padrão</strong>
              </button>
              <button
                type="button"
                className="icon-pill-btn large"
                onClick={() => setConfirmingReset(false)}
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="cards-manager-grid">
        <section className="manager-panel">
          <h3>1. Prompt IA — Transformar Livro SAS Educação em Cartas</h3>
          <p className="manager-sub">
            Fotografe as páginas ou resumos da prova do livro do <strong>SAS Educação (1º ao 3º ano)</strong>,
            cole no Gemini / ChatGPT junto com o prompt abaixo e importe o JSON gerado aqui!
          </p>
          <pre className="prompt-box">{AI_SAS_PROMPT}</pre>
          <button type="button" className="action-btn-secondary" onClick={handleCopyPrompt}>
            {copiedPrompt ? <Check size={18} /> : <Copy size={18} />}
            <span>{copiedPrompt ? 'Prompt copiado!' : 'Copiar Prompt SAS para IA'}</span>
          </button>

          <hr className="manager-divider" />

          <h3>2. Importar novas cartas (JSON)</h3>
          <div className="upload-row">
            <label className="upload-file-label">
              <Upload size={16} />
              <span>Carregar arquivo .json</span>
              <input type="file" accept=".json,application/json" onChange={handleFileUpload} hidden />
            </label>
          </div>
          <textarea
            className="json-textarea"
            rows={7}
            value={jsonInput}
            onChange={(e) => setJsonInput(e.target.value)}
            placeholder='Cole aqui o JSON gerado pela IA (array [...] ou objeto {"perguntas": [...]})'
          />
          {statusMsg && (
            <div className={`status-banner ${statusMsg.type === 'ok' ? 'ok' : 'err'}`}>
              {statusMsg.text}
            </div>
          )}
          <div className="import-actions">
            <button
              type="button"
              className="action-btn-primary"
              disabled={!jsonInput.trim()}
              onClick={() => parseAndImport('merge')}
            >
              Adicionar ao Baralho
            </button>
            <button
              type="button"
              className="action-btn-secondary"
              disabled={!jsonInput.trim()}
              onClick={() => parseAndImport('replace')}
            >
              Substituir Tudo
            </button>
          </div>
        </section>

        <section className="manager-panel list-panel">
          <div className="filter-pills">
            <button
              type="button"
              className={filterTheme === 0 ? 'active' : ''}
              onClick={() => setFilterTheme(0)}
            >
              Todas ({questions.length})
            </button>
            {ALL_THEME_IDS.map((t) => (
              <button
                key={t}
                type="button"
                className={filterTheme === t ? 'active' : ''}
                onClick={() => setFilterTheme(t)}
              >
                <span className="theme-dot" style={{ background: THEME_META[t].color }} />
                {THEME_META[t].emoji} {THEME_META[t].legendLabel} (
                {questions.filter((q) => q.tema === t).length})
              </button>
            ))}
          </div>

          {hideCardsList ? (
            <div className="spoiler-shield-box">
              <div className="spoiler-lock-icon">
                <Lock size={44} color="#facc15" />
              </div>
              <h3>Modo Anti-Cola Ativado</h3>
              <p>
                As <strong>{filtered.length} cartas</strong> desta seleção estão ocultas para ninguém
                espiar as respostas antes de jogar na TV!
              </p>
              <button
                type="button"
                className="action-btn-primary"
                onClick={() => setHideCardsList(false)}
              >
                <Eye size={18} />
                <span>Mostrar Cartas Mesmo Assim</span>
              </button>
            </div>
          ) : (
            <div className="cards-scroll-list">
              {filtered.map((q) => (
                <div
                  key={q.id}
                  className="card-list-item"
                  style={{ borderLeftColor: THEME_META[q.tema].color }}
                >
                  <div className="card-list-top">
                    <span className="card-list-theme" style={{ color: THEME_META[q.tema].badgeBg }}>
                      #{q.id} • {THEME_META[q.tema].emoji} {THEME_META[q.tema].name} •{' '}
                      {DIFFICULTY_META[q.nivel]?.stars || '⭐'}
                    </span>
                    <button
                      type="button"
                      className="mini-audio-btn"
                      onClick={() => soundEngine.speakQuestion(q.pergunta, q.audio, undefined, q.opcoes)}
                      title="Ouvir esta carta"
                    >
                      <Volume2 size={15} /> Ouvir
                    </button>
                  </div>
                  <p className="card-list-q">{q.pergunta}</p>
                  <div className="card-list-ans">
                    {hideAnswersOnly ? (
                      <span className="answer-hidden-pill">🔒 Resposta oculta (anti-cola)</span>
                    ) : (
                      <>
                        Correta:{' '}
                        <strong>
                          {q.correta}) {q.opcoes[q.correta]}
                        </strong>
                        {q.explicacao && <div className="card-list-tip">💡 {q.explicacao}</div>}
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
