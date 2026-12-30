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
  const rub = n => num(n, 2) + ' ₽';
  function duration(minutes) {
    if (minutes > 0 && minutes < 1) return t('<1 мин','<1 min');
    const rounded = Math.round(minutes), h = Math.floor(rounded / 60), m = rounded % 60;
    const whole = h || !m ? num(h) + t(' ч',' h') : '';
    return m ? (whole ? whole+' ' : '') + m + t(' мин',' min') : whole;
  }
  const owners = {
    self: ['Я сам','I do',2],
    developer: ['Разработчик в основном занят сайтом','Our developer mostly works on the website',10],
    colleague: ['Сотрудник совмещает с основной работой','A colleague fits it in around their main job',3],
    contractor: ['Каждый раз ищем исполнителя','We hire people as needed'],
    none: ['Пока никто','No one regularly']
  };
  const scenarios = {
    automation: ['automation','Сколько времени уходит на рутину?','How long do routine tasks take?', ['qty','time','coverage'], ['days','dayLength','salary']],
    integration: ['bitrix24','Как часто вы переносите данные вручную?','How often do you copy data by hand?', ['moves','minutes','transferShare'], ['days','dayLength','salary']],
    servers: ['servers','Какая задача у вас с сервером?','What do you need help with?'],
    ai: ['ai','Сколько времени занимает разбор звонков?','How long does call review take?', ['calls','listen','review'], ['days']],
    support: ['care','Кто сейчас занимается сайтом?','Who looks after your site?']
  };
  const labelOf = pair => t(pair[0],pair[1]);
  const fields = {
    hours: ['Сколько часов в неделю уходит на эти задачи?','Hours spent on these tasks per week',2,0,40,.5],
    checkMinutes: ['Сколько минут в неделю уходит на проверку сервера и резервное копирование вручную?','How many minutes a week do you spend checking the server and running backups?',30,0,600,1],
    calls: ['Звонков для разбора в день','Calls to review per day',5,0,200,1],
    listen: ['Минут на разбор одного звонка','Minutes to review a call',10,0,120,1],
    review: ['Минут на проверку одного отчёта ИИ','Minutes to check one AI report',3,0,120,1],
    qty: ['Операций в день','Tasks per day',10,0,200,1],
    time: ['Минут на операцию','Minutes per task',10,0,60,0.5],
    moves: ['Переносов в день','Transfers per day',20,0,300,1],
    minutes: ['Минут на один перенос','Minutes per transfer',4,0,45,0.5],
    salary: ['Оклад в месяц (необязательно)','Monthly salary (optional)',0,0,500000,1,'₽'],
    rate: ['Оплата за час (необязательно)','Hourly rate (optional)',0,0,10000,1,'₽'],
    days: ['Рабочих дней в месяц','Workdays per month',22,1,31,1],
    dayLength: ['Часов в рабочем дне','Hours per workday',8,1,24,0.5],
    coverage: ['Ожидаемая экономия времени','Estimated time saved',80,0,100,1,'%'],
    transferShare: ['Доля переносов без ручного ввода','Share of transfers without manual entry',90,0,100,1,'%'],
  };
  const app = $('[data-calc]');
  const extra = $('.calc-more');
  const modes = Object.keys(scenarios);
  const model = {};
  const hourly = new Set();
  const optional = key => key==='salary' || key==='rate';
  const isWork = key => key!=='support' && key!=='servers';
  function inputs(key) {
    if (!isWork(key)) return [[],[]];
    const [, , , basic, more] = scenarios[key];
    if (!hourly.has(key)) return [basic, more];
    return [basic, ['days','rate']];
  }

  function defaults(key) {
    if(key==='servers')return {task:'backup',checkMinutes:fields.checkMinutes[2]};
    if(key==='support')return {owner:'self',hours:2,saved:{}};
    const values=[...scenarios[key].slice(3).flat(),'rate'];
    return Object.fromEntries(values.map(k=>[k,fields[k][2]]));
  }
  modes.forEach(key => { model[key] = defaults(key); });
  const requested = new URLSearchParams(location.search).get('mode');
  let mode = modes.includes(requested) ? requested : 'support';
  let summary = '', timer;
  function emit(action, option) {
    window.dispatchEvent(new CustomEvent('pt:calculator', {detail:{action,mode,...option}}));
  }
  function field(key) {
    const [ru, eng, , min, max, step, suffix] = fields[key];
    const label = t(ru,eng);
    const div = el('div','calc-field'), row = el('div','calc-row');
    const box = el('div','calc-input'), title = el('label','',label);
    const input = el('input','ym-disable-keys');
    const slider = el('input','calc-range ym-disable-keys');
    title.htmlFor = 'calc-' + key;
    input.id = title.htmlFor;
    for (const control of [input,slider]) {
      Object.assign(control,{type:control === input ? 'number' : 'range', min, max, step, value:model[mode][key] ?? min});
      control.setAttribute('aria-label',label + (suffix ? ' (' + suffix + ')' : ''));
    }
    input.required = !optional(key);
    const empty = 0;
    const inputValue = () => !input.required && model[mode][key]===empty ? '' : model[mode][key];
    input.value = inputValue();
    input.title = t('Диапазон ','Range ') + num(min) + '–' + num(max) + t(', шаг ', ', step ') + num(step);
    input.inputMode = step < 1 ? 'decimal' : 'numeric';
    // Firefox parses a number in the page language, even with a comma keyboard.
    if(step<1 && en() && (1.5).toLocaleString(navigator.language).includes(',')){
      input.lang=navigator.language;
    }
    input.autocomplete = 'off';
    function paint() {
      slider.value = model[mode][key];
      slider.style.setProperty('--part',(slider.valueAsNumber-min)*100/(max-min)+'%');
    }
    function edit(event) {
      $('#calc-status').textContent = '';
      if (event.target === slider) input.value = slider.value;
      if (!input.validity.valid) { render(); return; }
      const n = input.value === '' ? empty : input.valueAsNumber;
      const changed = model[mode][key] !== n;
      model[mode][key] = n;
      paint();
      if (render() && changed) emit('use',key==='checkMinutes' ? {serverTime:true} : undefined);
    }
    for (const control of [input,slider]) {
      control.addEventListener('input',edit);
      // Some controls commit with change alone. Skip the duplicate after input.
      control.addEventListener('change',event=>{
        const n=control.value==='' ? empty : control.valueAsNumber;
        if(control.validity.valid && n!==model[mode][key])edit(event);
      });
    }
    input.addEventListener('keydown', e => { if (e.key==='Enter') input.blur(); });
    input.addEventListener('blur', () => {
      if (input.validity.valid) return;
      input.value = inputValue();
      render();
      status(t('Возвращено предыдущее значение','Previous value restored'));
    });
    box.append(input);
    if (suffix) box.append(el('span','',suffix));
    row.append(title,box);
    div.append(row);
    div.append(slider);
    if (key==='review' || key==='transferShare') {
      const result=el('output','calc-hint');
      result.id='calc-breakdown';
      result.htmlFor.add(...(key==='review' ? ['calc-calls','calc-review'] : ['calc-moves','calc-minutes','calc-transferShare']),'calc-days');
      div.append(result);
    }
    paint();
    return div;
  }
  function showChoices() {
    const list=el('div','calc-choices');
    list.setAttribute('role','group');
    list.setAttribute('aria-labelledby','calc-question');
    const v=model[mode], server=mode==='servers';
    const group=server?'task':'owner';
    for(const [id,pair] of Object.entries(server?tasks:owners)){
      const btn=el('button','calc-choice',labelOf(pair));
      btn.dataset[group]=id;
      btn.type='button';
      btn.setAttribute('aria-pressed',String(id===v[group]));
      btn.addEventListener('click',()=>{
        if(id===v[group])return;
        if(!server){
          if(owners[v.owner][2])v.saved[v.owner]=v.hours;
          v.hours=v.saved[id]??pair[2]??0;
        }
        v[group]=id;
        for (const b of list.children)b.setAttribute('aria-pressed',String(b===btn));
        $('#calc-status').textContent='';
        updateDetail();
        render();
        emit(group,{[group]:id});
        emit('use');
      });
      list.append(btn);
    }
    const detail=el('div','team-detail');
    $('#calc-fields').replaceChildren(list,detail);
    function updateDetail(){
      const key=server ? (v.task==='backup' && 'checkMinutes') : (owners[v.owner][2] && 'hours');
      detail.replaceChildren(...(key ? [field(key)] : []));
      $('#calc-privacy').textContent='';
    }
    updateDetail();
  }
  // Paint only the visible figure. The real text stays current for copying and screen readers.
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const total = $('#calc-total'), preview = $('#calc-preview');
  const compact = el('span','calc-figure');
  let frame, finishInput, lastEdit = -Infinity, layer, ink;
  const stopMotion = () => {
    cancelAnimationFrame(frame);
    clearTimeout(finishInput);
    if (layer) layer.remove();
    if (ink) ink.style.opacity = '';
    layer = ink = null;
  };
  window.addEventListener('resize',stopMotion);
  document.addEventListener('visibilitychange',stopMotion);
  motion.addEventListener('change',stopMotion);

  function visibleFigure() {
    for (const target of [total,compact]) {
      const box = target.getBoundingClientRect();
      if (box.width && box.bottom > 0 && box.top < innerHeight) return target;
    }
  }

  // Rasterise the actual Manrope glyphs, including localised separators and the rouble sign.
  function glyphs(value, style, width, height, scale) {
    const mask = el('canvas');
    mask.width = width*scale;
    mask.height = height*scale;
    const c = mask.getContext('2d',{willReadFrequently:true});
    c.scale(scale,scale);
    c.font = style.font;
    if ('letterSpacing' in c) c.letterSpacing = style.spacing;
    else if (parseFloat(style.spacing)) {
      c.translate(width/2,0);
      c.scale(style.width/c.measureText(value).width,1);
      c.translate(-width/2,0);
    }
    c.textAlign = 'center';
    const metrics = c.measureText(value);
    const baseline = (metrics.fontBoundingBoxAscent-metrics.fontBoundingBoxDescent)/2;
    if (!Number.isFinite(baseline)) c.textBaseline = 'middle';
    c.fillStyle = style.color;
    c.fillText(value,width/2,height/2+Math.floor(baseline || 0));
    const pixels = c.getImageData(0,0,mask.width,mask.height).data;
    const points = [];
    // Sample in columns, so neighbouring strokes flow together rather than crossing at random.
    for (let x=0;x<mask.width;x+=scale) {
      for (let y=0;y<mask.height;y+=scale) {
        if (pixels[4*(y*mask.width+x)+3]>80) points.push([x/scale,y/scale]);
      }
    }
    return {mask,points};
  }
  function lettering(target) {
    const s = getComputedStyle(target);
    return {font:s.fontWeight+' '+s.fontSize+' '+s.fontFamily, spacing:s.letterSpacing,
      color:s.color, width:target.offsetWidth, height:target.offsetHeight};
  }
  function assemble(target, previous, before) {
    if (!target || motion.matches || document.hidden) return;
    try {
      const after = lettering(target);
      const small = target === compact;
      const scale = 2, pad = small ? 6 : 22;
      const width = Math.max(before.width,after.width)+pad*2;
      const height = Math.max(before.height,after.height)+pad*2;
      const next = glyphs(target.textContent,after,width,height,scale);
      const old = previous ? glyphs(previous,before,width,height,scale) : next;
      if (!old.points.length || !next.points.length) return;
      layer = el('canvas','calc-spark');
      layer.setAttribute('aria-hidden','true');
      layer.width = width*scale;
      layer.height = height*scale;
      layer.style.width = width+'px';
      layer.style.height = height+'px';
      const ctx = layer.getContext('2d');
      ctx.scale(scale,scale);
      const colors = ['#8ed8f8','#7fa8ff','#b7a6f2','#9fe5d1'];
      const glow = ctx.createRadialGradient(0,0,0,0,0,5);
      glow.addColorStop(0,'#acf4ffb0');
      glow.addColorStop(1,'#60baff00');
      const count = Math.min(small ? 150 : 640,Math.max(old.points.length,next.points.length));
      const pick = (points,i) => points[Math.floor(i*points.length/count)];
      const dots = Array.from({length:count},(_,i)=>{
        const [x,y] = pick(old.points,i), [u,v] = pick(next.points,i);
        const angle = Math.random()*Math.PI*2;
        const r = pad*(.12+.78*Math.random());
        const band = i/count;
        return {x,y,u,v,dx:r*Math.cos(angle)*.76,dy:r*Math.sin(angle),
          lag:.34*band+.08*Math.random(),size:(small ? .6 : 1)*(.36+.62*Math.random()),
          color:i%3===0 ? '#e5faff' : colors[Math.floor(4*band)]};
      });
      const clamp = n => Math.min(1,Math.max(0,n));
      ink = target.firstElementChild;
      target.append(layer);
      const start = performance.now();
      const showPrevious = previous && mode!=='ai' && mode!=='integration';
      function draw(now) {
        const t = (now-start)/(small ? 440 : 660);
        if (t>=1) { stopMotion(); return; }
        ctx.clearRect(0,0,width,height);
        const reveal = clamp((t-.63)/.32);
        ink.style.opacity = showPrevious ? reveal : .65+.35*reveal;
        if (showPrevious && t<.24) {
          ctx.globalAlpha = 1-t/.24;
          ctx.drawImage(old.mask,0,0,width,height);
        }
        const alpha = (.25+.75*clamp(t/.13))*(1-reveal);
        ctx.globalAlpha = alpha;
        for (const dot of dots) {
          const p = clamp((t-dot.lag)/.51);
          const f = p*p*(3-2*p), arc = Math.sin(Math.PI*p);
          const x = dot.x+(dot.u-dot.x)*f+arc*dot.dx;
          const y = dot.y+(dot.v-dot.y)*f+arc*(dot.dy*.76-pad*.27*Math.sin(6*f+dot.lag*14));
          if (!small && arc>.05 && dot.size>.89) {
            ctx.translate(x,y);
            ctx.globalAlpha = alpha*arc;
            ctx.fillStyle = glow;
            ctx.fillRect(-5,-5,10,10);
            ctx.translate(-x,-y);
            ctx.globalAlpha = alpha;
          }
          ctx.fillStyle = dot.color;
          ctx.beginPath();
          ctx.arc(x,y,dot.size,0,Math.PI*2);
          ctx.fill();
        }
        frame = requestAnimationFrame(draw);
      }
      draw(start);
    } catch { stopMotion(); } // Canvas may be disabled. Keep the native result visible.
  }
  function displayFigure(figure, unit, prefix) {
    const previous = total.textContent;
    const changed = figure!==previous;
    const animate = changed && !motion.matches && !document.hidden &&
      /^[-\d]/.test(previous) && /^[-\d]/.test(figure);
    const now = performance.now(), rapid = now-lastEdit<115;
    if (changed) stopMotion();
    const target = animate && !rapid && visibleFigure();
    const before = target && lettering(target);
    if (changed) {
      total.replaceChildren(el('span','',figure));
      const width = isWork(mode) ? 111 : 94;
      total.style.fontSize = figure.length>4 ? Math.min(15,width/figure.length)+'cqw' : '';
      compact.replaceChildren(el('span','',figure));
      if (previous) lastEdit = now;
    }
    $('#calc-from').textContent=prefix;
    preview.replaceChildren(prefix,compact,' '+unit);
    if (!animate) return;
    if (rapid) {
      // Keep the live amount readable while dragging. Only settle the final value.
      finishInput = setTimeout(()=>{
        const current = visibleFigure();
        if (current) assemble(current,null,lettering(current));
      },120);
    } else if (target) assemble(target,previous,before);
  }
  function dial(figure, unit, percent, share, prefix = '') {
    // Price estimates have no percentage scale.
    const part = percent==null ? 100 : Math.max(0, Math.min(100, percent));
    const a = Math.PI * part / 100;
    $('#calc-progress').setAttribute('stroke-dasharray',part+' 101');
    $('#calc-point').setAttribute('cx',180-133*Math.cos(a));
    $('#calc-point').setAttribute('cy',176-133*Math.sin(a));
    $('#calc-unit').textContent = unit;
    displayFigure(figure,unit,prefix);
    $('#calc-share').textContent = share;
  }
  // Only predefined choices may enter the draft. Never pass an estimate or a customer's spending.
  const contact = $('[data-calc-contact]');
  function setDraft(message) {
    const link = new URL(contact.href);
    link.searchParams.set('text',t('Здравствуйте! ','Hello! ')+message);
    contact.href = link.href;
  }
  // Only recurring manual checks have a time baseline. Server setup is a one-off task.
  const tasks = {
    backup: [
      'Резервные копии и мониторинг','Backups and monitoring',
      'Меньше ручных проверок','Fewer manual checks',
      'Настроим резервное копирование по расписанию и оповещения о сбоях. Сотрудник сможет сосредоточиться на своих задачах. Если сервер перестанет отвечать, ему придёт уведомление.',
      'We’ll schedule backups and set up alerts if the server stops responding. Your team can focus on other work instead of checking the server throughout the day.',
      'Разбор сбоев и проверка восстановления всё равно требуют времени. Если нужен постоянный контроль, обсудим его отдельно.',
      'Investigating incidents and testing restores still take time. We can discuss ongoing monitoring separately.'
    ],
    recovery: [
      'Сайт или сервис не открывается','Site or service is down',
      'Вернуть сервис в работу','Restore the service',
      'Выясним, что произошло, проверим доступные копии и согласуем порядок восстановления. Сообщите, когда заметили сбой и что перестало работать.',
      'We’ll investigate the outage, review available backups and agree on a recovery plan. Tell us when you noticed the issue and what stopped working.',
      'Проверим вместе с вами ключевое действие, например вход в систему или отправку формы.',
      'We’ll check a key action with you, such as signing in or submitting a form.',
      'M8 28A24 24 0 1 1 12 46M8 12v16h16M32 18v15l11 6'
    ],
    move: [
      'Перенести сайт на другой сервер','Move a site to another server',
      'Переехать на новый сервер','Move to a new server',
      'Проверим, где хранятся файлы сайта и база данных. Согласуем время переезда, подготовим новое окружение и перенесём данные.',
      'We’ll locate your files and database, agree on a migration window, prepare the new environment and transfer the data.',
      'После переключения домена сверим данные, откроем важные страницы и проверим форму заявки.',
      'Once the domain is switched, we’ll check the data, key pages and enquiry form.',
      'M6 17h18v30H6zM40 17h18v30H40zM14 32h36m-7-7 7 7-7 7'
    ],
    setup: [
      'Настроить сервер, n8n или LibreChat','Set up a server, n8n or LibreChat',
      'Запустить свой сервис','Launch your own service',
      'Поможем подобрать сервер и настроим доступ по защищённому адресу. Если нужен n8n или LibreChat, установим выбранный сервис.',
      'We’ll help you choose a server and configure secure access. If you need n8n or LibreChat, we’ll install the service you choose.',
      'Проверим, что сервис открывается по вашему адресу. Передадим описание настроек. Доступы останутся у вас.',
      'We’ll check the service at your address and hand over setup notes. You retain access.',
      'M8 9h48v19H8zM8 36h48v19H8zM16 18h3m-3 27h3m18-27h10M37 45h10'
    ]
  };
  function renderServers(v,rows) {
    const task=tasks[v.task];
    const timed=v.task==='backup', label=labelOf(task), lines=[label];
    const noChecks=timed && v.checkMinutes===0;
    const title=noChecks ? t('Что стоит проверить','What to check') : t(task[2],task[3]);
    const description=noChecks
      ? t('Уточните, когда в последний раз удалось восстановить данные из копии и кто получит уведомление, если сервер перестанет отвечать.',
          'Check when you last restored data from a backup and who will get an alert if the server stops responding.')
      : t(task[4],task[5]);
    const check=t(task[6],task[7]);
    $('.calc-amount').hidden=!timed;
    $('#calc-unit').hidden=!timed;
    $('#team-icon').hidden=timed;
    if(timed){
      const amount=duration(v.checkMinutes*4), unit=t('за 4 недели','in 4 weeks');
      const weekly=num(v.checkMinutes)+t(' мин в неделю',' min per week');
      $('#calc-caption').textContent=t('Время на ручные проверки','Time spent on manual checks');
      dial(amount,unit,null,'');
      preview.replaceChildren(t('Вручную · ','Manual · '),compact,' '+unit);
      $('#calc-privacy').textContent=t('Пример · ','Example · ')+weekly+' × 4 = '+amount;
      lines.push(weekly);
    }else{
      stopMotion();
      total.replaceChildren();
      $('#calc-unit').textContent='';
      $('#team-icon path').setAttribute('d',task[8]);
      $('#calc-caption').textContent=t('Разовая задача','One-off task');
      $('#calc-privacy').textContent=t('Стоимость согласуем до начала работ. Пароли в сообщение не добавляйте.','We’ll agree the price before work starts. Keep passwords out of your message.');
      preview.textContent=title;
    }
    $('#calc-overview').textContent=title;
    $('#calc-care').replaceChildren(el('p','',description));
    setDraft(t('Хочу обсудить работы по серверу. ','I’d like to discuss a server task. ')+label+'. '+t('С чего начать и сколько это стоит?','How do we get started and what would it cost?'));
    rows.push(description);
    return {lines,note:check};
  }
  function renderCare(v, rows) {
    const kind = v.owner;
    const message = {
      self: [
        t('Время для клиентов','Time for your customers'),
        t('Вы присылаете новый прайс и фотографии. Пока вы обсуждаете заказ с клиентом, мы обновляем сайт и проверяем форму заявки.','Send us new prices and photos. We update the site and check the enquiry form so you can focus on customers.'),
        t('Хочу передать вам обновления сайта и проверку форм. Сколько будет стоить сопровождение?','Could you quote for website updates and form checks?')
      ],
      developer: [
        t('Больше времени на новые функции','More time to build new features'),
        t('Мы возьмём на себя резервные копии, проверку форм и мелкие правки. Разработчик сможет заняться, например, личным кабинетом для клиентов.','We can handle backups, form checks and small edits. Your developer can focus on building a customer portal, for example.'),
        t('Хотим разгрузить разработчика. Какие задачи по сайту можно передать и сколько это будет стоить?','We want to free up our developer. What website tasks can you cover and at what cost?')
      ],
      colleague: [
        t('Меньше перерывов в основной работе','Fewer interruptions for your team'),
        t('Менеджер присылает изменения одним сообщением и возвращается к заказам. Мы меняем цены и описания, проверяем страницы и сообщаем, когда всё готово.','Your colleague sends the changes in one message and gets back to orders. We update prices and descriptions, check the pages and report back.'),
        t('Сотрудник совмещает работу с поддержкой сайта. Что можно передать вам и сколько это будет стоить?','A colleague looks after the site alongside other work. What could you take on and how much would it cost?')
      ],
      contractor: [
        t('Один чат для всех задач по сайту','One team that knows your site'),
        t('История работ остаётся у одной команды. Вам не нужно каждый раз искать исполнителя и объяснять, как устроен сайт.','No need to find someone new for every edit. Send tasks in one chat. We log each request and report back.'),
        t('Хотим передать сайт одной команде. Как устроена поддержка и сколько она стоит?','We want one team to manage our site. How does support work and what does it cost?')
      ],
      none: [
        t('За сайтом следят, даже когда правок нет','Routine care between updates'),
        t('Проверяем, открывается ли сайт и работают ли формы. Настраиваем резервное копирование и проверяем, что сайт можно восстановить.','We monitor availability and check forms. We set up backups and verify that the site can be restored.'),
        t('Сейчас сайтом никто регулярно не занимается. С чего лучше начать и сколько стоит сопровождение?','No one maintains our site regularly. Where should we start and what does support cost?')
      ]
    }[kind];
    const timed=!!owners[kind][2];
    $('.calc-amount').hidden=!timed;
    $('#calc-unit').hidden=!timed;
    $('#team-icon').hidden=timed;
    $('#calc-caption').textContent=timed?t('Может освободиться','Potential time saved'):t('Как поможем','How we can help');
    const who=labelOf(owners[kind]);
    const lines=[who];
    if(timed){
      const amount=duration(v.hours*240);
      const unit=t('за 4 недели','in 4 weeks');
      dial(amount,unit,null,'');
      $('#calc-privacy').textContent=t('Пример расчёта · ','Example · ')+duration(v.hours*60)+t(' в неделю × 4 = ',' a week × 4 = ')+amount;
      preview.replaceChildren(t('Пример · ','Example · '),compact,' '+unit);
      lines.push(duration(v.hours*60)+t(' в неделю',' per week'),amount+' '+unit);
    }else{
      stopMotion();
      total.replaceChildren();
      $('#calc-unit').textContent='';
      preview.textContent=kind==='none'?t('Регулярная проверка','Regular checks'):t('Одна команда','One team');
      $('#team-icon path').setAttribute('d',kind==='none'?'M32 5 10 14v15q0 17 22 30 22-13 22-30V14z M21 31l8 8 15-17':'M12 9h30a7 7 0 0 1 7 7v17a7 7 0 0 1-7 7H25L12 50V40a7 7 0 0 1-7-7V16a7 7 0 0 1 7-7z M18 21h18m-18 7h12 M54 23q5 1 5 7v14q0 6-7 6v8L41 50H30');
    }
    $('#calc-overview').textContent=message[0];
    const explain = {
      self:t('Учитывайте только те задачи, которые готовы передать. Время на согласование остаётся за вами.','The estimate only includes the tasks you are ready to hand over.'),
      developer:t('Для сравнения учтите только затраты на те же задачи по сайту. Сопровождение на нашем хостинге — от 10 000 ₽ в месяц.','Compare only the cost of the same tasks. Support on our hosting starts at ₽10,000 a month.'),
      colleague:t('Заранее согласуем объём правок и то, как передавать задачи.','We’ll agree how to send requests and what edits are covered.'),
      contractor:t('Если что-то срочно, пишите в тот же чат. Порядок работы с такими запросами согласуем заранее.','For urgent requests, use the same chat. We’ll agree how to handle these requests up front.'),
      none:t('В ежемесячном отчёте покажем, что проверили, что исправили и что стоит сделать дальше.','The monthly report covers checks, fixes and recommended next steps.')
    }[kind];
    $('#calc-care').replaceChildren(el('p','',message[1]));
    rows.push(message[0],message[1]);
    setDraft(message[2]);
    return {lines,note:explain};
  }
  function render() {
    const v = model[mode], rows = [];
    const metrics = $('#calc-metrics');
    const breakdown = $('#calc-breakdown');
    if (breakdown) breakdown.textContent='';
    metrics.replaceChildren();
    summary = '';
    const invalid=!!app.querySelector('input:invalid');
    if(!isWork(mode)){
      $('#calc-overview').hidden=invalid;
      $('#calc-care').hidden=invalid;
    }
    if (invalid) {
      if(mode==='ai')$('#calc-caption').textContent=t('Разбор звонков','Call review');
      if(!isWork(mode))$('#calc-privacy').textContent='';
      dial('—',t('Проверьте ввод','Check input'),0,'');
      const bad = app.querySelector('input:invalid');
      $('#calc-note').textContent = t('Допустимые значения от ','Allowed range from ')+bad.min+t(' до ',' to ')+bad.max+t(', шаг ',', step ')+num(+bad.step);
      return false;
    }
    function row(name, value) {
      rows.push(name+' — '+value);
      const group = el('div');
      group.append(el('dt','',name),el('dd','',value));
      metrics.append(group);
    }
    let note,lines;
    if(mode==='servers'){
      ({lines,note}=renderServers(v,rows));
    }else if(mode==='support'){
      ({lines,note}=renderCare(v,rows));
    }else{
      lines=inputs(mode).flat().filter(k=>!optional(k)||v[k]).map(k=>labelOf(fields[k])+' — '+num(v[k])+' '+(fields[k][6]||''));
      const days=v.days;
      const ai=mode==='ai',transfer=mode==='integration';
      const tasks=days*(ai?v.calls:transfer?v.moves:v.qty);
      const before=tasks*(ai?v.listen:transfer?v.minutes:v.time);
      const count=transfer?Math.floor(tasks*v.transferShare/100):0;
      const after=ai?tasks*v.review:transfer?(tasks-count)*v.minutes:before*(100-v.coverage)/100;
      const saved=ai?Math.max(0,before-after):transfer?count*v.minutes:before*v.coverage/100;
      const overrun=ai?Math.max(0,after-before):0;
      const percent=before?Math.round(saved*100/before):0;
      const share=transfer?v.transferShare:percent;
      let scale=share+'%'+t(transfer?' переносов':' времени',transfer?' of transfers':' of time');
      if(transfer){
        // The slider specifies a target. Only complete transfers free up time.
        if(!tasks || Math.round(count*100/tasks)!==share)scale=t('Выбрано ','Selected ')+share+'%';
        const sign=Number.isInteger(saved)?' = ':' ≈ ';
        breakdown.replaceChildren(
          t('Переносы за месяц · ','Monthly transfers · ')+num(tasks)+' × '+share+'% → '+num(count),
          el('br'),
          t('Время · ','Time · ')+num(count)+' × '+num(v.minutes)+t(' мин',' min')+sign+duration(saved)
        );
      }else if(ai){
        breakdown.textContent=t('Проверка за месяц · ','Monthly review · ')+num(tasks)+' × '+num(v.review)+t(' мин = ',' min = ')+duration(after);
        $('#calc-caption').textContent=overrun?t('Потребуется дополнительно','Extra time needed'):t('Может освободиться','Potential time saved');
        if(overrun)scale=t('Нет экономии','No savings');
      }
      dial(duration(overrun||saved),t('в месяц','per month'),share,scale);
      if(overrun)preview.replaceChildren(t('Дополнительно · ','Extra · '),compact,t(' в месяц',' per month'));
      if(transfer){
        row(t('Всего переносов за месяц','Total transfers per month'),num(tasks));
        row(t('Без ручного ввода','Automated transfers'),num(count));
        row(t('Останется вручную','Remaining manual transfers'),num(tasks-count));
        note=t('Рабочих дней в примере — '+days+'. Заявки с сайта попадают в CRM. Менеджер проверяет исключения и связывается с клиентами.','Over '+days+' workdays. Website enquiries go straight to the CRM. The team reviews exceptions and contacts customers.');
        if(tasks*share%100)note=t('Считаем только целые переносы. ','Only whole transfers count. ')+note;
      }else{
        row(t('Вручную за месяц','Manual work per month'),duration(before));
        row(ai?t('Проверка отчётов ИИ','Checking AI reports'):t('После автоматизации','After automation'),duration(saved>=1 && after>=1 ? Math.round(before)-Math.round(saved) : after));
        if(overrun)row(t('Дополнительно за день','Extra time per day'),duration(overrun/days));
        else row(t('Освободится за день','Time freed per day'),duration(saved/days));
        note=t('Рабочих дней в примере — '+days+'. ','Based on '+days+' workdays. ')+(ai
          ?t('ИИ готовит разбор по вашим критериям. Сотрудник сверяет выводы с записью и принимает решение.','AI prepares a review using your criteria. A person checks the recording and makes the final decision.')
          :t('Например, система сама собирает отчёт. Сотруднику остаётся проверить цифры и обсудить их с командой.','For example, the system compiles a report. Your team checks the numbers and discusses the findings.'));
      }
      if(overrun)note=t('Проверка отчёта занимает на '+duration(v.review-v.listen)+' больше, чем ручной разбор одного звонка. ','Checking each AI report takes '+duration(v.review-v.listen)+' longer than reviewing the call manually. ')+note;
      else if(!saved)note=t('В этом примере время не высвобождается. ','This example saves no time. ')+note;
      const byHour=hourly.has(mode);
      const pay=ai?0:byHour?v.rate:v.salary;
      if(pay){
        // A 0.5 min step and a 1% share give 200 exact units per minute.
        // Divide only once so half-rouble values round consistently.
        const units=Math.round(saved*200);
        const paidHours=byHour?1:days*v.dayLength;
        const value=Math.round(units*pay/(200*60*paidHours));
        row(t('Стоимость этого времени','Value of this time'),rub(value));
        if(!byHour)note+=t(' При фиксированном окладе зарплата не меняется.',' A fixed salary stays the same.');
      }
    }
    $('#calc-note').textContent=note;
    const figure=$('#calc-total').textContent;
    summary=['PTH · '+$('.calc-tab[aria-pressed=true]').textContent,...lines,
      ...(figure&&mode!=='support'?[$('#calc-caption').textContent+' — '+figure+' '+$('#calc-unit').textContent]:[]),...rows,note].join('\n');
    return true;
  }
  function status(msg) {
    clearTimeout(timer);
    $('#calc-status').textContent = msg;
    timer = setTimeout(()=> { $('#calc-status').textContent=''; },3000);
  }
  function show() {
    const [service,ru,eng]=scenarios[mode];
    const [basic,more]=inputs(mode);
    app.dataset.calc=mode;
    delete app.dataset.owner;
    $('#calc-status').textContent='';
    app.querySelectorAll('.calc-tab').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.mode===mode)));
    $('#calc-question').textContent=t(ru,eng);
    const work=isWork(mode);
    $('#calc-overview').hidden=work;
    $('#calc-care').hidden=work;
    $('#calc-metrics').hidden=!work;
    $('#team-icon').hidden=true;
    $('.calc-amount').hidden=false;
    $('#calc-unit').hidden=false;
    $('#calc-pay').hidden=!work||mode==='ai';
    extra.hidden=!work;
    $('#calc-hourly').checked=hourly.has(mode);
    $('#calc-extra').replaceChildren(...more.map(field));
    $('#calc-privacy').textContent=t('Это пример. Поставьте свои значения, они останутся в браузере.','These are examples. Your own figures stay in your browser.');
    contact.firstChild.textContent=(work||mode==='servers'?t('Обсудить задачу','Discuss this task'):t('Узнать стоимость сопровождения','Get a support quote'))+' ';
    if(work){
      $('#calc-caption').textContent=t('Может освободиться','Potential time saved');
      $('#calc-extra-title').textContent=mode==='ai'?t('Рабочий график','Work schedule'):t('Рабочий график и оплата','Work schedule and pay');
      $('#calc-fields').replaceChildren(...basic.map(field));
      setDraft({automation:t('Хочу обсудить автоматизацию рутинных задач.','I would like to automate routine tasks.'),integration:t('Хочу обсудить передачу данных между системами.','I would like to connect our systems.'),ai:t('Хочу обсудить разбор звонков с помощью ИИ.','I would like to discuss AI call reviews.')}[mode]);
    }else showChoices();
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
    status(isWork(mode) ? t('Пример восстановлен','Example restored') : t('Выбор сброшен','Selection reset'));
  });
  $('.calc-copy').addEventListener('click',async()=>{
    const copied=summary;
    if (!copied) return;
    try {
      await navigator.clipboard.writeText(copied);
      // The visitor can switch tasks while clipboard permission is pending.
      if (summary!==copied) return;
      status(t('Расчёт скопирован','Estimate copied'));
      emit('copy');
    } catch {
      if (summary===copied) status(t('Нет доступа к буферу обмена','Clipboard unavailable'));
    }
  });
  document.addEventListener('pt:lang',show);
  const wave = $('.team-wave');
  // Chromium leaves pulses inside SVG <use> static. Mirror the animated group once.
  const mirror = wave.querySelector('.team-mirror'); // Older cached pages still use <use>.
  if (mirror) mirror.append(wave.querySelector('.team-strands').cloneNode(true));
  // Keep the decorative strands idle below the fold or in a background tab.
  let onscreen=false;
  function playWave() {
    wave.classList.toggle('is-active',onscreen && !document.hidden && !motion.matches);
  }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry])=>{ onscreen=entry.isIntersecting; playWave(); }).observe(wave);
    document.addEventListener('visibilitychange',playWave);
    motion.addEventListener('change',playWave);
  }
  show();
  app.hidden=false;
})();
