/**
 * 天九牌音效合成與語音報讀模組（純瀏覽器 Web Audio + Web Speech API）
 */
(function (global) {
  'use strict';

  let audioCtx = null;
  let soundEnabled = true;
  let voiceEnabled = false;
  let preferredVoice = null;

  function ensureContext() {
    if (!audioCtx) {
      const Ctx = global.AudioContext || global.webkitAudioContext;
      if (Ctx) {
        audioCtx = new Ctx();
      }
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function initVoices() {
    if (!('speechSynthesis' in global)) return;
    const load = () => {
      const voices = global.speechSynthesis.getVoices() || [];
      preferredVoice =
        voices.find((v) => /zh[-_]?TW/i.test(v.lang)) ||
        voices.find((v) => /zh[-_]?HK/i.test(v.lang)) ||
        voices.find((v) => /zh/i.test(v.lang)) ||
        null;
    };
    load();
    if (global.speechSynthesis.onvoiceschanged !== undefined) {
      global.speechSynthesis.onvoiceschanged = load;
    }
  }

  function setSoundEnabled(val) {
    soundEnabled = Boolean(val);
  }

  function setVoiceEnabled(val) {
    voiceEnabled = Boolean(val);
    if (!voiceEnabled && 'speechSynthesis' in global) {
      try {
        global.speechSynthesis.cancel();
      } catch (_) {}
    }
  }

  /**
   * 合成溫潤的骨牌敲擊聲（帶通濾波噪訊 + 短木質共鳴）
   */
  function playWoodClack(freq = 540, gainPeak = 0.22, duration = 0.08, delay = 0) {
    if (!soundEnabled) return;
    const ctx = ensureContext();
    if (!ctx) return;

    const start = ctx.currentTime + delay;

    // 短促高頻清脆起音
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, start);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.45, start + duration);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(gainPeak, start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.01);

    // 輕微骨牌材質聲響
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2.1, start);
    osc2.frequency.exponentialRampToValueAtTime(freq * 1.1, start + duration * 0.6);

    gain2.gain.setValueAtTime(0.0001, start);
    gain2.gain.linearRampToValueAtTime(gainPeak * 0.35, start + 0.004);
    gain2.gain.exponentialRampToValueAtTime(0.0001, start + duration * 0.6);

    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(start);
    osc2.stop(start + duration);
  }

  function playTone(freq, duration = 0.22, gainPeak = 0.14, delay = 0, type = 'sine') {
    if (!soundEnabled) return;
    const ctx = ensureContext();
    if (!ctx) return;
    const start = ctx.currentTime + delay;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(gainPeak, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  function playSelect() {
    playWoodClack(760, 0.14, 0.055);
  }

  function playPlace() {
    playWoodClack(520, 0.26, 0.09);
  }

  function playSluff() {
    playWoodClack(300, 0.15, 0.075);
  }

  function playShuffle() {
    for (let i = 0; i < 6; i++) {
      playWoodClack(460 + (i % 3) * 75, 0.12, 0.05, i * 0.055);
    }
  }

  function playWinTrick() {
    // 溫暖五聲音階上行
    playTone(523.25, 0.18, 0.13, 0);     // C5
    playTone(659.25, 0.26, 0.14, 0.1);   // E5
  }

  function playVictory() {
    const notes = [523.25, 587.33, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      playTone(n, 0.3, 0.14, idx * 0.09, 'triangle');
    });
  }

  function playHint() {
    playTone(660, 0.14, 0.11, 0, 'sine');
    playTone(880, 0.2, 0.11, 0.09, 'sine');
  }

  function playError() {
    playTone(260, 0.18, 0.12, 0, 'sine');
  }

  function speak(text, force = false) {
    if ((!voiceEnabled && !force) || !text || !('speechSynthesis' in global)) return;
    try {
      global.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = preferredVoice ? preferredVoice.lang : 'zh-TW';
      if (preferredVoice) utter.voice = preferredVoice;
      utter.rate = 0.94;
      utter.pitch = 1.0;
      utter.volume = 0.95;
      global.speechSynthesis.speak(utter);
    } catch (_) {}
  }

  initVoices();

  global.TienGowAudio = {
    setSoundEnabled,
    setVoiceEnabled,
    playSelect,
    playPlace,
    playSluff,
    playShuffle,
    playWinTrick,
    playVictory,
    playHint,
    playError,
    speak
  };
})(window);
