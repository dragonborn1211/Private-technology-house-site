// Distinct purchase decisions within existing services. Quotes stay on the parent pages.
export const specialties = {
  'website-fixes': {
    parent: 'sites', work: 'vps-recovery', related: 'care',
    ru: {
      parentLabel: 'Сайты',
      title: 'Доработка сайта и исправление ошибок — оценка стоимости | PTH',
      h1: 'Доработка сайта и исправление ошибок',
      description: 'Форма сообщает об отправке, а менеджер не видит заявку? Проверим, где теряются данные, согласуем стоимость правки и покажем, как проверить результат.',
      sections: [
        ['С чего начать', 'Пришлите ссылку на страницу и опишите, что вы сделали, чего ожидали и что увидели. Если ошибка возникает только на телефоне, укажите модель и браузер. На снимке экрана закройте имена и контакты клиентов.'],
        ['Где искать ошибку', 'Например, после отправки формы на экране появляется «Спасибо». Сначала смотрим, сохранил ли сайт заявку. Если она уже есть в CRM, а менеджер о ней не знает, проверяем назначение ответственного и уведомление.'],
        ['Когда нужен рефакторинг', 'При рефакторинге меняют устройство кода, сохраняя привычную работу сайта. Например, три формы проверяют номер телефона. Если в одной ошибка, сначала её исправляют. Затем общую проверку можно вынести в одно место. Тогда при смене формата номера не придётся править каждую форму отдельно.'],
        ['Как проверить результат', 'Повторите исходные действия с тестовыми данными. Для формы сверьте телефон и выбранную услугу с записью в CRM. Убедитесь, что заявка одна и ответственный получил уведомление. Если меняли общее правило, проверьте и остальные формы.']
      ],
      proof: 'Как проверяли путь заявки после восстановления серверов →',
      terms: 'Сколько стоит доработка сайта',
      note: 'Цена зависит от причины ошибки, числа затронутых страниц и связанных сервисов. До начала работ согласуем, что исправляем, как проверяем результат, стоимость и срок. Если у вас уже есть подписка PTH, сначала уточним, входит ли правка в неё.',
      link: 'Создание и редизайн сайтов →',
      relatedLabel: 'Поддержка сайта по подписке →',
      faq: [
        ["Что такое рефакторинг сайта простыми словами?", "Это правка кода, после которой сайт для посетителя работает по-прежнему, а вносить изменения становится проще. Например, разработчик разбивает длинную программу оформления заказа на короткие шаги. Покупатель видит ту же корзину, а причину ошибки в расчёте доставки теперь легче найти."],
        ["Что прислать разработчику, если ошибка появляется не каждый раз?", "Укажите страницу, устройство и примерное время сбоя. Опишите, что нажали, чего ожидали и что увидели. Например, после выбора доставки на телефоне пропала кнопка заказа. Если прикладываете снимок экрана, скройте контакты и данные заказа."],
        ['Можно ли заказать одну правку без редизайна?', 'Да. Если нужно починить форму или кнопку, можно сохранить внешний вид сайта. Пришлите пример сбоя. По нему уточним, можем ли взяться за задачу и какие доступы потребуются. Пароли в первом сообщении не нужны.'],
        ['Поможет ли рефакторинг ускорить сайт?', 'Не всегда. Сначала замеряют загрузку страницы и выясняют, на что уходит время. Если задержку вызывает большая фотография, стоит начать с неё. После правки сравните загрузку той же страницы на том же устройстве при одинаковой скорости сети.'],
        ['В чём разница между доработкой и поддержкой?', 'У доработки есть конкретный результат, например заявка снова доходит до менеджера. Для регулярных обновлений, резервных копий и наблюдения за работой сайта подойдёт сопровождение.']
      ]
    },
    en: {
      parentLabel: 'Websites',
      title: 'Website fixes and improvements — scope and pricing | PTH',
      h1: 'Website fixes and improvements',
      description: 'Your form says the message was sent, but sales never saw it. We trace the enquiry, agree on the cost of the fix and show you how to test it.',
      sections: [
        ['What to send us', 'Share the page URL and describe what you did, what you expected and what happened. If the issue only occurs on a phone, include the model and browser. Hide customer names and contact details in screenshots.'],
        ['Finding the fault', 'Say a visitor sees a thank-you message after submitting a form. First we check whether the website saved the enquiry. If it reached the CRM but the sales rep missed it, we check who was assigned the enquiry and whether the alert went out.'],
        ['When to refactor', 'Refactoring changes the structure of the code while keeping the site’s behaviour intact. Say three forms validate phone numbers differently. First we agree on the correct rule and fix any errors. We can then move the repeated checks into one shared function so future changes happen in one place.'],
        ['Testing the fix', 'Repeat the original steps with test data. Check that the phone number and requested service match the CRM record, that only one enquiry was created and that the right person received the alert. If the rule is shared, test the other forms too.']
      ],
      proof: 'How we tested enquiries after restoring the servers →',
      terms: 'How much does a website fix cost?',
      note: 'The price depends on the cause, the pages affected and the services involved. Before work starts, we agree on the scope, acceptance checks, cost and timing. If you have a PTH support plan, we first check whether it covers the change.',
      link: 'Website development and redesign →',
      relatedLabel: 'Ongoing website support →',
      faq: [
        ["What is website refactoring in plain English?", "Developers reorganise the code so the site still works the same way for visitors but is easier to update. For example, a developer might split checkout code into smaller steps. Customers see the same basket, but a delivery calculation error is easier to trace."],
        ["What should I share if a website issue only happens sometimes?", "Include the page, device and approximate time. Describe what you tapped, what you expected and what happened. For instance, the order button disappeared on your phone after you chose delivery. Hide contact and order details in screenshots."],
        ['Can I request a single fix without a redesign?', 'Yes. A broken button or form can often be fixed without changing the design. Send an example so we can confirm whether we can help and what access we would need. Leave passwords out of your first message.'],
        ['Will refactoring make my site faster?', 'It depends. Measure the page load first to see where the time goes. If a large photo causes the delay, start there. After the change, compare the same page on the same device at the same connection speed.'],
        ['How is a fix different from ongoing support?', 'A fix has a specific outcome, such as getting enquiries through to sales again. A support plan covers recurring work such as updates, backups and monitoring.']
      ]
    }
  },
  'telegram-mini-app': {
    parent: 'apps', work: 'tg-crm',
    ru: {
      parentLabel: 'Приложения',
      title: 'Разработка Telegram Mini App для заказов и записи | PTH',
      h1: 'Разработка Telegram Mini App',
      description: 'Мини-приложение с каталогом, записью или корзиной открывается внутри Telegram. Показываем, как передать заказ в CRM и проверить, что менеджер его получил.',
      sections: [
        ['Когда подходит Mini App', 'Если покупатели уже общаются с вами в Telegram, им удобно там же выбрать товар или время записи. Устанавливать отдельное приложение не нужно. Если достаточно одного вопроса и ответа, начните с обычного бота.'],
        ['Что показать перед расчётом', 'Возьмите один товар или услугу. Покажите варианты выбора, обязательные поля и пример заказа, который должен увидеть менеджер. Уточните, откуда брать цены и куда передавать заказ.'],
        ['Как работает заказ', 'В одном из наших проектов покупатель собирает корзину и оформляет заказ в Telegram. В Битрикс24 появляются клиент и заявка с составом корзины. О новом заказе менеджер узнаёт из уведомления.'],
        ['Как принять работу', 'Оформите согласованный тестовый заказ с телефона. Сравните позиции и количество в корзине с карточкой в CRM. Вместе с менеджером проверьте, кому пришло уведомление. Отдельно разберите повторную отправку.']
      ],
      proof: 'Кейс с заказами из трёх каналов →',
      terms: 'Что влияет на стоимость',
      note: 'Это разовая разработка. Для оценки нужны список экранов, источник данных и правила обмена с CRM. В смете уточним, какие интеграции входят в проект. Сопровождение после запуска обсудим отдельно.',
      link: 'Форматы приложений и цены →',
      faq: [
        ["Что такое Telegram Mini App простыми словами?", "Это мини-приложение, которое открывается внутри Telegram. Например, клиент нажимает кнопку в боте, видит каталог с фотографиями, выбирает товары и оформляет заказ в том же окне."],
        ["Как не менять цены вручную и на сайте, и в Telegram?", "Выберите одно место, где хранится актуальная цена. Проверьте, можно ли передавать её в мини-приложение. Для проверки измените цену тестового товара и сравните её на сайте, в каталоге Telegram и в корзине."],
        ["С чего начать разработку мини-приложения для записи?", "Опишите одну запись от выбора услуги до подтверждения. Откуда берётся расписание, в какой момент время считается занятым и как клиент узнаёт о записи? Для первого примера хватит одной услуги, одного специалиста и одного дня."],
        ['Чем мини-приложение отличается от Telegram-бота?', 'С ботом общаются сообщениями и кнопками. В мини-приложении можно показать карточки, фильтры и корзину на одном экране. Бот может открывать это окно.'],
        ['Нужен ли отдельный сайт для заказов?', 'Публичный сайт необязателен. Самому мини-приложению нужно место для размещения. Если каталог уже ведётся на сайте, сначала проверим, можно ли использовать его данные.']
      ]
    },
    en: {
      parentLabel: 'Apps',
      title: 'Telegram Mini App development for orders and bookings | PTH',
      h1: 'Telegram Mini App development',
      description: 'Let people browse, book or order inside Telegram. See how an order reaches your CRM and how to check that the right person gets the alert.',
      sections: [
        ['When a Mini App makes sense', 'Customers who already talk to you on Telegram can choose a product or book a time there without installing another app. For a single question and answer, start with a simple bot.'],
        ['What to bring for an estimate', 'Pick one product or service. Show its options, the required fields and a sample order as your team should see it. Identify the source of prices and the order destination.'],
        ['How an order travels', 'In one PTH project, a buyer fills a basket and checks out in Telegram. Bitrix24 gets the customer and an order record with the basket contents. The sales representative gets a notification.'],
        ['How to test the handoff', 'Place an agreed test order on a phone. Match the items and quantities in the basket to the CRM record. Check who received the alert with your sales team. Review repeat submissions separately.']
      ],
      proof: 'Case study on orders from three channels →',
      terms: 'What affects the price',
      note: 'This is a one-off project. The estimate depends on screens, data sources and CRM rules. We specify the included integrations in the quote and discuss ongoing support separately.',
      link: 'App options and pricing →',
      faq: [
        ["What is a Telegram Mini App?", "It's an app that opens inside Telegram. For example, a customer taps a button in a bot, browses a catalogue with photos, chooses products and places an order in the same window."],
        ["How can I avoid updating prices twice on my website and in Telegram?", "Choose one place to maintain current prices. Check whether the mini app can read them from there. Change the price of a test product and compare it on the website, in the Telegram catalogue and in the basket."],
        ["Where should I start with a booking mini app?", "Describe one booking from service selection to confirmation. Where do available times come from, when does the slot become unavailable and how does the customer find out? Start with one service, one person and one day."],
        ['How is a Mini App different from a Telegram bot?', 'A bot uses messages and buttons. A Mini App can display products, filters and a basket on one screen. A bot can open that screen.'],
        ['Do I need a separate website to take orders?', 'A public website is optional. The Mini App itself needs hosting. If your website already has a catalogue, we first check whether its data can be reused.']
      ]
    }
  },
  'ai-call-analysis': {
    parent: 'ai', work: 'call-audit',
    ru: {
      parentLabel: 'Внедрение ИИ',
      title: 'Анализ звонков отдела продаж с ИИ и отчётом в CRM | PTH',
      h1: 'Анализ звонков с ИИ',
      description: 'ИИ сверяет разговор с правилами отдела продаж и предлагает следующий шаг. Разбираем, какие записи нужны для пилота и как руководителю проверить вывод в CRM.',
      sections: [
        ['Что увидит руководитель', 'Вместо просмотра списка аудиозаписей можно открыть карточку клиента и увидеть разбор разговора. В нашем проекте ИИ отмечает, что уточнил менеджер, как ответил на возражения и о чём договорились.'],
        ['Что нужно для пилота', 'Выберите несколько разных разговоров, которые разрешено обрабатывать, и действующий чек-лист отдела. Руководитель заранее отмечает, где менеджер выполнил каждый пункт. До передачи записей согласуем доступ и условия обработки.'],
        ['Пример проверки', 'Учебный пример. Менеджер сказал «пришлю предложение», но не назвал срок. ИИ может отметить обещание отправить документ. Если по правилам нужен согласованный срок, этот пункт остаётся открытым.'],
        ['Когда нужен человек', 'Сравните ответ с записью и разметкой руководителя. Если речь плохо слышна или собеседники перебивают друг друга, проверьте спорный фрагмент вручную. Решение об оценке сотрудника принимает руководитель.']
      ],
      proof: 'Кейс с разбором в карточке CRM →',
      terms: 'Как согласуем подписку',
      note: 'Для оценки нужны объём звонков, способ получения записей и место для отчёта. Согласуем подключение CRM, критерии разбора, лимиты и расходы на обработку. Запуск и сопровождение входят в подписку в согласованном объёме.',
      link: 'Условия внедрения ИИ →',
      faq: [
        ["Что такое речевая аналитика простыми словами?", "Это разбор разговоров по выбранным вопросам. Например, руководитель хочет узнать, почему покупатели откладывают заказ. В отчёте можно сгруппировать причины, а затем прослушать нужные фрагменты и проверить выводы."],
        ["Как понять, что ИИ правильно оценил звонок?", "Пусть руководитель и ИИ независимо проверят одну запись по одинаковым правилам. Например, договорились ли стороны о дате следующего звонка? Если выводы расходятся, прослушайте этот момент и уточните правило. Решение об оценке сотрудника остаётся за человеком."],
        ["Какие звонки взять для первой проверки качества?", "Подберите разные примеры, в том числе успешную продажу, отказ и короткий разговор без заказа. Уточните, какие записи разрешено использовать. На первом обсуждении достаточно описать ситуации без имён и телефонов клиентов."],
        ['Чем анализ звонка отличается от расшифровки?', 'Расшифровка передаёт разговор текстом. Анализ сопоставляет его с конкретными правилами, например проверяет, уточнил ли менеджер задачу клиента.'],
        ['Можно ли получать итоги в Telegram?', 'Да. В нашем проекте менеджер видит разбор в CRM, а сводку за день можно получить в Telegram. Состав сводки и круг получателей согласуем до запуска.']
      ]
    },
    en: {
      parentLabel: 'AI solutions',
      title: 'AI sales call analysis with CRM reports | PTH',
      h1: 'AI sales call analysis',
      description: 'Review conversations against your sales checklist and suggest a next step. Learn what recordings a pilot needs and how to verify the findings in your CRM.',
      sections: [
        ['What managers see', 'Open a customer record to read a call review. In our project, AI highlights how the rep identified the need, handled objections and agreed on next steps.'],
        ['Preparing a pilot', 'Select a range of calls you have permission to process and the current sales checklist. A manager marks each item in advance. We agree on access and processing conditions before recordings are shared.'],
        ['A sample review', 'Illustrative example. A rep says “I will send a proposal” without giving a date. AI can flag the promise to send the document. If an agreed deadline is required, that item stays open.'],
        ['When to involve a person', 'Compare the review with the recording and the manager’s notes. Listen to disputed passages if the audio is unclear or speakers interrupt each other. The manager makes the final decision about staff performance.']
      ],
      proof: 'Case study on CRM call reviews →',
      terms: 'Planning a subscription',
      note: 'We estimate the work from call volume, access to recordings and where the report should appear. We agree on CRM access, criteria, limits and processing costs. The subscription covers setup and support within the agreed scope.',
      link: 'AI setup and support terms →',
      faq: [
        ["What is speech analytics in plain English?", "It means reviewing conversations to answer specific questions. For example, a sales lead may want to know why buyers put orders on hold. A report can group the reasons so the team can listen to relevant excerpts and check the findings."],
        ["How do I check an AI call review?", "Have a manager and the AI review the same recording independently using the same rules. Did both parties agree on a date for the next call? If the reviews differ, listen to that part and clarify the rule. A person makes the final assessment."],
        ["Which calls should we use for the first quality check?", "Include a sale, a refusal and a short conversation without an order. Confirm which recordings you are allowed to use. For the initial discussion, describe the situations without customer names or phone numbers."],
        ['How does analysis differ from transcription?', 'A transcript turns speech into text. Analysis compares the conversation with specific rules, such as whether the rep clarified the customer’s needs.'],
        ['Can we receive summaries in Telegram?', 'Yes. In our project, reps see reviews in the CRM and a daily summary is available in Telegram. We agree on the content and recipients before launch.']
      ]
    }
  }
};
