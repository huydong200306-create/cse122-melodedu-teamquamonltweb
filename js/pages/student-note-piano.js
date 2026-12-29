/**
 * MelodEdu – Bàn phím & đọc nốt (TASK-08)
 * Nhánh: feature/task-08-student-note-piano
 * Phụ trách: Nguyễn Ngọc Khánh (SV1)
 *
 * Tính năng chính:
 * - Bàn phím Piano HTML5 Canvas (quãng tám 4, phím trắng A–K + phím đen W–U)
 *   hỗ trợ chuột, chạm cảm ứng mobile và bàn phím máy tính.
 * - Khuông nhạc khóa Sol vẽ bằng HTML5 Canvas sắc nét (HiDPI) với 5 dòng kẻ,
 *   khóa Sol, đường kẻ phụ cho C4, dấu thăng (#) và tô sáng nốt đang chơi.
 * - 3 chế độ học trực quan:
 *   1) Chơi tự do (ghi chuỗi nốt, phát lại giai điệu vừa đánh)
 *   2) Bài nhạc mẫu (nạp từ MelodEduAPI.list('sheetNotes'), phát từng bước qua MelodEduAudio.playSequence)
 *   3) Ôn tập nhanh (Flashcard nhạc lý lật 3D + nghe cao độ từng nốt)
 */
(function (window, document) {
  "use strict";

  /* ------------------------------------------------------------------------
     1. HẰNG SỐ ÂM NHẠC & BỘ FLASHCARD NHẠC LÝ
     ------------------------------------------------------------------------ */
  var DIATONIC_STEP_MAP = {
    C4: 0, "C#4": 0,
    D4: 1, "D#4": 1,
    E4: 2,
    F4: 3, "F#4": 3,
    G4: 4, "G#4": 4,
    A4: 5, "A#4": 5,
    B4: 6,
    C5: 7
  };

  var FALLBACK_KEYBOARD = [
    { note: "C4", label: "Đô", key: "A", isBlack: false, frequency: 261.63 },
    { note: "C#4", label: "Đô#", key: "W", isBlack: true, frequency: 277.18 },
    { note: "D4", label: "Rê", key: "S", isBlack: false, frequency: 293.66 },
    { note: "D#4", label: "Rê#", key: "E", isBlack: true, frequency: 311.13 },
    { note: "E4", label: "Mi", key: "D", isBlack: false, frequency: 329.63 },
    { note: "F4", label: "Fa", key: "F", isBlack: false, frequency: 349.23 },
    { note: "F#4", label: "Fa#", key: "T", isBlack: true, frequency: 369.99 },
    { note: "G4", label: "Sol", key: "G", isBlack: false, frequency: 392.00 },
    { note: "G#4", label: "Sol#", key: "Y", isBlack: true, frequency: 415.30 },
    { note: "A4", label: "La", key: "H", isBlack: false, frequency: 440.00 },
    { note: "A#4", label: "La#", key: "U", isBlack: true, frequency: 466.16 },
    { note: "B4", label: "Si", key: "J", isBlack: false, frequency: 493.88 },
    { note: "C5", label: "Đô", key: "K", isBlack: false, frequency: 523.25 }
  ];

  var FLASHCARD_DECK_BASE = [
    {
      note: "C4", label: "Đô", frequency: 261.63, key: "A",
      tip: "Nốt Đô giữa nằm trên đường kẻ phụ thứ nhất ngay dưới khuông nhạc khóa Sol."
    },
    {
      note: "D4", label: "Rê", frequency: 293.66, key: "S",
      tip: "Nốt Rê nằm sát ngay bên dưới dòng kẻ thứ nhất của khuông nhạc."
    },
    {
      note: "E4", label: "Mi", frequency: 329.63, key: "D",
      tip: "Nốt Mi nằm chính giữa dòng kẻ thứ nhất (tính từ dưới lên)."
    },
    {
      note: "F4", label: "Fa", frequency: 349.23, key: "F",
      tip: "Nốt Fa nằm trong khe thứ nhất giữa dòng kẻ 1 và dòng kẻ 2."
    },
    {
      note: "G4", label: "Sol", frequency: 392.00, key: "G",
      tip: "Nốt Sol nằm trên dòng kẻ thứ hai — đúng vị trí tâm xoáy của khóa Sol."
    },
    {
      note: "A4", label: "La", frequency: 440.00, key: "H",
      tip: "Nốt La nằm trong khe thứ hai, là mốc chuẩn chỉnh dây 440 Hz."
    },
    {
      note: "B4", label: "Si", frequency: 493.88, key: "J",
      tip: "Nốt Si nằm trên dòng kẻ thứ ba — chính giữa 5 dòng kẻ khuông nhạc."
    },
    {
      note: "C5", label: "Đô (cao)", frequency: 523.25, key: "K",
      tip: "Nốt Đô quãng tám 5 nằm trong khe thứ ba, cao hơn Đô giữa đúng 1 quãng tám."
    }
  ];

  var MAX_FREE_NOTES = 8;

  /* ------------------------------------------------------------------------
     2. TRẠNG THÁI ỨNG DỤNG
     ------------------------------------------------------------------------ */
  var state = {
    activeTab: "panel-sample",
    keyboardLayout: [],
    sheets: [],
    songsById: {},
    selectedSheetIndex: 0,
    currentStepIndex: 0,
    isPlayingSequence: false,
    tempoBpm: 80,
    volume: 0.7,
    highlightedKeyNote: "C4",
    pressedKeyNote: null,
    pressTimer: null,
    freeNotes: [],
    freeActiveIndex: -1,
    isPlayingFree: false,
    flashcards: FLASHCARD_DECK_BASE.slice(),
    flashcardIndex: 0,
    flashcardFlipped: false,
    sampleNoteHitboxes: []
  };

  /* ------------------------------------------------------------------------
     3. TIỆN ÍCH CHUNG
     ------------------------------------------------------------------------ */
  function formatHz(freq) {
    if (typeof freq !== "number" || !Number.isFinite(freq)) return "—";
    return freq.toFixed(2).replace(".", ",") + " Hz";
  }

  function getKeyMeta(noteName) {
    for (var i = 0; i < state.keyboardLayout.length; i++) {
      if (state.keyboardLayout[i].note === noteName) {
        return state.keyboardLayout[i];
      }
    }
    var freq = window.MelodEduAudio ? window.MelodEduAudio.noteToFrequency(noteName) : 261.63;
    var vi = window.MelodEduAudio ? window.MelodEduAudio.getNoteLabelVi(noteName) : noteName;
    return {
      note: noteName,
      label: vi || noteName,
      key: "",
      isBlack: String(noteName).indexOf("#") !== -1,
      frequency: freq || 261.63
    };
  }

  function getActiveSheet() {
    if (!state.sheets.length) return null;
    return state.sheets[state.selectedSheetIndex] || state.sheets[0];
  }

  function getSheetTimeSignature(sheet) {
    if (!sheet) return "4/4";
    var song = state.songsById[sheet.songId];
    if (song && song.timeSignature) return song.timeSignature;
    if (sheet.title && sheet.title.indexOf("3/4") !== -1) return "3/4";
    return "4/4";
  }

  function getInitials(name) {
    if (!name) return "HS";
    var parts = String(name).trim().split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function clearNode(el) {
    while (el && el.firstChild) {
      el.removeChild(el.firstChild);
    }
  }

  function setupHiDPICanvas(canvas) {
    if (!canvas) return null;
    var rect = canvas.getBoundingClientRect();
    var cssWidth = Math.max(240, Math.round(rect.width || canvas.clientWidth || 640));
    var cssHeight = Math.max(100, Math.round(rect.height || canvas.clientHeight || 160));
    var dpr = Math.min(window.devicePixelRatio || 1, 2);

    if (canvas.width !== Math.round(cssWidth * dpr) || canvas.height !== Math.round(cssHeight * dpr)) {
      canvas.width = Math.round(cssWidth * dpr);
      canvas.height = Math.round(cssHeight * dpr);
    }

    var ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx: ctx, width: cssWidth, height: cssHeight };
  }

  /* ------------------------------------------------------------------------
     4. VẼ KHUÔNG NHẠC KHÓA SOL (HTML5 CANVAS)
     ------------------------------------------------------------------------ */
  function drawTrebleClef(ctx, x, bottomLineY, lineSpacing) {
    ctx.save();
    ctx.fillStyle = "#162238";
    ctx.font = Math.round(lineSpacing * 5.2) + "px 'Times New Roman', Georgia, serif";
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    ctx.fillText("𝄞", x, bottomLineY - lineSpacing * 1.85);
    ctx.restore();
  }

  function drawStaffCanvas(canvas, notesList, activeIndex, options) {
    var surface = setupHiDPICanvas(canvas);
    if (!surface) return [];

    var ctx = surface.ctx;
    var width = surface.width;
    var height = surface.height;
    var opts = options || {};

    ctx.clearRect(0, 0, width, height);

    var lineSpacing = opts.compact ? Math.max(10, Math.min(13, height / 9.2)) : Math.max(12, Math.min(15, height / 9.6));
    var staffHeight = lineSpacing * 4;
    var topLineY = Math.round((height - staffHeight) / 2) - 4;
    var bottomLineY = topLineY + staffHeight;
    var padX = opts.compact ? 18 : 22;

    // 5 dòng kẻ khuông nhạc
    ctx.strokeStyle = "#CBD2E1";
    ctx.lineWidth = 1.25;
    for (var i = 0; i < 5; i++) {
      var y = Math.round(topLineY + i * lineSpacing) + 0.5;
      ctx.beginPath();
      ctx.moveTo(padX, y);
      ctx.lineTo(width - padX, y);
      ctx.stroke();
    }

    // Khóa Sol đầu khuông
    var clefX = padX + (opts.compact ? 22 : 28);
    drawTrebleClef(ctx, clefX, bottomLineY, lineSpacing);

    if (!notesList || !notesList.length) {
      ctx.save();
      ctx.fillStyle = "#626A7B";
      ctx.font = "500 13px 'Be Vietnam Pro', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("Nhấn phím đàn bên dưới để hiển thị nốt trên khuông nhạc", width / 2 + 16, topLineY + staffHeight / 2);
      ctx.restore();
      return [];
    }

    var startX = clefX + (opts.compact ? 42 : 52);
    var endX = width - padX - 24;
    var count = notesList.length;
    var hitboxes = [];

    for (var n = 0; n < count; n++) {
      var item = notesList[n];
      var noteName = typeof item === "string" ? item : item.note;
      var step = DIATONIC_STEP_MAP[noteName];
      if (step === undefined) step = 0;

      // E4 = step 2 nằm trên dòng kẻ 1 (bottomLineY)
      var noteY = bottomLineY - (step - 2) * (lineSpacing / 2);
      var noteX = count === 1
        ? (startX + endX) / 2
        : startX + (n * (endX - startX)) / (count - 1);

      var isActive = n === activeIndex;
      var isSharp = String(noteName).indexOf("#") !== -1;
      var isHalfNote = item && typeof item === "object" && item.durationBeats >= 2;

      // Tô sáng nốt đang chơi
      if (isActive) {
        var boxW = Math.max(30, lineSpacing * 2.2);
        var boxH = Math.max(54, lineSpacing * 4.1);
        var boxY = Math.max(8, noteY - boxH * 0.65);

        ctx.save();
        ctx.fillStyle = "rgba(109, 72, 217, 0.16)";
        ctx.strokeStyle = "rgba(109, 72, 217, 0.42)";
        ctx.lineWidth = 1.5;
        drawRoundedRect(ctx, noteX - boxW / 2, boxY, boxW, boxH, 8);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Đường kẻ phụ cho C4 / C#4 (step === 0)
      if (step === 0) {
        ctx.save();
        ctx.strokeStyle = isActive ? "#6D48D9" : "#475569";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(noteX - 13, Math.round(noteY) + 0.5);
        ctx.lineTo(noteX + 13, Math.round(noteY) + 0.5);
        ctx.stroke();
        ctx.restore();
      }

      // Dấu thăng (#)
      if (isSharp) {
        ctx.save();
        ctx.fillStyle = isActive ? "#6D48D9" : "#162238";
        ctx.font = "700 " + Math.round(lineSpacing * 1.15) + "px 'Be Vietnam Pro', system-ui, sans-serif";
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        ctx.fillText("♯", noteX - 10, noteY);
        ctx.restore();
      }

      // Đuôi nốt (stem): từ B4 trở lên hướng xuống, dưới B4 hướng lên
      var stemDown = step >= 6;
      var stemLen = lineSpacing * 2.65;
      var stemX = stemDown ? noteX - 6.5 : noteX + 6.5;
      var stemEndY = stemDown ? noteY + stemLen : noteY - stemLen;

      ctx.save();
      ctx.strokeStyle = isActive ? "#6D48D9" : "#162238";
      ctx.lineWidth = isActive ? 2.4 : 1.9;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(stemX, noteY);
      ctx.lineTo(stemX, stemEndY);
      ctx.stroke();
      ctx.restore();

      // Đầu nốt (notehead) hình bầu dục nghiêng
      ctx.save();
      ctx.translate(noteX, noteY);
      ctx.rotate(-0.32);
      ctx.beginPath();
      ctx.ellipse(0, 0, 7.6, 5.4, 0, 0, Math.PI * 2);
      if (isHalfNote) {
        ctx.fillStyle = "#FFFFFF";
        ctx.fill();
        ctx.lineWidth = isActive ? 2.6 : 2.1;
        ctx.strokeStyle = isActive ? "#6D48D9" : "#162238";
        ctx.stroke();
      } else {
        ctx.fillStyle = isActive ? "#6D48D9" : "#162238";
        ctx.fill();
      }
      ctx.restore();

      hitboxes.push({
        index: n,
        x: noteX - 18,
        y: 8,
        w: 36,
        h: height - 16
      });
    }

    return hitboxes;
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
    var radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
    ctx.lineTo(x + radius, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
    ctx.lineTo(x, y + radius);
    ctx.quadraticCurveTo(x, y, x + radius, y);
    ctx.closePath();
  }

  /* ------------------------------------------------------------------------
     5. VẼ & XỬ LÝ TƯƠNG TÁC BÀN PHÍM PIANO HTML5 CANVAS
     ------------------------------------------------------------------------ */
  function computePianoGeometry(width, height) {
    var whiteKeys = [];
    var blackKeys = [];

    for (var i = 0; i < state.keyboardLayout.length; i++) {
      if (!state.keyboardLayout[i].isBlack) {
        whiteKeys.push(state.keyboardLayout[i]);
      }
    }

    var whiteCount = whiteKeys.length; // 8 phím trắng (C4..C5)
    var whiteW = width / whiteCount;
    var blackW = whiteW * 0.56;
    var blackH = height * 0.58;

    var whiteRects = [];
    for (var w = 0; w < whiteCount; w++) {
      whiteRects.push({
        meta: whiteKeys[w],
        x: w * whiteW,
        y: 0,
        w: whiteW,
        h: height
      });
    }

    // Vị trí phím đen nằm giữa các cặp phím trắng tương ứng
    var blackAnchorMap = {
      "C#4": 0,
      "D#4": 1,
      "F#4": 3,
      "G#4": 4,
      "A#4": 5
    };

    for (var j = 0; j < state.keyboardLayout.length; j++) {
      var k = state.keyboardLayout[j];
      if (!k.isBlack) continue;
      var leftWhiteIdx = blackAnchorMap[k.note];
      if (leftWhiteIdx === undefined) continue;
      blackKeys.push({
        meta: k,
        x: (leftWhiteIdx + 1) * whiteW - blackW / 2,
        y: 0,
        w: blackW,
        h: blackH
      });
    }

    return { whiteRects: whiteRects, blackRects: blackKeys };
  }

  function drawPianoCanvas(canvas, activeNote, pressedNote) {
    var surface = setupHiDPICanvas(canvas);
    if (!surface) return null;

    var ctx = surface.ctx;
    var width = surface.width;
    var height = surface.height;
    var geom = computePianoGeometry(width, height);

    ctx.clearRect(0, 0, width, height);

    // 1. Vẽ phím trắng
    for (var i = 0; i < geom.whiteRects.length; i++) {
      var wk = geom.whiteRects[i];
      var isHighlighted = wk.meta.note === activeNote;
      var isPressed = wk.meta.note === pressedNote;

      ctx.save();
      if (isPressed) {
        ctx.fillStyle = "#DDD2FA";
      } else if (isHighlighted) {
        ctx.fillStyle = "#EEE9FB";
      } else {
        var grad = ctx.createLinearGradient(0, 0, 0, height);
        grad.addColorStop(0, "#FFFFFF");
        grad.addColorStop(1, "#F8F9FC");
        ctx.fillStyle = grad;
      }

      ctx.fillRect(wk.x, wk.y, wk.w, wk.h);

      // Thanh sáng tím ở đáy phím khi active
      if (isHighlighted || isPressed) {
        ctx.fillStyle = "#6D48D9";
        ctx.fillRect(wk.x + 1, wk.h - 4, wk.w - 2, 4);
      }

      // Viền ngăn giữa các phím trắng
      ctx.strokeStyle = "#DCE1EC";
      ctx.lineWidth = 1;
      ctx.strokeRect(wk.x + 0.5, 0.5, wk.w - 1, wk.h - 1);

      // Nhãn tên nốt tiếng Việt + phím tắt
      var centerX = wk.x + wk.w / 2;
      var labelFontSize = wk.w < 46 ? 12 : 14;
      ctx.fillStyle = isHighlighted || isPressed ? "#6D48D9" : "#162238";
      ctx.font = "700 " + labelFontSize + "px 'Be Vietnam Pro', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(wk.meta.label, centerX, height - 36);

      ctx.fillStyle = isHighlighted || isPressed ? "#5133B3" : "#626A7B";
      ctx.font = "500 11px 'Be Vietnam Pro', system-ui, sans-serif";
      ctx.fillText(wk.meta.key, centerX, height - 16);
      ctx.restore();
    }

    // 2. Vẽ phím đen nổi 3D nhẹ
    for (var j = 0; j < geom.blackRects.length; j++) {
      var bk = geom.blackRects[j];
      var bHighlight = bk.meta.note === activeNote;
      var bPressed = bk.meta.note === pressedNote;

      ctx.save();
      ctx.shadowColor = "rgba(22, 34, 56, 0.25)";
      ctx.shadowBlur = 6;
      ctx.shadowOffsetY = 3;

      if (bPressed) {
        ctx.fillStyle = "#5133B3";
      } else if (bHighlight) {
        ctx.fillStyle = "#6D48D9";
      } else {
        var bGrad = ctx.createLinearGradient(0, 0, 0, bk.h);
        bGrad.addColorStop(0, "#2A3042");
        bGrad.addColorStop(1, "#181D2B");
        ctx.fillStyle = bGrad;
      }

      drawRoundedRect(ctx, bk.x, bk.y, bk.w, bk.h, 6);
      ctx.fill();
      ctx.restore();

      // Ký tự phím tắt nhỏ trên phím đen
      if (bk.w >= 22) {
        ctx.save();
        ctx.fillStyle = bHighlight || bPressed ? "#FFFFFF" : "rgba(255, 255, 255, 0.72)";
        ctx.font = "600 10px 'Be Vietnam Pro', system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(bk.meta.key, bk.x + bk.w / 2, bk.h - 14);
        ctx.restore();
      }
    }

    return geom;
  }

  function hitTestPiano(canvas, clientX, clientY) {
    var rect = canvas.getBoundingClientRect();
    var x = clientX - rect.left;
    var y = clientY - rect.top;
    var geom = computePianoGeometry(rect.width, rect.height);

    // Ưu tiên kiểm tra phím đen trước vì phím đen nằm đè lên phím trắng
    for (var i = 0; i < geom.blackRects.length; i++) {
      var bk = geom.blackRects[i];
      if (x >= bk.x && x <= bk.x + bk.w && y >= bk.y && y <= bk.y + bk.h) {
        return bk.meta;
      }
    }

    for (var j = 0; j < geom.whiteRects.length; j++) {
      var wk = geom.whiteRects[j];
      if (x >= wk.x && x <= wk.x + wk.w && y >= wk.y && y <= wk.y + wk.h) {
        return wk.meta;
      }
    }
    return null;
  }

  /* ------------------------------------------------------------------------
     6. CẬP NHẬT CỘT PHẢI ("NỐT ĐANG CHƠI" & TIẾN ĐỘ)
     ------------------------------------------------------------------------ */
  function updateNowPlayingPanel(noteName, customStatus) {
    var meta = getKeyMeta(noteName || "C4");
    var titleEl = document.getElementById("active-note-title");
    var freqEl = document.getElementById("active-note-freq");
    var statusEl = document.getElementById("active-note-status-text");
    var selectedBadge = document.getElementById("sample-selected-badge");

    if (titleEl) titleEl.textContent = meta.label + " · " + meta.note;
    if (freqEl) freqEl.textContent = "Cao độ " + formatHz(meta.frequency);
    if (statusEl) {
      statusEl.textContent = customStatus || ("Nốt " + meta.label + " đã được tô sáng trên khuông nhạc.");
    }
    if (selectedBadge && state.activeTab === "panel-sample") {
      selectedBadge.textContent = "Đang chọn: " + meta.label;
    }
  }

  function updateProgressPanel() {
    var labelEl = document.getElementById("progress-label");
    var barEl = document.getElementById("progress-bar");
    var fillEl = document.getElementById("progress-fill");
    var valueEl = document.getElementById("progress-value");
    if (!barEl || !fillEl || !valueEl) return;

    var current = 0;
    var total = 0;
    var unit = "nốt";

    if (state.activeTab === "panel-sample") {
      var sheet = getActiveSheet();
      total = sheet && Array.isArray(sheet.notes) ? sheet.notes.length : 0;
      current = total > 0 ? state.currentStepIndex + 1 : 0;
      if (labelEl) labelEl.textContent = "Tiến độ bài mẫu";
    } else if (state.activeTab === "panel-free") {
      total = MAX_FREE_NOTES;
      current = state.freeNotes.length;
      if (labelEl) labelEl.textContent = "Chuỗi chơi tự do";
    } else {
      total = state.flashcards.length;
      current = state.flashcardIndex + 1;
      unit = "thẻ";
      if (labelEl) labelEl.textContent = "Tiến độ Flashcard";
    }

    var pct = total > 0 ? Math.round((current / total) * 100) : 0;
    barEl.setAttribute("aria-valuenow", String(pct));
    fillEl.style.width = pct + "%";
    valueEl.textContent = current + " / " + total + " " + unit;
  }

  /* ------------------------------------------------------------------------
     7. PHÁT ÂM THANH & ĐỒNG BỘ CANVAS
     ------------------------------------------------------------------------ */
  function triggerPianoNote(noteName, sourceMode) {
    var meta = getKeyMeta(noteName);
    state.highlightedKeyNote = meta.note;
    state.pressedKeyNote = meta.note;

    if (state.pressTimer) {
      window.clearTimeout(state.pressTimer);
    }
    state.pressTimer = window.setTimeout(function () {
      state.pressedKeyNote = null;
      renderAllCanvases();
    }, 240);

    if (window.MelodEduAudio && window.MelodEduAudio.isSupported()) {
      window.MelodEduAudio.unlock().then(function () {
        window.MelodEduAudio.playNote(meta.note, {
          duration: 0.65,
          waveform: "triangle"
        });
      });
    }

    if (sourceMode === "free") {
      state.freeNotes.push({
        note: meta.note,
        label: meta.label,
        frequency: meta.frequency,
        durationBeats: 1
      });
      if (state.freeNotes.length > MAX_FREE_NOTES) {
        state.freeNotes.shift();
      }
      state.freeActiveIndex = state.freeNotes.length - 1;
      renderFreeTrail();
      updateNowPlayingPanel(meta.note, "Bạn vừa nhấn phím " + meta.label + " (" + meta.note + ") ở chế độ tự do.");
    } else {
      updateNowPlayingPanel(meta.note, "Nốt " + meta.label + " đã được tô sáng trên khuông nhạc.");
    }

    updateProgressPanel();
    renderAllCanvases();
  }

  function renderAllCanvases() {
    // 1. Sample mode canvases
    var sampleStaff = document.getElementById("sample-staff-canvas");
    var samplePiano = document.getElementById("sample-piano-canvas");
    var sheet = getActiveSheet();

    if (sampleStaff && sheet && Array.isArray(sheet.notes) && state.activeTab === "panel-sample") {
      state.sampleNoteHitboxes = drawStaffCanvas(sampleStaff, sheet.notes, state.currentStepIndex, { compact: false });
    }
    if (samplePiano && state.activeTab === "panel-sample") {
      drawPianoCanvas(samplePiano, state.highlightedKeyNote, state.pressedKeyNote);
    }

    // 2. Free-play mode canvases
    var freeStaff = document.getElementById("free-staff-canvas");
    var freePiano = document.getElementById("free-piano-canvas");
    if (freeStaff && state.activeTab === "panel-free") {
      drawStaffCanvas(freeStaff, state.freeNotes, state.freeActiveIndex, { compact: false });
    }
    if (freePiano && state.activeTab === "panel-free") {
      drawPianoCanvas(freePiano, state.highlightedKeyNote, state.pressedKeyNote);
    }

    // 3. Flashcard mini staff canvas
    var fcStaff = document.getElementById("flashcard-staff-canvas");
    if (fcStaff && state.activeTab === "panel-flashcard") {
      var card = state.flashcards[state.flashcardIndex];
      if (card) {
        drawStaffCanvas(fcStaff, [card], 0, { compact: true });
      }
    }
  }

  /* ------------------------------------------------------------------------
     8. TAB 2 – BÀI NHẠC MẪU (NẠP TỪ MelodEduAPI.list('sheetNotes'))
     ------------------------------------------------------------------------ */
  function stopAnyPlayback() {
    if (window.MelodEduAudio && typeof window.MelodEduAudio.stopSequence === "function") {
      window.MelodEduAudio.stopSequence();
    }
    state.isPlayingSequence = false;
    state.isPlayingFree = false;
    updatePlayButtonsUI();
  }

  function updatePlayButtonsUI() {
    var playSampleBtn = document.getElementById("btn-play-sequence");
    if (playSampleBtn) {
      playSampleBtn.textContent = state.isPlayingSequence ? "■ Dừng phát" : "▶ Phát từng nốt";
      playSampleBtn.classList.toggle("btn--danger", state.isPlayingSequence);
      playSampleBtn.classList.toggle("btn--primary", !state.isPlayingSequence);
    }

    var replayFreeBtn = document.getElementById("btn-free-replay");
    if (replayFreeBtn) {
      replayFreeBtn.textContent = state.isPlayingFree ? "■ Dừng chuỗi" : "▶ Phát lại chuỗi";
    }
  }

  function renderSampleSheetUI(shouldPlayCurrent) {
    var sheet = getActiveSheet();
    if (!sheet || !Array.isArray(sheet.notes) || !sheet.notes.length) return;

    if (state.currentStepIndex < 0) state.currentStepIndex = 0;
    if (state.currentStepIndex >= sheet.notes.length) state.currentStepIndex = sheet.notes.length - 1;

    var currentItem = sheet.notes[state.currentStepIndex];
    var titleEl = document.getElementById("sample-sheet-title");
    var stepBadge = document.getElementById("sample-step-badge");
    var meterEl = document.getElementById("sample-meter-text");
    var seqEl = document.getElementById("sample-notes-seq");

    if (titleEl) titleEl.textContent = "Khuông nhạc — " + sheet.title;
    if (stepBadge) stepBadge.textContent = "Bước " + (state.currentStepIndex + 1) + " / " + sheet.notes.length;
    if (meterEl) meterEl.textContent = "Nhịp " + getSheetTimeSignature(sheet) + " · " + state.tempoBpm + " BPM";
    if (seqEl) {
      var labels = [];
      for (var i = 0; i < sheet.notes.length; i++) {
        labels.push(sheet.notes[i].label || getKeyMeta(sheet.notes[i].note).label);
      }
      seqEl.textContent = labels.join(" · ");
    }

    var prevBtn = document.getElementById("btn-prev-note");
    var nextBtn = document.getElementById("btn-next-note");
    if (prevBtn) prevBtn.disabled = state.currentStepIndex <= 0;
    if (nextBtn) nextBtn.disabled = state.currentStepIndex >= sheet.notes.length - 1;

    state.highlightedKeyNote = currentItem.note;
    updateNowPlayingPanel(currentItem.note);
    updateProgressPanel();
    renderAllCanvases();

    if (shouldPlayCurrent) {
      triggerPianoNote(currentItem.note, "sample");
    }
  }

  function playSampleSequence() {
    var sheet = getActiveSheet();
    if (!sheet || !sheet.notes || !sheet.notes.length) return;

    if (state.isPlayingSequence) {
      stopAnyPlayback();
      return;
    }

    if (!window.MelodEduAudio || !window.MelodEduAudio.isSupported()) {
      if (window.MelodEduUI) {
        window.MelodEduUI.toast({
          type: "warning",
          title: "Không hỗ trợ âm thanh",
          message: "Trình duyệt của bạn không hỗ trợ Web Audio API."
        });
      }
      return;
    }

    window.MelodEduAudio.unlock().then(function () {
      state.isPlayingSequence = true;
      updatePlayButtonsUI();

      window.MelodEduAudio.playSequence(sheet.notes, {
        tempoBpm: state.tempoBpm,
        waveform: "triangle",
        onStep: function (idx, item) {
          state.currentStepIndex = idx;
          state.highlightedKeyNote = item.note;
          state.pressedKeyNote = item.note;
          renderSampleSheetUI(false);
        },
        onComplete: function () {
          state.isPlayingSequence = false;
          state.pressedKeyNote = null;
          updatePlayButtonsUI();
          renderAllCanvases();
          if (window.MelodEduUI) {
            window.MelodEduUI.toast({
              type: "success",
              title: "Hoàn thành bài mẫu",
              message: "Bạn vừa nghe trọn vẹn " + sheet.notes.length + " nốt của " + sheet.title + "."
            });
          }
        }
      });
    });
  }

  function populateSheetSelect() {
    var select = document.getElementById("sheet-select");
    if (!select) return;
    clearNode(select);

    for (var i = 0; i < state.sheets.length; i++) {
      var opt = document.createElement("option");
      opt.value = String(i);
      opt.textContent = state.sheets[i].title || ("Bài mẫu " + (i + 1));
      select.appendChild(opt);
    }
    select.value = String(state.selectedSheetIndex);
  }

  function loadSheetNotesData() {
    var loadingEl = document.getElementById("sample-loading");
    var errorEl = document.getElementById("sample-error");
    var errorMsgEl = document.getElementById("sample-error-msg");
    var emptyEl = document.getElementById("sample-empty");
    var stageEl = document.getElementById("sample-stage");

    if (loadingEl) loadingEl.hidden = false;
    if (errorEl) errorEl.hidden = true;
    if (emptyEl) emptyEl.hidden = true;
    if (stageEl) stageEl.hidden = true;

    if (!window.MelodEduAPI || typeof window.MelodEduAPI.list !== "function") {
      if (loadingEl) loadingEl.hidden = true;
      if (errorEl) errorEl.hidden = false;
      if (errorMsgEl) errorMsgEl.textContent = "Module dữ liệu chung js/api.js chưa sẵn sàng.";
      return;
    }

    Promise.all([
      window.MelodEduAPI.list("sheetNotes", { limit: 20 }),
      window.MelodEduAPI.list("songs", { limit: 20 })
    ])
      .then(function (results) {
        var sheetRes = results[0];
        var songRes = results[1];

        if (loadingEl) loadingEl.hidden = true;

        if (!sheetRes || !sheetRes.ok) {
          if (errorEl) errorEl.hidden = false;
          if (errorMsgEl) {
            errorMsgEl.textContent = (sheetRes && sheetRes.error && sheetRes.error.message) || "Không thể nạp dữ liệu bài nhạc mẫu.";
          }
          return;
        }

        state.songsById = {};
        if (songRes && songRes.ok && Array.isArray(songRes.data)) {
          for (var s = 0; s < songRes.data.length; s++) {
            state.songsById[songRes.data[s].id] = songRes.data[s];
          }
        }

        state.sheets = Array.isArray(sheetRes.data) ? sheetRes.data : [];
        if (!state.sheets.length) {
          if (emptyEl) emptyEl.hidden = false;
          updateProgressPanel();
          return;
        }

        state.selectedSheetIndex = 0;
        // Mặc định bước 1 (hoặc bước 3 nếu muốn giống mockup; bước 1 tự nhiên cho người học bắt đầu)
        state.currentStepIndex = 0;
        populateSheetSelect();

        if (stageEl) stageEl.hidden = false;
        renderSampleSheetUI(false);
      })
      .catch(function (err) {
        if (loadingEl) loadingEl.hidden = true;
        if (errorEl) errorEl.hidden = false;
        if (errorMsgEl) {
          errorMsgEl.textContent = (err && err.message) || "Không thể đọc db.json. Hãy mở dự án bằng Live Server.";
        }
      });
  }

  /* ------------------------------------------------------------------------
     9. TAB 1 – CHƠI TỰ DO
     ------------------------------------------------------------------------ */
  function renderFreeTrail() {
    var chipsEl = document.getElementById("free-trail-chips");
    var countEl = document.getElementById("free-note-count");
    var replayBtn = document.getElementById("btn-free-replay");
    var clearBtn = document.getElementById("btn-free-clear");

    if (countEl) countEl.textContent = state.freeNotes.length + " / " + MAX_FREE_NOTES + " nốt gần nhất";
    if (replayBtn) replayBtn.disabled = state.freeNotes.length === 0;
    if (clearBtn) clearBtn.disabled = state.freeNotes.length === 0;

    if (!chipsEl) return;
    clearNode(chipsEl);

    if (!state.freeNotes.length) {
      var placeholder = document.createElement("span");
      placeholder.className = "text-xs text-muted";
      placeholder.textContent = "Hãy nhấn một phím bất kỳ bên dưới để bắt đầu tạo giai điệu...";
      chipsEl.appendChild(placeholder);
      return;
    }

    for (var i = 0; i < state.freeNotes.length; i++) {
      var item = state.freeNotes[i];
      var chip = document.createElement("span");
      chip.className = "free-trail__chip" + (i === state.freeActiveIndex ? " free-trail__chip--latest" : "");
      chip.textContent = item.label + " (" + item.note + ")";
      chipsEl.appendChild(chip);
    }
  }

  function playFreeTrailSequence() {
    if (!state.freeNotes.length) return;
    if (state.isPlayingFree) {
      stopAnyPlayback();
      return;
    }

    if (!window.MelodEduAudio || !window.MelodEduAudio.isSupported()) return;

    window.MelodEduAudio.unlock().then(function () {
      state.isPlayingFree = true;
      updatePlayButtonsUI();

      window.MelodEduAudio.playSequence(state.freeNotes, {
        tempoBpm: state.tempoBpm,
        waveform: "triangle",
        onStep: function (idx, item) {
          state.freeActiveIndex = idx;
          state.highlightedKeyNote = item.note;
          state.pressedKeyNote = item.note;
          renderFreeTrail();
          updateNowPlayingPanel(item.note, "Đang phát lại nốt " + item.label + " (" + item.note + ") trong chuỗi tự do.");
          renderAllCanvases();
        },
        onComplete: function () {
          state.isPlayingFree = false;
          state.pressedKeyNote = null;
          updatePlayButtonsUI();
          renderAllCanvases();
        }
      });
    });
  }

  /* ------------------------------------------------------------------------
     10. TAB 3 – FLASHCARD NHẠC LÝ 3D
     ------------------------------------------------------------------------ */
  function renderFlashcard() {
    var card = state.flashcards[state.flashcardIndex];
    if (!card) return;

    var cardEl = document.getElementById("flashcard-card");
    var counterEl = document.getElementById("flashcard-counter");
    var viEl = document.getElementById("flashcard-answer-vi");
    var codeEl = document.getElementById("flashcard-answer-code");
    var freqEl = document.getElementById("flashcard-answer-freq");
    var tipEl = document.getElementById("flashcard-answer-tip");

    if (counterEl) counterEl.textContent = "Thẻ " + (state.flashcardIndex + 1) + " / " + state.flashcards.length;
    if (viEl) viEl.textContent = card.label;
    if (codeEl) codeEl.textContent = "Ký hiệu quốc tế: " + card.note;
    if (freqEl) freqEl.textContent = "Tần số chuẩn: " + formatHz(card.frequency) + " · Phím tắt: " + card.key;
    if (tipEl) tipEl.textContent = card.tip;

    if (cardEl) {
      cardEl.classList.toggle("is-flipped", state.flashcardFlipped);
      cardEl.setAttribute("aria-pressed", state.flashcardFlipped ? "true" : "false");
    }

    if (state.activeTab === "panel-flashcard") {
      updateNowPlayingPanel(
        card.note,
        state.flashcardFlipped
          ? "Đáp án Flashcard: " + card.label + " (" + card.note + ")."
          : "Hãy đoán tên nốt đang hiển thị trên thẻ Flashcard."
      );
      updateProgressPanel();
      renderAllCanvases();
    }
  }

  function toggleFlashcardFlip() {
    state.flashcardFlipped = !state.flashcardFlipped;
    renderFlashcard();
  }

  function shuffleFlashcards() {
    for (var i = state.flashcards.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = state.flashcards[i];
      state.flashcards[i] = state.flashcards[j];
      state.flashcards[j] = tmp;
    }
    state.flashcardIndex = 0;
    state.flashcardFlipped = false;
    renderFlashcard();
    if (window.MelodEduUI) {
      window.MelodEduUI.toast({
        type: "info",
        title: "Đã đảo thứ tự thẻ",
        message: "Bộ " + state.flashcards.length + " thẻ Flashcard nhạc lý đã được xáo trộn."
      });
    }
  }

  /* ------------------------------------------------------------------------
     11. PHÂN QUYỀN MÔ PHỎNG & PHIÊN HỌC SINH
     ------------------------------------------------------------------------ */
  function syncStudentSessionUI() {
    var banner = document.getElementById("student-auth-banner");
    var avatarEl = document.getElementById("topbar-avatar");
    var nameEl = document.getElementById("topbar-user-name");
    var user = window.MelodEduAPI && typeof window.MelodEduAPI.getCurrentUser === "function"
      ? window.MelodEduAPI.getCurrentUser()
      : null;

    if (user) {
      if (banner) banner.hidden = true;
      if (avatarEl) avatarEl.textContent = getInitials(user.fullName);
      if (nameEl) nameEl.textContent = user.fullName || "Học sinh";
    } else {
      if (banner) banner.hidden = false;
      if (avatarEl) avatarEl.textContent = "MA";
      if (nameEl) nameEl.textContent = "Minh Anh (Mẫu)";
    }
  }

  function initSessionControls() {
    var activateBtn = document.getElementById("btn-activate-student");
    var logoutBtn = document.getElementById("topbar-logout-btn");

    if (activateBtn) {
      activateBtn.addEventListener("click", function () {
        if (!window.MelodEduAPI) return;
        if (window.MelodEduUI) window.MelodEduUI.setButtonLoading(activateBtn, true);

        window.MelodEduAPI.login("minhanh.student@melodedu.demo", "demo-password-student")
          .then(function (res) {
            if (window.MelodEduUI) window.MelodEduUI.setButtonLoading(activateBtn, false);
            if (res && res.ok) {
              syncStudentSessionUI();
              if (window.MelodEduUI) {
                window.MelodEduUI.toast({
                  type: "success",
                  title: "Đã kích hoạt phiên Học sinh",
                  message: "Xin chào " + res.data.fullName + "! Chúc bạn luyện tập vui vẻ."
                });
              }
            } else if (window.MelodEduUI) {
              window.MelodEduUI.toast({
                type: "danger",
                title: "Không thể kích hoạt phiên",
                message: (res && res.error && res.error.message) || "Lỗi đăng nhập mô phỏng."
              });
            }
          });
      });
    }

    if (logoutBtn) {
      logoutBtn.addEventListener("click", function () {
        if (window.MelodEduAPI && typeof window.MelodEduAPI.logout === "function") {
          window.MelodEduAPI.logout();
        }
        syncStudentSessionUI();
        if (window.MelodEduUI) {
          window.MelodEduUI.toast({
            type: "info",
            title: "Đã đăng xuất phiên thử",
            message: "Bạn vẫn có thể kích hoạt lại phiên Học sinh bất kỳ lúc nào."
          });
        }
      });
    }

    syncStudentSessionUI();
  }

  /* ------------------------------------------------------------------------
     12. GẮN SỰ KIỆN TƯƠNG TÁC (CANVAS, BÀN PHÍM, TAB, CONTROLS)
     ------------------------------------------------------------------------ */
  function bindPianoCanvas(canvasId, mode) {
    var canvas = document.getElementById(canvasId);
    if (!canvas) return;

    canvas.addEventListener("pointerdown", function (event) {
      event.preventDefault();
      var hit = hitTestPiano(canvas, event.clientX, event.clientY);
      if (!hit) return;

      if (mode === "sample" && state.isPlayingSequence) {
        stopAnyPlayback();
      }
      if (mode === "free" && state.isPlayingFree) {
        stopAnyPlayback();
      }
      triggerPianoNote(hit.note, mode);
    });
  }

  function bindSampleStaffClick() {
    var canvas = document.getElementById("sample-staff-canvas");
    if (!canvas) return;

    canvas.addEventListener("click", function (event) {
      var rect = canvas.getBoundingClientRect();
      var x = event.clientX - rect.left;
      var y = event.clientY - rect.top;

      for (var i = 0; i < state.sampleNoteHitboxes.length; i++) {
        var box = state.sampleNoteHitboxes[i];
        if (x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h) {
          stopAnyPlayback();
          state.currentStepIndex = box.index;
          renderSampleSheetUI(true);
          return;
        }
      }
    });
  }

  function bindComputerKeyboard() {
    document.addEventListener("keydown", function (event) {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;

      var tag = event.target && event.target.tagName ? event.target.tagName.toUpperCase() : "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      // Không kích hoạt khi đang mở modal
      var openModal = document.querySelector(".modal:not([hidden])");
      if (openModal) return;

      // Phím Space để lật thẻ khi đang ở tab Flashcard
      if (state.activeTab === "panel-flashcard" && event.code === "Space") {
        event.preventDefault();
        toggleFlashcardFlip();
        return;
      }

      if (state.activeTab !== "panel-sample" && state.activeTab !== "panel-free") return;

      var matched = window.MelodEduAudio && typeof window.MelodEduAudio.findKeyByComputerKey === "function"
        ? window.MelodEduAudio.findKeyByComputerKey(event.key)
        : null;

      if (!matched) {
        var upper = String(event.key || "").toUpperCase();
        for (var i = 0; i < state.keyboardLayout.length; i++) {
          if (state.keyboardLayout[i].key === upper) {
            matched = state.keyboardLayout[i];
            break;
          }
        }
      }

      if (matched) {
        event.preventDefault();
        if (state.isPlayingSequence || state.isPlayingFree) {
          stopAnyPlayback();
        }
        triggerPianoNote(matched.note, state.activeTab === "panel-free" ? "free" : "sample");
      }
    });
  }

  function bindControls() {
    // Chuyển bài nhạc mẫu
    var sheetSelect = document.getElementById("sheet-select");
    if (sheetSelect) {
      sheetSelect.addEventListener("change", function () {
        stopAnyPlayback();
        state.selectedSheetIndex = Number(sheetSelect.value) || 0;
        state.currentStepIndex = 0;
        renderSampleSheetUI(false);
      });
    }

    // Nốt trước / Phát từng nốt / Nốt sau / Đặt lại
    var prevBtn = document.getElementById("btn-prev-note");
    var nextBtn = document.getElementById("btn-next-note");
    var playBtn = document.getElementById("btn-play-sequence");
    var resetBtn = document.getElementById("btn-reset-sample");
    var asideRestartBtn = document.getElementById("btn-aside-restart");

    if (prevBtn) {
      prevBtn.addEventListener("click", function () {
        stopAnyPlayback();
        if (state.currentStepIndex > 0) {
          state.currentStepIndex -= 1;
          renderSampleSheetUI(true);
        }
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener("click", function () {
        stopAnyPlayback();
        var sheet = getActiveSheet();
        if (sheet && state.currentStepIndex < sheet.notes.length - 1) {
          state.currentStepIndex += 1;
          renderSampleSheetUI(true);
        }
      });
    }

    if (playBtn) {
      playBtn.addEventListener("click", playSampleSequence);
    }

    function handleRestartCurrentMode() {
      stopAnyPlayback();
      if (state.activeTab === "panel-sample") {
        state.currentStepIndex = 0;
        renderSampleSheetUI(false);
      } else if (state.activeTab === "panel-free") {
        state.freeNotes = [];
        state.freeActiveIndex = -1;
        renderFreeTrail();
        updateProgressPanel();
        renderAllCanvases();
      } else {
        state.flashcardIndex = 0;
        state.flashcardFlipped = false;
        renderFlashcard();
      }
    }

    if (resetBtn) resetBtn.addEventListener("click", handleRestartCurrentMode);
    if (asideRestartBtn) asideRestartBtn.addEventListener("click", handleRestartCurrentMode);

    // Chơi tự do: phát lại & xóa chuỗi
    var freeReplayBtn = document.getElementById("btn-free-replay");
    var freeClearBtn = document.getElementById("btn-free-clear");

    if (freeReplayBtn) freeReplayBtn.addEventListener("click", playFreeTrailSequence);
    if (freeClearBtn) {
      freeClearBtn.addEventListener("click", function () {
        stopAnyPlayback();
        state.freeNotes = [];
        state.freeActiveIndex = -1;
        renderFreeTrail();
        updateProgressPanel();
        renderAllCanvases();
      });
    }

    // Tốc độ & âm lượng
    var tempoSelect = document.getElementById("tempo-select");
    var volumeSelect = document.getElementById("volume-select");

    if (tempoSelect) {
      tempoSelect.addEventListener("change", function () {
        state.tempoBpm = Number(tempoSelect.value) || 80;
        var sheet = getActiveSheet();
        var meterEl = document.getElementById("sample-meter-text");
        if (sheet && meterEl) {
          meterEl.textContent = "Nhịp " + getSheetTimeSignature(sheet) + " · " + state.tempoBpm + " BPM";
        }
      });
    }

    if (volumeSelect) {
      volumeSelect.addEventListener("change", function () {
        var vol = parseFloat(volumeSelect.value);
        if (Number.isFinite(vol)) {
          state.volume = vol;
          if (window.MelodEduAudio && typeof window.MelodEduAudio.setVolume === "function") {
            window.MelodEduAudio.setVolume(vol);
          }
        }
      });
    }

    // Thử tải lại / Empty -> Chơi tự do
    var retryBtn = document.getElementById("btn-sample-retry");
    if (retryBtn) retryBtn.addEventListener("click", loadSheetNotesData);

    var emptyGoFreeBtn = document.getElementById("btn-empty-go-free");
    if (emptyGoFreeBtn) {
      emptyGoFreeBtn.addEventListener("click", function () {
        var freeTab = document.getElementById("tab-free");
        if (freeTab && window.MelodEduUI) {
          window.MelodEduUI.selectTab(freeTab, true);
        }
      });
    }

    // Flashcard controls
    var fcCard = document.getElementById("flashcard-card");
    var fcFlipBtn = document.getElementById("btn-flashcard-flip");
    var fcPrevBtn = document.getElementById("btn-flashcard-prev");
    var fcNextBtn = document.getElementById("btn-flashcard-next");
    var fcShuffleBtn = document.getElementById("btn-flashcard-shuffle");
    var fcPlayBtn = document.getElementById("btn-flashcard-play");

    if (fcCard) {
      fcCard.addEventListener("click", function (event) {
        if (event.target.closest("#btn-flashcard-play")) return;
        toggleFlashcardFlip();
      });
      fcCard.addEventListener("keydown", function (event) {
        if (event.key === "Enter" || event.code === "Space") {
          event.preventDefault();
          toggleFlashcardFlip();
        }
      });
    }

    if (fcFlipBtn) fcFlipBtn.addEventListener("click", toggleFlashcardFlip);

    if (fcPrevBtn) {
      fcPrevBtn.addEventListener("click", function () {
        state.flashcardIndex = (state.flashcardIndex - 1 + state.flashcards.length) % state.flashcards.length;
        state.flashcardFlipped = false;
        renderFlashcard();
      });
    }

    if (fcNextBtn) {
      fcNextBtn.addEventListener("click", function () {
        state.flashcardIndex = (state.flashcardIndex + 1) % state.flashcards.length;
        state.flashcardFlipped = false;
        renderFlashcard();
      });
    }

    if (fcShuffleBtn) fcShuffleBtn.addEventListener("click", shuffleFlashcards);

    if (fcPlayBtn) {
      fcPlayBtn.addEventListener("click", function (event) {
        event.stopPropagation();
        var card = state.flashcards[state.flashcardIndex];
        if (!card || !window.MelodEduAudio || !window.MelodEduAudio.isSupported()) return;
        window.MelodEduAudio.unlock().then(function () {
          window.MelodEduAudio.playNote(card.note, { duration: 0.85, waveform: "triangle" });
        });
      });
    }

    // Nút lối tắt mở nhanh tab Flashcard dưới trang
    var openFcShortcut = document.getElementById("btn-open-flashcard-tab");
    if (openFcShortcut) {
      openFcShortcut.addEventListener("click", function () {
        var fcTab = document.getElementById("tab-flashcard");
        if (fcTab && window.MelodEduUI) {
          window.MelodEduUI.selectTab(fcTab, true);
          fcTab.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
      });
    }

    // Lắng nghe sự kiện đổi tab từ js/main.js
    document.addEventListener("melodedu:tabchange", function (event) {
      if (!event.detail || !event.detail.targetId) return;
      stopAnyPlayback();
      state.activeTab = event.detail.targetId;
      updateProgressPanel();

      if (state.activeTab === "panel-flashcard") {
        renderFlashcard();
      } else if (state.activeTab === "panel-sample") {
        renderSampleSheetUI(false);
      } else {
        renderFreeTrail();
        updateNowPlayingPanel(state.highlightedKeyNote, "Chế độ Chơi tự do: nhấn phím để tạo giai điệu.");
      }

      // Đợi trình duyệt cập nhật layout sau khi bỏ [hidden] rồi mới vẽ Canvas
      window.requestAnimationFrame(renderAllCanvases);
    });

    // Vẽ lại Canvas mượt khi đổi kích thước màn hình
    var resizeTimer = null;
    window.addEventListener("resize", function () {
      if (resizeTimer) window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(renderAllCanvases, 80);
    });

    window.addEventListener("beforeunload", stopAnyPlayback);
  }

  /* ------------------------------------------------------------------------
     13. KHỞI TẠO TRANG
     ------------------------------------------------------------------------ */
  function init() {
    state.keyboardLayout =
      window.MelodEduAudio && typeof window.MelodEduAudio.getKeyboardLayout === "function"
        ? window.MelodEduAudio.getKeyboardLayout()
        : FALLBACK_KEYBOARD.slice();

    if (window.MelodEduAudio && typeof window.MelodEduAudio.setVolume === "function") {
      window.MelodEduAudio.setVolume(state.volume);
    }

    initSessionControls();
    bindPianoCanvas("sample-piano-canvas", "sample");
    bindPianoCanvas("free-piano-canvas", "free");
    bindSampleStaffClick();
    bindComputerKeyboard();
    bindControls();
    renderFreeTrail();
    renderFlashcard();
    loadSheetNotesData();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})(window, document);
