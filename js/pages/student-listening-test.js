/**
 * MelodEdu – Luyện nghe cao độ & Timer gõ nhịp (TASK-10)
 * Nhánh: feature/task-07-09-10-23-student-pages
 * Phụ trách: Nguyễn Ngọc Khánh (SV1)
 */
(function (window, document) {
  "use strict";

  var WAVE_HEIGHTS = [32, 62, 48, 84, 54, 92, 68, 42, 76, 88, 52, 64, 96, 70, 44, 82, 58, 74, 46, 66, 86, 50, 72, 38];
  var BEAT_ROLE_LABELS = {
    4: ["Mạnh", "Nhẹ", "Vừa", "Nhẹ"],
    3: ["Mạnh", "Nhẹ", "Nhẹ"],
    2: ["Mạnh", "Nhẹ"]
  };

  var state = {
    exams: [],
    levelsById: {},
    selectedExamIndex: 0,
    currentQuestionIndex: 0,
    answersByQId: {},
    isPlayingAudio: false,
    remainingSeconds: 300,
    totalSeconds: 300,
    countdownTimer: null,
    rhythmRunning: false,
    rhythmBeats: 4,
    rhythmBpm: 80,
    tapTimestamps: []
  };

  function clearNode(el) {
    while (el && el.firstChild) {
      el.removeChild(el.firstChild);
    }
  }

  function getInitials(name) {
    if (!name) return "MA";
    var parts = String(name).trim().split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function formatSeconds(sec) {
    var s = Math.max(0, Math.floor(sec));
    var mm = Math.floor(s / 60);
    var ss = s % 60;
    return (mm < 10 ? "0" : "") + mm + ":" + (ss < 10 ? "0" : "") + ss;
  }

  function formatDateShort(iso) {
    if (!iso) return "—";
    try {
      var d = new Date(iso);
      return d.toLocaleDateString("vi-VN") + " " + d.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
    } catch (_e) {
      return iso;
    }
  }

  function getActiveExam() {
    return state.exams[state.selectedExamIndex] || null;
  }

  function getCurrentStudent() {
    if (!window.MelodEduAPI || typeof window.MelodEduAPI.getCurrentUser !== "function") return null;
    return window.MelodEduAPI.getCurrentUser();
  }

  /* ------------------------------------------------------------------------
     1. PHIÊN HỌC SINH MÔ PHỎNG
     ------------------------------------------------------------------------ */
  function syncSessionUI() {
    var banner = document.getElementById("student-auth-banner");
    var avatar = document.getElementById("topbar-avatar");
    var nameEl = document.getElementById("topbar-user-name");
    var user = getCurrentStudent();

    if (user) {
      if (banner) banner.hidden = true;
      if (avatar) avatar.textContent = getInitials(user.fullName);
      if (nameEl) nameEl.textContent = user.fullName;
    } else {
      if (banner) banner.hidden = false;
      if (avatar) avatar.textContent = "MA";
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
              syncSessionUI();
              loadSubmissionHistory();
              if (window.MelodEduUI) {
                window.MelodEduUI.toast({
                  type: "success",
                  title: "Đã kích hoạt phiên Học sinh",
                  message: "Xin chào " + res.data.fullName + "! Bạn có thể làm bài và nộp ngay."
                });
              }
            }
          });
      });
    }

    if (logoutBtn) {
      logoutBtn.addEventListener("click", function () {
        if (window.MelodEduAPI) window.MelodEduAPI.logout();
        syncSessionUI();
        loadSubmissionHistory();
      });
    }

    syncSessionUI();
  }

  /* ------------------------------------------------------------------------
     2. WAVEFORM & PHÁT ÂM THANH CÂU HỎI (WEB AUDIO API)
     ------------------------------------------------------------------------ */
  function buildWaveformBars() {
    var container = document.getElementById("audio-waveform");
    if (!container) return;
    clearNode(container);

    for (var i = 0; i < WAVE_HEIGHTS.length; i++) {
      var bar = document.createElement("span");
      bar.className = "audio-waveform__bar" + (i < 8 ? " is-lit" : "");
      bar.style.setProperty("--bar-h", WAVE_HEIGHTS[i] + "%");
      bar.style.setProperty("--bar-delay", (i * 45) + "ms");
      container.appendChild(bar);
    }
  }

  function setWaveformPlaying(playing) {
    state.isPlayingAudio = playing;
    var wave = document.getElementById("audio-waveform");
    var playBtn = document.getElementById("btn-play-audio");
    var statusLabel = document.getElementById("audio-status-label");

    if (wave) wave.classList.toggle("is-playing", playing);
    if (playBtn) playBtn.textContent = playing ? "■" : "▶";
    if (statusLabel) statusLabel.textContent = playing ? "Đang phát đoạn âm..." : "Sẵn sàng phát";
  }

  function stopExamAudio() {
    if (window.MelodEduAudio && typeof window.MelodEduAudio.stopSequence === "function") {
      window.MelodEduAudio.stopSequence();
    }
    setWaveformPlaying(false);
  }

  function playCurrentQuestionAudio() {
    var exam = getActiveExam();
    if (!exam || !exam.questions || !exam.questions.length) return;
    var q = exam.questions[state.currentQuestionIndex];
    if (!q || !Array.isArray(q.notes) || !q.notes.length) return;

    if (state.isPlayingAudio) {
      stopExamAudio();
      return;
    }

    if (!window.MelodEduAudio || !window.MelodEduAudio.isSupported()) {
      if (window.MelodEduUI) {
        window.MelodEduUI.toast({
          type: "warning",
          title: "Trình duyệt không hỗ trợ Web Audio",
          message: "Không thể phát đoạn âm trên thiết bị này."
        });
      }
      return;
    }

    window.MelodEduAudio.unlock().then(function () {
      setWaveformPlaying(true);
      if (q.notes.length === 1) {
        window.MelodEduAudio.playNote(q.notes[0], { duration: 0.9, waveform: "triangle" });
        window.setTimeout(function () {
          setWaveformPlaying(false);
        }, 950);
      } else if (q.notes.length === 2) {
        window.MelodEduAudio.playInterval(q.notes, {
          mode: "melodic",
          duration: 0.65,
          gap: 0.18,
          onComplete: function () {
            setWaveformPlaying(false);
          }
        });
      } else {
        var events = [];
        for (var i = 0; i < q.notes.length; i++) {
          events.push({ note: q.notes[i], durationBeats: 1 });
        }
        window.MelodEduAudio.playSequence(events, {
          tempoBpm: exam.tempoBpm || 80,
          waveform: "triangle",
          onComplete: function () {
            setWaveformPlaying(false);
          }
        });
      }
    });
  }

  /* ------------------------------------------------------------------------
     3. HIỂN THỊ CÂU HỎI, PHẢN HỒI ĐÚNG/SAI & ĐỒNG HỒ
     ------------------------------------------------------------------------ */
  function startExamCountdown(seconds) {
    if (state.countdownTimer) {
      window.clearInterval(state.countdownTimer);
    }
    state.totalSeconds = seconds || 300;
    state.remainingSeconds = state.totalSeconds;
    updateCountdownUI();

    state.countdownTimer = window.setInterval(function () {
      if (state.remainingSeconds > 0) {
        state.remainingSeconds -= 1;
        updateCountdownUI();
      } else {
        window.clearInterval(state.countdownTimer);
      }
    }, 1000);
  }

  function updateCountdownUI() {
    var txt = document.getElementById("exam-timer-text");
    var fill = document.getElementById("exam-timer-fill");
    if (txt) txt.textContent = formatSeconds(state.remainingSeconds);
    if (fill) {
      var pct = state.totalSeconds > 0 ? Math.round((state.remainingSeconds / state.totalSeconds) * 100) : 0;
      fill.style.width = pct + "%";
    }
  }

  function showQuizFeedback(kind, message) {
    var box = document.getElementById("quiz-feedback");
    if (!box) return;
    box.className = "student-feedback student-feedback--" + kind;
    box.textContent = message;
    box.hidden = false;
  }

  function hideQuizFeedback() {
    var box = document.getElementById("quiz-feedback");
    if (box) box.hidden = true;
  }

  function renderQuestion() {
    var exam = getActiveExam();
    if (!exam || !Array.isArray(exam.questions) || !exam.questions.length) return;

    var total = exam.questions.length;
    if (state.currentQuestionIndex < 0) state.currentQuestionIndex = 0;
    if (state.currentQuestionIndex >= total) state.currentQuestionIndex = total - 1;

    var q = exam.questions[state.currentQuestionIndex];
    var selected = state.answersByQId[q.id] || null;
    var answeredCount = Object.keys(state.answersByQId).length;
    var pct = Math.round(((state.currentQuestionIndex + 1) / total) * 100);

    var counterEl = document.getElementById("question-counter");
    var pctEl = document.getElementById("question-progress-pct");
    var barEl = document.getElementById("question-progress-bar");
    var fillEl = document.getElementById("question-progress-fill");
    var promptEl = document.getElementById("question-prompt");
    var clipTitle = document.getElementById("audio-clip-title");
    var clipSub = document.getElementById("audio-clip-sub");
    var sideTitle = document.getElementById("exam-sidebar-title");
    var levelBadge = document.getElementById("exam-level-badge");

    if (counterEl) counterEl.textContent = "Câu " + (state.currentQuestionIndex + 1) + " / " + total;
    if (pctEl) pctEl.textContent = pct + "%";
    if (barEl) barEl.setAttribute("aria-valuenow", String(pct));
    if (fillEl) fillEl.style.width = pct + "%";
    if (promptEl) promptEl.textContent = q.prompt;
    if (clipTitle) clipTitle.textContent = "Đoạn âm 0" + (state.currentQuestionIndex + 1);
    if (clipSub) clipSub.textContent = "Nhấn ▶ để nghe " + q.notes.length + " nốt qua Web Audio API";
    if (sideTitle) sideTitle.textContent = exam.title;
    if (levelBadge) {
      var lvl = state.levelsById[exam.levelId];
      levelBadge.textContent = lvl ? lvl.name : "Cơ bản";
    }

    // Options
    var optionsWrap = document.getElementById("quiz-options");
    if (optionsWrap) {
      clearNode(optionsWrap);
      var letters = ["A", "B", "C", "D"];
      for (var i = 0; i < q.options.length; i++) {
        var optText = q.options[i];
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "quiz-option";
        btn.setAttribute("role", "radio");
        btn.setAttribute("aria-checked", selected === optText ? "true" : "false");

        if (selected === optText) {
          btn.classList.add("is-selected");
          if (optText === q.correctOption) {
            btn.classList.add("is-correct");
          } else {
            btn.classList.add("is-wrong");
          }
        }

        var letterSpan = document.createElement("span");
        letterSpan.className = "quiz-option__letter";
        letterSpan.textContent = letters[i] || String(i + 1);

        var labelSpan = document.createElement("span");
        labelSpan.textContent = optText;

        btn.appendChild(letterSpan);
        btn.appendChild(labelSpan);

        (function (chosen) {
          btn.addEventListener("click", function () {
            state.answersByQId[q.id] = chosen;
            renderQuestion();
          });
        })(optText);

        optionsWrap.appendChild(btn);
      }
    }

    // Feedback tức thì
    if (selected) {
      var extraInterval = "";
      if (q.notes && q.notes.length === 2 && window.MelodEduAudio && typeof window.MelodEduAudio.getIntervalNameVi === "function") {
        var viInterval = window.MelodEduAudio.getIntervalNameVi(q.notes[0], q.notes[1]);
        if (viInterval) extraInterval = " (" + q.notes[0] + " → " + q.notes[1] + ": " + viInterval + ")";
      }
      if (selected === q.correctOption) {
        showQuizFeedback("success", "✓ Chính xác! " + (q.explanation || "") + extraInterval);
      } else {
        showQuizFeedback("danger", "✕ Chưa đúng. Đáp án đúng là \"" + q.correctOption + "\". " + (q.explanation || "") + extraInterval);
      }
    } else {
      hideQuizFeedback();
    }

    // Prev / Next buttons
    var prevBtn = document.getElementById("btn-prev-question");
    var nextBtn = document.getElementById("btn-next-question");
    if (prevBtn) prevBtn.disabled = state.currentQuestionIndex === 0;
    if (nextBtn) {
      nextBtn.textContent = state.currentQuestionIndex === total - 1 ? "Hoàn tất (" + answeredCount + "/" + total + ")" : "Câu tiếp theo ›";
    }

    // Navigator pills
    var pillsWrap = document.getElementById("exam-nav-pills");
    if (pillsWrap) {
      clearNode(pillsWrap);
      for (var p = 0; p < total; p++) {
        var pq = exam.questions[p];
        var pill = document.createElement("button");
        pill.type = "button";
        pill.className = "exam-nav-pill";
        var isAns = Boolean(state.answersByQId[pq.id]);
        if (isAns) pill.classList.add("is-answered");
        if (p === state.currentQuestionIndex) pill.classList.add("is-current");
        pill.textContent = isAns ? (p + 1) + " ✓" : String(p + 1);
        pill.setAttribute("aria-label", "Chuyển tới câu " + (p + 1));
        (function (idx) {
          pill.addEventListener("click", function () {
            stopExamAudio();
            state.currentQuestionIndex = idx;
            renderQuestion();
          });
        })(p);
        pillsWrap.appendChild(pill);
      }
    }
  }

  /* ------------------------------------------------------------------------
     4. NỘP BÀI (MelodEduAPI.create('submissions', ...)) & LỊCH SỬ
     ------------------------------------------------------------------------ */
  function submitCurrentExam() {
    var exam = getActiveExam();
    if (!exam || !exam.questions || !exam.questions.length) return;

    // Validation bắt buộc chọn đủ đáp án
    var missingIndex = -1;
    for (var i = 0; i < exam.questions.length; i++) {
      if (!state.answersByQId[exam.questions[i].id]) {
        missingIndex = i;
        break;
      }
    }

    if (missingIndex !== -1) {
      state.currentQuestionIndex = missingIndex;
      renderQuestion();
      showQuizFeedback("warning", "⚠ Vui lòng chọn đáp án cho Câu " + (missingIndex + 1) + " trước khi nộp bài.");
      if (window.MelodEduUI) {
        window.MelodEduUI.toast({
          type: "warning",
          title: "Chưa hoàn thành đủ câu hỏi",
          message: "Hãy chọn đáp án cho Câu " + (missingIndex + 1) + " trước khi nộp bài."
        });
      }
      return;
    }

    var user = getCurrentStudent();
    var studentId = user ? user.id : "usr-04";
    var classId = (user && user.classId) || exam.classId || "cls-01";

    var answersPayload = [];
    var refNotes = [];
    for (var j = 0; j < exam.questions.length; j++) {
      var q = exam.questions[j];
      answersPayload.push({
        questionId: q.id,
        selectedOption: state.answersByQId[q.id]
      });
      if (Array.isArray(q.notes)) {
        for (var k = 0; k < q.notes.length; k++) {
          refNotes.push(q.notes[k]);
        }
      }
    }

    var submitBtn = document.getElementById("btn-submit-exam");
    if (window.MelodEduUI && submitBtn) window.MelodEduUI.setButtonLoading(submitBtn, true);

    window.MelodEduAPI.create("submissions", {
      examId: exam.id,
      studentId: studentId,
      classId: classId,
      answers: answersPayload,
      referenceNotes: refNotes.slice(0, 8),
      status: "pending"
    })
      .then(function (res) {
        if (window.MelodEduUI && submitBtn) window.MelodEduUI.setButtonLoading(submitBtn, false);
        if (res && res.ok) {
          var badge = document.getElementById("exam-status-badge");
          if (badge) {
            badge.textContent = "Đã nộp bài";
            badge.className = "badge badge--success badge--pill";
          }
          if (window.MelodEduUI) {
            window.MelodEduUI.toast({
              type: "success",
              title: "Nộp bài thành công",
              message: "Bài làm đã được lưu với trạng thái Chờ giáo viên chấm."
            });
          }
          loadSubmissionHistory();
        } else if (window.MelodEduUI) {
          window.MelodEduUI.toast({
            type: "danger",
            title: "Không thể nộp bài",
            message: (res && res.error && res.error.message) || "Lỗi lưu bài nộp."
          });
        }
      })
      .catch(function (err) {
        if (window.MelodEduUI && submitBtn) window.MelodEduUI.setButtonLoading(submitBtn, false);
        if (window.MelodEduUI) {
          window.MelodEduUI.toast({
            type: "danger",
            title: "Lỗi nộp bài",
            message: (err && err.message) || "Không thể kết nối Mock API."
          });
        }
      });
  }

  function loadSubmissionHistory() {
    var emptyEl = document.getElementById("history-empty");
    var wrapEl = document.getElementById("history-table-wrap");
    var tbody = document.getElementById("history-tbody");
    var countBadge = document.getElementById("history-count-badge");
    if (!tbody || !window.MelodEduAPI) return;

    var user = getCurrentStudent();
    var targetStudentId = user ? user.id : "usr-04";

    window.MelodEduAPI.list("submissions", {
      filters: { studentId: targetStudentId },
      sortBy: "submittedAt",
      sortOrder: "desc",
      limit: 20
    }).then(function (res) {
      if (!res || !res.ok) return;
      var items = res.data || [];
      if (countBadge) countBadge.textContent = items.length + " bài";

      if (!items.length) {
        if (emptyEl) emptyEl.hidden = false;
        if (wrapEl) wrapEl.hidden = true;
        return;
      }

      if (emptyEl) emptyEl.hidden = true;
      if (wrapEl) wrapEl.hidden = false;
      clearNode(tbody);

      var examsById = {};
      for (var e = 0; e < state.exams.length; e++) {
        examsById[state.exams[e].id] = state.exams[e];
      }

      for (var i = 0; i < items.length; i++) {
        var sub = items[i];
        var tr = document.createElement("tr");

        var tdExam = document.createElement("td");
        tdExam.setAttribute("data-label", "Bài luyện nghe");
        tdExam.textContent = examsById[sub.examId] ? examsById[sub.examId].title : sub.examId;

        var tdTime = document.createElement("td");
        tdTime.setAttribute("data-label", "Thời gian nộp");
        tdTime.textContent = formatDateShort(sub.submittedAt || sub.createdAt);

        var tdStatus = document.createElement("td");
        tdStatus.setAttribute("data-label", "Trạng thái");
        var statusSpan = document.createElement("span");
        if (sub.status === "graded") {
          statusSpan.className = "badge badge--success";
          statusSpan.textContent = "Đã chấm";
        } else if (sub.status === "draft") {
          statusSpan.className = "badge badge--warning";
          statusSpan.textContent = "Đang chấm";
        } else {
          statusSpan.className = "badge badge--purple";
          statusSpan.textContent = "Chờ chấm";
        }
        tdStatus.appendChild(statusSpan);

        var tdScore = document.createElement("td");
        tdScore.setAttribute("data-label", "Điểm số");
        // Luôn kiểm tra !== null để phân biệt chưa chấm (null) và 0 điểm (0)
        tdScore.textContent = sub.totalScore !== null && sub.totalScore !== undefined
          ? sub.totalScore + " / 10"
          : "Chưa chấm";

        var tdFeedback = document.createElement("td");
        tdFeedback.setAttribute("data-label", "Nhận xét");
        tdFeedback.textContent = sub.feedback || "—";

        tr.appendChild(tdExam);
        tr.appendChild(tdTime);
        tr.appendChild(tdStatus);
        tr.appendChild(tdScore);
        tr.appendChild(tdFeedback);
        tbody.appendChild(tr);
      }
    });
  }

  /* ------------------------------------------------------------------------
     5. NẠP DỮ LIỆU ĐỀ LUYỆN NGHE
     ------------------------------------------------------------------------ */
  function loadExamsData() {
    var loadingEl = document.getElementById("exam-loading");
    var errorEl = document.getElementById("exam-error");
    var errorMsg = document.getElementById("exam-error-msg");
    var emptyEl = document.getElementById("exam-empty");
    var workspace = document.getElementById("exam-workspace");

    if (loadingEl) loadingEl.hidden = false;
    if (errorEl) errorEl.hidden = true;
    if (emptyEl) emptyEl.hidden = true;
    if (workspace) workspace.hidden = true;

    if (!window.MelodEduAPI) {
      if (loadingEl) loadingEl.hidden = true;
      if (errorEl) errorEl.hidden = false;
      return;
    }

    Promise.all([
      window.MelodEduAPI.list("listeningExams", { filters: { status: "published" }, limit: 20 }),
      window.MelodEduAPI.list("levels", { filters: { status: "active" }, limit: 20 })
    ])
      .then(function (results) {
        var examRes = results[0];
        var lvlRes = results[1];

        if (loadingEl) loadingEl.hidden = true;

        if (!examRes || !examRes.ok) {
          if (errorEl) errorEl.hidden = false;
          if (errorMsg) errorMsg.textContent = (examRes && examRes.error && examRes.error.message) || "Lỗi tải đề luyện nghe.";
          return;
        }

        state.levelsById = {};
        if (lvlRes && lvlRes.ok && Array.isArray(lvlRes.data)) {
          for (var l = 0; l < lvlRes.data.length; l++) {
            state.levelsById[lvlRes.data[l].id] = lvlRes.data[l];
          }
        }

        state.exams = examRes.data || [];
        if (!state.exams.length) {
          if (emptyEl) emptyEl.hidden = false;
          return;
        }

        var select = document.getElementById("exam-select");
        if (select) {
          clearNode(select);
          for (var i = 0; i < state.exams.length; i++) {
            var opt = document.createElement("option");
            opt.value = String(i);
            opt.textContent = state.exams[i].title;
            select.appendChild(opt);
          }
        }

        state.selectedExamIndex = 0;
        state.currentQuestionIndex = 0;
        state.answersByQId = {};

        if (workspace) workspace.hidden = false;
        renderQuestion();
        startExamCountdown(state.exams[0].timeLimitSeconds || 300);
        loadSubmissionHistory();
      })
      .catch(function (err) {
        if (loadingEl) loadingEl.hidden = true;
        if (errorEl) errorEl.hidden = false;
        if (errorMsg) errorMsg.textContent = (err && err.message) || "Không thể đọc db.json.";
      });
  }

  /* ------------------------------------------------------------------------
     6. TAB 2 – TIMER GÕ NHỊP TRỰC QUAN & ĐO ĐỘ ĐỀU TAY
     ------------------------------------------------------------------------ */
  function renderRhythmLights(activeBeat) {
    var container = document.getElementById("rhythm-lights");
    var titleEl = document.getElementById("rhythm-panel-title");
    var bpmEl = document.getElementById("rhythm-panel-bpm");
    if (!container) return;

    var beats = state.rhythmBeats;
    var roles = BEAT_ROLE_LABELS[beats] || BEAT_ROLE_LABELS[4];
    container.style.setProperty("--beat-count", String(beats));
    if (titleEl) titleEl.textContent = "NHỊP " + beats + "/4";
    if (bpmEl) bpmEl.textContent = "♩ = " + state.rhythmBpm + " BPM";

    clearNode(container);
    for (var i = 1; i <= beats; i++) {
      var light = document.createElement("div");
      light.className = "rhythm-light";
      if (i === 1) light.classList.add("is-strong");
      if (i === activeBeat) light.classList.add("is-active");

      var num = document.createElement("span");
      num.className = "rhythm-light__num";
      num.textContent = String(i);

      var role = document.createElement("span");
      role.className = "rhythm-light__role";
      role.textContent = roles[i - 1] || "Nhẹ";

      light.appendChild(num);
      light.appendChild(role);
      container.appendChild(light);
    }
  }

  function stopRhythmMetronome() {
    state.rhythmRunning = false;
    if (window.MelodEduAudio && typeof window.MelodEduAudio.stopMetronome === "function") {
      window.MelodEduAudio.stopMetronome();
    }
    var toggleBtn = document.getElementById("btn-rhythm-toggle");
    var badge = document.getElementById("rhythm-status-badge");
    if (toggleBtn) {
      toggleBtn.textContent = "▶ Bắt đầu gõ nhịp";
      toggleBtn.classList.remove("btn--danger");
      toggleBtn.classList.add("btn--primary");
    }
    if (badge) badge.textContent = "Sẵn sàng";
    renderRhythmLights(0);
  }

  function toggleRhythmMetronome() {
    if (state.rhythmRunning) {
      stopRhythmMetronome();
      return;
    }

    if (!window.MelodEduAudio || !window.MelodEduAudio.isSupported()) return;

    window.MelodEduAudio.unlock().then(function () {
      state.rhythmRunning = true;
      var toggleBtn = document.getElementById("btn-rhythm-toggle");
      var badge = document.getElementById("rhythm-status-badge");
      if (toggleBtn) {
        toggleBtn.textContent = "■ Dừng nhịp";
        toggleBtn.classList.remove("btn--primary");
        toggleBtn.classList.add("btn--danger");
      }
      if (badge) badge.textContent = "Đang chạy · " + state.rhythmBpm + " BPM";

      window.MelodEduAudio.startMetronome({
        bpm: state.rhythmBpm,
        beatsPerBar: state.rhythmBeats,
        onBeat: function (beatNum) {
          renderRhythmLights(beatNum);
        }
      });
    });
  }

  function handleRhythmTap() {
    var now = Date.now();
    state.tapTimestamps.push(now);
    if (state.tapTimestamps.length > 8) {
      state.tapTimestamps.shift();
    }

    var countEl = document.getElementById("tap-count-val");
    var bpmEl = document.getElementById("tap-bpm-val");
    var accEl = document.getElementById("tap-accuracy-val");
    var fbBadge = document.getElementById("tap-feedback-badge");

    if (countEl) countEl.textContent = String(state.tapTimestamps.length);

    if (state.tapTimestamps.length < 2) {
      if (fbBadge) {
        fbBadge.className = "badge badge--purple";
        fbBadge.textContent = "Tiếp tục gõ đều tay để đo nhịp...";
      }
      return;
    }

    var totalDiff = 0;
    for (var i = 1; i < state.tapTimestamps.length; i++) {
      totalDiff += state.tapTimestamps[i] - state.tapTimestamps[i - 1];
    }
    var avgMs = totalDiff / (state.tapTimestamps.length - 1);
    var measuredBpm = Math.round(60000 / Math.max(200, avgMs));
    var targetMs = 60000 / state.rhythmBpm;
    var diffRatio = Math.abs(avgMs - targetMs) / targetMs;
    var accuracy = Math.max(0, Math.min(100, Math.round((1 - diffRatio) * 100)));

    if (bpmEl) bpmEl.textContent = measuredBpm + " BPM";
    if (accEl) accEl.textContent = accuracy + "%";

    if (fbBadge) {
      if (accuracy >= 88) {
        fbBadge.className = "badge badge--success";
        fbBadge.textContent = "Rất đều tay! Giữ vững nhịp độ này.";
      } else if (measuredBpm > state.rhythmBpm) {
        fbBadge.className = "badge badge--warning";
        fbBadge.textContent = "Hơi nhanh hơn " + state.rhythmBpm + " BPM — chậm lại một chút.";
      } else {
        fbBadge.className = "badge badge--warning";
        fbBadge.textContent = "Hơi chậm hơn " + state.rhythmBpm + " BPM — nhanh hơn một chút.";
      }
    }
  }

  function resetRhythmTapStats() {
    state.tapTimestamps = [];
    var countEl = document.getElementById("tap-count-val");
    var bpmEl = document.getElementById("tap-bpm-val");
    var accEl = document.getElementById("tap-accuracy-val");
    var fbBadge = document.getElementById("tap-feedback-badge");
    if (countEl) countEl.textContent = "0";
    if (bpmEl) bpmEl.textContent = "—";
    if (accEl) accEl.textContent = "—";
    if (fbBadge) {
      fbBadge.className = "badge badge--neutral";
      fbBadge.textContent = "Hãy bật nhịp và bấm \"Gõ theo nhịp\" đều tay";
    }
  }

  /* ------------------------------------------------------------------------
     7. GẮN SỰ KIỆN & KHỞI TẠO
     ------------------------------------------------------------------------ */
  function bindEvents() {
    var examSelect = document.getElementById("exam-select");
    if (examSelect) {
      examSelect.addEventListener("change", function () {
        stopExamAudio();
        state.selectedExamIndex = Number(examSelect.value) || 0;
        state.currentQuestionIndex = 0;
        state.answersByQId = {};
        var badge = document.getElementById("exam-status-badge");
        if (badge) {
          badge.textContent = "Đang làm bài";
          badge.className = "badge badge--purple badge--pill";
        }
        renderQuestion();
        var exam = getActiveExam();
        if (exam) startExamCountdown(exam.timeLimitSeconds || 300);
      });
    }

    var playBtn = document.getElementById("btn-play-audio");
    var replayBtn = document.getElementById("btn-replay-audio");
    if (playBtn) playBtn.addEventListener("click", playCurrentQuestionAudio);
    if (replayBtn) replayBtn.addEventListener("click", playCurrentQuestionAudio);

    var prevBtn = document.getElementById("btn-prev-question");
    var nextBtn = document.getElementById("btn-next-question");
    if (prevBtn) {
      prevBtn.addEventListener("click", function () {
        stopExamAudio();
        if (state.currentQuestionIndex > 0) {
          state.currentQuestionIndex -= 1;
          renderQuestion();
        }
      });
    }
    if (nextBtn) {
      nextBtn.addEventListener("click", function () {
        stopExamAudio();
        var exam = getActiveExam();
        if (!exam) return;
        if (state.currentQuestionIndex < exam.questions.length - 1) {
          state.currentQuestionIndex += 1;
          renderQuestion();
        } else {
          submitCurrentExam();
        }
      });
    }

    var submitBtn = document.getElementById("btn-submit-exam");
    if (submitBtn) submitBtn.addEventListener("click", submitCurrentExam);

    var retryBtn = document.getElementById("btn-exam-retry");
    if (retryBtn) retryBtn.addEventListener("click", loadExamsData);

    // Tab 2 Rhythm controls
    var sigSelect = document.getElementById("rhythm-signature");
    var bpmRange = document.getElementById("rhythm-bpm");
    var bpmVal = document.getElementById("rhythm-bpm-val");
    var rhythmToggle = document.getElementById("btn-rhythm-toggle");
    var rhythmTap = document.getElementById("btn-rhythm-tap");
    var rhythmReset = document.getElementById("btn-rhythm-reset");

    if (sigSelect) {
      sigSelect.addEventListener("change", function () {
        state.rhythmBeats = Number(sigSelect.value) || 4;
        if (state.rhythmRunning) {
          stopRhythmMetronome();
          toggleRhythmMetronome();
        } else {
          renderRhythmLights(0);
        }
      });
    }

    if (bpmRange) {
      bpmRange.addEventListener("input", function () {
        state.rhythmBpm = Number(bpmRange.value) || 80;
        if (bpmVal) bpmVal.textContent = state.rhythmBpm + " BPM";
        if (state.rhythmRunning) {
          stopRhythmMetronome();
          toggleRhythmMetronome();
        } else {
          renderRhythmLights(0);
        }
      });
    }

    if (rhythmToggle) rhythmToggle.addEventListener("click", toggleRhythmMetronome);
    if (rhythmTap) rhythmTap.addEventListener("click", handleRhythmTap);
    if (rhythmReset) rhythmReset.addEventListener("click", resetRhythmTapStats);

    document.addEventListener("keydown", function (event) {
      var rhythmPanel = document.getElementById("panel-rhythm");
      if (!rhythmPanel || rhythmPanel.hidden) return;
      if (event.code === "Space" && !event.repeat) {
        var tag = event.target && event.target.tagName ? event.target.tagName.toUpperCase() : "";
        if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;
        event.preventDefault();
        handleRhythmTap();
      }
    });

    document.addEventListener("melodedu:tabchange", function () {
      stopExamAudio();
      stopRhythmMetronome();
    });

    window.addEventListener("beforeunload", function () {
      stopExamAudio();
      stopRhythmMetronome();
      if (state.countdownTimer) window.clearInterval(state.countdownTimer);
    });
  }

  function init() {
    initSessionControls();
    buildWaveformBars();
    renderRhythmLights(0);
    bindEvents();
    loadExamsData();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})(window, document);
