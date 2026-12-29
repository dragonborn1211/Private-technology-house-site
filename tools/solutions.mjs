// Parallel fields are deliberately editorial, not inferred from product names.
export const solutions = {
  'site-leads': {
    service:'bitrix24', work:'tg-crm',
    ru:[
      'Заявки с сайта в CRM и Telegram',
      'Покупатель отправляет форму на сайте. В Битрикс24 появляется новый лид, а менеджер получает сообщение в Telegram и может сразу связаться с клиентом.',
      'Нужны доступ к форме, право создавать лиды и чат для уведомлений. Уточним, кто отвечает за разные товары и регионы.',
      'Связываем поля формы с карточкой лида и настраиваем распределение заявок. На пробной отправке сверяем и запись в CRM, и сообщение менеджеру.',
      'Клиент просит рассчитать доставку шкафа. В CRM сохраняются модель, город и телефон. Заявку получает менеджер по этому региону.',
      'При задержке ответа CRM сначала выясняем, успел ли появиться лид. Так снижаем риск создать вторую карточку на тот же заказ.',
      [
        ['Кто настроит передачу заявок и будет следить за ней?',
          'Команда PTH проверит, что уже умеет ваша форма, настроит связь с Битрикс24 и Telegram и возьмёт обмен данными на сопровождение.'],
        ['Как проверить, что заявка с сайта попала в CRM?',
          'Отправьте пробную заявку с пометкой «Тест доставки». Найдите её в Битрикс24, сверьте телефон и ответственного. Затем убедитесь, что уведомление в Telegram получил именно этот менеджер.']
      ],
      'Как заказы с сайта и из приложений попадают в CRM'
    ],
    en:[
      'Website leads in your CRM and Telegram',
      'A customer submits a form on your website. Bitrix24 creates a lead and Telegram alerts the right sales rep, who can contact the customer straight away.',
      'We need access to the form, permission to create leads and a chat for alerts. We agree on who handles each product or region.',
      'We map form fields to the lead record and set up routing. We then check a sample submission in both Bitrix24 and the sales rep’s chat.',
      'A customer asks about delivery for a wardrobe. The CRM records the model, city and phone number. The rep for that region gets the enquiry.',
      'If the CRM is slow to respond, we check whether it has already created the lead before retrying. This helps avoid duplicate records.',
      [
        ['Who sets up and maintains the connection?',
          'PTH reviews the form’s existing features, connects it to Bitrix24 and Telegram and monitors the transfer as part of your subscription.'],
        ['How do I check that a website enquiry reached the CRM?',
          'Submit a sample enquiry marked “Delivery test”. Find it in Bitrix24 and check the phone number and the assigned sales rep. Make sure that rep received the Telegram alert.']
      ],
      'How website and app orders reach the CRM'
    ]
  },
  'voice-task': {
    service:'automation',work:'studio-os',
    ru:[
      'Голосовые поручения в Битрикс24',
      'Руководитель диктует поручение в Telegram. В Битрикс24 появляется задача с исполнителем и сроком, а бот подтверждает создание в чате.',
      'Понадобятся примеры поручений, список сотрудников и доступ к боту. В нужном проекте Битрикс24 разрешаем боту создавать задачи.',
      'Расшифровываем сообщение, находим исполнителя в списке сотрудников и выделяем срок. Текст задачи, исполнителя и дату сверяем с пробной записью.',
      'По дороге со встречи руководитель просит менеджера подготовить смету к пятнице. В проекте появляется задача, и менеджер видит её в своём списке.',
      'Шум и похожие фамилии могут помешать распознаванию. Заранее решаем, когда нужна проверка человеком и как поступать, если срок не назвали.',
      [
        ['Так можно разобрать запись целого совещания?',
          'Одного сообщения хватает для отдельного поручения. Для совещаний PTH настраивает разбор длинной записи с несколькими участниками и согласованием задач.'],
        ['Как продиктовать задачу для Битрикс24?',
          'Назовите исполнителя, действие и срок в одном сообщении. Например, «Анне Петровой — отправить договор клиенту до 12 апреля». Если в команде две Анны, фамилия поможет выбрать нужную.']
      ],
      'Как из обсуждений на встречах появляются задачи'
    ],
    en:[
      'Voice notes to Bitrix24 tasks',
      'A manager dictates an instruction in Telegram. Bitrix24 adds a task with an assignee and due date, and the bot confirms it in the chat.',
      'We need sample instructions, a staff list and access to the bot. The bot needs permission to create tasks in the relevant Bitrix24 project.',
      'We transcribe the message, match the assignee to the staff list and extract the deadline. We check the task text, assignee and date against a sample recording.',
      'On the way back from a meeting, a manager asks a sales rep to prepare a quote by Friday. The task appears in the project and on the rep’s list.',
      'Noise and similar names can cause mistakes. We agree when someone should review a task and how to handle a missing deadline.',
      [
        ['Can this process a whole meeting?',
          'One message works well for a single task. For meetings, PTH sets up a separate workflow to identify speakers and confirm multiple action items.'],
        ['How should I dictate a Bitrix24 task?',
          'Include the person, the action and the deadline in one message. For example, “Anna Petrova should send the contract to the customer by 12 April.” A surname helps if you have two people called Anna.']
      ],
      'How meeting discussions become tasks'
    ]
  },
  reviews:{
    service:'ai',work:'agents',
    ru:[
      'Ответы на отзывы Wildberries и Ozon',
      'Отзывы с обеих площадок приходят в один чат Telegram. AI предлагает ответ, а сотрудник решает, публиковать ли его.',
      'Для каждого кабинета нужны права на чтение отзывов и отправку ответов. Уточним, кто одобряет текст, как вы общаетесь с покупателями и разбираете жалобы.',
      'Подключаем к чату оба кабинета продавца. Сотрудник проверяет черновик и подтверждает отправку одной кнопкой. Ответ появляется под нужным отзывом.',
      'На Ozon покупатель хвалит упаковку, а на Wildberries другой покупатель жалуется на повреждение. В первом случае сотрудник сразу отправляет благодарность, во втором — сначала разбирается, что произошло.',
      'Решение о возврате или компенсации принимает человек. Если площадка отклонит ответ, проверим статус в кабинете продавца, права доступа и требования к тексту.',
      [
        ['Когда достаточно встроенных ответов площадки?',
          'Если магазин один и вас устраивают готовые шаблоны, можно работать в кабинете продавца. Общий чат удобен, когда один сотрудник ведёт несколько площадок.'],
        ['Можно ли доверить нейросети ответ на плохой отзыв?',
          'Нейросеть может подготовить черновик. Если покупатель пишет, что в коробке не хватило детали, сотрудник сначала проверяет комплект и решает, какую помощь предложить. Он же одобряет ответ перед публикацией.']
      ],
      'Как AI отвечает по правилам компании'
    ],
    en:[
      'Replies to Wildberries and Ozon reviews',
      'AI drafts replies to reviews from both marketplaces. Staff see the drafts in one Telegram chat and can approve each reply with a single tap.',
      'We need permission to read reviews and post replies on both seller accounts. We agree on who approves drafts, your tone of voice and how to handle complaints.',
      'PTH connects both marketplaces to the chat. A team member checks the draft against the review and the product. Only then can they approve it for the original marketplace.',
      'An Ozon buyer praises the packaging while a Wildberries customer reports damage. A team member approves the thank-you note and looks into the complaint separately.',
      'Staff decide on refunds or compensation. If a marketplace rejects a reply, we check its status, account permissions and text requirements.',
      [
        ['When are built-in replies enough?',
          'For one store, the templates in the seller dashboard may be enough. One chat helps when a single team handles several marketplaces.'],
        ['Can AI handle a negative review?',
          'AI can draft a reply. If a buyer reports a missing part, a team member checks what the box should contain and decides what help to offer. They approve the reply before it goes live.']
      ],
      'How AI follows company guidelines'
    ]
  },
  'b24-report':{
    service:'automation',work:'studio-os',
    ru:[
      'Утренний разбор задач Битрикс24',
      'В начале дня руководитель получает в Telegram сводку по задачам Битрикс24. Сразу видно, где сдвинулись сроки и что требует внимания.',
      'Выбираем проекты и получателей, согласуем время и часовой пояс. Для разбора нужен доступ к задачам и право оставлять комментарии.',
      'Собираем статусы и сроки. AI выделяет важное для утренней сводки и оставляет в каждой выбранной задаче комментарий с предложением, что делать дальше.',
      'Срок подготовки договора перенесли на пятницу. Руководитель видит перенос в сводке, а в задаче AI предлагает уточнить, кто согласует условия.',
      'Сводка показывает ход работы по задачам. Для отчёта о продажах нужны данные сделок. Сроки и статусы сверяем с Битрикс24 на момент отправки.',
      [
        ['Можно оставить только просроченные задачи?',
          'Да, при подключении выберем нужные условия. Если достаточно списка без разбора и комментариев, может хватить сохранённого фильтра Битрикс24.'],
        ['Почему в отчёте задача ещё открыта, а в Битрикс24 уже закрыта?',
          'Сводка показывает состояние задач на момент отправки. Если отчёт пришёл в девять утра, а сотрудник закрыл задачу через час, в утренней сводке она останется открытой. Текущий статус смотрите в Битрикс24.']
      ],
      'Как игровая студия следит за задачами и сроками'
    ],
    en:[
      'Morning review of Bitrix24 tasks',
      'Managers start the day with a Telegram summary of Bitrix24 tasks. They can see which deadlines have moved and what needs attention.',
      'We agree on projects, recipients, delivery time and time zone. The integration needs permission to read tasks and post comments.',
      'We collect task statuses and deadlines. AI highlights key changes in the morning summary and suggests a next step in a comment on each selected task.',
      'A contract deadline moves to Friday. The manager sees the change in the summary, and AI suggests checking who will approve the terms in the task comments.',
      'The summary covers task progress. A sales report requires deal data. We check dates and statuses against Bitrix24 as they stood when the summary was sent.',
      [
        ['Can I see only overdue tasks?',
          'Yes. We agree on the selection rules at setup. If you only need a list without analysis or comments, a saved Bitrix24 filter may be enough.'],
        ['Why does the report show a task as open when it is closed in Bitrix24?',
          'The report reflects task status at the time it was sent. If it arrived at 9 am and someone closed the task an hour later, the morning report will still show it as open. Check Bitrix24 for the latest status.']
      ],
      'How a game studio tracks tasks and deadlines'
    ]
  },
  'seo-report':{
    service:'automation',work:'seo-report',
    ru:[
      'Еженедельный SEO-отчёт в Telegram',
      'Раз в неделю в Telegram приходит сводка о посещаемости, позициях сайта, скорости загрузки и заявках. Подробные цифры и план действий доступны по ссылке.',
      'Выбираем сайт в Вебмастере, счётчик Метрики, цели и важные страницы. Для учёта заявок согласуем источник данных и доступ к нему.',
      'Сводим данные Метрики и Вебмастера с замерами скорости и заявками за один период. AI выделяет главные изменения и предлагает следующие шаги.',
      'На страницу услуги из поиска пришло больше людей, а заявок столько же. В сводке видна разница, по ссылке можно посмотреть, как быстро открывается страница.',
      'Если Метрика или Вебмастер задерживают данные, пропуск легко принять за спад. Сверяем даты в источниках и повторяем сбор за ту же неделю.',
      [
        ['Можно ли по отчёту оценить продажи?',
          'Чтобы связать визиты с продажами, нужны данные о закрытых сделках из CRM и об источнике каждой заявки. Сам факт отправки формы ещё не означает покупку.'],
        ['Как понять по SEO-отчёту, сколько людей обратились в компанию?',
          'Сначала проверьте, что именно считает отчёт. Например, человек может нажать кнопку Telegram и закрыть чат без сообщения. Чтобы посчитать обращения, сверьте клики с полученными сообщениями и заявками в CRM.']
      ],
      'Как мы собираем SEO-отчёт для Telegram'
    ],
    en:[
      'Weekly SEO report in Telegram',
      'A weekly Telegram summary covers visits, search rankings, page speed and enquiries. Follow the link for detailed figures and an action plan.',
      'We choose a site in Yandex Webmaster, a Metrica counter, goals and key pages. We also agree on a source for enquiries and access to it.',
      'We combine Metrica and Webmaster figures with speed measurements and enquiries for the same period. AI highlights key changes and suggests next steps.',
      'A service page attracts more search visitors, but enquiries stay flat. The summary flags the gap and the full report shows how fast the page loads.',
      'A delay in Metrica or Webmaster can look like a drop in traffic. We check the dates at the source and collect the figures for that week again.',
      [
        ['Does the report measure sales?',
          'Linking visits to sales requires closed deals from the CRM and the source of each enquiry. A form submission alone does not confirm a purchase.'],
        ['How do I tell how many enquiries came in from the SEO report?',
          'Check what the report counts. Someone can tap the Telegram button and close the chat without sending a message. Compare the clicks with messages you received and enquiries recorded in your CRM.']
      ],
      'How we compile the Telegram SEO report'
    ]
  },
  catalog:{
    service:'bitrix24',work:'catalog',
    ru:[
      'Каталог из прайса поставщика',
      'Вы отправляете прайс Excel в чат с AI-ассистентом. На сайте появляются карточки товаров с описаниями для поиска, а в Telegram приходит отчёт о загрузке.',
      'Нужны образцы прайсов, список полей каталога и доступ к нему. Для каждого варианта товара выбираем постоянный уникальный артикул.',
      'Сопоставляем столбцы с полями сайта. По артикулу определяем, нужно ли создать новую карточку или обновить существующую. AI готовит описания по характеристикам товара.',
      'Поставщик добавил светильник нового цвета под отдельным артикулом. В каталоге появится один новый вариант, даже если прайс загрузить дважды.',
      'Если артикулы повторяются, можно изменить чужую карточку. Перед запуском проверяем повторную загрузку и договариваемся, как обрабатывать пустые ячейки.',
      [
        ['Когда хватит встроенной загрузки магазина?',
          'Она удобна, если столбцы прайса совпадают с полями сайта. Для разных форматов поставщиков, пересчёта значений и согласования описаний полезна отдельная обработка.'],
        ['Что будет, если в прайсе поставщика пустая цена?',
          'До загрузки решите, что означает пустая ячейка. Например, если поставщик ещё уточняет цену, можно договориться оставить прежнюю. Проверьте это правило на одном товаре, прежде чем загружать весь прайс.']
      ],
      'Как мы заполняли карточки товаров из файла'
    ],
    en:[
      'Product catalog from a supplier price list',
      'Send an Excel price list to the AI assistant in chat. Product pages appear on the site with search-friendly descriptions, and Telegram delivers the import report.',
      'We need sample price lists, a list of catalog fields and access to the catalog. We choose a stable, unique SKU for each product variant.',
      'We map columns to site fields and use the SKU to decide which listings to create or update. AI writes descriptions from product specifications.',
      'A supplier adds a lamp in a new colour with its own SKU. Even if the file is imported twice, only one new variant appears in the catalog.',
      'Reused SKUs can cause an update to change the wrong item. We test repeat imports and agree on how to handle blank cells before launch.',
      [
        ['When is the built-in store importer enough?',
          'It works well when the columns match the store fields. Custom processing helps with different supplier formats, unit conversions and description approval.'],
        ['What if a supplier leaves a price blank?',
          'Agree on what a blank cell means before importing the file. For example, you might keep the previous price while the supplier checks the new one. Test the rule on a single product before importing the full list.']
      ],
      'How we created product listings from a file'
    ]
  },
  'avito-bot':{
    service:'ai',work:'agents',
    ru:[
      'AI-продавец для Авито',
      'Помощник круглосуточно отвечает покупателям в чатах Авито по вашему каталогу. Если вопрос требует участия продавца, менеджер получает сообщение в Telegram.',
      'Нужны доступ к сообщениям Авито, актуальные объявления, цены и условия продажи. Выбираем чат менеджера и вопросы, которые команда берёт на себя.',
      'Сопоставляем вопрос с объявлением. Помощник берёт ответ из согласованных материалов. Если сведений не хватает, передаёт вопрос сотруднику.',
      'Покупатель спрашивает о ширине стола. Помощник находит размер в каталоге. Заказ на стол по индивидуальным размерам обсуждает уже менеджер.',
      'Помощник опирается на сведения в каталоге. Если цена или комплектация изменились, важно обновить источник. При сбоях проверяем доступ к переписке.',
      [
        ['Когда достаточно быстрых ответов Авито?',
          'Для нескольких типовых фраз подойдут шаблоны. Помощник полезен, если ответ зависит от товара, условий продажи и предыдущих вопросов покупателя.'],
        ['Как проверить ответы чат-бота для Авито до запуска?',
          'Задайте два вопроса по одному объявлению. Спросите вес товара, если он указан в описании, а затем попросите скидку, которой нет в условиях. Сверьте вес с карточкой и проверьте, что вопрос о скидке получил менеджер.']
      ],
      'Как AI находит ответы в базе знаний компании'
    ],
    en:[
      'AI sales assistant for Avito',
      'The assistant answers Avito buyers around the clock using your product catalog. When a question needs a sales rep, the rep gets a Telegram message.',
      'We need authorised access to Avito messages, current listings, prices and sales terms. We agree on the team chat and which questions go straight to staff.',
      'We match the question to the listing. The assistant uses approved information for replies and passes the question to a person if key details are missing.',
      'A buyer asks how wide a table is. The assistant finds the dimensions in the catalog. A request for a custom size goes to a sales rep.',
      'The assistant relies on the catalog. Keep it up to date when prices or specifications change. If messages stop arriving, we check access to the chat.',
      [
        ['When are Avito quick replies enough?',
          'Templates work for a handful of standard replies. An assistant helps when the answer depends on the product, terms and earlier questions.'],
        ['How do I test an Avito chatbot before launch?',
          'Ask two questions about one listing. Ask for the weight shown in the description, then request a discount that the sales terms do not cover. Check the weight against the listing and confirm that a sales rep received the discount request.']
      ],
      'How AI finds answers in a company knowledge base'
    ]
  },
  'price-monitor':{
    service:'automation',work:'catalog',
    ru:[
      'Мониторинг цен конкурентов',
      'По утрам цены и остатки конкурентов попадают в таблицу. Закупщик получает краткую сводку в Telegram и видит, по каким товарам изменились условия.',
      'Для оценки стоимости нужны список товаров, регион, источники и частота обновления. Уточним объём, доступность данных и правила учёта скидок и доставки.',
      'Сопоставляем товары по модели и комплектации. Приводим цены к одной единице измерения и собираем сведения о наличии из разрешённых источников.',
      'Один магазин продаёт плитку поштучно, другой упаковками. В таблице закупщик сравнивает цену за квадратный метр и видит, где товар есть в наличии.',
      'Отсутствие цены может означать, что источник временно недоступен. Отделяем такие пропуски от реального снижения цены и учитываем ограничения площадки.',
      [
        ['Изменятся ли цены в моём магазине автоматически?',
          'Нет. Сводка помогает принять решение. Если нужно обновлять цены на сайте, отдельно согласуем правила пересчёта и передачу данных в магазин.'],
        ['Как сравнить цены конкурентов, если доставка платная?',
          'Сравните итоговую сумму за одинаковый заказ в одном городе. Например, товар за 900 ₽ с доставкой за 200 ₽ обойдётся в 1 100 ₽. У другого магазина цена 1 050 ₽ с бесплатной доставкой, и заказ выйдет на 50 ₽ дешевле.']
      ],
      'Как мы сопоставляем товары из прайса'
    ],
    en:[
      'Competitor price monitoring',
      'Competitor prices and stock levels go into a spreadsheet each morning. A short Telegram summary shows the purchasing team which offers have changed.',
      'For an estimate, we need the products, region, sources and update frequency. We check volume, data access and how to account for discounts and delivery.',
      'We match products by model and configuration, convert prices to the same unit and collect availability from permitted sources.',
      'One store sells tiles individually and another sells them in packs. The buyer can compare prices per square metre and see which store has stock.',
      'A missing price may mean a source is temporarily unavailable. We distinguish gaps from price cuts and respect platform access limits.',
      [
        ['Will my store prices change automatically?',
          'No. The summary helps you decide. If you want prices updated on your site, we agree separately on pricing rules and how to send updates to the store.'],
        ['How do I compare competitor prices when delivery costs extra?',
          'Compare the total for the same order going to the same city. For example, a 900 ₽ item with 200 ₽ delivery costs 1,100 ₽ in total. The same item at 1,050 ₽ with free delivery costs 50 ₽ less.']
      ],
      'How we match products from a price list'
    ]
  }
};
