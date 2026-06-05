import { Buffer } from 'buffer';
// @solana/web3.js рассчитывает на глобальный Buffer (Node-наследие). Vite в
// браузере его не даёт — полифиллим заранее. Сам кошелёк-стек грузится лениво
// (только в Кабинете, см. CabinetView), но Buffer держим eager: он крошечный и
// должен стоять ДО eval ленивого чанка с web3.js.
(window as unknown as { Buffer: typeof Buffer }).Buffer ??= Buffer;

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { I18nProvider } from './i18n';
import { AuthProvider } from './auth/AuthContext';
import { ThemeProvider } from './theme/ThemeContext';
import { migrateLegacyUrl } from './router';
import './index.css';
// Noto Sans Devanagari — само-хостед шрифт для хинди (деванагари). Подключён как
// fallback в конце --font-sans/--font-mono (см. index.css): латиница/кириллица
// берут системный, символы деванагари добираются отсюда. @fontsource раздаёт
// сабсеты с unicode-range — woff2 деванагари качается лениво, только при хинди.
import '@fontsource/noto-sans-devanagari/400.css';
import '@fontsource/noto-sans-devanagari/700.css';
// CSS кошелёк-модалки — eager (а не внутри ленивого SolanaProvider), иначе Vite
// делает из него async-CSS-чанк и ложно реджектит его preload, валя lazy Кабинет.
// 4.8КБ в общий бандл, JS @solana остаётся ленивым.
import '@solana/wallet-adapter-react-ui/styles.css';

// Устаревший index.html после деплоя может ссылаться на старые имена чанков —
// Vite кидает vite:preloadError. Перезагружаем один раз (флаг против цикла),
// чтобы подтянуть свежий бандл вместо белого экрана.
window.addEventListener('vite:preloadError', () => {
  if (!sessionStorage.getItem('pjq-preload-reloaded')) {
    sessionStorage.setItem('pjq-preload-reloaded', '1');
    window.location.reload();
  }
});

// Чистим старые hash-ссылки (#/analyzer) и залипший ?cb ДО первого рендера,
// чтобы роутер сразу читал чистый путь без визуального скачка.
migrateLegacyUrl();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <I18nProvider>
        <AuthProvider>
          <App />
        </AuthProvider>
      </I18nProvider>
    </ThemeProvider>
  </StrictMode>,
);
