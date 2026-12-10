import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  CheckCircle2,
  Download,
  Edit3,
  KeyRound,
  LogOut,
  Plus,
  Printer,
  QrCode,
  ShieldCheck,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import {
  changeAdminPassword,
  deleteSalon,
  getSession,
  loginAdmin,
  saveSalon,
  setSession,
  slugifySalonId,
  uploadCustomAudio,
} from '../services/storage';
import { ttsEngine } from '../services/tts';
import QrPrintCenter, { getSalonQrUrl } from './QrPrintCenter';

const EMPTY_FORM = {
  id: '',
  order: 9,
  badge: '',
  title: '',
  period: '',
  floor: '',
  summary: '',
  narrationText: '',
  audioSource: 'auto',
  customAudioUrl: '',
  customAudioName: '',
};

export default function AdminPanel({ salons, onSalonsUpdated, onOpenSalon }) {
  const [session, setLocalSession] = useState(() => getSession());
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  // Password change state
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [pwMsg, setPwMsg] = useState('');
  const [showPwForm, setShowPwForm] = useState(false);

  // Salon form state
  const [form, setForm] = useState({ ...EMPTY_FORM, order: salons.length + 1 });
  const [isEditing, setIsEditing] = useState(false);
  const [saveMsg, setSaveMsg] = useState('');
  const [saveError, setSaveError] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploadingAudio, setUploadingAudio] = useState(false);

  // Newly saved / selected QR preview
  const [qrPreview, setQrPreview] = useState(null);
  const [showPrintCenter, setShowPrintCenter] = useState(false);

  useEffect(() => {
    if (!isEditing) {
      setForm((prev) => ({ ...prev, order: salons.length + 1 }));
    }
  }, [salons.length, isEditing]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      const nextSession = await loginAdmin(username, password);
      setLocalSession(nextSession);
      if (nextSession.mustChangePassword) {
        setCurrentPw(password);
      }
      setPassword('');
    } catch (err) {
      setAuthError(err.message || 'Giriş yapılamadı.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setAuthError('');
    setPwMsg('');
    if (newPw.length < 4) {
      setAuthError('Yeni şifre en az 4 karakter olmalıdır.');
      return;
    }
    if (newPw === '123') {
      setAuthError('Güvenliğiniz için varsayılan "123" şifresinden farklı bir şifre seçin.');
      return;
    }
    if (newPw !== confirmPw) {
      setAuthError('Yeni şifreler eşleşmiyor.');
      return;
    }
    setAuthLoading(true);
    try {
      const updated = await changeAdminPassword(currentPw, newPw, session?.token);
      setLocalSession(updated);
      setCurrentPw('');
      setNewPw('');
      setConfirmPw('');
      setShowPwForm(false);
      setPwMsg('Şifreniz başarıyla güncellendi.');
    } catch (err) {
      setAuthError(err.message || 'Şifre güncellenemedi.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = () => {
    setSession(null);
    setLocalSession(null);
    ttsEngine.stop();
  };

  const generateQrPreview = async (salon) => {
    const url = getSalonQrUrl(salon.id);
    const dataUrl = await QRCode.toDataURL(url, {
      width: 440,
      margin: 2,
      errorCorrectionLevel: 'H',
      color: { dark: '#1c1917', light: '#ffffff' },
    });
    setQrPreview({ salon, url, dataUrl });
  };

  const handleSaveSalon = async (e) => {
    e.preventDefault();
    setSaveError('');
    setSaveMsg('');

    if (!form.title.trim() || !form.narrationText.trim()) {
      setSaveError('Salon adı ve seslendirilecek metin zorunludur.');
      return;
    }

    setSaving(true);
    try {
      const id = isEditing ? form.id : slugifySalonId(form.title);
      const uniqueId =
        !isEditing && salons.some((s) => s.id === id) ? `${id}-${Date.now().toString().slice(-4)}` : id;

      const salonPayload = {
        id: uniqueId,
        order: Number(form.order) || salons.length + 1,
        badge: form.badge.trim() || `${salons.length + 1}. Salon`,
        title: form.title.trim(),
        period: form.period.trim(),
        floor: form.floor.trim() || 'Müze İçi',
        summary:
          form.summary.trim() ||
          form.narrationText.trim().slice(0, 140) + '...',
        narrationText: form.narrationText.trim(),
        audioSource:
          form.audioSource === 'custom' && form.customAudioUrl ? 'custom' : 'auto',
        customAudioUrl: form.customAudioUrl || '',
        customAudioName: form.customAudioName || '',
      };

      const updatedList = await saveSalon(salonPayload, session?.token);
      onSalonsUpdated(updatedList);
      await generateQrPreview(salonPayload);

      setSaveMsg(
        isEditing
          ? `"${salonPayload.title}" güncellendi.`
          : `"${salonPayload.title}" eklendi ve karekodu otomatik oluşturuldu!`
      );
      setForm({ ...EMPTY_FORM, order: updatedList.length + 1 });
      setIsEditing(false);
    } catch (err) {
      setSaveError(err.message || 'Kayıt sırasında bir hata oluştu.');
    } finally {
      setSaving(false);
    }
  };

  const handleAudioFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSaveError('');
    setUploadingAudio(true);
    try {
      const targetId = form.id || slugifySalonId(form.title || 'salon');
      const result = await uploadCustomAudio(file, targetId, session?.token);
      setForm((prev) => ({
        ...prev,
        audioSource: 'custom',
        customAudioUrl: result.url,
        customAudioName: result.fileName || file.name,
      }));
    } catch (err) {
      setSaveError(err.message || 'Ses dosyası yüklenirken hata oluştu.');
    } finally {
      setUploadingAudio(false);
    }
  };

  const handleEditClick = (salon) => {
    setForm({
      ...EMPTY_FORM,
      ...salon,
      audioSource: salon.audioSource || 'auto',
    });
    setIsEditing(true);
    setSaveMsg('');
    setSaveError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteClick = async (salon) => {
    if (!window.confirm(`"${salon.title}" salonunu silmek istediğinize emin misiniz?`)) {
      return;
    }
    try {
      const updated = await deleteSalon(salon.id, session?.token);
      onSalonsUpdated(updated);
      if (qrPreview?.salon?.id === salon.id) setQrPreview(null);
    } catch (err) {
      setSaveError(err.message || 'Silme işlemi başarısız oldu.');
    }
  };

  // 1. Not logged in
  if (!session) {
    return (
      <div className="scanner-card" style={{ maxWidth: 440 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
          <div className="brand-icon">
            <ShieldCheck size={22} />
          </div>
          <div>
            <h1 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.6rem', fontWeight: 700 }}>
              Yönetici Girişi
            </h1>
            <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
              Salon eklemek ve karekod çıktısı almak için giriş yapın.
            </p>
          </div>
        </div>

        {authError && <div className="alert-error">{authError}</div>}

        <form onSubmit={handleLogin}>
          <div className="form-field">
            <label className="form-label">Kullanıcı Adı</label>
            <input
              className="form-input"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="admin"
              required
            />
          </div>
          <div className="form-field">
            <label className="form-label">Şifre</label>
            <input
              className="form-input"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••"
              required
            />
          </div>
          <button
            className="btn-primary"
            style={{ width: '100%' }}
            type="submit"
            disabled={authLoading}
          >
            {authLoading ? 'Giriş Yapılıyor...' : 'Giriş Yap'}
          </button>
        </form>
      </div>
    );
  }

  // 2. First login mandatory password change
  if (session.mustChangePassword) {
    return (
      <div className="scanner-card" style={{ maxWidth: 460 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
          <div className="brand-icon">
            <KeyRound size={22} />
          </div>
          <div>
            <h1 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.55rem', fontWeight: 700 }}>
              İlk Giriş Şifre Değişikliği
            </h1>
            <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
              Güvenliğiniz için devam etmeden önce varsayılan şifreyi değiştirin.
            </p>
          </div>
        </div>

        {authError && <div className="alert-error">{authError}</div>}

        <form onSubmit={handlePasswordChange}>
          <div className="form-field">
            <label className="form-label">Mevcut Şifre</label>
            <input
              className="form-input"
              type="password"
              value={currentPw}
              onChange={(e) => setCurrentPw(e.target.value)}
              required
            />
          </div>
          <div className="form-field">
            <label className="form-label">Yeni Şifre (En az 4 karakter)</label>
            <input
              className="form-input"
              type="password"
              value={newPw}
              onChange={(e) => setNewPw(e.target.value)}
              required
            />
          </div>
          <div className="form-field">
            <label className="form-label">Yeni Şifre (Tekrar)</label>
            <input
              className="form-input"
              type="password"
              value={confirmPw}
              onChange={(e) => setConfirmPw(e.target.value)}
              required
            />
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button
              className="btn-primary"
              style={{ flex: 1 }}
              type="submit"
              disabled={authLoading}
            >
              {authLoading ? 'Kaydediliyor...' : 'Şifreyi Güncelle ve Devam Et'}
            </button>
            <button type="button" className="btn-outline" onClick={handleLogout}>
              Çıkış
            </button>
          </div>
        </form>
      </div>
    );
  }

  // 3. Printable QR Center
  if (showPrintCenter) {
    return (
      <QrPrintCenter
        salons={salons}
        onBack={() => setShowPrintCenter(false)}
      />
    );
  }

  // 4. Main Admin Dashboard
  return (
    <div>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          marginBottom: 20,
        }}
      >
        <div>
          <h1 style={{ fontFamily: 'var(--font-serif)', fontSize: '2rem', fontWeight: 700 }}>
            Müze Yönetim Paneli
          </h1>
          <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
            Yeni salon ekleyin, seslendirme metinlerini düzenleyin ve kapı karekodlarını yazdırın.
          </p>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button className="btn-primary" onClick={() => setShowPrintCenter(true)}>
            <Printer size={17} />
            <span>Tüm Karekodları Yazdır ({salons.length})</span>
          </button>
          <button className="btn-outline" onClick={() => setShowPwForm((v) => !v)}>
            <KeyRound size={16} />
            <span>Şifre Değiştir</span>
          </button>
          <button className="btn-outline" onClick={handleLogout}>
            <LogOut size={16} />
            <span>Çıkış</span>
          </button>
        </div>
      </div>

      {pwMsg && <div className="alert-success">{pwMsg}</div>}

      {showPwForm && (
        <div className="admin-card">
          <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.35rem', marginBottom: 14 }}>
            Yönetici Şifresini Güncelle
          </h2>
          {authError && <div className="alert-error">{authError}</div>}
          <form onSubmit={handlePasswordChange} className="form-grid">
            <div className="form-field">
              <label className="form-label">Mevcut Şifre</label>
              <input
                className="form-input"
                type="password"
                value={currentPw}
                onChange={(e) => setCurrentPw(e.target.value)}
                required
              />
            </div>
            <div className="form-field">
              <label className="form-label">Yeni Şifre</label>
              <input
                className="form-input"
                type="password"
                value={newPw}
                onChange={(e) => setNewPw(e.target.value)}
                required
              />
            </div>
            <div className="form-field">
              <label className="form-label">Yeni Şifre Tekrar</label>
              <input
                className="form-input"
                type="password"
                value={confirmPw}
                onChange={(e) => setConfirmPw(e.target.value)}
                required
              />
            </div>
            <div style={{ display: 'flex', alignItems: 'flex-end', marginBottom: 14 }}>
              <button className="btn-primary" type="submit" disabled={authLoading}>
                Kaydet
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add / Edit Salon Form */}
      <div className="admin-card">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
          <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.5rem', fontWeight: 700 }}>
            {isEditing ? 'Salonu Düzenle' : 'Yeni Salon / Oda Ekle'}
          </h2>
          {isEditing && (
            <button
              className="btn-outline"
              onClick={() => {
                setIsEditing(false);
                setForm({ ...EMPTY_FORM, order: salons.length + 1 });
              }}
            >
              İptal Et
            </button>
          )}
        </div>

        {saveError && <div className="alert-error">{saveError}</div>}
        {saveMsg && (
          <div className="alert-success" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <CheckCircle2 size={18} />
            <span>{saveMsg}</span>
          </div>
        )}

        <form onSubmit={handleSaveSalon}>
          <div className="form-grid">
            <div className="form-field">
              <label className="form-label">Salon Etiketi / Numarası</label>
              <input
                className="form-input"
                type="text"
                placeholder="Örn: VII. Salon"
                value={form.badge}
                onChange={(e) => setForm({ ...form, badge: e.target.value })}
              />
            </div>
            <div className="form-field">
              <label className="form-label">Salon Adı *</label>
              <input
                className="form-input"
                type="text"
                placeholder="Örn: Sikke ve Mücevher Salonu"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                required
              />
            </div>
            <div className="form-field">
              <label className="form-label">Dönem / Alt Başlık</label>
              <input
                className="form-input"
                type="text"
                placeholder="Örn: Pers, Grek, Roma & Osmanlı"
                value={form.period}
                onChange={(e) => setForm({ ...form, period: e.target.value })}
              />
            </div>
            <div className="form-field">
              <label className="form-label">Kat / Konum</label>
              <input
                className="form-input"
                type="text"
                placeholder="Örn: 2. Kat"
                value={form.floor}
                onChange={(e) => setForm({ ...form, floor: e.target.value })}
              />
            </div>
          </div>

          <div className="form-field">
            <label className="form-label">Seslendirme Kaynağı</label>
            <select
              className="form-input"
              value={form.audioSource || 'auto'}
              onChange={(e) => setForm({ ...form, audioSource: e.target.value })}
            >
              <option value="auto">
                Google Türkçe / Tarayıcı Seslendirmesi (Metinden Otomatik Oku)
              </option>
              <option value="custom">
                Kendi Ses Dosyam (MP3 / WAV / OGG / M4A Yükle)
              </option>
            </select>
          </div>

          {form.audioSource === 'custom' && (
            <div
              className="form-field"
              style={{
                padding: '14px 16px',
                borderRadius: 12,
                border: '1px dashed #d4a64a',
                background: '#fffaf0',
              }}
            >
              <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Upload size={15} />
                <span>Özel Ses Dosyası Yükle (Dosya seçilmezse otomatik seslendirme çalışır)</span>
              </label>
              <input
                type="file"
                accept="audio/*"
                onChange={handleAudioFileChange}
                disabled={uploadingAudio}
                style={{ marginTop: 4 }}
              />
              {uploadingAudio && (
                <div style={{ fontSize: '0.84rem', color: 'var(--accent-gold)', marginTop: 6 }}>
                  Ses dosyası yükleniyor...
                </div>
              )}
              {form.customAudioUrl && !uploadingAudio && (
                <div style={{ marginTop: 10 }}>
                  <div style={{ fontSize: '0.82rem', color: '#166534', fontWeight: 600, marginBottom: 6 }}>
                    Yüklü dosya: {form.customAudioName || 'Özel Ses Kaydı'}
                  </div>
                  <audio
                    controls
                    src={form.customAudioUrl}
                    style={{ width: '100%', maxWidth: 420, height: 38 }}
                  />
                  <div style={{ marginTop: 6 }}>
                    <button
                      type="button"
                      className="btn-danger"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          customAudioUrl: '',
                          customAudioName: '',
                        }))
                      }
                    >
                      <Trash2 size={14} />
                      <span>Yüklü Sesi Kaldır</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="form-field">
            <label className="form-label">
              Seslendirilecek Metin * (Google Türkçe okur; özel ses yüklerseniz ekranda metin olarak görünür)
            </label>
            <textarea
              className="form-textarea"
              placeholder="Ziyaretçilere bu odadaki eserler hakkında okunacak metni yazın..."
              value={form.narrationText}
              onChange={(e) => setForm({ ...form, narrationText: e.target.value })}
              required
            />
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <button className="btn-primary" type="submit" disabled={saving || uploadingAudio}>
              <Plus size={18} />
              <span>
                {saving
                  ? 'Kaydediliyor...'
                  : isEditing
                  ? 'Değişiklikleri Kaydet'
                  : 'Odayı Kaydet ve Karekod Oluştur'}
              </span>
            </button>

            <button
              type="button"
              className="btn-outline"
              onClick={() => {
                if (ttsEngine.isPlaying) {
                  ttsEngine.stop();
                } else if (form.narrationText.trim() || form.customAudioUrl) {
                  ttsEngine.play(form.narrationText, 'preview', 0, form);
                }
              }}
            >
              <Volume2 size={16} />
              <span>Sesi Test Et</span>
            </button>
          </div>
        </form>
      </div>

      {/* Automatic QR Preview Card after Save or Click */}
      {qrPreview && (
        <div className="admin-card" style={{ borderColor: '#d4a64a', background: '#fffdf9' }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 24 }}>
            <div className="qr-plaque" style={{ width: 250, padding: 16 }}>
              <div className="qr-plaque-header">AKSARAY MÜZESİ</div>
              <span className="hall-badge">{qrPreview.salon.badge}</span>
              <div className="qr-plaque-title" style={{ fontSize: '1.15rem' }}>
                {qrPreview.salon.title}
              </div>
              <img
                src={qrPreview.dataUrl}
                alt={qrPreview.salon.title}
                style={{ width: 150, height: 150 }}
              />
              <div className="qr-plaque-cta" style={{ fontSize: '0.75rem' }}>
                Sesli anlatım için okutunuz
              </div>
            </div>

            <div style={{ flex: 1, minWidth: 240 }}>
              <h3 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.45rem', marginBottom: 8 }}>
                Karekod Hazır: {qrPreview.salon.title}
              </h3>
              <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginBottom: 14 }}>
                Bu karekod okutulduğunda ziyaretçinin cihazında doğrudan{' '}
                <strong>{qrPreview.salon.title}</strong> sesli anlatımı açılır ve
                otomatik okunur.
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                <a
                  className="btn-primary"
                  href={qrPreview.dataUrl}
                  download={`aksaray-muzesi-${qrPreview.salon.id}-qr.png`}
                  style={{ textDecoration: 'none' }}
                >
                  <Download size={16} />
                  <span>Karekodu İndir (PNG)</span>
                </a>
                <button
                  className="btn-outline"
                  onClick={() => onOpenSalon(qrPreview.salon.id, true)}
                >
                  <Volume2 size={16} />
                  <span>Okutulmuş Gibi Test Et</span>
                </button>
                <button
                  className="btn-outline"
                  onClick={() => setShowPrintCenter(true)}
                >
                  <Printer size={16} />
                  <span>Çıktı Sayfasına Git</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Existing Salons List */}
      <div className="admin-card">
        <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.45rem', marginBottom: 14 }}>
          Kayıtlı Salonlar ({salons.length})
        </h2>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {salons.map((salon) => (
            <div
              key={salon.id}
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                padding: '14px 16px',
                borderRadius: 14,
                border: '1px solid var(--border-stone)',
                background: '#fcfaf7',
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                  <span className="hall-badge">{salon.badge}</span>
                  <strong style={{ fontSize: '1rem' }}>{salon.title}</strong>
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  {salon.period || 'Dönem belirtilmemiş'} • {salon.floor || 'Müze İçi'}
                </div>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <button
                  className="btn-outline"
                  onClick={() => generateQrPreview(salon)}
                >
                  <QrCode size={15} />
                  <span>Karekod</span>
                </button>
                <button
                  className="btn-outline"
                  onClick={() => handleEditClick(salon)}
                >
                  <Edit3 size={15} />
                  <span>Düzenle</span>
                </button>
                <button
                  className="btn-danger"
                  onClick={() => handleDeleteClick(salon)}
                >
                  <Trash2 size={15} />
                  <span>Sil</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
