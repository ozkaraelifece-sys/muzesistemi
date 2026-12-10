import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, Compass, QrCode, RefreshCw } from 'lucide-react';

export default function QrScanner({ salons, onDetected, onBack }) {
  const [error, setError] = useState('');
  const [scanning, setScanning] = useState(false);
  const scannerRef = useRef(null);
  const handledRef = useRef(false);

  const resolveSalonId = (decodedText) => {
    const raw = (decodedText || '').trim();
    if (!raw) return null;

    // 1. Check URL pattern (hash or pathname): #/salon/<id>?autoplay=1, /salon/<id>, or ?salon=<id>
    try {
      const url = new URL(raw);
      if (url.hash && url.hash.includes('/salon/')) {
        const hashClean = url.hash.replace(/^#/, '');
        const [hashPath, hashQuery] = hashClean.split('?');
        const parts = hashPath.split('/').filter(Boolean);
        const salonIdx = parts.indexOf('salon');
        if (salonIdx >= 0 && parts[salonIdx + 1]) {
          const candidate = decodeURIComponent(parts[salonIdx + 1]);
          if (salons.some((s) => s.id === candidate)) return candidate;
        }
        if (hashQuery) {
          const hp = new URLSearchParams(hashQuery).get('salon');
          if (hp && salons.some((s) => s.id === hp)) return hp;
        }
      }
      const paramId = url.searchParams.get('salon');
      if (paramId && salons.some((s) => s.id === paramId)) return paramId;
      const parts = url.pathname.split('/').filter(Boolean);
      const salonIdx = parts.indexOf('salon');
      if (salonIdx >= 0 && parts[salonIdx + 1]) {
        const candidate = decodeURIComponent(parts[salonIdx + 1]);
        if (salons.some((s) => s.id === candidate)) return candidate;
      }
    } catch {
      // not a full URL
    }

    // 2. Direct ID match or salon:<id>
    const clean = raw.replace(/^salon:/i, '').trim();
    const match = salons.find((s) => s.id === clean);
    return match ? match.id : null;
  };

  const startScanner = async () => {
    setError('');
    handledRef.current = false;

    try {
      if (scannerRef.current) {
        try {
          await scannerRef.current.stop();
        } catch {
          // ignore
        }
      }

      const html5Qr = new Html5Qrcode('qr-reader-box');
      scannerRef.current = html5Qr;
      setScanning(true);

      await html5Qr.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 240, height: 240 } },
        async (decodedText) => {
          if (handledRef.current) return;
          const salonId = resolveSalonId(decodedText);
          if (salonId) {
            handledRef.current = true;
            try {
              await html5Qr.stop();
            } catch {
              // ignore
            }
            setScanning(false);
            onDetected(salonId);
          } else {
            setError(`Tanınmayan karekod okundu: "${decodedText}". Lütfen müze salon kapısındaki karekodu okutun.`);
          }
        },
        () => {
          // ignore frame decode errors
        }
      );
    } catch (err) {
      setScanning(false);
      setError(
        'Kamera başlatılamadı. Lütfen tarayıcıdan kamera izni verin veya aşağıdan bulunduğunuz salonu manuel seçin.'
      );
      console.warn('QR Scanner error:', err);
    }
  };

  useEffect(() => {
    startScanner();
    return () => {
      if (scannerRef.current) {
        scannerRef.current
          .stop()
          .catch(() => {})
          .finally(() => {
            try {
              scannerRef.current.clear();
            } catch {
              // ignore
            }
          });
      }
    };
  }, []);

  return (
    <div className="scanner-card">
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
        <div className="brand-icon" style={{ width: 38, height: 38 }}>
          <QrCode size={20} />
        </div>
        <div>
          <h1 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.6rem', fontWeight: 700 }}>
            Salon Karekod Okuyucu
          </h1>
          <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
            Kapıdaki karekodu kameraya doğrultun, sesli anlatım otomatik başlasın.
          </p>
        </div>
      </div>

      <div id="qr-reader-box" />

      {error && <div className="alert-error">{error}</div>}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between', marginBottom: 20 }}>
        <button className="btn-outline" onClick={startScanner}>
          <RefreshCw size={16} />
          <span>{scanning ? 'Kamerayı Yenile' : 'Kamerayı Başlat'}</span>
        </button>
        <button className="btn-outline" onClick={onBack}>
          <Compass size={16} />
          <span>Salon Listesine Dön</span>
        </button>
      </div>

      <div style={{ borderTop: '1px solid var(--border-stone)', paddingTop: 16 }}>
        <div style={{ fontSize: '0.84rem', fontWeight: 600, marginBottom: 10, color: 'var(--text-muted)' }}>
          <Camera size={14} style={{ verticalAlign: 'middle', marginRight: 6 }} />
          Kamera kullanılamıyorsa salonu buradan seçin:
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {salons.map((s) => (
            <button
              key={s.id}
              className="btn-outline"
              style={{ fontSize: '0.8rem', padding: '7px 12px' }}
              onClick={() => onDetected(s.id)}
            >
              {s.badge}: {s.title}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
