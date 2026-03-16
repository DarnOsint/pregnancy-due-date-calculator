/**
 * Pregnancy Due Date Calculator
 * script.js — all calculation logic, no external dependencies
 *
 * Calculation methods:
 *   LMP:           EDD = LMP + 280 days  (Naegele's rule)
 *   Conception:    EDD = conception + 266 days
 *   IVF Day 5:     EDD = transfer + 261 days
 *   IVF Day 3:     EDD = transfer + 263 days
 *
 * Current week  = Math.floor((today - LMP_equivalent) / 7) + 1
 * Trimesters:
 *   1st = weeks 1-13
 *   2nd = weeks 14-26
 *   3rd = weeks 27-40
 */

'use strict';

/* ============================================================
   Constants
   ============================================================ */

const MS_PER_DAY    = 86_400_000;
const FULL_TERM_WKS = 40;        // reference for progress bar

const MILESTONES = [
  { week: 6,  range: null,   label: 'Heartbeat detectable' },
  { week: 8,  range: null,   label: 'First prenatal appointment' },
  { week: 10, range: [10,13],label: 'First trimester screening / NIPT' },
  { week: 12, range: null,   label: 'NT scan (nuchal translucency)' },
  { week: 16, range: null,   label: '2nd trimester begins — gender may be visible' },
  { week: 19, range: [18,20],label: 'Anatomy ultrasound' },
  { week: 24, range: null,   label: 'Viability milestone' },
  { week: 28, range: null,   label: '3rd trimester begins — glucose test' },
  { week: 36, range: null,   label: 'Baby considered early term' },
  { week: 37, range: null,   label: 'Full term begins' },
  { week: 40, range: null,   label: 'Due date' },
  { week: 42, range: null,   label: 'Post-term' },
];

/* ============================================================
   DOM references
   ============================================================ */

const tabBtns        = document.querySelectorAll('.tab-btn');
const inputPanels    = document.querySelectorAll('.input-panel');
const calcBtn        = document.getElementById('calc-btn');
const errorMsg       = document.getElementById('error-msg');
const resultsSection = document.getElementById('results-section');

const eddDate        = document.getElementById('edd-date');
const eddSub         = document.getElementById('edd-sub');
const statWeeks      = document.getElementById('stat-weeks');
const statTrimester  = document.getElementById('stat-trimester');
const statDaysLeft   = document.getElementById('stat-days-left');
const statConception = document.getElementById('stat-conception');
const conceptionCard = document.getElementById('conception-card');
const progressFill   = document.getElementById('progress-fill');
const progressPct    = document.getElementById('progress-pct');
const milestonesBody = document.getElementById('milestones-body');

/* ============================================================
   State
   ============================================================ */

let currentMethod = 'lmp';   // 'lmp' | 'conception' | 'ivf'

/* ============================================================
   Tab switching
   ============================================================ */

tabBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    const method = btn.dataset.method;
    currentMethod = method;

    // Update tabs
    tabBtns.forEach(b => {
      b.classList.toggle('active', b === btn);
      b.setAttribute('aria-selected', b === btn ? 'true' : 'false');
    });

    // Update panels
    inputPanels.forEach(panel => {
      panel.classList.toggle('active', panel.id === `panel-${method}`);
    });

    // Hide results on method change
    resultsSection.classList.add('hidden');
    errorMsg.classList.add('hidden');
  });
});

/* ============================================================
   Date utilities
   ============================================================ */

/**
 * Parse a date string from <input type="date"> to a local Date
 * at midnight (avoids UTC offset edge cases).
 */
function parseLocalDate(str) {
  if (!str) return null;
  const [y, m, d] = str.split('-').map(Number);
  if (!y || !m || !d) return null;
  const dt = new Date(y, m - 1, d);
  if (isNaN(dt.getTime())) return null;
  return dt;
}

/** Add a number of whole days to a Date, returns new Date. */
function addDays(date, days) {
  return new Date(date.getTime() + days * MS_PER_DAY);
}

/** Difference in whole days: (b - a). */
function diffDays(a, b) {
  return Math.round((b.getTime() - a.getTime()) / MS_PER_DAY);
}

/** Format a Date as "Day, Month Date, Year" e.g. "Thursday, August 14, 2025" */
function formatDateLong(date) {
  return date.toLocaleDateString('en-US', {
    weekday: 'long',
    year:    'numeric',
    month:   'long',
    day:     'numeric',
  });
}

/** Format a Date as "Mon D, YYYY" e.g. "Aug 14, 2025" */
function formatDateShort(date) {
  return date.toLocaleDateString('en-US', {
    year:  'numeric',
    month: 'short',
    day:   'numeric',
  });
}

/* ============================================================
   Core calculation
   ============================================================ */

/**
 * Given a method and relevant date inputs, return an object:
 *   { lmpEquivalent, edd }
 *
 * lmpEquivalent is used to compute gestational age from LMP baseline.
 */
function computeEDD() {
  let lmpEquivalent = null;   // the LMP date (real or equivalent)
  let edd           = null;

  if (currentMethod === 'lmp') {
    const lmp = parseLocalDate(document.getElementById('lmp-date').value);
    if (!lmp) return null;
    lmpEquivalent = lmp;
    edd = addDays(lmp, 280);

  } else if (currentMethod === 'conception') {
    const conception = parseLocalDate(document.getElementById('conception-date').value);
    if (!conception) return null;
    edd = addDays(conception, 266);
    // LMP equivalent = conception - 14 days (approx ovulation)
    lmpEquivalent = addDays(conception, -14);

  } else if (currentMethod === 'ivf') {
    const transfer  = parseLocalDate(document.getElementById('ivf-date').value);
    if (!transfer) return null;
    const ivfType   = document.querySelector('input[name="ivf-type"]:checked').value;
    const offsetToEDD = ivfType === 'day3' ? 263 : 261;
    edd = addDays(transfer, offsetToEDD);
    // LMP equivalent: Day5 → subtract 19 days, Day3 → subtract 17 days
    const offsetToLMP = ivfType === 'day3' ? 17 : 19;
    lmpEquivalent = addDays(transfer, -offsetToLMP);
  }

  return { lmpEquivalent, edd };
}

/* ============================================================
   Trimester helper
   ============================================================ */

function getTrimesterLabel(week) {
  if (week <= 13)  return '1st Trimester';
  if (week <= 26)  return '2nd Trimester';
  return '3rd Trimester';
}

function getTrimesterShort(week) {
  if (week <= 13)  return '1st';
  if (week <= 26)  return '2nd';
  return '3rd';
}

/* ============================================================
   Milestone date for a given week number (from LMP)
   ============================================================ */

function milestoneDate(lmpEquivalent, week) {
  // Milestone at start of the given week
  return addDays(lmpEquivalent, (week - 1) * 7);
}

/* ============================================================
   Render results
   ============================================================ */

function renderResults({ lmpEquivalent, edd }) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // Days from LMP to today = gestational age in days
  const gestationalDays = diffDays(lmpEquivalent, today);

  // Current week of pregnancy (week 1 = days 0-6 from LMP)
  const currentWeek = Math.max(1, Math.floor(gestationalDays / 7) + 1);
  const currentDay  = gestationalDays % 7;   // extra days within current week

  // Days until EDD (negative if past EDD)
  const daysUntilEDD = diffDays(today, edd);

  // Progress percentage (0-100), capped
  const totalDays    = 280; // LMP to EDD
  const daysElapsed  = Math.min(Math.max(gestationalDays, 0), totalDays);
  const pct          = Math.round((daysElapsed / totalDays) * 100);

  /* ---- EDD hero ---- */
  eddDate.textContent = formatDateLong(edd);

  if (gestationalDays < 0) {
    eddSub.textContent = 'Your calculated start date is in the future.';
  } else if (daysUntilEDD < 0) {
    eddSub.textContent = `${Math.abs(daysUntilEDD)} day${Math.abs(daysUntilEDD) !== 1 ? 's' : ''} past estimated due date`;
  } else if (daysUntilEDD === 0) {
    eddSub.textContent = 'Today is your estimated due date!';
  } else {
    eddSub.textContent = `${daysUntilEDD} day${daysUntilEDD !== 1 ? 's' : ''} from today`;
  }

  /* ---- Stat: weeks along ---- */
  if (gestationalDays < 0) {
    statWeeks.textContent = '—';
  } else {
    statWeeks.textContent = `${currentWeek}w ${currentDay}d`;
  }

  /* ---- Stat: trimester ---- */
  statTrimester.textContent = gestationalDays >= 0
    ? getTrimesterShort(currentWeek)
    : '—';

  /* ---- Stat: days left ---- */
  if (daysUntilEDD < 0) {
    statDaysLeft.textContent = `+${Math.abs(daysUntilEDD)}`;
  } else {
    statDaysLeft.textContent = daysUntilEDD === 0 ? 'Today!' : daysUntilEDD;
  }

  /* ---- Stat: conception estimate (only for LMP method) ---- */
  if (currentMethod === 'lmp') {
    conceptionCard.classList.remove('hidden');
    const estConception = addDays(lmpEquivalent, 14);
    statConception.textContent = formatDateShort(estConception);
  } else {
    conceptionCard.classList.add('hidden');
  }

  /* ---- Progress bar ---- */
  // Animate after slight delay to allow DOM paint
  setTimeout(() => {
    progressFill.style.width = `${pct}%`;
    if (pct > 0) {
      progressFill.classList.add('has-value');
    } else {
      progressFill.classList.remove('has-value');
    }
  }, 80);
  progressPct.textContent = `${pct}%`;

  /* ---- Milestones table ---- */
  milestonesBody.innerHTML = '';

  MILESTONES.forEach(ms => {
    const msDate = milestoneDate(lmpEquivalent, ms.week);
    const isPast    = today > msDate;
    const isCurrent = !isPast && today >= addDays(msDate, -7);

    const weekText = ms.range
      ? `Wks ${ms.range[0]}–${ms.range[1]}`
      : `Week ${ms.week}`;

    // Status logic
    let statusClass, statusText, statusIcon;
    if (daysUntilEDD === 0 && ms.week === 40) {
      statusClass = 'due';     statusText = '🎉 Due Today!'; statusIcon = '';
    } else if (isPast) {
      statusClass = 'past';    statusText = 'Passed';        statusIcon = '✓';
    } else if (isCurrent) {
      statusClass = 'current'; statusText = 'Coming Up';     statusIcon = '→';
    } else {
      statusClass = 'upcoming'; statusText = 'Upcoming';     statusIcon = '';
    }

    const tr = document.createElement('tr');
    if (isPast)    tr.classList.add('milestone-past');
    if (isCurrent) tr.classList.add('milestone-current');

    tr.innerHTML = `
      <td class="milestone-name">${escapeHTML(ms.label)}</td>
      <td><span class="week-badge">${escapeHTML(weekText)}</span></td>
      <td>${formatDateShort(msDate)}</td>
      <td>
        <span class="status-badge ${statusClass}">
          ${statusIcon ? `<span>${statusIcon}</span>` : ''}
          ${escapeHTML(statusText)}
        </span>
      </td>
    `;
    milestonesBody.appendChild(tr);
  });
}

/* ============================================================
   Simple HTML escape
   ============================================================ */

function escapeHTML(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/* ============================================================
   Validate inputs
   ============================================================ */

function getActiveDate() {
  if (currentMethod === 'lmp') {
    return document.getElementById('lmp-date').value;
  } else if (currentMethod === 'conception') {
    return document.getElementById('conception-date').value;
  } else {
    return document.getElementById('ivf-date').value;
  }
}

/* ============================================================
   Main handler
   ============================================================ */

calcBtn.addEventListener('click', () => {
  errorMsg.classList.add('hidden');

  const dateValue = getActiveDate();
  if (!dateValue) {
    errorMsg.textContent = 'Please enter a valid date to continue.';
    errorMsg.classList.remove('hidden');
    resultsSection.classList.add('hidden');
    return;
  }

  const result = computeEDD();
  if (!result) {
    errorMsg.textContent = 'Something went wrong with that date. Please check and try again.';
    errorMsg.classList.remove('hidden');
    resultsSection.classList.add('hidden');
    return;
  }

  // Sanity check: LMP shouldn't be too far in the future (> 14 days)
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const lmpDiff = diffDays(result.lmpEquivalent, today);
  if (lmpDiff < -14) {
    errorMsg.textContent = 'That date appears to be too far in the future. Please double-check your input.';
    errorMsg.classList.remove('hidden');
    resultsSection.classList.add('hidden');
    return;
  }

  // Show results
  resultsSection.classList.remove('hidden');
  renderResults(result);

  // Smooth scroll to results on mobile
  setTimeout(() => {
    resultsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, 100);
});

/* ============================================================
   Allow pressing Enter in date inputs to trigger calculation
   ============================================================ */

document.querySelectorAll('.date-input').forEach(input => {
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter') calcBtn.click();
  });
});

/* ============================================================
   Set max date for date inputs to today (LMP/conception/IVF
   should not be in the future beyond reasonable bounds)
   ============================================================ */

(function setMaxDates() {
  const today = new Date();
  const yyyy  = today.getFullYear();
  const mm    = String(today.getMonth() + 1).padStart(2, '0');
  const dd    = String(today.getDate()).padStart(2, '0');
  const todayStr = `${yyyy}-${mm}-${dd}`;

  document.getElementById('lmp-date').setAttribute('max', todayStr);
  document.getElementById('conception-date').setAttribute('max', todayStr);
  document.getElementById('ivf-date').setAttribute('max', todayStr);
})();
