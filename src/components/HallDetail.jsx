import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Clock,
  MapPin,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Square,
  Volume2,
} from 'lucide-react';
import { ttsEngine } from '../services/tts';
import { estimateDurationMinutes } from '../services/storage';

const SPEEDS = [0.85, 1.0, 1.15, 1.3];

export default function HallDetail({ salon, autoPlay, ttsState, onBack }) {
  const [needsGesture, setNeedsGesture] = useState(false);

  const sentences = useMemo(
    () => ttsEngine.splitIntoSentences(salon.narrationText),
    [salon.narrationText]
  );

  const isThisSalonActive = ttsState.activeSalonId === salon.id;
  const isPlayingThis = isThisSalonActive && ttsState.isPlaying;
  const isPausedThis = isThisSalonActive && ttsState.isPaused;

  useEffect(() => {
    if (!autoPlay) return;
    // Try automatic playback when opened via QR scan
    const started = ttsEngine.play(salon.narrationText, salon.id, 0, salon);
    const timer = setTimeout(() => {
      if (!started || (ttsEngine.activeSalonId === salon.id && !ttsEngine.isPlaying)) {
        setNeedsGesture(true);
      }
    }, 550);
    return () => clearTimeout(timer);
  }, [salon, autoPlay]);

  const handlePlayToggle = () => {
    setNeedsGesture(false);
    if (isPlayingThis && !isPausedThis) {
      ttsEngine.pause();
    } else if (isPausedThis) {
      ttsEngine.resume();
    } else {
      ttsEngine.play(salon.narrationText, salon.id, 0, salon);
    }
  };

  const handleRestart = () => {
    setNeedsGesture(false);
    ttsEngine.play(salon.narrationText, salon.id, 0, salon);
  };

  const handleJump = (index) => {
    setNeedsGesture(false);
    if (!isThisSalonActive) {
      ttsEngine.play(salon.narrationText, salon.id, index, salon);
    } else {
      ttsEngine.jumpTo(index);
    }
  };

  const activeIndex = isThisSalonActive ? ttsState.currentIndex : -1;
  const progress =
    isThisSalonActive &&
    (ttsState.mode === 'static-mp3' || ttsState.mode === 'custom-audio') &&
    ttsState.duration > 0
      ? Math.round((ttsState.currentTime / ttsState.duration) * 100)
      : isThisSalonActive && sentences.length > 0
      ? Math.round(((ttsState.currentIndex + 1) / sentences.length) * 100)
      : 0;

  const minutes = estimateDurationMinutes(salon.narrationText);

  return (
    <div>
      <button className="detail-back" onClick={onBack}>
        <ArrowLeft size={18} />
        <span>Tüm Salonlara Dön</span>
      </button>

      {needsGesture && (
        <div className="autoplay-banner">
          <div>
            <strong>Sesli Rehber Hazır:</strong> Tarayıcı otomatik sesi
            engelledi. Başlatmak için dokunun.
          </div>
          <button className="btn-primary" onClick={handleRestart}>
            <Volume2 size={17} />
            <span>Sesli Anlatımı Başlat</span>
          </button>
        </div>
      )}

      <div className="detail-card">
        <span className="hall-badge">{salon.badge}</span>
        <h1 className="detail-title">{salon.title}</h1>
        <div className="detail-meta">
          {salon.period && <span>{salon.period}</span>}
          {salon.floor && (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <MapPin size={15} /> {salon.floor}
            </span>
          )}
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <Clock size={15} /> ~{minutes} dk anlatım
          </span>
        </div>

        <div className="player-box">
          <div className="player-top">
            <div className="player-status">
              <Volume2 size={18} color="#f0cb7f" />
              <span>
                {isPlayingThis && !isPausedThis
                  ? `Seslendiriliyor (${ttsState.currentIndex + 1}/${sentences.length})`
                  : isPausedThis
                  ? 'Duraklatıldı'
                  : 'Ücretsiz Google Sesli Rehber'}
              </span>
            </div>
            <span className="voice-chip">{ttsState.voiceLabel}</span>
          </div>

          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${progress}%` }} />
          </div>

          <div className="player-controls">
            <div className="player-buttons">
              <button className="play-main-btn" onClick={handlePlayToggle}>
                {isPlayingThis && !isPausedThis ? (
                  <>
                    <Pause size={18} />
                    <span>Duraklat</span>
                  </>
                ) : isPausedThis ? (
                  <>
                    <Play size={18} />
                    <span>Devam Et</span>
                  </>
                ) : (
                  <>
                    <Play size={18} />
                    <span>Anlatımı Dinle</span>
                  </>
                )}
              </button>

              <button
                className="play-icon-btn"
                title="Önceki Cümle"
                onClick={() => handleJump(Math.max(0, (activeIndex > 0 ? activeIndex : 0) - 1))}
              >
                <SkipBack size={16} />
              </button>

              <button
                className="play-icon-btn"
                title="Sonraki Cümle"
                onClick={() =>
                  handleJump(Math.min(sentences.length - 1, (activeIndex >= 0 ? activeIndex : 0) + 1))
                }
              >
                <SkipForward size={16} />
              </button>

              <button
                className="play-icon-btn"
                title="Baştan Başlat"
                onClick={handleRestart}
              >
                <RotateCcw size={16} />
              </button>

              {(isPlayingThis || isPausedThis) && (
                <button
                  className="play-icon-btn"
                  title="Durdur"
                  onClick={() => ttsEngine.stop()}
                >
                  <Square size={15} />
                </button>
              )}
            </div>

            <div className="speed-group" aria-label="Konuşma Hızı">
              {SPEEDS.map((spd) => (
                <button
                  key={spd}
                  className={`speed-btn ${ttsState.rate === spd ? 'active' : ''}`}
                  onClick={() => ttsEngine.setRate(spd)}
                >
                  {spd}x
                </button>
              ))}
            </div>
          </div>
        </div>

        <div>
          <h2 className="transcript-heading">Anlatım Metni (Takip Etmek İçin Dokunun)</h2>
          <div className="transcript-list">
            {sentences.map((sentence, idx) => (
              <button
                key={idx}
                className={`transcript-sentence ${
                  isThisSalonActive && idx === activeIndex ? 'active' : ''
                }`}
                onClick={() => handleJump(idx)}
              >
                {sentence}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
