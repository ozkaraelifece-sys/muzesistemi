import React from 'react';
import { Pause, Play, Square, Volume2 } from 'lucide-react';
import { ttsEngine } from '../services/tts';

export default function MiniPlayer({ ttsState, salons, onOpenSalon }) {
  if (!ttsState.activeSalonId || (!ttsState.isPlaying && !ttsState.isPaused)) {
    return null;
  }

  const activeSalon = salons.find((s) => s.id === ttsState.activeSalonId);
  if (!activeSalon) return null;

  const progress =
    ttsState.totalSentences > 0
      ? Math.round(((ttsState.currentIndex + 1) / ttsState.totalSentences) * 100)
      : 0;

  return (
    <div className="mini-player">
      <button
        onClick={() => onOpenSalon(activeSalon.id)}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          color: '#fff',
          textAlign: 'left',
          minWidth: 0,
          flex: 1,
        }}
      >
        <div
          style={{
            width: 36,
            height: 36,
            borderRadius: 10,
            background: 'rgba(212, 166, 74, 0.2)',
            display: 'grid',
            placeItems: 'center',
            color: '#f0cb7f',
            flexShrink: 0,
          }}
        >
          <Volume2 size={18} />
        </div>
        <div style={{ minWidth: 0 }}>
          <div
            style={{
              fontSize: '0.86rem',
              fontWeight: 700,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {activeSalon.badge}: {activeSalon.title}
          </div>
          <div style={{ fontSize: '0.73rem', color: '#d6c8b4' }}>
            {ttsState.isPaused ? 'Duraklatıldı' : 'Seslendiriliyor'} • %{progress}
          </div>
        </div>
      </button>

      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <button
          className="play-icon-btn"
          aria-label={ttsState.isPaused ? 'Devam Et' : 'Duraklat'}
          onClick={() =>
            ttsState.isPaused ? ttsEngine.resume() : ttsEngine.pause()
          }
        >
          {ttsState.isPaused ? <Play size={16} /> : <Pause size={16} />}
        </button>
        <button
          className="play-icon-btn"
          aria-label="Durdur"
          onClick={() => ttsEngine.stop()}
        >
          <Square size={14} />
        </button>
      </div>
    </div>
  );
}
