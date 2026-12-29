// Distinct purchase decisions within existing services. Quotes stay on the parent pages.
export const specialties = {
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
        ['How does analysis differ from transcription?', 'A transcript turns speech into text. Analysis compares the conversation with specific rules, such as whether the rep clarified the customer’s needs.'],
        ['Can we receive summaries in Telegram?', 'Yes. In our project, reps see reviews in the CRM and a daily summary is available in Telegram. We agree on the content and recipients before launch.']
      ]
    }
  }
};
