import React, { useEffect, useState } from 'react';
import { INITIAL_SALONS } from './data/initialSalons';
import { fetchSalons } from './services/storage';
import { ttsEngine } from './services/tts';
import Navbar from './components/Navbar';
import HallList from './components/HallList';
import HallDetail from './components/HallDetail';
import QrScanner from './components/QrScanner';
import AdminPanel from './components/AdminPanel';
import MiniPlayer from './components/MiniPlayer';

function parseRoute() {
  if (typeof window === 'undefined') {
    return { view: 'home', salonId: null, autoPlay: false };
  }

  // Prefer hash routing so XAMPP subdirectories (/muzesistemi/) and Netlify both work seamlessly
  const rawHash = window.location.hash.replace(/^#/, '');
  if (rawHash) {
    const [hashPath, hashQuery] = rawHash.split('?');
    const cleanPath = (hashPath || '/').replace(/\/+$/, '') || '/';
    const params = new URLSearchParams(hashQuery || '');
    const autoPlay = params.get('autoplay') === '1';

    if (cleanPath.startsWith('/salon/')) {
      const salonId = decodeURIComponent(cleanPath.replace('/salon/', '').split('/')[0]);
      return { view: 'salon', salonId, autoPlay };
    }
    if (cleanPath === '/tarayici' || cleanPath === '/scan') {
      return { view: 'scan', salonId: null, autoPlay: false };
    }
    if (cleanPath === '/yonetim' || cleanPath === '/admin') {
      return { view: 'admin', salonId: null, autoPlay: false };
    }
    return { view: 'home', salonId: null, autoPlay: false };
  }

  // Fallback to pathname routing
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(window.location.search);
  const autoPlay = params.get('autoplay') === '1';

  if (path.includes('/salon/')) {
    const afterSalon = path.split('/salon/')[1] || '';
    const salonId = decodeURIComponent(afterSalon.split('/')[0]);
    if (salonId) return { view: 'salon', salonId, autoPlay };
  }
  if (params.get('salon')) {
    return { view: 'salon', salonId: params.get('salon'), autoPlay };
  }
  if (path.endsWith('/tarayici') || path.endsWith('/scan')) {
    return { view: 'scan', salonId: null, autoPlay: false };
  }
  if (path.endsWith('/yonetim') || path.endsWith('/admin')) {
    return { view: 'admin', salonId: null, autoPlay: false };
  }
  return { view: 'home', salonId: null, autoPlay: false };
}

export default function App() {
  const [salons, setSalons] = useState(INITIAL_SALONS);
  const [route, setRoute] = useState(parseRoute);
  const [ttsState, setTtsState] = useState(() => ttsEngine.getState());

  useEffect(() => {
    const unsub = ttsEngine.subscribe(setTtsState);
    return unsub;
  }, []);

  useEffect(() => {
    fetchSalons().then((loaded) => {
      if (Array.isArray(loaded) && loaded.length > 0) {
        setSalons(loaded);
      }
    });
  }, []);

  useEffect(() => {
    const onRouteChange = () => setRoute(parseRoute());
    window.addEventListener('popstate', onRouteChange);
    window.addEventListener('hashchange', onRouteChange);
    return () => {
      window.removeEventListener('popstate', onRouteChange);
      window.removeEventListener('hashchange', onRouteChange);
    };
  }, []);

  const navigateTo = (view, salonId = null, autoPlay = false) => {
    let hash = '#/';
    if (view === 'salon' && salonId) {
      hash = `#/salon/${encodeURIComponent(salonId)}${autoPlay ? '?autoplay=1' : ''}`;
    } else if (view === 'scan') {
      hash = '#/tarayici';
    } else if (view === 'admin') {
      hash = '#/yonetim';
    }
    window.location.hash = hash;
    setRoute({ view, salonId, autoPlay });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const activeSalon =
    route.view === 'salon'
      ? salons.find((s) => s.id === route.salonId) || null
      : null;

  return (
    <div>
      <Navbar
        currentView={route.view}
        onNavigate={(v) => navigateTo(v)}
      />

      <main className="main-container">
        {route.view === 'home' && (
          <HallList
            salons={salons}
            ttsState={ttsState}
            onOpenSalon={(id, auto) => navigateTo('salon', id, auto)}
            onOpenScanner={() => navigateTo('scan')}
          />
        )}

        {route.view === 'salon' && activeSalon && (
          <HallDetail
            salon={activeSalon}
            autoPlay={route.autoPlay}
            ttsState={ttsState}
            onBack={() => navigateTo('home')}
          />
        )}

        {route.view === 'salon' && !activeSalon && (
          <div className="scanner-card" style={{ textAlign: 'center' }}>
            <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.6rem', marginBottom: 10 }}>
              Salon Bulunamadı
            </h2>
            <p style={{ color: 'var(--text-muted)', marginBottom: 18 }}>
              Aradığınız salon henüz yüklenmemiş veya kaldırılmış olabilir.
            </p>
            <button className="btn-primary" onClick={() => navigateTo('home')}>
              Tüm Salonlara Dön
            </button>
          </div>
        )}

        {route.view === 'scan' && (
          <QrScanner
            salons={salons}
            onDetected={(id) => navigateTo('salon', id, true)}
            onBack={() => navigateTo('home')}
          />
        )}

        {route.view === 'admin' && (
          <AdminPanel
            salons={salons}
            onSalonsUpdated={(updated) => setSalons(updated)}
            onOpenSalon={(id, auto) => navigateTo('salon', id, auto)}
          />
        )}
      </main>

      <MiniPlayer
        ttsState={ttsState}
        salons={salons}
        onOpenSalon={(id) => navigateTo('salon', id, false)}
      />
    </div>
  );
}
