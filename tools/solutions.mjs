// Parallel fields are deliberately editorial, not inferred from product names.
export const solutions = {
  'site-leads': {
    service:'bitrix24', work:'tg-crm',
    ru:[
      'Как перестать терять заявки с сайта?',
      'Если менеджеры ищут заказы в почте, PTH может связать форму сайта с Битрикс24 и Telegram. На пробной заявке проверьте два результата — запись в CRM и сообщение ответственному.',
      'Возьмите одну заполненную форму без личных данных. Укажите, в какую воронку отправлять заявку и кто отвечает за разные товары или регионы.',
      'Сопоставляем поля формы с полями CRM. При отправке создаём запись и передаём менеджеру уведомление. Правило повторной отправки согласуем до запуска.',
      'Сравните товар, контакт и ответственного в форме и CRM. Повторите отправку и проверьте, как обрабатывается дубль. Сообщение в чате само по себе не подтверждает создание записи.',
      'Если заявка есть на сайте, но её нет в CRM, проверяем ответ системы и права доступа. До повторной передачи проверяем, не создалась ли запись с задержкой.',
      'Кто настроит передачу и будет следить за заявками?',
      'Команда PTH подключит форму и будет сопровождать обмен по подписке. Нужны доступ к настройкам формы, разрешение на создание записей и выбранный чат. Если форма уже передаёт всё штатно, сначала проверим её настройки.',
      'Заказ из формы до уведомления менеджера'
    ],
    en:[
      'How do I stop losing website enquiries?',
      'If sales staff search their inbox for orders, PTH can connect the form to Bitrix24 and Telegram. Check a test submission for both a CRM record and a message to the person responsible.',
      'Provide a sample form without personal data, a target pipeline and the rules for assigning products or regions.',
      'We map form fields to CRM fields, create a record on submission and notify the assignee. Agree on how to handle repeats before launch.',
      'Compare the product, contact and assignee in both systems. Submit again to check duplicates. A chat message alone does not confirm a CRM entry.',
      'If a form is missing from the CRM, we check permissions and the response. Before retrying we look for a delayed record.',
      'Who can set this up and maintain it?',
      'PTH connects the form and maintains the transfer by subscription. We need access to form settings, permission to create records and a destination chat. We check native integration settings first.',
      'From submitting an order to notifying sales'
    ]
  },
  'voice-task': {
    service:'automation',work:'studio-os',
    ru:[
      'Как превратить голосовое сообщение в задачу?',
      'Руководитель диктует поручение в Telegram. PTH настраивает распознавание речи и создание задачи в Битрикс24. Результат можно сверить с записью по тексту, исполнителю и сроку.',
      'Подготовьте примеры поручений, список сотрудников и правило для сообщений без срока. Боту нужен доступ к сообщениям, а подключению — право ставить задачи.',
      'Из расшифровки выделяем действие, дату и имя. Сверяем имя со справочником и передаём поручение в нужный проект.',
      'Продиктуйте два похожих поручения разным людям. Проверьте проект, исполнителя и дату в каждой карточке, затем попробуйте сообщение с пропущенным сроком.',
      'Однофамильцы и фоновый шум дают неоднозначные результаты. Согласуйте, когда нужна ручная проверка. Если задача не создалась, проверяем запись и разрешения проекта.',
      'Подойдёт для длинных совещаний?',
      'Для одного поручения достаточно сообщения. Для совещания с несколькими решениями нужен отдельный разбор записи с участниками и согласованием задач.',
      'Смежный пример — как из встреч появляются задачи'
    ],
    en:[
      'How can a voice note become a task?',
      'A manager dictates an instruction in Telegram. PTH sets up speech recognition and task creation in Bitrix24. Compare the wording, assignee and due date against the recording.',
      'Provide example instructions, a staff list and a rule for missing dates. The bot needs message access and the integration needs permission to create tasks.',
      'Extract the action, date and name from the transcript. Match the name to the directory and route the task to its project.',
      'Dictate similar tasks for two people. Check both projects, names and dates, then try omitting a deadline.',
      'Similar names or background noise may require review. If creation fails, we check the recording and project permissions.',
      'Does this work for long meetings?',
      'A voice note suits a single request. A meeting with multiple decisions calls for a separate process to identify participants and approve tasks.',
      'Related project — turning meeting notes into tasks'
    ]
  },
  reviews:{
    service:'ai',work:'agents',
    ru:[
      'Как готовить ответы на отзывы в двух магазинах?',
      'Команда магазина может проверять ответы на отзывы Wildberries и Ozon в одном чате. PTH настраивает подготовку текста с помощью AI и отправку после одобрения в Telegram.',
      'Нужны разрешения кабинетов, примеры тона бренда и правила для претензий. Договоритесь, кто вправе согласовать публикацию.',
      'Получаем отзыв и готовим черновик. Сотрудник проверяет товар и формулировку, затем подтверждает отправку на нужную площадку.',
      'На примере положительного отзыва и жалобы проверьте соответствие товара и отсутствие придуманных обещаний. До одобрения ответ не должен появиться в магазине.',
      'Если кабинет отклоняет ответ, сверяем статус на площадке, права и ограничения текста. Вопрос о возврате или компенсации оставляем сотруднику.',
      'Когда достаточно кабинета продавца?',
      'Если магазин один и штатные шаблоны удобны, начните с них. Общий чат полезен, когда один сотрудник согласует ответы для нескольких площадок.',
      'Другой пример работы AI с правилами компании'
    ],
    en:[
      'How can two stores share a review queue?',
      'Retail staff can review replies to Wildberries and Ozon feedback in one chat. PTH prepares AI drafts and sends replies after approval in Telegram.',
      'Provide seller permissions, examples of your tone and complaint rules. Decide who can approve publication.',
      'Collect feedback and draft a reply. A staff member checks the item and wording before confirming delivery to the correct store.',
      'Test praise and a complaint. Check the product and look for unsupported promises. Nothing should go live before approval.',
      'On rejection, check marketplace status, permissions and text limits. Staff decide on refunds or compensation.',
      'When is the seller dashboard enough?',
      'Start with built-in templates for one store. A shared chat makes sense when one person handles approvals across several marketplaces.',
      'Related AI work with company rules'
    ]
  },
  'b24-report':{
    service:'automation',work:'studio-os',
    ru:[
      'Как каждое утро видеть задачи, которым нужно внимание?',
      'Вместо просмотра всех карточек руководитель получает в Telegram сводку по задачам Битрикс24. PTH настраивает выборку и комментарии AI. Сверить выводы можно по срокам и истории конкретной задачи.',
      'Согласуйте проекты, часовой пояс, время отправки и получателей. Проверьте, какие задачи видит учётная запись подключения.',
      'Собираем статусы и сроки к началу дня. В сводке выделяем вопросы для руководителя, в карточке оставляем предложение о следующем действии.',
      'Сравните список с фильтром Битрикс24 на ту же дату. Для завершённой, просроченной и перенесённой задачи проверьте, почему каждая попала в отчёт или осталась за его пределами.',
      'Пустая выборка может означать потерю доступа. При пропуске сверяем время запуска и права на проекты. Решения по сотрудникам остаются за руководителем.',
      'Можно оставить только просроченные задачи?',
      'Правила отбора согласуем при подключении. Если нужен только список без разбора, проверьте, достаточно ли сохранённого фильтра в Битрикс24.',
      'Смежная работа — контроль задач и сроков в студии'
    ],
    en:[
      'Which tasks need attention this morning?',
      'Managers can receive a Telegram digest of Bitrix24 tasks instead of opening every record. PTH configures selection and AI comments. Check each suggestion against deadlines and task history.',
      'Choose projects, time zone, delivery time and recipients. Verify which tasks the integration account can read.',
      'Collect states and deadlines each morning. Flag questions in the digest and suggest a next action in the task.',
      'Compare against Bitrix24 filters at the same time. Check an overdue, a completed and a rescheduled task for correct inclusion.',
      'An empty result may indicate lost access. We check timing and permissions for omissions. Management decisions remain with the manager.',
      'Can I include only overdue tasks?',
      'Agree on inclusion rules at setup. If you only need a list, try a saved Bitrix24 filter first.',
      'Related work — tracking tasks and dates for a studio'
    ]
  },
  'seo-report':{
    service:'automation',work:'seo-report',
    ru:[
      'Как получать SEO-отчёт в Telegram?',
      'Если руководитель сводит данные вручную, PTH может собрать показатели Метрики и Вебмастера в один отчёт. В Telegram приходит краткая сводка, а спорные выводы можно проверить в источниках.',
      'Выберите счётчик, сайт в Вебмастере, цели и получателей. Согласуйте период, часовой пояс и страницы, которые важно отслеживать.',
      'Собираем визиты и данные поиска за выбранный период. Добавляем выводы AI и отправляем сводку со ссылкой на подробный разбор.',
      'Сравните визиты с Метрикой, а показы — с Вебмастером за одинаковые даты. Переход из поиска и заявка — разные события.',
      'Если источник не отдал данные, не принимайте пропуск за ноль. Проверяем доступ и задержку обновления, затем повторяем сбор по тому же интервалу.',
      'Можно ли по отчёту оценить продажи?',
      'Для оценки продаж нужны подтверждённые сделки и связь с источником заявки. Без этих данных отчёт показывает поведение на сайте и видимость в поиске.',
      'Как устроен еженедельный SEO-отчёт PTH'
    ],
    en:[
      'How do I get an SEO report in Telegram?',
      'PTH can combine Yandex Metrica and Webmaster figures for managers who compile reports manually. Telegram delivers a summary with details to check against the sources.',
      'Choose a counter, Webmaster property, goals and recipients. Agree on a period, time zone and key landing pages.',
      'Collect visits and search figures for the interval. Add AI observations and send a summary with a link to the full report.',
      'Check visits in Metrica and impressions in Webmaster for matching dates. A visit and an enquiry are different events.',
      'Missing data is not zero. Check permissions and reporting delays before running the same period again.',
      'Does this measure sales?',
      'That requires confirmed deals linked to acquisition sources. Without them the report covers site activity and search visibility.',
      'Inside the weekly PTH SEO report'
    ]
  },
  catalog:{
    service:'bitrix24',work:'catalog',
    ru:[
      'Как обновить каталог из Excel без дублей?',
      'Если сотрудники переносят товары по одному, PTH настроит загрузку из прайса. Сначала выберите постоянный артикул, затем проверьте на пробной выгрузке, что повторный импорт обновляет карточку.',
      'Пришлите обезличенный фрагмент таблицы, названия полей сайта и примеры товаров с вариантами. Для загрузки нужен разрешённый доступ к каталогу.',
      'Сопоставляем столбцы с характеристиками, различаем создание и обновление по выбранному ключу. Согласуем источник текста и правила для пустых ячеек.',
      'Измените цену одной позиции и добавьте вторую. Загрузите файл дважды и сравните число карточек, значения и варианты товара.',
      'Если артикул не уникален, автоматическая замена рискованна. До массовой загрузки разберите конфликт и проверьте строки без обязательных значений.',
      'Когда достаточно стандартного импорта сайта?',
      'Если формат стабилен и все поля совпадают, начните со встроенного загрузчика. Своя обработка полезна для разных прайсов, пересчёта значений и согласования описаний.',
      'Как мы заполняли карточки товаров из файла'
    ],
    en:[
      'How can I update a catalogue from Excel without duplicates?',
      'PTH can replace manual product entry with a price list import. Choose a stable SKU first and check that importing the same row again updates the existing product.',
      'Share an anonymised sample, site field names and examples of variants. The catalogue needs an authorised way to write records.',
      'Map columns to attributes and use the agreed key to distinguish new products from updates. Decide where descriptions come from and what blanks mean.',
      'Change one price and add a second product. Import twice and compare product count, values and variants.',
      'Non-unique SKUs make replacement risky. Resolve conflicts and inspect rows with missing required fields before bulk changes.',
      'When is a built-in importer enough?',
      'Start there if the format and fields match. Custom processing helps with different suppliers, conversions or content approval.',
      'How we built product cards from a file'
    ]
  },
  'avito-bot':{
    service:'ai',work:'agents',
    ru:[
      'Как отвечать на типовые вопросы в Авито?',
      'Если одни и те же вопросы занимают продавца весь день, PTH настроит помощника для диалогов в Авито. Начните с небольшого набора объявлений и сверьте ответы с актуальными условиями.',
      'Потребуются доступ к переписке через разрешённое подключение, описание предложений, правила общения и перечень вопросов для человека.',
      'Связываем вопрос с объявлением, передаём помощнику согласованные сведения и определяем, в какой момент продавец принимает диалог.',
      'Задайте вопрос о конкретной модели, затем спросите об условиях, которых нет в документах. Проверьте факты и передачу сложного разговора продавцу.',
      'При устаревшем прайсе сначала обновите источник. Если сообщения не доходят, проверяем разрешения кабинета и доступность подключения.',
      'Когда достаточно быстрых ответов площадки?',
      'Для нескольких одинаковых реплик подойдут шаблоны. Помощник нужен, если ответ зависит от товара, документов и предыдущих вопросов покупателя.',
      'Смежный случай — ответы по базе знаний'
    ],
    en:[
      'How can sellers handle recurring Avito questions?',
      'PTH can set up an assistant for repeated buyer questions in Avito chats. Start with a few listings and compare answers against current terms.',
      'Provide authorised messaging access, product information, tone guidelines and a list of questions for a human.',
      'Match the question to a listing, supply approved information and decide when the seller should take over.',
      'Ask about a particular model and then about an undocumented term. Check the facts and the handover to a seller.',
      'Refresh stale prices at source. If messages stop arriving, we check account permissions and connection availability.',
      'When are built-in quick replies enough?',
      'Templates suit a few repeated phrases. An assistant helps when the answer depends on the item, documents and earlier messages.',
      'Related project — answers from a knowledge base'
    ]
  },
  'price-monitor':{
    service:'automation',work:'catalog',
    ru:[
      'Как сравнивать цены конкурентов без ручного обхода?',
      'PTH может собирать цены из доступных источников по расписанию. Для закупщика главный критерий — совпадают ли модель, комплектация и условия продажи у сравниваемых товаров.',
      'Подготовьте список позиций, разрешённые источники, регион, частоту и получателя. Заранее договоритесь, учитывать ли скидки по карте и доставку.',
      'Связываем аналоги по артикулам и характеристикам. Сравниваем цены в одних единицах и готовим сводку различий для проверки.',
      'Откройте несколько исходных предложений в указанном регионе. Сверьте вариант, наличие, дату и цену за единицу, включая товар со скидкой.',
      'Если источник недоступен или поменял формат, отделяем пропуск от реального снижения цены. Возможность подключения зависит от правил доступа.',
      'Нужно ли менять цену на сайте автоматически?',
      'Нет. Начните со сводки для закупщика. Правила пересчёта и запись новых цен в магазин требуют отдельного согласования.',
      'Смежный пример — сопоставление товаров из прайса'
    ],
    en:[
      'How can buyers compare competitor prices automatically?',
      'PTH can collect prices from permitted sources on a schedule. Buyers first need to check that models, packs and terms are comparable.',
      'Specify items, permitted sources, region, frequency and recipients. Decide how to treat loyalty discounts and delivery.',
      'Match products by SKU and attributes. Compare prices in common units and prepare a summary of differences.',
      'Open several offers for the chosen region. Check the variant, stock, date and unit price, including a discounted item.',
      'Separate missing data from price drops if a source changes or stops responding. Feasibility depends on access rules.',
      'Will it automatically change my store prices?',
      'Start with a report for the buyer. Repricing rules and writing prices back to the store need separate approval.',
      'Related example — matching products to a price list'
    ]
  }
};
