(() => {
  'use strict';
  const model = globalThis.NovaModel;
  const { months, launch, evening, team, speed, funnels, assumptions: a, baseline: base } = model;
  const first = months[0];
  const last = months.at(-1);
  const el = id => document.getElementById(id);
  const put = (id, value) => { el(id).textContent = value; };
  const fmt = (n, digits = 0, min = 0) => n.toLocaleString('ru-RU', {
    minimumFractionDigits: min, maximumFractionDigits: digits
  });
  const percent = n => fmt(n, 1) + '%';
  const median = Math.trunc(speed.medianMinutes / 60) + ' ч ' + (speed.medianMinutes % 60) + ' мин';
  const toSummer = (key) => percent(model.growth(last[key], first[key]));
  const list = (id, pairs) => {
    el(id).innerHTML = pairs.map(([label, value]) =>
      `<div><dt>${label}</dt><dd>${value}</dd></div>`).join('');
  };

  function showOverview() {
    put('summer-growth', '+' + toSummer('warm'));
    put('evening-share', percent(evening.share));
    put('start', evening.start);
    put('end', evening.end);
    document.querySelectorAll('[data-median]').forEach(node => { node.textContent = median; });
    const staffing = [
      ['В ежедневной смене', base.shift],
      ['В штате при 5/2', base.staff5],
      ['С резервом ' + percent(a.reservePercent), base.withReserve]
    ];
    el('roster-rows').innerHTML = staffing.map(([label, number]) => {
      const slots = Array.from({ length: base.withReserve }, (_, i) =>
        `<i class="${i >= number ? 'vacant' : i >= base.staff5 ? 'extra' : ''}"></i>`).join('');
      return `<div class="roster-row"><b>${number}</b><span>${label}</span>
        <div class="slots" aria-hidden="true">${slots}</div></div>`;
    }).join('');
  }

  // Каждая серия имеет свою шкалу от нуля. Каждая точка — среднее за месяц.
  function setupFlow() {
    el('data-table').innerHTML = months.map(m =>
      `<tr><th scope="row">${m.name}</th><td>${m.warm}</td><td>${m.hot}</td></tr>`).join('');
    list('peaks', [
      ['контактов в среднем', launch.average],
      ['максимум контактов', launch.max],
      ['максимум горячих заявок', launch.hotMax]
    ]);
    document.querySelector('.launch h3').insertAdjacentHTML('afterend',
      `<p>Пик обычно длится ${launch.days} дня.</p>`);
    const match = input => { input.checked = Number(input.value) === months.length - 1; };
    el('period').querySelectorAll('input').forEach(match);
    el('period').addEventListener('change', updateFlow);
    updateFlow();
    const observer = new ResizeObserver(drawChart);
    document.querySelectorAll('.plot').forEach(node => observer.observe(node));
  }

  const monthIndex = () => Number(el('period').querySelector(':checked').value);
  function updateFlow() {
    const index = monthIndex();
    const month = months[index];
    const previous = months[index - 1];
    const compareTo = ['', 'июню', 'июлю'][index];
    for (const key of ['warm', 'hot']) {
      put(key + '-value', month[key]);
      el(key + '-change').innerHTML = previous
        ? `<strong>+${fmt(model.growth(month[key], previous[key]), 1, 1)}%</strong> к ${compareTo}`
        : 'Базовый месяц';
    }
    const ratio = fmt(model.ratio(month.warm, month.hot), 1);
    put('flow-note', `На одну горячую заявку приходится около ${ratio} тёплого контакта. Группы могут пересекаться.`);
    selectMonth();
  }

  // Данные не меняются при выборе месяца, меняется только выделение.
  function selectMonth() {
    const index = monthIndex();
    document.querySelectorAll('.plot').forEach(plot => {
      plot.querySelectorAll('[data-month]').forEach(node => {
        const chosen = Number(node.dataset.month) === index;
        node.classList.toggle('active', chosen);
        if (node.classList.contains('point')) node.classList.toggle('picked', chosen);
        if (node.classList.contains('month')) node.classList.toggle('selected', chosen);
      });
    });
  }

  function drawChart() {
    for (const [key, ceiling] of [['warm', 200], ['hot', 20]]) {
      const plot = document.querySelector('.plot.' + key);
      const w = plot.clientWidth;
      const h = plot.clientHeight;
      if (!w || !h) continue;
      const unit = parseFloat(getComputedStyle(plot).fontSize) / 16;
      const left = 51 * unit;
      const right = w - 30 * unit;
      const floor = h - 33 * unit;
      const x = i => left + (right-left)*i/(months.length-1);
      const y = n => floor - n/ceiling*(floor-25 * unit);
      const path = months.map((m,i) => (i ? 'L' : 'M') + x(i) + ' ' + y(m[key])).join(' ');
      const guides = [0,ceiling/2,ceiling].map(n =>
        `<line x1="${33 * unit}" x2="${w-3}" y1="${y(n)}" y2="${y(n)}" class="gridline"/>
        <text x="${26 * unit}" text-anchor="end" y="${y(n)+4 * unit}">${n}</text>`).join('');
      const points = months.map((m,i) => {
        const dot = key === 'warm' ? '<circle r="4.5"/>' : '<rect x="-4" y="-4" width="8" height="8" rx="1"/>';
        return `<line data-month="${i}" x1="${x(i)}" x2="${x(i)}" y1="${y(m[key])}" y2="${floor}" class="guide"/>
          <g class="point" data-month="${i}" transform="translate(${x(i)},${y(m[key])})">
            <circle class="halo" r="10"/>${dot}<text y="${-11 * unit - 3}">${m[key]}</text>
          </g>
          <text data-month="${i}" class="month" x="${x(i)}" y="${h - 6 * unit}">${m.name}</text>`;
      }).join('');
      plot.innerHTML = `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
        ${guides}<path d="${path} L${right},${floor} H${left}Z" fill="currentColor" fill-opacity=".055"/>
        <path class="series" d="${path}"/>${points}</svg>`;
    }
    selectMonth();
  }

  function showService() {
    // 50 одинаковых делений, каждое соответствует двум процентным пунктам.
    const steps = 50;
    const count = evening.share * steps / 100;
    el('dial').innerHTML = Array.from({length: steps}, (_, i) => {
      const angle = -90 + (i + 0.5) * 180 / steps;
      const color = i < count ? `hsl(${337 + 48 * i / (count - 1)} 75% ${39 + 14 * i / (count - 1)}%)` : '#e8e1e3';
      return `<path d="M125 5V31" stroke="${color}" stroke-width="4" stroke-linecap="round"
        transform="rotate(${angle} 125 125)"/>`;
    }).join('');
    put('evening-value', percent(evening.share));
    put('evening-label', 'контактов с ' + evening.start + ' до ' + evening.end);
    put('remainder', percent(100 - evening.share) + ' — в остальное время');
    list('rates', [
      ['Ответ за 15 минут', percent(speed.within15)],
      ['Ответ за 3 рабочих часа', percent(speed.within3h)]
    ]);
    el('automation').innerHTML = `На <b>${percent(speed.auto)}</b> сообщений сначала отвечает только автоматика. Менеджер подключается позже или не подключается.`;
    put('team-count', '· ' + team.staff + ' чел.');
    el('shift-average').innerHTML = `В смене в среднем <b>${fmt(team.shift, 1)}</b> менеджера`;
    list('team-list', [
      ['В штате', team.staff],
      ['В среднем в смене', fmt(team.shift, 1)],
      ['Работа отдела', a.days + ' дней в неделю'],
      ['Попытки звонка', team.calls],
      ['Сообщения', team.messages],
      ['На телефоне, включая гудки', team.minutes + ' мин'],
      ['Зафиксированная активность', fmt(team.activity, 1) + ' ч']
    ]);
  }

  function setupFunnel() {
    const stages = ['Входящий поток', 'Начали диалог', 'Оформили заказ или внесли деньги', 'Полностью оплатили за 14 дней'];
    el('stages').innerHTML = stages.map(label =>
      `<li><span>${label}</span><div class="bar" aria-hidden="true"><i></i></div><b></b></li>`).join('');
    const comparison = [['warm', 'Тёплые контакты'], ['hot', 'Горячие заявки']];
    el('compare-bars').innerHTML = comparison.map(([key,label]) => {
      const rate = funnels[key].at(-1);
      return `<div class="${key}"><dt>${label}</dt>
        <dd><span class="bar" aria-hidden="true"><i style="transform:scaleX(${rate/100})"></i></span>${percent(rate)}</dd></div>`;
    }).join('');
    el('conversion-note').innerHTML = `У горячих заявок конверсия выше на <b>${model.paymentGap} п. п.</b>, или в <b>${fmt(model.paymentRatio, 2)} раза</b>.`;
    function render(key) {
      el('funnel').dataset.segment = key;
      [...el('stages').children].forEach((row, i) => {
        row.querySelector('i').style.transform = 'scaleX(' + model.ratio(funnels[key][i], funnels[key][0]) + ')';
        row.querySelector('b').textContent = funnels[key][i];
      });
      put('conversion', percent(funnels[key].at(-1)));
    }
    el('segment').querySelector('[value=warm]').checked = true;
    el('segment').addEventListener('change', e => render(e.target.value));
    render('warm');
  }


  function setupStaff() {
    const input = el('managers');
    const less = el('less');
    const more = el('more');
    const maxCapacity = model.scenario(a.max).capacity;
    const staff = el('staff');
    const ticks = staff.querySelector('.ticks');
    const meter = staff.querySelector('.meter');
    const fill = meter.querySelector('i');
    input.min = a.min;
    input.max = a.max;
    input.value = base.shift;
    ticks.innerHTML = Array.from({length: a.max - a.min + 1}, (_, i) =>
      `<span>${a.min + i}</span>`).join('');
    put('conditions', `Нужно ${a.hours} ч в день · ${a.perManager} полезных часов на менеджера · ${a.days} дней в неделю`);
    staff.querySelector('.capacity').style.setProperty('--target', a.hours / maxCapacity * 100 + '%');
    put('target', 'Нужно ' + a.hours + ' ч');
    put('max-capacity', maxCapacity + ' ч');
    const status = {
      deficit: 'Дефицит',
      balance: 'Минимальный баланс',
      reserve: 'Резерв'
    };
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let previous = input.valueAsNumber;
    let feedback;
    function update() {
      const s = model.scenario(input.valueAsNumber);
      less.disabled = s.count === a.min;
      more.disabled = s.count === a.max;
      input.style.setProperty('--fill', (s.count - a.min) / (a.max - a.min) * 100 + '%');
      ticks.querySelector('.selected')?.classList.remove('selected');
      ticks.children[s.count - a.min].classList.add('selected');
      put('count', s.count);
      put('load', fmt(s.load, 2) + ' ч');
      put('capacity-math', `${s.count} × ${a.perManager} ч = `);
      put('capacity', s.capacity + ' ч');
      put('util', fmt(s.utilization, 1, 1) + '%');
      put('employees', s.staff5 + ' чел.');
      put('margin', (s.margin > 0 ? '+' : '−') + Math.abs(s.margin) + ' ч');
      put('status', status[s.status]);
      staff.dataset.status = s.status;
      const note = {
        deficit: `Не хватает ${Math.abs(s.margin)} ч в день. Для текущего потока нужно минимум ${base.shift} человек в смене.`,
        balance: `На всю смену остаётся всего ${s.margin} ч. В дни запуска этого запаса может не хватить.`,
        reserve: `Свободно ${s.margin} ч в день. Сколько часов займёт работа в дни запуска, неизвестно.`
      };
      put('scenario-note', note[s.status]);
      // Длина полосы показывает мощность. Штриховка выделяет отклонение от потребности.
      fill.style.transform = 'scaleX(' + s.capacity / maxCapacity + ')';
      meter.style.setProperty('--available', s.capacity / maxCapacity * 100 + '%');
      // Цифры меняются сразу. Короткий сдвиг отмечает направление шага.
      feedback?.cancel();
      if (s.count !== previous && !reduced.matches && !staff.querySelector(':focus-visible')) {
        const offset = s.count > previous ? 2 : -2;
        feedback = staff.querySelector('.results').animate(
          [{ transform: 'translateY(' + offset + 'px)' }, { transform: 'none' }],
          { duration: 150, easing: 'ease-out' }
        );
      }
      previous = s.count;
    }
    input.addEventListener('input', update);
    less.addEventListener('click', () => { input.stepDown(); update(); if (less.disabled) input.focus(); });
    more.addEventListener('click', () => { input.stepUp(); update(); if (more.disabled) input.focus(); });
    const steps = [
      ['В смене ежедневно', base.shift, `${a.hours} ÷ ${a.perManager} ≈ ${fmt(base.exact, 2)}`],
      ['Штат при ' + a.shifts + ' сменах', base.staff6, `${base.shift} × ${a.days} ÷ ${a.shifts} ≈ ${fmt(base.shift * a.days / a.shifts, 2)}`],
      ['Штат при 5/2', base.staff5, `${base.shift} × ${a.days} ÷ 5 = ${fmt(base.shift * a.days / 5, 1)}`],
      ['5/2 с резервом', base.withReserve, `${base.staff5} + ${percent(a.reservePercent)} от ${base.staff5}`]
    ];
    el('calculation').innerHTML = steps.map(([name, count, formula]) =>
      `<div><span>${name}</span><b>${count} чел.</b><small>${formula}</small></div>`).join('');
    put('reserve-note', `Численность округляем вверх на каждом шаге. Резерв ${percent(a.reservePercent)} на отпуска, болезни и пики — допущение. Он не гарантирует, что команда справится с запуском.`);
    update();
  }

  function setupNavigation() {
    const menu = el('menu');
    const nav = el('nav');
    const links = Array.from(nav.querySelectorAll('a'));
    const sections = links.map(link => document.querySelector(link.hash));
    const setMenu = open => {
      menu.setAttribute('aria-expanded', String(open));
      nav.classList.toggle('open', open);
      menu.querySelector('use').setAttribute('href', open ? '#i-close' : '#i-menu');
    };
    menu.addEventListener('click', () => {
      const opening = !nav.classList.contains('open');
      setMenu(opening);
      if (opening) links[0].focus({preventScroll:true});
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && nav.classList.contains('open')) {
        setMenu(false);
        menu.focus();
      }
    });
    document.addEventListener('focusin', e => {
      if (!nav.contains(e.target) && !menu.contains(e.target)) setMenu(false);
    });
    document.addEventListener('click', e => {
      if (!menu.contains(e.target)) setMenu(false);
      const link = e.target.closest('a[href^="#"]');
      if (link) {
        const target = document.querySelector(link.hash);
        target.focus({preventScroll:true});
      }
    });
    function highlight() {
      let active = 0;
      const line = document.querySelector('header').offsetHeight + 65;
      const rects = sections.map(section => section.getBoundingClientRect());
      for (let i = 1; i < rects.length; i++) {
        if (rects[i].top <= line && (rects[i].top !== rects[i-1].top || location.hash === links[i].hash)) active = i;
      }
      if (window.innerHeight + scrollY >= document.documentElement.scrollHeight - 3) {
        // На высоком экране две последние секции могут полностью помещаться вместе.
        const target = links.findIndex(link => link.hash === location.hash);
        active = target >= 0 && rects[target].top >= line - 65 ? target : links.length - 1;
      }
      links.forEach((link, i) => {
        if (i === active) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
    }
    window.addEventListener('scroll', highlight, {passive:true});
    window.addEventListener('hashchange', highlight);
    window.addEventListener('resize', highlight);
    highlight();
  }

  showOverview();
  setupFlow();
  showService();
  setupFunnel();
  setupStaff();
  put('reason', `Вечером поступает ${percent(evening.share)} контактов. Медиана первого касания — ${median}. У подрядчика в среднем ${fmt(team.shift, 1)} менеджера в смене при расчётном минимуме ${base.shift} на обычный день.`);
  put('start-pilot', evening.start);
  put('end-pilot', evening.end);
  setupNavigation();
})();
