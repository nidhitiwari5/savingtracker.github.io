/* =============================================
   SMART SAVINGS GOAL TRACKER — script.js
   ============================================= */

// ── State ──────────────────────────────────────
let goals = [];
let chartAnimFrame = null;

// ── Tips ───────────────────────────────────────
const TIPS = [
  "Track small expenses daily — tiny leaks sink great ships.",
  "Automate your savings the day your salary arrives.",
  "Avoid impulse purchases: wait 24 hours before buying.",
  "Set realistic financial goals to stay motivated.",
  "Review your subscriptions every month and cancel unused ones.",
  "Use the 50/30/20 rule: needs, wants, and savings.",
  "Cook at home more often — it's the easiest way to save.",
  "Every ₹100 saved today grows with compound interest over time.",
  "Keep an emergency fund equal to 3–6 months of expenses.",
  "Compare prices before every major purchase.",
  "Invest idle savings rather than letting them sit.",
  "Increase your savings rate by 1% every 3 months.",
];

// ── Palette for Chart ──────────────────────────
const PALETTE = [
  "#1db954","#4ade80","#f0c040","#60a5fa","#f472b6",
  "#a78bfa","#fb923c","#34d399","#e05c5c","#38bdf8",
];

// ── Init ───────────────────────────────────────
function init() {
  loadTheme();
  loadGoals();
  renderAll();
  bindEvents();
}

// ── Events ─────────────────────────────────────
function bindEvents() {
  document.getElementById("addGoalBtn").addEventListener("click", handleAddGoal);
  document.getElementById("themeToggle").addEventListener("click", toggleTheme);
  document.getElementById("headerTipBtn").addEventListener("click", showTip);

  // Enter key in form
  ["goalName","targetAmount","currentSavings","deadline"].forEach(id => {
    document.getElementById(id).addEventListener("keydown", e => {
      if (e.key === "Enter") handleAddGoal();
    });
  });
}

// ── Theme ──────────────────────────────────────
function loadTheme() {
  const saved = localStorage.getItem("ssgt_theme") || "light";
  if (saved === "dark") applyDark(); else applyLight();
}

function applyDark() {
  document.body.classList.add("dark-mode");
  document.body.classList.remove("light-mode");
  document.getElementById("toggleLabel").textContent = "Light";
  localStorage.setItem("ssgt_theme", "dark");
}

function applyLight() {
  document.body.classList.remove("dark-mode");
  document.body.classList.add("light-mode");
  document.getElementById("toggleLabel").textContent = "Dark";
  localStorage.setItem("ssgt_theme", "light");
}

function toggleTheme() {
  if (document.body.classList.contains("dark-mode")) applyLight();
  else applyDark();
  // Redraw chart with new colors
  setTimeout(drawOverviewChart, 50);
}

// ── Storage ────────────────────────────────────
function saveGoals() {
  localStorage.setItem("ssgt_goals", JSON.stringify(goals));
}

function loadGoals() {
  try {
    goals = JSON.parse(localStorage.getItem("ssgt_goals")) || [];
  } catch { goals = []; }
}

// ── Add Goal ───────────────────────────────────
function handleAddGoal() {
  const name    = document.getElementById("goalName").value.trim();
  const target  = parseFloat(document.getElementById("targetAmount").value);
  const current = parseFloat(document.getElementById("currentSavings").value) || 0;
  const months  = parseInt(document.getElementById("deadline").value);
  const errEl   = document.getElementById("formError");

  // Validate
  if (!name)             return setError(errEl, "Please enter a goal name.");
  if (!target || target <= 0) return setError(errEl, "Target amount must be positive.");
  if (current < 0)       return setError(errEl, "Current savings can't be negative.");
  if (current > target)  return setError(errEl, "Savings can't exceed target amount.");
  if (!months || months < 1) return setError(errEl, "Deadline must be at least 1 month.");

  errEl.textContent = "";

  const goal = {
    id: Date.now(),
    name,
    target,
    current,
    months,
    createdAt: new Date().toISOString(),
  };

  goals.push(goal);
  saveGoals();
  renderAll();
  clearForm();

  // If already at 100%, celebrate!
  if (current >= target) {
    setTimeout(() => triggerConfetti(), 400);
  }
}

function setError(el, msg) {
  el.textContent = msg;
  el.style.animation = "none";
  el.offsetHeight; // reflow
  el.style.animation = "";
}

function clearForm() {
  ["goalName","targetAmount","currentSavings","deadline"].forEach(id => {
    document.getElementById(id).value = "";
  });
}

// ── Calculations ────────────────────────────────
function calcProgress(goal) {
  return Math.min((goal.current / goal.target) * 100, 100);
}

function calcMonthlySaving(goal) {
  const remaining = goal.target - goal.current;
  return remaining <= 0 ? 0 : remaining / goal.months;
}

function getMilestone(pct) {
  if (pct >= 100) return "🎉 Goal achieved!";
  if (pct >= 75)  return "🔥 Almost at your goal!";
  if (pct >= 50)  return "⚡ Halfway there!";
  if (pct >= 25)  return "👍 Great start!";
  return "🌱 Start saving regularly.";
}

function getPrediction(goal) {
  if (goal.current >= goal.target) return null;
  const monthlySaving = calcMonthlySaving(goal);
  const remaining = goal.target - goal.current;
  if (monthlySaving <= 0) return null;
  const monthsNeeded = remaining / monthlySaving;
  return `You will reach this goal in ${monthsNeeded.toFixed(1)} months if you save ₹${fmt(monthlySaving)} per month.`;
}

function isOnTime(goal) {
  // "behind schedule" = monthly saving needed > what a typical on-track saver would do
  // We simply check if months remaining is too few relative to remaining amount
  const monthlySaving = calcMonthlySaving(goal);
  const suggestedMin = (goal.target / goal.months); // ideal monthly if started from 0
  return monthlySaving <= suggestedMin * 1.1; // within 10% buffer = fine
}

function fmt(n) {
  return Math.ceil(n).toLocaleString("en-IN");
}

// ── Update Savings ──────────────────────────────
function updateSavings(id) {
  const input = document.getElementById("updateInput_" + id);
  if (!input) return;
  const val = parseFloat(input.value);
  if (isNaN(val) || val < 0) return;

  const goal = goals.find(g => g.id === id);
  if (!goal) return;

  const wasAchieved = goal.current >= goal.target;
  goal.current = Math.min(val, goal.target);
  saveGoals();
  renderAll();

  // Confetti on fresh achievement
  if (!wasAchieved && goal.current >= goal.target) {
    setTimeout(() => triggerConfetti(), 300);
  }
}

// ── Delete Goal ────────────────────────────────
function deleteGoal(id) {
  const card = document.getElementById("card_" + id);
  if (card) {
    card.style.transition = "opacity 0.3s, transform 0.3s";
    card.style.opacity = "0";
    card.style.transform = "scale(0.95)";
    setTimeout(() => {
      goals = goals.filter(g => g.id !== id);
      saveGoals();
      renderAll();
    }, 300);
  }
}

// ── Render ─────────────────────────────────────
function renderAll() {
  renderSummary();
  renderGoals();
  updateChart();
}

function renderSummary() {
  const totalGoals    = goals.length;
  const totalSaved    = goals.reduce((s, g) => s + g.current, 0);
  const totalTarget   = goals.reduce((s, g) => s + g.target, 0);
  const goalsAchieved = goals.filter(g => g.current >= g.target).length;

  document.getElementById("totalGoals").textContent    = totalGoals;
  document.getElementById("totalSaved").textContent    = "₹" + fmt(totalSaved);
  document.getElementById("totalTarget").textContent   = "₹" + fmt(totalTarget);
  document.getElementById("goalsAchieved").textContent = goalsAchieved;

  const sub = goals.length === 0
    ? "No goals yet — add one to get started."
    : goals.length + " goal" + (goals.length > 1 ? "s" : "") + " tracked";
  document.getElementById("goalCount").textContent = sub;
}

function renderGoals() {
  const grid = document.getElementById("goalsGrid");
  grid.innerHTML = "";

  if (goals.length === 0) {
    grid.innerHTML = `
      <div class="empty-state" id="emptyState">
        <div class="empty-icon">◎</div>
        <p>Your savings goals will appear here.</p>
      </div>`;
    return;
  }

  goals.forEach((goal, idx) => {
    const pct         = calcProgress(goal);
    const monthly     = calcMonthlySaving(goal);
    const milestone   = getMilestone(pct);
    const prediction  = getPrediction(goal);
    const achieved    = pct >= 100;
    const behind      = !achieved && !isOnTime(goal);

    const badge = achieved ? 'badge-achieved">Achieved'
                : behind   ? 'badge-behind">Behind'
                           : 'badge-active">Active';

    // Smart suggestion: if behind, show extra daily saving
    let suggestionHtml = "";
    if (behind && !achieved) {
      const extraPerMonth = monthly * 0.2; // 20% more
      const monthsSaved   = Math.max(1, Math.floor(extraPerMonth * goal.months / goal.target));
      const remaining     = goal.target - goal.current;
      const neededMonthly = remaining / goal.months;
      suggestionHtml = `
        <div class="card-warning">⚠ You need ₹${fmt(neededMonthly)} /month to stay on track.</div>
        <div class="card-suggestion">💡 Save ₹${fmt(extraPerMonth / 30)} extra/day → reach your goal ${monthsSaved} month${monthsSaved > 1 ? "s" : ""} earlier.</div>`;
    }

    const celebHtml = achieved
      ? `<div class="card-celebration">🎉 Congratulations! You achieved your goal.</div>`
      : "";

    const color = PALETTE[idx % PALETTE.length];

    const card = document.createElement("div");
    card.className = "goal-card" + (achieved ? " achieved" : "");
    card.id = "card_" + goal.id;
    card.style.animationDelay = (idx * 0.06) + "s";

    card.innerHTML = `
      <div class="card-header">
        <div class="card-name">${escHtml(goal.name)}</div>
        <span class="card-badge ${badge}</span>
      </div>

      <div class="card-amounts">
        <span class="amount-saved">₹${fmt(goal.current)} saved</span>
        <span>of ₹${fmt(goal.target)}</span>
      </div>

      <div class="progress-wrap">
        <div class="progress-bar ${achieved ? "achieved-bar" : ""}" id="bar_${goal.id}" style="width:0%"></div>
      </div>
      <div class="progress-pct" id="pct_${goal.id}">0%</div>

      <div class="card-milestone">${milestone}</div>

      ${celebHtml}
      ${suggestionHtml}

      <div class="card-divider"></div>

      <div class="card-info">
        <div class="info-row">
          <span class="info-label">Monthly needed</span>
          <span class="info-value">₹${fmt(monthly)}</span>
        </div>
        <div class="info-row">
          <span class="info-label">Deadline</span>
          <span class="info-value">${goal.months} month${goal.months > 1 ? "s" : ""}</span>
        </div>
        <div class="info-row">
          <span class="info-label">Remaining</span>
          <span class="info-value">₹${fmt(Math.max(0, goal.target - goal.current))}</span>
        </div>
      </div>

      ${prediction && !achieved ? `<div class="card-prediction">📅 ${prediction}</div>` : ""}

      <div class="savings-update">
        <input type="number" id="updateInput_${goal.id}" placeholder="Update savings (₹)" min="0" max="${goal.target}" />
        <button class="update-btn" onclick="updateSavings(${goal.id})">Update</button>
      </div>

      <button class="delete-btn" onclick="deleteGoal(${goal.id})">Remove Goal</button>
    `;

    grid.appendChild(card);

    // Animate progress bar after DOM insert
    requestAnimationFrame(() => {
      setTimeout(() => {
        const bar = document.getElementById("bar_" + goal.id);
        const pctEl = document.getElementById("pct_" + goal.id);
        if (bar) bar.style.width = pct.toFixed(1) + "%";
        if (pctEl) pctEl.textContent = pct.toFixed(1) + "%";
      }, 80 + idx * 60);
    });
  });
}

// ── Chart ──────────────────────────────────────
function updateChart() {
  const panel = document.getElementById("chartPanel");
  if (goals.length === 0) {
    panel.style.display = "none";
    return;
  }
  panel.style.display = "block";
  drawOverviewChart();
}

function drawOverviewChart() {
  const canvas = document.getElementById("overviewChart");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const size = 240;
  canvas.width  = size;
  canvas.height = size;

  const cx = size / 2;
  const cy = size / 2;
  const outerR = 90;
  const innerR = 55;

  // Background ring
  const isDark = document.body.classList.contains("dark-mode");
  const ringBg = isDark ? "#2a2d2a" : "#e8ebe4";

  ctx.clearRect(0, 0, size, size);

  // Total saved vs remaining overall
  const totalSaved   = goals.reduce((s, g) => s + g.current, 0);
  const totalTarget  = goals.reduce((s, g) => s + g.target, 0);
  const totalRemain  = Math.max(0, totalTarget - totalSaved);

  const segments = [];
  goals.forEach((g, i) => {
    if (g.current > 0) segments.push({ value: g.current, color: PALETTE[i % PALETTE.length], label: g.name + " (saved)" });
  });
  if (totalRemain > 0) segments.push({ value: totalRemain, color: ringBg, label: "Remaining" });

  const total = segments.reduce((s, sg) => s + sg.value, 0);
  if (total === 0) return;

  let startAngle = -Math.PI / 2;
  segments.forEach(seg => {
    const sweep = (seg.value / total) * 2 * Math.PI;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, outerR, startAngle, startAngle + sweep);
    ctx.closePath();
    ctx.fillStyle = seg.color;
    ctx.fill();
    startAngle += sweep;
  });

  // Inner hole
  ctx.beginPath();
  ctx.arc(cx, cy, innerR, 0, 2 * Math.PI);
  ctx.fillStyle = isDark ? "#181a18" : "#ffffff";
  ctx.fill();

  // Center text
  const pct = totalTarget > 0 ? Math.round((totalSaved / totalTarget) * 100) : 0;
  ctx.fillStyle = isDark ? "#e8ebe4" : "#1a1c18";
  ctx.font = "bold 22px 'DM Sans', sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(pct + "%", cx, cy - 8);
  ctx.font = "11px 'DM Sans', sans-serif";
  ctx.fillStyle = isDark ? "#9aad96" : "#5a5d54";
  ctx.fillText("overall", cx, cy + 12);

  // Legend
  const legend = document.getElementById("chartLegend");
  legend.innerHTML = "";
  goals.forEach((g, i) => {
    const li = document.createElement("div");
    li.className = "legend-item";
    li.innerHTML = `<span class="legend-dot" style="background:${PALETTE[i % PALETTE.length]}"></span>${escHtml(g.name)}`;
    legend.appendChild(li);
  });
}

// ── Tips ───────────────────────────────────────
function showTip() {
  const tip  = TIPS[Math.floor(Math.random() * TIPS.length)];
  const banner = document.getElementById("tipBanner");
  const text   = document.getElementById("tipText");
  text.textContent = tip;
  banner.style.display = "flex";
}

function closeTip() {
  const banner = document.getElementById("tipBanner");
  banner.style.animation = "none";
  banner.offsetHeight;
  banner.style.transition = "opacity 0.3s";
  banner.style.opacity    = "0";
  setTimeout(() => {
    banner.style.display  = "none";
    banner.style.opacity  = "1";
    banner.style.animation = "";
  }, 300);
}

// ── Confetti ───────────────────────────────────
function triggerConfetti() {
  const container = document.getElementById("confetti-container");
  const colors    = ["#1db954","#f0c040","#60a5fa","#f472b6","#a78bfa","#fb923c","#ffffff"];
  const count     = 120;

  for (let i = 0; i < count; i++) {
    const el = document.createElement("div");
    el.className = "confetti-piece";
    const size  = 6 + Math.random() * 10;
    const color = colors[Math.floor(Math.random() * colors.length)];
    const left  = Math.random() * 100;
    const dur   = 2.5 + Math.random() * 2;
    const delay = Math.random() * 0.8;
    const rotate= Math.random() > 0.5 ? "rotate" : "skew";

    el.style.cssText = `
      left: ${left}%;
      width: ${size}px;
      height: ${size}px;
      background: ${color};
      border-radius: ${Math.random() > 0.5 ? "50%" : "2px"};
      animation-duration: ${dur}s;
      animation-delay: ${delay}s;
      opacity: 0.9;
    `;
    container.appendChild(el);
    setTimeout(() => el.remove(), (dur + delay) * 1000 + 100);
  }
}

// ── Helpers ────────────────────────────────────
function escHtml(str) {
  const d = document.createElement("div");
  d.appendChild(document.createTextNode(str));
  return d.innerHTML;
}

// ── Boot ───────────────────────────────────────
document.addEventListener("DOMContentLoaded", init);
