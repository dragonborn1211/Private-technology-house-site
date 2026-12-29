// Short intent-specific phrases for Yandex. These do not replace visible headings or copy.
const terms = {
  '/calculator': ['разгрузить команду, экономия времени, автоматизация, поддержка сайта, настройка сервера', 'free up time, team automation, website support, server setup'],
  '/': ['сайты для бизнеса, интеграции CRM, автоматизация бизнеса', 'business websites, CRM integration, business automation'],
  '/services': ['услуги разработки, стоимость сайта, автоматизация по подписке', 'development services, website pricing, automation subscriptions'],
  '/sites': ['создание сайта для бизнеса, сайт-презентация, редизайн сайта', 'business website development, company websites, website redesign'],
  '/website-fixes': ['доработка сайта, исправление ошибок сайта, рефакторинг кода', 'website fixes, website improvements, code refactoring'],
  '/care': ['техническая поддержка сайта, техническое обслуживание сайта, сопровождение сайта', 'website support, website maintenance, website updates'],
  '/apps': ['разработка мобильных приложений для бизнеса, приложение для Android, приложение для iOS', 'business mobile app development, Android apps, iOS apps'],
  '/telegram-mini-app': ['разработка Telegram Mini App, создание мини-приложения в Telegram', 'Telegram Mini App development, Telegram ordering app'],
  '/automation': ['автоматизация бизнес-процессов, автоматизация отдела продаж, автоматизация обработки заявок', 'business process automation, sales automation, enquiry handling'],
  '/automations': ['готовые сценарии автоматизации, автоматизация отчётов, автоматизация задач в CRM', 'ready-made workflows, automated reports, CRM task automation'],
  '/bitrix24': ['интеграция CRM с сайтом, интеграция Битрикс24 с Telegram, передача заявок в CRM', 'website CRM integration, Bitrix24 and Telegram, CRM lead capture'],
  '/ai': ['внедрение ИИ в бизнес, ИИ-ассистент для бизнеса, помощник по документам', 'AI implementation, business AI assistant, document search'],
  '/ai-call-analysis': ['анализ звонков с ИИ, контроль качества звонков, анализ звонков отдела продаж', 'AI call analysis, call quality monitoring, sales call reviews'],
  '/servers': ['настройка VPS, установка n8n на сервер, резервное копирование', 'VPS setup, self-hosted n8n, server backups']
};

export function termsFor(path) {
  const en = path.startsWith('/en/');
  return terms[en ? path.slice(3) : path]?.[en ? 1 : 0];
}
