// Курируемые данные «Полётного листа» — единственный источник правды для
// /flightlog. Правим вручную по мере движения проекта (меняется редко, бэкенд
// не нужен). Двуязычно (en+ru), без привилегии языка. БЕЗ жёстких дат —
// публичные дедлайны это ловушка; стадия + мягкий тег фазы честнее.

import {
  Youtube, ListChecks, Cpu, Workflow, Sparkles, Coins, LineChart, Flame,
  Search, Wallet, Plug2, MessagesSquare, Send, Newspaper, Image as ImageIcon,
  Smartphone, Users, ShieldCheck,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { Lang } from "../i18n";

export type FlightStage = "shipped" | "inflight" | "radar" | "horizon";

// en обязателен (источник отката), остальные языки опциональны — недостающие
// строки откатываются на en во вью (см. pickLang).
type I18nText = { en: string } & Partial<Record<Lang, string>>;

export interface FlightItem {
  id: string;
  stage: FlightStage;
  icon: LucideIcon;
  /** Мягкий тег фазы (напр. "Ф2"), не дата. Опционально. */
  phase?: string;
  title: I18nText;
  desc: I18nText;
  /** Доп. метка-нота, напр. «обсуждается в сообществе». Опционально. */
  note?: I18nText;
}

// Порядок стадий = порядок секций на странице.
export const FLIGHT_STAGES: FlightStage[] = ["shipped", "inflight", "radar", "horizon"];

export const FLIGHT_ITEMS: FlightItem[] = [
  // ─────────────── ОТГРУЖЕНО (shipped) ───────────────
  {
    id: "youtube-analysis", stage: "shipped", icon: Youtube,
    title: { en: "YouTube reception analysis", ru: "Анализ реакций YouTube", es: "Análisis de recepción en YouTube", pt: "Análise de recepção no YouTube", hi: "YouTube प्रतिक्रिया विश्लेषण" },
    desc: {
      en: "Drop any public video URL — PJQ samples its comments and returns an algorithmic verdict on how the audience received it.",
      ru: "Вставь ссылку на публичное видео — PJQ сэмплирует комменты и выдаёт алгоритмический вердикт, как аудитория его приняла.",
      es: "Pega la URL de cualquier vídeo público — PJQ muestrea sus comentarios y devuelve un veredicto algorítmico sobre cómo lo recibió la audiencia.",
      pt: "Cole a URL de qualquer vídeo público — o PJQ amostra seus comentários e retorna um veredicto algorítmico sobre como o público o recebeu.",
      hi: "किसी भी सार्वजनिक वीडियो का URL डालें — PJQ उसकी टिप्पणियों का नमूना लेकर एक एल्गोरिद्मिक फैसला देता है कि दर्शकों ने उसे कैसे लिया।",
    },
  },
  {
    id: "rubric", stage: "shipped", icon: ListChecks,
    title: { en: "7-stance rubric", ru: "7-стансовая рубрика", es: "Rúbrica de 7 posturas", pt: "Rubrica de 7 posturas", hi: "7-रुख रूब्रिक" },
    desc: {
      en: "Every comment is classified into one of seven stances; mood and support are computed strictly from on-topic positions, parasitic noise kept separate.",
      ru: "Каждый коммент относится к одной из семи позиций; настроение и поддержка считаются строго по содержательным стансам, паразитный шум отдельно.",
      es: "Cada comentario se clasifica en una de siete posturas; el ánimo y el apoyo se calculan solo a partir de posiciones sustanciales, el ruido parásito se mantiene aparte.",
      pt: "Cada comentário é classificado em uma de sete posturas; humor e apoio são calculados apenas a partir de posições substanciais, o ruído parasita fica separado.",
      hi: "हर टिप्पणी सात रुखों में से एक में वर्गीकृत होती है; मूड और समर्थन केवल सार्थक रुखों से गिने जाते हैं, परजीवी शोर अलग रखा जाता है।",
    },
  },
  {
    id: "onnx-model", stage: "shipped", icon: Cpu,
    title: { en: "On-device stance model (V6)", ru: "Локальная модель стансов (V6)", es: "Modelo de postura local (V6)", pt: "Modelo de postura local (V6)", hi: "ऑन-डिवाइस रुख मॉडल (V6)" },
    desc: {
      en: "A trained ONNX classifier runs on CPU at the edge — fast, cheap, no per-comment calls to external LLMs.",
      ru: "Обученный ONNX-классификатор крутится на CPU локально — быстро, дёшево, без вызова внешних LLM на каждый коммент.",
      es: "Un clasificador ONNX entrenado corre en CPU localmente — rápido, barato, sin llamadas por comentario a LLM externos.",
      pt: "Um classificador ONNX treinado roda na CPU localmente — rápido, barato, sem chamadas por comentário a LLMs externos.",
      hi: "एक प्रशिक्षित ONNX क्लासिफायर स्थानीय रूप से CPU पर चलता है — तेज़, सस्ता, हर टिप्पणी के लिए बाहरी LLM को कॉल किए बिना।",
    },
  },
  {
    id: "async-queue", stage: "shipped", icon: Workflow,
    title: { en: "Async analysis queue", ru: "Асинхронная очередь анализа", es: "Cola de análisis asíncrona", pt: "Fila de análise assíncrona", hi: "एसिंक्रोनस विश्लेषण कतार" },
    desc: {
      en: "Requests enter a job queue served by parallel workers; the UI shows live position, stage and progress.",
      ru: "Запросы попадают в очередь, которую разгребают параллельные воркеры; интерфейс показывает позицию, стадию и прогресс вживую.",
      es: "Las solicitudes entran en una cola atendida por workers paralelos; la interfaz muestra posición, etapa y progreso en vivo.",
      pt: "As solicitações entram em uma fila atendida por workers paralelos; a interface mostra posição, etapa e progresso ao vivo.",
      hi: "अनुरोध एक कतार में जाते हैं जिसे समानांतर वर्कर संभालते हैं; इंटरफ़ेस स्थिति, चरण और प्रगति लाइव दिखाता है।",
    },
  },
  {
    id: "rich-cards", stage: "shipped", icon: Sparkles,
    title: { en: "Rich verdict cards", ru: "Богатые карточки вердикта", es: "Tarjetas de veredicto enriquecidas", pt: "Cartões de veredicto detalhados", hi: "विस्तृत फैसला कार्ड" },
    desc: {
      en: "Each verdict ships a structured brief: key topics, author's take, tone, target audience and why it's controversial.",
      ru: "К каждому вердикту — структурная карточка: ключевые темы, позиция автора, тон, целевая аудитория и чем спорно.",
      es: "Cada veredicto trae un resumen estructurado: temas clave, postura del autor, tono, público objetivo y por qué es controvertido.",
      pt: "Cada veredicto traz um resumo estruturado: temas-chave, posição do autor, tom, público-alvo e por que é controverso.",
      hi: "हर फैसले के साथ एक संरचित सारांश: मुख्य विषय, लेखक का रुख, लहजा, लक्षित दर्शक और यह क्यों विवादास्पद है।",
    },
  },
  {
    id: "payments", stage: "shipped", icon: Coins,
    title: { en: "Crypto payments, multi-rail", ru: "Крипто-оплата, мульти-рельс", es: "Pagos cripto, multi-red", pt: "Pagamentos cripto, multi-rede", hi: "क्रिप्टो भुगतान, मल्टी-रेल" },
    desc: {
      en: "Top up with USDT on Solana, Ethereum, BNB Chain or Polygon — wallet-connect with amount-based crediting.",
      ru: "Пополнение USDT на Solana, Ethereum, BNB Chain или Polygon — оплата кошельком, начисление по сумме платежа.",
      es: "Recarga con USDT en Solana, Ethereum, BNB Chain o Polygon — conexión de monedero con acreditación según el monto.",
      pt: "Recarregue com USDT na Solana, Ethereum, BNB Chain ou Polygon — conexão de carteira com crédito pelo valor pago.",
      hi: "Solana, Ethereum, BNB Chain या Polygon पर USDT से टॉप-अप करें — वॉलेट-कनेक्ट, राशि के अनुसार क्रेडिट।",
    },
  },
  {
    id: "trends", stage: "shipped", icon: LineChart,
    title: { en: "Audience Trends dashboard", ru: "Дашборд Трендов Аудитории", es: "Panel de Tendencias de Audiencia", pt: "Painel de Tendências de Audiência", hi: "दर्शक रुझान डैशबोर्ड" },
    desc: {
      en: "Two layers: a live global YouTube showcase and our own analyses over time — by category, mood and polarization, down to regions.",
      ru: "Два слоя: живая мировая витрина YouTube и наши анализы во времени — по категориям, настроению и поляризации, вплоть до регионов.",
      es: "Dos capas: una vitrina global de YouTube en vivo y nuestros propios análisis en el tiempo — por categoría, ánimo y polarización, hasta por regiones.",
      pt: "Duas camadas: uma vitrine global do YouTube ao vivo e nossas próprias análises ao longo do tempo — por categoria, humor e polarização, até por regiões.",
      hi: "दो परतें: एक लाइव वैश्विक YouTube शोकेस और समय के साथ हमारे अपने विश्लेषण — श्रेणी, मूड और ध्रुवीकरण के अनुसार, क्षेत्रों तक।",
    },
  },
  {
    id: "controversy", stage: "shipped", icon: Flame,
    title: { en: "Controversy index", ru: "Индекс поляризации", es: "Índice de controversia", pt: "Índice de controvérsia", hi: "विवाद सूचकांक" },
    desc: {
      en: "A polarization score surfaces the videos that split their audience most sharply.",
      ru: "Метрика поляризации выводит наверх видео, которые сильнее всего раскалывают аудиторию.",
      es: "Una puntuación de polarización destaca los vídeos que dividen a su audiencia con más fuerza.",
      pt: "Uma pontuação de polarização destaca os vídeos que mais dividem o público.",
      hi: "एक ध्रुवीकरण स्कोर उन वीडियो को सामने लाता है जो अपने दर्शकों को सबसे तीखे ढंग से बाँटते हैं।",
    },
  },
  {
    id: "seo", stage: "shipped", icon: Search,
    title: { en: "SEO foundation", ru: "SEO-фундамент", es: "Base de SEO", pt: "Base de SEO", hi: "SEO नींव" },
    desc: {
      en: "Clean URLs, per-route prerendered meta, sitemap and soft-404 — every page is its own indexable, shareable card.",
      ru: "Чистые URL, пререндер меты на маршрут, карта сайта и soft-404 — каждая страница это свой индексируемый и шарящийся адрес.",
      es: "URLs limpias, meta prerenderizada por ruta, sitemap y soft-404 — cada página es su propia tarjeta indexable y compartible.",
      pt: "URLs limpas, meta pré-renderizada por rota, sitemap e soft-404 — cada página é seu próprio cartão indexável e compartilhável.",
      hi: "साफ़ URL, हर रूट के लिए प्रीरेंडर मेटा, साइटमैप और soft-404 — हर पृष्ठ अपना खुद का इंडेक्स-योग्य और साझा-योग्य कार्ड है।",
    },
  },
  {
    id: "api-mcp-base", stage: "shipped", icon: Plug2,
    title: { en: "API & MCP, live", ru: "API и MCP, вживую", es: "API y MCP, en vivo", pt: "API e MCP, ao vivo", hi: "API और MCP, लाइव" },
    desc: {
      en: "One core, two transports: a REST API and an MCP endpoint for AI clients — both already serving traffic.",
      ru: "Одно ядро, два транспорта: REST API и MCP-эндпоинт для AI-клиентов — оба уже в работе.",
      es: "Un núcleo, dos transportes: una API REST y un endpoint MCP para clientes de IA — ambos ya en servicio.",
      pt: "Um núcleo, dois transportes: uma API REST e um endpoint MCP para clientes de IA — ambos já em operação.",
      hi: "एक कोर, दो ट्रांसपोर्ट: AI क्लाइंट के लिए एक REST API और एक MCP एंडपॉइंट — दोनों पहले से चालू।",
    },
  },
  {
    id: "contacts-flightlog", stage: "shipped", icon: ShieldCheck,
    title: { en: "Contacts & public flight log", ru: "Контакты и публичный полётный лист", es: "Contacto y bitácora pública", pt: "Contato e roteiro público", hi: "संपर्क और सार्वजनिक रोडमैप" },
    desc: {
      en: "A real contact channel and this very page — where we are and where we're heading, in the open.",
      ru: "Живой канал связи и эта самая страница — где мы и куда движемся, в открытую.",
      es: "Un canal de contacto real y esta misma página — dónde estamos y hacia dónde vamos, a la vista.",
      pt: "Um canal de contato real e esta própria página — onde estamos e para onde vamos, à vista de todos.",
      hi: "एक असली संपर्क चैनल और यही पृष्ठ — हम कहाँ हैं और कहाँ जा रहे हैं, खुले तौर पर।",
    },
  },
  {
    id: "community", stage: "shipped", icon: Users,
    title: { en: "Community kickoff", ru: "Запуск сообщества", es: "Lanzamiento de la comunidad", pt: "Lançamento da comunidade", hi: "समुदाय की शुरुआत" },
    desc: {
      en: "A live Telegram channel and bot — early users gather, feedback flows, daily verdict & trend digests post themselves.",
      ru: "Живой Telegram-канал и бот — собираются ранние пользователи, копится обратная связь, ежедневные дайджесты вердиктов и трендов постятся сами.",
      es: "Un canal y bot de Telegram en vivo — se reúnen los primeros usuarios, fluye el feedback, los resúmenes diarios de veredictos y tendencias se publican solos.",
      pt: "Um canal e bot do Telegram ao vivo — reúnem-se os primeiros usuários, o feedback flui, os resumos diários de veredictos e tendências se publicam sozinhos.",
      hi: "एक लाइव Telegram चैनल और बॉट — शुरुआती उपयोगकर्ता जुटते हैं, फीडबैक आता है, फैसलों और रुझानों के दैनिक सारांश खुद पोस्ट होते हैं।",
    },
  },
  {
    id: "founding-backers", stage: "shipped", icon: Wallet,
    title: { en: "Founding Backers program", ru: "Программа Founding Backers", es: "Programa Founding Backers", pt: "Programa Founding Backers", hi: "Founding Backers कार्यक्रम" },
    desc: {
      en: "Early supporters get bonus credits and early access to new features — a thank-you to those who believed first. Product perks, not a financial instrument.",
      ru: "Ранние сторонники получают бонус-кредиты и ранний доступ к новым фичам — спасибо тем, кто поверил первым. Продуктовые плюшки, не финансовый инструмент.",
      es: "Los primeros seguidores reciben créditos extra y acceso anticipado a nuevas funciones — un gracias a quienes creyeron primero. Ventajas de producto, no un instrumento financiero.",
      pt: "Os primeiros apoiadores recebem créditos bônus e acesso antecipado a novos recursos — um obrigado a quem acreditou primeiro. Vantagens de produto, não um instrumento financeiro.",
      hi: "शुरुआती समर्थकों को बोनस क्रेडिट और नई सुविधाओं तक जल्दी पहुँच मिलती है — उन्हें धन्यवाद जिन्होंने पहले भरोसा किया। उत्पाद लाभ, कोई वित्तीय साधन नहीं।",
    },
  },

  // ─────────────── В ПОЛЁТЕ (inflight) ───────────────
  {
    id: "api-product", stage: "inflight", icon: Plug2, phase: "Ф3",
    title: { en: "API as a product", ru: "API как продукт", es: "API como producto", pt: "API como produto", hi: "उत्पाद के रूप में API" },
    desc: {
      en: "Self-serve keys, plans, public docs and clear rate limits — turning the live API into a real developer offering.",
      ru: "Самостоятельные ключи, тарифы, публичные доки и понятные лимиты — превращаем живой API в полноценный продукт для разработчиков.",
      es: "Claves autoservicio, planes, documentación pública y límites claros — convertir la API en vivo en una verdadera oferta para desarrolladores.",
      pt: "Chaves self-service, planos, documentação pública e limites claros — transformar a API ao vivo em uma verdadeira oferta para desenvolvedores.",
      hi: "स्वयं-सेवा कुंजियाँ, प्लान, सार्वजनिक दस्तावेज़ और स्पष्ट सीमाएँ — लाइव API को डेवलपर्स के लिए एक वास्तविक उत्पाद बनाना।",
    },
  },
  {
    id: "mcp-product", stage: "inflight", icon: Workflow, phase: "Ф3",
    title: { en: "MCP for AI clients", ru: "MCP для AI-клиентов", es: "MCP para clientes de IA", pt: "MCP para clientes de IA", hi: "AI क्लाइंट के लिए MCP" },
    desc: {
      en: "Polish and publish the MCP server so assistants can pull PJQ verdicts natively.",
      ru: "Полировка и публикация MCP-сервера, чтобы ассистенты тянули вердикты PJQ нативно.",
      es: "Pulir y publicar el servidor MCP para que los asistentes obtengan veredictos de PJQ de forma nativa.",
      pt: "Aperfeiçoar e publicar o servidor MCP para que assistentes obtenham veredictos do PJQ nativamente.",
      hi: "MCP सर्वर को निखारना और प्रकाशित करना ताकि असिस्टेंट PJQ के फैसले मूल रूप से ले सकें।",
    },
  },

  // ─────────────── НА РАДАРЕ (radar) ───────────────
  {
    id: "reddit", stage: "radar", icon: MessagesSquare, phase: "Ф4",
    title: { en: "Reddit as a source", ru: "Reddit как источник", es: "Reddit como fuente", pt: "Reddit como fonte", hi: "स्रोत के रूप में Reddit" },
    desc: {
      en: "Extend analysis beyond YouTube to Reddit threads — the same rubric, a new comment surface.",
      ru: "Расширяем анализ за пределы YouTube на треды Reddit — та же рубрика, новая площадка комментов.",
      es: "Extender el análisis más allá de YouTube a los hilos de Reddit — la misma rúbrica, una nueva superficie de comentarios.",
      pt: "Estender a análise além do YouTube para os tópicos do Reddit — a mesma rubrica, uma nova superfície de comentários.",
      hi: "विश्लेषण को YouTube से आगे Reddit थ्रेड्स तक बढ़ाना — वही रूब्रिक, टिप्पणियों की नई सतह।",
    },
  },
  {
    id: "telegram", stage: "radar", icon: Send, phase: "Ф4",
    title: { en: "Telegram as a source", ru: "Telegram как источник", es: "Telegram como fuente", pt: "Telegram como fonte", hi: "स्रोत के रूप में Telegram" },
    desc: {
      en: "Read reception under public Telegram channel posts and feed it through the same pipeline.",
      ru: "Читаем реакции под постами публичных Telegram-каналов и прогоняем через тот же конвейер.",
      es: "Leer la recepción bajo las publicaciones de canales públicos de Telegram y pasarla por el mismo pipeline.",
      pt: "Ler a recepção sob as publicações de canais públicos do Telegram e passá-la pelo mesmo pipeline.",
      hi: "सार्वजनिक Telegram चैनलों की पोस्ट के नीचे प्रतिक्रिया पढ़ना और उसे उसी पाइपलाइन से गुज़ारना।",
    },
  },

  // ─────────────── ГОРИЗОНТ (horizon) ───────────────
  {
    id: "news", stage: "horizon", icon: Newspaper,
    title: { en: "News & comment sections", ru: "Новости и комментарии", es: "Noticias y comentarios", pt: "Notícias e comentários", hi: "समाचार और टिप्पणियाँ" },
    desc: {
      en: "Reception of news pieces and the discussions underneath them.",
      ru: "Приём новостных материалов и обсуждений под ними.",
      es: "Recepción de piezas de noticias y de las discusiones bajo ellas.",
      pt: "Recepção de matérias de notícias e das discussões abaixo delas.",
      hi: "समाचार सामग्री और उनके नीचे की चर्चाओं की प्रतिक्रिया।",
    },
  },
  {
    id: "x-twitter", stage: "horizon", icon: MessagesSquare,
    title: { en: "X / Twitter as a source", ru: "X / Twitter как источник", es: "X / Twitter como fuente", pt: "X / Twitter como fonte", hi: "स्रोत के रूप में X / Twitter" },
    desc: {
      en: "Replies and quotes on X — last in line, as its API is the most restricted and costly.",
      ru: "Ответы и цитаты в X — последним в очереди, его API самый закрытый и дорогой.",
      es: "Respuestas y citas en X — el último de la fila, ya que su API es la más restringida y costosa.",
      pt: "Respostas e citações no X — o último da fila, já que sua API é a mais restrita e cara.",
      hi: "X पर जवाब और उद्धरण — कतार में आखिरी, क्योंकि इसका API सबसे प्रतिबंधित और महँगा है।",
    },
  },
  {
    id: "nft-membership", stage: "horizon", icon: ImageIcon,
    title: { en: "NFT membership badges", ru: "NFT-бейджи участника", es: "Insignias NFT de membresía", pt: "Selos NFT de membro", hi: "NFT सदस्यता बैज" },
    desc: {
      en: "Optional on-chain membership/badges for early supporters.",
      ru: "Опциональные on-chain бейджи/мембершип для ранних сторонников.",
      es: "Membresía/insignias on-chain opcionales para los primeros seguidores.",
      pt: "Membresia/selos on-chain opcionais para os primeiros apoiadores.",
      hi: "शुरुआती समर्थकों के लिए वैकल्पिक ऑन-चेन सदस्यता/बैज।",
    },
    note: { en: "under community discussion", ru: "обсуждается в сообществе", es: "en debate de la comunidad", pt: "em debate na comunidade", hi: "समुदाय में चर्चाधीन" },
  },
  {
    id: "markov", stage: "horizon", icon: LineChart,
    title: { en: "Trend prediction (Markov)", ru: "Предсказание трендов (Марков)", es: "Predicción de tendencias (Markov)", pt: "Previsão de tendências (Markov)", hi: "रुझान पूर्वानुमान (मार्कोव)" },
    desc: {
      en: "Modeling how moods and categories shift over time to anticipate where attention moves next.",
      ru: "Моделирование, как настроения и категории меняются во времени, чтобы предугадывать, куда сместится внимание.",
      es: "Modelar cómo cambian los ánimos y las categorías en el tiempo para anticipar hacia dónde se mueve la atención.",
      pt: "Modelar como humores e categorias mudam ao longo do tempo para antecipar para onde a atenção se move.",
      hi: "समय के साथ मूड और श्रेणियाँ कैसे बदलते हैं, इसका मॉडल बनाकर अनुमान लगाना कि ध्यान आगे कहाँ जाएगा।",
    },
    note: { en: "exploratory", ru: "поисковое", es: "exploratorio", pt: "exploratório", hi: "प्रायोगिक" },
  },
  {
    id: "mobile", stage: "horizon", icon: Smartphone,
    title: { en: "Mobile experience", ru: "Мобильный опыт", es: "Experiencia móvil", pt: "Experiência móvel", hi: "मोबाइल अनुभव" },
    desc: {
      en: "A dedicated mobile/PWA experience once the core surfaces settle.",
      ru: "Отдельный мобильный/PWA-опыт, когда устаканятся основные экраны.",
      es: "Una experiencia móvil/PWA dedicada una vez que se asienten las pantallas principales.",
      pt: "Uma experiência móvel/PWA dedicada quando as telas principais se estabilizarem.",
      hi: "मुख्य स्क्रीन स्थिर होने पर एक समर्पित मोबाइल/PWA अनुभव।",
    },
  },
];
