// Natural Google Turkish Audio Engine
// 1. Plays pre-generated Google TTS MP3 files (./audio/<id>.mp3) for the 8 museum halls
// 2. Uses Google TTS MP3 proxy (./api/tts.php on XAMPP, /api/tts on Netlify) for newly added/edited halls
// 3. Falls back to Web Speech API only if offline/unavailable

import { INITIAL_SALONS } from '../data/initialSalons';

const STATIC_SALON_IDS = new Set(INITIAL_SALONS.map((s) => s.id));

class MuseumTTSEngine {
  constructor() {
    this.synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
    this.audio = typeof Audio !== 'undefined' ? new Audio() : null;
    this.sentences = [];
    this.currentIndex = 0;
    this.isPlaying = false;
    this.isPaused = false;
    this.rate = 1.0;
    this.listeners = new Set();
    this.activeSalonId = null;
    this.mode = 'google-mp3'; // 'static-mp3' | 'google-proxy' | 'webspeech'
    this.duration = 0;
    this.currentTime = 0;
    this._proxyEndpoint = null;

    if (this.audio) {
      this.audio.preload = 'auto';
      this.audio.addEventListener('timeupdate', () => this._onAudioTimeUpdate());
      this.audio.addEventListener('loadedmetadata', () => {
        this.duration = this.audio.duration || 0;
        this._emit();
      });
      this.audio.addEventListener('ended', () => this._onAudioEnded());
      this.audio.addEventListener('error', () => this._onAudioError());
    }
  }

  getVoiceLabel() {
    if (this.mode === 'custom-audio') return 'Özel Ses Kaydı (Yüklü Dosya)';
    if (this.mode === 'static-mp3') return 'Google Türkçe (HD Ses Dosyası)';
    if (this.mode === 'google-proxy') return 'Google Türkçe (Canlı Ses)';
    return 'Sistem Sesi';
  }

  subscribe(fn) {
    this.listeners.add(fn);
    fn(this.getState());
    return () => this.listeners.delete(fn);
  }

  getState() {
    return {
      isPlaying: this.isPlaying,
      isPaused: this.isPaused,
      currentIndex: this.currentIndex,
      totalSentences: this.sentences.length,
      sentences: this.sentences,
      rate: this.rate,
      activeSalonId: this.activeSalonId,
      voiceLabel: this.getVoiceLabel(),
      mode: this.mode,
      duration: this.duration,
      currentTime: this.currentTime,
      supported: true,
    };
  }

  _emit() {
    const state = this.getState();
    this.listeners.forEach((fn) => fn(state));
  }

  splitIntoSentences(text) {
    if (!text) return [];
    const rawBlocks = text
      .split(/\n+/)
      .map((b) => b.trim())
      .filter(Boolean);

    const rawResult = [];
    for (const block of rawBlocks) {
      const parts = block.match(/[^.!?]+[.!?]+(?:\s|$)|[^.!?]+$/g) || [block];
      for (const part of parts) {
        const trimmed = part.trim();
        if (!trimmed) continue;
        if (trimmed.length > 170) {
          const subParts = trimmed.split(/(?<=[,;:])\s+/);
          let buffer = '';
          for (const sub of subParts) {
            if ((buffer + ' ' + sub).trim().length > 165 && buffer) {
              rawResult.push(buffer.trim());
              buffer = sub;
            } else {
              buffer = buffer ? `${buffer} ${sub}` : sub;
            }
          }
          if (buffer.trim()) rawResult.push(buffer.trim());
        } else {
          rawResult.push(trimmed);
        }
      }
    }

    // Enforce hard <= 170 char limit on word boundaries for Google TTS proxy
    const finalResult = [];
    for (const item of rawResult) {
      if (item.length <= 170) {
        finalResult.push(item);
      } else {
        const words = item.split(/\s+/);
        let buf = '';
        for (const w of words) {
          if ((buf + ' ' + w).trim().length > 170 && buf) {
            finalResult.push(buf.trim());
            buf = w;
          } else {
            buf = buf ? `${buf} ${w}` : w;
          }
        }
        if (buf.trim()) finalResult.push(buf.trim());
      }
    }
    return finalResult;
  }

  _canUseStaticMp3(salonId, text) {
    if (!salonId || !STATIC_SALON_IDS.has(salonId)) return false;
    const initial = INITIAL_SALONS.find((s) => s.id === salonId);
    return initial && initial.narrationText.trim() === (text || '').trim();
  }

  async _detectProxyEndpoint() {
    if (this._proxyEndpoint) return this._proxyEndpoint;
    // Check if Netlify /api/tts or XAMPP ./api/tts.php is available
    const isLocalXampp =
      typeof window !== 'undefined' &&
      (window.location.pathname.includes('/muzesistemi') ||
        window.location.hostname === 'localhost');

    if (isLocalXampp) {
      this._proxyEndpoint = './api/tts.php';
    } else {
      this._proxyEndpoint = '/api/tts';
    }
    return this._proxyEndpoint;
  }

  play(text, salonId = null, startIndex = 0, salon = null) {
    this.stop(false);
    this.sentences = this.splitIntoSentences(text);

    const hasCustomAudio =
      salon &&
      salon.audioSource === 'custom' &&
      typeof salon.customAudioUrl === 'string' &&
      salon.customAudioUrl.trim().length > 0;

    if (!this.sentences.length && !hasCustomAudio) return false;

    this.activeSalonId = salonId;
    this.currentIndex = Math.max(0, Math.min(startIndex, Math.max(0, this.sentences.length - 1)));
    this.isPlaying = true;
    this.isPaused = false;

    if (this.audio && hasCustomAudio) {
      this.mode = 'custom-audio';
      this.audio.src = salon.customAudioUrl;
      this.audio.playbackRate = this.rate;
      this.audio.currentTime = 0;
      this._emit();
      this.audio.play().catch(() => {
        this.isPlaying = false;
        this._emit();
      });
      return true;
    }

    if (this.audio && this._canUseStaticMp3(salonId, text)) {
      this.mode = 'static-mp3';
      this.audio.src = `./audio/${encodeURIComponent(salonId)}.mp3`;
      this.audio.playbackRate = this.rate;
      this.audio.currentTime = 0;
      this._emit();
      this.audio.play().catch(() => {
        // Browser blocked autoplay before user gesture
        this.isPlaying = false;
        this._emit();
      });
      return true;
    }

    if (this.audio) {
      this.mode = 'google-proxy';
      this._emit();
      this._playProxySentence();
      return true;
    }

    this.mode = 'webspeech';
    this._emit();
    this._speakWebSpeech();
    return true;
  }

  async _playProxySentence() {
    if (!this.isPlaying || this.isPaused) return;
    if (this.currentIndex >= this.sentences.length) {
      this.stop();
      return;
    }
    const endpoint = await this._detectProxyEndpoint();
    const sentence = this.sentences[this.currentIndex];
    this.audio.src = `${endpoint}?q=${encodeURIComponent(sentence)}`;
    this.audio.playbackRate = this.rate;
    this._emit();
    this.audio.play().catch(() => {
      // Fallback to Web Speech if proxy fails
      this.mode = 'webspeech';
      this._speakWebSpeech();
    });
  }

  _onAudioTimeUpdate() {
    if (!this.audio || (this.mode !== 'static-mp3' && this.mode !== 'custom-audio')) return;
    this.currentTime = this.audio.currentTime || 0;
    this.duration = this.audio.duration || 0;
    if (this.duration > 0 && this.sentences.length > 0) {
      // Estimate active sentence proportionally by character length
      const totalChars = this.sentences.reduce((acc, s) => acc + s.length, 0);
      const targetChar = (this.currentTime / this.duration) * totalChars;
      let acc = 0;
      let idx = 0;
      for (let i = 0; i < this.sentences.length; i++) {
        acc += this.sentences[i].length;
        if (acc >= targetChar) {
          idx = i;
          break;
        }
      }
      if (idx !== this.currentIndex) {
        this.currentIndex = idx;
      }
    }
    this._emit();
  }

  _onAudioEnded() {
    if (!this.isPlaying || this.isPaused) return;
    if (this.mode === 'static-mp3' || this.mode === 'custom-audio') {
      this.stop();
      return;
    }
    if (this.mode === 'google-proxy') {
      this.currentIndex += 1;
      if (this.currentIndex < this.sentences.length) {
        this._playProxySentence();
      } else {
        this.stop();
      }
    }
  }

  _onAudioError() {
    if (!this.isPlaying) return;
    if (this.mode === 'google-proxy') {
      // Try alternate endpoint once, otherwise fallback to webspeech
      if (this._proxyEndpoint === '/api/tts') {
        this._proxyEndpoint = './api/tts.php';
        this._playProxySentence();
        return;
      }
      this.mode = 'webspeech';
      this._speakWebSpeech();
    } else if (this.mode === 'static-mp3') {
      this.mode = 'google-proxy';
      this._playProxySentence();
    }
  }

  _speakWebSpeech() {
    if (!this.synth || !this.isPlaying || this.isPaused) return;
    if (this.currentIndex >= this.sentences.length) {
      this.stop();
      return;
    }
    const utterance = new SpeechSynthesisUtterance(this.sentences[this.currentIndex]);
    utterance.lang = 'tr-TR';
    utterance.rate = this.rate;
    const expected = this.currentIndex;
    utterance.onend = () => {
      if (!this.isPlaying || this.isPaused || this.currentIndex !== expected) return;
      this.currentIndex += 1;
      if (this.currentIndex < this.sentences.length) {
        this._emit();
        this._speakWebSpeech();
      } else {
        this.stop();
      }
    };
    this.synth.speak(utterance);
  }

  pause() {
    if (!this.isPlaying || this.isPaused) return;
    this.isPaused = true;
    if (this.mode === 'webspeech') {
      this.synth?.cancel();
    } else if (this.audio) {
      this.audio.pause();
    }
    this._emit();
  }

  resume() {
    if (!this.isPlaying || !this.isPaused) return;
    this.isPaused = false;
    if (this.mode === 'webspeech') {
      this._emit();
      this._speakWebSpeech();
    } else if (this.audio) {
      this.audio.play().catch(() => {});
      this._emit();
    }
  }

  jumpTo(index) {
    if (!this.sentences.length) return;
    const clamped = Math.max(0, Math.min(index, this.sentences.length - 1));
    this.currentIndex = clamped;
    this.isPlaying = true;
    this.isPaused = false;

    if ((this.mode === 'static-mp3' || this.mode === 'custom-audio') && this.audio && this.duration > 0) {
      const totalChars = this.sentences.reduce((acc, s) => acc + s.length, 0);
      const charsBefore = this.sentences
        .slice(0, clamped)
        .reduce((acc, s) => acc + s.length, 0);
      this.audio.currentTime = (charsBefore / totalChars) * this.duration;
      this.audio.play().catch(() => {});
      this._emit();
      return;
    }

    if (this.mode === 'google-proxy') {
      this.audio?.pause();
      this._playProxySentence();
      return;
    }

    this.synth?.cancel();
    this._emit();
    this._speakWebSpeech();
  }

  setRate(newRate) {
    this.rate = newRate;
    if (this.audio) {
      this.audio.playbackRate = newRate;
    }
    this._emit();
    if (this.mode === 'webspeech' && this.isPlaying && !this.isPaused) {
      this.synth?.cancel();
      this._speakWebSpeech();
    }
  }

  stop(emit = true) {
    if (this.audio) {
      this.audio.pause();
      this.audio.removeAttribute('src');
      this.audio.load();
    }
    if (this.synth) {
      this.synth.cancel();
    }
    this.isPlaying = false;
    this.isPaused = false;
    this.currentIndex = 0;
    this.currentTime = 0;
    this.duration = 0;
    if (emit) this._emit();
  }
}

export const ttsEngine = new MuseumTTSEngine();
