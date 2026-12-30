// pipa · 改良简谱 — Main Application Controller
import {
  KEY_SIGNATURES,
  rewriteScoreInC,
  moveScoreToC,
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
import { WalkthroughTour } from './tour.js';
import { SurprisePanel } from './surprise.js';
import { PipaPanel } from './pipa.js';
import { renderPages, pagesToPdf } from './pages.js';

const STORAGE_KEY_SCORES = 'pipa_jianpu_scores_v1';
const STORAGE_KEY_ACTIVE = 'pipa_jianpu_active_v1';
const STORAGE_KEY_PREFS  = 'pipa_jianpu_prefs_v1';
const STORAGE_KEY_SILENT_HINT = 'pipa_silent_hint_seen';

// Phones get a bottom bar and a note keyboard that opens on demand.
const phoneQuery = window.matchMedia('screen and (max-width: 760px), screen and (max-height: 480px)');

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
  kbOpen: false,          // phone only: is the note keyboard open?
  kbTab: 'pitch',
  pages: null,            // rendered export pages
  exportRun: 0,
  exportAll: false,       // export every version of the tune, not only the open one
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
  silentHint: $('silentHint'),
  btnSilentHintOk: $('btnSilentHintOk'),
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
  btnTour: $('btnTour'),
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
  btnToC: $('btnToC'),
  btnSurprise: $('btnSurprise'),
  btnPipa: $('btnPipa'),
  chkKeepOriginal: $('chkKeepOriginal'),
  versionBar: $('versionBar'),
  exportScope: $('exportScope'),
  btnScopeOne: $('btnScopeOne'),
  btnScopeAll: $('btnScopeAll'),
  toCModal: $('toCModal'),
  btnCloseToC: $('btnCloseToC'),
  btnToCMove: $('btnToCMove'),
  btnToCRewrite: $('btnToCRewrite'),
  selRealKey: $('selRealKey'),
  toCKeyHint: $('toCKeyHint'),
  toCMovePreview: $('toCMovePreview'),
  toCRewritePreview: $('toCRewritePreview'),
  toCMoveDesc: $('toCMoveDesc'),
  toCRewriteDesc: $('toCRewriteDesc'),
  sheetMetaTs: $('sheetMetaTs'),
  sheetMetaTempo: $('sheetMetaTempo'),
  scoreCanvas: $('scoreCanvas'),
  scoreStats: $('scoreStats'),
  saveStatus: $('saveStatus'),
  footerHint: $('footerHint'),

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
  btnInsertAfter: $('btnInsertAfter'),
  btnDeleteNote: $('btnDeleteNote'),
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

  transport: $('transport'),
  mainbar: $('mainbar'),
  slotBpm: $('slotBpm'),
  slotPlayOpts: $('slotPlayOpts'),
  editorDock: $('editorDock'),
  techPanel: $('techPanel'),
  btnEditToggle: $('btnEditToggle'),
  editToggleLabel: $('editToggleLabel'),
  btnCloseExpr: $('btnCloseExpr'),
  btnMicOptions: $('btnMicOptions'),
  micOptions: $('micOptions'),
  btnSheetMeta: $('btnSheetMeta'),
  btnSettings: $('btnSettings'),
  settingsDrawer: $('settingsDrawer'),
  btnCloseSettings: $('btnCloseSettings'),
  pagePreviews: $('pagePreviews'),
  btnSavePdf: $('btnSavePdf'),
  btnSaveImages: $('btnSaveImages'),
};

const waveCtx = els.waveCanvas.getContext('2d');
const tr = (key, vars) => t(state.lang, key, vars);

const tour = new WalkthroughTour({
  getLang: () => state.lang,
  getStrings: () => ({
    steps: tr('tourSteps').map(step => (phoneQuery.matches && step.phone ? { ...step, body: step.phone } : step)),
    skip: tr('tourSkip'),
    back: tr('tourBack'),
    next: tr('tourNext'),
    finish: tr('tourFinish'),
    stepCount: tr('tourStepCount'),
  }),
  onToggleLang: () => {
    state.lang = state.lang === 'zh' ? 'en' : 'zh';
    savePrefs();
    applyLanguage();
    renderScore();
  },
  // The tour opens the note keyboard for the step that explains it.
  onStep: id => {
    if (id === 'keyboard') setKbTab('pitch');
    setKeyboardOpen(id === 'keyboard');
  },
  onFinish: () => setKeyboardOpen(false),
});

// ---------------------------------------------------------------------------
// Initialization
// ---------------------------------------------------------------------------
function init() {
  populateStaticSelects();
  loadPrefs();
  loadScores();
  bindEvents();
  placeControls();
  applyLanguage();
  setKbTab(state.kbTab);
  syncHeaderControls();
  renderScore();
  syncDockState();
  drawFlatWave();

  // Launch interactive walkthrough once for first-time visitors
  if (!tour.hasCompleted()) {
    setTimeout(() => tour.start(0), 380);
  }

  window.__pipaReady = true;
  try { sessionStorage.removeItem('pipa_recovered'); } catch {}
}

/** Moves shared controls between the desktop top bar and the phone bottom bar / settings. */
function placeControls() {
  if (phoneQuery.matches) {
    els.mainbar.prepend(els.btnMic, els.btnPlay);
    els.slotBpm.append(els.bpmStepper);
    els.slotPlayOpts.append(els.btnMetronome, els.btnLoop);
  } else {
    els.transport.append(els.btnMic, els.btnPlay, els.bpmStepper, els.btnMetronome, els.btnLoop);
  }
  setKeyboardOpen(false);
}

function setKeyboardOpen(open) {
  state.kbOpen = open && phoneQuery.matches;
  document.body.classList.toggle('kb-open', state.kbOpen);
  els.editToggleLabel.textContent = state.kbOpen ? tr('editDone') : tr('editStart');
  els.btnEditToggle.setAttribute('aria-expanded', String(state.kbOpen));
  if (!state.kbOpen) els.exprPopover.classList.add('hidden');
  updateDockHeight();
  if (state.kbOpen) revealNote(state.selectedNoteId);
}

function setKbTab(tab) {
  state.kbTab = tab;
  document.querySelectorAll('.kb-tab').forEach(b => {
    b.classList.toggle('active', b.dataset.tab === tab);
    b.setAttribute('aria-selected', String(b.dataset.tab === tab));
  });
  document.querySelectorAll('.kb-panel').forEach(el => el.classList.toggle('hidden', el.dataset.panel !== tab));
  els.exprPopover.classList.add('hidden');
  updateDockHeight();
}

function updateDockHeight() {
  document.documentElement.style.setProperty('--dock-h', `${els.editorDock.offsetHeight}px`);
}

/** Scrolls a note clear of the header and dock (their sizes are in its scroll-margin). */
function revealNote(noteId) {
  if (!noteId) return;
  els.scoreCanvas.querySelector(`.note-slot[data-note-id="${noteId}"]`)
    ?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
}

function populateStaticSelects() {
  els.selKey.innerHTML = KEY_SIGNATURES
    .map(k => `<option value="${k.label}">${k.label}</option>`)
    .join('');

  els.selTimeSig.innerHTML = TIME_SIGNATURES
    .map(ts => `<option value="${ts.label}">${ts.label}</option>`)
    .join('');
}

function renderTechPanel() {
  els.techPanel.innerHTML = '';
  PIPA_TECHNIQUES.forEach(item => {
    const zh = state.lang === 'zh';
    const btn = document.createElement('button');
    btn.className = 'kb-key';
    btn.dataset.tech = item.id;
    btn.title = zh ? `${item.zh} — ${item.descZh}` : `${item.en} — ${item.descEn}`;
    btn.innerHTML = `<b>${item.symbol || '∅'}</b><i>${escapeHtml(item.id ? (zh ? item.zh.split(' ')[0] : item.en) : tr('k_none'))}</i>`;
    btn.addEventListener('click', () => setTechnique(item.id));
    els.techPanel.appendChild(btn);
  });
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
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = tr(el.dataset.i18n); });
  document.querySelectorAll('[data-i18n-aria]').forEach(el => el.setAttribute('aria-label', tr(el.dataset.i18nAria)));
  document.querySelectorAll('[data-i18n-title]').forEach(el => {
    el.title = tr(el.dataset.i18nTitle);
    el.setAttribute('aria-label', el.title);
  });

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
  els.btnExprMenu.title = tr('exprBtnTip');
  renderTechPanel();
  els.btnInsertAfter.title = tr('insertAfterTip');
  els.btnDeleteNote.title = tr('deleteNoteTip');
  els.btnDeleteNote.setAttribute('aria-label', tr('deleteNoteTip'));
  els.btnUndo.title = tr('undoTip');
  els.btnRedo.title = tr('redoTip');
  [els.btnUndo, els.btnRedo, els.btnLibrary, els.btnShare, els.btnLang, els.btnMetronome, els.btnLoop]
    .forEach(b => b.setAttribute('aria-label', b.title));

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

  els.btnToggleRepeatStart.title = tr('mRepeatStart');
  els.btnToggleRepeatEnd.title = tr('mRepeatEnd');
  els.btnToggleLineBreak.title = tr('mLineBreak');
  els.btnInsertMeasureAfter.title = tr('mInsertAfter');
  els.btnDeleteMeasure.title = tr('mDelete');
  els.editToggleLabel.textContent = state.kbOpen ? tr('editDone') : tr('editStart');
  updateImagesButton();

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

// "Request Desktop Website" makes an iPhone claim to be a Mac, so check the screen size too.
function isIPhone() {
  return /iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1 &&
      Math.min(screen.width, screen.height) < 500);
}

function setupSilentHint() {
  let dismissed = false;
  try { dismissed = localStorage.getItem(STORAGE_KEY_SILENT_HINT) === '1'; } catch {}
  els.silentHint.classList.toggle('hidden', dismissed || !isIPhone());
  els.btnSilentHintOk.addEventListener('click', () => {
    els.silentHint.classList.add('hidden');
    try { localStorage.setItem(STORAGE_KEY_SILENT_HINT, '1'); } catch {}
  });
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
      if (Array.isArray(parsed)) {
        // One damaged entry must not stop the others from loading.
        state.scores = parsed.filter(sc => sc && Array.isArray(sc.measures) &&
          sc.measures.length && sc.measures.every(ms => ms && Array.isArray(ms.notes)));
      }
    }
  } catch {}

  if (!state.scores.length) {
    state.scores = [createJasmineFlower()];
  } else {
    // Give returning visitors the newer starter markings, but only if they never changed
    // that score: replacing an edited one would throw away their notes.
    const jIdx = state.scores.findIndex(s => s.id === 'sample_jasmine');
    if (jIdx >= 0 && isUntouchedOldStarter(state.scores[jIdx])) {
      state.scores[jIdx] = createJasmineFlower();
    }
  }

  let activeId = null;
  try { activeId = localStorage.getItem(STORAGE_KEY_ACTIVE); } catch {}
  const found = state.scores.find(s => s.id === activeId) || state.scores[0];
  setActiveScore(found, false);
}

function isUntouchedOldStarter(score) {
  const starter = createJasmineFlower();
  const hasAnyExpr = score.measures.some(m => m.notes.some(n => n.dyn || n.hairpin || n.expr));
  const shape = sc => JSON.stringify(sc.measures.map(m => [
    !!m.repeatStart, !!m.repeatEnd, !!m.breakAfter,
    m.notes.map(n => [n.degree, n.octave || 0, n.accidental || '', n.duration, n.tech || '', n.lyric || '', !!n.tie]),
  ]));
  return !hasAnyExpr && score.title === starter.title && score.key === starter.key &&
    score.timeSignature === starter.timeSignature && score.bpm === starter.bpm &&
    shape(score) === shape(starter);
}

/** Writes to storage now. Returns false if the browser refused. */
function saveNow() {
  clearTimeout(state.saveTimer);
  state.saveTimer = null;
  try {
    localStorage.setItem(STORAGE_KEY_SCORES, JSON.stringify(state.scores));
    localStorage.setItem(STORAGE_KEY_ACTIVE, state.score.id);
    els.saveStatus.textContent = tr('savedLocal');
    return true;
  } catch {
    els.saveStatus.textContent = tr('saveFailed');
    return false;
  }
}

function persistScores() {
  if (!state.score) return;
  state.score.updatedAt = Date.now();
  const idx = state.scores.findIndex(s => s.id === state.score.id);
  if (idx >= 0) state.scores[idx] = state.score;
  else state.scores.unshift(state.score);

  els.saveStatus.textContent = tr('saving');
  clearTimeout(state.saveTimer);
  state.saveTimer = setTimeout(saveNow, 180);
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
  renderVersionBar();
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
      const unfinished = idx === s.measures.length - 1 && beatSum < ts.beatsPerMeasure;   // still being written
      if (Math.abs(beatSum - ts.beatsPerMeasure) > 0.01 && measure.notes.length > 0 && !unfinished) {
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
    if (phoneQuery.matches && !state.kbOpen) setKeyboardOpen(true);
    else revealNote(note.id);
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

  els.btnSoundPreview.setAttribute('aria-checked', String(state.soundPreview));
  document.querySelectorAll('[data-input-mode]').forEach(b => {
    b.classList.toggle('active', b.dataset.inputMode === state.inputMode);
    b.setAttribute('aria-pressed', String(b.dataset.inputMode === state.inputMode));
  });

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
  document.querySelectorAll('[data-tech]').forEach(b => b.classList.toggle('active', b.dataset.tech === (note?.tech || '')));
  document.querySelectorAll('[data-quick]').forEach(b => {
    const [field, value] = b.dataset.quick.split(':');
    b.classList.toggle('active', Boolean(note && note[field] === value));
  });
  const measure = findNoteLocation(state.selectedNoteId)?.measure;
  els.btnToggleRepeatStart.classList.toggle('active', Boolean(measure?.repeatStart));
  els.btnToggleRepeatEnd.classList.toggle('active', Boolean(measure?.repeatEnd));
  els.btnToggleLineBreak.classList.toggle('active', Boolean(measure?.breakAfter));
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
  delete note.auto;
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

function isBarFullFor(loc, note) {
  const beats = getTimeSignature(state.score.timeSignature).beatsPerMeasure;
  return loc.measureIndex === state.score.measures.length - 1 &&
    loc.noteIndex === loc.measure.notes.length - 1 &&
    measureBeatSum(loc.measure) + note.duration > beats + 0.01;
}

function insertNoteAfterSelection(newNote = null) {
  const loc = findNoteLocation(state.selectedNoteId);
  const noteToInsert = newNote || createNote({ degree: 1, duration: state.insertDuration });
  pushHistory();

  if (loc && loc.measure.notes.every(n => n.auto)) {
    loc.measure.notes = [noteToInsert];   // first real note replaces the placeholder rests
  } else if (loc && isBarFullFor(loc, noteToInsert)) {
    // Typing past the end of the last bar starts a new one.
    state.score.measures.push({ id: makeId(), notes: [noteToInsert], repeatStart: false, repeatEnd: false, breakAfter: false });
  } else if (loc) {
    loc.measure.notes.splice(loc.noteIndex + 1, 0, noteToInsert);
  } else {
    const last = state.score.measures[state.score.measures.length - 1];
    if (last) last.notes.push(noteToInsert);
    else state.score.measures.push({ id: makeId(), notes: [noteToInsert], repeatStart: false, repeatEnd: false, breakAfter: false });
  }

  state.selectedNoteId = noteToInsert.id;
  renderScore();
  syncDockState();
  revealNote(noteToInsert.id);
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
    notes: [createNote({ degree: 0, duration: 1, auto: true })],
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
  revealNote(state.selectedNoteId);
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
  setKeyboardOpen(false);
  syncMicSettings();
  els.micDeck.classList.remove('collapsed');

  try {
    audio.setMicActive(true);
    await mic.start();
    showToast(tr('micStartedToast'));
  } catch (err) {
    audio.setMicActive(false);
    els.micDeck.classList.add('collapsed');
    const msg = err?.name === 'NotAllowedError'
      ? tr('micDeniedToast')
      : (err?.message?.includes('not supported') ? tr('micUnsupportedToast') : (err?.message || tr('micErrorToast')));
    showToast(msg, true);
  }
}

function handleMicStateChange(active) {
  state.micActive = active;
  audio.setMicActive(active);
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
  const lastMeasureEl = [...els.scoreCanvas.querySelectorAll('.measure-notes')].pop();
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
    if (last.notes.length && last.notes.every(n => n.auto)) last.notes = [];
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
  slot?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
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
  setKeyboardOpen(false);

  els.btnPlay.classList.add('active');
  els.playIcon.classList.add('hidden');
  els.stopIcon.classList.remove('hidden');
  els.btnPlayLabel.textContent = tr('stop');

  audio.playScore(state.score, {
    // With the last note selected (as after recording) play the whole piece, not one note.
    startNoteId: getAdjacentNote(state.selectedNoteId, 1) ? state.selectedNoteId : null,
    onNoteActive: noteId => highlightPlayingNote(noteId),
    onComplete: () => stopPlayback(),
    onBlocked: () => {
      stopPlayback();
      showToast(tr('toastNoSound'), true);
    },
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
  els.toCModal.classList.add('hidden');
  els.settingsDrawer.classList.add('hidden');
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
        const at = state.scores.findIndex(x => x.id === s.id);
        const wasActive = state.score.id === s.id;
        state.scores.splice(at, 1);
        if (wasActive) setActiveScore(state.scores[0], true);
        saveNow();
        renderLibraryLists();
        showToast(tr('libDeletedToast'), false, {
          label: tr('undo'),
          run: () => {
            state.scores.splice(at, 0, s);
            if (wasActive) setActiveScore(s, true);
            saveNow();
            renderLibraryLists();
          },
        });
        return;
      }
      setActiveScore(s, true);
      closeOverlays();
    });
    els.savedScoresList.appendChild(item);
  });

  els.templateList.innerHTML = '';
  const tplDict = tr('tplNames');
  let group = '';
  SAMPLE_TEMPLATES.forEach(tpl => {
    if (tpl.group !== group) {
      group = tpl.group;
      const heading = document.createElement('div');
      heading.className = 'score-group';
      heading.textContent = tr('tplGroups')[group];
      els.templateList.appendChild(heading);
    }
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

async function openExportModal() {
  stopPlayback();
  els.txtJianpu.value = exportScoreToText(state.score);
  const count = getVersions().length;
  if (count < 2) state.exportAll = false;
  els.exportScope.classList.toggle('hidden', count < 2);
  els.btnScopeOne.textContent = tr('scopeOne', { key: `1=${state.score.key}` });
  els.btnScopeAll.textContent = count === 2 ? tr('scopeBoth') : tr('scopeAll', { n: count });
  [[els.btnScopeOne, !state.exportAll], [els.btnScopeAll, state.exportAll]].forEach(([btn, on]) => {
    btn.classList.toggle('active', on);
    btn.setAttribute('aria-pressed', String(on));
  });
  els.btnPrintPdf.classList.toggle('hidden', state.exportAll);   // printing only sees the open score
  els.drawerBackdrop.classList.remove('hidden');
  els.exportModal.classList.remove('hidden');

  // Pages are drawn up front so saving is instant (phones only allow sharing right after a tap).
  const run = ++state.exportRun;
  setPages(null);
  els.pagePreviews.innerHTML = `<p class="muted-sm">${escapeHtml(tr('pagesDrawing'))}</p>`;
  try {
    const show = { expr: state.showExpr, tech: state.showTech, lyrics: state.showLyrics, measureNums: state.showMeasureNums };
    const pages = [];
    for (const version of exportVersions()) {
      const drawn = await renderPages(clone(version.score), show, tr('phTitle'));
      if (run !== state.exportRun) return;
      drawn.forEach((page, i) => pages.push({ ...page, version, num: i + 1, of: drawn.length }));
    }
    setPages(pages);
  } catch (err) {
    console.error(err);
    if (run !== state.exportRun) return;
    els.pagePreviews.innerHTML = `<p class="muted-sm">${escapeHtml(tr('pagesError'))}</p>`;
  }
}

/** The versions being exported, each with the file name it should get. */
function exportVersions() {
  const all = getVersions();
  if (!state.exportAll) return all.filter(v => v.score.id === state.score.id).map(v => ({ ...v, name: exportName() }));
  return all.map(v => ({ ...v, name: `${exportName(v.score)}_${v.label.replace(/ /g, '')}` }));
}

function setPages(pages) {
  document.querySelectorAll('.page-thumb img').forEach(img => URL.revokeObjectURL(img.src));
  state.pages = pages;
  els.btnSavePdf.disabled = els.btnSaveImages.disabled = !pages;
  updateImagesButton();
  if (!pages) return;
  els.pagePreviews.innerHTML = '';
  pages.forEach((page, i) => {
    const btn = document.createElement('button');
    btn.className = 'page-thumb';
    btn.title = tr('savePageTip', { i: i + 1 });
    btn.setAttribute('aria-label', btn.title);
    const img = document.createElement('img');
    img.src = URL.createObjectURL(page.jpeg);
    img.alt = '';
    const label = document.createElement('span');
    label.textContent = (state.exportAll ? `${page.version.label} · ` : '') + `${page.num} / ${page.of}`;
    btn.append(img, label);
    btn.addEventListener('click', () => saveImages([i]));
    els.pagePreviews.appendChild(btn);
  });
}

function updateImagesButton() {
  const n = state.pages?.length || 0;
  const pdfs = new Set(state.pages?.map(p => p.version.name)).size;
  els.btnSavePdf.textContent = pdfs > 1 ? tr('savePdfN', { n: pdfs }) : tr('savePdf');
  els.btnSaveImages.textContent = n > 1 ? tr('saveImagesN', { n }) : tr('saveImage');
}

function exportName(score = state.score) {
  return (score.title || 'pipa').replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 60) || 'pipa';
}

function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

/** Shares the files on phones, downloads them elsewhere. Returns false if the person cancelled. */
async function deliverFiles(files) {
  // On phones the share sheet is the way to put pictures in the photo library.
  if (window.matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files })) {
    try {
      await navigator.share({ files });
      return false;
    } catch (err) {
      if (err?.name === 'AbortError') return false;
    }
  }
  for (let i = 0; i < files.length; i++) {
    if (i) await new Promise(r => setTimeout(r, 350));   // browsers drop simultaneous downloads
    downloadBlob(files[i], files[i].name);
  }
  return true;
}

async function saveImages(indexes) {
  if (!state.pages) return;
  const files = indexes.map(i => state.pages[i]).map(p => new File([p.png],
    p.of > 1 ? `${p.version.name}_${p.num}.png` : `${p.version.name}.png`, { type: 'image/png' }));
  if (await deliverFiles(files)) showToast(tr('toastImages', { n: files.length }));
}

async function savePdf() {
  if (!state.pages) return;
  const groups = new Map();
  state.pages.forEach(p => groups.set(p.version, [...(groups.get(p.version) || []), p]));
  const files = await Promise.all([...groups].map(async ([version, pages]) => new File(
    [await pagesToPdf(pages, version.score.title || tr('phTitle'))], `${version.name}.pdf`, { type: 'application/pdf' })));
  if (files.length === 1) {
    downloadBlob(files[0], files[0].name);
    showToast(tr('toastPdf'));
  } else if (await deliverFiles(files)) {
    showToast(tr('toastPdfN', { n: files.length }));
  }
}

function openSettings() {
  closeOverlays();
  els.drawerBackdrop.classList.remove('hidden');
  els.settingsDrawer.classList.remove('hidden');
}

// Versions of one tune (the original and its transposed copies) share a `family` id.
function getVersions() {
  const family = state.score.family || state.score.id;
  const list = state.scores
    .map(s => (s.id === state.score.id ? state.score : s))
    .filter(s => (s.family || s.id) === family);
  const seen = {};
  return list.map(score => {
    const name = `1=${score.key}` + (score.variant === 'flowers' ? ` ${tr('surprise').versionTag}` : '');
    const n = seen[name] = (seen[name] || 0) + 1;
    return { score, label: name + (n > 1 ? ` (${n})` : '') };
  });
}

function renderVersionBar() {
  const versions = getVersions();
  els.versionBar.classList.toggle('hidden', versions.length < 2);
  els.versionBar.replaceChildren(...versions.map(({ score, label }) => {
    const btn = document.createElement('button');
    const active = score.id === state.score.id;
    btn.type = 'button';
    btn.className = 'version-btn' + (active ? ' active' : '');
    btn.textContent = label;
    btn.setAttribute('aria-pressed', String(active));
    btn.addEventListener('click', () => { if (score.id !== state.score.id) setActiveScore(score, true); });
    return btn;
  }));
}

function openToCModal() {
  closeOverlays();
  els.selRealKey.innerHTML = els.selKey.innerHTML;
  els.selRealKey.value = state.score.key;
  updateToCModal();
  els.chkKeepOriginal.checked = true;
  els.drawerBackdrop.classList.remove('hidden');
  els.toCModal.classList.remove('hidden');
}

/** The first few notes of a score as text, so each choice shows what it will give. */
function previewDigits(score) {
  return score.measures.flatMap(m => m.notes).filter(n => n.degree).slice(0, 8)
    .map(n => ({ '#': '♯', b: '♭' }[n.accidental] || '') + n.degree +
      (n.octave > 0 ? "'" : ',').repeat(Math.abs(n.octave || 0))).join(' ');
}

function updateToCModal() {
  const written = state.score.key;
  const real = els.selRealKey.value;
  const nothingToDo = written === 'C' && real === 'C';
  els.toCKeyHint.textContent = nothingToDo ? tr('toCAlready') : tr('toCKeyHint', { key: written });
  els.toCMoveDesc.textContent = tr('toCMoveDesc', { key: real });
  els.toCRewriteDesc.textContent = tr('toCRewriteDesc');
  els.btnToCMove.disabled = real === 'C';
  els.btnToCRewrite.disabled = written === 'C';
  [[els.toCMovePreview, sc => moveScoreToC(sc, real)], [els.toCRewritePreview, rewriteScoreInC]].forEach(([el, change]) => {
    const copy = clone(state.score);
    el.textContent = change(copy) ? previewDigits(copy) : '';
  });
}

/** Puts a changed copy next to the open score and opens it. */
function addVersion(next) {
  persistScores();   // the original must be in the list before its copy joins it
  state.score.family = next.family = state.score.family || state.score.id;
  next.id = 'score_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  state.scores.splice(state.scores.findIndex(s => s.id === state.score.id) + 1, 0, next);
  setActiveScore(next, true);
}

/** Full-screen panels start from a silent app with nothing open on top. */
function quietApp() {
  if (state.micActive) mic.stop();
  stopPlayback();
  closeOverlays();
  setKeyboardOpen(false);
}

function openNewScore(score) {
  persistScores();
  state.scores.unshift(score);
  setActiveScore(score, true);
  showToast(tr('libLoadedToast', { title: score.title }));
}

const pipa = new PipaPanel({
  root: $('pipaPanel'), audio, tr, esc: escapeHtml, onOpen: quietApp, saveScore: openNewScore,
});

const surprise = new SurprisePanel({
  root: $('surprise'),
  audio,
  tr,
  esc: escapeHtml,
  toast: showToast,
  deliver: deliverFiles,
  getScore: () => state.score,
  micSettings: () => ({ rmsThreshold: mic.rmsThreshold }),
  onOpen: quietApp,
  saveScore: openNewScore,
  saveVersion: (score, variant) => {
    addVersion({ ...score, variant });
    showToast(tr('versionKept'));
  },
});

function transposeToC(keepSound) {
  closeOverlays();
  const next = clone(state.score);
  if (!(keepSound ? rewriteScoreInC(next) : moveScoreToC(next, els.selRealKey.value))) {
    showToast(tr('toCRange'), true);
    return;
  }
  if (els.chkKeepOriginal.checked) {
    addVersion(next);
    showToast(tr('toCKept'));
    return;
  }
  stopPlayback();
  pushHistory();
  state.score = next;
  syncMicSettings();
  syncHeaderControls();
  renderScore();
  syncDockState();
  persistScores();
  const mark = state.history[state.history.length - 1];
  showToast(tr('toCDone'), false, {
    label: tr('undo'),
    // Only undo the transposition itself, not a later edit.
    run: () => { if (state.history[state.history.length - 1] === mark) undo(); },
  });
}

function openShortcutsModal() {
  closeOverlays();
  els.drawerBackdrop.classList.remove('hidden');
  els.shortcutsModal.classList.remove('hidden');
}

function toggleExprPopover() {
  const willOpen = els.exprPopover.classList.contains('hidden');
  els.exprPopover.classList.toggle('hidden', !willOpen);
  if (willOpen) renderExpressionPopoverOptions();
}

function showToast(msg, isError = false, action = null) {
  const el = document.createElement('div');
  el.className = 'toast' + (isError ? ' error' : '');
  el.textContent = msg;
  if (action) {
    const btn = document.createElement('button');
    btn.textContent = action.label;
    btn.addEventListener('click', () => { action.run(); el.remove(); });
    el.appendChild(btn);
  }
  els.toastStack.replaceChildren(el);   // one at a time keeps small screens clear
  setTimeout(() => el.remove(), action ? 7000 : 3200);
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
  setupSilentHint();
  els.btnScores.addEventListener('click', openLibrary);
  els.btnLibrary.addEventListener('click', openLibrary);
  els.btnCloseLibrary.addEventListener('click', closeOverlays);
  els.btnShare.addEventListener('click', openExportModal);
  els.btnCloseExport.addEventListener('click', closeOverlays);
  els.btnShortcuts.addEventListener('click', openShortcutsModal);
  els.btnCloseShortcuts.addEventListener('click', closeOverlays);
  els.drawerBackdrop.addEventListener('click', closeOverlays);

  els.btnTour.addEventListener('click', () => {
    closeOverlays();
    tour.start(0);
  });
  els.btnSettings.addEventListener('click', openSettings);
  els.btnSheetMeta.addEventListener('click', openSettings);
  els.btnToC.addEventListener('click', openToCModal);
  els.btnSurprise.addEventListener('click', () => surprise.open());
  els.btnPipa.addEventListener('click', () => pipa.open(state.score.key));
  els.selRealKey.addEventListener('change', updateToCModal);
  els.btnCloseToC.addEventListener('click', closeOverlays);
  els.btnToCMove.addEventListener('click', () => transposeToC(false));
  els.btnToCRewrite.addEventListener('click', () => transposeToC(true));
  els.btnCloseSettings.addEventListener('click', closeOverlays);
  els.btnSavePdf.addEventListener('click', savePdf);
  [[els.btnScopeOne, false], [els.btnScopeAll, true]].forEach(([btn, all]) => btn.addEventListener('click', () => {
    if (state.exportAll === all) return;
    state.exportAll = all;
    openExportModal();
  }));
  els.btnSaveImages.addEventListener('click', () => saveImages(state.pages.map((_, i) => i)));
  els.btnMicOptions.addEventListener('click', () => {
    const open = els.micOptions.classList.toggle('hidden') === false;
    els.btnMicOptions.setAttribute('aria-expanded', String(open));
  });

  phoneQuery.addEventListener('change', placeControls);
  new ResizeObserver(updateDockHeight).observe(els.editorDock);
  // Phones can close a tab without warning, so write any pending edit straight away.
  const flush = () => { if (state.saveTimer) saveNow(); };
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) flush();
    // A context left over from before the phone was locked can come back silent.
    else if (!audio.isPlaying) audio.reset();
  });
  els.btnLang.addEventListener('click', () => {
    state.lang = state.lang === 'zh' ? 'en' : 'zh';
    savePrefs();
    applyLanguage();
    renderScore();
    if (tour.active) tour.render();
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
    state.inputMode = 'insert';
    syncHeaderControls();
    closeOverlays();
    setKeyboardOpen(true);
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
  document.querySelectorAll('[data-input-mode]').forEach(btn => {
    btn.addEventListener('click', () => {
      state.inputMode = btn.dataset.inputMode;
      syncHeaderControls();
      showToast(state.inputMode === 'insert' ? tr('toastModeInsert') : tr('toastModeEdit'));
    });
  });
  document.querySelectorAll('.kb-tab').forEach(btn => btn.addEventListener('click', () => setKbTab(btn.dataset.tab)));
  document.querySelectorAll('[data-quick]').forEach(btn => {
    btn.addEventListener('click', () => toggleNoteField(...btn.dataset.quick.split(':')));
  });
  els.btnEditToggle.addEventListener('click', () => {
    stopPlayback();
    setKeyboardOpen(!state.kbOpen);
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
  els.btnInsertAfter.addEventListener('click', () => insertNoteAfterSelection());
  els.btnDeleteNote.addEventListener('click', deleteSelectedNote);
  els.btnUndo.addEventListener('click', undo);
  els.btnRedo.addEventListener('click', redo);

  // Expression popover
  els.btnExprMenu.addEventListener('click', e => {
    e.stopPropagation();
    toggleExprPopover();
  });
  els.btnClearExpr.addEventListener('click', clearNoteExpression);
  els.btnCloseExpr.addEventListener('click', () => els.exprPopover.classList.add('hidden'));
  els.btnApplyCustomExpr.addEventListener('click', () => {
    setNoteExpr(els.inputCustomExpr.value);
  });
  els.inputCustomExpr.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      setNoteExpr(els.inputCustomExpr.value);
    }
  });

  document.addEventListener('click', e => {
    // Buttons inside redraw themselves on click, so a detached target was also inside.
    if (e.target.isConnected && !els.exprPopover.contains(e.target) && !els.btnExprMenu.contains(e.target)) {
      els.exprPopover.classList.add('hidden');
    }
  });
  els.btnToggleRepeatStart.addEventListener('click', () => {
    const loc = findNoteLocation(state.selectedNoteId);
    if (!loc) return;
    pushHistory();
    loc.measure.repeatStart = !loc.measure.repeatStart;
    renderScore();
    syncDockState();
    persistScores();
  });
  els.btnToggleRepeatEnd.addEventListener('click', () => {
    const loc = findNoteLocation(state.selectedNoteId);
    if (!loc) return;
    pushHistory();
    loc.measure.repeatEnd = !loc.measure.repeatEnd;
    renderScore();
    syncDockState();
    persistScores();
  });
  els.btnToggleLineBreak.addEventListener('click', () => {
    const loc = findNoteLocation(state.selectedNoteId);
    if (!loc) return;
    pushHistory();
    loc.measure.breakAfter = !loc.measure.breakAfter;
    renderScore();
    syncDockState();
    persistScores();
  });
  els.btnInsertMeasureAfter.addEventListener('click', () => {
    addMeasure(true);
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
  });

  // Export / Import modal
  els.btnPrintPdf.addEventListener('click', () => {
    closeOverlays();
    setTimeout(() => window.print(), 120);
  });
  els.btnCopyText.addEventListener('click', async () => {
    els.txtJianpu.value = exportScoreToText(state.score);
    const text = exportVersions().map(v => exportScoreToText(v.score)).join('\n\n');
    try {
      await navigator.clipboard.writeText(text);
      showToast(tr('toastCopied'));
    } catch {
      els.txtJianpu.select();
      document.execCommand('copy');
      showToast(tr('toastCopied'));
    }
  });
  els.btnDownloadJson.addEventListener('click', async () => {
    const files = exportVersions().map(v => new File([JSON.stringify(v.score, null, 2)], `${v.name}.jianpu.json`, { type: 'application/json' }));
    for (let i = 0; i < files.length; i++) {
      if (i) await new Promise(r => setTimeout(r, 350));
      downloadBlob(files[i], files[i].name);
    }
    showToast(tr('toastJsonDl'));
  });
  els.inputLoadJson.addEventListener('change', async () => {
    const file = els.inputLoadJson.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (!parsed.measures || !Array.isArray(parsed.measures)) throw new Error('Invalid score file');
      parsed.id = 'score_' + Date.now().toString(36);
      delete parsed.family;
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
    // The text format has no lyrics or fingerings, so keep them when the notes still line up.
    const before = getAllNotes();
    const after = parsed.measures.flatMap(m => m.notes);
    if (before.length === after.length) {
      after.forEach((n, i) => { n.lyric = n.lyric || before[i].lyric || ''; n.tech = n.tech || before[i].tech || ''; });
    }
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
  if (pipa.isOpen) {
    if (e.key === 'Escape') pipa.close();
    return;
  }
  if (surprise.isOpen) {
    if (e.key === 'Escape') surprise.close();
    return;
  }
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

  if (!els.drawerBackdrop.classList.contains('hidden')) return;
  if ((e.key === ' ' || e.key === 'Enter') && tag === 'BUTTON' && e.target.matches(':focus-visible')) return;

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

  if (e.ctrlKey || e.metaKey || e.altKey) return;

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
