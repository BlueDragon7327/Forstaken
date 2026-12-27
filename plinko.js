const plinkoBetInput = document.getElementById('plinko-bet-amount');
const plinkoRowsInput = document.getElementById('plinko-rows');
const plinkoRiskInput = document.getElementById('plinko-risk');
const plinkoCanvas = document.getElementById('plinko-board');
const plinkoContext = plinkoCanvas.getContext('2d');
const plinkoPayouts = document.getElementById('plinko-payouts');
const plinkoStage = document.getElementById('plinko-stage');
const plinkoAction = document.getElementById('plinko-action');
const plinkoMessage = document.getElementById('plinko-message');
const plinkoStatus = document.getElementById('plinko-status');
const plinkoLastResult = document.getElementById('plinko-last-result');
const plinkoEdgeOdds = document.getElementById('plinko-edge-odds');
const plinkoFairnessTotal = document.getElementById('plinko-fairness-total');
const plinkoInstant = document.getElementById('plinko-instant');
const edgeMultipliers = {
  low: [5.6, 5.6, 8.9, 8.4, 10, 8.1, 7.1, 15, 16],
  medium: [13, 18, 22, 24, 33, 43, 58, 88, 110],
  high: [29, 43, 76, 120, 170, 260, 420, 620, 1000],
  expert: [50, 100, 201, 324, 619, 1012, 2369, 5000, 10000]
};
const suppliedLow16 = [16, 9, 2, 1.4, 1.4, 1.2, 1.1, 1, 0.5, 1, 1.1, 1.2, 1.4, 1.4, 2, 9, 16];
const shapePower = {low: 1.35, medium: 2.1, high: 3.5, expert: 5.5};
const plinkoActiveBalls = [];
const plinkoLandedBalls = [];
let plinkoAnimationFrame = null;
let plinkoAutoSession = null;
let plinkoLastSlot = -1;

function plinkoChoose(n, k) {
  k = Math.min(k, n - k);
  let result = 1;
  for (let i = 1; i <= k; i++) result = result * (n - k + i) / i;
  return Math.round(result);
}

function plinkoEdgeMultiplier(rows, risk) {
  return edgeMultipliers[risk][rows - 8];
}

function plinkoTable(rows, risk) {
  if (rows === 16 && risk === 'low') return suppliedLow16;
  const total = 2 ** rows;
  const edge = plinkoEdgeMultiplier(rows, risk);
  const edgeContribution = 2 * edge / total;
  const power = shapePower[risk];
  const base = [];
  let insideWeight = 0;
  for (let slot = 0; slot <= rows; slot++) {
    if (slot === 0 || slot === rows) {
      base.push(0);
      continue;
    }
    const distance = Math.abs(slot - rows / 2) / (rows / 2);
    const curve = 0.08 + 0.92 * Math.pow(distance, power);
    base.push(curve);
    insideWeight += plinkoChoose(rows, slot) / total * curve;
  }
  const scale = Math.max(0, (0.99 - edgeContribution) / insideWeight);
  return base.map((value, slot) => slot === 0 || slot === rows ? edge : value * scale);
}

function plinkoFormatMultiplier(value) {
  return `${Number(value.toFixed(2)).toLocaleString('en-US', {maximumFractionDigits: 2})}×`;
}

function plinkoRenderTable(clearResult = true) {
  const rows = Number(plinkoRowsInput.value);
  const risk = plinkoRiskInput.value;
  const values = plinkoTable(rows, risk);
  const total = 2 ** rows;
  const edge = plinkoEdgeMultiplier(rows, risk);
  plinkoStage.dataset.risk = risk;
  plinkoPayouts.dataset.risk = risk;
  plinkoPayouts.style.setProperty('--plinko-slots', String(rows + 1));
  plinkoPayouts.innerHTML = values.map((value, slot) => {
    const distance = Math.abs(slot - rows / 2) / (rows / 2);
    const band = slot === 0 || slot === rows ? 'edge' : distance >= 0.62 ? 'outer' : 'inner';
    const ways = plinkoChoose(rows, slot);
    return `<div class="plinko-payout ${band}" data-slot="${slot}" title="Slot ${slot + 1}: ${ways.toLocaleString('en-US')} of ${total.toLocaleString('en-US')} paths"><strong>${plinkoFormatMultiplier(value)}</strong></div>`;
  }).join('');
  document.getElementById('plinko-max-multiplier').textContent = plinkoFormatMultiplier(edge);
  plinkoEdgeOdds.textContent = `Either edge: 1 in ${(2 ** (rows - 1)).toLocaleString('en-US')}`;
  plinkoFairnessTotal.textContent = total.toLocaleString('en-US');
  if (clearResult) {
    plinkoLastSlot = -1;
    plinkoLandedBalls.length = 0;
    plinkoLastResult.hidden = true;
    plinkoStatus.textContent = 'Choose a bet and start playing';
  }
  plinkoDrawBoard();
}

function plinkoCanvasMetrics() {
  const rect = plinkoCanvas.getBoundingClientRect();
  const ratio = Math.max(1, window.devicePixelRatio || 1);
  const width = Math.max(1, rect.width);
  const height = Math.max(1, rect.height);
  const pixelWidth = Math.round(width * ratio);
  const pixelHeight = Math.round(height * ratio);
  if (plinkoCanvas.width !== pixelWidth || plinkoCanvas.height !== pixelHeight) {
    plinkoCanvas.width = pixelWidth;
    plinkoCanvas.height = pixelHeight;
  }
  plinkoContext.setTransform(ratio, 0, 0, ratio, 0, 0);
  return {width, height};
}

function plinkoCoordinates(rows, width, height, slot) {
  const spacing = Math.min(54, (width - 42) / Math.max(rows, 1));
  const top = 25;
  const bottom = height - 20;
  const rowGap = (bottom - top) / Math.max(1, rows);
  return {spacing, top, bottom, rowGap, x: width / 2 + (2 * slot - rows) * spacing / 2};
}

function plinkoDrawBall(ctx, x, y, spacing) {
  const radius = Math.max(8, Math.min(11, spacing * 0.22));
  ctx.save();
  ctx.shadowColor = 'rgba(20, 117, 225, .9)';
  ctx.shadowBlur = 16;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = '#1475e1';
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#d9f2ff';
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x - radius * 0.3, y - radius * 0.34, Math.max(1.8, radius * 0.22), 0, Math.PI * 2);
  ctx.fillStyle = '#fff';
  ctx.fill();
  ctx.restore();
}

function plinkoBallPosition(path, stepPosition, rows, width, height) {
  const {spacing, top, rowGap} = plinkoCoordinates(rows, width, height);
  const safePath = Array.isArray(path) ? path : [];
  const positions = [{x: width / 2, y: top}];
  let rights = 0;
  for (let step = 0; step < rows; step++) {
    rights += safePath[step] === 1 ? 1 : 0;
    positions.push({x: width / 2 + (2 * rights - (step + 1)) * spacing / 2, y: top + (step + 1) * rowGap});
  }
  const boundedStep = Math.max(0, Math.min(rows, Number(stepPosition) || 0));
  const index = Math.min(rows, Math.floor(boundedStep));
  const from = positions[index] || positions[positions.length - 1];
  const to = positions[Math.min(rows, index + 1)] || from;
  const fraction = index >= rows ? 0 : boundedStep - index;
  return {
    x: from.x + (to.x - from.x) * fraction,
    y: from.y + (to.y - from.y) * fraction,
    spacing
  };
}

function plinkoDrawStackBall(ctx, x, y, color) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, 5.2, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = '#d9f2ff';
  ctx.stroke();
  ctx.restore();
}

function plinkoDrawBoard() {
  const {width, height} = plinkoCanvasMetrics();
  const requestedRows = Number(plinkoRowsInput.value);
  const rows = Number.isFinite(requestedRows) ? Math.max(8, Math.min(16, Math.round(requestedRows))) : 16;
  const {spacing, top, rowGap} = plinkoCoordinates(rows, width, height);
  const ctx = plinkoContext;
  ctx.clearRect(0, 0, width, height);

  ctx.fillStyle = '#d9e2e8';
  for (let row = 0; row < rows; row++) {
    const y = top + row * rowGap;
    for (let peg = 0; peg <= row; peg++) {
      const x = width / 2 + (peg - row / 2) * spacing;
      ctx.beginPath();
      ctx.arc(x, y, Math.max(2.2, Math.min(4.2, spacing * 0.075)), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const perSlot = Array.from({length: rows + 1}, () => []);
  plinkoLandedBalls.forEach(ball => perSlot[ball.slot]?.push(ball));
  perSlot.forEach((balls, slot) => {
    const shown = balls.slice(-8);
    if (!shown.length) return;
    const {x, y: bottom} = plinkoCoordinates(rows, width, height, slot);
    shown.forEach((ball, index) => {
      const layer = shown.length - index - 1;
      const horizontal = (index % 2 ? 1 : -1) * Math.floor(index / 2) * 4;
      const color = ball.profit > 0 ? '#18d82b' : ball.profit < 0 ? '#ef2854' : '#67b8ff';
      plinkoDrawStackBall(ctx, x + horizontal, bottom - 8 - layer * 10, color);
    });
    if (balls.length > shown.length) {
      ctx.font = '10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#d9e2e8';
      ctx.fillText(`+${balls.length - shown.length}`, x, bottom - 8 - shown.length * 10 - 8);
    }
  });

  if (!plinkoActiveBalls.length && !plinkoLandedBalls.length) {
    plinkoDrawBall(ctx, width / 2, top - 10, spacing);
  }
  plinkoActiveBalls.forEach(ball => {
    const ballRows = Math.max(8, Math.min(16, Math.round(Number(ball.rows) || rows)));
    const stepPosition = ball.progress * ballRows;
    const point = plinkoBallPosition(ball.path, stepPosition, ballRows, width, height);
    const pathLength = Math.max(0, Math.min(ballRows, Math.floor(stepPosition)));
    let rights = 0;
    ctx.beginPath();
    ctx.moveTo(width / 2, top);
    for (let step = 0; step < pathLength; step++) {
      rights += ball.path[step] === 1 ? 1 : 0;
      ctx.lineTo(width / 2 + (2 * rights - (step + 1)) * spacing / 2, top + (step + 1) * rowGap);
    }
    ctx.lineTo(point.x, point.y);
    ctx.strokeStyle = 'rgba(61, 166, 255, .35)';
    ctx.lineWidth = 2;
    ctx.lineJoin = 'round';
    ctx.stroke();
    plinkoDrawBall(ctx, point.x, point.y, spacing);
  });
}

function plinkoUpdateControls() {
  const hasBallsInFlight = plinkoActiveBalls.length > 0;
  plinkoRowsInput.disabled = hasBallsInFlight;
  plinkoRiskInput.disabled = hasBallsInFlight;
  const autoMode = !document.getElementById('plinko-auto-options').hidden;
  plinkoAction.textContent = plinkoAutoSession?.running ? 'Stop Autobet' : autoMode ? 'Start Autobet' : 'Bet';
}

function plinkoAnimate(ball) {
  return new Promise(resolve => {
    ball.resolve = resolve;
    ball.startedAt = performance.now();
    ball.progress = 0;
    ball.duration = Math.max(600, ball.rows * 76);
    plinkoActiveBalls.push(ball);
    plinkoUpdateControls();
    if (plinkoInstant.checked) {
      ball.progress = 1;
      plinkoFinishBall(ball);
      return;
    }
    ball.fallback = setTimeout(() => plinkoFinishBall(ball), ball.duration + 1500);
    plinkoDrawBoard();
    plinkoEnsureAnimationFrame();
  });
}

function plinkoEnsureAnimationFrame() {
  if (plinkoAnimationFrame !== null || !plinkoActiveBalls.length) return;
  const frame = now => {
    plinkoAnimationFrame = null;
    const timestamp = Number.isFinite(now) ? now : performance.now();
    const finished = [];
    plinkoActiveBalls.forEach(ball => {
      ball.progress = Math.max(0, Math.min(1, (timestamp - ball.startedAt) / ball.duration));
      if (ball.progress >= 1) finished.push(ball);
    });
    try {
      plinkoDrawBoard();
      finished.forEach(plinkoFinishBall);
      if (plinkoActiveBalls.length) plinkoAnimationFrame = requestAnimationFrame(frame);
    } catch (error) {
      console.error('Plinko animation frame failed:', error);
      [...plinkoActiveBalls].forEach(ball => plinkoFinishBall(ball));
    }
  };
  plinkoAnimationFrame = requestAnimationFrame(frame);
}

function plinkoFinishBall(ball) {
  if (!ball || ball.settled) return;
  ball.settled = true;
  clearTimeout(ball.fallback);
  ball.progress = 1;
  const activeIndex = plinkoActiveBalls.indexOf(ball);
  if (activeIndex >= 0) plinkoActiveBalls.splice(activeIndex, 1);
  balance = Math.round((balance + ball.returned) * 100) / 100;
  localStorage.setItem('virtualBalance', balance);
  renderBalance();
  plinkoRecordStats(ball.bet, ball.profit, ball.won);
  plinkoLandedBalls.push({slot: ball.slot, profit: ball.profit});
  if (plinkoLandedBalls.length > 250) plinkoLandedBalls.splice(0, plinkoLandedBalls.length - 250);
  plinkoLastSlot = ball.slot;
  plinkoLastResult.textContent = plinkoFormatMultiplier(ball.multiplier);
  plinkoLastResult.className = ball.profit < 0 ? 'plinko-result-loss' : 'plinko-result-win';
  plinkoLastResult.hidden = false;
  plinkoPayouts.querySelectorAll('.landed').forEach(cell => cell.classList.remove('landed'));
  plinkoPayouts.querySelector(`[data-slot="${ball.slot}"]`)?.classList.add('landed');
  plinkoStatus.textContent = plinkoActiveBalls.length
    ? `${plinkoActiveBalls.length} ball${plinkoActiveBalls.length === 1 ? '' : 's'} in play · last landed in slot ${ball.slot + 1}`
    : `Slot ${ball.slot + 1} · ${ball.ways.toLocaleString('en-US')} of ${(2 ** ball.rows).toLocaleString('en-US')} paths (${(100 * ball.ways / 2 ** ball.rows).toFixed(2)}%)`;
  plinkoMessage.textContent = ball.profit < 0
    ? `Ball landed at ${plinkoFormatMultiplier(ball.multiplier)}. Lost $${Math.abs(ball.profit).toFixed(2)}.`
    : `Ball landed at ${plinkoFormatMultiplier(ball.multiplier)}. Profit $${ball.profit.toFixed(2)}.`;
  plinkoUpdateControls();
  plinkoDrawBoard();
  if (typeof ball.onSettle === 'function') ball.onSettle({won: ball.won, profit: ball.profit, bet: ball.bet, slot: ball.slot});
  ball.resolve?.({won: ball.won, profit: ball.profit, bet: ball.bet, slot: ball.slot});
}

function plinkoRecordStats(stake, profit, win) {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem('plinkoStats') || '{}') || {}; }
  catch { saved = {}; }
  const stats = {
    profit: Number(saved.profit) || 0,
    wagered: Number(saved.wagered) || 0,
    wins: Number(saved.wins) || 0,
    losses: Number(saved.losses) || 0,
    points: Array.isArray(saved.points) && saved.points.length ? saved.points : [{value: 0, time: Date.now()}]
  };
  stats.profit = Math.round((stats.profit + profit) * 100) / 100;
  stats.wagered = Math.round((stats.wagered + stake) * 100) / 100;
  stats[win ? 'wins' : 'losses'] += 1;
  stats.points.push({value: stats.profit, time: Date.now()});
  if (stats.points.length > 200) stats.points = stats.points.slice(-200);
  localStorage.setItem('plinkoStats', JSON.stringify(stats));
  plinkoRenderStats(stats);
}

function plinkoRenderStats(stats = null) {
  if (window.combinedStatsView) { window.combinedStatsView.render(); return; }
  if (!stats) {
    try { stats = JSON.parse(localStorage.getItem('plinkoStats') || '{}'); }
    catch { stats = {}; }
  }
  const points = Array.isArray(stats.points) && stats.points.length ? stats.points : [{value: 0, time: Date.now()}];
  const profit = Number(stats.profit) || 0;
  document.getElementById('stats-profit').textContent = '$' + profit.toFixed(2);
  document.getElementById('stats-profit').classList.toggle('negative', profit < 0);
  document.getElementById('stats-wagered').textContent = '$' + (Number(stats.wagered) || 0).toFixed(2);
  document.getElementById('stats-wins').textContent = Number(stats.wins) || 0;
  document.getElementById('stats-losses').textContent = Number(stats.losses) || 0;
  const canvas = document.getElementById('stats-canvas');
  const ctx = canvas.getContext('2d');
  const width = canvas.width, height = canvas.height;
  const values = points.map(point => Number(point.value) || 0);
  const low = Math.min(0, ...values), high = Math.max(0, ...values), span = high - low || 1;
  const x = index => 14 + index * (width - 28) / Math.max(1, points.length - 1);
  const y = value => height - 16 - (value - low) / span * (height - 32);
  ctx.clearRect(0, 0, width, height);
  ctx.strokeStyle = '#52616a';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(12, y(0)); ctx.lineTo(width - 12, y(0)); ctx.stroke();
  if (points.length > 1) {
    ctx.lineWidth = 2;
    for (let index = 1; index < points.length; index++) {
      const from = Number(points[index - 1].value) || 0;
      const to = Number(points[index].value) || 0;
      ctx.beginPath();
      ctx.moveTo(x(index - 1), y(from));
      ctx.lineTo(x(index), y(to));
      ctx.strokeStyle = to < 0 ? '#ff5265' : '#00e6b0';
      ctx.stroke();
    }
  }
  canvas.dataset.pointCount = String(points.length);
  canvas._plinkoPoints = points;
}

function plinkoRoll(session = null) {
  const bet = Number(plinkoBetInput.value);
  if (!Number.isFinite(bet) || bet < 0) {
    plinkoMessage.textContent = 'Enter a valid bet amount.';
    return null;
  }
  if (bet > balance + 1e-9) {
    plinkoMessage.textContent = 'Insufficient virtual balance.';
    return null;
  }
  const rows = Math.max(8, Math.min(16, Math.round(Number(plinkoRowsInput.value) || 16)));
  const risk = plinkoRiskInput.value;
  const path = Array.from({length: rows}, () => Math.random() < 0.5 ? 0 : 1);
  const slot = path.reduce((sum, direction) => sum + direction, 0);
  const multiplier = plinkoTable(rows, risk)[slot];
  const returned = Math.round(bet * multiplier * 100) / 100;
  const profit = Math.round((returned - bet) * 100) / 100;
  const ball = {
    path,
    rows,
    risk,
    slot,
    multiplier,
    ways: plinkoChoose(rows, slot),
    bet,
    returned,
    profit,
    won: multiplier >= 1
  };

  // Reserve each stake immediately so rapid clicks and overlapping auto drops
  // cannot spend the same virtual balance twice.
  balance = Math.max(0, Math.round((balance - bet) * 100) / 100);
  localStorage.setItem('virtualBalance', balance);
  renderBalance();
  plinkoStatus.textContent = `${plinkoActiveBalls.length + 1} ball${plinkoActiveBalls.length ? 's' : ''} in play…`;
  plinkoLastResult.hidden = true;
  return plinkoAnimate(ball).catch(error => {
    console.error('Plinko roll failed:', error);
    if (!ball.settled) plinkoFinishBall(ball);
    return null;
  });
}

function plinkoSetMode(auto) {
  if (plinkoAutoSession?.running) plinkoStopAuto(plinkoAutoSession, 'Autobet stopped.');
  document.getElementById('plinko-manual').classList.toggle('selected', !auto);
  document.getElementById('plinko-auto').classList.toggle('selected', auto);
  document.getElementById('plinko-auto-options').hidden = !auto;
  plinkoUpdateControls();
}

function plinkoAdjustBet(multiplier) {
  plinkoBetInput.value = (Math.max(0, Number(plinkoBetInput.value) || 0) * multiplier).toFixed(2);
}

function plinkoStopAuto(session, message = '') {
  if (!session || session !== plinkoAutoSession || !session.running) return;
  session.running = false;
  if (session.timer !== null) clearInterval(session.timer);
  session.timer = null;
  plinkoUpdateControls();
  if (message) plinkoMessage.textContent = message;
}

function plinkoAutoLaunch(session) {
  if (!session?.running || session !== plinkoAutoSession) return;
  if (session.count && session.launched >= session.count) {
    plinkoStopAuto(session, `Autobet finished after ${session.launched} bets.`);
    return;
  }
  const bet = Number(plinkoBetInput.value);
  if (!Number.isFinite(bet) || bet < 0 || bet > balance + 1e-9) {
    plinkoStopAuto(session, bet > balance ? 'Autobet stopped: insufficient virtual balance.' : 'Enter a valid bet amount.');
    return;
  }
  // Count before launching because Instant Bet can resolve synchronously.
  session.launched += 1;
  const roll = plinkoRoll(session);
  if (!roll) {
    session.launched -= 1;
    plinkoStopAuto(session, 'Autobet stopped: unable to place the next bet.');
    return;
  }
  roll.then(result => {
    if (!result || session !== plinkoAutoSession) return;
    session.netProfit = Math.round((session.netProfit + result.profit) * 100) / 100;
    if (session.running && document.getElementById('plinko-advanced').checked) {
      const mode = document.getElementById(result.won ? 'plinko-win-mode' : 'plinko-loss-mode').value;
      const percent = Number(document.getElementById(result.won ? 'plinko-win-percent' : 'plinko-loss-percent').value) || 0;
      plinkoBetInput.value = (mode === 'increase' ? Math.max(0, Number(plinkoBetInput.value) || 0) * (1 + Math.max(0, percent) / 100) : session.startingBet).toFixed(2);
      const stopProfit = Math.max(0, Number(document.getElementById('plinko-stop-profit').value) || 0);
      const stopLoss = Math.max(0, Number(document.getElementById('plinko-stop-loss').value) || 0);
      if (stopProfit > 0 && session.netProfit >= stopProfit) plinkoStopAuto(session, 'Autobet stopped at the profit limit.');
      else if (stopLoss > 0 && session.netProfit <= -stopLoss) plinkoStopAuto(session, 'Autobet stopped at the loss limit.');
    }
  }).catch(error => {
    console.error('Plinko autobet drop failed:', error);
    plinkoStopAuto(session, 'Autobet stopped unexpectedly. You can start again.');
  });
  if (session.count && session.launched >= session.count) {
    plinkoStopAuto(session, `Autobet finished after ${session.launched} bets.`);
  }
}

function plinkoStartAuto() {
  const count = Number(document.getElementById('plinko-bet-count').value);
  if (!Number.isSafeInteger(count) || count < 0) {
    plinkoMessage.textContent = 'Enter a valid number of bets.';
    return;
  }
  const startingBet = Number(plinkoBetInput.value);
  if (!Number.isFinite(startingBet) || startingBet < 0) {
    plinkoMessage.textContent = 'Enter a valid bet amount.';
    return;
  }
  if (startingBet > balance + 1e-9) {
    plinkoMessage.textContent = 'Insufficient virtual balance.';
    return;
  }
  const session = {running: true, timer: null, count, launched: 0, netProfit: 0, startingBet};
  plinkoAutoSession = session;
  plinkoUpdateControls();
  plinkoMessage.textContent = 'Autobet running…';
  plinkoAutoLaunch(session);
  if (session.running) session.timer = setInterval(() => plinkoAutoLaunch(session), 500);
}

document.getElementById('plinko-manual').addEventListener('click', () => plinkoSetMode(false));
document.getElementById('plinko-auto').addEventListener('click', () => plinkoSetMode(true));
plinkoAction.addEventListener('click', () => {
  if (plinkoAutoSession?.running) {
    plinkoStopAuto(plinkoAutoSession, 'Autobet stopped. Balls already in play will finish.');
    return;
  }
  if (document.getElementById('plinko-auto-options').hidden) plinkoRoll();
  else plinkoStartAuto();
});
document.getElementById('plinko-half').addEventListener('click', () => plinkoAdjustBet(0.5));
document.getElementById('plinko-double').addEventListener('click', () => plinkoAdjustBet(2));
document.getElementById('plinko-max').addEventListener('click', () => { plinkoBetInput.value = Math.max(0, balance).toFixed(2); });
document.getElementById('plinko-advanced').addEventListener('change', event => { document.getElementById('plinko-advanced-options').hidden = !event.target.checked; });
plinkoRowsInput.addEventListener('change', () => plinkoRenderTable());
plinkoRiskInput.addEventListener('change', () => plinkoRenderTable());

const plinkoSettingsToggle = document.getElementById('plinko-settings-toggle');
const plinkoSettingsMenu = document.getElementById('plinko-settings-menu');
plinkoInstant.checked = localStorage.getItem('instantBet') === 'true';
plinkoSettingsToggle.addEventListener('click', () => {
  plinkoSettingsMenu.hidden = !plinkoSettingsMenu.hidden;
  plinkoSettingsToggle.setAttribute('aria-expanded', String(!plinkoSettingsMenu.hidden));
});
plinkoInstant.addEventListener('change', () => localStorage.setItem('instantBet', String(plinkoInstant.checked)));
document.addEventListener('click', event => {
  if (!event.target.closest('.plinko-settings')) {
    plinkoSettingsMenu.hidden = true;
    plinkoSettingsToggle.setAttribute('aria-expanded', 'false');
  }
});

const statsPanel = document.getElementById('live-stats');
document.getElementById('plinko-stats-toggle').addEventListener('click', () => { statsPanel.hidden = !statsPanel.hidden; plinkoRenderStats(); });
document.getElementById('plinko-stats-close').addEventListener('click', () => { statsPanel.hidden = true; });
document.getElementById('plinko-stats-reset').addEventListener('click', () => {
  window.combinedStatsView.clearSelected();
  plinkoRenderStats({profit: 0, wagered: 0, wins: 0, losses: 0, points: [{value: 0, time: Date.now()}]});
});
const statsCanvas = document.getElementById('stats-canvas');
statsCanvas.addEventListener('pointermove', event => {
  const points = statsCanvas._plinkoPoints || [];
  if (!points.length) return;
  const rect = statsCanvas.getBoundingClientRect();
  const scaleX = statsCanvas.width / rect.width;
  const index = Math.max(0, Math.min(points.length - 1, Math.round((event.clientX - rect.left) * scaleX / (statsCanvas.width - 28) * (points.length - 1))));
  const point = points[index];
  const tooltip = document.getElementById('stats-tooltip');
  tooltip.hidden = false;
  tooltip.textContent = `$${Number(point.value || 0).toFixed(2)} · Bet ${index}`;
  tooltip.style.left = `${Math.max(16, Math.min(rect.width - 16, event.clientX - rect.left))}px`;
  tooltip.style.top = '8px';
});
statsCanvas.addEventListener('pointerleave', () => { document.getElementById('stats-tooltip').hidden = true; });
const statsHandle = document.getElementById('plinko-stats-handle');
let statsDrag = null;
statsHandle.addEventListener('pointerdown', event => {
  if (event.target.closest('button')) return;
  const rect = statsPanel.getBoundingClientRect();
  statsDrag = {x: event.clientX - rect.left, y: event.clientY - rect.top};
  statsHandle.setPointerCapture(event.pointerId);
});
statsHandle.addEventListener('pointermove', event => {
  if (!statsDrag) return;
  statsPanel.style.left = `${Math.max(0, Math.min(innerWidth - statsPanel.offsetWidth, event.clientX - statsDrag.x))}px`;
  statsPanel.style.top = `${Math.max(0, Math.min(innerHeight - statsPanel.offsetHeight, event.clientY - statsDrag.y))}px`;
  statsPanel.style.right = 'auto';
});
statsHandle.addEventListener('pointerup', () => { statsDrag = null; });

const fairnessDialog = document.getElementById('plinko-fairness-dialog');
document.getElementById('plinko-fairness-toggle').addEventListener('click', () => fairnessDialog.showModal());
fairnessDialog.querySelector('.wallet-close').addEventListener('click', () => fairnessDialog.close());
document.getElementById('plinko-fairness-done').addEventListener('click', () => fairnessDialog.close());
fairnessDialog.addEventListener('click', event => { if (event.target === fairnessDialog) fairnessDialog.close(); });

window.combinedStatsView=window.createCombinedStatsView({gameName:'Plinko'});
plinkoRenderTable(false);
plinkoRenderStats();
window.addEventListener('resize', () => plinkoDrawBoard());
