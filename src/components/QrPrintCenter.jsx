import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { ArrowLeft, Download, Printer } from 'lucide-react';

export function getSalonQrUrl(salonId) {
  if (typeof window === 'undefined') return `#/salon/${salonId}?autoplay=1`;
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}#/salon/${salonId}?autoplay=1`;
}

export default function QrPrintCenter({ salons, onBack }) {
  const [qrMap, setQrMap] = useState({});

  useEffect(() => {
    let active = true;
    async function generateAll() {
      const entries = await Promise.all(
        salons.map(async (salon) => {
          const url = getSalonQrUrl(salon.id);
          const dataUrl = await QRCode.toDataURL(url, {
            width: 480,
            margin: 2,
            errorCorrectionLevel: 'H',
            color: { dark: '#1c1917', light: '#ffffff' },
          });
          return [salon.id, { url, dataUrl }];
        })
      );
      if (active) {
        setQrMap(Object.fromEntries(entries));
      }
    }
    generateAll();
    return () => {
      active = false;
    };
  }, [salons]);

  const handleDownload = (salon) => {
    const item = qrMap[salon.id];
    if (!item) return;
    const link = document.createElement('a');
    link.href = item.dataUrl;
    link.download = `aksaray-muzesi-${salon.id}-qr.png`;
    link.click();
  };

  return (
    <div>
      <div
        className="no-print"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          marginBottom: 20,
        }}
      >
        <button className="btn-outline" onClick={onBack}>
          <ArrowLeft size={16} />
          <span>Yönetim Paneline Dön</span>
        </button>

        <div style={{ display: 'flex', gap: 10 }}>
          <button className="btn-primary" onClick={() => window.print()}>
            <Printer size={17} />
            <span>Tüm Karekodları Yazdır (A4)</span>
          </button>
        </div>
      </div>

      <div className="no-print alert-success" style={{ marginBottom: 20 }}>
        Her salon kapısı için karekodlar otomatik olarak oluşturuldu.
        <strong> "Tüm Karekodları Yazdır"</strong> butonuna basarak doğrudan
        yazıcıdan çıktı alabilir veya her kartın altındaki butonla PNG olarak
        indirebilirsiniz.
      </div>

      <div className="qr-print-grid">
        {salons.map((salon) => {
          const item = qrMap[salon.id];
          return (
            <div key={salon.id} className="qr-plaque">
              <div className="qr-plaque-header">AKSARAY MÜZESİ • SESLİ REHBER</div>
              <span className="hall-badge">{salon.badge}</span>
              <div className="qr-plaque-title">{salon.title}</div>
              {item ? (
                <img src={item.dataUrl} alt={`${salon.title} Karekod`} />
              ) : (
                <div style={{ width: 190, height: 190, display: 'grid', placeItems: 'center' }}>
                  Oluşturuluyor...
                </div>
              )}
              <div className="qr-plaque-cta">
                Sesli anlatımı dinlemek için karekodu okutunuz
              </div>
              {item && <div className="qr-plaque-url">{item.url}</div>}
              <button
                className="btn-outline no-print"
                style={{ marginTop: 6, fontSize: '0.78rem', padding: '6px 12px' }}
                onClick={() => handleDownload(salon)}
              >
                <Download size={14} />
                <span>PNG İndir</span>
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
