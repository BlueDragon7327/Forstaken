(() => {
  const sources = [
    {name: 'Dice', key: 'diceStats'},
    {name: 'Mines', key: 'minesStats'},
    {name: 'Wheel', key: 'wheelStats'},
    {name: 'Limbo', key: 'limboStats'},
    {name: 'Plinko', key: 'plinkoStats'}
  ];

  function emptyStats() {
    return {profit: 0, wagered: 0, wins: 0, losses: 0, points: [{value: 0, time: Date.now()}]};
  }

  function readStats(source) {
    try {
      const saved = JSON.parse(localStorage.getItem(source.key) || 'null');
      if (!saved || typeof saved !== 'object') return null;
      const points = Array.isArray(saved.points)
        ? saved.points.filter(point => point && Number.isFinite(Number(point.value))).slice(-500).map(point => ({value: Number(point.value), time: Number(point.time) || Date.now()}))
        : [];
      return {
        profit: Number(saved.profit) || 0,
        wagered: Number(saved.wagered) || 0,
        wins: Number(saved.wins) || 0,
        losses: Number(saved.losses) || 0,
        points: points.length ? points : [{value: 0, time: Date.now()}]
      };
    } catch {
      return null;
    }
  }

  window.createCombinedStatsView = function createCombinedStatsView(config) {
    const panel = document.getElementById(config.panelId || 'live-stats');
    const canvas = document.getElementById(config.canvasId || 'stats-canvas');
    const tooltip = document.getElementById(config.tooltipId || 'stats-tooltip');
    const context = canvas.getContext('2d');
    const ids = config.summaryIds || {profit: 'stats-profit', wagered: 'stats-wagered', wins: 'stats-wins', losses: 'stats-losses'};
    const money = config.formatMoney || (value => '$' + Number(value || 0).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2}));
    const actions = panel.querySelector('.stats-actions');
    const label = actions.querySelector('span');
    const resetButton = actions.querySelector('button');
    const select = document.createElement('select');
    select.className = 'stats-game-select';
    select.setAttribute('aria-label', 'Choose games shown in the profit graph');
    select.innerHTML = '<option value="all">All games</option>' + sources.map(source => `<option value="${source.name}">${source.name}</option>`).join('');
    if (label) label.replaceWith(select);

    let selection = 'all';
    try {
      const savedSelection = localStorage.getItem('statsGraphSelection');
      if (savedSelection === 'all' || sources.some(source => source.name === savedSelection)) selection = savedSelection;
    } catch {}
    select.value = selection;

    function updateResetLabel() {
      const label = selection === 'all' ? 'Reset all game statistics' : `Reset ${selection} statistics`;
      resetButton.title = label;
      resetButton.setAttribute('aria-label', label);
    }
    updateResetLabel();

    function readAll() {
      return sources.map(source => ({source, stats: readStats(source)})).filter(item => item.stats);
    }

    function buildCombined(items) {
      const events = [];
      let order = 0;
      items.forEach(({source, stats}) => {
        let previous = 0;
        stats.points.forEach((point, index) => {
          const current = Number(point.value) || 0;
          const delta = current - previous;
          previous = current;
          if (delta !== 0 || index > 0) events.push({game: source.name, delta, time: Number(point.time) || Date.now(), order: order++});
        });
      });
      events.sort((a, b) => a.time - b.time || a.order - b.order);
      let profit = 0;
      const points = [{value: 0, time: events[0]?.time || Date.now(), game: 'All games'}];
      events.forEach(event => {
        profit = Math.round((profit + event.delta) * 100) / 100;
        points.push({value: profit, time: event.time, game: event.game});
      });
      return {
        profit: items.reduce((sum, item) => sum + item.stats.profit, 0),
        wagered: items.reduce((sum, item) => sum + item.stats.wagered, 0),
        wins: items.reduce((sum, item) => sum + item.stats.wins, 0),
        losses: items.reduce((sum, item) => sum + item.stats.losses, 0),
        points
      };
    }

    function getDisplayStats() {
      const available = readAll();
      if (selection === 'all') return buildCombined(available);
      return available.find(item => item.source.name === selection)?.stats || emptyStats();
    }

    function draw() {
      const stats = getDisplayStats();
      const profitNode = document.getElementById(ids.profit);
      const wageredNode = document.getElementById(ids.wagered);
      const winsNode = document.getElementById(ids.wins);
      const lossesNode = document.getElementById(ids.losses);
      profitNode.textContent = money(stats.profit);
      profitNode.classList.toggle('negative', stats.profit < 0);
      wageredNode.textContent = money(stats.wagered);
      winsNode.textContent = stats.wins;
      lossesNode.textContent = stats.losses;

      const points = stats.points.length ? stats.points : [{value: 0, time: Date.now(), game: selection}];
      const values = points.map(point => Number(point.value) || 0);
      const low = Math.min(0, ...values);
      const high = Math.max(0, ...values);
      const span = high - low || 1;
      const width = canvas.width;
      const height = canvas.height;
      const x = index => 20 + index * (width - 40) / Math.max(1, points.length - 1);
      const y = value => height - 20 - (value - low) / span * (height - 40);
      context.clearRect(0, 0, width, height);
      context.strokeStyle = '#52616a';
      context.lineWidth = 1;
      context.beginPath();
      context.moveTo(20, y(0));
      context.lineTo(width - 20, y(0));
      context.stroke();
      context.lineWidth = 2;
      for (let index = 1; index < points.length; index++) {
        const before = values[index - 1];
        const after = values[index];
        const x1 = x(index - 1), x2 = x(index);
        const y1 = y(before), y2 = y(after);
        if ((before < 0 && after > 0) || (before > 0 && after < 0)) {
          const crossing = x1 + (x2 - x1) * (-before) / (after - before);
          context.strokeStyle = before < 0 ? '#ff5265' : '#00e6b0';
          context.beginPath(); context.moveTo(x1, y1); context.lineTo(crossing, y(0)); context.stroke();
          context.strokeStyle = after < 0 ? '#ff5265' : '#00e6b0';
          context.beginPath(); context.moveTo(crossing, y(0)); context.lineTo(x2, y2); context.stroke();
        } else {
          context.strokeStyle = before < 0 || after < 0 ? '#ff5265' : '#00e6b0';
          context.beginPath(); context.moveTo(x1, y1); context.lineTo(x2, y2); context.stroke();
        }
      }
      canvas._combinedPoints = points;
    }

    function showHover(event) {
      const points = canvas._combinedPoints || [];
      if (!points.length) return;
      const rect = canvas.getBoundingClientRect();
      const fraction = Math.max(0, Math.min(1, (event.clientX - rect.left) / Math.max(1, rect.width)));
      const index = Math.round(fraction * (points.length - 1));
      const point = points[index];
      draw();
      const width = canvas.width, height = canvas.height;
      const values = (canvas._combinedPoints || []).map(item => Number(item.value) || 0);
      const low = Math.min(0, ...values), high = Math.max(0, ...values), span = high - low || 1;
      const x = 20 + index * (width - 40) / Math.max(1, points.length - 1);
      const y = height - 20 - (point.value - low) / span * (height - 40);
      context.strokeStyle = '#a7b7c1';
      context.lineWidth = 1;
      context.beginPath(); context.moveTo(x, 20); context.lineTo(x, height - 20); context.stroke();
      context.fillStyle = '#fff';
      context.beginPath(); context.arc(x, y, 4, 0, Math.PI * 2); context.fill();
      tooltip.textContent = `${money(point.value)} · ${point.game || selection} · ${new Date(point.time).toLocaleTimeString()}`;
      tooltip.hidden = false;
      tooltip.style.left = '50%';
      tooltip.style.top = '8px';
    }

    select.addEventListener('change', () => {
      selection = select.value;
      try { localStorage.setItem('statsGraphSelection', selection); } catch {}
      updateResetLabel();
      tooltip.hidden = true;
      draw();
    });
    canvas.addEventListener('pointermove', showHover);
    canvas.addEventListener('pointerleave', () => { tooltip.hidden = true; draw(); });

    return {
      render: draw,
      getSelection: () => selection,
      clearSelected() {
        if (selection === 'all') sources.forEach(source => localStorage.removeItem(source.key));
        else {
          const source = sources.find(item => item.name === selection);
          if (source) localStorage.removeItem(source.key);
        }
        tooltip.hidden = true;
        draw();
      }
    };
  };
})();
