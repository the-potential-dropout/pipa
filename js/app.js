// pipa · 改良简谱 — Main Application Controller
import {
  KEY_SIGNATURES,
  TIME_SIGNATURES,
  PIPA_TECHNIQUES,
  DYNAMICS,
  HAIRPINS,
  TEMPO_MARKS,
  EXPRESSION_MARKS,
  getTimeSignature,
  decomposeDuration,
  createNote,
  makeId,
  roundBeat,
  measureBeatSum,
  reflowNotesIntoMeasures,
  exportScoreToText,
  parseTextJianpu,
} from './theory.js';
import { AudioEngine } from './audio.js';
import { MicTranscriber } from './pitch.js';
import {
  createJasmineFlower,
  createBlankScore,
  SAMPLE_TEMPLATES,
} from './samples.js';
import { t } from './i18n.js';

const STORAGE_KEY_SCORES = 'pipa_jianpu_scores_v1';
const STORAGE_KEY_ACTIVE = 'pipa_jianpu_active_v1';
const STORAGE_KEY_PREFS  = 'pipa_jianpu_prefs_v1';

const clone = obj => JSON.parse(JSON.stringify(obj));

// ---------------------------------------------------------------------------
// Application State (defaults to Chinese 'zh')
// ---------------------------------------------------------------------------
const state = {
  lang: 'zh',
  scores: [],
  score: null,
  selectedNoteId: null,
  playingNoteId: null,
  inputMode: 'edit',      // 'edit' | 'insert'
  insertDuration: 1,
  soundPreview: true,
  showExpr: true,
  showTech: true,
  showLyrics: true,
  showMeasureNums: true,
  theme: 'paper',
  history: [],
  future: [],
  pendingLiveNote: null,
  micActive: false,
  saveTimer: null,
};

const audio = new AudioEngine();
const mic = new MicTranscriber({
  onStateChange: handleMicStateChange,
  onLivePitch: handleLivePitch,
  onPendingNote: handlePendingNote,
  onNoteDetected: handleMicNoteDetected,
});

// ---------------------------------------------------------------------------
// DOM References
// ---------------------------------------------------------------------------
const $ = id => document.getElementById(id);
const els = {
  brandSubLabel: $('brandSubLabel'),
  btnScores: $('btnScores'),
  btnLibrary: $('btnLibrary'),
  btnLibraryLabel: $('btnLibraryLabel'),
  btnMic: $('btnMic'),
  btnMicLabel: $('btnMicLabel'),
  btnMicStopInline: $('btnMicStopInline'),
  btnPlay: $('btnPlay'),
  btnPlayLabel: $('btnPlayLabel'),
  playIcon: $('playIcon'),
  stopIcon: $('stopIcon'),
  bpmStepper: $('bpmStepper'),
  btnBpmDown: $('btnBpmDown'),
  btnBpmUp: $('btnBpmUp'),
  inputBpm: $('inputBpm'),
  btnMetronome: $('btnMetronome'),
  btnLoop: $('btnLoop'),
  btnShare: $('btnShare'),
  btnShareLabel: $('btnShareLabel'),
  btnLang: $('btnLang'),
  btnShortcuts: $('btnShortcuts'),
  btnTheme: $('btnTheme'),
  themeIconSun: $('themeIconSun'),
  themeIconMoon: $('themeIconMoon'),

  micDeck: $('micDeck'),
  liveJianpuDisplay: $('liveJianpuDisplay'),
  liveNoteName: $('liveNoteName'),
  liveFreq: $('liveFreq'),
  liveCents: $('liveCents'),
  tunerNeedle: $('tunerNeedle'),
  waveCanvas: $('waveCanvas'),
  micStatusText: $('micStatusText'),
  lblMicMode: $('lblMicMode'),
  btnModeTranscribe: $('btnModeTranscribe'),
  btnModeTuner: $('btnModeTuner'),
  lblMicGrid: $('lblMicGrid'),
  selGrid: $('selGrid'),
  optGrid16: $('optGrid16'),
  optGrid8: $('optGrid8'),
  optGrid4: $('optGrid4'),
  lblMicSens: $('lblMicSens'),
  rangeSens: $('rangeSens'),
  chkAutoRests: $('chkAutoRests'),
  lblAutoRests: $('lblAutoRests'),

  chipKey: $('chipKey'),
  chipTimeSig: $('chipTimeSig'),
  chipOctave: $('chipOctave'),
  chipInstrument: $('chipInstrument'),
  selKey: $('selKey'),
  selTimeSig: $('selTimeSig'),
  selOctaveShift: $('selOctaveShift'),
  optOctLow: $('optOctLow'),
  optOctStd: $('optOctStd'),
  optOctHigh: $('optOctHigh'),
  selInstrument: $('selInstrument'),
  optInstPipa: $('optInstPipa'),
  optInstPiano: $('optInstPiano'),
  optInstSine: $('optInstSine'),
  btnToggleExpr: $('btnToggleExpr'),
  btnToggleTech: $('btnToggleTech'),
  btnToggleLyrics: $('btnToggleLyrics'),
  btnToggleMeasureNums: $('btnToggleMeasureNums'),
  btnReflow: $('btnReflow'),
  btnNewBlank: $('btnNewBlank'),

  sheetPaper: $('sheetPaper'),
  sheetSealMark: $('sheetSealMark'),
  scoreTitle: $('scoreTitle'),
  scoreSubtitle: $('scoreSubtitle'),
  scoreComposer: $('scoreComposer'),
  sheetMetaKey: $('sheetMetaKey'),
  sheetMetaTs: $('sheetMetaTs'),
  sheetMetaTempo: $('sheetMetaTempo'),
  scoreCanvas: $('scoreCanvas'),
  scoreStats: $('scoreStats'),
  saveStatus: $('saveStatus'),
  footerHint: $('footerHint'),

  btnInputMode: $('btnInputMode'),
  inputModeLabel: $('inputModeLabel'),
  btnSoundPreview: $('btnSoundPreview'),
  btnOctDown: $('btnOctDown'),
  btnOctUp: $('btnOctUp'),
  btnSharp: $('btnSharp'),
  btnFlat: $('btnFlat'),
  btnDur4: $('btnDur4'),
  btnDur2: $('btnDur2'),
  btnDur1: $('btnDur1'),
  btnDur05: $('btnDur05'),
  btnDur025: $('btnDur025'),
  btnDot: $('btnDot'),
  btnTie: $('btnTie'),
  btnExprMenu: $('btnExprMenu'),
  btnExprLabel: $('btnExprLabel'),
  selTech: $('selTech'),
  btnInsertAfter: $('btnInsertAfter'),
  btnDeleteNote: $('btnDeleteNote'),
  btnAddMeasure: $('btnAddMeasure'),
  btnMeasureMenu: $('btnMeasureMenu'),
  btnUndo: $('btnUndo'),
  btnRedo: $('btnRedo'),

  exprPopover: $('exprPopover'),
  exprPopoverTitle: $('exprPopoverTitle'),
  btnClearExpr: $('btnClearExpr'),
  lblExprDynamics: $('lblExprDynamics'),
  exprDynGrid: $('exprDynGrid'),
  lblExprHairpins: $('lblExprHairpins'),
  exprHairpinRow: $('exprHairpinRow'),
  lblExprTempos: $('lblExprTempos'),
  exprTempoRow: $('exprTempoRow'),
  lblExprMoods: $('lblExprMoods'),
  exprMoodRow: $('exprMoodRow'),
  lblExprCustom: $('lblExprCustom'),
  inputCustomExpr: $('inputCustomExpr'),
  btnApplyCustomExpr: $('btnApplyCustomExpr'),

  measurePopover: $('measurePopover'),
  popoverMeasureTitle: $('popoverMeasureTitle'),
  lblRepeatStart: $('lblRepeatStart'),
  lblRepeatEnd: $('lblRepeatEnd'),
  lblLineBreak: $('lblLineBreak'),
  lblInsertMeasure: $('lblInsertMeasure'),
  lblDeleteMeasure: $('lblDeleteMeasure'),
  btnToggleRepeatStart: $('btnToggleRepeatStart'),
  btnToggleRepeatEnd: $('btnToggleRepeatEnd'),
  btnToggleLineBreak: $('btnToggleLineBreak'),
  btnInsertMeasureAfter: $('btnInsertMeasureAfter'),
  btnDeleteMeasure: $('btnDeleteMeasure'),

  drawerBackdrop: $('drawerBackdrop'),
  libraryDrawer: $('libraryDrawer'),
  libTitle: $('libTitle'),
  libSub: $('libSub'),
  libSavedLabel: $('libSavedLabel'),
  libTemplatesLabel: $('libTemplatesLabel'),
  btnCloseLibrary: $('btnCloseLibrary'),
  savedScoresList: $('savedScoresList'),
  templateList: $('templateList'),

  exportModal: $('exportModal'),
  exportModalTitle: $('exportModalTitle'),
  btnCloseExport: $('btnCloseExport'),
  btnPrintPdf: $('btnPrintPdf'),
  btnCopyText: $('btnCopyText'),
  btnDownloadJson: $('btnDownloadJson'),
  lblLoadJson: $('lblLoadJson'),
  inputLoadJson: $('inputLoadJson'),
  lblTxtJianpu: $('lblTxtJianpu'),
  txtJianpu: $('txtJianpu'),
  txtJianpuHint: $('txtJianpuHint'),
  btnParseText: $('btnParseText'),

  shortcutsModal: $('shortcutsModal'),
  shortcutsTitle: $('shortcutsTitle'),
  shortcutsGrid: $('shortcutsGrid'),
  btnCloseShortcuts: $('btnCloseShortcuts'),

  toastStack: $('toastStack'),
};

const waveCtx = els.waveCanvas.getContext('2d');
const tr = (key, vars) => t(state.lang, key, vars);

// ---------------------------------------------------------------------------
// Initialization
// ---------------------------------------------------------------------------
function init() {
  populateStaticSelects();
  loadPrefs();
  loadScores();
  bindEvents();
  applyLanguage();
  syncHeaderControls();
  renderScore();
  syncDockState();
  drawFlatWave();
}

function populateStaticSelects() {
  els.selKey.innerHTML = KEY_SIGNATURES
    .map(k => `<option value="${k.label}">${k.label}</option>`)
    .join('');

  els.selTimeSig.innerHTML = TIME_SIGNATURES
    .map(ts => `<option value="${ts.label}">${ts.label}</option>`)
    .join('');
}

function populateLocalizedTechSelect() {
  const current = els.selTech.value;
  els.selTech.innerHTML = PIPA_TECHNIQUES
    .map(item => {
      const label = state.lang === 'zh' ? item.zh : item.en;
      return `<option value="${item.id}">${item.symbol ? `${item.symbol} ` : ''}${label}</option>`;
    })
    .join('');
  els.selTech.value = current || '';
}

function renderExpressionPopoverOptions() {
  const note = getSelectedNote();
  const isZh = state.lang === 'zh';

  // Dynamics grid
  els.exprDynGrid.innerHTML = '';
  DYNAMICS.forEach(d => {
    const btn = document.createElement('button');
    btn.className = 'expr-dyn-btn' + (note?.dyn === d.id ? ' active' : '');
    btn.textContent = d.symbol;
    btn.title = isZh ? `${d.zh} (${d.en})` : `${d.en} (${d.zh})`;
    btn.addEventListener('click', () => toggleNoteField('dyn', d.id));
    els.exprDynGrid.appendChild(btn);
  });

  // Hairpins & gradual tempo changes
  els.exprHairpinRow.innerHTML = '';
  HAIRPINS.forEach(h => {
    const btn = document.createElement('button');
    btn.className = 'expr-chip' + (note?.hairpin === h.id ? ' active' : '');
    const sub = isZh ? h.zh : h.en;
    if (h.id === 'cresc' || h.id === 'dim') {
      const pathD = h.id === 'cresc' ? 'M 2 6 L 26 2 M 2 6 L 26 10' : 'M 2 2 L 26 6 M 2 10 L 26 6';
      btn.innerHTML = `<svg width="28" height="12" viewBox="0 0 28 12" aria-hidden="true"><path d="${pathD}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg><span class="expr-chip-sub">${escapeHtml(sub)}</span>`;
    } else {
      btn.innerHTML = `<span class="expr-chip-sym">${escapeHtml(h.label)}</span><span class="expr-chip-sub">${escapeHtml(sub)}</span>`;
    }
    btn.title = isZh ? `${h.label} · ${h.zh}` : `${h.label} · ${h.en}`;
    btn.addEventListener('click', () => toggleNoteField('hairpin', h.id));
    els.exprHairpinRow.appendChild(btn);
  });

  // Tempo markings (Allegro, Andante, Adagio, ...)
  els.exprTempoRow.innerHTML = '';
  TEMPO_MARKS.forEach(tm => {
    const btn = document.createElement('button');
    const active = note?.expr && note.expr.toLowerCase() === tm.text.toLowerCase();
    btn.className = 'expr-chip' + (active ? ' active' : '');
    const sub = isZh ? tm.zh : (tm.bpm ? `♩≈${tm.bpm}` : tm.en);
    btn.innerHTML = `<span class="expr-chip-sym">${escapeHtml(tm.text)}</span><span class="expr-chip-sub">${escapeHtml(sub)}</span>`;
    btn.title = tm.bpm
      ? (isZh ? `${tm.zh}（建议速度 ♩=${tm.bpm}）` : `${tm.en} (suggested ♩=${tm.bpm})`)
      : (isZh ? tm.zh : tm.en);
    btn.addEventListener('click', () => {
      setNoteExpr(tm.text);
      if (tm.bpm && state.score.measures[0]?.notes[0]?.id === note?.id) {
        setBpm(tm.bpm);
      }
    });
    els.exprTempoRow.appendChild(btn);
  });

  // Emotion / character marks
  els.exprMoodRow.innerHTML = '';
  EXPRESSION_MARKS.forEach(em => {
    const btn = document.createElement('button');
    const active = note?.expr && note.expr.toLowerCase() === em.text.toLowerCase();
    btn.className = 'expr-chip' + (active ? ' active' : '');
    const sub = isZh ? em.zh : em.en;
    btn.innerHTML = `<span class="expr-chip-sym">${escapeHtml(em.text)}</span><span class="expr-chip-sub">${escapeHtml(sub)}</span>`;
    btn.addEventListener('click', () => setNoteExpr(em.text));
    els.exprMoodRow.appendChild(btn);
  });

  els.inputCustomExpr.value = note?.expr || '';
}

function renderShortcutsList() {
  const list = tr('sc');
  els.shortcutsGrid.innerHTML = list
    .map(([keys, desc]) => {
      const kHtml = keys.split(' ').map(k => (k === '/' ? ' / ' : `<kbd>${escapeHtml(k)}</kbd>`)).join(' ');
      return `<div class="sc-row"><div>${kHtml}</div><span>${escapeHtml(desc)}</span></div>`;
    })
    .join('');
}

function applyLanguage() {
  document.documentElement.lang = state.lang === 'zh' ? 'zh-CN' : 'en';
  document.title = tr('pageTitle');

  els.brandSubLabel.textContent = tr('brandSub');
  els.btnScores.title = tr('scoresTooltip');
  els.btnMic.title = tr('micTooltip');
  els.btnMicLabel.textContent = state.micActive ? tr('listening') : tr('listen');
  els.btnPlay.title = tr('playTooltip');
  els.btnPlayLabel.textContent = audio.isPlaying ? tr('stop') : tr('play');
  els.bpmStepper.title = tr('bpmTooltip');
  els.btnBpmDown.setAttribute('aria-label', tr('bpmDec'));
  els.btnBpmUp.setAttribute('aria-label', tr('bpmInc'));
  els.btnMetronome.title = tr('metronomeTooltip');
  els.btnLoop.title = tr('loopTooltip');
  els.btnLibrary.title = tr('scoresTooltip');
  els.btnLibraryLabel.textContent = tr('scores');
  els.btnShare.title = tr('exportTooltip');
  els.btnShareLabel.textContent = tr('export');
  els.btnLang.textContent = tr('langToggle');
  els.btnLang.title = tr('langTooltip');
  els.btnShortcuts.title = tr('shortcutsTooltip');
  els.btnTheme.title = tr('themeTooltip');

  // Mic deck
  els.lblMicMode.textContent = tr('micModeLabel');
  els.btnModeTranscribe.textContent = tr('micModeTranscribe');
  els.btnModeTuner.textContent = tr('micModeTuner');
  els.lblMicGrid.textContent = tr('micGridLabel');
  els.optGrid16.textContent = tr('micGrid16');
  els.optGrid8.textContent = tr('micGrid8');
  els.optGrid4.textContent = tr('micGrid4');
  els.lblMicSens.textContent = tr('micSensLabel');
  els.lblAutoRests.textContent = tr('micAutoRests');
  els.btnMicStopInline.textContent = tr('micStop');
  if (!state.micActive) {
    els.liveNoteName.textContent = tr('micWaiting');
    els.micStatusText.innerHTML = tr('micDefaultPrompt', { key: state.score?.key || 'D' });
  } else {
    els.micStatusText.innerHTML = mic.mode === 'tuner'
      ? tr('micTunerPrompt', { key: state.score?.key || 'D' })
      : tr('micDefaultPrompt', { key: state.score?.key || 'D' });
  }

  // Sheet toolbar
  els.chipKey.title = tr('keyTooltip');
  els.chipTimeSig.title = tr('tsTooltip');
  els.chipOctave.title = tr('octTooltip');
  els.optOctLow.textContent = tr('octLow');
  els.optOctStd.textContent = tr('octStd');
  els.optOctHigh.textContent = tr('octHigh');
  els.chipInstrument.title = tr('instTooltip');
  els.optInstPipa.textContent = tr('instPipa');
  els.optInstPiano.textContent = tr('instPiano');
  els.optInstSine.textContent = tr('instSine');
  els.btnToggleExpr.textContent = tr('chipExpr');
  els.btnToggleExpr.title = tr('chipExprTip');
  els.btnToggleTech.textContent = tr('chipTech');
  els.btnToggleTech.title = tr('chipTechTip');
  els.btnToggleLyrics.textContent = tr('chipLyrics');
  els.btnToggleLyrics.title = tr('chipLyricsTip');
  els.btnToggleMeasureNums.textContent = tr('chipBarNum');
  els.btnToggleMeasureNums.title = tr('chipBarNumTip');
  els.btnReflow.textContent = tr('chipReflow');
  els.btnReflow.title = tr('chipReflowTip');
  els.btnNewBlank.textContent = tr('chipNew');
  els.btnNewBlank.title = tr('chipNewTip');

  // Sheet placeholders & footer
  els.sheetSealMark.textContent = tr('sealChar');
  els.scoreTitle.setAttribute('data-placeholder', tr('phTitle'));
  els.scoreSubtitle.setAttribute('data-placeholder', tr('phSubtitle'));
  els.scoreComposer.setAttribute('data-placeholder', tr('phComposer'));
  els.saveStatus.textContent = tr('savedLocal');
  els.footerHint.innerHTML = tr('footerHint');

  // Dock
  els.btnInputMode.title = tr('modeTip');
  els.inputModeLabel.textContent = state.inputMode === 'insert' ? tr('modeInsert') : tr('modeEdit');
  els.btnSoundPreview.title = tr('soundTip');
  document.querySelector('.rest-btn').title = tr('restTitle');
  els.btnOctDown.title = tr('octDownTip');
  els.btnOctUp.title = tr('octUpTip');
  els.btnSharp.title = tr('sharpTip');
  els.btnFlat.title = tr('flatTip');
  els.btnDur4.title = tr('durWhole');
  els.btnDur2.title = tr('durHalf');
  els.btnDur1.title = tr('durQuarter');
  els.btnDur05.title = tr('durEighth');
  els.btnDur025.title = tr('durSixteenth');
  els.btnDot.title = tr('dotTip');
  els.btnTie.title = tr('tieTip');
  els.btnExprLabel.textContent = tr('exprBtnLabel');
  els.btnExprMenu.title = tr('exprBtnTip');
  els.selTech.title = tr('techTip');
  populateLocalizedTechSelect();
  els.btnInsertAfter.title = tr('insertAfterTip');
  els.btnDeleteNote.title = tr('deleteNoteTip');
  els.btnAddMeasure.textContent = tr('addBarLabel');
  els.btnAddMeasure.title = tr('addBarTip');
  els.btnMeasureMenu.textContent = tr('barMenuLabel');
  els.btnMeasureMenu.title = tr('barMenuTip');
  els.btnUndo.title = tr('undoTip');
  els.btnRedo.title = tr('redoTip');

  // Expression popover labels
  els.exprPopoverTitle.textContent = tr('exprPopoverTitle');
  els.btnClearExpr.textContent = tr('exprClearNote');
  els.lblExprDynamics.textContent = tr('exprDynamics');
  els.lblExprHairpins.textContent = tr('exprHairpins');
  els.lblExprTempos.textContent = tr('exprTempos');
  els.lblExprMoods.textContent = tr('exprMoods');
  els.lblExprCustom.textContent = tr('exprCustomLabel');
  els.inputCustomExpr.placeholder = tr('exprCustomPlaceholder');
  els.btnApplyCustomExpr.textContent = tr('exprCustomApply');

  // Measure popover
  els.lblRepeatStart.textContent = tr('mRepeatStart');
  els.lblRepeatEnd.textContent = tr('mRepeatEnd');
  els.lblLineBreak.textContent = tr('mLineBreak');
  els.lblInsertMeasure.textContent = tr('mInsertAfter');
  els.lblDeleteMeasure.textContent = tr('mDelete');

  // Library drawer
  els.libTitle.textContent = tr('libTitle');
  els.libSub.textContent = tr('libSub');
  els.libSavedLabel.textContent = tr('libSaved');
  els.libTemplatesLabel.textContent = tr('libTemplates');

  // Export modal
  els.exportModalTitle.textContent = tr('exportTitle');
  els.btnPrintPdf.textContent = tr('btnPrint');
  els.btnCopyText.textContent = tr('btnCopyText');
  els.btnDownloadJson.textContent = tr('btnDownloadJson');
  els.lblLoadJson.textContent = tr('btnLoadJson');
  els.lblTxtJianpu.textContent = tr('txtLabel');
  els.btnParseText.textContent = tr('btnParseText');
  els.txtJianpuHint.innerHTML = tr('txtHint');

  // Shortcuts modal
  els.shortcutsTitle.textContent = tr('shortcutsTitle');
  renderShortcutsList();
  renderExpressionPopoverOptions();
  if (!els.libraryDrawer.classList.contains('hidden')) renderLibraryLists();
}

function loadPrefs() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_PREFS);
    if (!raw) return;
    const p = JSON.parse(raw);
    if (p.lang === 'zh' || p.lang === 'en') state.lang = p.lang;
    if (p.theme === 'ink' || p.theme === 'paper') state.theme = p.theme;
    if (typeof p.showExpr === 'boolean') state.showExpr = p.showExpr;
    if (typeof p.showTech === 'boolean') state.showTech = p.showTech;
    if (typeof p.showLyrics === 'boolean') state.showLyrics = p.showLyrics;
    if (typeof p.showMeasureNums === 'boolean') state.showMeasureNums = p.showMeasureNums;
    if (typeof p.soundPreview === 'boolean') state.soundPreview = p.soundPreview;
    if (p.instrument) audio.instrument = p.instrument;
  } catch {}
  applyTheme(state.theme);
}

function savePrefs() {
  try {
    localStorage.setItem(STORAGE_KEY_PREFS, JSON.stringify({
      lang: state.lang,
      theme: state.theme,
      showExpr: state.showExpr,
      showTech: state.showTech,
      showLyrics: state.showLyrics,
      showMeasureNums: state.showMeasureNums,
      soundPreview: state.soundPreview,
      instrument: audio.instrument,
    }));
  } catch {}
}

function applyTheme(theme) {
  state.theme = theme;
  document.documentElement.setAttribute('data-theme', theme);
  els.themeIconSun.classList.toggle('hidden', theme !== 'ink');
  els.themeIconMoon.classList.toggle('hidden', theme === 'ink');
}

function loadScores() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SCORES);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length) {
        state.scores = parsed;
      }
    }
  } catch {}

  if (!state.scores.length) {
    state.scores = [createJasmineFlower()];
  } else {
    // Upgrade untouched starter sample_jasmine so returning visitors see the new Modified Jianpu markings
    const jIdx = state.scores.findIndex(s => s.id === 'sample_jasmine');
    if (jIdx >= 0) {
      const hasAnyExpr = state.scores[jIdx].measures.some(m =>
        m.notes.some(n => n.dyn || n.hairpin || n.expr)
      );
      if (!hasAnyExpr) state.scores[jIdx] = createJasmineFlower();
    }
  }

  let activeId = null;
  try { activeId = localStorage.getItem(STORAGE_KEY_ACTIVE); } catch {}
  const found = state.scores.find(s => s.id === activeId) || state.scores[0];
  setActiveScore(found, false);
}

function persistScores() {
  if (!state.score) return;
  state.score.updatedAt = Date.now();
  const idx = state.scores.findIndex(s => s.id === state.score.id);
  if (idx >= 0) state.scores[idx] = state.score;
  else state.scores.unshift(state.score);

  els.saveStatus.textContent = tr('saving');
  clearTimeout(state.saveTimer);
  state.saveTimer = setTimeout(() => {
    try {
      localStorage.setItem(STORAGE_KEY_SCORES, JSON.stringify(state.scores));
      localStorage.setItem(STORAGE_KEY_ACTIVE, state.score.id);
      els.saveStatus.textContent = tr('savedLocal');
    } catch {
      els.saveStatus.textContent = tr('saveFailed');
    }
  }, 180);
}

function setActiveScore(score, resetSave = true) {
  stopPlayback();
  state.score = clone(score);
  state.history = [];
  state.future = [];
  const firstNote = getFirstNote();
  state.selectedNoteId = firstNote ? firstNote.id : null;
  syncMicSettings();
  syncHeaderControls();
  renderScore();
  syncDockState();
  if (resetSave) persistScores();
}

// ---------------------------------------------------------------------------
// History (Undo / Redo)
// ---------------------------------------------------------------------------
function pushHistory() {
  state.history.push({
    score: clone(state.score),
    selectedNoteId: state.selectedNoteId,
  });
  if (state.history.length > 60) state.history.shift();
  state.future = [];
  updateUndoRedoButtons();
}

function undo() {
  if (!state.history.length) return;
  state.future.push({
    score: clone(state.score),
    selectedNoteId: state.selectedNoteId,
  });
  const snap = state.history.pop();
  state.score = snap.score;
  state.selectedNoteId = snap.selectedNoteId;
  syncHeaderControls();
  renderScore();
  syncDockState();
  persistScores();
  updateUndoRedoButtons();
}

function redo() {
  if (!state.future.length) return;
  state.history.push({
    score: clone(state.score),
    selectedNoteId: state.selectedNoteId,
  });
  const snap = state.future.pop();
  state.score = snap.score;
  state.selectedNoteId = snap.selectedNoteId;
  syncHeaderControls();
  renderScore();
  syncDockState();
  persistScores();
  updateUndoRedoButtons();
}

function updateUndoRedoButtons() {
  els.btnUndo.disabled = state.history.length === 0;
  els.btnRedo.disabled = state.future.length === 0;
}

// ---------------------------------------------------------------------------
// Lookup Helpers
// ---------------------------------------------------------------------------
function findNoteLocation(noteId) {
  if (!noteId || !state.score) return null;
  for (let mi = 0; mi < state.score.measures.length; mi++) {
    const measure = state.score.measures[mi];
    const ni = measure.notes.findIndex(n => n.id === noteId);
    if (ni >= 0) return { measure, measureIndex: mi, note: measure.notes[ni], noteIndex: ni };
  }
  return null;
}

function getAllNotes() {
  const out = [];
  if (!state.score) return out;
  for (const m of state.score.measures) {
    for (const n of m.notes) out.push(n);
  }
  return out;
}

function getFirstNote() {
  return getAllNotes()[0] || null;
}

function getSelectedNote() {
  return findNoteLocation(state.selectedNoteId)?.note || null;
}

// ---------------------------------------------------------------------------
// Rendering Modified Jianpu Notation
// ---------------------------------------------------------------------------
function renderScore() {
  const s = state.score;
  if (!s) return;

  els.sheetPaper.classList.toggle('hide-expr', !state.showExpr);
  els.sheetPaper.classList.toggle('hide-tech', !state.showTech);
  els.sheetPaper.classList.toggle('hide-lyrics', !state.showLyrics);
  els.sheetPaper.classList.toggle('hide-measure-nums', !state.showMeasureNums);

  if (document.activeElement !== els.scoreTitle) els.scoreTitle.textContent = s.title || '';
  if (document.activeElement !== els.scoreSubtitle) els.scoreSubtitle.textContent = s.subtitle || '';
  if (document.activeElement !== els.scoreComposer) els.scoreComposer.textContent = s.composer || '';

  els.sheetMetaKey.textContent = `1 = ${s.key}`;
  els.sheetMetaTs.textContent = s.timeSignature;
  els.sheetMetaTempo.textContent = `♩ = ${s.bpm}`;

  const ts = getTimeSignature(s.timeSignature);
  const selectedLoc = findNoteLocation(state.selectedNoteId);
  const selectedMeasureId = selectedLoc ? selectedLoc.measure.id : null;

  const lines = [];
  let currentLine = [];
  s.measures.forEach((measure, idx) => {
    currentLine.push({ measure, idx });
    const isLast = idx === s.measures.length - 1;
    if (measure.breakAfter || currentLine.length >= 4 || isLast) {
      lines.push(currentLine);
      currentLine = [];
    }
  });

  const canvas = els.scoreCanvas;
  canvas.innerHTML = '';

  let totalNotes = 0;

  lines.forEach((lineItems, lineIdx) => {
    const lineEl = document.createElement('div');
    lineEl.className = 'score-line';

    lineItems.forEach(({ measure, idx }) => {
      const mEl = document.createElement('div');
      mEl.className = 'measure';
      mEl.dataset.measureId = measure.id;
      if (measure.repeatStart) mEl.classList.add('repeat-start');
      if (measure.repeatEnd) mEl.classList.add('repeat-end');
      if (idx === s.measures.length - 1 && !measure.repeatEnd) mEl.classList.add('final-bar');
      if (measure.id === selectedMeasureId) mEl.classList.add('selected-measure');

      const numEl = document.createElement('span');
      numEl.className = 'measure-num';
      numEl.textContent = String(idx + 1);
      mEl.appendChild(numEl);

      const beatSum = measureBeatSum(measure);
      if (Math.abs(beatSum - ts.beatsPerMeasure) > 0.01 && measure.notes.length > 0) {
        const warnEl = document.createElement('span');
        warnEl.className = 'measure-beat-warn no-print';
        warnEl.textContent = `${beatSum}/${ts.beatsPerMeasure}`;
        warnEl.title = tr('beatWarnTitle', { sum: beatSum, exp: ts.beatsPerMeasure });
        mEl.appendChild(warnEl);
      }

      const notesRow = document.createElement('div');
      notesRow.className = 'measure-notes';

      measure.notes.forEach(note => {
        totalNotes++;
        notesRow.appendChild(createNoteSlotElement(note));
      });

      if (state.pendingLiveNote && idx === s.measures.length - 1) {
        notesRow.appendChild(createGhostNoteElement(state.pendingLiveNote));
      }

      mEl.appendChild(notesRow);
      lineEl.appendChild(mEl);
    });

    if (lineIdx === lines.length - 1) {
      const addBtn = document.createElement('button');
      addBtn.className = 'add-measure-inline no-print';
      addBtn.title = tr('addMeasureTip');
      addBtn.textContent = '+';
      addBtn.addEventListener('click', () => addMeasure());
      lineEl.appendChild(addBtn);
    }

    canvas.appendChild(lineEl);
  });

  els.scoreStats.textContent = tr('statsFormat', { m: s.measures.length, n: totalNotes });
}

function createNoteSlotElement(note) {
  const slot = document.createElement('div');
  slot.className = 'note-slot';
  slot.dataset.noteId = note.id;
  if (note.id === state.selectedNoteId) slot.classList.add('selected');
  if (note.id === state.playingNoteId) slot.classList.add('playing');

  // Floating Tempo / Emotion prompt above note (Modified Jianpu)
  if (note.expr) {
    const exprEl = document.createElement('div');
    exprEl.className = 'note-expr';
    exprEl.textContent = note.expr;
    slot.appendChild(exprEl);
  }

  // Optional pipa technique mark above note
  const techInfo = PIPA_TECHNIQUES.find(item => item.id === note.tech);
  const techEl = document.createElement('div');
  techEl.className = 'note-tech';
  techEl.textContent = techInfo?.symbol || '';
  if (techInfo?.id) {
    techEl.title = state.lang === 'zh'
      ? `${techInfo.zh} — ${techInfo.descZh}`
      : `${techInfo.en} — ${techInfo.descEn}`;
  }
  slot.appendChild(techEl);

  // Subtle tie arc SVG
  if (note.tie && note.degree !== 0) {
    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 60 16');
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.classList.add('tie-arc');
    const path = document.createElementNS(svgNS, 'path');
    path.setAttribute('d', 'M 6 12 Q 30 -2 54 12');
    svg.appendChild(path);
    slot.appendChild(svg);
  }

  // High-octave dots
  const topDots = document.createElement('div');
  topDots.className = 'octave-dots-top';
  if (note.degree !== 0 && note.octave > 0) {
    for (let i = 0; i < Math.min(2, note.octave); i++) {
      const dot = document.createElement('span');
      dot.className = 'oct-dot';
      topDots.appendChild(dot);
    }
  }
  slot.appendChild(topDots);

  // Core row
  const mainRow = document.createElement('div');
  mainRow.className = 'note-main-row';

  if (note.degree !== 0 && note.accidental) {
    const acc = document.createElement('span');
    acc.className = 'note-acc';
    acc.textContent = note.accidental === '#' ? '♯' : '♭';
    mainRow.appendChild(acc);
  }

  const { underlines, dotted, dashes } = decomposeDuration(note.duration);

  const digitWrap = document.createElement('div');
  digitWrap.className = 'note-digit-wrap' + (note.degree === 0 ? ' is-rest' : '');

  const digit = document.createElement('span');
  digit.className = 'note-digit' + (note.degree === 0 ? ' is-rest' : '');
  digit.textContent = String(note.degree);
  digitWrap.appendChild(digit);

  const ulWrap = document.createElement('div');
  ulWrap.className = 'underlines';
  for (let i = 0; i < underlines; i++) {
    const bar = document.createElement('span');
    bar.className = 'underline-bar';
    ulWrap.appendChild(bar);
  }
  digitWrap.appendChild(ulWrap);

  const botDots = document.createElement('div');
  botDots.className = 'octave-dots-bottom';
  if (note.degree !== 0 && note.octave < 0) {
    for (let i = 0; i < Math.min(2, Math.abs(note.octave)); i++) {
      const dot = document.createElement('span');
      dot.className = 'oct-dot';
      botDots.appendChild(dot);
    }
  }
  digitWrap.appendChild(botDots);

  mainRow.appendChild(digitWrap);

  if (dotted) {
    const dEl = document.createElement('span');
    dEl.className = 'note-aug-dot';
    dEl.textContent = '·';
    mainRow.appendChild(dEl);
  }

  if (dashes > 0) {
    const dashesWrap = document.createElement('span');
    dashesWrap.className = 'note-dashes';
    for (let i = 0; i < dashes; i++) {
      const b = document.createElement('span');
      b.className = 'dash-bar';
      dashesWrap.appendChild(b);
    }
    mainRow.appendChild(dashesWrap);
  }

  slot.appendChild(mainRow);

  // Dynamics & SVG Hairpin Row (Modified Jianpu!)
  const dynRow = document.createElement('div');
  dynRow.className = 'note-dyn-row';
  if (note.dyn) {
    const dynInfo = DYNAMICS.find(d => d.id === note.dyn);
    const dSpan = document.createElement('span');
    dSpan.className = 'dyn-mark' + (note.dyn === 'sfz' ? ' accent-dyn' : '');
    dSpan.textContent = dynInfo?.symbol || note.dyn;
    if (dynInfo) {
      dSpan.title = state.lang === 'zh' ? `${dynInfo.zh} (${dynInfo.en})` : `${dynInfo.en} (${dynInfo.zh})`;
    }
    dynRow.appendChild(dSpan);
  }
  if (note.hairpin) {
    if (note.hairpin === 'cresc' || note.hairpin === 'dim') {
      const svgNS = 'http://www.w3.org/2000/svg';
      const svg = document.createElementNS(svgNS, 'svg');
      svg.setAttribute('viewBox', '0 0 56 12');
      svg.classList.add('hairpin-svg');
      const path = document.createElementNS(svgNS, 'path');
      path.setAttribute('d', note.hairpin === 'cresc' ? 'M 2 6 L 54 1 M 2 6 L 54 11' : 'M 2 1 L 54 6 M 2 11 L 54 6');
      svg.appendChild(path);
      svg.setAttribute('aria-label', note.hairpin === 'cresc' ? 'crescendo' : 'diminuendo');
      dynRow.appendChild(svg);
    } else {
      const hSpan = document.createElement('span');
      hSpan.className = 'hairpin-text';
      const hInfo = HAIRPINS.find(h => h.id === note.hairpin);
      hSpan.textContent = hInfo?.label || note.hairpin;
      dynRow.appendChild(hSpan);
    }
  }
  slot.appendChild(dynRow);

  // Inline editable lyric cell
  const lyricInput = document.createElement('input');
  lyricInput.type = 'text';
  lyricInput.className = 'note-lyric';
  lyricInput.value = note.lyric || '';
  lyricInput.maxLength = 6;
  lyricInput.setAttribute('aria-label', state.lang === 'zh' ? '歌词' : 'Lyric');
  lyricInput.addEventListener('click', e => e.stopPropagation());
  lyricInput.addEventListener('focus', () => {
    state.selectedNoteId = note.id;
    highlightSelectionOnly();
    syncDockState();
  });
  lyricInput.addEventListener('change', () => {
    pushHistory();
    note.lyric = lyricInput.value.trim();
    persistScores();
  });
  lyricInput.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === 'Tab') {
      e.preventDefault();
      note.lyric = lyricInput.value.trim();
      persistScores();
      const next = getAdjacentNote(note.id, e.shiftKey ? -1 : 1);
      if (next) {
        state.selectedNoteId = next.id;
        highlightSelectionOnly();
        const nextInput = els.scoreCanvas.querySelector(`.note-slot[data-note-id="${next.id}"] .note-lyric`);
        nextInput?.focus();
      } else {
        lyricInput.blur();
      }
    }
  });
  slot.appendChild(lyricInput);

  slot.addEventListener('click', () => {
    selectNote(note.id, true);
  });

  return slot;
}

function createGhostNoteElement(pending) {
  const slot = document.createElement('div');
  slot.className = 'note-slot ghost-live';

  const tech = document.createElement('div');
  tech.className = 'note-tech';
  tech.textContent = '●';
  slot.appendChild(tech);

  const topDots = document.createElement('div');
  topDots.className = 'octave-dots-top';
  if (pending.octave > 0) {
    for (let i = 0; i < Math.min(2, pending.octave); i++) {
      const dot = document.createElement('span');
      dot.className = 'oct-dot';
      topDots.appendChild(dot);
    }
  }
  slot.appendChild(topDots);

  const row = document.createElement('div');
  row.className = 'note-main-row';
  if (pending.accidental) {
    const acc = document.createElement('span');
    acc.className = 'note-acc';
    acc.textContent = pending.accidental === '#' ? '♯' : '♭';
    row.appendChild(acc);
  }
  const d = document.createElement('span');
  d.className = 'note-digit';
  d.textContent = String(pending.degree);
  row.appendChild(d);
  slot.appendChild(row);

  const botDots = document.createElement('div');
  botDots.className = 'octave-dots-bottom';
  if (pending.octave < 0) {
    for (let i = 0; i < Math.min(2, Math.abs(pending.octave)); i++) {
      const dot = document.createElement('span');
      dot.className = 'oct-dot';
      botDots.appendChild(dot);
    }
  }
  slot.appendChild(botDots);

  return slot;
}

function highlightSelectionOnly() {
  els.scoreCanvas.querySelectorAll('.note-slot.selected').forEach(el => el.classList.remove('selected'));
  els.scoreCanvas.querySelectorAll('.measure.selected-measure').forEach(el => el.classList.remove('selected-measure'));
  if (!state.selectedNoteId) return;
  const slot = els.scoreCanvas.querySelector(`.note-slot[data-note-id="${state.selectedNoteId}"]`);
  if (slot) {
    slot.classList.add('selected');
    slot.closest('.measure')?.classList.add('selected-measure');
  }
}

function highlightPlayingNote(noteId) {
  state.playingNoteId = noteId;
  els.scoreCanvas.querySelectorAll('.note-slot.playing').forEach(el => el.classList.remove('playing'));
  if (!noteId) return;
  const slot = els.scoreCanvas.querySelector(`.note-slot[data-note-id="${noteId}"]`);
  if (slot) {
    slot.classList.add('playing');
    slot.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
  }
}

// ---------------------------------------------------------------------------
// Sync Controls & Dock State
// ---------------------------------------------------------------------------
function syncHeaderControls() {
  const s = state.score;
  if (!s) return;
  els.selKey.value = s.key;
  els.selTimeSig.value = s.timeSignature;
  els.selOctaveShift.value = String(s.octaveShift || 0);
  els.selInstrument.value = audio.instrument;
  els.inputBpm.value = String(s.bpm);

  els.btnToggleExpr.classList.toggle('active', state.showExpr);
  els.btnToggleExpr.setAttribute('aria-pressed', String(state.showExpr));
  els.btnToggleTech.classList.toggle('active', state.showTech);
  els.btnToggleTech.setAttribute('aria-pressed', String(state.showTech));
  els.btnToggleLyrics.classList.toggle('active', state.showLyrics);
  els.btnToggleLyrics.setAttribute('aria-pressed', String(state.showLyrics));
  els.btnToggleMeasureNums.classList.toggle('active', state.showMeasureNums);
  els.btnToggleMeasureNums.setAttribute('aria-pressed', String(state.showMeasureNums));
  els.btnSoundPreview.classList.toggle('active', state.soundPreview);

  els.btnInputMode.classList.toggle('insert', state.inputMode === 'insert');
  els.inputModeLabel.textContent = state.inputMode === 'insert' ? tr('modeInsert') : tr('modeEdit');

  updateUndoRedoButtons();
}

function syncDockState() {
  const note = getSelectedNote();
  document.querySelectorAll('.digit-btn').forEach(btn => {
    const deg = Number(btn.dataset.degree);
    btn.classList.toggle('active', Boolean(note && note.degree === deg));
  });
  document.querySelectorAll('.dur-btn').forEach(btn => {
    const dur = Number(btn.dataset.dur);
    const activeDur = note ? note.duration : state.insertDuration;
    btn.classList.toggle('active', Math.abs(activeDur - dur) < 0.001 || (dur === 1 && Math.abs(activeDur - 1.5) < 0.001) || (dur === 0.5 && Math.abs(activeDur - 0.75) < 0.001) || (dur === 2 && Math.abs(activeDur - 3) < 0.001));
  });

  els.btnSharp.classList.toggle('active', Boolean(note && note.accidental === '#'));
  els.btnFlat.classList.toggle('active', Boolean(note && note.accidental === 'b'));
  const { dotted } = decomposeDuration(note ? note.duration : 1);
  els.btnDot.classList.toggle('active', dotted);
  els.btnTie.classList.toggle('active', Boolean(note && note.tie));
  els.selTech.value = note?.tech || '';
  const hasExpr = Boolean(note && (note.dyn || note.hairpin || note.expr));
  els.btnExprMenu.classList.toggle('has-expr', hasExpr);

  if (!els.exprPopover.classList.contains('hidden')) {
    renderExpressionPopoverOptions();
  }
}

// ---------------------------------------------------------------------------
// Editing Operations
// ---------------------------------------------------------------------------
function selectNote(noteId, preview = false) {
  state.selectedNoteId = noteId;
  highlightSelectionOnly();
  syncDockState();
  const note = getSelectedNote();
  if (preview && state.soundPreview && note) {
    audio.previewNote(note, state.score.key, state.score.octaveShift || 0);
  }
}

function getAdjacentNote(noteId, delta) {
  const all = getAllNotes();
  const idx = all.findIndex(n => n.id === noteId);
  if (idx < 0) return null;
  return all[idx + delta] || null;
}

function applyDegree(degree) {
  if (state.inputMode === 'insert') {
    insertNoteAfterSelection(createNote({ degree, duration: state.insertDuration }));
    return;
  }

  const note = getSelectedNote();
  if (!note) {
    insertNoteAfterSelection(createNote({ degree, duration: state.insertDuration }));
    return;
  }

  pushHistory();
  note.degree = degree;
  if (degree === 0) {
    note.octave = 0;
    note.accidental = '';
    note.tie = false;
  }
  renderScore();
  syncDockState();
  persistScores();
  if (state.soundPreview && degree !== 0) {
    audio.previewNote(note, state.score.key, state.score.octaveShift || 0);
  }
}

function shiftOctave(delta) {
  const note = getSelectedNote();
  if (!note || note.degree === 0) return;
  const next = Math.max(-2, Math.min(2, (note.octave || 0) + delta));
  if (next === note.octave) return;
  pushHistory();
  note.octave = next;
  renderScore();
  syncDockState();
  persistScores();
  if (state.soundPreview) audio.previewNote(note, state.score.key, state.score.octaveShift || 0);
}

function toggleAccidental(acc) {
  const note = getSelectedNote();
  if (!note || note.degree === 0) return;
  pushHistory();
  note.accidental = note.accidental === acc ? '' : acc;
  renderScore();
  syncDockState();
  persistScores();
  if (state.soundPreview) audio.previewNote(note, state.score.key, state.score.octaveShift || 0);
}

function setDuration(dur) {
  state.insertDuration = dur;
  const note = getSelectedNote();
  if (!note) {
    syncDockState();
    return;
  }
  pushHistory();
  note.duration = dur;
  renderScore();
  syncDockState();
  persistScores();
}

function toggleDot() {
  const note = getSelectedNote();
  if (!note) return;
  pushHistory();
  const map = {
    0.25: 0.375, 0.375: 0.25,
    0.5: 0.75,   0.75: 0.5,
    1: 1.5,      1.5: 1,
    2: 3,        3: 2,
  };
  const next = map[roundBeat(note.duration)];
  note.duration = next !== undefined ? next : roundBeat(note.duration * 1.5);
  renderScore();
  syncDockState();
  persistScores();
}

function toggleTie() {
  const note = getSelectedNote();
  if (!note || note.degree === 0) return;
  pushHistory();
  note.tie = !note.tie;
  renderScore();
  syncDockState();
  persistScores();
}

function setTechnique(techId) {
  const note = getSelectedNote();
  if (!note) return;
  pushHistory();
  note.tech = techId;
  renderScore();
  syncDockState();
  persistScores();
}

function toggleNoteField(field, value) {
  const note = getSelectedNote();
  if (!note) return;
  pushHistory();
  note[field] = note[field] === value ? '' : value;
  renderScore();
  syncDockState();
  persistScores();
}

function setNoteExpr(text) {
  const note = getSelectedNote();
  if (!note) return;
  pushHistory();
  const trimmed = (text || '').trim();
  note.expr = note.expr === trimmed ? '' : trimmed;
  renderScore();
  syncDockState();
  persistScores();
}

function clearNoteExpression() {
  const note = getSelectedNote();
  if (!note) return;
  pushHistory();
  note.dyn = '';
  note.hairpin = '';
  note.expr = '';
  renderScore();
  syncDockState();
  persistScores();
  showToast(tr('toastClearedExpr'));
}

function insertNoteAfterSelection(newNote = null) {
  const loc = findNoteLocation(state.selectedNoteId);
  const noteToInsert = newNote || createNote({ degree: 1, duration: state.insertDuration });
  pushHistory();

  if (loc) {
    loc.measure.notes.splice(loc.noteIndex + 1, 0, noteToInsert);
  } else {
    const last = state.score.measures[state.score.measures.length - 1];
    if (last) last.notes.push(noteToInsert);
    else state.score.measures.push({ id: makeId(), notes: [noteToInsert], repeatStart: false, repeatEnd: false, breakAfter: false });
  }

  state.selectedNoteId = noteToInsert.id;
  renderScore();
  syncDockState();
  persistScores();
  if (state.soundPreview && noteToInsert.degree !== 0) {
    audio.previewNote(noteToInsert, state.score.key, state.score.octaveShift || 0);
  }
}

function deleteSelectedNote() {
  const loc = findNoteLocation(state.selectedNoteId);
  if (!loc) return;
  pushHistory();

  const { measure, measureIndex, noteIndex } = loc;
  measure.notes.splice(noteIndex, 1);

  if (measure.notes.length === 0) {
    if (state.score.measures.length > 1) {
      state.score.measures.splice(measureIndex, 1);
      const fallbackMeasure = state.score.measures[Math.max(0, measureIndex - 1)];
      state.selectedNoteId = fallbackMeasure.notes[fallbackMeasure.notes.length - 1]?.id || null;
    } else {
      const rest = createNote({ degree: 0, duration: 1 });
      measure.notes.push(rest);
      state.selectedNoteId = rest.id;
    }
  } else {
    const nextIdx = Math.min(noteIndex, measure.notes.length - 1);
    state.selectedNoteId = measure.notes[Math.max(0, nextIdx - 1)]?.id || measure.notes[0].id;
  }

  renderScore();
  syncDockState();
  persistScores();
}

function addMeasure(afterSelected = false) {
  pushHistory();
  const newMeasure = {
    id: makeId(),
    notes: [createNote({ degree: 0, duration: 1 })],
    repeatStart: false,
    repeatEnd: false,
    breakAfter: false,
  };
  if (afterSelected) {
    const loc = findNoteLocation(state.selectedNoteId);
    const idx = loc ? loc.measureIndex + 1 : state.score.measures.length;
    state.score.measures.splice(idx, 0, newMeasure);
  } else {
    state.score.measures.push(newMeasure);
  }
  state.selectedNoteId = newMeasure.notes[0].id;
  renderScore();
  syncDockState();
  persistScores();
  showToast(tr('toastAddBar'));
}

function reflowMeasures() {
  const ts = getTimeSignature(state.score.timeSignature);
  const all = getAllNotes();
  if (!all.length) return;
  pushHistory();
  state.score.measures = reflowNotesIntoMeasures(all, ts.beatsPerMeasure, 4);
  renderScore();
  persistScores();
  showToast(tr('toastReflow', { ts: ts.label }));
}

// ---------------------------------------------------------------------------
// Live Microphone Pitch-to-Jianpu Integration
// ---------------------------------------------------------------------------
function syncMicSettings() {
  if (!state.score) return;
  const sensVal = Number(els.rangeSens.value) || 6;
  const rmsThreshold = 0.042 - (sensVal - 1) * 0.0038;
  mic.updateSettings({
    key: state.score.key,
    octaveShift: state.score.octaveShift || 0,
    bpm: state.score.bpm || 88,
    quantizeGrid: Number(els.selGrid.value) || 0.5,
    rmsThreshold: Math.max(0.006, rmsThreshold),
    includeRests: els.chkAutoRests.checked,
  });
}

async function toggleMic() {
  if (state.micActive) {
    mic.stop();
    return;
  }

  stopPlayback();
  syncMicSettings();
  els.micDeck.classList.remove('collapsed');

  try {
    await mic.start();
    showToast(tr('micStartedToast'));
  } catch (err) {
    els.micDeck.classList.add('collapsed');
    const msg = err?.name === 'NotAllowedError'
      ? tr('micDeniedToast')
      : (err?.message?.includes('not supported') ? tr('micUnsupportedToast') : (err?.message || tr('micErrorToast')));
    showToast(msg, true);
  }
}

function handleMicStateChange(active) {
  state.micActive = active;
  els.btnMic.classList.toggle('active', active);
  els.btnMicLabel.textContent = active ? tr('listening') : tr('listen');
  if (!active) {
    state.pendingLiveNote = null;
    els.micDeck.classList.add('collapsed');
    els.liveJianpuDisplay.className = 'mic-jianpu-live';
    els.liveJianpuDisplay.innerHTML = '<span class="live-placeholder">—</span>';
    els.liveNoteName.textContent = tr('micWaiting');
    els.liveFreq.textContent = '0 Hz';
    els.liveCents.textContent = '0¢';
    els.tunerNeedle.style.left = '50%';
    els.tunerNeedle.className = 'tuner-needle';
    drawFlatWave();
    renderScore();
  }
}

function handleLivePitch(data) {
  if (!data) return;

  drawWaveform(data.wave, data.active, Math.abs(data.cents) <= 8);

  if (!data.active || !data.jianpu) {
    els.liveJianpuDisplay.classList.remove('voiced', 'in-tune');
    els.tunerNeedle.classList.remove('voiced', 'in-tune');
    els.tunerNeedle.style.left = '50%';
    els.liveFreq.textContent = '— Hz';
    els.liveCents.textContent = '—';
    els.liveNoteName.textContent = tr('micListening');
    return;
  }

  const inTune = Math.abs(data.cents) <= 8;
  els.liveJianpuDisplay.classList.add('voiced');
  els.liveJianpuDisplay.classList.toggle('in-tune', inTune);

  const topDots = data.jianpu.octave > 0 ? '·'.repeat(Math.min(2, data.jianpu.octave)) : '';
  const botDots = data.jianpu.octave < 0 ? '·'.repeat(Math.min(2, Math.abs(data.jianpu.octave))) : '';
  const acc = data.jianpu.accidental === '#' ? '♯' : data.jianpu.accidental === 'b' ? '♭' : '';

  els.liveJianpuDisplay.innerHTML = `
    <span style="font-size:13px;line-height:0.45;height:6px;letter-spacing:1px">${topDots}</span>
    <span style="font-size:28px;font-weight:700;line-height:1">${acc ? `<sup style="font-size:13px">${acc}</sup>` : ''}${data.jianpu.degree}</span>
    <span style="font-size:13px;line-height:0.45;height:6px;letter-spacing:1px">${botDots}</span>
  `;

  els.liveNoteName.textContent = `${data.noteName}${inTune ? ` · ${tr('micInTune')}` : ''}`;
  els.liveFreq.textContent = `${Math.round(data.freq)} Hz`;
  els.liveCents.textContent = `${data.cents >= 0 ? '+' : ''}${data.cents}¢`;

  const pct = Math.max(4, Math.min(96, 50 + (data.cents / 50) * 46));
  els.tunerNeedle.style.left = `${pct}%`;
  els.tunerNeedle.classList.add('voiced');
  els.tunerNeedle.classList.toggle('in-tune', inTune);
}

function handlePendingNote(pending) {
  state.pendingLiveNote = pending;
  const lastMeasureEl = els.scoreCanvas.querySelector('.measure:last-of-type .measure-notes');
  if (!lastMeasureEl) return;
  const existing = lastMeasureEl.querySelector('.ghost-live');
  if (existing) existing.remove();
  if (pending) {
    lastMeasureEl.appendChild(createGhostNoteElement(pending));
  }
}

function handleMicNoteDetected(detected) {
  if (!state.score) return;
  const ts = getTimeSignature(state.score.timeSignature);
  const newNote = createNote({
    degree: detected.degree,
    octave: detected.octave || 0,
    accidental: detected.accidental || '',
    duration: detected.duration || 0.5,
  });

  const all = getAllNotes();
  const isDefaultBlank = state.score.measures.length === 1 &&
    all.every(n => n.degree === 0) &&
    state.score.title === '新乐谱';

  pushHistory();

  if (isDefaultBlank && detected.degree !== 0) {
    state.score.measures = [{
      id: makeId(),
      notes: [newNote],
      repeatStart: false,
      repeatEnd: false,
      breakAfter: false,
    }];
  } else {
    let last = state.score.measures[state.score.measures.length - 1];
    if (!last) {
      last = { id: makeId(), notes: [], repeatStart: false, repeatEnd: false, breakAfter: false };
      state.score.measures.push(last);
    }
    const currentSum = measureBeatSum(last);
    if (currentSum > 0 && currentSum + newNote.duration > ts.beatsPerMeasure + 0.01) {
      if (state.score.measures.length % 4 === 0) last.breakAfter = true;
      last = { id: makeId(), notes: [], repeatStart: false, repeatEnd: false, breakAfter: false };
      state.score.measures.push(last);
    }
    last.notes.push(newNote);
  }

  state.selectedNoteId = newNote.id;
  renderScore();
  syncDockState();
  persistScores();

  const noteLabel = newNote.degree === 0
    ? tr('micRestLabel')
    : tr('micNoteLabel', { deg: newNote.degree });
  els.micStatusText.innerHTML = tr('micCaptured', {
    note: noteLabel,
    dur: newNote.duration,
    key: state.score.key,
  });

  const slot = els.scoreCanvas.querySelector(`.note-slot[data-note-id="${newNote.id}"]`);
  slot?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function drawFlatWave() {
  const w = els.waveCanvas.width;
  const h = els.waveCanvas.height;
  waveCtx.clearRect(0, 0, w, h);
  waveCtx.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue('--border-strong').trim() || '#ccc';
  waveCtx.lineWidth = 1.25;
  waveCtx.beginPath();
  waveCtx.moveTo(0, h / 2);
  waveCtx.lineTo(w, h / 2);
  waveCtx.stroke();
}

function drawWaveform(wave, active, inTune) {
  const w = els.waveCanvas.width;
  const h = els.waveCanvas.height;
  waveCtx.clearRect(0, 0, w, h);

  const cs = getComputedStyle(document.documentElement);
  const color = !active
    ? cs.getPropertyValue('--ink-faint').trim()
    : inTune
      ? cs.getPropertyValue('--jade').trim()
      : cs.getPropertyValue('--accent').trim();

  waveCtx.strokeStyle = color || '#b83b2a';
  waveCtx.lineWidth = active ? 2 : 1.2;
  waveCtx.lineJoin = 'round';
  waveCtx.beginPath();

  const step = w / (wave.length - 1);
  for (let i = 0; i < wave.length; i++) {
    const x = i * step;
    const y = h / 2 - Math.max(-1, Math.min(1, wave[i] * 2.4)) * (h * 0.44);
    if (i === 0) waveCtx.moveTo(x, y);
    else waveCtx.lineTo(x, y);
  }
  waveCtx.stroke();
}

// ---------------------------------------------------------------------------
// Playback Controls
// ---------------------------------------------------------------------------
function togglePlayback() {
  if (audio.isPlaying) {
    stopPlayback();
    return;
  }
  if (state.micActive) mic.stop();

  els.btnPlay.classList.add('active');
  els.playIcon.classList.add('hidden');
  els.stopIcon.classList.remove('hidden');
  els.btnPlayLabel.textContent = tr('stop');

  audio.playScore(state.score, {
    startNoteId: state.selectedNoteId,
    onNoteActive: noteId => highlightPlayingNote(noteId),
    onComplete: () => stopPlayback(),
  });
}

function stopPlayback() {
  audio.stop();
  highlightPlayingNote(null);
  els.btnPlay.classList.remove('active');
  els.playIcon.classList.remove('hidden');
  els.stopIcon.classList.add('hidden');
  els.btnPlayLabel.textContent = tr('play');
}

// ---------------------------------------------------------------------------
// Modals, Library Drawer & Popovers
// ---------------------------------------------------------------------------
function openLibrary() {
  renderLibraryLists();
  els.drawerBackdrop.classList.remove('hidden');
  els.libraryDrawer.classList.remove('hidden');
}

function closeOverlays() {
  els.drawerBackdrop.classList.add('hidden');
  els.libraryDrawer.classList.add('hidden');
  els.exportModal.classList.add('hidden');
  els.shortcutsModal.classList.add('hidden');
  els.measurePopover.classList.add('hidden');
  els.exprPopover.classList.add('hidden');
}

function renderLibraryLists() {
  els.savedScoresList.innerHTML = '';
  state.scores.forEach(s => {
    const item = document.createElement('div');
    item.className = 'score-item' + (s.id === state.score.id ? ' active' : '');
    const count = s.measures.reduce((acc, m) => acc + m.notes.length, 0);
    item.innerHTML = `
      <div class="score-item-info">
        <div class="score-item-title">${escapeHtml(s.title || tr('phTitle'))}</div>
        <div class="score-item-meta">1=${escapeHtml(s.key)} · ${escapeHtml(s.timeSignature)} · ${escapeHtml(tr('libNoteCount', { n: count }))}</div>
      </div>
      ${state.scores.length > 1 ? `<button class="score-item-del" title="${escapeHtml(tr('libDeleteTip'))}" aria-label="${escapeHtml(tr('libDeleteTip'))}">×</button>` : ''}
    `;
    item.addEventListener('click', e => {
      if (e.target.classList.contains('score-item-del')) {
        e.stopPropagation();
        state.scores = state.scores.filter(x => x.id !== s.id);
        if (state.score.id === s.id) setActiveScore(state.scores[0], true);
        else localStorage.setItem(STORAGE_KEY_SCORES, JSON.stringify(state.scores));
        renderLibraryLists();
        showToast(tr('libDeletedToast'));
        return;
      }
      setActiveScore(s, true);
      closeOverlays();
    });
    els.savedScoresList.appendChild(item);
  });

  els.templateList.innerHTML = '';
  const tplDict = tr('tplNames');
  SAMPLE_TEMPLATES.forEach(tpl => {
    const meta = tplDict[tpl.id] || { label: tpl.id, desc: '' };
    const item = document.createElement('div');
    item.className = 'score-item';
    item.innerHTML = `
      <div class="score-item-info">
        <div class="score-item-title">${escapeHtml(meta.label)}</div>
        <div class="score-item-meta">${escapeHtml(meta.desc)}</div>
      </div>
    `;
    item.addEventListener('click', () => {
      const created = tpl.factory();
      created.id = 'score_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
      state.scores.unshift(created);
      setActiveScore(created, true);
      closeOverlays();
      showToast(tr('libLoadedToast', { title: created.title }));
    });
    els.templateList.appendChild(item);
  });
}

function openExportModal() {
  els.txtJianpu.value = exportScoreToText(state.score);
  els.drawerBackdrop.classList.remove('hidden');
  els.exportModal.classList.remove('hidden');
}

function openShortcutsModal() {
  els.drawerBackdrop.classList.remove('hidden');
  els.shortcutsModal.classList.remove('hidden');
}

function toggleExprPopover() {
  els.measurePopover.classList.add('hidden');
  const willOpen = els.exprPopover.classList.contains('hidden');
  els.exprPopover.classList.toggle('hidden', !willOpen);
  if (willOpen) renderExpressionPopoverOptions();
}

function showToast(msg, isError = false) {
  const el = document.createElement('div');
  el.className = 'toast' + (isError ? ' error' : '');
  el.textContent = msg;
  els.toastStack.appendChild(el);
  setTimeout(() => el.remove(), 3200);
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[ch]));
}

// ---------------------------------------------------------------------------
// Event Wiring
// ---------------------------------------------------------------------------
function bindEvents() {
  els.btnScores.addEventListener('click', openLibrary);
  els.btnLibrary.addEventListener('click', openLibrary);
  els.btnCloseLibrary.addEventListener('click', closeOverlays);
  els.btnShare.addEventListener('click', openExportModal);
  els.btnCloseExport.addEventListener('click', closeOverlays);
  els.btnShortcuts.addEventListener('click', openShortcutsModal);
  els.btnCloseShortcuts.addEventListener('click', closeOverlays);
  els.drawerBackdrop.addEventListener('click', closeOverlays);

  els.btnLang.addEventListener('click', () => {
    state.lang = state.lang === 'zh' ? 'en' : 'zh';
    savePrefs();
    applyLanguage();
    renderScore();
  });

  els.btnMic.addEventListener('click', toggleMic);
  els.btnMicStopInline.addEventListener('click', () => mic.stop());
  els.btnPlay.addEventListener('click', togglePlayback);

  els.btnBpmDown.addEventListener('click', () => setBpm((state.score.bpm || 88) - 4));
  els.btnBpmUp.addEventListener('click', () => setBpm((state.score.bpm || 88) + 4));
  els.inputBpm.addEventListener('change', () => setBpm(Number(els.inputBpm.value) || 88));

  els.btnMetronome.addEventListener('click', () => {
    audio.metronomeEnabled = !audio.metronomeEnabled;
    els.btnMetronome.classList.toggle('active', audio.metronomeEnabled);
    els.btnMetronome.setAttribute('aria-pressed', String(audio.metronomeEnabled));
    showToast(audio.metronomeEnabled ? tr('toastMetronomeOn') : tr('toastMetronomeOff'));
  });

  els.btnLoop.addEventListener('click', () => {
    audio.loop = !audio.loop;
    els.btnLoop.classList.toggle('active', audio.loop);
    els.btnLoop.setAttribute('aria-pressed', String(audio.loop));
    showToast(audio.loop ? tr('toastLoopOn') : tr('toastLoopOff'));
  });

  els.btnTheme.addEventListener('click', () => {
    applyTheme(state.theme === 'paper' ? 'ink' : 'paper');
    savePrefs();
  });

  // Mic deck controls
  document.querySelectorAll('[data-mic-mode]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-mic-mode]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const mode = btn.dataset.micMode;
      mic.updateSettings({ mode });
      els.micStatusText.innerHTML = mode === 'tuner'
        ? tr('micTunerPrompt', { key: state.score.key })
        : tr('micDefaultPrompt', { key: state.score.key });
    });
  });
  els.selGrid.addEventListener('change', syncMicSettings);
  els.rangeSens.addEventListener('input', syncMicSettings);
  els.chkAutoRests.addEventListener('change', syncMicSettings);

  // Sheet toolbar controls
  els.selKey.addEventListener('change', () => {
    pushHistory();
    state.score.key = els.selKey.value;
    syncMicSettings();
    syncHeaderControls();
    renderScore();
    persistScores();
  });
  els.selTimeSig.addEventListener('change', () => {
    pushHistory();
    state.score.timeSignature = els.selTimeSig.value;
    syncHeaderControls();
    renderScore();
    persistScores();
  });
  els.selOctaveShift.addEventListener('change', () => {
    state.score.octaveShift = Number(els.selOctaveShift.value) || 0;
    syncMicSettings();
    persistScores();
  });
  els.selInstrument.addEventListener('change', () => {
    audio.instrument = els.selInstrument.value;
    savePrefs();
  });

  els.btnToggleExpr.addEventListener('click', () => {
    state.showExpr = !state.showExpr;
    syncHeaderControls();
    renderScore();
    savePrefs();
  });
  els.btnToggleTech.addEventListener('click', () => {
    state.showTech = !state.showTech;
    syncHeaderControls();
    renderScore();
    savePrefs();
  });
  els.btnToggleLyrics.addEventListener('click', () => {
    state.showLyrics = !state.showLyrics;
    syncHeaderControls();
    renderScore();
    savePrefs();
  });
  els.btnToggleMeasureNums.addEventListener('click', () => {
    state.showMeasureNums = !state.showMeasureNums;
    syncHeaderControls();
    renderScore();
    savePrefs();
  });
  els.btnReflow.addEventListener('click', reflowMeasures);
  els.btnNewBlank.addEventListener('click', () => {
    const blank = createBlankScore();
    state.scores.unshift(blank);
    setActiveScore(blank, true);
    showToast(tr('libNewToast'));
  });

  // Editable sheet metadata
  els.scoreTitle.addEventListener('input', () => {
    state.score.title = els.scoreTitle.textContent.trim();
    persistScores();
  });
  els.scoreSubtitle.addEventListener('input', () => {
    state.score.subtitle = els.scoreSubtitle.textContent.trim();
    persistScores();
  });
  els.scoreComposer.addEventListener('input', () => {
    state.score.composer = els.scoreComposer.textContent.trim();
    persistScores();
  });

  // Dock controls
  els.btnInputMode.addEventListener('click', () => {
    state.inputMode = state.inputMode === 'edit' ? 'insert' : 'edit';
    syncHeaderControls();
    showToast(state.inputMode === 'insert' ? tr('toastModeInsert') : tr('toastModeEdit'));
  });
  els.btnSoundPreview.addEventListener('click', () => {
    state.soundPreview = !state.soundPreview;
    syncHeaderControls();
    savePrefs();
  });

  document.querySelectorAll('.digit-btn').forEach(btn => {
    btn.addEventListener('click', () => applyDegree(Number(btn.dataset.degree)));
  });
  document.querySelectorAll('.dur-btn').forEach(btn => {
    btn.addEventListener('click', () => setDuration(Number(btn.dataset.dur)));
  });

  els.btnOctDown.addEventListener('click', () => shiftOctave(-1));
  els.btnOctUp.addEventListener('click', () => shiftOctave(1));
  els.btnSharp.addEventListener('click', () => toggleAccidental('#'));
  els.btnFlat.addEventListener('click', () => toggleAccidental('b'));
  els.btnDot.addEventListener('click', toggleDot);
  els.btnTie.addEventListener('click', toggleTie);
  els.selTech.addEventListener('change', () => setTechnique(els.selTech.value));
  els.btnInsertAfter.addEventListener('click', () => insertNoteAfterSelection());
  els.btnDeleteNote.addEventListener('click', deleteSelectedNote);
  els.btnAddMeasure.addEventListener('click', () => addMeasure(false));
  els.btnUndo.addEventListener('click', undo);
  els.btnRedo.addEventListener('click', redo);

  // Expression popover
  els.btnExprMenu.addEventListener('click', e => {
    e.stopPropagation();
    toggleExprPopover();
  });
  els.btnClearExpr.addEventListener('click', clearNoteExpression);
  els.btnApplyCustomExpr.addEventListener('click', () => {
    setNoteExpr(els.inputCustomExpr.value);
  });
  els.inputCustomExpr.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      setNoteExpr(els.inputCustomExpr.value);
    }
  });

  // Measure popover
  els.btnMeasureMenu.addEventListener('click', e => {
    e.stopPropagation();
    els.exprPopover.classList.add('hidden');
    const loc = findNoteLocation(state.selectedNoteId);
    if (!loc) return;
    els.popoverMeasureTitle.textContent = tr('measureLabel', { n: loc.measureIndex + 1 });
    els.measurePopover.classList.toggle('hidden');
  });
  document.addEventListener('click', e => {
    if (!els.measurePopover.contains(e.target) && e.target !== els.btnMeasureMenu) {
      els.measurePopover.classList.add('hidden');
    }
    if (!els.exprPopover.contains(e.target) && !els.btnExprMenu.contains(e.target)) {
      els.exprPopover.classList.add('hidden');
    }
  });
  els.btnToggleRepeatStart.addEventListener('click', () => {
    const loc = findNoteLocation(state.selectedNoteId);
    if (!loc) return;
    pushHistory();
    loc.measure.repeatStart = !loc.measure.repeatStart;
    renderScore();
    persistScores();
    els.measurePopover.classList.add('hidden');
  });
  els.btnToggleRepeatEnd.addEventListener('click', () => {
    const loc = findNoteLocation(state.selectedNoteId);
    if (!loc) return;
    pushHistory();
    loc.measure.repeatEnd = !loc.measure.repeatEnd;
    renderScore();
    persistScores();
    els.measurePopover.classList.add('hidden');
  });
  els.btnToggleLineBreak.addEventListener('click', () => {
    const loc = findNoteLocation(state.selectedNoteId);
    if (!loc) return;
    pushHistory();
    loc.measure.breakAfter = !loc.measure.breakAfter;
    renderScore();
    persistScores();
    els.measurePopover.classList.add('hidden');
  });
  els.btnInsertMeasureAfter.addEventListener('click', () => {
    addMeasure(true);
    els.measurePopover.classList.add('hidden');
  });
  els.btnDeleteMeasure.addEventListener('click', () => {
    const loc = findNoteLocation(state.selectedNoteId);
    if (!loc || state.score.measures.length <= 1) return;
    pushHistory();
    state.score.measures.splice(loc.measureIndex, 1);
    const fb = state.score.measures[Math.max(0, loc.measureIndex - 1)];
    state.selectedNoteId = fb.notes[0]?.id || null;
    renderScore();
    syncDockState();
    persistScores();
    els.measurePopover.classList.add('hidden');
  });

  // Export / Import modal
  els.btnPrintPdf.addEventListener('click', () => {
    closeOverlays();
    setTimeout(() => window.print(), 120);
  });
  els.btnCopyText.addEventListener('click', async () => {
    const text = exportScoreToText(state.score);
    els.txtJianpu.value = text;
    try {
      await navigator.clipboard.writeText(text);
      showToast(tr('toastCopied'));
    } catch {
      els.txtJianpu.select();
      document.execCommand('copy');
      showToast(tr('toastCopied'));
    }
  });
  els.btnDownloadJson.addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(state.score, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(state.score.title || 'pipa-score').replace(/[^\w\u4e00-\u9fa5-]+/g, '_')}.jianpu.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(tr('toastJsonDl'));
  });
  els.inputLoadJson.addEventListener('change', async () => {
    const file = els.inputLoadJson.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (!parsed.measures || !Array.isArray(parsed.measures)) throw new Error('Invalid score file');
      parsed.id = 'score_' + Date.now().toString(36);
      state.scores.unshift(parsed);
      setActiveScore(parsed, true);
      closeOverlays();
      showToast(tr('toastJsonOk', { title: parsed.title || tr('phTitle') }));
    } catch {
      showToast(tr('toastJsonErr'), true);
    }
    els.inputLoadJson.value = '';
  });
  els.btnParseText.addEventListener('click', () => {
    const parsed = parseTextJianpu(els.txtJianpu.value);
    if (!parsed || !parsed.measures.length) {
      showToast(tr('toastParseErr'), true);
      return;
    }
    pushHistory();
    if (parsed.title) state.score.title = parsed.title;
    if (parsed.key) state.score.key = parsed.key;
    if (parsed.timeSignature) state.score.timeSignature = parsed.timeSignature;
    if (parsed.bpm) state.score.bpm = parsed.bpm;
    state.score.measures = parsed.measures;
    state.selectedNoteId = getFirstNote()?.id || null;
    syncHeaderControls();
    syncMicSettings();
    renderScore();
    syncDockState();
    persistScores();
    closeOverlays();
    showToast(tr('toastParseOk'));
  });

  window.addEventListener('keydown', handleKeydown);
}

function setBpm(value) {
  const clamped = Math.max(30, Math.min(240, Math.round(value)));
  state.score.bpm = clamped;
  els.inputBpm.value = String(clamped);
  els.sheetMetaTempo.textContent = `♩ = ${clamped}`;
  syncMicSettings();
  persistScores();
}

function handleKeydown(e) {
  const tag = e.target.tagName;
  const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target.isContentEditable;
  if (isTyping) {
    if (e.key === 'Escape') e.target.blur();
    return;
  }

  if (e.key === 'Escape') {
    closeOverlays();
    return;
  }

  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    if (e.shiftKey) redo();
    else undo();
    return;
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
    e.preventDefault();
    redo();
    return;
  }

  if (e.key >= '0' && e.key <= '7') {
    e.preventDefault();
    applyDegree(Number(e.key));
    return;
  }

  switch (e.key) {
    case ' ':
      e.preventDefault();
      togglePlayback();
      break;
    case 'm':
    case 'M':
      e.preventDefault();
      toggleMic();
      break;
    case 'd':
    case 'D':
      e.preventDefault();
      toggleExprPopover();
      break;
    case 'i':
    case 'I':
      state.inputMode = state.inputMode === 'edit' ? 'insert' : 'edit';
      syncHeaderControls();
      break;
    case "'":
    case ']':
      e.preventDefault();
      shiftOctave(1);
      break;
    case ',':
    case '[':
      e.preventDefault();
      shiftOctave(-1);
      break;
    case '#':
      e.preventDefault();
      toggleAccidental('#');
      break;
    case 'b':
      e.preventDefault();
      toggleAccidental('b');
      break;
    case '.':
      e.preventDefault();
      toggleDot();
      break;
    case 't':
    case 'T':
      e.preventDefault();
      toggleTie();
      break;
    case 'w':
    case 'W': setDuration(4); break;
    case 'h':
    case 'H': setDuration(2); break;
    case 'q':
    case 'Q': setDuration(1); break;
    case 'e':
    case 'E': setDuration(0.5); break;
    case 's':
    case 'S': setDuration(0.25); break;
    case 'ArrowLeft': {
      e.preventDefault();
      const prev = getAdjacentNote(state.selectedNoteId, -1);
      if (prev) selectNote(prev.id, true);
      break;
    }
    case 'ArrowRight': {
      e.preventDefault();
      const next = getAdjacentNote(state.selectedNoteId, 1);
      if (next) selectNote(next.id, true);
      break;
    }
    case 'Enter':
    case '+':
      e.preventDefault();
      insertNoteAfterSelection();
      break;
    case 'Backspace':
    case 'Delete':
      e.preventDefault();
      deleteSelectedNote();
      break;
    case '?':
      openShortcutsModal();
      break;
  }
}

init();
