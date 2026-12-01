(() => {
  'use strict';

  const scenes = [...document.querySelectorAll('.scene')];
  const maxSteps = [3, 3, 2, 2];
  const endpoint = window.BAROMETER_DATA_URL || 'data.json';
  const isDemo = new URLSearchParams(window.location.search).get('demo') === '1' || window.location.hash === '#demo';
  const EVENT_COPY = [
    ['Декабрь 2026', 'Сопоставляем июльский и октябрьский прогнозы<br>с текущей ценой на ферме', 'Проверка'],
    ['Апрель 2027', 'Фиксируем ожидания участников<br>на весну 2027 года', 'Новый прогноз'],
    ['Декабрь 2027', 'Фиксируем долгосрочные ожидания<br>на конец 2027 года', 'Долгосрочный прогноз']
  ];
  const DECEMBER_RANGES = ['33–34 ₽/кг', '34–35 ₽/кг', '35–36 ₽/кг', '36–37 ₽/кг', '37–38 ₽/кг', '38–39 ₽/кг', '39–40 ₽/кг', '40–41 ₽/кг', '41–42 ₽/кг', '42–43 ₽/кг', '43–44 ₽/кг'];
  const EXPECTATION_RANGES = ['33–34 ₽/кг', '34–35 ₽/кг', '35–36 ₽/кг', '36–37 ₽/кг', '37–38 ₽/кг', '38–39 ₽/кг', '39–40 ₽/кг', '40–41 ₽/кг', '41–42 ₽/кг', '42–43 ₽/кг', '43–44 ₽/кг', '44–45 ₽/кг', '45–46 ₽/кг', '46–47 ₽/кг', '47–48 ₽/кг', '48–49 ₽/кг', '49–50 ₽/кг', '50+ ₽/кг'];

  let scene = 0;
  let step = 0;
  let mode = 'preview';
  const initialData = structuredClone(window.BAROMETER_DATA);
  if (isDemo && window.BAROMETER_DEMO_DATA) {
    initialData.updatedAt = window.BAROMETER_DEMO_DATA.updatedAt;
    Object.assign(initialData.polls, structuredClone(window.BAROMETER_DEMO_DATA.polls));
    document.body.classList.add('demo');
    const badge = document.createElement('div');
    badge.className = 'demo-badge';
    badge.textContent = 'ТЕСТОВЫЕ ДАННЫЕ';
    document.body.appendChild(badge);
  }
  let live = initialData;
  let snapshot = null;

  const pct = (value, total) => total ? 100 * value / total : 0;
  const fmt = number => new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 }).format(number);
  const safe = value => String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);

  function current() {
    return mode === 'stage' && snapshot ? snapshot : live;
  }


  function leadingRange(poll) {
    if (!poll?.responses?.length) return null;
    const [label, value] = [...poll.responses].sort((a, b) => b[1] - a[1])[0];
    return { label, share: pct(value, poll.participants) };
  }

  function waveBars(poll, className) {
    const values = new Map(poll?.responses || []);
    const shares = EXPECTATION_RANGES.map(label => pct(values.get(label) || 0, poll?.participants));
    const max = Math.max(...shares, 0);
    return `<div class="wave-bars ${className}">${EXPECTATION_RANGES.map((label, index) => {
      const share = shares[index];
      const top = share === max && max > 0;
      return `<i class="wave-bar ${top ? 'top' : ''}" style="--h:${Math.min(92, share / 32 * 92)}%" title="${safe(label)} — ${fmt(share)}%" aria-label="${safe(label)} — ${fmt(share)}%"><b>${fmt(share)}%</b></i>`;
    }).join('')}</div>`;
  }

  function expectationWaves(july, octoberForecast, decemberCurrent, canShowDecember) {
    const decemberLead = leadingRange(decemberCurrent);
    const decemberRow = canShowDecember
      ? `<div class="wave-row december-wave stage-3"><div class="wave-meta"><span>ТЕКУЩАЯ СИТУАЦИЯ 03.12.2026</span><small>${decemberCurrent.participants} участников · пик ${safe(decemberLead?.label || '—')}</small></div>${waveBars(decemberCurrent, 'december-bars')}</div>`
      : `<div class="wave-row december-wave stage-3"><div class="wave-meta"><span>ТЕКУЩАЯ СИТУАЦИЯ 03.12.2026</span><strong>Ожидаем результаты</strong><small>Цена на ферме</small></div><div class="wave-waiting">Данные пока не внесены</div></div>`;
    return `
      <div class="waves-caption"><div><b>Распределение ожиданий</b><small>Сырое молоко: 3,7% жир, 3,2% белок; цена на ферме, без НДС; ₽/кг</small></div><span>Доли участников, %</span></div>
      <div class="waves-chart">
        <div class="wave-row july-wave"><div class="wave-meta"><span>ПРОГНОЗ 16.07.2026</span><small>${july.participants} участников · пик 38–39 ₽/кг</small></div>${waveBars(july, 'july-bars')}</div>
        <div class="wave-row october-wave stage-2"><div class="wave-meta"><span>ПРОГНОЗ 02.10.2026</span><small>${octoberForecast.participants} участников · пик 44–45 ₽/кг</small></div>${waveBars(octoberForecast, 'october-bars')}</div>
        ${decemberRow}
        <div class="waves-axis"><span></span>${EXPECTATION_RANGES.map((label, index) => `<i class="${index % 2 ? 'minor' : ''}">${safe(label.replace(' ₽/кг', ''))}</i>`).join('')}</div>
      </div>`;
  }

  function mini(poll, index) {
    const [title, copy, status] = EVENT_COPY[index];
    const date = '03.12.2026';
    return `
      <article class="mini" data-mini="${index}">
        <div class="date">${date}</div>
        <h3>${title}</h3>
        <div class="event-copy">${copy}</div>
        <div class="event-status">${status}</div>
      </article>`;
  }

  function priceMid(label) {
    const numbers = String(label).match(/\d+(?:[.,]\d+)?/g)?.map(value => Number(value.replace(',', '.'))) || [];
    if (/ниже/i.test(label) && numbers.length) return numbers[0] - 1;
    return numbers.length > 1 ? (numbers[0] + numbers[1]) / 2 : numbers[0] || 32;
  }

  function columns(poll) {
    const rows = poll.responses
      .map(([label, value]) => ({ label, value, p: pct(value, poll.participants), n: Number(String(label).match(/\d+/)?.[0] || 999) }))
      .sort((a, b) => a.n - b.n);
    const rank = [...rows].sort((a, b) => b.value - a.value).slice(0, 3);
    const max = Math.max(...rows.map(row => row.p), 1);
    return `<div class="panel-head"><div><span>ПРОГНОЗ 03.12.2026</span><h2>Распределение ожиданий</h2></div><strong>${poll.participants} голосов</strong></div><div class="columns">${rows.map(row => {
      const rankNumber = rank.indexOf(row);
      return `<div class="column ${rankNumber >= 0 ? 'top' : ''}" style="--h:${row.p / max * 90}%"><b>${fmt(row.p)}%</b><i></i><span>${safe(row.label)}</span></div>`;
    }).join('')}</div>`;
  }

  function render() {
    const data = current();
    const polls = data.polls;
    document.getElementById('timelineGrid').innerHTML = [polls['P-2026-12-03-C'], polls['P-2026-12-03-F'], polls['P-2026-12-03-D27']].map(mini).join('');
    const julyForecast = polls['P-2026-07-16'];
    const octoberForecast = polls['P-2026-10-02-F'];
    const decemberCurrent = polls['P-2026-12-03-C'];
    const canShowCurrent = decemberCurrent.ready && (mode === 'preview' || decemberCurrent.reveal);
    document.getElementById('scene3Waves').innerHTML = expectationWaves(julyForecast, octoberForecast, decemberCurrent, canShowCurrent);
    const julyLead = leadingRange(julyForecast);
    const octoberLead = leadingRange(octoberForecast);
    const shortRange = label => String(label).replace(/\s*₽\/кг/i, '');
    const julyOctoberShift = priceMid(octoberLead.label) - priceMid(julyLead.label);
    const firstConclusion = `<div class="insight-phase phase-1"><b>${safe(shortRange(julyLead.label))} → ${safe(shortRange(octoberLead.label))} ₽/кг</b><span>к октябрю лидирующий прогнозный диапазон сместился ${julyOctoberShift >= 0 ? 'вверх' : 'вниз'} на ${fmt(Math.abs(julyOctoberShift))} ₽/кг</span></div>`;
    let secondConclusion;
    if (canShowCurrent) {
      const currentLead = leadingRange(decemberCurrent);
      const octoberDecemberShift = priceMid(currentLead.label) - priceMid(octoberLead.label);
      const shiftCopy = octoberDecemberShift === 0
        ? 'декабрьская оценка участников совпала с лидирующим октябрьским прогнозом'
        : `декабрьская оценка участников оказалась на ${fmt(Math.abs(octoberDecemberShift))} ₽/кг ${octoberDecemberShift > 0 ? 'выше' : 'ниже'} октябрьского прогноза`;
      secondConclusion = `<div class="insight-phase phase-2"><b>${safe(shortRange(octoberLead.label))} → ${safe(shortRange(currentLead.label))} ₽/кг</b><span>${shiftCopy}</span></div>`;
    } else {
      secondConclusion = '<div class="insight-phase phase-2 pending-conclusion"><b>Ожидаем оценку 3 декабря</b><span>после внесения результатов сравним её с октябрьским прогнозом</span></div>';
    }
    document.getElementById('scene3Insight').innerHTML = firstConclusion + secondConclusion;

    const decemberForecast = polls['P-2026-12-03-F'];
    const canShowForecast = decemberForecast.ready && (mode === 'preview' || decemberForecast.reveal);
    document.getElementById('forecastAprilPanel').innerHTML = canShowForecast
      ? columns(decemberForecast)
      : '<div class="waiting"><div><b>Ожидаем прогноз 3 декабря</b>Результаты на апрель 2027 пока не внесены.</div></div>';
    const longForecast = polls['P-2026-12-03-D27'];
    const canShowLong = longForecast.ready && (mode === 'preview' || longForecast.reveal);
    document.getElementById('forecastDecemberPanel').innerHTML = canShowLong
      ? columns(longForecast)
      : '<div class="waiting"><div><b>Ожидаем прогноз 3 декабря</b>Результаты на декабрь 2027 пока не внесены.</div></div>';
    document.getElementById('updated').textContent = `Данные: ${new Date(data.updatedAt).toLocaleString('ru-RU')}`;
    applyReveal();
  }

  function applyReveal() {
    scenes.forEach((item, index) => {
      item.classList.toggle('active', index === scene);
      item.dataset.currentStep = index === scene ? String(step) : '0';
    });
    document.querySelectorAll('.reveal').forEach(element => {
      const owner = element.closest('.scene');
      const index = scenes.indexOf(owner);
      element.classList.toggle('visible', index === scene && Number(element.dataset.step) <= step);
    });
    document.querySelectorAll('.mini').forEach((element, index) => element.classList.toggle('visible', scene === 0 && index < step));
    document.getElementById('sceneNo').textContent = String(scene + 1).padStart(2, '0');
    const done = maxSteps.slice(0, scene).reduce((a, b) => a + b, 0) + step;
    const total = maxSteps.reduce((a, b) => a + b, 0);
    document.getElementById('progress').style.width = `${done / total * 100}%`;
  }

  function forward() {
    if (step < maxSteps[scene]) step++;
    else if (scene < 3) { scene++; step = 0; }
    applyReveal();
  }

  function back() {
    if (step > 0) step--;
    else if (scene > 0) { scene--; step = maxSteps[scene]; }
    applyReveal();
  }

  function restart() { scene = 0; step = 0; applyReveal(); }

  function loadJsonp(url) {
    return new Promise((resolve, reject) => {
      const callback = `milknewsData_${Date.now()}_${Math.random().toString(36).slice(2)}`;
      const script = document.createElement('script');
      const timer = setTimeout(() => cleanup(new Error('JSONP timeout')), 10000);
      const cleanup = error => {
        clearTimeout(timer);
        script.remove();
        delete window[callback];
        if (error) reject(error);
      };
      window[callback] = data => {
        cleanup();
        resolve(data);
      };
      script.onerror = () => cleanup(new Error('JSONP load failed'));
      script.src = `${url}${url.includes('?') ? '&' : '?'}callback=${encodeURIComponent(callback)}&t=${Date.now()}`;
      document.head.appendChild(script);
    });
  }

  async function refresh() {
    if (isDemo) {
      document.getElementById('connection').textContent = 'Демонстрационный режим · данные не сохраняются';
      document.getElementById('statusDot').style.background = '#ffd166';
      render();
      return;
    }
    try {
      const incoming = await loadJsonp(endpoint);
      live = {
        ...initialData,
        ...live,
        ...incoming,
        polls: {
          ...structuredClone(initialData.polls),
          ...(live.polls || {}),
          ...(incoming.polls || {})
        }
      };
      localStorage.setItem('milknews-last-good', JSON.stringify(live));
      document.getElementById('connection').textContent = 'Данные обновлены';
      document.getElementById('statusDot').style.background = '#fff';
      render();
    } catch {
      const cached = localStorage.getItem('milknews-last-good');
      if (cached) live = JSON.parse(cached);
      document.getElementById('connection').textContent = 'Нет связи · показан последний успешный снимок';
      document.getElementById('statusDot').style.background = '#ffd166';
      render();
    }
  }

  function toggleMode() {
    if (mode === 'preview') {
      if (!confirm('Создать сценический снимок текущих данных? После подтверждения автообновление не изменит данные показа до выхода из сценического режима.')) return;
      snapshot = structuredClone(live);
      localStorage.setItem('milknews-stage-snapshot', JSON.stringify(snapshot));
      mode = 'stage';
    } else {
      mode = 'preview';
      snapshot = null;
    }
    const modeBlock = document.querySelector('.mode');
    modeBlock.classList.toggle('stage', mode === 'stage');
    document.getElementById('modeBtn').textContent = mode === 'stage' ? 'СЦЕНИЧЕСКИЙ РЕЖИМ' : 'ПРЕДПРОСМОТР';
    render();
  }

  document.addEventListener('keydown', event => {
    if (event.key === 'ArrowRight') { event.preventDefault(); forward(); }
    if (event.key === 'ArrowLeft') { event.preventDefault(); back(); }
    if (event.key.toLowerCase() === 'f') document.documentElement.requestFullscreen?.();
    if (event.key.toLowerCase() === 'r') refresh();
    if (event.key === 'Home') restart();
  });
  document.getElementById('modeBtn').onclick = toggleMode;
  render();
  refresh();
  setInterval(refresh, 15000);
})();

