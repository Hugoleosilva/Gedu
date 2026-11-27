import React from 'react';
import { PlayerConfig } from '../types';

interface PlayerAvatarProps {
  player: PlayerConfig;
  size?: number;
  active?: boolean;
  className?: string;
}

/**
 * Redimensiona a foto enviada pelo usuário para 256x256 (corte quadrado centralizado)
 * para salvar leve e rápido no localStorage.
 */
export function resizeAvatarFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Erro ao ler imagem'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Arquivo de imagem inválido'));
      img.onload = () => {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL('image/webp', 0.88));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

// Avatares SVG gamer/explorador infantil padrão (enquanto não envia foto personalizada)
const DEFAULT_HAIR_COLORS = ['#f59e0b', '#0284c7', '#e11d48', '#7c3aed'];
const DEFAULT_ACCENT_COLORS = ['#22c55e', '#facc15', '#38bdf8', '#fb7185'];

export const PlayerAvatar: React.FC<PlayerAvatarProps> = ({
  player,
  size = 120,
  active = false,
  className = '',
}) => {
  const hair = DEFAULT_HAIR_COLORS[player.id % DEFAULT_HAIR_COLORS.length];
  const accent = DEFAULT_ACCENT_COLORS[player.id % DEFAULT_ACCENT_COLORS.length];

  return (
    <div
      className={`player-avatar-frame ${active ? 'player-avatar-active' : ''} ${className}`}
      style={
        {
          width: size,
          height: size,
          '--p-color': player.color,
        } as React.CSSProperties
      }
    >
      {player.avatarDataUrl ? (
        <img src={player.avatarDataUrl} alt={player.name} className="player-avatar-img" />
      ) : (
        <svg viewBox="0 0 120 120" className="player-avatar-svg" aria-label={player.name}>
          <defs>
            <radialGradient id={`gedu-avbg-${player.id}`} cx="50%" cy="35%" r="65%">
              <stop offset="0%" stopColor={player.color} stopOpacity="0.6" />
              <stop offset="100%" stopColor="#0f172a" />
            </radialGradient>
          </defs>
          <circle cx="60" cy="60" r="56" fill={`url(#gedu-avbg-${player.id})`} />

          {/* Estrelinhas decorativas */}
          <circle cx="22" cy="26" r="2.5" fill="#fef08a" opacity="0.85" />
          <circle cx="98" cy="30" r="2.2" fill="#fef08a" opacity="0.85" />

          {/* Camiseta / moletom explorador */}
          <path
            d="M22 108 C24 84, 38 78, 60 78 C82 78, 96 84, 98 108 Z"
            fill={player.color}
            stroke="#0f172a"
            strokeWidth="4"
          />
          <path
            d="M46 80 L60 95 L74 80"
            fill="none"
            stroke="#ffffff"
            strokeWidth="4"
            strokeLinecap="round"
          />

          {/* Headset gamer colorido */}
          <path
            d="M26 58 C26 24, 94 24, 94 58"
            fill="none"
            stroke="#0f172a"
            strokeWidth="9"
            strokeLinecap="round"
          />
          <path
            d="M28 58 C28 28, 92 28, 92 58"
            fill="none"
            stroke={accent}
            strokeWidth="4"
            strokeLinecap="round"
          />
          <rect x="18" y="48" width="13" height="24" rx="6" fill={accent} stroke="#0f172a" strokeWidth="3.5" />
          <rect x="89" y="48" width="13" height="24" rx="6" fill={accent} stroke="#0f172a" strokeWidth="3.5" />

          {/* Rosto sorridente */}
          <rect x="33" y="34" width="54" height="48" rx="22" fill="#fed7aa" stroke="#0f172a" strokeWidth="4" />

          {/* Cabelo alegre estilo desenho */}
          <path
            d="M28 47 L36 22 L49 32 L62 16 L71 30 L85 22 L90 47 C78 38, 42 38, 28 47 Z"
            fill={hair}
            stroke="#0f172a"
            strokeWidth="4"
            strokeLinejoin="round"
          />

          {/* Olhos brilhantes */}
          <circle cx="48" cy="54" r="5" fill="#0f172a" />
          <circle cx="72" cy="54" r="5" fill="#0f172a" />
          <circle cx="49.5" cy="52.5" r="1.8" fill="#ffffff" />
          <circle cx="73.5" cy="52.5" r="1.8" fill="#ffffff" />

          {/* Bochechas rosadas */}
          <ellipse cx="40" cy="63" rx="4.5" ry="2.5" fill="#fb7185" opacity="0.55" />
          <ellipse cx="80" cy="63" rx="4.5" ry="2.5" fill="#fb7185" opacity="0.55" />

          {/* Sorrisão feliz */}
          <path d="M51 67 Q60 76 69 67" fill="none" stroke="#0f172a" strokeWidth="3.5" strokeLinecap="round" />
        </svg>
      )}
    </div>
  );
};
