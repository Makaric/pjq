import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { ES } from "./es";
import { PT } from "./pt";
import { HI } from "./hi";

export type Lang = "en" | "ru" | "es" | "pt" | "hi";

// Оверрайд-словари для языков, которых нет inline в base DICT (es/pt/hi).
// Резолвер t(): inline entry[lang] (если есть) → оверрайд → откат на en.
const OVERRIDES: Partial<Record<Lang, Record<string, string>>> = { es: ES, pt: PT, hi: HI };

// Базовые языки (en+ru) обязательны — это полные словари и источник отката.
// Остальные опциональны: заливаются постепенно, недостающие строки откатываются
// на английский (см. t()), поэтому язык можно включать до 100% перевода.
type Entry = { en: string; ru: string } & Partial<Record<Lang, string>>;

// Языки в переключателе. name = автоним (самоназвание) — так принято в UI.
export const LANGS: { code: Lang; name: string }[] = [
  { code: "ru", name: "Русский" },
  { code: "en", name: "English" },
  { code: "es", name: "Español" },
  { code: "pt", name: "Português" },
  { code: "hi", name: "हिन्दी" },
];

const VALID_LANGS = LANGS.map((l) => l.code);

const STORAGE_KEY = "pjq-lang";

const DICT: Record<string, Entry> = {
  // ── Navigation ────────────────────────────────────────────────────────────
  "nav.landing":  { en: "Home",      ru: "Главная", es: "Inicio", pt: "Início", hi: "होम" },
  "nav.analyzer": { en: "Seismograph", ru: "Сейсмограф", es: "Sismógrafo", pt: "Sismógrafo", hi: "सिस्मोग्राफ" },
  "nav.matrix":   { en: "Audience Trends", ru: "Тренды Аудитории", es: "Tendencias", pt: "Tendências", hi: "रुझान" },
  "nav.cabinet":  { en: "Cabinet",   ru: "Кабинет", es: "Panel", pt: "Painel", hi: "कैबिनेट" },
  "nav.rubric":   { en: "Rubric",    ru: "Рубрика", es: "Rúbrica", pt: "Rubrica", hi: "रूब्रिक" },
  "nav.flightlog": { en: "Flight Log", ru: "Полётный лист", es: "Bitácora", pt: "Roteiro", hi: "रोडमैप" },

  // ── Share (кнопка «Поделиться» + соцсети) ─────────────────────────────────
  "share.button": { en: "Share",         ru: "Поделиться" },
  "share.aria":   { en: "Share result",  ru: "Поделиться результатом" },
  "share.copy":   { en: "Copy link",     ru: "Скопировать ссылку" },
  "share.copied": { en: "Copied",        ru: "Скопировано" },
  "share.mood":   { en: "audience mood", ru: "настроение аудитории" },

  // ── Кнопка «Наверх» (мобильная) ───────────────────────────────────────────
  "scrolltop.aria": { en: "Scroll to top", ru: "Наверх" },

  // ── Оплата кошельком (Solana wallet-connect, слой-2) ──────────────────────
  "wallet.connect_pay": { en: "Connect wallet & pay", ru: "Подключить кошелёк и оплатить" },
  "wallet.switching":   { en: "Switch network in wallet…", ru: "Переключите сеть в кошельке…" },
  "wallet.err.no_evm":  { en: "No Ethereum wallet found (install MetaMask)", ru: "Не найден Ethereum-кошелёк (поставь MetaMask)" },
  "wallet.err.wrong_chain":  { en: "Wrong network — switch to Ethereum", ru: "Не та сеть — переключись на Ethereum" },
  "wallet.err.rail_not_eth": { en: "This intent is not an Ethereum rail", ru: "Этот счёт не на рельсе Ethereum" },
  "wallet.err.rail_not_evm": { en: "This intent is not an EVM rail", ru: "Этот счёт не на EVM-рельсе" },
  "wallet.mobile_hint":  { en: "On mobile: copy the exact amount and address above (or scan the QR) and send from any wallet — it will be credited automatically.", ru: "На мобиле: скопируй точную сумму и адрес выше (или отсканируй QR) и отправь из любого кошелька — зачислится автоматически." },
  "wallet.pay":         { en: "Pay with wallet",      ru: "Оплатить кошельком" },
  "wallet.sending":     { en: "Confirm in wallet…",   ru: "Подтвердите в кошельке…" },
  "wallet.confirming":  { en: "Finalizing on-chain…", ru: "Финализация в сети…" },
  "wallet.verifying":   { en: "Crediting tokens…",    ru: "Зачисляем токены…" },
  "wallet.paid":        { en: "Paid — tokens credited", ru: "Оплачено — токены зачислены" },
  "wallet.err.rejected":            { en: "Cancelled in wallet",                 ru: "Отменено в кошельке" },
  "wallet.err.no_sign":             { en: "Wallet can't sign messages",          ru: "Кошелёк не умеет подписывать сообщения" },
  "wallet.err.bad_wallet_signature":{ en: "Signature check failed",              ru: "Подпись не прошла проверку" },
  "wallet.err.payer_mismatch":      { en: "Payer differs from connected wallet", ru: "Плательщик не совпадает с кошельком" },
  "wallet.err.tx_not_finalized":    { en: "Transaction not finalized yet — try again", ru: "Транзакция ещё не финализирована — повторите" },
  "wallet.err.tx_failed":           { en: "Transaction failed on-chain",         ru: "Транзакция не прошла в сети" },
  "wallet.err.no_incoming_usdt":    { en: "No USDT received in this transaction", ru: "В транзакции нет зачисления USDT" },
  "wallet.err.no_recipient_account":{ en: "Recipient has no USDT account",        ru: "У получателя нет USDT-аккаунта" },
  "wallet.err.rail_not_solana":     { en: "This intent is not a Solana rail",     ru: "Этот счёт не на рельсе Solana" },
  "wallet.err.rpc_error":           { en: "Network error — try again",            ru: "Ошибка сети — повторите" },
  "wallet.err.intent_not_pending":  { en: "Intent already processed",             ru: "Счёт уже обработан" },
  "wallet.err.tx_failed_onchain":   { en: "Transaction failed on-chain",          ru: "Транзакция не прошла в сети" },
  "wallet.err.confirm_timeout":     { en: "Confirmation timed out — check wallet/explorer", ru: "Не дождались подтверждения — проверьте кошелёк/эксплорер" },

  // ── Подсказка «как читать график» (поповер в блоке регионов) ──────────────
  "trends.help.aria":        { en: "How to read the chart",  ru: "Как читать график" },
  "trends.help.title":       { en: "How to read this",       ru: "Как пользоваться графиком" },
  "trends.help.source.h":    { en: "Source",                 ru: "Источник" },
  "trends.help.source.b":    { en: "Showcase — real YouTube trends from the API (free for everyone). Our data — videos people run through the Seismograph (live classify, costs tokens).", ru: "Витрина — реальные тренды YouTube от API (бесплатно всем). Наши данные — видео, которые прогнали через Сейсмограф (живой анализ, за токены)." },
  "trends.help.metric.h":    { en: "Metrics",                ru: "Метрики" },
  "trends.help.metric.b":    { en: "Showcase: views / likes / comments of trending videos. Our data: number of analyses, audience mood (−1…+1) and polarization (0…1).", ru: "Витрина: просмотры / лайки / комментарии трендовых видео. Наши данные: число анализов, настроение аудитории (−1…+1) и поляризация (0…1)." },
  "trends.help.mode.h":      { en: "Volume / Growth",        ru: "Объём / Прирост" },
  "trends.help.mode.b":      { en: "Volume — absolute totals. Growth — the change vs the previous bucket; revives lines that look flat at billions.", ru: "Объём — абсолютные значения. Прирост — изменение к прошлому бакету; оживляет линии, которые на миллиардах кажутся плоскими." },
  "trends.help.scale.h":     { en: "Linear / Log",           ru: "Линейн. / Лог" },
  "trends.help.scale.b":     { en: "Log puts billions and thousands on one chart (overlaid lines instead of a stack) so small categories stay visible.", ru: "Лог укладывает миллиарды и тысячи на один график (наложенные линии вместо стека), чтобы мелкие категории были видны." },
  "trends.help.step.h":      { en: "Step",                   ru: "Шаг" },
  "trends.help.step.b":      { en: "Day / Week / Month / Year. Click the active step to pick a finer window — hours, days, weeks or months.", ru: "День / Неделя / Месяц / Год. Клик по активному шагу открывает мелкое окно — часы, дни, недели или месяцы." },
  "trends.help.region.h":    { en: "Regions",                ru: "Регионы" },
  "trends.help.region.b":    { en: "Showcase only: keep the whole world or pick up to 5 countries — geography that doesn't surface in the global chart. Updates hourly, automatically.", ru: "Только Витрина: весь мир или до 5 стран — своя география, которой нет в общем чарте. Обновляется ежечасно, автоматически." },
  "trends.help.chart.h":     { en: "The chart",              ru: "График" },
  "trends.help.chart.b":     { en: "Hover or tap a point to see the top videos in that bucket. A break in a line means the category had no data there.", ru: "Наведи или коснись точки — покажет топ-видео в этом бакете. Разрыв линии = в этом окне у категории нет данных." },

  // ── Тренды Аудитории (дашборд категорий) ──────────────────────────────────
  "trends.watchtower":     { en: "YouTube Audience Watchtower", ru: "Наблюдатель аудитории YouTube" },
  "trends.title":          { en: "Audience Trends",             ru: "Тренды Аудитории" },
  "trends.desc.demo":      { en: "Interactive tracker of YouTube category popularity over time. Showcase mode: real YouTube trends from the API — views, likes and comments of trending videos by category.", ru: "Интерактивный трекер популярности категорий YouTube во времени. Режим «Витрина»: реальные тренды YouTube от API — просмотры, лайки и комментарии трендовых видео по категориям." },
  "trends.desc.live":      { en: "Interactive tracker of YouTube category popularity over time. Live mode: PJQ platform metrics — number of analyses, average mood and polarization by category.", ru: "Интерактивный трекер популярности категорий YouTube во времени. Режим «Наши данные»: метрики площадки PJQ — число анализов, среднее настроение и поляризация по категориям." },
  "trends.source.demo":    { en: "Showcase",     ru: "Витрина" },
  "trends.source.live":    { en: "Live data",    ru: "Наши данные" },
  "trends.refresh":        { en: "Refresh",      ru: "Обновить" },
  "trends.banner.youtube.pre": { en: "Showcase — real YouTube trends from the API. Snapshots:", ru: "Витрина — реальные тренды YouTube от API. Срезов:" },
  "trends.banner.youtube.post":{ en: "Refreshed hourly, independent of PJQ data.", ru: "Обновляется ежечасно, независимо от данных PJQ." },
  "trends.banner.demo":    { en: "Showcase — real YouTube trends are still accumulating; showing a synthetic sample for now. Hit «Live data» for PJQ platform metrics.", ru: "Витрина — реальные тренды YouTube ещё копятся; пока показан синтетический образец. Жми «Наши данные» для метрик площадки PJQ." },
  "trends.banner.live.pre":{ en: "Live data — real PJQ metrics. Videos counted:", ru: "Наши данные — реальные метрики PJQ. Учтено видео:" },
  "trends.banner.live.post":{ en: "The chart fills in as analyses accumulate.", ru: "График наполняется по мере анализов." },
  "trends.metric.label":   { en: "Metric:",      ru: "Метрика:" },
  "trends.step.label":     { en: "Step:",        ru: "Шаг:" },
  "trends.metric.views.full":   { en: "Views",        ru: "Просмотры" },
  "trends.metric.views.short":  { en: "views",        ru: "просмотров" },
  "trends.metric.likes.full":   { en: "Likes",        ru: "Лайки" },
  "trends.metric.likes.short":  { en: "likes",        ru: "лайков" },
  "trends.metric.comments.full":{ en: "Comments",     ru: "Комментарии" },
  "trends.metric.comments.short":{ en: "comments",    ru: "комментариев" },
  "trends.metric.subscribers.full":{ en: "Subscribers", ru: "Подписчики" },
  "trends.metric.subscribers.short":{ en: "subscribers", ru: "подписчиков" },
  "trends.pjq.analyses.full":   { en: "Analyses",     ru: "Анализов" },
  "trends.pjq.analyses.short":  { en: "analyses",     ru: "анализов" },
  "trends.pjq.mood.full":       { en: "Mood",         ru: "Настроение" },
  "trends.pjq.mood.short":      { en: "avg mood",     ru: "ср. настроение" },
  "trends.pjq.controversy.full":{ en: "Polarization", ru: "Поляризация" },
  "trends.pjq.controversy.short":{ en: "avg polarization", ru: "ср. поляризация" },
  "trends.period.day":     { en: "Day",    ru: "День" },
  "trends.period.week":    { en: "Week",   ru: "Неделя" },
  "trends.period.month":   { en: "Month",  ru: "Месяц" },
  "trends.period.year":    { en: "Year",   ru: "Год" },
  "trends.dist.label":     { en: "Distribution:", ru: "Распределение:" },
  "trends.dist.all":       { en: "All categories",   ru: "Все категорий" },
  "trends.dist.top5":      { en: "Top-5 categories", ru: "Топ-5 категорий" },
  "trends.scale.mood":     { en: "Mood scale: -1 (against) ... +1 (for)", ru: "Шкала настроения: -1 (против) ... +1 (за)" },
  "trends.scale.controversy": { en: "Polarization scale: 0 (consensus) ... 1 (50/50 split)", ru: "Шкала поляризации: 0 (консенсус) ... 1 (раскол 50/50)" },
  "trends.scale.max":      { en: "Max threshold:", ru: "Порог максимума:" },
  "trends.mode.label":     { en: "View:",     ru: "Режим:" },
  "trends.mode.total":     { en: "Volume",    ru: "Объём" },
  "trends.mode.growth":    { en: "Growth",    ru: "Прирост" },
  "trends.mode.growth.hint":{ en: "per-step gain", ru: "прирост за шаг" },
  "trends.yscale.label":   { en: "Scale:",    ru: "Шкала:" },
  "trends.yscale.linear":  { en: "Linear",    ru: "Линейн." },
  "trends.yscale.log":     { en: "Log",       ru: "Лог" },
  "trends.legend.notrending":{ en: "not trending now", ru: "нет в тренде" },
  "trends.error.title":    { en: "Failed to load platform data", ru: "Не удалось загрузить данные площадки" },
  "trends.empty.live.title":{ en: "Platform data is accumulating", ru: "Данные площадки копятся" },
  "trends.empty.live.desc":{ en: "No categorized videos in this period yet. The chart will fill in as new analyses arrive.", ru: "Пока в этом периоде нет размеченных видео с категорией. График наполнится по мере новых анализов." },
  "trends.empty.filter.title":{ en: "All categories are off", ru: "Все категории выключены" },
  "trends.empty.filter.desc":{ en: "Enable categories in the legend below to see the charts.", ru: "Включите категории в легенде ниже, чтобы увидеть графики." },
  "trends.reset":          { en: "Reset filters", ru: "Сбросить фильтры" },
  "trends.tooltip.point":  { en: "Sample point", ru: "Точка замера" },
  "trends.tooltip.total":  { en: "Total",        ru: "Итого" },
  "trends.legend.hint":    { en: "Legend: Click — hide, Hover — highlight", ru: "Легенда: Кликните — скрыть, Наведение — подсветить" },
  "trends.legend.collapse":{ en: "Collapse to Top-5", ru: "Свернуть до Топ-5" },
  "trends.legend.expand":  { en: "Expand all categories", ru: "Развернуть все категории" },
  "trends.drill.title":    { en: "Broadcast detail (YouTube)", ru: "Детализация эфира (YouTube)" },
  "trends.drill.hour":     { en: "Hour", ru: "Час" },
  "trends.drill.day":      { en: "Day",  ru: "День" },
  "trends.drill.interval": { en: "Interval", ru: "Интервал" },
  "trends.drill.subtitle": { en: "Top videos of the sample:", ru: "Топ роликов замера:" },
  "trends.drill.lead":     { en: "Leading videos by traffic at the selected moment:", ru: "Лидирующие видео по трафику в выбранный момент времени:" },
  "trends.drill.views":    { en: "views", ru: "просм." },
  "trends.drill.rising":   { en: "Rising now (views/h)", ru: "На подъёме (просм./ч)" },
  "trends.drill.perhour":  { en: "h", ru: "ч" },
  "trends.drill.hint":     { en: "Click another point on the chart to view videos of a different interval.", ru: "Кликните другую точку на графике, чтобы посмотреть ролики другого интервала." },
  "trends.drill.empty.live":{ en: "No videos for this interval yet. Click another point or wait for new analyses.", ru: "Для этого интервала пока нет роликов. Кликните другую точку или дождитесь новых анализов." },
  "trends.drill.empty.demo":{ en: "Click any interval on the chart to the left to load video analytics.", ru: "Кликните на любой интервал графика слева для выгрузки аналитики по роликам." },
  // Региональная фича
  "trends.region.label":   { en: "Region:", ru: "Регион:" },
  "trends.region.world":   { en: "Whole world", ru: "Весь мир" },
  "trends.region.cap":     { en: "Up to 5 countries to compare — for token holders", ru: "До 5 стран для сравнения — держателям токена" },
  "trends.region.locked.title": { en: "Region selection is a token feature", ru: "Выбор региона — фича за токены" },
  "trends.region.locked.desc":  { en: "Hold PJQ tokens to unlock per-country trends. The global view stays free.", ru: "Регионы доступны держателям PJQ-токенов. Мировая Витрина — бесплатно." },
  "trends.live.locked.title": { en: "Our data — token-gated", ru: "«Наши данные» — за токены" },
  "trends.live.locked.desc":  { en: "The real reception cut — what audiences actually watch, back and contest — is open to PJQ-token holders. No token on your balance, no view. The Showcase (public YouTube) stays free.", ru: "Реальный срез приёма — что аудитория правда смотрит, поддерживает и оспаривает — открыт держателям PJQ-токенов. Нет токена на балансе — нет просмотра. Витрина (публичный YouTube) остаётся бесплатной." },
  "trends.region.note.live":    { en: "Per-country breakdown refreshes hourly like the global view — but shows what the global chart can't.", ru: "Страновая разбивка обновляется ежечасно, как и мировая Витрина — но показывает то, чего нет в общем чарте." },
  "trends.region.add":     { en: "Add country", ru: "Добавить страну" },
  "trends.region.search":  { en: "Search country…", ru: "Поиск страны…" },
  "trends.region.done":    { en: "Done", ru: "Готово" },
  "trends.region.reset":   { en: "Reset to world", ru: "Сбросить на мир" },
  "trends.hour.label":     { en: "Hour:", ru: "Час:" },
  // Категории YouTube (RU-лейблы; EN = английский ключ как есть)
  "trends.cat.Music":                 { en: "Music",                ru: "Музыка" },
  "trends.cat.News & Politics":       { en: "News & Politics",      ru: "Новости & Политика" },
  "trends.cat.Gaming":                { en: "Gaming",               ru: "Игры" },
  "trends.cat.Education":             { en: "Education",            ru: "Образование" },
  "trends.cat.Entertainment":         { en: "Entertainment",        ru: "Развлечения" },
  "trends.cat.People & Blogs":        { en: "People & Blogs",       ru: "Люди & Блоги" },
  "trends.cat.Science & Technology":  { en: "Science & Technology", ru: "Наука & Технологии" },
  "trends.cat.Comedy":                { en: "Comedy",               ru: "Комедия" },
  "trends.cat.Sports":                { en: "Sports",               ru: "Спорт" },
  "trends.cat.Howto & Style":         { en: "Howto & Style",        ru: "Хобби & Стиль" },
  "trends.cat.Film & Animation":      { en: "Film & Animation",     ru: "Фильмы & Анимация" },
  "trends.cat.Travel & Events":       { en: "Travel & Events",      ru: "Путешествия" },
  "trends.cat.Autos & Vehicles":      { en: "Autos & Vehicles",     ru: "Авто & Транспорт" },
  "trends.cat.Pets & Animals":        { en: "Pets & Animals",       ru: "Животные" },
  "trends.cat.Nonprofits & Activism": { en: "Nonprofits & Activism", ru: "Активизм & НКО" },

  // ── Header status ─────────────────────────────────────────────────────────
  "header.status":           { en: "STATUS: ACTIVE SENSORS",       ru: "СТАТУС: ДАТЧИКИ АКТИВНЫ" },
  "header.samples":          { en: "ACCUMULATED SAMPLES: 3,420 VERDICTS", ru: "НАКОПЛЕННЫЕ ОБРАЗЦЫ: 3,420 ВЕРДИКТОВ" },
  "header.secured":          { en: "Secured by PJQ Node",          ru: "Защищено нодой PJQ" },

  // ── Landing hero ──────────────────────────────────────────────────────────
  "landing.hero.tag": {
    en: "SEISMOGRAPH OF PUBLIC RECEPTION OF MEDIA AGENDA",
    ru: "СЕЙСМОГРАФ ОБЩЕСТВЕННОГО ПРИЁМА МЕДИА-ПОВЕСТКИ",
    es: "SISMÓGRAFO DE LA RECEPCIÓN PÚBLICA DE LA AGENDA MEDIÁTICA",
    pt: "SISMÓGRAFO DA RECEPÇÃO PÚBLICA DA AGENDA MIDIÁTICA",
    hi: "मीडिया एजेंडा की सार्वजनिक प्रतिक्रिया का सिस्मोग्राफ",
  },
  "landing.hero.title.line1": { en: "The honesty metric",     ru: "Метрика искренности", es: "La métrica de honestidad", pt: "A métrica de honestidade", hi: "जनमत की" },
  "landing.hero.title.line2": { en: "of public opinion",      ru: "общественного мнения", es: "de la opinión pública", pt: "da opinião pública", hi: "ईमानदारी मीट्रिक" },
  "landing.hero.subtitle": {
    en: "Likes and views show only loudness. PJQ measures the direction of the shock. We analyze YouTube comments to show how an audience truly received a video — separating substantive debate from fan-noise and bot farms.",
    ru: "Обычные лайки и просмотры показывают только громкость. PJQ измеряет направление толчка. Мы анализируем комментарии под YouTube-видео и показываем, как аудитория реально приняла ролик, — отделяя аргументированную дискуссию от фанатского эха и бот-ферм.",
    es: "Los likes y las vistas solo muestran el volumen. PJQ mide la dirección del impacto. Analizamos los comentarios de YouTube para mostrar cómo una audiencia recibió realmente un vídeo, separando el debate sustancial del ruido de fans y las granjas de bots.",
    pt: "Curtidas e visualizações mostram apenas o volume. O PJQ mede a direção do impacto. Analisamos os comentários do YouTube para mostrar como uma audiência realmente recebeu um vídeo, separando o debate substancial do ruído de fãs e das fazendas de bots.",
    hi: "लाइक और व्यू केवल शोर दिखाते हैं। PJQ झटके की दिशा मापता है। हम YouTube टिप्पणियों का विश्लेषण करते हैं ताकि दिखा सकें कि दर्शकों ने वीडियो को वास्तव में कैसे लिया — सार्थक बहस को फैन-शोर और बॉट फार्म से अलग करते हुए।",
  },
  "landing.hero.cta.primary":   { en: "Start the seismograph",       ru: "Запустить Сейсмограф", es: "Iniciar el sismógrafo", pt: "Iniciar o sismógrafo", hi: "सिस्मोग्राफ शुरू करें" },
  "landing.hero.cta.secondary": { en: "How we measure opinion", ru: "Как мы измеряем мнение", es: "Cómo medimos la opinión", pt: "Como medimos a opinião", hi: "हम राय कैसे मापते हैं" },

  // SEO-секция «Что такое PJQ» + FAQ внизу лендинга: видимый поисковый текст
  // (анализ комментариев YouTube / настроение аудитории) + FAQPage rich snippet.
  // en+ru заданы, es/pt/hi откатываются на en (см. t() fallback).
  "landing.faq.heading": { en: "What is PJQ?", ru: "Что такое PJQ?" },
  "landing.faq.intro": {
    en: "PJQ (Public Judgment Quotient) is a tool to analyze YouTube comments and measure real audience sentiment. Paste a video link and PJQ classifies every comment into 7 stances, scores net mood and controversy, and filters out bots, hype and spam — so you see how an audience truly received a video, not just likes and views.",
    ru: "PJQ (Public Judgment Quotient) — инструмент для анализа комментариев YouTube и измерения реального настроения аудитории. Вставьте ссылку на видео, и PJQ относит каждый комментарий к одной из 7 позиций, считает чистое настроение и спорность и отсеивает ботов, хайп и спам — вы видите, как аудитория реально приняла ролик, а не только лайки и просмотры.",
  },
  "landing.faq.q1": { en: "How do I analyze a YouTube video's comments?", ru: "Как проанализировать комментарии под YouTube-видео?" },
  "landing.faq.a1": {
    en: "Paste the YouTube video URL into PJQ and start the analysis. PJQ samples the comments, classifies each one, and returns a verdict with the audience's net mood, a controversy score and example quotes.",
    ru: "Вставьте ссылку на YouTube-видео в PJQ и запустите анализ. PJQ сэмплирует комментарии, классифицирует каждый и выдаёт вердикт: чистое настроение аудитории, индекс спорности и примеры реплик.",
  },
  "landing.faq.q2": { en: "Can PJQ detect bots, spam and fake hype?", ru: "Умеет ли PJQ отличать ботов, спам и накрученный хайп?" },
  "landing.faq.a2": {
    en: "Yes. PJQ separates substantive opinion from parasitic noise — bot farms, copy-paste spam and fan-hype are classified apart and excluded from the mood and support scores.",
    ru: "Да. PJQ отделяет содержательное мнение от паразитного шума — бот-фермы, копипаст-спам и фанатский хайп классифицируются отдельно и не влияют на оценки настроения и поддержки.",
  },
  "landing.faq.q3": { en: "Is it free to try?", ru: "Можно попробовать бесплатно?" },
  "landing.faq.a3": {
    en: "Yes — new accounts get a free first analysis. After that you top up with crypto and pay per analysis; the public Audience Trends dashboard is free to browse.",
    ru: "Да — новым аккаунтам даётся бесплатный первый анализ. Дальше пополняете баланс криптой и платите за анализ; публичный дашборд Трендов Аудитории смотреть бесплатно.",
  },

  // ── Landing stats — живые метрики из /api/v1/stats ────────────────────────
  "landing.stats.videos.label":    { en: "Videos analyzed",       ru: "Видео проанализировано", es: "Vídeos analizados", pt: "Vídeos analisados", hi: "विश्लेषित वीडियो" },
  "landing.stats.videos.subtitle": { en: "Unique sources",        ru: "Уникальных источников", es: "Fuentes únicas", pt: "Fontes únicas", hi: "अद्वितीय स्रोत" },
  "landing.stats.verdicts.label":  { en: "Verdicts captured",     ru: "Срезов снято", es: "Veredictos capturados", pt: "Veredictos capturados", hi: "लिए गए फैसले" },
  "landing.stats.verdicts.subtitle": { en: "Incl. re-samples",    ru: "Включая повторные", es: "Incl. remuestreos", pt: "Incl. reamostragens", hi: "पुनः-नमूने सहित" },
  "landing.stats.domains.label":   { en: "Domains covered",       ru: "Покрытых доменов", es: "Dominios cubiertos", pt: "Domínios cobertos", hi: "कवर किए डोमेन" },
  "landing.stats.domains.subtitle":{ en: "Out of 11 fixed",       ru: "Из 11 в рубрикаторе", es: "De 11 fijos", pt: "De 11 fixos", hi: "11 निश्चित में से" },
  "landing.stats.avg.label":       { en: "Avg sample size",       ru: "Средняя выборка", es: "Tamaño medio de muestra", pt: "Tamanho médio da amostra", hi: "औसत नमूना आकार" },
  "landing.stats.avg.subtitle":    { en: "Comments per verdict",  ru: "Комментариев на срез", es: "Comentarios por veredicto", pt: "Comentários por veredicto", hi: "प्रति फैसला टिप्पणियाँ" },
  "landing.stats.placeholder":     { en: "—",                     ru: "—", es: "—", pt: "—", hi: "—" },
  "landing.stats.empty.note":      { en: "Stats appear after the first verdicts ship.", ru: "Появятся после первых вердиктов.", es: "Las estadísticas aparecen tras los primeros veredictos.", pt: "As estatísticas aparecem após os primeiros veredictos.", hi: "पहले फैसलों के बाद आँकड़े दिखेंगे।" },

  // ── Landing problem section ───────────────────────────────────────────────
  "landing.problem.tag":     { en: "Analytical honesty",       ru: "Аналитическая честность", es: "Honestidad analítica", pt: "Honestidade analítica", hi: "विश्लेषणात्मक ईमानदारी" },
  "landing.problem.title":   { en: "What PJQ actually measures", ru: "Что именно измеряет PJQ", es: "Qué mide exactamente PJQ", pt: "O que o PJQ realmente mede", hi: "PJQ वास्तव में क्या मापता है" },
  "landing.problem.body": {
    en: "PJQ reads the comments under a video and assigns each one to exactly one of seven stances: substantive support, disagreement, neutral remark, off-topic, fan praise, inorganic activity and 'own agenda'. Mood and support scores are computed only from substantive opinions — praise without an argument, spam and self-promotion are kept as separate counters and never inflate the score. The result is a read on how the audience received the material on the merits, not on how loud the noise around it was.",
    ru: "PJQ читает комментарии под видео и относит каждый ровно к одной из семи позиций: поддержка по сути, несогласие, нейтральная реплика, оффтоп, фанатский восторг, неорганика и «своя повестка». Индексы настроения и поддержки считаются только по содержательным мнениям — восторг без аргумента, спам и самопиар идут отдельными счётчиками и не раздувают оценку. На выходе — то, как аудитория приняла материал по существу, а не то, насколько громко вокруг него шумели.",
    es: "PJQ lee los comentarios bajo un video y asigna cada uno a exactamente una de siete posturas: apoyo sustancial, desacuerdo, comentario neutral, fuera de tema, elogio de fans, actividad inorgánica y 'agenda propia'. Los índices de ánimo y apoyo se calculan solo a partir de opiniones sustanciales: el elogio sin argumento, el spam y la autopromoción se cuentan aparte y nunca inflan la puntuación. El resultado: cómo recibió la audiencia el material en el fondo, no cuánto ruido hubo alrededor.",
    pt: "O PJQ lê os comentários sob um vídeo e atribui cada um a exatamente uma de sete posturas: apoio substancial, discordância, observação neutra, fora do tema, elogio de fãs, atividade inorgânica e 'agenda própria'. Os índices de humor e apoio são calculados apenas a partir de opiniões substanciais — elogio sem argumento, spam e autopromoção ficam em contadores separados e nunca inflam a pontuação. O resultado: como o público recebeu o material no mérito, e não o quão alto foi o barulho ao redor.",
    hi: "PJQ वीडियो के नीचे की टिप्पणियाँ पढ़ता है और हर एक को सात में से ठीक एक स्थिति में रखता है: सारगर्भित समर्थन, असहमति, तटस्थ टिप्पणी, विषय से बाहर, फैन-प्रशंसा, अनॉर्गेनिक गतिविधि और 'अपना एजेंडा'। मूड और समर्थन के सूचकांक केवल सारगर्भित रायों से गिने जाते हैं — बिना तर्क की प्रशंसा, स्पैम और आत्म-प्रचार अलग काउंटरों में रहते हैं और स्कोर को कभी नहीं बढ़ाते। नतीजा: दर्शकों ने सामग्री को सार में कैसे लिया, न कि उसके चारों ओर कितना शोर था।",
  },
  "landing.problem.table.col.criterion": { en: "Question to the data",   ru: "Вопрос к данным", es: "Pregunta a los datos", pt: "Pergunta aos dados", hi: "डेटा से सवाल" },
  "landing.problem.table.col.pjq":       { en: "How PJQ answers",        ru: "Как отвечает PJQ", es: "Cómo responde PJQ", pt: "Como o PJQ responde", hi: "PJQ कैसे जवाब देता है" },
  "landing.problem.table.r1.q":          { en: "Is 'I agree' separated from 'I love the author'?", ru: "«Согласен» отделено от «Обожаю автора»?", es: "¿'Estoy de acuerdo' se separa de 'amo al autor'?", pt: "'Concordo' é separado de 'amo o autor'?", hi: "'सहमत हूँ' और 'लेखक पसंद है' अलग हैं?" },
  "landing.problem.table.r1.c":          { en: "Yes — substantive support (SUP) and praise without an argument (THIN) are counted separately", ru: "Да — поддержка по сути (SUP) и восторг без аргумента (THIN) считаются раздельно", es: "Sí — el apoyo sustancial (SUP) y el elogio sin argumento (THIN) se cuentan por separado", pt: "Sim — apoio substancial (SUP) e elogio sem argumento (THIN) são contados separadamente", hi: "हाँ — सारगर्भित समर्थन (SUP) और बिना तर्क की प्रशंसा (THIN) अलग गिने जाते हैं" },
  "landing.problem.table.r2.q":          { en: "Are bots and inorganic activity visible?", ru: "Видны ли боты и накрутки?", es: "¿Se ven los bots y la actividad inorgánica?", pt: "Bots e atividade inorgânica são visíveis?", hi: "बॉट और अनॉर्गेनिक गतिविधि दिखती है?" },
  "landing.problem.table.r2.c":          { en: "Yes — inorganic activity gets its own SUS cluster and stays out of the opinion scores", ru: "Да — неорганика выделена в собственный кластер SUS и не входит в индексы мнения", es: "Sí — la actividad inorgánica tiene su propio clúster SUS y queda fuera de los índices de opinión", pt: "Sim — a atividade inorgânica tem seu próprio cluster SUS e fica fora dos índices de opinião", hi: "हाँ — अनॉर्गेनिक गतिविधि का अपना SUS क्लस्टर है और वह राय-सूचकांकों से बाहर रहती है" },
  "landing.problem.table.r3.q":          { en: "What about comments pushing their own agenda?", ru: "Что с комментариями «со своей повесткой»?", es: "¿Qué pasa con los comentarios con 'agenda propia'?", pt: "E os comentários com 'agenda própria'?", hi: "'अपने एजेंडे' वाली टिप्पणियों का क्या?" },
  "landing.problem.table.r3.c":          { en: "Crypto-promo, self-promotion and link-dropping are split into AGN — a separate counter", ru: "Крипто-промо, самопиар и ссылки вынесены в AGN — отдельный счётчик", es: "Cripto-promo, autopromoción y enlaces van a AGN — un contador aparte", pt: "Cripto-promo, autopromoção e links vão para AGN — um contador à parte", hi: "क्रिप्टो-प्रचार, आत्म-प्रचार और लिंक AGN में जाते हैं — अलग काउंटर" },
  "landing.problem.table.r4.q":          { en: "Does noise affect the support score?", ru: "Влияет ли шум на оценку поддержки?", es: "¿El ruido afecta la puntuación de apoyo?", pt: "O ruído afeta a pontuação de apoio?", hi: "क्या शोर समर्थन स्कोर पर असर डालता है?" },
  "landing.problem.table.r4.c":          { en: "No — THIN/OFF/SUS/AGN are not part of the Mood-Net formula", ru: "Нет — THIN/OFF/SUS/AGN не входят в формулу Mood-Net", es: "No — THIN/OFF/SUS/AGN no entran en la fórmula Mood-Net", pt: "Não — THIN/OFF/SUS/AGN não entram na fórmula Mood-Net", hi: "नहीं — THIN/OFF/SUS/AGN Mood-Net फ़ॉर्मूले में नहीं हैं" },
  "landing.problem.table.r5.q":          { en: "Can topics be compared across the media field?", ru: "Можно ли сравнивать темы по всей медиа-среде?", es: "¿Se pueden comparar temas en todo el campo mediático?", pt: "Dá para comparar temas em todo o campo midiático?", hi: "क्या पूरे मीडिया क्षेत्र में विषयों की तुलना हो सकती है?" },
  "landing.problem.table.r5.c":          { en: "Yes — 11 fixed domains, one rubric across all topics", ru: "Да — 11 фиксированных доменов, единая рубрика для всех тем", es: "Sí — 11 dominios fijos, una sola rúbrica para todos los temas", pt: "Sim — 11 domínios fixos, uma única rubrica para todos os temas", hi: "हाँ — 11 निश्चित डोमेन, सभी विषयों के लिए एक रूब्रिक" },
  "landing.problem.table.r6.q":          { en: "Is raw user data stored?",  ru: "Хранятся ли сырые данные пользователей?", es: "¿Se almacenan datos brutos de usuarios?", pt: "Dados brutos de usuários são armazenados?", hi: "क्या उपयोगकर्ता का कच्चा डेटा संग्रहित होता है?" },
  "landing.problem.table.r6.c":          { en: "No — de-identified aggregates only, no user dossiers", ru: "Нет — только обезличенные агрегаты, без досье на пользователей", es: "No — solo agregados anonimizados, sin expedientes de usuarios", pt: "Não — apenas agregados anonimizados, sem dossiês de usuários", hi: "नहीं — केवल अनाम समुच्चय, उपयोगकर्ता डोज़ियर नहीं" },

  // ── Landing 7 categories block ────────────────────────────────────────────
  "landing.cats.tag":   { en: "Anatomy of opinion",                  ru: "Анатомия мнений", es: "Anatomía de la opinión", pt: "Anatomia da opinião", hi: "राय की शारीरिकी" },
  "landing.cats.title": { en: "Seven layers of audience resonance",  ru: "Семь слоев резонанса аудитории", es: "Siete capas de resonancia de la audiencia", pt: "Sete camadas de ressonância do público", hi: "दर्शक प्रतिध्वनि की सात परतें" },
  "landing.cats.body":  {
    en: "We strictly assign each comment to exactly ONE of the seven categories. The consensus index (Mood-Net) is recalculated only from substantive opinions.",
    ru: "Мы жестко разбираем каждый отзыв только на ОДНУ из семи уникальных категорий. Индекс согласия (Mood-Net) пересчитывается строго по содержательным мнениям.",
    es: "Asignamos estrictamente cada comentario a UNA sola de las siete categorías. El índice de consenso (Mood-Net) se recalcula solo a partir de opiniones sustanciales.",
    pt: "Atribuímos rigorosamente cada comentário a apenas UMA das sete categorias. O índice de consenso (Mood-Net) é recalculado apenas a partir de opiniões substanciais.",
    hi: "हम हर टिप्पणी को सात श्रेणियों में से ठीक एक में सख्ती से रखते हैं। सहमति सूचकांक (Mood-Net) केवल सार्थक रायों से पुनर्गणित होता है।",
  },
  "landing.cats.opinion.title": { en: "AFFECT THE PURE CONSENSUS INDEX (Opinion Pool)", ru: "ВЛИЯЮТ НА ЧИСТЫЙ ИНДЕКС СОГЛАСИЯ (Opinion Pool)", es: "AFECTAN EL ÍNDICE PURO DE CONSENSO (Opinion Pool)", pt: "AFETAM O ÍNDICE PURO DE CONSENSO (Opinion Pool)", hi: "शुद्ध सहमति सूचकांक को प्रभावित करते हैं (Opinion Pool)" },
  "landing.cats.opinion.body":  {
    en: "These categories form the core of the discussion. Only here viewers engage with the author's claims on the merits.",
    ru: "Эти категории формируют ядро дискуссии. Только здесь зрители взаимодействуют с тезисами автора по существу.",
    es: "Estas categorías forman el núcleo de la discusión. Solo aquí los espectadores se enfrentan a los argumentos del autor sobre el fondo.",
    pt: "Estas categorias formam o núcleo da discussão. Só aqui os espectadores se engajam com os argumentos do autor pelo mérito.",
    hi: "ये श्रेणियाँ चर्चा का मूल बनाती हैं। केवल यहीं दर्शक लेखक के तर्कों से सार के आधार पर जुड़ते हैं।",
  },
  "landing.cats.noise.title": { en: "EXCLUDED FROM THE FORMULA (separate counters)", ru: "ИСКЛЮЧАЮТСЯ ИЗ РАСЧЕТА (Раздельные счетчики)", es: "EXCLUIDAS DE LA FÓRMULA (contadores aparte)", pt: "EXCLUÍDAS DA FÓRMULA (contadores à parte)", hi: "फ़ॉर्मूले से बाहर (अलग काउंटर)" },
  "landing.cats.noise.body":  {
    en: "Noise, fan adoration, spam raids. These comments boost engagement but dilute quality.",
    ru: "Шум, фан-обожание и спам-рейды. Наличие этих комментариев повышает вовлечение, но размывает качество.",
    es: "Ruido, adoración de fans, oleadas de spam. Estos comentarios elevan la interacción pero diluyen la calidad.",
    pt: "Ruído, adoração de fãs, ataques de spam. Esses comentários aumentam o engajamento mas diluem a qualidade.",
    hi: "शोर, फैन-प्रशंसा, स्पैम हमले। ये टिप्पणियाँ जुड़ाव बढ़ाती हैं पर गुणवत्ता घटाती हैं।",
  },

  // ── Landing cases ─────────────────────────────────────────────────────────
  "landing.cases.tag":   { en: "Practical pilots",          ru: "Практические Пилоты", es: "Pilotos prácticos", pt: "Pilotos práticos", hi: "व्यावहारिक पायलट" },
  "landing.cases.title": { en: "Top featured slices",       ru: "Главные срезы недели", es: "Cortes destacados", pt: "Recortes em destaque", hi: "शीर्ष चुनिंदा स्लाइस" },
  "landing.cases.body": {
    en: "Auto-curated by the open formula (see docs/FEATURED.md): log10(n) x signal-purity x freshness x informativeness, then diversified by domain. Click any to inspect in the Seismograph.",
    ru: "Подобраны автоматически по открытой формуле (см. docs/FEATURED.md): log10(n) x чистота-сигнала x свежесть x информативность, с диверсификацией по доменам. Клик — открывает в Сейсмографе.",
    es: "Curados automáticamente por la fórmula abierta (ver docs/FEATURED.md): log10(n) x pureza-de-señal x frescura x informatividad, luego diversificados por dominio. Haz clic para inspeccionar en el Sismógrafo.",
    pt: "Curados automaticamente pela fórmula aberta (ver docs/FEATURED.md): log10(n) x pureza-do-sinal x frescor x informatividade, depois diversificados por domínio. Clique para inspecionar no Sismógrafo.",
    hi: "खुले फ़ॉर्मूले से स्वतः चुने गए (docs/FEATURED.md देखें): log10(n) x सिग्नल-शुद्धता x ताज़गी x सूचनात्मकता, फिर डोमेन के अनुसार विविध। सिस्मोग्राफ में देखने के लिए क्लिक करें।",
  },
  "landing.cases.empty":  { en: "First featured slices will appear after the first verdicts.", ru: "Первые срезы появятся после старта вердиктов.", es: "Los primeros cortes destacados aparecerán tras los primeros veredictos.", pt: "Os primeiros recortes em destaque aparecerão após os primeiros veredictos.", hi: "पहले फैसलों के बाद पहले चुनिंदा स्लाइस दिखेंगे।" },
  "landing.cases.featured_badge": { en: "auto-featured",   ru: "auto-featured", es: "auto-destacado", pt: "auto-destacado", hi: "स्वतः-चयनित" },
  "landing.cases.0.title":  { en: "Expert-fringe, political economy", ru: "Эксперт-фриндж, политэконом", es: "Nicho experto, economía política", pt: "Nicho expert, economia política", hi: "विशेषज्ञ-निशा, राजनीतिक अर्थशास्त्र" },
  "landing.cases.0.sub":    { en: "Small but extremely expert audience with heated debate.", ru: "Маленькая, но крайне экспертная аудитория с жаркими дебатами.", es: "Audiencia pequeña pero muy experta con debate acalorado.", pt: "Público pequeno mas muito especializado, com debate acalorado.", hi: "छोटा पर अत्यंत विशेषज्ञ दर्शक, तीखी बहस के साथ।" },
  "landing.cases.0.badge":  { en: "Channel focused on substance",    ru: "Канал с фокусом в суть", es: "Canal centrado en el fondo", pt: "Canal focado no conteúdo", hi: "सार पर केंद्रित चैनल" },
  "landing.cases.1.title":  { en: "Mainstream business interview",   ru: "Mainstream бизнес-интервью", es: "Entrevista de negocios mainstream", pt: "Entrevista de negócios mainstream", hi: "मुख्यधारा बिज़नेस इंटरव्यू" },
  "landing.cases.1.sub":    { en: "Large show with high fan-noise and spam bots.", ru: "Большое шоу с высоким уровнем фанатского шума и спам-ботов.", es: "Programa grande con mucho ruido de fans y bots de spam.", pt: "Programa grande com muito ruído de fãs e bots de spam.", hi: "बड़ा शो, उच्च फैन-शोर और स्पैम बॉट्स के साथ।" },
  "landing.cases.1.badge":  { en: "Noisy parasocial giant",          ru: "Шумный парасоциальный гигант", es: "Gigante parasocial ruidoso", pt: "Gigante parassocial barulhento", hi: "शोरगुल वाला पैरासोशल दिग्गज" },
  "landing.cases.2.title":  { en: "Neuro-education by Dr. Ro",       ru: "Нейропросвещение д-ра Ро", es: "Neuroeducación del Dr. Ro", pt: "Neuroeducação do Dr. Ro", hi: "डॉ. रो का न्यूरो-शिक्षण" },
  "landing.cases.2.sub":    { en: "Audience revolted against the content (clickbait critique). Author is blind.", ru: "Аудитория восстала против контента (критика кликбейта). Автор слеп.", es: "La audiencia se rebeló contra el contenido (crítica al clickbait). El autor está ciego.", pt: "O público se revoltou contra o conteúdo (crítica ao clickbait). O autor está cego.", hi: "दर्शक सामग्री के खिलाफ़ हो गए (क्लिकबेट की आलोचना)। लेखक अनजान है।" },
  "landing.cases.2.badge":  { en: "Hidden perception crisis",        ru: "Скрытый кризис восприятия", es: "Crisis de percepción oculta", pt: "Crise de percepção oculta", hi: "छिपा हुआ धारणा संकट" },
  "landing.cases.case_study": { en: "CASE STUDY",                    ru: "CASE STUDY", es: "CASO DE ESTUDIO", pt: "ESTUDO DE CASO", hi: "केस स्टडी" },
  "landing.cases.domain":     { en: "Domain:",                       ru: "Домен:", es: "Dominio:", pt: "Domínio:", hi: "डोमेन:" },
  "landing.cases.mood":       { en: "Pure Mood-Net:",                ru: "Чистый Mood-Net:", es: "Mood-Net puro:", pt: "Mood-Net puro:", hi: "शुद्ध Mood-Net:" },
  "landing.cases.profile":    { en: "Profile:",                      ru: "Профиль:", es: "Perfil:", pt: "Perfil:", hi: "प्रोफ़ाइल:" },
  "landing.cases.explore":    { en: "Inspect resonance",             ru: "Исследовать резонанс", es: "Inspeccionar la resonancia", pt: "Inspecionar a ressonância", hi: "प्रतिध्वनि जाँचें" },
  "landing.cases.noise":      { en: "Noise",                         ru: "Шум", es: "Ruido", pt: "Ruído", hi: "शोर" },

  "landing.outro": {
    en: "PJQ does not keep your personal dossiers. We don't track people. Our only job is to extract a distilled verdict of reception from the chaos of the media stream.",
    ru: "«PJQ не хранит ваши персональные досье. Мы не отслеживаем людей. Наша единственная задача — извлечь дистиллированный вердикт принятия из хаоса медиа-потока.»",
    es: "PJQ no guarda dossiers personales sobre ti. No rastreamos personas. Nuestra única tarea es extraer un veredicto destilado de recepción del caos del flujo mediático.",
    pt: "O PJQ não guarda dossiês pessoais sobre você. Não rastreamos pessoas. Nossa única tarefa é extrair um veredicto destilado de recepção do caos do fluxo midiático.",
    hi: "PJQ आपके निजी डोज़ियर नहीं रखता। हम लोगों को ट्रैक नहीं करते। हमारा एकमात्र काम मीडिया-धारा की अराजकता से प्रतिक्रिया का आसुत फैसला निकालना है।",
  },

  // ── Founding Backers (Фаза 2) ─────────────────────────────────────────────
  "backers.tag":      { en: "Founding Backers", ru: "Ранние сторонники" },
  "backers.title":    { en: "For those in from day one", ru: "Для тех, кто с нами с первого дня" },
  "backers.subtitle": {
    en: "PJQ is built in the open, and the project remembers its first people. Founding Backer status is attached automatically to accounts that put the platform to real use in the early days — no application needed.",
    ru: "PJQ строится в открытую, и проект помнит своих первых. Статус Founding Backer закрепляется автоматически за аккаунтами, которые всерьёз пользуются платформой на раннем этапе, — без заявок.",
  },
  "backers.perk.bonus.title": { en: "+20% bonus tokens", ru: "+20% бонус-токенов" },
  "backers.perk.bonus.body":  { en: "A backer's top-ups get 20% extra PJQ tokens on top — our thank-you for the early trust.", ru: "Пополнения сторонника прирастают на 20% PJQ-токенов сверху — наша благодарность за раннее доверие." },
  "backers.perk.early.title": { en: "Early access", ru: "Ранний доступ" },
  "backers.perk.early.body":  { en: "First in line for new sources (Reddit, Telegram, News) and features as they land.", ru: "Первыми получаете новые источники (Reddit, Telegram, News) и фичи по мере выхода." },
  "backers.perk.wall.title":  { en: "A spot on the wall", ru: "Место на стене" },
  "backers.perk.wall.body":   { en: "Show your name on the supporters wall — fully opt-in, you choose the handle and link. We never expose wallets.", ru: "Покажи имя на стене сторонников — строго по желанию, ты сам выбираешь ник и ссылку. Кошельки мы не светим." },
  "backers.wall.title":       { en: "Supporters wall", ru: "Стена сторонников" },
  "backers.wall.count":       { en: "{n} founding backers", ru: "{n} сторонников" },
  "backers.wall.empty_count": { en: "be the first", ru: "стань первым" },
  "backers.wall.empty":       { en: "No backers on the wall yet — this is where early supporters who opt in will show up.", ru: "Пока на стене никого — здесь появятся ранние сторонники, которые включат показ." },
  "backers.cta.become":       { en: "Become a Founding Backer", ru: "Стать сторонником" },
  "backers.cta.community":    { en: "Join the community", ru: "Вступить в сообщество" },
  "backers.disclaimer": {
    en: "Founding Backer is a product perk, not a security or equity. PJQ tokens are prepaid usage credits, not an investment instrument.",
    ru: "Статус сторонника — продуктовая привилегия, не ценная бумага и не доля. PJQ-токены это предоплаченные кредиты использования, а не инвестиционный инструмент.",
  },
  // Кабинет — opt-in контрол сторонника
  "cabinet.backer.title":     { en: "Founding Backer", ru: "Ранний сторонник" },
  "cabinet.backer.since":     { en: "Backer since {d}", ru: "Сторонник с {d}" },
  "cabinet.backer.show":      { en: "Show me on the supporters wall", ru: "Показывать меня на стене сторонников" },
  "cabinet.backer.name":      { en: "Display name", ru: "Отображаемое имя" },
  "cabinet.backer.name_ph":   { en: "e.g. Neon Nomad", ru: "напр. Neon Nomad" },
  "cabinet.backer.link":      { en: "Link (optional)", ru: "Ссылка (необязательно)" },
  "cabinet.backer.link_ph":   { en: "x.com/yourhandle", ru: "x.com/твой-ник" },
  "cabinet.backer.save":      { en: "Save", ru: "Сохранить" },
  "cabinet.backer.saved":     { en: "Saved", ru: "Сохранено" },
  "cabinet.backer.hint":      { en: "Opt-in only. Leave the name empty to stay anonymous (you still count toward the total).", ru: "Только по желанию. Оставь имя пустым, чтобы остаться анонимным (в общем счётчике ты всё равно учитываешься)." },

  // ── Categories — labels & long descriptions ───────────────────────────────
  "cat.SUP.short":  { en: "Support",            ru: "Поддержка по сути" },
  "cat.SUP.full":   { en: "Support",            ru: "Поддержка по сути (Support)" },
  "cat.SUP.desc.short": { en: "Agreement with the author's thesis, scientific or argued defense of the position.", ru: "Согласие с тезисом автора, научная или аргументированная защита позиции." },
  "cat.SUP.desc.long":  { en: "Agreement with the content's claims, intellectual backing of the author, factual defense against counter-narratives.", ru: "Согласие с выдвинутыми тезисами контента, интеллектуальное заступничество за автора, фактологическая защита контр-наративов." },
  "cat.SUP.rules":  { en: "Include when the commenter agrees with the content's logical arguments, develops the author's thought further, or adds confirming sources.", ru: "Включать, если комментатор соглашается с логическими аргументами контента, развивает мысль автора дальше или наводит дополнительные подтверждения." },

  "cat.AGA.short":  { en: "Against",            ru: "Против / Критика" },
  "cat.AGA.full":   { en: "Against / Critical", ru: "Против по сути (Against / Critical)" },
  "cat.AGA.desc.short": { en: "Constructive disagreement, fact-checking, debunking, counter-arguments.", ru: "Конструктивное несогласие, фактчекинг, дебанкинг, контр-аргументы." },
  "cat.AGA.desc.long":  { en: "Disagreement with the message, constructive refutation of the author's claims, fact-checking, debunking false statements, counter-arguments.", ru: "Несогласие с посылом, конструктивное опровержение тезисов автора, фактчекинг, дебанкинг ложных высказываний, контраргументы." },
  "cat.AGA.rules":  { en: "Include if the comment opposes the video's idea, points out factual mistakes at specific timestamps, or proposes alternative arguments.", ru: "Включать, если комментарий направлен против идеи ролика, указывает на фактические ошибки автора на конкретных таймкодах или предлагает альтернативные доводы." },

  "cat.NEU.short":  { en: "Neutral",            ru: "Нейтрально" },
  "cat.NEU.full":   { en: "Neutral",            ru: "Нейтрально (Neutral)" },
  "cat.NEU.desc.short": { en: "Constructive on-topic questions, cautious balanced takes without strong emotion.", ru: "Конструктивные вопросы по теме, осторожные оценки без ярких эмоций." },
  "cat.NEU.desc.long":  { en: "Constructive on-topic questions, cautious assessments with a balanced position, allowances without strong emotion or argument.", ru: "Конструктивные вопросы по теме, осторожные оценки со взвешенной позицией, допущения без явных эмоций или спора." },
  "cat.NEU.rules":  { en: "Include if the commenter stays neutral, asks a clarifying on-topic question, or gives a balanced 'on one hand... on the other'.", ru: "Включать, если комментатор удерживает нейтралитет, задает уточняющий вопрос по существу материала или дает сбалансированное «с одной стороны... с другой»." },

  "cat.THIN.short": { en: "Thin Positive",      ru: "Тонкий позитив" },
  "cat.THIN.full":  { en: "Thin Positive",      ru: "Тонкий позитив (Thin Positive)" },
  "cat.THIN.desc.short": { en: "Emotional cliches ('amazing, super'), emoji likes, respect for the blogger without engaging with the substance.", ru: "Эмоциональные клише «класс, супер», лайки смайликами, уважение к блогеру без обсуждения сути." },
  "cat.THIN.desc.long":  { en: "Substance-free positivity, routine compliments, emojis, likes, channel adoration without engaging with the plot logic.", ru: "Бессодержательный позитив, дежурные комплименты, эмодзи, лайки, обожание канала без обсуждения логики сюжета." },
  "cat.THIN.rules": { en: "Mark any short phrases of praise that don't develop the author's thought or evaluate any claims. EXCLUDED from Mood-Net.", ru: "Определять сюда любые короткие фразы похвалы, которые не содержат в себе развития мысли автора или оценки тезисов. ИСКЛЮЧАЕТСЯ из расчета Mood-Net." },

  "cat.OFF.short":  { en: "Offtopic",           ru: "Не по теме" },
  "cat.OFF.full":   { en: "Offtopic",           ru: "Не по теме (Offtopic)" },
  "cat.OFF.desc.short": { en: "Technical questions about audio, timestamps, clothes or clips, unrelated stories.", ru: "Технические вопросы про звук, таймкоды, одежду или клипы, сторонние рассказы." },
  "cat.OFF.desc.long":  { en: "Discussion of audio quality, editing, author's haircut, unrelated tangents, track timestamps.", ru: "Обсуждение качества звука, монтажа, прически автора, посторонние отвлеченные рассказы, таймкоды треков." },
  "cat.OFF.rules":  { en: "Any remarks not touching the ideological agenda of the content. EXCLUDED from Mood-Net.", ru: "Любые реплики, не затрагивающие идеологическую повестку контента. ИСКЛЮЧАЕТСЯ из расчета Mood-Net." },

  "cat.SUS.short":  { en: "Inorganic",          ru: "Неорганика" },
  "cat.SUS.full":   { en: "Inorganic / Spam",   ru: "Неорганика (Suspicious / Spam)" },
  "cat.SUS.desc.short": { en: "Ad spam, recovery scammers, bot farms, click-farming and engagement-bait.", ru: "Рекламный спам, рекавери-мошенники, бот-фермы, накрутка и engagement-bait." },
  "cat.SUS.desc.long":  { en: "Ad spam, recovery scammers, click-farming, phishing links, bot campaigns, free-airdrop bait.", ru: "Рекламный спам, рекавери-мошенники, накрутка, фишинговые ссылки, бот-кампании, заманивание на бесплатные раздачи." },
  "cat.SUS.rules":  { en: "Obviously artificial activity. Include spam bots in comments. EXCLUDED from Mood-Net.", ru: "Явная искусственная активность. Относить сюда спам-ботов в комментариях. ИСКЛЮЧАЕТСЯ из расчета Mood-Net." },

  "cat.AGN.short":  { en: "Own Agenda",         ru: "Своя повестка" },
  "cat.AGN.full":   { en: "Own Agenda / Self-Promo", ru: "Своя повестка (Own Agenda / Self-Promo)" },
  "cat.AGN.desc.short": { en: "Commenters siphoning traffic to their own product, Telegram channel or crypto platform.", ru: "Комментаторы, уводящие трафик на свой продукт, ТГ-канал или криптоплатформу." },
  "cat.AGN.desc.long":  { en: "Using someone else's platform to promote one's own commercial goals, crypto channels, or to hijack the discussion.", ru: "Использование площадки другого автора для продвижения собственных коммерческих целей, криптоканалов или увода дискуссии." },
  "cat.AGN.rules":  { en: "Comments that may masquerade as on-topic but clearly aim to promote a third-party service or personal account. EXCLUDED from Mood-Net.", ru: "Комментарии, которые могут маскироваться под тему, но преследуют четкую цель прорекламировать стороннюю услугу или личный аккаунт. ИСКЛЮЧАЕТСЯ из расчета Mood-Net." },

  // ── Loading / common ──────────────────────────────────────────────────────
  "loading.initializing": { en: "Initializing PJQ Synoptic Node...", ru: "Инициализация синоптической ноды PJQ...", es: "Inicializando el nodo sinóptico PJQ...", pt: "Inicializando o nó sinóptico PJQ...", hi: "PJQ सिनॉप्टिक नोड शुरू हो रहा है..." },

  // ── 404 / not found ───────────────────────────────────────────────────────
  "notfound.code":  { en: "ERROR 404", ru: "ОШИБКА 404", es: "ERROR 404", pt: "ERRO 404", hi: "त्रुटि 404" },
  "notfound.title": { en: "Signal lost", ru: "Сигнал потерян", es: "Señal perdida", pt: "Sinal perdido", hi: "सिग्नल खो गया" },
  "notfound.desc":  { en: "This route returns no data. The page may have moved or never existed.", ru: "По этому маршруту данных нет. Страница могла переехать или никогда не существовала.", es: "Esta ruta no devuelve datos. La página pudo moverse o nunca existió.", pt: "Esta rota não retorna dados. A página pode ter mudado ou nunca existiu.", hi: "इस मार्ग पर कोई डेटा नहीं है। पृष्ठ स्थानांतरित हो गया होगा या कभी अस्तित्व में नहीं था।" },
  "notfound.home":  { en: "Return to base", ru: "Вернуться на базу", es: "Volver al inicio", pt: "Voltar à base", hi: "बेस पर लौटें" },

  "common.author":       { en: "Author:",          ru: "Автор:" },
  "common.source":       { en: "Source:",          ru: "Источник:" },
  "common.copy":         { en: "Copy",             ru: "Копировать" },
  "common.copied":       { en: "Copied",           ru: "Скопировано" },
  "common.refresh":      { en: "Refresh",          ru: "Обновить" },
  "common.close":        { en: "Close",            ru: "Закрыть" },
  "common.back":         { en: "Back",             ru: "Назад" },
  "common.cancel":       { en: "Cancel",           ru: "Отмена" },
  "common.loading":      { en: "Loading...",       ru: "Загрузка..." },
  "common.confirm":      { en: "Confirm",          ru: "Подтвердить" },
  "common.delete":       { en: "Delete",           ru: "Удалить" },
  "common.expired":      { en: "expired",          ru: "просрочен" },
  "common.credits":      { en: "PJQ tokens",       ru: "PJQ-токенов" },
  "common.credits_short":{ en: "PJQ",              ru: "PJQ" },
  "common.tier":         { en: "Tier",             ru: "Тир" },
  "common.domain":       { en: "Domain",           ru: "Домен" },
  "common.in_formula":   { en: "USED IN MOOD-NET", ru: "УЧИТЫВАЕТСЯ В MOOD-NET" },
  "common.not_in_formula": { en: "EXCLUDED FROM MOOD-NET", ru: "ИГНОРИРУЕТСЯ В MOOD-NET" },

  // ── Brief Summary (Ф8) ────────────────────────────────────────────────────
  "analyzer.summary.button":        { en: "Brief Summary",  ru: "Краткое резюме" },
  "analyzer.summary.title":         { en: "Video brief summary", ru: "Краткое резюме видео" },
  "analyzer.summary.author.heading": { en: "Author's description (YouTube)",
                                       ru: "Описание автора (YouTube)" },
  "analyzer.summary.author.empty":  { en: "(author left description empty)",
                                      ru: "(автор не оставил описания)" },
  "analyzer.summary.author.failed": { en: "Could not fetch original description.",
                                      ru: "Не удалось загрузить оригинальное описание." },
  "analyzer.summary.pjq.heading":   { en: "PJQ thesis pass",
                                      ru: "Тезисное резюме (PJQ)" },
  "analyzer.summary.subtitle":      { en: "auto-generated · local model · no PII",
                                      ru: "автогенерация · локальная модель · без PII" },
  "analyzer.summary.loading":       { en: "Loading...",    ru: "Загрузка..." },
  "analyzer.summary.pending":       { en: "Summary is being generated...",
                                      ru: "Резюме готовится..." },
  "analyzer.summary.error":         { en: "Failed to generate summary.",
                                      ru: "Не удалось сгенерировать резюме." },
  "analyzer.summary.not_found":     { en: "Summary has not been generated for this video yet.",
                                      ru: "Резюме для этого видео ещё не сгенерировано." },
  "analyzer.summary.meta.source":   { en: "source:",       ru: "источник:" },
  "analyzer.summary.meta.lang":     { en: "lang:",         ru: "язык:" },
  "analyzer.summary.meta.model":    { en: "model:",        ru: "модель:" },
  "analyzer.summary.disclaimer":    { en: "Generated from transcript or metadata. Not a substitute for watching.",
                                      ru: "Сгенерировано из транскрипта или метаданных. Не заменяет просмотр." },

  // Rich card (Ф-card)
  "analyzer.card.topics":           { en: "Key topics",        ru: "Ключевые темы" },
  "analyzer.card.author_take":      { en: "Author's angle",    ru: "Угол автора" },
  "analyzer.card.positions":        { en: "Participants' positions", ru: "Позиции участников" },
  "analyzer.card.tone":             { en: "Tone",              ru: "Тон" },
  "analyzer.card.audience":         { en: "Audience",          ru: "Аудитория" },
  "analyzer.card.why":              { en: "Why it splits opinion", ru: "Почему спорно" },
  "analyzer.card.polarization":     { en: "Polarization",      ru: "Поляризация" },

  // ── Footer ────────────────────────────────────────────────────────────────
  "footer.copyright": { en: "© 2026 PJQ. Public Reception Seismograph. All rights reserved.", ru: "© 2026 PJQ. Сейсмограф Общественного Восприятия. Все права защищены.", es: "© 2026 PJQ. Sismógrafo de Recepción Pública. Todos los derechos reservados.", pt: "© 2026 PJQ. Sismógrafo de Recepção Pública. Todos os direitos reservados.", hi: "© 2026 PJQ. सार्वजनिक प्रतिक्रिया सिस्मोग्राफ। सर्वाधिकार सुरक्षित।" },
  "footer.node":    { en: "API Node: active-run-3000", ru: "API-нода: active-run-3000", es: "Nodo API: active-run-3000", pt: "Nó API: active-run-3000", hi: "API नोड: active-run-3000" },
  "footer.secured": { en: "Secured",                   ru: "Защищено", es: "Protegido", pt: "Protegido", hi: "सुरक्षित" },

  "footer.brand.tagline": {
    en: "Seismograph of public reception. We measure not loudness but direction of the shock — separating substantive debate from fan-noise, spam and self-promotion.",
    ru: "Сейсмограф общественного приёма. Измеряем не громкость, а направление толчка — отделяем содержательную дискуссию от фан-шума, спама и самопиара.",
    es: "Sismógrafo de la recepción pública. No medimos el volumen sino la dirección del impacto — separando el debate sustancial del ruido de fans, el spam y la autopromoción.",
    pt: "Sismógrafo da recepção pública. Não medimos o volume, mas a direção do impacto — separando o debate substancial do ruído de fãs, spam e autopromoção.",
    hi: "सार्वजनिक प्रतिक्रिया का सिस्मोग्राफ। हम शोर नहीं, बल्कि झटके की दिशा मापते हैं — सार्थक बहस को फैन-शोर, स्पैम और आत्म-प्रचार से अलग करते हुए।",
  },
  "footer.brand.privacy_note": {
    en: "Privacy by default · no raw comment storage",
    ru: "Приватность по умолчанию · сырые комментарии не хранятся",
    es: "Privacidad por defecto · sin almacenar comentarios en bruto",
    pt: "Privacidade por padrão · sem armazenar comentários brutos",
    hi: "डिफ़ॉल्ट रूप से गोपनीयता · कच्ची टिप्पणियाँ संग्रहित नहीं",
  },

  "footer.col.product": { en: "Product",       ru: "Продукт", es: "Producto", pt: "Produto", hi: "उत्पाद" },
  "footer.col.docs":    { en: "Documentation", ru: "Документация", es: "Documentación", pt: "Documentação", hi: "दस्तावेज़" },
  "footer.col.legal":   { en: "Legal",         ru: "Юридическое", es: "Legal", pt: "Jurídico", hi: "कानूनी" },

  "footer.product.seismograph": { en: "Seismograph", ru: "Сейсмограф", es: "Sismógrafo", pt: "Sismógrafo", hi: "सिस्मोग्राफ" },
  "footer.product.matrix":      { en: "Audience Trends", ru: "Тренды Аудитории", es: "Tendencias", pt: "Tendências", hi: "रुझान" },
  "footer.product.rubric":      { en: "Rubric",      ru: "Рубрика", es: "Rúbrica", pt: "Rubrica", hi: "रूब्रिक" },
  "footer.product.flightlog":   { en: "Flight Log",  ru: "Полётный лист", es: "Bitácora", pt: "Roteiro", hi: "रोडमैप" },
  "footer.product.cabinet":     { en: "Cabinet",     ru: "Кабинет", es: "Panel", pt: "Painel", hi: "कैबिनेट" },

  "footer.docs.user_guide": { en: "User Guide",         ru: "Руководство пользователя", es: "Guía de usuario", pt: "Guia do usuário", hi: "उपयोगकर्ता गाइड" },
  "footer.docs.faq":        { en: "FAQ",                ru: "Частые вопросы", es: "Preguntas frecuentes", pt: "Perguntas frequentes", hi: "सामान्य प्रश्न" },
  "footer.docs.api":        { en: "API & MCP",          ru: "API и MCP", es: "API y MCP", pt: "API e MCP", hi: "API और MCP" },
  "footer.docs.categories": { en: "7 stance categories", ru: "7 категорий позиций", es: "7 categorías de postura", pt: "7 categorias de postura", hi: "7 रुख श्रेणियाँ" },

  "footer.legal.contact":    { en: "Contact",              ru: "Контакты", es: "Contacto", pt: "Contato", hi: "संपर्क" },
  "footer.legal.privacy":    { en: "Privacy Policy",       ru: "Политика приватности", es: "Política de privacidad", pt: "Política de privacidade", hi: "गोपनीयता नीति" },
  "footer.legal.terms":      { en: "Terms of Service",     ru: "Пользовательское соглашение", es: "Términos del servicio", pt: "Termos de serviço", hi: "सेवा की शर्तें" },
  "footer.legal.disclaimer": { en: "Disclaimer",           ru: "Отказ от ответственности", es: "Aviso legal", pt: "Aviso legal", hi: "अस्वीकरण" },
  "footer.legal.cookies":    { en: "Cookie Policy",        ru: "Политика cookie", es: "Política de cookies", pt: "Política de cookies", hi: "कुकी नीति" },

  // ── Flight Log (Полётный лист) ────────────────────────────────────────────
  "flightlog.badge":    { en: "Flight Log", ru: "Полётный лист", es: "Bitácora", pt: "Roteiro", hi: "रोडमैप" },
  "flightlog.title":    { en: "Where we are, where we're heading", ru: "Где мы и куда движемся", es: "Dónde estamos y hacia dónde vamos", pt: "Onde estamos e para onde vamos", hi: "हम कहाँ हैं, कहाँ जा रहे हैं" },
  "flightlog.subtitle": {
    en: "An honest, in-the-open map of PJQ: what's already shipped, what's in flight right now, what's on the radar and what's on the far horizon.",
    ru: "Честная открытая карта PJQ: что уже отгружено, что в полёте прямо сейчас, что на радаре и что на дальнем горизонте.",
    es: "Un mapa honesto y abierto de PJQ: lo que ya está lanzado, lo que está en vuelo ahora mismo, lo que está en el radar y lo que está en el horizonte lejano.",
    pt: "Um mapa honesto e aberto do PJQ: o que já foi lançado, o que está em voo agora, o que está no radar e o que está no horizonte distante.",
    hi: "PJQ का एक ईमानदार, खुला नक्शा: क्या पहले से तैयार है, क्या अभी उड़ान में है, क्या रडार पर है और क्या दूर क्षितिज पर है।",
  },
  "flightlog.stat.verdicts": { en: "Verdicts", ru: "Вердиктов", es: "Veredictos", pt: "Veredictos", hi: "फैसले" },
  "flightlog.stat.videos":   { en: "Videos",   ru: "Видео", es: "Vídeos", pt: "Vídeos", hi: "वीडियो" },
  "flightlog.stat.domains":  { en: "Domains",  ru: "Доменов", es: "Dominios", pt: "Domínios", hi: "डोमेन" },
  "flightlog.stage.shipped":  { en: "Shipped",   ru: "Отгружено", es: "Lanzado", pt: "Lançado", hi: "तैयार" },
  "flightlog.stage.inflight": { en: "In flight", ru: "В полёте", es: "En vuelo", pt: "Em voo", hi: "उड़ान में" },
  "flightlog.stage.radar":    { en: "On the radar", ru: "На радаре", es: "En el radar", pt: "No radar", hi: "रडार पर" },
  "flightlog.stage.horizon":  { en: "On the horizon", ru: "На горизонте", es: "En el horizonte", pt: "No horizonte", hi: "क्षितिज पर" },
  "flightlog.stage.short.shipped":  { en: "Live",    ru: "В строю", es: "Activo", pt: "Ativo", hi: "लाइव" },
  "flightlog.stage.short.inflight": { en: "Now",     ru: "Сейчас", es: "Ahora", pt: "Agora", hi: "अभी" },
  "flightlog.stage.short.radar":    { en: "Planned", ru: "В планах", es: "Planeado", pt: "Planejado", hi: "नियोजित" },
  "flightlog.stage.short.horizon":  { en: "Someday", ru: "Когда-то", es: "Algún día", pt: "Algum dia", hi: "कभी" },
  "flightlog.disclaimer": {
    en: "This is a living plan, not a contract. Priorities can shift — phases are intentions, not deadlines.",
    ru: "Это живой план, а не контракт. Приоритеты могут меняться — фазы это намерения, а не дедлайны.",
    es: "Este es un plan vivo, no un contrato. Las prioridades pueden cambiar — las fases son intenciones, no plazos.",
    pt: "Este é um plano vivo, não um contrato. As prioridades podem mudar — as fases são intenções, não prazos.",
    hi: "यह एक जीवंत योजना है, अनुबंध नहीं। प्राथमिकताएँ बदल सकती हैं — चरण इरादे हैं, समय-सीमा नहीं।",
  },

  // ── Contact (Контакты) ────────────────────────────────────────────────────
  "contact.badge":    { en: "Get in touch", ru: "Связаться", es: "Contacto", pt: "Contato", hi: "संपर्क करें" },
  "contact.title":    { en: "Contact PJQ", ru: "Контакты PJQ", es: "Contacta con PJQ", pt: "Fale com a PJQ", hi: "PJQ से संपर्क करें" },
  "contact.subtitle": {
    en: "One inbox for everything. Pick the topic below or just write us directly — we read every message.",
    ru: "Один ящик на всё. Выбери тему ниже или просто напиши напрямую — мы читаем каждое сообщение.",
    es: "Un solo buzón para todo. Elige un tema abajo o escríbenos directamente — leemos cada mensaje.",
    pt: "Uma única caixa de entrada para tudo. Escolha um tópico abaixo ou escreva diretamente — lemos cada mensagem.",
    hi: "हर चीज़ के लिए एक ही इनबॉक्स। नीचे विषय चुनें या सीधे हमें लिखें — हम हर संदेश पढ़ते हैं।",
  },
  "contact.response": { en: "We usually reply within a few days", ru: "Обычно отвечаем в течение нескольких дней", es: "Solemos responder en unos días", pt: "Costumamos responder em alguns dias", hi: "हम आमतौर पर कुछ दिनों में जवाब देते हैं" },
  "contact.general.title": { en: "General questions", ru: "Общие вопросы", es: "Preguntas generales", pt: "Perguntas gerais", hi: "सामान्य प्रश्न" },
  "contact.general.desc":  { en: "Feedback, ideas, partnerships or anything that doesn't fit the boxes below.", ru: "Обратная связь, идеи, партнёрства или всё, что не вписалось в категории ниже.", es: "Comentarios, ideas, colaboraciones o cualquier cosa que no encaje en las categorías de abajo.", pt: "Feedback, ideias, parcerias ou qualquer coisa que não se encaixe nas categorias abaixo.", hi: "प्रतिक्रिया, विचार, साझेदारी या कुछ भी जो नीचे की श्रेणियों में न आए।" },
  "contact.privacy.title": { en: "Privacy & data", ru: "Приватность и данные", es: "Privacidad y datos", pt: "Privacidade e dados", hi: "गोपनीयता और डेटा" },
  "contact.privacy.desc":  { en: "Account, data deletion or any privacy-related request.", ru: "Аккаунт, удаление данных или любой запрос по приватности.", es: "Cuenta, eliminación de datos o cualquier solicitud sobre privacidad.", pt: "Conta, exclusão de dados ou qualquer solicitação sobre privacidade.", hi: "खाता, डेटा हटाना या गोपनीयता से जुड़ा कोई भी अनुरोध।" },
  "contact.legal.title":   { en: "Legal", ru: "Юридические вопросы", es: "Legal", pt: "Jurídico", hi: "कानूनी" },
  "contact.legal.desc":    { en: "Terms, disclaimer or other legal inquiries.", ru: "Соглашение, отказ от ответственности и прочие юридические вопросы.", es: "Términos, aviso legal u otras consultas jurídicas.", pt: "Termos, aviso legal ou outras questões jurídicas.", hi: "शर्तें, अस्वीकरण या अन्य कानूनी पूछताछ।" },
  "contact.refund.title":  { en: "Refunds", ru: "Возвраты", es: "Reembolsos", pt: "Reembolsos", hi: "धन-वापसी" },
  "contact.refund.desc":   { en: "Request a refund of your unused balance — include your API key and a return wallet address.", ru: "Запрос возврата неиспользованного остатка — укажи API-ключ и адрес кошелька для возврата.", es: "Solicita el reembolso de tu saldo no usado — incluye tu clave API y una dirección de monedero para la devolución.", pt: "Solicite o reembolso do saldo não utilizado — inclua sua chave API e um endereço de carteira para devolução.", hi: "अपने अप्रयुक्त शेष की धन-वापसी का अनुरोध करें — अपनी API कुंजी और वापसी के लिए वॉलेट पता शामिल करें।" },
  "contact.community_note": {
    en: "A community space is coming soon — a place to gather, give feedback and shape PJQ together.",
    ru: "Скоро появится пространство сообщества — место собраться, делиться обратной связью и развивать PJQ вместе.",
    es: "Pronto habrá un espacio comunitario — un lugar para reunirse, dar feedback y construir PJQ juntos.",
    pt: "Em breve haverá um espaço da comunidade — um lugar para se reunir, dar feedback e construir o PJQ juntos.",
    hi: "जल्द ही एक सामुदायिक स्थान आ रहा है — एक जगह जहाँ मिलें, प्रतिक्रिया दें और मिलकर PJQ को आकार दें।",
  },

  // ── Docs / Legal placeholders ─────────────────────────────────────────────
  "nav.docs":  { en: "Docs",  ru: "Документация", es: "Docs", pt: "Docs", hi: "दस्तावेज़" },
  "nav.legal": { en: "Legal", ru: "Юр. документы", es: "Legal", pt: "Jurídico", hi: "कानूनी" },

  "docs.title": { en: "User Documentation", ru: "Руководство пользователя" },
  "docs.intro": {
    en: "A practical guide to the platform: how to launch an analysis, how to read the verdict, how the seven stance categories work, and how to use the API/MCP.",
    ru: "Практическое руководство по платформе: как запустить анализ, как читать вердикт, как устроены семь категорий позиций, и как пользоваться API/MCP.",
  },
  "docs.coming_soon": {
    en: "Documentation pages mount in the next deploy",
    ru: "Страницы документации появятся в следующем deploy",
  },
  "docs.translation_note": {
    en: "This guide is shown in English while translation is in progress.",
    ru: "Это руководство показано на английском, перевод в работе.",
    es: "Esta guía se muestra en inglés mientras la traducción está en curso.",
    pt: "Este guia é exibido em inglês enquanto a tradução está em andamento.",
    hi: "अनुवाद जारी रहने तक यह गाइड अंग्रेज़ी में दिखाई गई है।",
  },
  "legal.translation_note": {
    en: "Shown in English. The English and Russian versions are the authoritative legal texts.",
    ru: "Показано на английском. Английская и русская версии — основные юридические тексты.",
    es: "Mostrado en inglés. Las versiones en inglés y ruso son los textos legales de referencia.",
    pt: "Exibido em inglês. As versões em inglês e russo são os textos jurídicos de referência.",
    hi: "अंग्रेज़ी में दिखाया गया। अंग्रेज़ी और रूसी संस्करण आधिकारिक कानूनी पाठ हैं।",
  },

  "docs.sidebar.title":  { en: "Sections",                 ru: "Разделы" },
  "docs.sidebar.toggle": { en: "Sections menu",            ru: "Меню разделов" },
  "docs.sidebar.close":  { en: "Close menu",               ru: "Закрыть меню" },
  "docs.sidebar.lang_hint": { en: "Language", ru: "Язык" },
  "docs.sidebar.lang_body": {
    en: "Switch between Russian and English in the header. The current selection applies to all sections instantly.",
    ru: "Переключите русский и английский в шапке. Выбранный язык применяется ко всем разделам моментально.",
  },

  "docs.nav.prev": { en: "Previous", ru: "Назад" },
  "docs.nav.next": { en: "Next",     ru: "Дальше" },

  "docs.section.overview":         { en: "What is PJQ",          ru: "Что такое PJQ" },
  "docs.section.analyzer":         { en: "Seismograph",          ru: "Сейсмограф" },
  "docs.section.verdict_anatomy":  { en: "Verdict anatomy",      ru: "Анатомия вердикта" },
  "docs.section.rubric":           { en: "7 stance categories",  ru: "7 категорий позиций" },
  "docs.section.matrix":           { en: "Audience Trends",      ru: "Тренды Аудитории" },
  "docs.section.cabinet":          { en: "Cabinet",              ru: "Кабинет" },
  "docs.section.api":              { en: "API & MCP",            ru: "API и MCP" },
  "docs.section.faq":              { en: "FAQ",                  ru: "Частые вопросы" },

  "legal.title": { en: "Legal Documents", ru: "Юридические документы" },
  "legal.intro": {
    en: "Privacy Policy, Terms of Service, Disclaimer, and Cookie Policy for pjq.life.",
    ru: "Политика приватности, пользовательское соглашение, отказ от ответственности и политика cookie для pjq.life.",
  },
  "legal.coming_soon": {
    en: "Legal documents are being drafted",
    ru: "Юридические документы готовятся",
  },

  "legal.sidebar.title":  { en: "Documents",       ru: "Документы" },
  "legal.sidebar.toggle": { en: "Documents menu",  ru: "Меню документов" },
  "legal.sidebar.close":  { en: "Close menu",      ru: "Закрыть меню" },
  "legal.sidebar.contact_hint": { en: "Questions?", ru: "Вопросы?" },
  "legal.sidebar.contact_body": {
    en: "Legal questions or data-deletion requests go to the contact email listed in the document.",
    ru: "Юридические вопросы или запросы на удаление данных — на email, указанный в документах.",
  },

  "legal.section.privacy":    { en: "Privacy Policy",       ru: "Политика приватности" },
  "legal.section.terms":      { en: "Terms of Service",     ru: "Пользовательское соглашение" },
  "legal.section.disclaimer": { en: "Disclaimer",           ru: "Отказ от ответственности" },
  "legal.section.cookies":    { en: "Cookie Policy",        ru: "Политика cookie" },

  // ── Language switcher ─────────────────────────────────────────────────────
  "lang.switcher.aria": { en: "Switch language", ru: "Переключить язык", es: "Cambiar idioma", pt: "Mudar idioma", hi: "भाषा बदलें" },

  // ── Theme ─────────────────────────────────────────────────────────────────
  "theme.dark":  { en: "Dark theme",  ru: "Тёмная тема" },
  "theme.warm":  { en: "Light theme", ru: "Светлая тема" },

  // ── Auth ──────────────────────────────────────────────────────────────────
  "auth.login":           { en: "Sign in",                 ru: "Войти" },
  "auth.logout":          { en: "Sign out",                ru: "Выйти" },
  "auth.credits":         { en: "PJQ",                     ru: "PJQ" },
  "auth.modal.title":     { en: "PJQ access",              ru: "Доступ к PJQ" },
  "auth.modal.key.label": { en: "API key",                 ru: "API-ключ" },
  "auth.modal.key.ph":    { en: "pjq_live_...",            ru: "pjq_live_..." },
  "auth.modal.key.cta":   { en: "Connect",                 ru: "Подключиться" },
  "auth.modal.signup.q":  { en: "No key yet?",             ru: "Нет ключа?" },
  "auth.modal.signup.link":{ en: "Get one",                ru: "Получить" },
  "auth.modal.signup.title":{en: "Self-service signup",    ru: "Регистрация" },
  "auth.modal.handle.label":{en: "Handle (a-z, 0-9, _)",   ru: "Логин (a-z, 0-9, _)" },
  "auth.modal.handle.ph": { en: "neon_nomad",              ru: "neon_nomad" },
  "auth.modal.signup.cta":{ en: "Create account",          ru: "Создать аккаунт" },
  "auth.modal.signup.note":{en: "Key shown once — save it now.", ru: "Ключ покажем один раз — сохрани сразу." },
  "auth.modal.signup.copy":{en: "Copy & continue",         ru: "Скопировать и войти" },
  "auth.modal.back":      { en: "Back to sign-in",         ru: "Назад ко входу" },
  "auth.modal.close":     { en: "Close",                   ru: "Закрыть" },
  "auth.error.401":       { en: "Key rejected by the node.", ru: "Нода отклонила ключ." },
  "auth.error.network":   { en: "Backend unreachable.",    ru: "Бэкенд недоступен." },
  "auth.error.handle":    { en: "Handle: 3-32 chars, a-z 0-9 _", ru: "Логин: 3-32 символа, a-z 0-9 _" },
  "auth.error.handle_taken":{en: "Handle already taken.",  ru: "Логин уже занят." },

  // ── Analyzer ──────────────────────────────────────────────────────────────
  "analyzer.demo.title":        { en: "Slice Simulator (Demo)",     ru: "Симулятор Среза (Demo)" },
  "analyzer.demo.tag":          { en: "OFFLINE MOCK",               ru: "OFFLINE MOCK" },
  "analyzer.demo.presets":      { en: "Pilot test presets:",        ru: "Пресеты пилотных испытаний:" },
  "analyzer.demo.preset.0":     { en: "Case 1 (POL)",               ru: "Кейс 1 (POL)" },
  "analyzer.demo.preset.1":     { en: "Case 2 (BIZ)",               ru: "Кейс 2 (BIZ)" },
  "analyzer.demo.preset.2":     { en: "Case 3 (EDU)",               ru: "Кейс 3 (EDU)" },
  "analyzer.demo.title.label":  { en: "Media title *",              ru: "Заголовок медиа-материала *" },
  "analyzer.demo.title.ph":     { en: "Name the video, post or article to label...", ru: "Назовите видео, пост или статью для разметки..." },
  "analyzer.demo.source.label": { en: "Author / Source",            ru: "Автор / Источник" },
  "analyzer.demo.source.ph":    { en: "e.g., PolEcon Insight",      ru: "Например: ПолитЭконом" },
  "analyzer.demo.tier.label":   { en: "Source type",                ru: "Тип источника" },
  "analyzer.demo.tier.official":     { en: "Official (Media/Gov)",  ru: "Официальный (СМИ/Гос)" },
  "analyzer.demo.tier.semi_official": { en: "Semi-official (Industry/Corp blog)", ru: "Полуоф. (корп/ведомство)" },
  "analyzer.demo.tier.independent":  { en: "Independent (Civic blog)", ru: "Независимый (Гражданский блог)" },
  "analyzer.demo.domain.label": { en: "Topic domain",               ru: "Тематический домен" },
  "analyzer.demo.domain.gen":   { en: "[unassigned] — General",     ru: "[unassigned] — Без домена" },
  "analyzer.demo.comments.label": { en: "Feedback / Comments to score *", ru: "Фидбек / Комментарии для оценки *" },
  "analyzer.demo.comments.hint": { en: "List paste is supported",   ru: "Допускается копирование списком" },
  "analyzer.demo.comments.ph":  { en: "Paste a list of comments here. Put each judgment on a new line for better model accuracy.", ru: "Вставьте сюда список комментариев. Каждое суждение пишите с новой строки для лучшей точности нейросети." },
  "analyzer.demo.note":         {
    en: "Local simulation - category proportions are taken from the BIZ pilot case, quotes are scattered across columns in a cycle. For real classify, use the LIVE panel above.",
    ru: "Локальная симуляция — пропорции категорий взяты из пилотного BIZ-кейса, цитаты раскиданы по столбцам кругом. Для реального classify используй панель LIVE выше.",
  },
  "analyzer.demo.submit":       { en: "SIMULATE SLICE (DEMO)",      ru: "СИМУЛИРОВАТЬ СРЕЗ (DEMO)" },
  "analyzer.demo.err.fields":   { en: "Fill the title and paste comments text.", ru: "Заполните заголовок и вставьте текст комментариев." },
  "analyzer.demo.mock_source":  { en: "Demo source",                ru: "Демо-источник" },

  "analyzer.loading.title":     { en: "Running Spectral Assessment...", ru: "Выполнение Спектральной Оценки..." },
  "analyzer.loading.footer":    { en: "SEISMOGRAPH INTERACTION WITH LOCAL NODE", ru: "ВЗАИМОДЕЙСТВИЕ СЕЙСМОГРАФА С ЛОКАЛЬНОЙ НОДОЙ" },
  "analyzer.loading.step.0":    { en: "Connecting to the PJQ seismic node...", ru: "Подключение к сейсмической ноде PJQ..." },
  "analyzer.loading.step.1":    { en: "Filtering empty lines and duplicates...", ru: "Фильтрация пустых строк и дублей..." },
  "analyzer.loading.step.2":    { en: "Isolating spam accounts and ring-boosting (SUS/AGN)...", ru: "Выделение спам-аккаунтов и кольцевой накрутки (SUS/AGN)..." },
  "analyzer.loading.step.3":    { en: "Sorting substantive comments by stance...", ru: "Сортировка содержательных комментариев по тональности..." },
  "analyzer.loading.step.4":    { en: "Computing weighted Mood-Net index and pulling quotes...", ru: "Расчет взвешенного индекса Mood-Net и сбор цитат..." },
  "analyzer.loading.step.5":    { en: "Done! Rendering the resulting spectrum...", ru: "Готово! Отрисовка полученного спектра..." },

  "analyzer.archive.title":     { en: "Verdict Archive",            ru: "Архив Снятых Вердиктов" },
  "analyzer.archive.real":      { en: "Gemini AI",                  ru: "Gemini AI" },
  "analyzer.archive.pilot":     { en: "Pilot",                      ru: "Пилотный" },
  "analyzer.archive.anonymous": { en: "Anonymous source",           ru: "Анонимный источник" },

  "analyzer.verdict.domain":    { en: "Domain:",                    ru: "Домен:" },
  "analyzer.verdict.source":    { en: "Source:",                    ru: "Источник:" },
  "analyzer.verdict.sample":    { en: "Sample size:",               ru: "Размер выборки:" },
  "analyzer.verdict.sample.unit":{ en: "comments",                  ru: "комментов" },
  "analyzer.verdict.pool":      { en: "Opinion Pool:",              ru: "Мнения (Opinion Pool):" },
  "analyzer.verdict.pool.unit": { en: "(SUP/AGA/NEU)",              ru: "(SUP/AGA/NEU)" },
  "analyzer.verdict.snr":       { en: "Signal / Noise:",            ru: "Сигнал / Шум:" },
  "analyzer.verdict.snr.unit":  { en: "discussion",                 ru: "дискуссия" },
  "analyzer.verdict.bots":      { en: "Bot & attack influence:",    ru: "Влияние ботов & атак:" },
  "analyzer.verdict.bots.unit": { en: "anomalies",                  ru: "аномалий" },

  "analyzer.mood.title":        { en: "MOOD-NET reception index",   ru: "Индекс приёма MOOD-NET" },
  "analyzer.mood.scale":        { en: "Seismic resonance scale",    ru: "Сейсмическая шкала резонанса" },
  "analyzer.mood.level.0":      { en: "Absolute Approval",          ru: "Абсолютное Одобрение" },
  "analyzer.mood.level.1":      { en: "Moderate Agreement",         ru: "Умеренное Согласие" },
  "analyzer.mood.level.2":      { en: "Neutral Calm",               ru: "Нейтральный Штиль" },
  "analyzer.mood.level.3":      { en: "Active Resistance",          ru: "Активное Сопротивление" },
  "analyzer.mood.level.4":      { en: "Full Rejection / Debunking", ru: "Полное Отторжение / Дебанкинг" },
  "analyzer.mood.subtitle": {
    en: "Consensus indicator. Calculated strictly on argued opinions, dropping spammers and empty likes.",
    ru: "Показатель консенсуса. Рассчитан строго по аргументированным мнениям, отбрасывая спамеров и пустые лайки.",
  },
  "analyzer.lowsignal.title":   { en: "Low signal.",                 ru: "Низкий сигнал." },
  "analyzer.lowsignal.body":    {
    en: "of the comments is noise (off-topic, fan praise, bots, agenda) — the opinion read rests on a thin base; treat it as indicative, not precise.",
    ru: "комментов — шум (оффтоп, фан-восторг, боты, повестка) — чтение мнения опирается на тонкую базу; трактуй как ориентир, не как точность.",
  },
  "analyzer.mood.ci.hint":      {
    en: "95% confidence interval from sampling error. A larger sample (Deep mode) narrows it.",
    ru: "95% доверительный интервал из ошибки выборки. Больший сэмпл (Глубокий режим) сужает его.",
  },
  "analyzer.mood.pulse":        { en: "Resonance pulse (Pulse Wave)", ru: "Резонансная волна (Pulse Wave)" },
  "analyzer.mood.t.reject":     { en: "REJECT (-1.0)",              ru: "ОТКАЗ (-1.0)" },
  "analyzer.mood.t.critic":     { en: "CRITIC (-0.2)",              ru: "КРИТИКА (-0.2)" },
  "analyzer.mood.t.calm":       { en: "CALM (0.0)",                 ru: "ШТИЛЬ (0.0)" },
  "analyzer.mood.t.agree":      { en: "AGREE (+0.2)",               ru: "СОГЛАСИЕ (+0.2)" },
  "analyzer.mood.t.approve":    { en: "APPROVE (+1.0)",             ru: "ОДОБРЕНИЕ (+1.0)" },

  "analyzer.spectrum.title":    { en: "Spectral distribution (100% weight)", ru: "Спектральное Распределение (100% Вес)" },
  "analyzer.spectrum.hint":     { en: "Click a category to count",  ru: "Кликните категорию для подсчёта" },
  "analyzer.spectrum.pool":     { en: "Pool",                       ru: "Pool" },
  "analyzer.spectrum.noise":    { en: "Noise",                      ru: "Noise" },

  "analyzer.pool.title":        { en: "Substantive discussion (Opinion Pool)", ru: "Обсуждение по сути (Opinion Pool)" },
  "analyzer.pool.gauge.label":  { en: "Scores",                     ru: "Оценок" },
  "analyzer.pool.unit":         { en: "items",                      ru: "шт" },
  "analyzer.pool.body": {
    en: "Pure slice without fan-noise and inorganic activity. These are the real participants shaping the overall agenda.",
    ru: "Чистый срез без фан-шума и накруток. Это реальные участники дискуссии, формирующие общую повестку.",
  },

  "analyzer.quality.title":     { en: "Discussion channel quality", ru: "Качество Канала Обсуждения" },
  "analyzer.quality.signal":    { en: "Signal Density",             ru: "Плотность сигнала (Signal Density)" },
  "analyzer.quality.signal.note":{ en: "Share of deep judgments out of the total comments.", ru: "Доля глубоких суждений от общего числа комментариев." },
  "analyzer.quality.noise":     { en: "Parasitic noise and bots (SUS + AGN)", ru: "Паразитный шум и боты (SUS + AGN)" },
  "analyzer.quality.noise.note":{ en: "Crypto-exchange spam, fake airdrops, links.", ru: "Спам криптобирж, фейковые раздачи токенов, ссылки." },

  "analyzer.quotes.title":      { en: "Judgment samples for category", ru: "Образцы суждений категории" },
  "analyzer.quotes.empty":      { en: "No samples in this category for the sample.", ru: "Для этой категории нет примеров в выборке." },
  "analyzer.quotes.sample":     { en: "SAMPLE",                     ru: "SAMPLE" },

  "analyzer.compare.title":     { en: "Slice Comparator",           ru: "Инструмент Сопоставления Срезов (Сравнение)" },
  "analyzer.compare.collapse":  { en: "[ Collapse ]",               ru: "[ Свернуть ]" },
  "analyzer.compare.expand":    { en: "[ Expand ]",                 ru: "[ Развернуть ]" },
  "analyzer.compare.body": {
    en: "Pick two consensus slices from the archive to compare engagement, Mood-Net and discussion ratios side-by-side.",
    ru: "Выберите два среза согласия из выпадающих списков архива, чтобы сравнить вовлечение, Mood-Net и соотношение дискуссии бок-о-бок.",
  },
  "analyzer.compare.case.a":    { en: "Reception case A",           ru: "Кейс приёма A" },
  "analyzer.compare.case.b":    { en: "Reception case B",           ru: "Кейс приёма B" },
  "analyzer.compare.pick.a":    { en: "-- Select slice A --",       ru: "-- Выбрать Срез A --" },
  "analyzer.compare.pick.b":    { en: "-- Select slice B --",       ru: "-- Выбрать Срез B --" },
  "analyzer.compare.col.metric":{ en: "Comparison metric",          ru: "Метрика сравнения" },
  "analyzer.compare.col.a":     { en: "Case A:",                    ru: "Случай A:" },
  "analyzer.compare.col.b":     { en: "Case B:",                    ru: "Случай B:" },
  "analyzer.compare.row.topic": { en: "Topic",                      ru: "Тематика" },
  "analyzer.compare.row.mood":  { en: "Mood-Net index",             ru: "Индекс Mood-Net" },
  "analyzer.compare.row.sample":{ en: "Sample",                     ru: "Сэмпл отзывов" },
  "analyzer.compare.row.sample.unit":{ en: "comments",              ru: "комментов" },
  "analyzer.compare.row.signal":{ en: "Signal (discussion)",        ru: "Сигнал (Дискуссия)" },
  "analyzer.compare.row.spam":  { en: "Anomalies and spam",         ru: "Аномалии и спам" },

  "analyzer.panel.title":       { en: "Seismograph Sensors Panel",  ru: "Панель Датчиков Сейсмографа" },
  "analyzer.panel.node":        { en: "Node v1.2",                  ru: "Node v1.2" },

  // ── LiveClassifyPanel ─────────────────────────────────────────────────────
  "classify.title":         { en: "LIVE Classify - YouTube",    ru: "LIVE Classify - YouTube" },
  "classify.requires_auth": { en: "requires sign-in",            ru: "требует вход" },
  "classify.balance_hint":  { en: "1 analysis = 1 PJQ",          ru: "1 анализ = 1 PJQ" },
  "classify.url.label":     { en: "YouTube URL or video_id",     ru: "YouTube URL или video_id" },
  "classify.url.ph":        { en: "https://youtube.com/watch?v=... or 11-char ID", ru: "https://youtube.com/watch?v=... или 11-символьный ID" },
  "classify.qa":            { en: "QA escalation (rechecks low-confidence labels)", ru: "QA-эскалация (проверяет low-confidence разметки)" },
  "classify.mode.label":          { en: "Measurement mode",            ru: "Режим замера" },
  "classify.mode.recommended":    { en: "recommended",                 ru: "рекомендуем" },
  "classify.mode.scout.name":     { en: "Scout",                       ru: "Разведка" },
  "classify.mode.scout.desc":     { en: "Quick rough read, no QA. For noisy content or a fast peek.", ru: "Быстрый грубый замер, без QA. Для шумного контента или взгляда на ходу." },
  "classify.mode.scout.meta":     { en: "~120 comments · 1 credit",    ru: "~120 комментов · 1 кредит" },
  "classify.mode.standard.name":  { en: "Standard",                    ru: "Стандарт" },
  "classify.mode.standard.desc":  { en: "Balanced sample with QA. Battle-tested default.", ru: "Сбалансированная выборка с QA. Обкатанный дефолт." },
  "classify.mode.standard.meta":  { en: "random 250 · 1 credit",       ru: "random 250 · 1 кредит" },
  "classify.mode.deep.name":      { en: "Deep",                        ru: "Глубокий" },
  "classify.mode.deep.desc":      { en: "Large sample with QA. Most stable reading for divisive topics.", ru: "Большая выборка с QA. Самое устойчивое чтение для спорных тем." },
  "classify.mode.deep.meta":      { en: "~500 comments · 2 credits",   ru: "~500 комментов · 2 кредита" },
  "classify.run":           { en: "Run",                         ru: "Запустить" },
  "classify.pipeline":      { en: "Pipeline...",                 ru: "Pipeline..." },
  "classify.guest.note":    {
    en: "Sign in (button in the header) to run the real classify pipeline. Without auth this is a no-op - no PJQ tokens, the queue will not accept it.",
    ru: "Войди (кнопка справа в шапке), чтобы запустить реальный classify pipeline. Без авторизации это будет холостой запрос — PJQ-токенов нет, очередь не примет.",
  },
  "classify.running.note":  {
    en: "Request sent to the pipeline - usually takes 10-20 minutes (transcript + comments fetch, labeling, aggregates, optional QA). The REST request keeps the connection open.",
    ru: "Запрос ушёл в pipeline — обычно занимает 10-20 минут (transcript + comments fetch, разметка, агрегаты, опционально QA). REST-запрос держит соединение.",
  },
  "classify.ok":            { en: "Done - verdict #",            ru: "Готово — verdict #" },
  "classify.cached.title":  { en: "Saved snapshot",              ru: "Сохранённый замер" },
  "classify.cached.note":   {
    en: "This video was already measured in this mode - showing the saved snapshot, no token spent. A verdict is a time-stamped snapshot of opinion, shared by everyone. Take a fresh measurement once new comments have piled up under the video - the audience picture shifts as the comment feed grows.",
    ru: "Это видео уже измерено в этом режиме — показан сохранённый снимок, токен не списан. Вердикт — снимок мнения во времени, общий для всех. Свежий замер нужен, когда под видео набежали новые комменты: картина аудитории смещается по мере роста ленты.",
  },
  "classify.cached.snapshot": { en: "snapshot from",             ru: "снимок от" },
  "classify.cached.mode":     { en: "mode",                       ru: "режим" },
  "classify.cached.show":     { en: "Show snapshot",              ru: "Показать замер" },
  "classify.cached.refresh":  { en: "Fresh measurement",          ru: "Сделать свежий замер" },
  "classify.cached.refresh_hint": {
    en: "spends 1 token, runs a new measurement",
    ru: "спишет токен, снимет новый замер",
  },
  "classify.uncached.title":  { en: "Not measured in this mode yet", ru: "В этом режиме ещё не замеряли" },
  "classify.uncached.body": {
    en: "This video has no saved snapshot in the selected mode. Press Run for a fresh measurement (costs tokens per the mode).",
    ru: "У этого видео нет сохранённого замера в выбранном режиме. Нажми Запуск — будет свежий замер (спишет токены по стоимости режима).",
  },
  "classify.disabled.title":{ en: "Classify pipeline temporarily offline", ru: "Classify pipeline временно офлайн" },
  "classify.disabled.body": {
    en: "Synchronous classify blocks the Claude Max subscription under load - migrating to queue + worker (F6.3). Existing verdicts are available in the Verdict Archive (below) or in the Matrix view.",
    ru: "Синхронный classify блокирует Claude Max-подписку под нагрузкой — переезжаем на queue + worker (Ф6.3). Существующие вердикты доступны в Архиве вердиктов (ниже) или в режиме Matrix.",
  },
  "classify.disabled.backend": { en: "backend:",                  ru: "backend:" },
  "classify.err.401":       { en: "Key rejected by the node.",   ru: "Ключ отклонён нодой." },
  "classify.err.welcome_scout": {
    en: "The welcome token runs Scout mode only. Standard and Deep unlock after your first top-up.",
    ru: "Приветственный токен работает только в режиме Скаут. Стандарт и Глубокий откроются после первого пополнения баланса.",
  },
  "classify.err.429":       { en: "Not enough PJQ tokens - top up the balance.", ru: "PJQ-токенов не хватает — пополни баланс." },
  "classify.err.network":   { en: "Node unreachable.",           ru: "Нода недоступна." },
  "classify.err.502":       { en: "Classification failed: most batches were skipped (timeout or restart). PJQ token refunded.", ru: "Классификация упала: большая часть батчей пропущена (таймаут или рестарт). PJQ-токен вернули." },

  "classify.active.title":  { en: "In flight",                     ru: "В работе" },
  "classify.active.body":   {
    en: "Pipeline is running on the server (about a minute). Safe to close the tab - the verdict will land in the Verdict Archive (below) once it's done.",
    ru: "Pipeline крутится на сервере (примерно минута). Можно закрыть вкладку — вердикт появится в Архиве вердиктов (ниже) когда завершится.",
  },
  "classify.active.started":{ en: "started",                       ru: "запущено" },
  "classify.active.id":     { en: "id",                            ru: "id" },

  // ── Async classify queue (F9) ───────────────────────────────────────────
  "classify.queueing":      { en: "Sending to the queue...",       ru: "Ставлю в очередь..." },
  "classify.err.daily":     {
    en: "Daily free limit reached (1/day). Upgrade the plan or wait up to 24h.",
    ru: "Дневной лимит free исчерпан (1/сутки). Смени план или подожди до 24ч.",
  },
  "classify.progress.queued":   { en: "In queue",                  ru: "В очереди" },
  "classify.progress.position": { en: "position",                  ru: "позиция" },
  "classify.progress.running":  { en: "Analyzing",                 ru: "Анализирую" },
  "classify.progress.running.note": {
    en: "Running on the server (about a minute). Safe to close the tab - the verdict lands in the archive.",
    ru: "Крутится на сервере (примерно минута). Можно закрыть вкладку — вердикт появится в архиве.",
  },
  "classify.progress.stage.extract":  { en: "Fetching comments",    ru: "Собираю комменты" },
  "classify.progress.stage.classify": { en: "Classifying (ONNX)",   ru: "Классифицирую (ONNX)" },
  "classify.progress.stage.parasite": { en: "Scanning population",  ru: "Скан популяции" },
  "classify.progress.stage.save":     { en: "Saving verdict",       ru: "Сохраняю вердикт" },
  "classify.progress.cancel":     { en: "Cancel",                   ru: "Отменить" },
  "classify.progress.cancelling": { en: "Cancelling...",            ru: "Отменяю..." },
  "classify.progress.existing":   {
    en: "This video is already in your queue - showing the existing job.",
    ru: "Это видео уже в твоей очереди — показываю существующий job.",
  },
  "classify.progress.failed.note": {
    en: "Classification failed - the PJQ token has been refunded.",
    ru: "Классификация упала — PJQ-токен вернули.",
  },

  // ── MatrixView ────────────────────────────────────────────────────────────
  "matrix.title":           { en: "Geography of Meaning (Mood Matrix)", ru: "География Значений (Mood Matrix)" },
  "matrix.body": {
    en: "Heatmap of resonance across 11 content domains and 3 source tiers. Each cell shows the aggregated public consensus index Mood-Net based on all completed slices. Click a cell to load the incident registry.",
    ru: "Это тепловая карта резонанса по 11 доменам контента и 3 тирам источников. Каждая клетка отражает агрегированный индекс общественного согласия Mood-Net на основе всех завершенных срезов. Кликните на ячейку для выгрузки реестра инцидентов.",
  },
  "matrix.col.domain":      { en: "Agenda domain",        ru: "Домен повестки" },
  "matrix.col.t1":          { en: "T1 - Official",        ru: "T1 • Официальный" },
  "matrix.col.t2":          { en: "T2 - Semi-official",   ru: "T2 • Полуофициальный" },
  "matrix.col.t3":          { en: "T3 - Independent",     ru: "T3 • Независимый" },
  "matrix.cell.unit":       { en: "incidents",            ru: "инцидент." },
  "matrix.legend.live":     { en: "Source: PJQ node / live",   ru: "Источник: PJQ-нода / live" },
  "matrix.legend.cells":    { en: "cells",                ru: "ячеек" },
  "matrix.legend.demo":     { en: "Source: SEED demo - sign in for live data", ru: "Источник: SEED demo — войди для live-данных" },
  "matrix.legend.reject":   { en: "Full rejection",       ru: "Полный отпор" },
  "matrix.legend.neutral":  { en: "Neutral",              ru: "Нейтрал" },
  "matrix.legend.approve":  { en: "Full agreement",       ru: "Полное согласие" },
  "matrix.dossier.title":   { en: "Information Dossier Slice", ru: "Информационный Досье-Срез" },
  "matrix.dossier.empty":   { en: "Click any matrix cell on the left to load the analytical slice.", ru: "Кликните на любую ячейку матрицы слева, чтобы выгрузить аналитический срез." },
  "matrix.dossier.heading": { en: "Snapshot of recorded incidents for domain", ru: "Срез зафиксированных инцидентов по домену" },
  "matrix.dossier.records": { en: "Recorded measurements:", ru: "Зафиксированные замеры:" },
  "matrix.dossier.note": {
    en: "Data is aggregated automatically by the PJQ network scanner up to 3 levels of channel citation.",
    ru: "Данные агрегируются автоматически сетевым сканером PJQ в глубине до 3 уровней цитирования каналов.",
  },
  "matrix.dossier.study":   { en: "Study",                ru: "Исследование" },
  "matrix.dossier.reaction":{ en: "Statement reaction in domain", ru: "Оценка реакции на заявление по домену" },
  "matrix.dossier.source.official":     { en: "Central Agency",     ru: "Центральное Ведомство" },
  "matrix.dossier.source.semi_official": { en: "Industry Bulletin",  ru: "Отраслевой вестник" },
  "matrix.dossier.source.independent":  { en: "Private Researcher", ru: "Частный исследователь" },
  "matrix.dossier.source2.official":     { en: "Main Corp Blog",    ru: "Главный корпблог" },
  "matrix.dossier.source2.semi_official": { en: "Expert Union",      ru: "Союз экспертов" },
  "matrix.dossier.source2.independent":  { en: "Media activist",    ru: "Медиа-активист" },
  "matrix.dossier.spectrum": { en: "Mood-Net spectrum:", ru: "Спектр Mood-Net:" },
  "matrix.dossier.verified": { en: "Verified",            ru: "Verified" },
  "matrix.dossier.declassified": { en: "Declassified",    ru: "Declassified" },

  // ── Cabinet ───────────────────────────────────────────────────────────────
  "cabinet.locked.title":   { en: "Cabinet is for signed-in users", ru: "Кабинет доступен авторизованным" },
  "cabinet.locked.body":    { en: "Connect your API key or register a new account - button in the top-right.", ru: "Подключи API-ключ или зарегистрируй новый аккаунт — кнопка справа в шапке." },
  "cabinet.balance.label":  { en: "CURRENT BALANCE",      ru: "ТЕКУЩИЙ БАЛАНС" },
  "cabinet.balance.unit":   { en: "1 analysis = 1 PJQ token", ru: "1 анализ = 1 PJQ-токен" },
  "cabinet.tokens.info.btn":   { en: "How PJQ tokens work", ru: "Как работают PJQ-токены" },
  "cabinet.tokens.info.title": { en: "PJQ tokens — what they unlock", ru: "PJQ-токены — что открывают" },
  "cabinet.tokens.info.body":  {
    en: "1 token = 1 analysis in the Seismograph (LIVE Classify): you run a video through our model and get its reception cut.\n\nWhile you hold at least 1 token, «Our data» in Audience Trends is open — the real picture of what audiences actually watch, back and contest. That's not in the public Showcase. Viewing «Our data» does NOT spend a token.\n\n⚠️ But spend your last token on an analysis and access to «Our data» closes until you top up.\n\n10 tokens = $5. Keeping 1 in reserve costs next to nothing.",
    ru: "1 токен = 1 анализ в Сейсмографе (LIVE Classify): гоняешь видео через нашу нейросеть и получаешь срез приёма.\n\nПока на балансе есть хотя бы 1 токен — открыты «Наши данные» в Трендах Аудитории: реальная картина, что аудитория правда смотрит, поддерживает и оспаривает. Этого нет в публичной Витрине. Просмотр «Наших данных» токен НЕ тратит.\n\n⚠️ Но потратишь последний токен на анализ — доступ к «Нашим данным» закроется, пока не докупишь.\n\n10 токенов = $5. Держать 1 в резерве — копейки.",
  },
  "cabinet.plan":           { en: "plan:",                ru: "plan:" },
  "cabinet.uid":            { en: "UID:",                 ru: "UID:" },
  "cabinet.api_key_id":     { en: "API-key id:",          ru: "API-key id:" },

  "cabinet.usage.title":    { en: "Usage Statistics",     ru: "Статистика Использования" },
  "cabinet.usage.empty":    { en: "No usage data yet.",   ru: "Нет данных по использованию." },
  "cabinet.usage.loading":  { en: "Loading summary...",   ru: "Подгружаем сводку…" },

  // Subscription block
  "cabinet.sub.title":      { en: "Subscription",         ru: "Подписка" },
  "cabinet.sub.free":       { en: "Free",                 ru: "Free" },
  "cabinet.sub.per_month":  { en: "/mo",                  ru: "/мес" },
  "cabinet.sub.daily":      { en: "Daily limit",          ru: "Дневной лимит" },
  "cabinet.sub.monthly":    { en: "Monthly limit",        ru: "Месячный лимит" },
  "cabinet.sub.reads":      { en: "API reads",            ru: "Чтения API" },
  "cabinet.sub.today":      { en: "today",                ru: "сегодня" },
  "cabinet.sub.in_30d":     { en: "last 30 days",         ru: "за 30 дней" },
  "cabinet.sub.unlimited":  { en: "No quota limits on this plan", ru: "Без лимитов на этом плане" },
  // Stats cells
  "cabinet.stat.analyses":  { en: "Analyses",             ru: "Анализов" },
  "cabinet.stat.videos":    { en: "Videos",               ru: "Видео" },
  "cabinet.stat.in_30d":    { en: "Last 30d",             ru: "За 30д" },
  "cabinet.stat.today":     { en: "Today",                ru: "Сегодня" },

  "cabinet.key.title":      { en: "PJQ Node API Key",     ru: "API-ключ PJQ Node" },
  "cabinet.key.body": {
    en: "This key is active in the browser. It is stored in localStorage and sent as Authorization: Bearer on all PJQ requests.",
    ru: "Этот ключ сейчас активен в браузере. Он хранится в localStorage и отправляется в заголовке Authorization: Bearer ко всем PJQ-запросам.",
  },
  "cabinet.key.label":      { en: "ACTIVE KEY (id #",     ru: "ACTIVE KEY (id #" },
  "cabinet.key.warn":       { en: "Key cannot be recovered - if lost, issue a new one via signup or an admin route.", ru: "Восстановить ключ нельзя — если потерял, выпусти новый через регистрацию или admin-route." },

  "cabinet.mcp.title":      { en: "Connect to Claude Desktop (MCP)", ru: "Подключение к Claude Desktop (MCP)" },
  "cabinet.mcp.body": {
    en: "PJQ speaks the Model Context Protocol over HTTPS: point any MCP client at https://pjq.life/mcp/ with your key in the Authorization header. For Claude Desktop use the config below — the assistant gets 7 tools (video_classify, video_verdict, mood_matrix and more).",
    ru: "PJQ говорит по Model Context Protocol поверх HTTPS: направь любой MCP-клиент на https://pjq.life/mcp/ с ключом в заголовке Authorization. Для Claude Desktop — конфиг ниже; ассистент получит 7 инструментов (video_classify, video_verdict, mood_matrix и др.).",
  },
  "cabinet.mcp.config":     { en: "claude_desktop_config.json:", ru: "claude_desktop_config.json:" },
  "cabinet.mcp.signin":     { en: "// sign in to get the config", ru: "// войди чтобы получить конфиг" },

  // ── IntentsPanel ──────────────────────────────────────────────────────────
  "intents.title":          { en: "Top up Balance (USDT)",    ru: "Пополнение Баланса (USDT)" },
  "intents.rate.hint":      { en: "Pick a pack size - rate $0.50 / PJQ", ru: "Выбери размер пакета · курс $0.50 / PJQ" },
  "intents.network":        { en: "Network:",                 ru: "Сеть:" },
  "intents.network.empty":  { en: "no active rails",          ru: "нет активных rail'ов" },
  "intents.total":          { en: "Total to pay:",            ru: "Итого к оплате:" },
  "intents.total.exact":    { en: "(exact amount with unique tail - after creation)", ru: "(точная сумма с уникальным хвостом — после создания)" },
  "intents.create":         { en: "Create payment",           ru: "Создать платёж" },
  "intents.err.create":     { en: "Could not create intent - node unreachable.", ru: "Не смогли создать intent — нода недоступна." },
  "intents.pending.title":  { en: "Active payments",          ru: "Активные платежи" },
  "intents.recent.title":   { en: "Recent operations",        ru: "Последние операции" },
  "intents.status.matched": { en: "credited",                 ru: "зачислено" },
  "intents.status.expired": { en: "expired",                  ru: "просрочен" },
  "intents.card.send_exact":{ en: "send exactly",             ru: "отправь ровно" },
  "intents.card.to_addr":   { en: "to address",               ru: "на адрес" },
  "intents.card.note": {
    en: "The unique tail in the amount is the identifier. Send exactly this amount and the watcher will match it automatically. For +{N} PJQ.",
    ru: "Уникальный хвост в сумме — это идентификатор. Отправь ровно столько, watcher сматчит автоматически. На +{N} PJQ.",
  },
  "intents.card.qr_hint":   { en: "Scan address",              ru: "Скан адреса" },
  "intents.cancel":         { en: "Cancel payment",            ru: "Отменить платёж" },
  "intents.cancelling":     { en: "Cancelling...",             ru: "Отменяю..." },

  // ── Rubric ────────────────────────────────────────────────────────────────
  "rubric.title":           { en: "PJQ Resonance Assessment Methodology", ru: "Методология Оценки Резонанса PJQ" },
  "rubric.intro": {
    en: "Transparency and open logic are fundamental to PJQ. Unlike corporate sentiment systems, we publicly document our classification rules as a `rubric.yaml`. The consensus index (Mood-Net) is built only on substantive judgments, denying click-farms and empty likes a way to inflate the numbers.",
    ru: "Прозрачность и открытая логика — фундаментальные принципы PJQ. В отличие от корпоративных систем sentiment-анализа, мы публично документируем наши правила классификации в виде рубрики `rubric.yaml`. Индекс согласия (Mood-Net) строится исключительно на качественных суждениях, лишая накрутчиков и пустые лайки возможности раздувать показатели.",
  },
  "rubric.formula.tag":     { en: "Consensus Formula",        ru: "Consensus Formula" },
  "rubric.formula.title":   { en: "Mood-Net Mathematical Assessment", ru: "Математическая Оценка Mood-Net" },
  "rubric.formula.body": {
    en: "The consensus index is computed from the Opinion Pool only (SUP / AGA / NEU). The other groups (THIN, OFF, SUS, AGN) are counted separately and have no weight in the resulting support formula:",
    ru: "Индекс согласия рассчитывается по формуле только на основе Opinion Pool (SUP • AGA • NEU). Остальные группы (THIN, OFF, SUS, AGN) подсчитываются отдельно и не имеют веса в результирующей формуле поддержки:",
  },
  "rubric.formula.range":   { en: "Index range: from -1.00 (full criticism) to +1.00 (full approval)", ru: "Интервал изменения индекса: от —1.00 (полная критика) до +1.00 (полное одобрение)" },
  "rubric.directory":       { en: "Category Directory:",      ru: "Рубрикатор Категорий:" },
  "rubric.detail.heading":  { en: "Methodology requirements", ru: "Методологические требования" },
  "rubric.detail.core":     { en: "Defining core:",           ru: "Определительное ядро:" },
  "rubric.detail.rules":    { en: "Labeling instruction for AI / assessors:", ru: "Инструкция разметки для ИИ / асессоров:" },
  "rubric.detail.examples": { en: "Sample judgments from the calibration base:", ru: "Примеры суждений из калибровочной базы:" },

  "rubric.ex.SUP.0": { en: "I fully agree with the author's fifth point. Similar regulatory cycles are now observed in Japan - Koyama covers it well.", ru: "«Абсолютно согласен с пятым пунктом автора. Похожие регуляторные циклы сейчас наблюдаются в Японии, это хорошо описано у Коямы.»" },
  "rubric.ex.SUP.1": { en: "Thanks for the sober take. Yes, multiples are really overpriced, and the current pre-seed round confirms it.", ru: "«Спасибо за трезвую оценку. Да, мультипликаторы действительно переоценены, и текущий pre-seed раунд полностью это подтверждает.»" },
  "rubric.ex.AGA.0": { en: "You're blatantly distorting the inflation charts at 12:40. April Fed reports show the opposite trend.", ru: "«Вы нагло искажаете графики инфляции на 12:40. Текущие отчеты ФРС за апрель показывают прямо противоположный тренд.»" },
  "rubric.ex.AGA.1": { en: "Dopamine does not work as linearly as you claim. Reuptake in the prefrontal cortex follows a completely different path.", ru: "«Дофамин не работает так прямолинейно, как вы утверждаете. Обратный захват в лобной коре идет по совершенно другим путям.»" },
  "rubric.ex.NEU.0": { en: "Where can I read more about this mouse study? Have similar tests been done on primates?", ru: "«Где можно подробнее почитать про это исследование на мышах? И проводились ли похожие тесты на приматах?»" },
  "rubric.ex.NEU.1": { en: "Interesting hypothesis, but in current macro both variants seem viable to me.", ru: "«Интересная гипотеза, но мне кажется, что в текущих макроэкономических условиях оба варианта имеют право на жизнь.»" },
  "rubric.ex.THIN.0": { en: "Great episode! Always watching you!", ru: "«Классный выпуск! Всегда вас смотрю!»" },
  "rubric.ex.THIN.1": { en: "Elena, you're the best! Love your channel!", ru: "«Елена, вы лучшая! Люблю ваш канал!»" },
  "rubric.ex.OFF.0":  { en: "Guys, what track is playing in the background at 05:40?", ru: "«Ребята, подскажите, что за трек крутится на фоне на 05:40?»" },
  "rubric.ex.OFF.1":  { en: "Haircut on point, jacket fire. Change the chromakey, edges are bleeding.", ru: "«Прическа топ, пиджак огонь. Смените хромакей, по краям режет глаза.»" },
  "rubric.ex.SUS.0":  { en: "WANT RISK-FREE TRADING? DM ON TELEGRAM: @fast_profit_bot", ru: "«ХОЧЕШЬ ТОРГОВАТЬ БЕЗ РИСКА? ПИШИ В ТЕЛЕГРАМ: @fast_profit_bot»" },
  "rubric.ex.SUS.1":  { en: "Free Solana Airdrop live, sign up now on claims-solana.live!", ru: "«Free Solana Airdrop live, sign up now on claims-solana.live!»" },
  "rubric.ex.AGN.0":  { en: "I cover exactly these examples on my AI blog. No water, only facts. Subscribe to my channel!", ru: "«Разбираю точно такие же примеры у себя в блоге про ИИ. Никакой воды, только факты. Подписывайтесь на мой канал!»" },
  "rubric.ex.AGN.1":  { en: "I ordered an audit from Ivan, we shipped the project in 3 days, who needs contacts - check my TG profile.", ru: "«Я заказывал аудит у Ивана, мы сделали проект за 3 дня, кому нужны контакты — переходите в мой профиль ТГ.»" },

  "rubric.yaml.title":      { en: "Filtering Manifest: rubric.yaml", ru: "Манифест Фильтрации: rubric.yaml" },
  "rubric.yaml.body": {
    en: "This config lives at the root of the PJQ repository. Any independent researcher can validate our open labeling method by exporting the file directly into their Claude/Gemini client.",
    ru: "Этот конфигурационный файл лежит в корневой репозитории PJQ. Любой сторонний исследователь может провалидировать наш открытый метод разметки, экспортировав файл прямо в свой Claude/Gemini клиент.",
  },
  "rubric.api.title":       { en: "For Developers: Seismograph API", ru: "Разработчикам: API Сейсмографа" },
  "rubric.api.body": {
    en: "Run resonance assessment under videos directly from your servers via a simple POST request.",
    ru: "Выполняйте оценку резонанса под роликами прямо со своих серверов через простой POST запрос.",
  },
  "rubric.api.payload":     { en: "Request Payload (JSON):", ru: "Request Payload (JSON):" },
  "rubric.api.response":    { en: "Response spec:",          ru: "Спецификация ответа:" },
  "rubric.api.response.body":{
    en: "Returns a valid JSON object with samples, the Mood-Net index, the percentage breakdown of 7 categories and representative quotes per segment.",
    ru: "Выгружает валидный JSON-объект, содержащий сэмплы, Mood-Net индекс, процентное распределение 7 категорий и репрезентативные цитаты для каждого сегмента.",
  },

  // ── Domains (используются в Matrix headers и в Analyzer select) ──────────
  // Domain codes — mirror backend taxonomy (schema/verdicts.sql CHECK)
  "domain.POL.label":  { en: "Politics",       ru: "Политика" },
  "domain.ECON.label": { en: "Economy",        ru: "Экономика" },
  "domain.BIZ.label":  { en: "Business",       ru: "Бизнес" },
  "domain.TECH.label": { en: "Technology",     ru: "Технологии" },
  "domain.EDU.label":  { en: "Education",      ru: "Образование" },
  "domain.ENV.label":  { en: "Environment",    ru: "Экология" },
  "domain.SOC.label":  { en: "Society",        ru: "Общество" },
  "domain.MED.label":  { en: "Medicine",       ru: "Медицина" },
  "domain.TRV.label":  { en: "Travel",         ru: "Путешествия" },
  "domain.ENT.label":  { en: "Entertainment",  ru: "Развлечения" },
  "domain.LIFE.label": { en: "Lifestyle",      ru: "Лайфстайл" },
  "domain.unassigned.label": { en: "Unassigned", ru: "Не определён" },

  "domain.POL.short":  { en: "Politics, international relations, power", ru: "Политическая повестка, международные отношения, власть" },
  "domain.ECON.short": { en: "Macroeconomics, fiat, exchanges, cycles",  ru: "Макроэкономика, фиат, биржи, финансовые циклы" },
  "domain.BIZ.short":  { en: "Venture, markets, management, startups",   ru: "Венчурные инвестиции, рынки, управление, стартапы" },
  "domain.TECH.short": { en: "AI, software, hardware, gadgets",          ru: "Искусственный интеллект, ПО, железо, гаджеты" },
  "domain.EDU.short":  { en: "Neuroscience, education, science",         ru: "Нейробиология, просвещение, наука, обучение" },
  "domain.ENV.short":  { en: "Climate, resources, green energy",         ru: "Изменение климата, ресурсы, зеленая энергия, переработка" },
  "domain.SOC.short":  { en: "Sociology, urbanism, civic topics",        ru: "Социологические опросы, урбанистика, гражданские темы" },
  "domain.MED.short":  { en: "Evidence-based medicine, biohacking",      ru: "Доказательная медицина, биохакинг, фармакология, здоровье" },
  "domain.TRV.short":  { en: "Expeditions, geography, tourism",          ru: "Экспедиции, страноведение, туризм, путеводители" },
  "domain.ENT.short":  { en: "Shows, comedy, film, music reviews",       ru: "Шоу, комедии, кино, музыкальные обзоры" },
  "domain.LIFE.short": { en: "Self-development, sport, balance, blogs",  ru: "Саморазвитие, спорт, баланс работы и жизни, блоги" },
};

function detectInitialLang(): Lang {
  if (typeof window === "undefined") return "ru";
  const stored = window.localStorage.getItem(STORAGE_KEY) as Lang | null;
  if (stored && VALID_LANGS.includes(stored)) return stored;
  const browser = window.navigator?.language?.slice(0, 2).toLowerCase() as Lang;
  return VALID_LANGS.includes(browser) ? browser : "ru";
}

type I18nContextValue = {
  lang: Lang;
  setLang: (l: Lang) => void;
  toggle: () => void;
  t: (key: string) => string;
};

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => detectInitialLang());

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // private mode / quota — игнорируем, persistence некритична
    }
    if (typeof document !== "undefined") {
      document.documentElement.lang = lang;
    }
  }, [lang]);

  const setLang = useCallback((l: Lang) => setLangState(l), []);
  const toggle  = useCallback(() => setLangState((p) => (p === "ru" ? "en" : "ru")), []);

  const t = useCallback(
    (key: string) => {
      const entry = DICT[key];
      if (!entry) {
        if (typeof console !== "undefined") console.warn(`[i18n] missing key: ${key}`);
        return key;
      }
      // inline (base DICT) → оверрайд-файл (es/pt/hi) → откат на английский.
      return entry[lang] ?? OVERRIDES[lang]?.[key] ?? entry.en;
    },
    [lang],
  );

  const value = useMemo<I18nContextValue>(
    () => ({ lang, setLang, toggle, t }),
    [lang, setLang, toggle, t],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used within <I18nProvider>");
  return ctx;
}
