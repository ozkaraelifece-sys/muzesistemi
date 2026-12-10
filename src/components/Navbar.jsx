import React from 'react';
import { Landmark, QrCode, ShieldCheck, Compass } from 'lucide-react';

export default function Navbar({ currentView, onNavigate }) {
  const navItems = [
    { id: 'home', label: 'Salonlar', icon: Compass },
    { id: 'scan', label: 'Karekod Okut', icon: QrCode },
    { id: 'admin', label: 'Yönetim', icon: ShieldCheck },
  ];

  return (
    <>
      <header className="top-header">
        <div className="top-header-inner">
          <button className="brand" onClick={() => onNavigate('home')}>
            <div className="brand-icon">
              <Landmark size={22} />
            </div>
            <div>
              <div className="brand-title">Aksaray Müzesi</div>
              <div className="brand-sub">Sesli Rehber Sistemi</div>
            </div>
          </button>

          <nav className="desktop-nav" aria-label="Ana Menü">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                currentView === item.id ||
                (item.id === 'home' && currentView === 'salon');
              return (
                <button
                  key={item.id}
                  className={`nav-pill ${isActive ? 'active' : ''}`}
                  onClick={() => onNavigate(item.id)}
                >
                  <Icon size={17} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      <nav className="mobile-bottom-nav" aria-label="Mobil Menü">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive =
            currentView === item.id ||
            (item.id === 'home' && currentView === 'salon');
          return (
            <button
              key={item.id}
              className={`mobile-nav-item ${isActive ? 'active' : ''}`}
              onClick={() => onNavigate(item.id)}
            >
              <Icon size={20} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
