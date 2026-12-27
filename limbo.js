const limboBetInput = document.getElementById('limbo-bet-amount');
const limboTargetInput = document.getElementById('limbo-target');
const limboChanceInput = document.getElementById('limbo-chance');
const limboAction = document.getElementById('limbo-action');
const limboMessage = document.getElementById('limbo-message');
const limboResult = document.getElementById('limbo-result');
const limboResultLabel = document.getElementById('limbo-result-label');
const limboInstant = document.getElementById('limbo-instant');
let limboBusy = false;
let limboAutoRunning = false;

function limboClampTarget(value) {
  return Math.max(1.01, Math.min(1000000, Number(value) || 1.01));
}

function limboClampChance(value) {
  return Math.max(99 / 1000000, Math.min(99 / 1.01, Number(value) || 99 / 1000000));
}

function limboSyncFields(source) {
  if (source === 'chance') {
    const chance = limboClampChance(limboChanceInput.value);
    limboChanceInput.value = chance.toFixed(8);
    limboTargetInput.value = limboClampTarget(99 / chance).toFixed(2);
  } else {
    const target = limboClampTarget(limboTargetInput.value);
    limboTargetInput.value = target.toFixed(2);
    limboChanceInput.value = (99 / target).toFixed(8);
  }
}

function limboMoney(value) {
  return '$' + (Number(value) || 0).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});
}

function limboMultiplier(value) {
  return Number(value).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2}) + '×';
}

function limboReadStats() {
  try {
    const data = JSON.parse(localStorage.getItem('limboStats') || '{}');
    return {
      profit: Number(data.profit) || 0,
      wagered: Number(data.wagered) || 0,
      wins: Number(data.wins) || 0,
      losses: Number(data.losses) || 0,
      points: Array.isArray(data.points) && data.points.length ? data.points : [{value: 0, time: Date.now()}]
    };
  } catch {
    return {profit: 0, wagered: 0, wins: 0, losses: 0, points: [{value: 0, time: Date.now()}]};
  }
}

function limboRenderStats(stats = limboReadStats()) {
  if (window.combinedStatsView) { window.combinedStatsView.render(); return; }
  document.getElementById('stats-profit').textContent = limboMoney(stats.profit);
  document.getElementById('stats-profit').classList.toggle('negative', stats.profit < 0);
  document.getElementById('stats-wagered').textContent = limboMoney(stats.wagered);
  document.getElementById('stats-wins').textContent = stats.wins;
  document.getElementById('stats-losses').textContent = stats.losses;
  const canvas = document.getElementById('stats-canvas');
  const ctx = canvas.getContext('2d');
  const width = canvas.width, height = canvas.height;
  const values = stats.points.map(point => Number(point.value) || 0);
  const low = Math.min(0, ...values), high = Math.max(0, ...values), span = high - low || 1;
  const x = index => 14 + index * (width - 28) / Math.max(1, values.length - 1);
  const y = value => height - 16 - (value - low) / span * (height - 32);
  ctx.clearRect(0, 0, width, height);
  ctx.strokeStyle = '#52616a';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(12, y(0)); ctx.lineTo(width - 12, y(0)); ctx.stroke();
  ctx.lineWidth = 2;
  for (let index = 1; index < stats.points.length; index++) {
    const previous = Number(stats.points[index - 1].value) || 0;
    const current = Number(stats.points[index].value) || 0;
    ctx.beginPath(); ctx.moveTo(x(index - 1), y(previous)); ctx.lineTo(x(index), y(current));
    ctx.strokeStyle = current < 0 ? '#ff5265' : '#00e6b0'; ctx.stroke();
  }
  canvas._limboPoints = stats.points;
}

function limboRecord(bet, profit, won) {
  const stats = limboReadStats();
  stats.profit = Math.round((stats.profit + profit) * 100) / 100;
  stats.wagered = Math.round((stats.wagered + bet) * 100) / 100;
  stats[won ? 'wins' : 'losses']++;
  stats.points.push({value: stats.profit, time: Date.now()});
  if (stats.points.length > 200) stats.points = stats.points.slice(-200);
  localStorage.setItem('limboStats', JSON.stringify(stats));
  limboRenderStats(stats);
}

function limboAnimateResult(multiplier, won) {
  limboResult.className = 'limbo-result';
  limboResultLabel.textContent = limboInstant.checked ? (won ? 'Target reached' : 'Below target') : 'Rolling…';
  if (limboInstant.checked) {
    limboResult.textContent = limboMultiplier(multiplier);
    limboResult.classList.add(won ? 'limbo-win' : 'limbo-loss');
    return Promise.resolve();
  }
  limboResult.textContent = limboMultiplier(1);
  const duration = Math.min(1600, Math.max(750, 750 + Math.log10(Math.max(1, multiplier)) * 220));
  const started = performance.now();
  return new Promise(resolve => {
    function countUp(now) {
      const progress = Math.min(1, (now - started) / duration);
      const eased = Math.pow(progress, 2.35);
      const current = 1 + (multiplier - 1) * eased;
      limboResult.textContent = limboMultiplier(progress === 1 ? multiplier : current);
      if (progress < 1) requestAnimationFrame(countUp);
      else {
        limboResult.classList.add(won ? 'limbo-win' : 'limbo-loss', 'limbo-pop');
        limboResultLabel.textContent = won ? 'Target reached' : 'Below target';
        resolve();
      }
    }
    requestAnimationFrame(countUp);
  });
}

async function limboRoll() {
  if (limboBusy) return null;
  const bet = Number(limboBetInput.value);
  if (!Number.isFinite(bet) || bet < 0) {
    limboMessage.textContent = 'Enter a valid bet amount.';
    return null;
  }
  if (bet > balance + 1e-9) {
    limboMessage.textContent = 'Insufficient virtual balance.';
    return null;
  }
  limboBusy = true;
  limboAction.disabled = !limboAutoRunning;
  limboTargetInput.disabled = true;
  limboChanceInput.disabled = true;
  const target = limboClampTarget(limboTargetInput.value);
  const chance = 0.99 / target;
  const random = Math.random();
  const result = Math.max(1, Math.min(1000000, 0.99 / Math.max(random, Number.MIN_VALUE)));
  const won = random < chance;
  const returned = won ? bet * target : 0;
  const profit = returned - bet;
  limboMessage.textContent = 'Rolling…';
  await limboAnimateResult(result, won);
  balance = Math.round((balance - bet + returned) * 100) / 100;
  localStorage.setItem('virtualBalance', balance);
  renderBalance();
  limboRecord(bet, profit, won);
  const chip = document.createElement('span');
  chip.textContent = limboMultiplier(result);
  chip.className = won ? 'limbo-history-win' : 'limbo-history-loss';
  document.getElementById('limbo-recent').prepend(chip);
  while (document.getElementById('limbo-recent').children.length > 10) document.getElementById('limbo-recent').lastElementChild.remove();
  limboMessage.textContent = won ? `Won ${limboMoney(returned)} · profit ${limboMoney(profit)}.` : `Lost ${limboMoney(bet)}.`;
  limboBusy = false;
  limboTargetInput.disabled = false;
  limboChanceInput.disabled = false;
  limboAction.disabled = false;
  return {won, profit};
}

function limboSetMode(auto) {
  if (limboAutoRunning) limboAutoRunning = false;
  document.getElementById('limbo-manual').classList.toggle('selected', !auto);
  document.getElementById('limbo-auto').classList.toggle('selected', auto);
  document.getElementById('limbo-auto-options').hidden = !auto;
  limboAction.textContent = auto ? 'Start Autobet' : 'Bet';
}

function limboAdjustBet(multiplier) {
  limboBetInput.value = (Math.max(0, Number(limboBetInput.value) || 0) * multiplier).toFixed(2);
}

async function limboStartAuto() {
  const count = Number(document.getElementById('limbo-bet-count').value);
  if (!Number.isSafeInteger(count) || count < 0) {
    limboMessage.textContent = 'Enter a valid number of bets.';
    return;
  }
  const startBalance = balance;
  const startingBet = Math.max(0, Number(limboBetInput.value) || 0);
  let completed = 0;
  limboAutoRunning = true;
  limboAction.textContent = 'Stop Autobet';
  limboMessage.textContent = 'Autobet running…';
  while (limboAutoRunning && (!count || completed < count)) {
    const outcome = await limboRoll();
    if (!outcome) break;
    completed++;
    if (document.getElementById('limbo-advanced').checked) {
      const prefix = outcome.won ? 'win' : 'loss';
      const mode = document.getElementById(`limbo-${prefix}-mode`).value;
      const percent = Number(document.getElementById(`limbo-${prefix}-percent`).value) || 0;
      limboBetInput.value = (mode === 'increase' ? Number(limboBetInput.value) * (1 + Math.max(0, percent) / 100) : startingBet).toFixed(2);
      const sessionProfit = balance - startBalance;
      const stopProfit = Number(document.getElementById('limbo-stop-profit').value) || 0;
      const stopLoss = Number(document.getElementById('limbo-stop-loss').value) || 0;
      if ((stopProfit > 0 && sessionProfit >= stopProfit) || (stopLoss > 0 && -sessionProfit >= stopLoss)) break;
    }
    if (!limboAutoRunning || (count && completed >= count)) break;
    await new Promise(resolve => setTimeout(resolve, limboInstant.checked ? 45 : 140));
  }
  limboAutoRunning = false;
  limboAction.textContent = document.getElementById('limbo-auto-options').hidden ? 'Bet' : 'Start Autobet';
  if (count && completed >= count) limboMessage.textContent = `Autobet finished after ${completed} bets.`;
  else if (balance <= 0 && Number(limboBetInput.value) > 0) limboMessage.textContent = 'Autobet stopped: insufficient virtual balance.';
  else if (limboMessage.textContent === 'Autobet running…') limboMessage.textContent = 'Autobet stopped.';
}

document.getElementById('limbo-manual').addEventListener('click', () => limboSetMode(false));
document.getElementById('limbo-auto').addEventListener('click', () => limboSetMode(true));
limboAction.addEventListener('click', () => {
  if (limboAutoRunning) { limboAutoRunning = false; limboMessage.textContent = 'Stopping after this roll…'; return; }
  if (document.getElementById('limbo-auto-options').hidden) limboRoll();
  else limboStartAuto();
});
document.getElementById('limbo-half').addEventListener('click', () => limboAdjustBet(0.5));
document.getElementById('limbo-double').addEventListener('click', () => limboAdjustBet(2));
document.getElementById('limbo-max').addEventListener('click', () => { limboBetInput.value = Math.max(0, balance).toFixed(2); });
document.getElementById('limbo-advanced').addEventListener('change', event => { document.getElementById('limbo-advanced-options').hidden = !event.target.checked; });
limboTargetInput.addEventListener('change', () => limboSyncFields('target'));
limboChanceInput.addEventListener('change', () => limboSyncFields('chance'));

const limboSettingsToggle = document.getElementById('limbo-settings-toggle');
const limboSettingsMenu = document.getElementById('limbo-settings-menu');
limboInstant.checked = localStorage.getItem('instantBet') === 'true';
limboSettingsToggle.addEventListener('click', () => {
  limboSettingsMenu.hidden = !limboSettingsMenu.hidden;
  limboSettingsToggle.setAttribute('aria-expanded', String(!limboSettingsMenu.hidden));
});
limboInstant.addEventListener('change', () => localStorage.setItem('instantBet', String(limboInstant.checked)));
document.addEventListener('click', event => {
  if (!event.target.closest('.limbo-settings')) {
    limboSettingsMenu.hidden = true;
    limboSettingsToggle.setAttribute('aria-expanded', 'false');
  }
});

const limboStatsPanel = document.getElementById('live-stats');
document.getElementById('limbo-stats-toggle').addEventListener('click', () => { limboStatsPanel.hidden = !limboStatsPanel.hidden; limboRenderStats(); });
document.getElementById('limbo-stats-close').addEventListener('click', () => { limboStatsPanel.hidden = true; });
document.getElementById('limbo-stats-reset').addEventListener('click', () => {
  window.combinedStatsView.clearSelected();
  limboRenderStats({profit: 0, wagered: 0, wins: 0, losses: 0, points: [{value: 0, time: Date.now()}]});
});
const limboStatsCanvas = document.getElementById('stats-canvas');
limboStatsCanvas.addEventListener('pointermove', event => {
  const points = limboStatsCanvas._limboPoints || [];
  if (!points.length) return;
  const rect = limboStatsCanvas.getBoundingClientRect();
  const index = Math.max(0, Math.min(points.length - 1, Math.round((event.clientX - rect.left) / Math.max(1, rect.width) * (points.length - 1))));
  const tooltip = document.getElementById('stats-tooltip');
  tooltip.hidden = false;
  tooltip.textContent = `${limboMoney(points[index].value)} · Roll ${index}`;
  tooltip.style.left = `${Math.max(16, Math.min(rect.width - 16, event.clientX - rect.left))}px`;
  tooltip.style.top = '8px';
});
limboStatsCanvas.addEventListener('pointerleave', () => { document.getElementById('stats-tooltip').hidden = true; });
const limboStatsHandle = document.getElementById('limbo-stats-handle');
let limboStatsDrag = null;
limboStatsHandle.addEventListener('pointerdown', event => {
  if (event.target.closest('button')) return;
  const rect = limboStatsPanel.getBoundingClientRect();
  limboStatsDrag = {x: event.clientX - rect.left, y: event.clientY - rect.top};
  limboStatsHandle.setPointerCapture(event.pointerId);
});
limboStatsHandle.addEventListener('pointermove', event => {
  if (!limboStatsDrag) return;
  limboStatsPanel.style.left = `${Math.max(0, Math.min(innerWidth - limboStatsPanel.offsetWidth, event.clientX - limboStatsDrag.x))}px`;
  limboStatsPanel.style.top = `${Math.max(0, Math.min(innerHeight - limboStatsPanel.offsetHeight, event.clientY - limboStatsDrag.y))}px`;
  limboStatsPanel.style.right = 'auto';
});
limboStatsHandle.addEventListener('pointerup', () => { limboStatsDrag = null; });

const limboFairnessDialog = document.getElementById('limbo-fairness-dialog');
document.getElementById('limbo-fairness-toggle').addEventListener('click', () => limboFairnessDialog.showModal());
limboFairnessDialog.querySelector('.wallet-close').addEventListener('click', () => limboFairnessDialog.close());
document.getElementById('limbo-fairness-done').addEventListener('click', () => limboFairnessDialog.close());
limboFairnessDialog.addEventListener('click', event => { if (event.target === limboFairnessDialog) limboFairnessDialog.close(); });

window.combinedStatsView=window.createCombinedStatsView({gameName:'Limbo'});
limboSyncFields('target');
limboRenderStats();
