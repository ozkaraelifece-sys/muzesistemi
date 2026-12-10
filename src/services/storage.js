import { INITIAL_SALONS } from '../data/initialSalons';

const SALONS_KEY = 'aksaray_muze_salons_v1';
const AUTH_KEY = 'aksaray_muze_auth_v1';
const SESSION_KEY = 'aksaray_muze_session_v1';

const DEFAULT_AUTH = {
  username: 'admin',
  password: '123',
  mustChangePassword: true,
};

function getLocalSalons() {
  try {
    const raw = localStorage.getItem(SALONS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore corrupted storage
  }
  localStorage.setItem(SALONS_KEY, JSON.stringify(INITIAL_SALONS));
  return [...INITIAL_SALONS];
}

function saveLocalSalons(salons) {
  localStorage.setItem(SALONS_KEY, JSON.stringify(salons));
  return salons;
}

function getLocalAuth() {
  try {
    const raw = localStorage.getItem(AUTH_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.username && parsed.password) return parsed;
    }
  } catch {
    // ignore
  }
  localStorage.setItem(AUTH_KEY, JSON.stringify(DEFAULT_AUTH));
  return { ...DEFAULT_AUTH };
}

export function getSession() {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setSession(session) {
  if (!session) {
    sessionStorage.removeItem(SESSION_KEY);
  } else {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  }
}

async function tryApi(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error('API_UNAVAILABLE');
  }
  const data = await res.json();
  if (!res.ok) {
    const err = new Error(data.error || 'İstek başarısız oldu');
    err.status = res.status;
    throw err;
  }
  return data;
}

export async function fetchSalons() {
  try {
    const data = await tryApi('/api/salons', { method: 'GET' });
    if (Array.isArray(data.salons) && data.salons.length > 0) {
      saveLocalSalons(data.salons);
      return data.salons;
    }
  } catch (err) {
    if (err.message !== 'API_UNAVAILABLE' && err.status && err.status !== 404) {
      console.warn('API fetchSalons fallback:', err.message);
    }
  }
  return getLocalSalons();
}

export async function saveSalon(salon, token) {
  const local = getLocalSalons();
  const idx = local.findIndex((s) => s.id === salon.id);
  const updated =
    idx >= 0
      ? local.map((s) => (s.id === salon.id ? salon : s))
      : [...local, salon];
  updated.sort((a, b) => (a.order || 999) - (b.order || 999));

  try {
    const data = await tryApi('/api/salons', {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: JSON.stringify({ action: 'upsert', salon }),
    });
    if (Array.isArray(data.salons)) {
      saveLocalSalons(data.salons);
      return data.salons;
    }
  } catch (err) {
    if (err.status === 401 || err.status === 403) throw err;
  }

  return saveLocalSalons(updated);
}

export async function deleteSalon(salonId, token) {
  const local = getLocalSalons().filter((s) => s.id !== salonId);

  try {
    const data = await tryApi('/api/salons', {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: JSON.stringify({ action: 'delete', id: salonId }),
    });
    if (Array.isArray(data.salons)) {
      saveLocalSalons(data.salons);
      return data.salons;
    }
  } catch (err) {
    if (err.status === 401 || err.status === 403) throw err;
  }

  return saveLocalSalons(local);
}

export async function loginAdmin(username, password) {
  try {
    const data = await tryApi('/api/auth', {
      method: 'POST',
      body: JSON.stringify({ action: 'login', username, password }),
    });
    const session = {
      username: data.username,
      mustChangePassword: Boolean(data.mustChangePassword),
      token: data.token,
    };
    setSession(session);
    return session;
  } catch (err) {
    if (err.status === 401) throw err;
  }

  // Local fallback
  const auth = getLocalAuth();
  if (username.trim() === auth.username && password === auth.password) {
    const session = {
      username: auth.username,
      mustChangePassword: Boolean(auth.mustChangePassword),
      token: 'local-session',
    };
    setSession(session);
    return session;
  }
  throw new Error('Kullanıcı adı veya şifre hatalı.');
}

export async function changeAdminPassword(currentPassword, newPassword, token) {
  try {
    const data = await tryApi('/api/auth', {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: JSON.stringify({
        action: 'change-password',
        currentPassword,
        newPassword,
      }),
    });
    const session = {
      username: data.username || 'admin',
      mustChangePassword: false,
      token: data.token || token,
    };
    setSession(session);
    return session;
  } catch (err) {
    if (err.status === 400 || err.status === 401) throw err;
  }

  // Local fallback
  const auth = getLocalAuth();
  if (currentPassword !== auth.password) {
    throw new Error('Mevcut şifre hatalı.');
  }
  const nextAuth = {
    ...auth,
    password: newPassword,
    mustChangePassword: false,
  };
  localStorage.setItem(AUTH_KEY, JSON.stringify(nextAuth));
  const session = {
    username: nextAuth.username,
    mustChangePassword: false,
    token: 'local-session',
  };
  setSession(session);
  return session;
}

export function slugifySalonId(title) {
  const map = {
    ç: 'c',
    ğ: 'g',
    ı: 'i',
    İ: 'i',
    ö: 'o',
    ş: 's',
    ü: 'u',
    Ç: 'c',
    Ğ: 'g',
    Ö: 'o',
    Ş: 's',
    Ü: 'u',
  };
  const replaced = title
    .split('')
    .map((ch) => map[ch] || ch)
    .join('')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return replaced || `salon-${Date.now()}`;
}

export function estimateDurationMinutes(text) {
  if (!text) return 1;
  const words = text.trim().split(/\s+/).length;
  return Math.max(1, Math.round(words / 130));
}

export async function uploadCustomAudio(file, salonId, token) {
  const formData = new FormData();
  formData.append('audio', file);
  formData.append('salonId', salonId || 'salon');

  const isLocalXampp =
    typeof window !== 'undefined' &&
    (window.location.pathname.includes('/muzesistemi') ||
      window.location.hostname === 'localhost');

  const endpoints = isLocalXampp
    ? ['./api/upload_audio.php', '/api/audio']
    : ['/api/audio', './api/upload_audio.php'];

  for (const endpoint of endpoints) {
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: formData,
      });
      const ct = res.headers.get('content-type') || '';
      if (!ct.includes('application/json')) continue;
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Ses yükleme başarısız.');
      if (data.url) return data;
    } catch (err) {
      if (err.message && !err.message.includes('Failed to fetch')) {
        throw err;
      }
    }
  }

  // Fallback to base64 DataURL for pure static dev mode (up to ~2MB)
  if (file.size > 2 * 1024 * 1024) {
    throw new Error('Ses dosyası sunucuya yüklenemedi ve tarayıcı belleği için çok büyük (>2MB).');
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve({ url: reader.result, fileName: file.name });
    reader.onerror = () => reject(new Error('Dosya okunamadı.'));
    reader.readAsDataURL(file);
  });
}
