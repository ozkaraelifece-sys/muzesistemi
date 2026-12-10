import React from 'react';
import { Clock, Headphones, MapPin, QrCode, Sparkles, Volume2 } from 'lucide-react';
import { estimateDurationMinutes } from '../services/storage';

export default function HallList({ salons, ttsState, onOpenSalon, onOpenScanner }) {
  return (
    <div>
      <section className="hero-banner">
        <div className="hero-eyebrow">
          <Sparkles size={14} />
          <span>Kapadokya’nın Giriş Kapısı • Dijital Sesli Rehber</span>
        </div>
        <h1 className="hero-title">
          Aksaray Müzesi’ni Sesli Anlatımla Keşfedin
        </h1>
        <p className="hero-desc">
          Salon kapılarında yer alan karekodları okutarak bulunduğunuz odadaki
          eserlerin tarihini ücretsiz sesli rehberimizle anında dinleyebilirsiniz.
        </p>
        <div className="hero-actions">
          <button className="btn-primary" onClick={onOpenScanner}>
            <QrCode size={19} />
            <span>Karekod Okut ve Dinle</span>
          </button>
          {salons[0] && (
            <button
              className="btn-secondary"
              onClick={() => onOpenSalon(salons[0].id, true)}
            >
              <Headphones size={18} />
              <span>Giriş Anlatımını Başlat</span>
            </button>
          )}
        </div>
      </section>

      <div className="section-header">
        <div>
          <h2 className="section-title">Müze Salonları</h2>
        </div>
        <span className="section-count">Toplam {salons.length} Bölüm</span>
      </div>

      <div className="hall-grid">
        {salons.map((salon) => {
          const isCurrent =
            ttsState.activeSalonId === salon.id &&
            (ttsState.isPlaying || ttsState.isPaused);
          const minutes = estimateDurationMinutes(salon.narrationText);

          return (
            <button
              key={salon.id}
              className="hall-card"
              onClick={() => onOpenSalon(salon.id, false)}
            >
              <div>
                <div className="hall-card-top">
                  <span className="hall-badge">{salon.badge}</span>
                  {salon.floor && (
                    <span className="hall-floor">
                      <MapPin size={13} />
                      {salon.floor}
                    </span>
                  )}
                </div>
                <h3 className="hall-card-title">{salon.title}</h3>
                {salon.period && (
                  <div className="hall-card-period">{salon.period}</div>
                )}
                <p className="hall-card-summary">
                  {salon.summary || salon.narrationText}
                </p>
              </div>

              <div className="hall-card-footer">
                <span className="hall-duration">
                  <Clock size={14} /> ~{minutes} dk anlatım
                </span>
                <span className={`hall-listen-pill ${isCurrent ? 'playing' : ''}`}>
                  <Volume2 size={14} />
                  {isCurrent ? 'Dinleniyor' : 'Dinle'}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
