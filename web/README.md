# pjq-web

The web client for **PJQ — Public Judgment Quotient**, an observatory of public
media reception. SPA built with Vite + React 19 + Tailwind 4, talking to the
hosted PJQ backend over `/api/v1/*` (REST) and `/mcp/` (MCP).

> This is part of the [PJQ public repository](../README.md). See the root README
> for the project overview, and [`../docs/`](../docs) for the API and MCP
> reference.

## Structure

```
src/
  App.tsx            tab router (landing / analyzer / matrix / cabinet / rubric / …)
  main.tsx           entry point (createRoot)
  index.css          Tailwind entry
  types.ts           the AnalysisResult model and related types
  i18n/              lightweight 5-language i18n (ru / en / es / pt / hi)
  components/        views: Landing, Analyzer, Matrix, Cabinet, Rubric, FlightLog,
                     Contact, NotFound, Header, Footer, LangSwitcher, …
  wallet/            crypto pay buttons (Solana + EVM) for prepaid credits
  legal-data/        privacy / terms (EN + RU)
  roadmap-data/      the public flight-log roadmap
```

## Local development

```bash
npm install
npm run dev          # http://localhost:5173
```

By default the dev server proxies `/api` and `/mcp` to the hosted backend. To
point at a different backend, copy `.env.example` and set `VITE_API_TARGET`
(dev proxy) or `VITE_API_BASE` (direct fetch base URL).

## Build

```bash
npm run build        # → dist/  (static assets + build-time SEO prerender)
```

The build emits pure static files (no Node at runtime). Serve `dist/` from any
static host or CDN with an SPA fallback (rewrite unknown paths to `index.html`);
the API lives at `/api/v1/*` and MCP at `/mcp/`.
