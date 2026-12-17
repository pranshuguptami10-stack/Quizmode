(function () {
  'use strict';

  const CHATGPT_PROMPT_TEMPLATE = `Generate 10 multiple-choice questions on [Topic/Subject].
Format each question strictly like this:
### [Subject]
1. Question text here?
(A) Option 1
(B) Option 2
(C) Option 3
(D) Option 4
Answer: B
Explanation: Brief 1-2 line solution.`;

  const LOCAL_STORAGE_KEY = 'quizmode_saved_quizzes_v1';

  const FALLBACK_SAMPLE_DATA = {
    title: 'Mock Test (Sample)',
    durationMinutes: 15,
    rawText: `### Physics
1. A particle moves along the x-axis such that its position is given by x = 4t² - 8t + 5 (where x is in meters and t in seconds). At what time is the velocity of the particle zero?
(A) 0.5 s
(B) 1.0 s
(C) 2.0 s
(D) 4.0 s
Answer: B
Explanation: Velocity v = dx/dt = 8t - 8. Setting v = 0 gives t = 1.0 s.

2. Two resistors of 6 Ω and 3 Ω are connected in parallel, and this combination is connected in series with a 2 Ω resistor across a 12 V ideal battery. What is the total current drawn from the battery?
(A) 2 A
(B) 3 A
(C) 4 A
(D) 6 A
Answer: B
Explanation: Parallel equivalent = (6 × 3) / (6 + 3) = 2 Ω. Total resistance = 2 + 2 = 4 Ω. Current I = 12 / 4 = 3 A.

### Chemistry
3. Which of the following molecules has a linear geometry according to VSEPR theory?
(A) H2O
(B) SO2
(C) CO2
(D) NH3
Answer: C
Explanation: CO2 has two double bonds and no lone pairs on the central carbon atom (sp hybridized), giving a linear geometry with 180° bond angle.

4. For an ideal gas undergoing an isothermal reversible expansion, which thermodynamic quantity is always zero?
(A) Work done (W)
(B) Heat absorbed (q)
(C) Change in internal energy (ΔU)
(D) Change in entropy (ΔS)
Answer: C
Explanation: For an ideal gas, internal energy U depends only on temperature. In an isothermal process, ΔT = 0, so ΔU = 0.

### Mathematics
5. If α and β are the roots of the quadratic equation x² - 5x + 6 = 0, what is the value of α² + β²?
(A) 11
(B) 13
(C) 19
(D) 25
Answer: B
Explanation: α + β = 5 and αβ = 6. Therefore α² + β² = (α + β)² - 2αβ = 25 - 12 = 13.

6. What is the value of the definite integral ∫₀^(π/2) sin(x) dx?
(A) 0
(B) 0.5
(C) 1
(D) 2
Answer: C
Explanation: Antiderivative of sin(x) is -cos(x). Evaluating from 0 to π/2 gives -cos(π/2) - (-cos(0)) = 0 + 1 = 1.`,
  };

  const state = {
    parsedQuestions: [],
    warnings: [],
    savedQuizzes: [],
    exam: null,
    timerInterval: null,
    lastResult: null,
    activeReviewFilter: 'all',
  };

  const els = {
    views: {
      setup: document.getElementById('setup-view'),
      exam: document.getElementById('exam-view'),
      result: document.getElementById('result-view'),
    },
    // Setup
    copyPromptBtn: document.getElementById('copy-prompt-btn'),
    loadSampleBtn: document.getElementById('load-sample-btn'),
    dropZone: document.getElementById('drop-zone'),
    fileInput: document.getElementById('file-input'),
    rawInput: document.getElementById('raw-input'),
    clearInputBtn: document.getElementById('clear-input-btn'),
    parseBtn: document.getElementById('parse-btn'),
    parseStatus: document.getElementById('parse-status'),
    savedCount: document.getElementById('saved-count'),
    savedList: document.getElementById('saved-quizzes-list'),
    quizTitle: document.getElementById('quiz-title'),
    candidateName: document.getElementById('candidate-name'),
    timerMinutes: document.getElementById('timer-minutes'),
    timerPreview: document.getElementById('timer-preview'),
    presetPills: document.querySelectorAll('.preset-pills .pill-btn'),
    positiveMarks: document.getElementById('positive-marks'),
    negativeMarks: document.getElementById('negative-marks'),
    shuffleQuestions: document.getElementById('shuffle-questions'),
    previewCountBadge: document.getElementById('preview-count-badge'),
    warningsBox: document.getElementById('warnings-box'),
    previewList: document.getElementById('preview-list'),
    saveQuizBtn: document.getElementById('save-quiz-btn'),
    startExamBtn: document.getElementById('start-exam-btn'),
    // Exam
    examTitleDisplay: document.getElementById('exam-title-display'),
    examCandidateDisplay: document.getElementById('exam-candidate-display'),
    examTimerBox: document.getElementById('exam-timer-box'),
    examTimerDisplay: document.getElementById('exam-timer-display'),
    openPaperBtn: document.getElementById('open-paper-btn'),
    examSubmitTopBtn: document.getElementById('exam-submit-top-btn'),
    examSubmitSideBtn: document.getElementById('exam-submit-side-btn'),
    subjectBar: document.getElementById('subject-bar'),
    qCurrentNumber: document.getElementById('q-current-number'),
    qSubjectTag: document.getElementById('q-subject-tag'),
    qPosBadge: document.getElementById('q-pos-badge'),
    qNegBadge: document.getElementById('q-neg-badge'),
    qPrompt: document.getElementById('q-prompt'),
    qOptions: document.getElementById('q-options'),
    btnPrev: document.getElementById('btn-prev'),
    btnClear: document.getElementById('btn-clear'),
    btnMarkReview: document.getElementById('btn-mark-review'),
    btnSaveNext: document.getElementById('btn-save-next'),
    countAnswered: document.getElementById('count-answered'),
    countNotAnswered: document.getElementById('count-not-answered'),
    countNotVisited: document.getElementById('count-not-visited'),
    countMarked: document.getElementById('count-marked'),
    countAnsweredMarked: document.getElementById('count-answered-marked'),
    paletteProgress: document.getElementById('palette-progress'),
    paletteGrid: document.getElementById('palette-grid'),
    // Modals
    submitModal: document.getElementById('submit-modal'),
    cancelSubmitBtn: document.getElementById('cancel-submit-btn'),
    confirmSubmitBtn: document.getElementById('confirm-submit-btn'),
    mTotal: document.getElementById('m-total'),
    mAnswered: document.getElementById('m-answered'),
    mAnsweredMarked: document.getElementById('m-answered-marked'),
    mMarked: document.getElementById('m-marked'),
    mNotAnswered: document.getElementById('m-not-answered'),
    mNotVisited: document.getElementById('m-not-visited'),
    paperModal: document.getElementById('paper-modal'),
    closePaperBtn: document.getElementById('close-paper-btn'),
    paperModalBody: document.getElementById('paper-modal-body'),
    // Result
    resultTitle: document.getElementById('result-title'),
    resultSubtitle: document.getElementById('result-subtitle'),
    resTotalScore: document.getElementById('res-total-score'),
    resSubmitReason: document.getElementById('res-submit-reason'),
    resAccuracy: document.getElementById('res-accuracy'),
    resCorrect: document.getElementById('res-correct'),
    resIncorrect: document.getElementById('res-incorrect'),
    resUnattempted: document.getElementById('res-unattempted'),
    resTimeTaken: document.getElementById('res-time-taken'),
    subjectSummaryCard: document.getElementById('subject-summary-card'),
    subjectSummaryBody: document.getElementById('subject-summary-body'),
    reviewFilters: document.getElementById('review-filters'),
    reviewList: document.getElementById('review-list'),
    retakeBtn: document.getElementById('retake-btn'),
    newQuizBtn: document.getElementById('new-quiz-btn'),
    toast: document.getElementById('toast'),
  };

  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.remove('hidden');
    clearTimeout(showToast._tid);
    showToast._tid = setTimeout(() => {
      els.toast.classList.add('hidden');
    }, 2800);
  }

  function switchView(name) {
    Object.entries(els.views).forEach(([key, node]) => {
      node.classList.toggle('active', key === name);
    });
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  function formatDurationHMS(totalSeconds) {
    const safe = Math.max(0, Math.floor(totalSeconds));
    const hrs = Math.floor(safe / 3600);
    const mins = Math.floor((safe % 3600) / 60);
    const secs = safe % 60;
    return [hrs, mins, secs].map((n) => String(n).padStart(2, '0')).join(':');
  }

  function updateTimerPreview() {
    const mins = Math.max(1, Math.min(360, Number(els.timerMinutes.value) || 30));
    els.timerPreview.textContent = formatDurationHMS(mins * 60);
    els.presetPills.forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.minutes) === mins);
    });
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // ==================== SETUP & PARSING ====================
  async function runParse(rawText) {
    const text = typeof rawText === 'string' ? rawText : els.rawInput.value;
    if (!text.trim()) {
      state.parsedQuestions = [];
      state.warnings = [];
      renderPreview();
      els.parseStatus.textContent = '';
      return;
    }

    let result;
    try {
      const resp = await fetch('./api/parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rawText: text }),
      });
      if (resp.ok) {
        result = await resp.json();
      } else {
        result = window.QuizParser.parseQuestions(text);
      }
    } catch (_err) {
      result = window.QuizParser.parseQuestions(text);
    }

    state.parsedQuestions = result.questions || [];
    state.warnings = result.warnings || [];
    els.parseStatus.textContent = `Parsed ${state.parsedQuestions.length} question(s).`;
    renderPreview();
  }

  function renderPreview() {
    const qs = state.parsedQuestions;
    els.previewCountBadge.textContent = `${qs.length} Question${qs.length === 1 ? '' : 's'}`;
    els.startExamBtn.disabled = qs.length === 0;
    els.saveQuizBtn.disabled = qs.length === 0;

    if (state.warnings.length > 0 && els.rawInput.value.trim()) {
      els.warningsBox.classList.remove('hidden');
      els.warningsBox.innerHTML = `<strong>Parser Notes:</strong><ul>${state.warnings
        .map((w) => `<li>${escapeHtml(w)}</li>`)
        .join('')}</ul>`;
    } else {
      els.warningsBox.classList.add('hidden');
      els.warningsBox.innerHTML = '';
    }

    if (qs.length === 0) {
      els.previewList.innerHTML =
        '<div class="empty-preview">Paste ChatGPT questions on the left or click <strong>Load Sample Mock Test</strong> to get started.</div>';
      return;
    }

    els.previewList.innerHTML = qs
      .map((q, idx) => {
        const chips = q.options
          .map(
            (opt) =>
              `<button type="button" class="ans-chip ${q.correctOption === opt.label ? 'selected' : ''}" data-q-index="${idx}" data-opt="${escapeHtml(opt.label)}">${escapeHtml(opt.label)}: ${escapeHtml(opt.text.slice(0, 40))}${opt.text.length > 40 ? '...' : ''}</button>`
          )
          .join('');
        return `
          <div class="preview-item">
            <div class="preview-item-top">
              <span class="preview-item-title">Q${idx + 1} · ${escapeHtml(q.subject || 'General')}</span>
              <span class="small ${q.correctOption ? 'muted' : ''}" style="${q.correctOption ? '' : 'color:#b45309;font-weight:700;'}">
                ${q.correctOption ? `Answer: ${escapeHtml(q.correctOption)}` : 'Select correct answer:'}
              </span>
            </div>
            <div class="preview-q-text">${escapeHtml(q.question)}</div>
            <div class="preview-ans-bar">${chips}</div>
          </div>
        `;
      })
      .join('');
  }

  function handleFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      els.rawInput.value = String(reader.result || '');
      if (!els.quizTitle.value || els.quizTitle.value === 'Mock Test') {
        const cleanName = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
        if (cleanName) els.quizTitle.value = cleanName;
      }
      runParse(els.rawInput.value);
      showToast(`Loaded "${file.name}"`);
    };
    reader.readAsText(file);
  }

  function readLocalQuizzes() {
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_err) {
      return [];
    }
  }

  function writeLocalQuizzes(quizzes) {
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(quizzes.slice(0, 30)));
    } catch (_err) {
      // ignore storage quota errors
    }
  }

  async function loadSavedQuizzes() {
    try {
      const resp = await fetch('./api/quizzes');
      if (resp.ok) {
        const data = await resp.json();
        state.savedQuizzes = data.quizzes || [];
        renderSavedQuizzes();
        return;
      }
    } catch (_err) {
      // fall back to localStorage on static hosting
    }
    state.savedQuizzes = readLocalQuizzes();
    renderSavedQuizzes();
  }

  function renderSavedQuizzes() {
    const list = state.savedQuizzes;
    els.savedCount.textContent = `${list.length} saved`;
    if (list.length === 0) {
      els.savedList.innerHTML = '<div class="muted small">No saved quizzes yet.</div>';
      return;
    }

    els.savedList.innerHTML = list
      .map((q) => {
        const scoreInfo = q.lastResult
          ? ` · Last: ${q.lastResult.score}/${q.lastResult.maxScore}`
          : '';
        return `
          <div class="saved-item">
            <div class="saved-item-meta">
              <strong>${escapeHtml(q.title)}</strong>
              <span>${q.questions.length} Qs · ${q.durationMinutes} min${escapeHtml(scoreInfo)}</span>
            </div>
            <div class="saved-item-actions">
              <button class="btn btn-sm btn-secondary" data-action="load-saved" data-id="${escapeHtml(q.id)}" type="button">Load</button>
              <button class="btn btn-sm btn-outline" data-action="delete-saved" data-id="${escapeHtml(q.id)}" type="button">Delete</button>
            </div>
          </div>
        `;
      })
      .join('');
  }

  async function saveCurrentQuiz(lastResult = null) {
    if (state.parsedQuestions.length === 0) return;
    const payload = {
      title: els.quizTitle.value.trim() || 'Mock Test',
      durationMinutes: Math.max(1, Number(els.timerMinutes.value) || 30),
      positiveMarks: Number(els.positiveMarks.value) || 0,
      negativeMarks: Number(els.negativeMarks.value) || 0,
      questions: state.parsedQuestions,
      lastResult,
    };

    try {
      const resp = await fetch('./api/quizzes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (resp.ok) {
        await loadSavedQuizzes();
        if (!lastResult) showToast('Quiz saved to local library.');
        return;
      }
    } catch (_err) {
      // fall back to localStorage on static hosting
    }

    const existing = readLocalQuizzes();
    const localEntry = {
      ...payload,
      id: `local-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };
    writeLocalQuizzes([localEntry, ...existing]);
    await loadSavedQuizzes();
    if (!lastResult) showToast('Quiz saved in browser storage.');
  }

  // ==================== EXAM ENGINE ====================
  function shuffleArray(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function startExamFromQuestions(questionsOverride) {
    const sourceQuestions = questionsOverride || state.parsedQuestions;
    if (!sourceQuestions || sourceQuestions.length === 0) {
      showToast('Please parse at least one valid question first.');
      return;
    }

    const durationMins = Math.max(1, Math.min(360, Number(els.timerMinutes.value) || 30));
    const posMarks = Math.max(0, Number(els.positiveMarks.value) || 0);
    const negMarks = Math.max(0, Number(els.negativeMarks.value) || 0);
    const title = els.quizTitle.value.trim() || 'Mock Test';
    const candidate = els.candidateName.value.trim() || 'Candidate';

    let prepared = sourceQuestions.map((q) => ({
      ...q,
      options: q.options.map((o) => ({ ...o })),
    }));
    if (els.shuffleQuestions.checked) {
      prepared = shuffleArray(prepared);
    }
    prepared = prepared.map((q, idx) => ({ ...q, examNumber: idx + 1 }));

    const totalSeconds = durationMins * 60;
    state.exam = {
      title,
      candidate,
      durationSeconds: totalSeconds,
      endTimeMs: Date.now() + totalSeconds * 1000,
      positiveMarks: posMarks,
      negativeMarks: negMarks,
      questions: prepared,
      currentIndex: 0,
      responses: prepared.map(() => ({
        selectedOption: null,
        status: 'not_visited',
      })),
    };

    // Mark Q1 as visited (not_answered) upon entry
    state.exam.responses[0].status = 'not_answered';

    els.examTitleDisplay.textContent = title;
    els.examCandidateDisplay.textContent = candidate;
    els.qPosBadge.textContent = `+${posMarks}`;
    els.qNegBadge.textContent = negMarks > 0 ? `-${negMarks}` : '0';

    renderSubjectBar();
    renderExamQuestion();
    renderPalette();
    startCountdownTimer();
    switchView('exam');
  }

  function startCountdownTimer() {
    clearInterval(state.timerInterval);
    function tick() {
      if (!state.exam) return;
      const remainingMs = state.exam.endTimeMs - Date.now();
      const remainingSec = Math.max(0, Math.ceil(remainingMs / 1000));
      els.examTimerDisplay.textContent = formatDurationHMS(remainingSec);

      els.examTimerBox.classList.remove('warning', 'critical');
      if (remainingSec <= 60) {
        els.examTimerBox.classList.add('critical');
      } else if (remainingSec <= 300) {
        els.examTimerBox.classList.add('warning');
      }

      if (remainingMs <= 0) {
        clearInterval(state.timerInterval);
        submitExam('Time expired (Auto-submitted)');
      }
    }
    tick();
    state.timerInterval = setInterval(tick, 500);
  }

  function renderSubjectBar() {
    const subjects = [];
    state.exam.questions.forEach((q, idx) => {
      const subj = q.subject || 'General';
      if (!subjects.some((s) => s.name === subj)) {
        subjects.push({ name: subj, firstIndex: idx });
      }
    });

    const currentSubject = state.exam.questions[state.exam.currentIndex].subject || 'General';
    els.subjectBar.innerHTML = subjects
      .map(
        (s) =>
          `<button type="button" class="subject-tab ${s.name === currentSubject ? 'active' : ''}" data-first-idx="${s.firstIndex}">${escapeHtml(s.name)}</button>`
      )
      .join('');
  }

  function visitQuestion(index) {
    if (!state.exam) return;
    if (index < 0 || index >= state.exam.questions.length) return;
    state.exam.currentIndex = index;
    const resp = state.exam.responses[index];
    if (resp.status === 'not_visited') {
      resp.status = 'not_answered';
    }
    renderSubjectBar();
    renderExamQuestion();
    renderPalette();
  }

  function renderExamQuestion() {
    const ex = state.exam;
    const q = ex.questions[ex.currentIndex];
    const resp = ex.responses[ex.currentIndex];

    els.qCurrentNumber.textContent = q.examNumber;
    els.qSubjectTag.textContent = q.subject || 'General';
    els.qPrompt.textContent = q.question;

    els.qOptions.innerHTML = q.options
      .map((opt) => {
        const checked = resp.selectedOption === opt.label;
        return `
          <label class="q-option-card ${checked ? 'selected' : ''}">
            <input type="radio" name="jee-option" value="${escapeHtml(opt.label)}" ${checked ? 'checked' : ''} />
            <span class="q-opt-label">(${escapeHtml(opt.label)})</span>
            <span class="q-opt-text">${escapeHtml(opt.text)}</span>
          </label>
        `;
      })
      .join('');

    els.btnPrev.disabled = ex.currentIndex === 0;
    const isLast = ex.currentIndex === ex.questions.length - 1;
    els.btnSaveNext.textContent = isLast ? 'Save Answer' : 'Save & Next »';
  }

  function getStatusClass(status) {
    switch (status) {
      case 'answered':
        return 'status-answered';
      case 'not_answered':
        return 'status-not-answered';
      case 'marked':
        return 'status-marked';
      case 'answered_marked':
        return 'status-answered-marked';
      default:
        return 'status-not-visited';
    }
  }

  function computeStatusCounts() {
    const counts = {
      answered: 0,
      not_answered: 0,
      not_visited: 0,
      marked: 0,
      answered_marked: 0,
    };
    state.exam.responses.forEach((r) => {
      counts[r.status] = (counts[r.status] || 0) + 1;
    });
    return counts;
  }

  function renderPalette() {
    const ex = state.exam;
    const counts = computeStatusCounts();

    els.countAnswered.textContent = counts.answered;
    els.countNotAnswered.textContent = counts.not_answered;
    els.countNotVisited.textContent = counts.not_visited;
    els.countMarked.textContent = counts.marked;
    els.countAnsweredMarked.textContent = counts.answered_marked;

    const totalAnswered = counts.answered + counts.answered_marked;
    els.paletteProgress.textContent = `${totalAnswered} / ${ex.questions.length} answered`;

    els.paletteGrid.innerHTML = ex.responses
      .map((r, idx) => {
        const cls = getStatusClass(r.status);
        const currentCls = idx === ex.currentIndex ? 'current' : '';
        return `<button type="button" class="palette-btn ${cls} ${currentCls}" data-q-idx="${idx}">${idx + 1}</button>`;
      })
      .join('');
  }

  function openSubmitConfirmation() {
    if (!state.exam) return;
    const counts = computeStatusCounts();
    els.mTotal.textContent = state.exam.questions.length;
    els.mAnswered.textContent = counts.answered;
    els.mAnsweredMarked.textContent = counts.answered_marked;
    els.mMarked.textContent = counts.marked;
    els.mNotAnswered.textContent = counts.not_answered;
    els.mNotVisited.textContent = counts.not_visited;
    els.submitModal.classList.remove('hidden');
  }

  function openQuestionPaperModal() {
    if (!state.exam) return;
    els.paperModalBody.innerHTML = state.exam.questions
      .map((q, idx) => {
        const resp = state.exam.responses[idx];
        return `
          <div class="paper-q-item" data-jump-idx="${idx}">
            <div class="preview-item-top">
              <strong>Q${idx + 1} (${escapeHtml(q.subject || 'General')})</strong>
              <span class="small muted">${resp.selectedOption ? `Selected: (${escapeHtml(resp.selectedOption)})` : 'Not answered'}</span>
            </div>
            <div class="preview-q-text">${escapeHtml(q.question)}</div>
          </div>
        `;
      })
      .join('');
    els.paperModal.classList.remove('hidden');
  }

  function submitExam(reason = 'Submitted manually') {
    if (!state.exam) return;
    clearInterval(state.timerInterval);
    els.submitModal.classList.add('hidden');
    els.paperModal.classList.add('hidden');

    const ex = state.exam;
    const remainingSec = Math.max(0, Math.round((ex.endTimeMs - Date.now()) / 1000));
    const timeTakenSec = Math.max(0, ex.durationSeconds - remainingSec);

    let correct = 0;
    let incorrect = 0;
    let unattempted = 0;
    let score = 0;
    const subjectMap = new Map();

    const details = ex.questions.map((q, idx) => {
      const resp = ex.responses[idx];
      const chosen = resp.selectedOption;
      const subj = q.subject || 'General';
      if (!subjectMap.has(subj)) {
        subjectMap.set(subj, { subject: subj, total: 0, correct: 0, incorrect: 0, unattempted: 0, score: 0 });
      }
      const sEntry = subjectMap.get(subj);
      sEntry.total += 1;

      let outcome = 'unattempted';
      let marksAwarded = 0;

      if (!chosen) {
        unattempted += 1;
        sEntry.unattempted += 1;
      } else if (q.correctOption && chosen === q.correctOption) {
        outcome = 'correct';
        correct += 1;
        marksAwarded = ex.positiveMarks;
        score += marksAwarded;
        sEntry.correct += 1;
        sEntry.score += marksAwarded;
      } else if (q.correctOption) {
        outcome = 'incorrect';
        incorrect += 1;
        marksAwarded = -ex.negativeMarks;
        score += marksAwarded;
        sEntry.incorrect += 1;
        sEntry.score += marksAwarded;
      } else {
        // No answer key was set for this question
        outcome = 'ungraded';
      }

      return {
        question: q,
        chosen,
        status: resp.status,
        outcome,
        marksAwarded,
      };
    });

    const maxScore = ex.questions.length * ex.positiveMarks;
    const attempted = correct + incorrect;
    const accuracy = attempted > 0 ? Math.round((correct / attempted) * 100) : 0;

    state.lastResult = {
      title: ex.title,
      candidate: ex.candidate,
      reason,
      score,
      maxScore,
      correct,
      incorrect,
      unattempted,
      accuracy,
      timeTakenSec,
      subjectSummary: [...subjectMap.values()],
      details,
    };

    renderResultView();
    switchView('result');
    saveCurrentQuiz({ score, maxScore, accuracy, submittedAt: new Date().toISOString() });
  }

  // ==================== RESULT VIEW ====================
  function renderResultView() {
    const res = state.lastResult;
    if (!res) return;

    els.resultTitle.textContent = `${res.title} — Scorecard`;
    els.resultSubtitle.textContent = `Candidate: ${res.candidate}`;
    els.resTotalScore.textContent = `${res.score} / ${res.maxScore}`;
    els.resSubmitReason.textContent = res.reason;
    els.resAccuracy.textContent = `${res.accuracy}%`;
    els.resCorrect.textContent = res.correct;
    els.resIncorrect.textContent = res.incorrect;
    els.resUnattempted.textContent = res.unattempted;
    els.resTimeTaken.textContent = formatDurationHMS(res.timeTakenSec);

    if (res.subjectSummary.length > 1) {
      els.subjectSummaryCard.classList.remove('hidden');
      els.subjectSummaryBody.innerHTML = res.subjectSummary
        .map(
          (s) => `
          <tr>
            <td><strong>${escapeHtml(s.subject)}</strong></td>
            <td>${s.total}</td>
            <td>${s.correct}</td>
            <td>${s.incorrect}</td>
            <td>${s.unattempted}</td>
            <td><strong>${s.score}</strong></td>
          </tr>
        `
        )
        .join('');
    } else {
      els.subjectSummaryCard.classList.add('hidden');
    }

    state.activeReviewFilter = 'all';
    els.reviewFilters.querySelectorAll('.pill-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.filter === 'all');
    });
    renderReviewList();
  }

  function renderReviewList() {
    const res = state.lastResult;
    if (!res) return;

    const filtered = res.details.filter((item) => {
      switch (state.activeReviewFilter) {
        case 'correct':
          return item.outcome === 'correct';
        case 'incorrect':
          return item.outcome === 'incorrect';
        case 'unattempted':
          return item.outcome === 'unattempted';
        case 'marked':
          return item.status === 'marked' || item.status === 'answered_marked';
        default:
          return true;
      }
    });

    if (filtered.length === 0) {
      els.reviewList.innerHTML = '<div class="empty-preview">No questions match this filter.</div>';
      return;
    }

    els.reviewList.innerHTML = filtered
      .map((item) => {
        const q = item.question;
        const cardClass =
          item.outcome === 'correct'
            ? 'is-correct'
            : item.outcome === 'incorrect'
              ? 'is-incorrect'
              : 'is-unattempted';
        const marksLabel =
          item.marksAwarded > 0
            ? `+${item.marksAwarded}`
            : item.marksAwarded < 0
              ? `${item.marksAwarded}`
              : '0';
        const optsHtml = q.options
          .map((opt) => {
            const isCorrect = q.correctOption === opt.label;
            const isChosenWrong = item.chosen === opt.label && !isCorrect && q.correctOption;
            const cls = isCorrect ? 'opt-correct' : isChosenWrong ? 'opt-wrong' : '';
            const tag = isCorrect ? ' ✓' : item.chosen === opt.label ? ' (Your Answer)' : '';
            return `<div class="review-opt ${cls}"><strong>(${escapeHtml(opt.label)})</strong> ${escapeHtml(opt.text)}${tag}</div>`;
          })
          .join('');

        return `
          <div class="review-card ${cardClass}">
            <div class="review-card-top">
              <strong>Question ${q.examNumber} · ${escapeHtml(q.subject || 'General')}</strong>
              <span>
                Your Choice: <strong>${item.chosen ? `(${escapeHtml(item.chosen)})` : 'None'}</strong> |
                Correct: <strong>${q.correctOption ? `(${escapeHtml(q.correctOption)})` : 'Not set'}</strong> |
                Marks: <strong>${marksLabel}</strong>
              </span>
            </div>
            <div class="preview-q-text">${escapeHtml(q.question)}</div>
            <div class="review-options">${optsHtml}</div>
            ${
              q.explanation
                ? `<div class="review-explanation"><strong>Explanation:</strong> ${escapeHtml(q.explanation)}</div>`
                : ''
            }
          </div>
        `;
      })
      .join('');
  }

  // ==================== EVENT LISTENERS ====================
  function bindEvents() {
    els.timerMinutes.addEventListener('input', updateTimerPreview);
    els.presetPills.forEach((btn) => {
      btn.addEventListener('click', () => {
        els.timerMinutes.value = btn.dataset.minutes;
        updateTimerPreview();
      });
    });

    els.copyPromptBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(CHATGPT_PROMPT_TEMPLATE);
        showToast('ChatGPT prompt copied to clipboard!');
      } catch (_err) {
        els.rawInput.value = CHATGPT_PROMPT_TEMPLATE;
        showToast('Prompt placed in input box.');
      }
    });

    els.loadSampleBtn.addEventListener('click', async () => {
      let data = FALLBACK_SAMPLE_DATA;
      try {
        const resp = await fetch('./api/sample');
        if (resp.ok) {
          data = await resp.json();
        }
      } catch (_err) {
        // use built-in fallback on static hosting
      }
      els.quizTitle.value = data.title || 'Mock Test (Sample)';
      els.timerMinutes.value = data.durationMinutes || 15;
      updateTimerPreview();
      els.rawInput.value = data.rawText || '';
      await runParse(els.rawInput.value);
      showToast('Loaded sample mock test!');
    });

    els.clearInputBtn.addEventListener('click', () => {
      els.rawInput.value = '';
      runParse('');
    });

    els.parseBtn.addEventListener('click', () => runParse());

    let pasteTimer;
    els.rawInput.addEventListener('input', () => {
      clearTimeout(pasteTimer);
      pasteTimer = setTimeout(() => runParse(), 350);
    });

    els.fileInput.addEventListener('change', (e) => {
      handleFile(e.target.files[0]);
      e.target.value = '';
    });

    ['dragenter', 'dragover'].forEach((evName) => {
      els.dropZone.addEventListener(evName, (e) => {
        e.preventDefault();
        els.dropZone.classList.add('drag-over');
      });
    });

    ['dragleave', 'drop'].forEach((evName) => {
      els.dropZone.addEventListener(evName, (e) => {
        e.preventDefault();
        els.dropZone.classList.remove('drag-over');
      });
    });

    els.dropZone.addEventListener('drop', (e) => {
      const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      handleFile(file);
    });

    // Click answer chip in preview to set/fix correct answer
    els.previewList.addEventListener('click', (e) => {
      const btn = e.target.closest('.ans-chip');
      if (!btn) return;
      const idx = Number(btn.dataset.qIndex);
      const opt = btn.dataset.opt;
      if (state.parsedQuestions[idx]) {
        state.parsedQuestions[idx].correctOption = opt;
        state.warnings = state.parsedQuestions
          .filter((q) => !q.correctOption)
          .map((q) => `Question ${q.id} does not have a detected correct answer yet.`);
        renderPreview();
      }
    });

    els.savedList.addEventListener('click', async (e) => {
      const btn = e.target.closest('button[data-action]');
      if (!btn) return;
      const id = btn.dataset.id;
      const action = btn.dataset.action;

      if (action === 'load-saved') {
        const found = state.savedQuizzes.find((q) => q.id === id);
        if (!found) return;
        state.parsedQuestions = found.questions.map((q) => ({ ...q }));
        state.warnings = [];
        els.quizTitle.value = found.title;
        els.timerMinutes.value = found.durationMinutes;
        els.positiveMarks.value = found.positiveMarks;
        els.negativeMarks.value = found.negativeMarks;
        updateTimerPreview();
        renderPreview();
        showToast(`Loaded "${found.title}"`);
      } else if (action === 'delete-saved') {
        let deletedOnServer = false;
        try {
          const resp = await fetch(`./api/quizzes/${encodeURIComponent(id)}`, { method: 'DELETE' });
          deletedOnServer = resp.ok;
        } catch (_err) {
          deletedOnServer = false;
        }
        if (!deletedOnServer) {
          writeLocalQuizzes(readLocalQuizzes().filter((q) => q.id !== id));
        }
        await loadSavedQuizzes();
        showToast('Saved quiz removed.');
      }
    });

    els.saveQuizBtn.addEventListener('click', () => saveCurrentQuiz(null));
    els.startExamBtn.addEventListener('click', () => startExamFromQuestions());

    // Exam interactions
    els.qOptions.addEventListener('change', (e) => {
      if (!state.exam || e.target.name !== 'jee-option') return;
      const idx = state.exam.currentIndex;
      const resp = state.exam.responses[idx];
      resp.selectedOption = e.target.value;
      resp.status = resp.status === 'marked' || resp.status === 'answered_marked'
        ? 'answered_marked'
        : 'answered';
      renderExamQuestion();
      renderPalette();
    });

    els.btnPrev.addEventListener('click', () => {
      if (!state.exam) return;
      visitQuestion(state.exam.currentIndex - 1);
    });

    els.btnClear.addEventListener('click', () => {
      if (!state.exam) return;
      const resp = state.exam.responses[state.exam.currentIndex];
      resp.selectedOption = null;
      resp.status = 'not_answered';
      renderExamQuestion();
      renderPalette();
    });

    els.btnMarkReview.addEventListener('click', () => {
      if (!state.exam) return;
      const idx = state.exam.currentIndex;
      const resp = state.exam.responses[idx];
      resp.status = resp.selectedOption ? 'answered_marked' : 'marked';
      const next = idx + 1 < state.exam.questions.length ? idx + 1 : 0;
      visitQuestion(next);
    });

    els.btnSaveNext.addEventListener('click', () => {
      if (!state.exam) return;
      const idx = state.exam.currentIndex;
      const resp = state.exam.responses[idx];
      resp.status = resp.selectedOption ? 'answered' : 'not_answered';
      if (idx + 1 < state.exam.questions.length) {
        visitQuestion(idx + 1);
      } else {
        renderPalette();
        showToast('Reached the last question.');
      }
    });

    els.paletteGrid.addEventListener('click', (e) => {
      const btn = e.target.closest('.palette-btn');
      if (!btn) return;
      visitQuestion(Number(btn.dataset.qIdx));
    });

    els.subjectBar.addEventListener('click', (e) => {
      const tab = e.target.closest('.subject-tab');
      if (!tab) return;
      visitQuestion(Number(tab.dataset.firstIdx));
    });

    els.examSubmitTopBtn.addEventListener('click', openSubmitConfirmation);
    els.examSubmitSideBtn.addEventListener('click', openSubmitConfirmation);
    els.cancelSubmitBtn.addEventListener('click', () => els.submitModal.classList.add('hidden'));
    els.confirmSubmitBtn.addEventListener('click', () => submitExam('Submitted manually'));

    els.openPaperBtn.addEventListener('click', openQuestionPaperModal);
    els.closePaperBtn.addEventListener('click', () => els.paperModal.classList.add('hidden'));
    els.paperModalBody.addEventListener('click', (e) => {
      const item = e.target.closest('.paper-q-item');
      if (!item) return;
      els.paperModal.classList.add('hidden');
      visitQuestion(Number(item.dataset.jumpIdx));
    });

    // Result interactions
    els.reviewFilters.addEventListener('click', (e) => {
      const btn = e.target.closest('.pill-btn');
      if (!btn) return;
      state.activeReviewFilter = btn.dataset.filter;
      els.reviewFilters.querySelectorAll('.pill-btn').forEach((b) => {
        b.classList.toggle('active', b === btn);
      });
      renderReviewList();
    });

    els.retakeBtn.addEventListener('click', () => {
      if (state.exam && state.exam.questions) {
        startExamFromQuestions(state.exam.questions);
      } else {
        startExamFromQuestions();
      }
    });

    els.newQuizBtn.addEventListener('click', () => {
      switchView('setup');
    });
  }

  // Init
  updateTimerPreview();
  bindEvents();
  loadSavedQuizzes();
})();
