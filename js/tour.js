// First-time interactive spotlight walkthrough tour (bilingual zh / en)

export const TOUR_STORAGE_KEY = 'pipa_jianpu_tour_done_v1';

// One entry per text step in i18n `tourSteps`. A null selector shows a centred card.
const STEPS = [
  { id: 'welcome',  selector: null },
  { id: 'score',    selector: '.score-line .measure' },
  { id: 'keyboard', selector: '#kb' },
  { id: 'mic',      selector: '#btnMic' },
  { id: 'play',     selector: '#btnPlay' },
  { id: 'export',   selector: '#btnShare' },
  { id: 'settings', selector: '#btnSettings' },
];

export class WalkthroughTour {
  constructor({ getStrings, getLang, onToggleLang, onStep, onFinish }) {
    this.getStrings = getStrings;
    this.getLang = getLang;
    this.onToggleLang = onToggleLang;
    this.onStep = onStep;
    this.onFinish = onFinish;
    this.index = 0;
    this.active = false;

    this.root = null;
    this.backdrop = null;
    this.spotlight = null;
    this.card = null;

    this._onResize = () => { if (this.active) this._position(); };
    this._onKeydown = e => this._handleKey(e);
  }

  hasCompleted() {
    try { return localStorage.getItem(TOUR_STORAGE_KEY) === '1'; } catch { return false; }
  }

  markCompleted() {
    try { localStorage.setItem(TOUR_STORAGE_KEY, '1'); } catch {}
  }

  start(stepIndex = 0) {
    this.index = Math.max(0, Math.min(STEPS.length - 1, stepIndex));
    this.active = true;
    this._ensureDOM();
    this.root.classList.remove('hidden');
    window.addEventListener('resize', this._onResize);
    window.addEventListener('scroll', this._onResize, true);
    window.addEventListener('keydown', this._onKeydown, true);
    this.render();
  }

  stop(completed = true) {
    if (!this.active) return;
    this.active = false;
    if (completed) this.markCompleted();
    if (this.root) this.root.classList.add('hidden');
    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('scroll', this._onResize, true);
    window.removeEventListener('keydown', this._onKeydown, true);
    this.onFinish?.();
  }

  _ensureDOM() {
    if (this.root) return;
    const root = document.createElement('div');
    root.id = 'tourOverlay';
    root.className = 'tour-overlay hidden no-print';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-labelledby', 'tourTitle');
    root.setAttribute('aria-describedby', 'tourBody');
    root.innerHTML = `
      <div class="tour-backdrop"></div>
      <div class="tour-spotlight" id="tourSpotlight" aria-hidden="true"></div>
      <div class="tour-card" id="tourCard">
        <div class="tour-card-top">
          <span class="tour-badge" id="tourBadge"></span>
          <div class="tour-top-right">
            <button type="button" class="tour-lang-btn" id="tourLangBtn"></button>
            <button type="button" class="tour-skip-btn" id="tourSkipBtn"></button>
          </div>
        </div>
        <h3 class="tour-title" id="tourTitle"></h3>
        <p class="tour-body" id="tourBody"></p>
        <div class="tour-footer">
          <div class="tour-dots" id="tourDots"></div>
          <div class="tour-actions">
            <button type="button" class="secondary-btn tour-nav-btn" id="tourBackBtn"></button>
            <button type="button" class="primary-btn tour-nav-btn" id="tourNextBtn"></button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(root);

    this.root = root;
    this.backdrop = root.querySelector('.tour-backdrop');
    this.spotlight = root.querySelector('#tourSpotlight');
    this.card = root.querySelector('#tourCard');

    root.querySelector('#tourSkipBtn').addEventListener('click', () => this.stop(true));
    this.backdrop.addEventListener('click', () => this._go(1));
    root.querySelector('#tourLangBtn').addEventListener('click', () => {
      this.onToggleLang?.();
      this.render();
    });
    root.querySelector('#tourBackBtn').addEventListener('click', () => this._go(-1));
    root.querySelector('#tourNextBtn').addEventListener('click', () => this._go(1));
  }

  _go(delta) {
    const next = this.index + delta;
    if (next < 0) return;
    if (next >= STEPS.length) {
      this.stop(true);
      return;
    }
    this.index = next;
    this.render();
  }

  render() {
    if (!this.active || !this.root) return;
    const s = this.getStrings();
    const steps = s.steps || [];
    const step = steps[this.index] || steps[0];
    if (!step) return;

    const total = steps.length;
    const isFirst = this.index === 0;
    const isLast = this.index === total - 1;

    this.root.querySelector('#tourBadge').textContent = `${step.badge} · ${s.stepCount.replace('{i}', this.index + 1).replace('{n}', total)}`;
    this.root.querySelector('#tourTitle').textContent = step.title;
    this.root.querySelector('#tourBody').textContent = step.body;
    this.root.querySelector('#tourSkipBtn').textContent = s.skip;
    this.root.querySelector('#tourLangBtn').textContent = this.getLang() === 'zh' ? 'EN' : '中文';

    const backBtn = this.root.querySelector('#tourBackBtn');
    backBtn.textContent = s.back;
    backBtn.classList.toggle('hidden', isFirst);

    const nextBtn = this.root.querySelector('#tourNextBtn');
    nextBtn.textContent = isLast ? s.finish : s.next;

    const dotsEl = this.root.querySelector('#tourDots');
    dotsEl.innerHTML = steps
      .map((_, i) => `<button type="button" class="tour-dot${i === this.index ? ' active' : ''}" data-dot="${i}" aria-label="${i + 1}"></button>`)
      .join('');
    dotsEl.querySelectorAll('.tour-dot').forEach(dot => {
      dot.addEventListener('click', () => {
        this.index = Number(dot.dataset.dot);
        this.render();
      });
    });

    const { id, selector } = STEPS[this.index];
    this.onStep?.(id);
    nextBtn.focus({ preventScroll: true });
    if (id === 'score') {
      document.querySelector(selector)?.scrollIntoView({ block: 'center' });
    }
    // Layout may still be settling after onStep opened or closed the keyboard.
    this._position();
    requestAnimationFrame(() => this._position());
  }

  _position() {
    if (!this.active || !this.card || !this.spotlight) return;
    const selector = STEPS[this.index].selector;
    const target = selector ? document.querySelector(selector) : null;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const isMobile = vw <= 640;

    if (!target) {
      // Centered welcome card
      this.spotlight.classList.add('is-hidden');
      this.backdrop.classList.remove('dim-cutout');
      this.card.classList.add('is-centered');
      this.card.classList.remove('is-mobile-sheet');
      this.card.style.top = '';
      this.card.style.left = '';
      this.card.style.bottom = '';
      this.card.style.right = '';
      return;
    }

    const r = target.getBoundingClientRect();
    const pad = 6;
    const left = Math.max(4, r.left - pad);
    const top = Math.max(4, r.top - pad);
    const width = Math.min(vw - left - 4, r.width + pad * 2);
    const height = Math.min(vh - top - 4, r.height + pad * 2);

    this.spotlight.classList.remove('is-hidden');
    this.spotlight.style.left = `${left}px`;
    this.spotlight.style.top = `${top}px`;
    this.spotlight.style.width = `${Math.max(24, width)}px`;
    this.spotlight.style.height = `${Math.max(24, height)}px`;
    this.backdrop.classList.add('dim-cutout');

    this.card.classList.remove('is-centered');

    if (isMobile) {
      // On phones, anchor cleanly opposite the highlighted element so nothing overlaps
      this.card.classList.add('is-mobile-sheet');
      this.card.style.left = '12px';
      this.card.style.right = '12px';
      if (r.top + r.height / 2 > vh * 0.55) {
        this.card.style.top = '14px';
        this.card.style.bottom = 'auto';
      } else {
        this.card.style.top = 'auto';
        this.card.style.bottom = 'max(14px, env(safe-area-inset-bottom))';
      }
      return;
    }

    this.card.classList.remove('is-mobile-sheet');
    this.card.style.right = '';
    this.card.style.bottom = '';

    const cardRect = this.card.getBoundingClientRect();
    const cardW = Math.min(390, vw - 24);
    const cardH = cardRect.height || 195;

    let cardTop = r.bottom + 14;
    if (cardTop + cardH > vh - 16) {
      cardTop = r.top - cardH - 14;
    }
    if (cardTop < 14) {
      cardTop = Math.max(14, Math.min(vh - cardH - 14, (vh - cardH) / 2));
    }

    let cardLeft = r.left + r.width / 2 - cardW / 2;
    cardLeft = Math.max(14, Math.min(vw - cardW - 14, cardLeft));

    this.card.style.top = `${Math.round(cardTop)}px`;
    this.card.style.left = `${Math.round(cardLeft)}px`;
  }

  _handleKey(e) {
    if (!this.active) return;
    // Nothing typed during the tour may reach the score behind it.
    e.stopImmediatePropagation();
    const onButton = e.target.closest?.('.tour-card button');
    if (e.key === 'Escape') {
      e.preventDefault();
      this.stop(true);
    } else if (e.key === 'ArrowRight' || (e.key === 'Enter' && !onButton)) {
      e.preventDefault();
      this._go(1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      this._go(-1);
    } else if (e.key === 'Tab') {
      const items = [...this.card.querySelectorAll('button:not(.hidden)')];
      const at = items.indexOf(document.activeElement);
      e.preventDefault();
      items[(at + (e.shiftKey ? -1 : 1) + items.length) % items.length].focus();
    }
  }
}
