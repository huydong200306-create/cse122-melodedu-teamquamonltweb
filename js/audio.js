/**
 * MelodEdu - Shared Web Audio API Module (TASK-29)
 * ------------------------------------------------------------------
 * Hỗ trợ dùng chung cho các chức năng trực quan:
 *   1. Bàn phím Piano Canvas (TASK-08) - ánh xạ phím A–K & quãng tám 4
 *   2. Luyện nghe cao độ & nhận biết quãng âm (TASK-10)
 *   3. Phát chuỗi nốt từng bước từ sheetNotes trong db.json (TASK-08/09)
 *   4. Chế độ luyện nhịp & metronome (TASK-10)
 *
 * Tự động xử lý chính sách chặn autoplay của trình duyệt bằng cách
 * khởi tạo lười (lazy init) và gọi AudioContext.resume() khi có thao tác.
 * ------------------------------------------------------------------
 */
(function (global) {
  'use strict';

  const NOTE_INDEX = {
    'C': 0,
    'C#': 1, 'DB': 1,
    'D': 2,
    'D#': 3, 'EB': 3,
    'E': 4,
    'F': 5,
    'F#': 6, 'GB': 6,
    'G': 7,
    'G#': 8, 'AB': 8,
    'A': 9,
    'A#': 10, 'BB': 10,
    'B': 11
  };

  const NOTE_LABEL_VI = {
    'C': 'Đô',
    'C#': 'Đô#',
    'D': 'Rê',
    'D#': 'Rê#',
    'E': 'Mi',
    'F': 'Fa',
    'F#': 'Fa#',
    'G': 'Sol',
    'G#': 'Sol#',
    'A': 'La',
    'A#': 'La#',
    'B': 'Si'
  };

  const INTERVAL_NAMES_VI = {
    0: 'Quãng 1 đúng (đồng âm)',
    1: 'Quãng 2 thứ',
    2: 'Quãng 2 trưởng',
    3: 'Quãng 3 thứ',
    4: 'Quãng 3 trưởng',
    5: 'Quãng 4 đúng',
    6: 'Quãng 4 tăng / 5 giảm',
    7: 'Quãng 5 đúng',
    8: 'Quãng 6 thứ',
    9: 'Quãng 6 trưởng',
    10: 'Quãng 7 thứ',
    11: 'Quãng 7 trưởng',
    12: 'Quãng 8 đúng'
  };

  const KEYBOARD_LAYOUT_OCTAVE_4 = [
    { note: 'C4', label: 'Đô', key: 'A', isBlack: false, frequency: 261.63 },
    { note: 'C#4', label: 'Đô#', key: 'W', isBlack: true, frequency: 277.18 },
    { note: 'D4', label: 'Rê', key: 'S', isBlack: false, frequency: 293.66 },
    { note: 'D#4', label: 'Rê#', key: 'E', isBlack: true, frequency: 311.13 },
    { note: 'E4', label: 'Mi', key: 'D', isBlack: false, frequency: 329.63 },
    { note: 'F4', label: 'Fa', key: 'F', isBlack: false, frequency: 349.23 },
    { note: 'F#4', label: 'Fa#', key: 'T', isBlack: true, frequency: 369.99 },
    { note: 'G4', label: 'Sol', key: 'G', isBlack: false, frequency: 392.00 },
    { note: 'G#4', label: 'Sol#', key: 'Y', isBlack: true, frequency: 415.30 },
    { note: 'A4', label: 'La', key: 'H', isBlack: false, frequency: 440.00 },
    { note: 'A#4', label: 'La#', key: 'U', isBlack: true, frequency: 466.16 },
    { note: 'B4', label: 'Si', key: 'J', isBlack: false, frequency: 493.88 },
    { note: 'C5', label: 'Đô', key: 'K', isBlack: false, frequency: 523.25 }
  ];

  // Trạng thái nội bộ
  let audioCtx = null;
  let masterGain = null;
  let masterVolume = 0.7; // Mặc định 70% khớp mockup
  let isMutedState = false;
  let activeVoices = [];
  let sequenceTimers = [];
  let sequenceRunning = false;
  let metronomeTimer = null;
  let metronomeRunning = false;
  let metronomeBeatIndex = 0;

  // ------------------------------------------------------------------
  // Khởi tạo & mở khóa AudioContext (chống chặn autoplay)
  // ------------------------------------------------------------------
  function isSupported() {
    return typeof window !== 'undefined' &&
      Boolean(window.AudioContext || window.webkitAudioContext);
  }

  function ensureContext() {
    if (!isSupported()) return null;
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      audioCtx = new Ctx();
      masterGain = audioCtx.createGain();
      masterGain.gain.value = isMutedState ? 0 : masterVolume;
      masterGain.connect(audioCtx.destination);
    }
    return audioCtx;
  }

  async function unlock() {
    const ctx = ensureContext();
    if (!ctx) {
      return { ok: false, state: 'unsupported', message: 'Trình duyệt không hỗ trợ Web Audio API.' };
    }
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch (err) {
        return {
          ok: false,
          state: ctx.state,
          message: 'Trình duyệt đang chặn tự động phát âm thanh. Vui lòng tương tác với trang rồi thử lại.'
        };
      }
    }
    return { ok: true, state: ctx.state };
  }

  function getState() {
    if (!isSupported()) return 'unsupported';
    return audioCtx ? audioCtx.state : 'idle';
  }

  // ------------------------------------------------------------------
  // Chuyển đổi nốt nhạc <-> MIDI <-> tần số (Hz)
  // ------------------------------------------------------------------
  function parseNote(noteStr) {
    if (typeof noteStr !== 'string') return null;
    const match = noteStr.trim().match(/^([A-Ga-g])([#b]?)(-?\d)$/);
    if (!match) return null;
    const letter = match[1].toUpperCase();
    const accidental = match[2] === 'b' ? 'B' : (match[2] === '#' ? '#' : '');
    const octave = parseInt(match[3], 10);
    const semitone = NOTE_INDEX[letter + accidental];
    if (semitone === undefined) return null;
    return {
      name: letter + (match[2] || '') + octave,
      pitchClass: letter + (accidental === 'B' ? 'b' : accidental),
      semitone: semitone,
      octave: octave,
      midi: (octave + 1) * 12 + semitone
    };
  }

  function noteToFrequency(input) {
    if (typeof input === 'number' && Number.isFinite(input) && input > 0) {
      return Math.round(input * 100) / 100;
    }
    if (input && typeof input === 'object') {
      if (typeof input.frequency === 'number' && Number.isFinite(input.frequency) && input.frequency > 0) {
        return Math.round(input.frequency * 100) / 100;
      }
      if (typeof input.note === 'string') {
        return noteToFrequency(input.note);
      }
      return null;
    }
    const parsed = parseNote(input);
    if (!parsed) return null;
    const freq = 440 * Math.pow(2, (parsed.midi - 69) / 12);
    return Math.round(freq * 100) / 100;
  }

  function getNoteLabelVi(noteStr) {
    const parsed = parseNote(noteStr);
    if (!parsed) return '';
    const sharpKey = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'][parsed.semitone];
    return NOTE_LABEL_VI[sharpKey] || parsed.pitchClass;
  }

  function getIntervalNameVi(noteA, noteB) {
    const pA = parseNote(noteA);
    const pB = parseNote(noteB);
    if (!pA || !pB) return null;
    const diff = Math.abs(pB.midi - pA.midi);
    return INTERVAL_NAMES_VI[diff] || ('Quãng ' + diff + ' bán âm');
  }

  function getKeyboardLayout() {
    return KEYBOARD_LAYOUT_OCTAVE_4.map(function (item) {
      return Object.assign({}, item);
    });
  }

  function findKeyByComputerKey(computerKey) {
    if (typeof computerKey !== 'string') return null;
    const upper = computerKey.trim().toUpperCase();
    const found = KEYBOARD_LAYOUT_OCTAVE_4.find(function (item) {
      return item.key === upper;
    });
    return found ? Object.assign({}, found) : null;
  }

  // ------------------------------------------------------------------
  // Quản lý âm lượng
  // ------------------------------------------------------------------
  function clampVolume(value) {
    if (typeof value !== 'number' || !Number.isFinite(value)) return masterVolume;
    return Math.min(1, Math.max(0, value));
  }

  function applyMasterGain() {
    if (!masterGain || !audioCtx) return;
    const target = isMutedState ? 0 : masterVolume;
    try {
      masterGain.gain.setTargetAtTime(target, audioCtx.currentTime, 0.015);
    } catch (err) {
      masterGain.gain.value = target;
    }
  }

  function setVolume(value) {
    masterVolume = clampVolume(value);
    applyMasterGain();
    return masterVolume;
  }

  function getVolume() {
    return masterVolume;
  }

  function setMuted(muted) {
    isMutedState = Boolean(muted);
    applyMasterGain();
    return isMutedState;
  }

  function isMuted() {
    return isMutedState;
  }

  // ------------------------------------------------------------------
  // Phát nốt đơn có ADSR envelope mượt (tránh tiếng "click")
  // ------------------------------------------------------------------
  function removeVoice(voice) {
    activeVoices = activeVoices.filter(function (v) {
      return v !== voice;
    });
  }

  function playNote(noteOrFreq, options) {
    const opts = options || {};
    const freq = noteToFrequency(noteOrFreq);
    if (!freq) {
      return { ok: false, error: 'Nốt nhạc hoặc tần số không hợp lệ.' };
    }

    const duration = typeof opts.duration === 'number' && opts.duration > 0 ? opts.duration : 0.6;
    const noteVolume = typeof opts.volume === 'number' ? clampVolume(opts.volume) : 1;
    const waveform = opts.waveform || 'triangle';
    const attack = typeof opts.attack === 'number' ? opts.attack : 0.015;
    const release = typeof opts.release === 'number' ? opts.release : 0.16;

    const ctx = ensureContext();
    if (!ctx) {
      return {
        ok: false,
        note: typeof noteOrFreq === 'string' ? noteOrFreq : (noteOrFreq && noteOrFreq.note ? noteOrFreq.note : null),
        frequency: freq,
        duration: duration,
        error: 'Trình duyệt không hỗ trợ Web Audio API.'
      };
    }

    // Thử resume nếu trình duyệt đang suspend
    if (ctx.state === 'suspended') {
      ctx.resume().catch(function () {});
    }

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();

    osc.type = waveform;
    osc.frequency.setValueAtTime(freq, now);

    // Đường bao ADSR mượt để tránh tiếng lạch cạch
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(noteVolume, now + attack);
    const sustainTime = Math.max(now + attack + 0.01, now + duration - release);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0001, noteVolume * 0.45), sustainTime);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(env);
    env.connect(masterGain);

    const voice = {
      osc: osc,
      env: env,
      stop: function () {
        try {
          const stopAt = ctx.currentTime;
          env.gain.cancelScheduledValues(stopAt);
          env.gain.setTargetAtTime(0.0001, stopAt, 0.015);
          osc.stop(stopAt + 0.05);
        } catch (err) {
          // Oscillator có thể đã dừng trước đó
        }
        removeVoice(voice);
      }
    };

    activeVoices.push(voice);
    osc.onended = function () {
      try {
        osc.disconnect();
        env.disconnect();
      } catch (err) {}
      removeVoice(voice);
    };

    osc.start(now);
    osc.stop(now + duration + 0.04);

    return {
      ok: true,
      note: typeof noteOrFreq === 'string' ? noteOrFreq : (noteOrFreq && noteOrFreq.note ? noteOrFreq.note : null),
      frequency: freq,
      duration: duration,
      stop: voice.stop
    };
  }

  // ------------------------------------------------------------------
  // Phát quãng âm (phục vụ luyện nghe cao độ TASK-10)
  // ------------------------------------------------------------------
  function playInterval(notes, options) {
    if (!Array.isArray(notes) || notes.length === 0) {
      return { ok: false, error: 'Danh sách nốt của quãng âm không hợp lệ.' };
    }
    const opts = options || {};
    const mode = opts.mode === 'harmonic' ? 'harmonic' : 'melodic';
    const noteDuration = typeof opts.duration === 'number' && opts.duration > 0 ? opts.duration : 0.65;
    const gap = typeof opts.gap === 'number' && opts.gap >= 0 ? opts.gap : 0.15;

    stopSequence();

    if (mode === 'harmonic') {
      notes.forEach(function (n, idx) {
        playNote(n, {
          duration: noteDuration,
          volume: opts.volume,
          waveform: opts.waveform || 'triangle'
        });
        if (typeof opts.onNote === 'function') opts.onNote(idx, n);
      });
      const endTimer = setTimeout(function () {
        if (typeof opts.onComplete === 'function') opts.onComplete();
      }, Math.round(noteDuration * 1000));
      sequenceTimers.push(endTimer);
      return { ok: true, mode: 'harmonic', intervalName: notes.length === 2 ? getIntervalNameVi(notes[0], notes[1]) : null };
    }

    // Chế độ melodic (phát nối tiếp từng nốt)
    sequenceRunning = true;
    const stepMs = Math.round((noteDuration + gap) * 1000);
    notes.forEach(function (n, idx) {
      const t = setTimeout(function () {
        playNote(n, {
          duration: noteDuration,
          volume: opts.volume,
          waveform: opts.waveform || 'triangle'
        });
        if (typeof opts.onNote === 'function') opts.onNote(idx, n);
      }, idx * stepMs);
      sequenceTimers.push(t);
    });

    const doneTimer = setTimeout(function () {
      sequenceRunning = false;
      sequenceTimers = [];
      if (typeof opts.onComplete === 'function') opts.onComplete();
    }, notes.length * stepMs);
    sequenceTimers.push(doneTimer);

    return { ok: true, mode: 'melodic', intervalName: notes.length === 2 ? getIntervalNameVi(notes[0], notes[1]) : null };
  }

  // ------------------------------------------------------------------
  // Phát chuỗi nốt từng bước (tương thích sheetNotes trong db.json)
  // ------------------------------------------------------------------
  function playSequence(noteEvents, options) {
    if (!Array.isArray(noteEvents) || noteEvents.length === 0) {
      return { ok: false, error: 'Chuỗi nốt nhạc (noteEvents) rỗng hoặc không hợp lệ.' };
    }

    const opts = options || {};
    const tempoBpm = typeof opts.tempoBpm === 'number' && opts.tempoBpm > 0 ? opts.tempoBpm : 80;
    const beatMs = 60000 / tempoBpm;

    stopSequence();
    sequenceRunning = true;

    let elapsedMs = 0;
    noteEvents.forEach(function (item, idx) {
      const beats = item && typeof item === 'object' && typeof item.durationBeats === 'number' && item.durationBeats > 0
        ? item.durationBeats
        : 1;
      const noteDurationSec = Math.max(0.18, (beats * beatMs) / 1000 * 0.92);
      const startAtMs = Math.round(elapsedMs);

      const timer = setTimeout(function () {
        playNote(item, {
          duration: noteDurationSec,
          waveform: opts.waveform || 'triangle',
          volume: opts.volume
        });
        if (typeof opts.onStep === 'function') {
          opts.onStep(idx, item);
        }
      }, startAtMs);

      sequenceTimers.push(timer);
      elapsedMs += beats * beatMs;
    });

    const finishTimer = setTimeout(function () {
      sequenceRunning = false;
      sequenceTimers = [];
      if (typeof opts.onComplete === 'function') {
        opts.onComplete();
      }
    }, Math.round(elapsedMs));

    sequenceTimers.push(finishTimer);
    return {
      ok: true,
      totalNotes: noteEvents.length,
      tempoBpm: tempoBpm,
      durationMs: Math.round(elapsedMs)
    };
  }

  // ------------------------------------------------------------------
  // Nhịp điệu & Metronome (khớp Mạnh – Nhẹ – Vừa – Nhẹ nhịp 4/4)
  // ------------------------------------------------------------------
  function playBeat(accent) {
    const level = accent || 'light';
    const freqMap = { strong: 1050, medium: 860, light: 720 };
    const volMap = { strong: 0.95, medium: 0.65, light: 0.45 };
    return playNote(freqMap[level] || 720, {
      duration: 0.08,
      waveform: 'sine',
      attack: 0.005,
      release: 0.04,
      volume: volMap[level] || 0.45
    });
  }

  function getAccentForBeat(beatNumber, beatsPerBar) {
    if (beatNumber === 1) return 'strong';
    if (beatsPerBar === 4 && beatNumber === 3) return 'medium';
    return 'light';
  }

  function startMetronome(options) {
    const opts = options || {};
    const bpm = typeof opts.bpm === 'number' && opts.bpm >= 40 && opts.bpm <= 240 ? opts.bpm : 80;
    const beatsPerBar = typeof opts.beatsPerBar === 'number' && opts.beatsPerBar >= 2 ? Math.floor(opts.beatsPerBar) : 4;
    const intervalMs = Math.round(60000 / bpm);

    stopMetronome();
    metronomeRunning = true;
    metronomeBeatIndex = 0;

    function tick() {
      const beatNumber = (metronomeBeatIndex % beatsPerBar) + 1;
      const accent = getAccentForBeat(beatNumber, beatsPerBar);
      playBeat(accent);
      if (typeof opts.onBeat === 'function') {
        opts.onBeat(beatNumber, accent);
      }
      metronomeBeatIndex += 1;
    }

    tick();
    metronomeTimer = setInterval(tick, intervalMs);
    return { ok: true, bpm: bpm, beatsPerBar: beatsPerBar };
  }

  // ------------------------------------------------------------------
  // Dừng âm thanh / chuỗi nốt / metronome
  // ------------------------------------------------------------------
  function stopSequence() {
    sequenceTimers.forEach(function (t) {
      clearTimeout(t);
    });
    sequenceTimers = [];
    sequenceRunning = false;
  }

  function stopMetronome() {
    if (metronomeTimer !== null) {
      clearInterval(metronomeTimer);
      metronomeTimer = null;
    }
    metronomeRunning = false;
    metronomeBeatIndex = 0;
  }

  function stopAll() {
    stopSequence();
    stopMetronome();
    activeVoices.slice().forEach(function (voice) {
      voice.stop();
    });
    activeVoices = [];
    return { ok: true, stopped: true };
  }

  const audioApi = {
    isSupported: isSupported,
    unlock: unlock,
    getState: getState,
    parseNote: parseNote,
    noteToFrequency: noteToFrequency,
    getNoteLabelVi: getNoteLabelVi,
    getIntervalNameVi: getIntervalNameVi,
    getKeyboardLayout: getKeyboardLayout,
    findKeyByComputerKey: findKeyByComputerKey,
    setVolume: setVolume,
    getVolume: getVolume,
    setMuted: setMuted,
    isMuted: isMuted,
    playNote: playNote,
    playInterval: playInterval,
    playSequence: playSequence,
    playBeat: playBeat,
    startMetronome: startMetronome,
    stopSequence: stopSequence,
    stopMetronome: stopMetronome,
    stopAll: stopAll,
    stop: stopAll,
    isPlaying: function () {
      return sequenceRunning || metronomeRunning || activeVoices.length > 0;
    },
    isMetronomeRunning: function () {
      return metronomeRunning;
    }
  };

  global.MelodEduAudio = audioApi;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = audioApi;
  }
})(typeof window !== 'undefined' ? window : globalThis);
