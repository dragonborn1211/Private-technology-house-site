// Figures stay within this page. Events only carry the selected scenario.
(function () {
  'use strict';
  const $ = sel => document.querySelector(sel);
  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  };
  const en = () => document.documentElement.lang === 'en';
  const t = (ru, eng) => en() ? eng : ru;
  const num = (n, digits = 1) => n.toLocaleString(en() ? 'en-US' : 'ru-RU', { maximumFractionDigits: digits });
  const rub = n => num(Math.round(n), 0) + ' ₽';
  const hours = n => num(n) + t(' ч',' h');
  const months = n => num(n) + t(' мес.',' mo');
  const scenarios = {
    automation: ['automation','Сколько стоит рутина?','What does routine work cost?', ['qty','time','salary'], ['coverage','days','dayLength','fee']],
    integration: ['bitrix24','Сколько стоит ручной ввод?','What does data entry cost?', ['moves','minutes','salary'], ['transferShare','days','dayLength','fee']],
    site: ['sites','Когда окупится сайт?','When will the site pay off?', ['orders','margin','build'], ['ads','hosting','period']],
    support: ['care','Чего стоит простой?','What does downtime cost?', ['lost','margin','support'], ['reduction','period']]
  };
  // The starting figures illustrate one workload, not measured customer outcomes.
  const fields = {
    qty: ['Операций в день','Tasks per day',10,0,200,1],
    time: ['Минут на операцию','Minutes per task',10,0,60,0.5],
    moves: ['Переносов в день','Transfers per day',20,0,300,1],
    minutes: ['Минут на перенос','Minutes per transfer',4,0,45,0.5],
    salary: ['Оклад в месяц','Monthly salary',60000,0,500000,1,'₽'],
    rate: ['Оплата за час','Hourly rate',350,0,10000,1,'₽'],
    days: ['Рабочих дней в месяц','Workdays per month',22,1,31,1],
    dayLength: ['Часов в рабочем дне','Hours per workday',8,1,24,0.5],
    coverage: ['Ожидаемая экономия времени','Estimated time saved',80,0,100,1,'%'],
    transferShare: ['Ожидаемая экономия времени','Estimated time saved',90,0,100,1,'%'],
    fee: ['Подписка в месяц','Monthly subscription',5000,0,100000,1,'₽'],
    setup: ['Разовые затраты','Setup costs',0,0,1000000,1,'₽'],
    period: ['Период оценки','Estimate period',12,1,60,1,'мес.','mo'],
    orders: ['Новых заказов в месяц','New orders per month',3,0,500,1],
    margin: ['Прибыль с одного заказа','Profit per order',6000,0,100000,1,'₽'],
    build: ['Бюджет на разработку','Build budget',59000,0,1000000,1,'₽'],
    ads: ['Реклама в месяц','Monthly advertising',0,0,200000,1,'₽'],
    hosting: ['Содержание сайта в месяц','Monthly running costs',1000,0,100000,1,'₽'],
    lost: ['Заказов в месяц теряется из-за сбоев','Orders lost to outages per month',4,0,300,1],
    reduction: ['Какую долю заказов удастся сохранить','Estimated share of orders retained',50,0,100,1,'%'],
    support: ['Поддержка в месяц','Monthly support',10000,0,100000,1,'₽']
  };
  const app = $('[data-calc]');
  const extra = $('.calc-more');
  const modes = Object.keys(scenarios);
  const model = {};
  const hourly = new Set();
  const isWork = key => key==='automation' || key==='integration';
  function inputs(key) {
    const [, , , basic, more] = scenarios[key];
    if (!hourly.has(key)) return [basic, more];
    return [[basic[0],basic[1],'rate'], [...more.filter(k=>k!=='dayLength'),'setup','period']];
  }
  function defaults(key) {
    const values = scenarios[key].slice(3).flat();
    if (isWork(key)) values.push('rate','setup','period');
    return Object.fromEntries(values.map(k => [k,fields[k][2]]));
  }
  modes.forEach(key => { model[key] = defaults(key); });
  const requested = new URLSearchParams(location.search).get('mode');
  let mode = modes.includes(requested) ? requested : modes[0];
  let summary = '', timer;
  function emit(action) {
    window.dispatchEvent(new CustomEvent('pt:calculator', {detail:{action,mode}}));
  }
  function field(key) {
    const [ru, eng, , min, max, step, unit, englishUnit] = fields[key];
    const label = t(ru,eng), suffix = en() && englishUnit ? englishUnit : unit;
    const div = el('div','calc-field'), row = el('div','calc-row');
    const box = el('div','calc-input'), title = el('label','',label);
    const input = el('input','ym-disable-keys'), slider = el('input','calc-range ym-disable-keys');
    title.htmlFor = 'calc-' + key;
    input.id = title.htmlFor;
    for (const control of [input,slider]) {
      Object.assign(control,{type:control === input ? 'number' : 'range', min, max, step, value:model[mode][key]});
      control.setAttribute('aria-label',label + (suffix ? ' (' + suffix + ')' : ''));
    }
    input.required = true;
    input.title = t('Диапазон ','Range ') + num(min) + '–' + num(max) + t(', шаг ', ', step ') + num(step);
    input.inputMode = step < 1 ? 'decimal' : 'numeric';
    input.autocomplete = 'off';
    function paint() {
      slider.style.setProperty('--part',(slider.valueAsNumber-min)*100/(max-min)+'%');
    }
    function edit(event) {
      if (event.target === slider) input.value = slider.value;
      if (!input.validity.valid) { render(); return; }
      const n = input.valueAsNumber;
      const changed = model[mode][key] !== n;
      model[mode][key] = n;
      slider.value = n;
      paint();
      if (render() && changed) emit('use');
    }
    input.addEventListener('input',edit);
    slider.addEventListener('input',edit);
    input.addEventListener('keydown', e => { if (e.key==='Enter') input.blur(); });
    input.addEventListener('blur', () => {
      if (input.validity.valid) return;
      input.value = model[mode][key];
      render();
      status(t('Возвращено предыдущее значение','Previous value restored'));
    });
    box.append(input);
    if (suffix) box.append(el('span','',suffix));
    row.append(title,box);
    div.append(row,slider);
    paint();
    return div;
  }
  function dial(figure, unit, percent, share) {
    const part = Math.max(0, Math.min(100, percent));
    const a = Math.PI * part / 100;
    $('#calc-progress').setAttribute('stroke-dasharray',part+' 101');
    $('#calc-point').setAttribute('cx',180-133*Math.cos(a));
    $('#calc-point').setAttribute('cy',176-133*Math.sin(a));
    $('#calc-total').textContent = figure;
    $('#calc-total').style.fontSize = figure.length>4 ? Math.min(15, 85/figure.length)+'cqw' : '';
    $('#calc-unit').textContent = unit;
    const label = isWork(mode) && !hourly.has(mode) ? t('Стоимость времени','Time value') : t('Итог','Balance');
    $('#calc-preview').textContent = figure==='—' || mode==='site' ? figure+' '+unit :
      label+' · '+figure+t('/мес.','/mo');
    $('#calc-share').textContent = share;
  }
  function render() {
    const v = model[mode], rows = [];
    const metrics = $('#calc-metrics');
    metrics.replaceChildren();
    summary = '';
    if (app.querySelector('input:invalid')) {
      dial('—',t('Проверьте ввод','Check input'),0,'');
      const bad = app.querySelector('input:invalid');
      $('#calc-note').textContent = t('Допустимые значения от ','Allowed range from ')+bad.min+t(' до ',' to ')+bad.max+t(', шаг ',', step ')+num(+bad.step);
      return false;
    }
    function row(name, value, negative) {
      rows.push(name+' — '+value);
      const group = el('div');
      group.append(el('dt','',name),el('dd',negative?'negative':'',value));
      metrics.append(group);
    }
    const balance = (net,oneOff) => {
      const total = net*v.period-oneOff;
      row(t('Итог за ','Balance over ')+months(v.period),rub(total),total<0);
    };
    const term = (cost, net) => {
      if (!cost) return t('Нет вложений','No setup cost');
      if (net<=0) return t('Не окупается','No payback');
      const n = Math.ceil(cost*10/net)/10;
      return n>9999 ? t('Более 9 999 мес.','Over 9,999 mo') : months(n);
    };
    let note;
    if (mode==='site') {
      const net = v.orders*v.margin-v.ads-v.hosting;
      const progress = v.build ? 100*net*v.period/v.build : 0;
      const payback = term(v.build,net);
      const time = v.build && net>0;
      dial(time ? payback.split(/ (?:мес\.|mo)$/)[0] : '—', time ? t('мес. до окупаемости','months to payback') : payback,progress,
        v.build ? t('За ','Over ')+months(v.period)+' · '+num(Math.min(100,Math.max(0,progress)),0)+'%' : '');
      row(t('Прибыль с новых заказов','Profit from new orders'),rub(v.orders*v.margin));
      row(t('Реклама и сайт в месяц','Ads and running costs'),rub(v.ads+v.hosting));
      row(t('Останется в месяц','Monthly balance'),rub(net),net<0);
      balance(net,v.build);
      note=t('Берите только дополнительные заказы. Из суммы заказа вычтите себестоимость и доставку. Реклама и содержание сайта учитываются отдельно.',
        'Count additional orders only. Deduct fulfilment and shipping costs from each sale. Ads and running costs are counted separately.');
    } else if (mode==='support') {
      const losses = v.lost*v.margin;
      const avoided = losses*v.reduction/100;
      const net = avoided-v.support;
      dial(rub(net),t('в месяц','per month'),losses ? v.reduction : 0,
        (losses ? v.reduction : 0)+t('% потерь','% of losses'));
      row(t('Потери за месяц','Monthly losses'),rub(losses));
      row(t('Можно сохранить','Potential recovery'),rub(avoided));
      row(t('Поддержка в месяц','Monthly support'),rub(v.support));
      balance(net,0);
      note=t('Допустим, поддержка поможет сохранить '+v.reduction+'% потерянных заказов. Если клиент просто оплатил позже, исключите этот заказ.',
        'Assumes support saves '+v.reduction+'% of lost orders. Exclude customers who paid later.');
    } else {
      const byHour = hourly.has(mode);
      const time = (v.qty ?? v.moves)*(v.time ?? v.minutes)*v.days/60;
      const percent = v.coverage ?? v.transferShare;
      const saved = time*percent/100;
      const rate = byHour ? v.rate : v.salary/(v.days*v.dayLength);
      const value = saved*rate, net = Math.round((value-v.fee)*100)/100;
      const amount = byHour ? net : value;
      $('#calc-caption').textContent = byHour ? (net<0 ? t('Расходы выше экономии','Costs exceed savings') : t('Экономия после подписки','Net savings')) :
        t('Стоимость времени','Value of time saved');
      dial(rub(amount),t('в месяц','per month'),time ? percent : 0,
        (time ? percent : 0)+t('% времени','% of time'));
      row(t('Вручную за месяц','Manual work per month'),hours(time));
      row(t('Освободится','Time freed'),hours(saved));
      if (byHour) row(t('До вычета подписки','Before subscription'),rub(value));
      row(t('Подписка в месяц','Monthly subscription'),rub(v.fee));
      if (byHour) {
        if (v.setup) row(t('Срок окупаемости','Payback period'),term(v.setup,net));
        balance(net,v.setup);
      }
      const assumption = t('Расчёт на '+v.days+' раб. дн. Допустим, освободится '+percent+'% времени. ',
        'Assumes '+v.days+' workdays and '+percent+'% less time. ');
      note=assumption+(byHour ?
        t('Экономия возможна, если вы перестанете оплачивать эти часы.','Savings require a corresponding reduction in paid hours.') :
        t('При окладе расходы на зарплату останутся прежними. Освободится время для других задач.','With a fixed salary, payroll is unchanged. This time is available for other work.'));
      if (!byHour && time>v.days*v.dayLength) note+=t(' Для такого объёма нужны несколько сотрудников с одинаковым окладом.',' This workload assumes multiple employees on the same salary.');
    }
    $('#calc-note').textContent = note;
    const lines = inputs(mode).flat().map(k => {
      const n = v[k];
      const f=fields[k];
      return t(f[0],f[1])+' — '+num(n)+' '+(en() && f[7] || f[6] || '');
    });
    summary = ['PTH · '+$('.calc-tab[aria-pressed=true]').textContent,t('Предварительная оценка','Illustrative estimate'),
      ...lines,'',$('#calc-total').textContent+' '+$('#calc-unit').textContent,...rows,note].join('\n');
    return true;
  }
  function status(msg) {
    clearTimeout(timer);
    $('#calc-status').textContent = msg;
    timer = setTimeout(()=> { $('#calc-status').textContent=''; },3000);
  }
  function show() {
    const [service,ru,eng] = scenarios[mode];
    const [basic,more] = inputs(mode);
    app.dataset.calc = mode;
    app.querySelectorAll('.calc-tab').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.mode===mode)));
    $('#calc-question').textContent = t(ru,eng);
    $('#calc-caption').textContent = mode==='site' ? t('Окупаемость сайта','Website payback') :
      mode==='support' ? t('После оплаты поддержки','After support costs') : '';
    $('#calc-extra-title').textContent = mode==='site' ? t('Реклама и расходы','Ads and expenses') :
      mode==='support' ? t('Доля сохранённых заказов и период','Orders retained and period') : t('Уточнить расчёт','Adjust assumptions');
    $('#calc-pay').hidden = !isWork(mode);
    $('#calc-hourly').checked = hourly.has(mode);
    $('#calc-fields').replaceChildren(...basic.map(field));
    $('#calc-extra').replaceChildren(...more.map(field));
    $('#calc-service').href=(en()?'/en/':'/')+service;
    $('#calc-service').textContent=t('Об услуге →','View service →');
    for (const link of document.querySelectorAll('[data-lang]')) {
      link.href=(link.dataset.lang==='en'?'/en/':'/')+'calculator?mode='+mode;
    }
    render();
  }
  const ticks=[];
  for(let i=0;i<=80;i++) {
    const angle=Math.PI*i/80;
    const at = r => (180-r*Math.cos(angle)).toFixed(2)+' '+(176-r*Math.sin(angle)).toFixed(2);
    ticks.push('M'+at(144)+'L'+at(i%10===0?158:149));
  }
  $('#calc-ticks').setAttribute('d',ticks.join(''));
  app.querySelectorAll('.calc-tab').forEach(button=>button.addEventListener('click',()=>{
    if (button.dataset.mode===mode) return;
    mode = button.dataset.mode;
    extra.open = false;
    const url = new URL(location.href);
    url.searchParams.set('mode',mode);
    if (url.protocol!=='file:') history.replaceState(history.state,'',url);
    show();
    emit('mode');
  }));
  $('#calc-hourly').addEventListener('change',e=>{
    if (e.target.checked) hourly.add(mode); else hourly.delete(mode);
    show();
    emit('use');
  });
  $('.calc-reset').addEventListener('click',()=>{
    hourly.delete(mode);
    model[mode]=defaults(mode);
    show();
    status(t('Пример восстановлен','Example restored'));
  });
  $('.calc-copy').addEventListener('click',async()=>{
    if (!summary) return;
    try {
      await navigator.clipboard.writeText(summary);
      status(t('Расчёт скопирован','Estimate copied'));
      emit('copy');
    } catch {
      status(t('Нет доступа к буферу обмена','Clipboard unavailable'));
    }
  });
  document.addEventListener('pt:lang',show);
  show();
  app.hidden=false;
})();
