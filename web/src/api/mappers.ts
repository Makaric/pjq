// Маппинг snake_case-ответов FastAPI в camelCase-типы UI. В одном месте,
// чтобы при изменении схемы бэка править только тут.
//
// Формулы opinionPoolSize / signalNoiseRatio / inorganicRatio сверены
// с тремя seed-кейсами POL/BIZ/EDU из data.ts — совпадают с точностью
// до округления, не разлетится при подключении живых вердиктов.

import { AnalysisResult, CategoryDetail } from "../types";
import {
  BackendDashboard,
  BackendExemplar,
  BackendFeaturedItem,
  BackendMatrixCell,
  BackendVerdictBlock,
  BackendVideoListRow,
  ClassifyMode,
} from "./types";
import { GridCell } from "../data";

const CATEGORY_LABELS_RU: Record<string, string> = {
  SUP: "Поддержка по сути",
  AGA: "Против / Фактчекинг",
  NEU: "Нейтрально",
  THIN: "Тонкий позитив",
  OFF: "Не по теме",
  SUS: "Неорганика",
  AGN: "Своя повестка",
};

const CATEGORY_ORDER = ["SUP", "AGA", "NEU", "THIN", "OFF", "SUS", "AGN"] as const;

// 95% доверительный интервал mood_net из ошибки выборки. mood = ps - pa, где
// ps/pa — доли SUP/AGA внутри opinion-пула (SUP+AGA+NEU). Для мультиномиального
// сэмпла Var(ps - pa) = [ps(1-ps) + pa(1-pa) + 2·ps·pa] / n_op. Возвращаем ±1.96·SE.
// Классификатор детерминирован, поэтому весь разброс повторных прогонов = эта
// ошибка выборки; больше n_op -> уже интервал.
export function moodNetCI(
  pctSup: number, pctAga: number, pctNeu: number, nSampled: number,
): number {
  const base = pctSup + pctAga + pctNeu;
  const nOp = Math.round((base / 100) * nSampled);
  if (nOp <= 0 || base <= 0) return 0;
  const ps = pctSup / base;
  const pa = pctAga / base;
  const variance = (ps * (1 - ps) + pa * (1 - pa) + 2 * ps * pa) / nOp;
  return Math.min(1, 1.96 * Math.sqrt(variance));
}

interface PctSource {
  pct_sup?: number | null;
  pct_aga?: number | null;
  pct_neu?: number | null;
  pct_thin?: number | null;
  pct_off?: number | null;
  pct_sus?: number | null;
  pct_agn?: number | null;
}

const pctMap = (src: PctSource): Record<string, number> => ({
  SUP: src.pct_sup ?? 0,
  AGA: src.pct_aga ?? 0,
  NEU: src.pct_neu ?? 0,
  THIN: src.pct_thin ?? 0,
  OFF: src.pct_off ?? 0,
  SUS: src.pct_sus ?? 0,
  AGN: src.pct_agn ?? 0,
});

function buildCategories(
  src: PctSource,
  sampleSize: number,
): Record<string, CategoryDetail> {
  const pcts = pctMap(src);
  const out: Record<string, CategoryDetail> = {};
  for (const code of CATEGORY_ORDER) {
    const pct = pcts[code] ?? 0;
    out[code] = {
      count: Math.round((pct / 100) * sampleSize),
      percentage: Math.round(pct),
      label: CATEGORY_LABELS_RU[code] ?? code,
    };
  }
  return out;
}

function formatTimestamp(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function emptyQuotes(): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const code of CATEGORY_ORDER) out[code] = [];
  return out;
}

function quotesFromExemplars(exemplars: BackendExemplar[]): Record<string, string[]> {
  const out = emptyQuotes();
  for (const ex of exemplars) {
    const stance = (ex.stance ?? "").toUpperCase();
    if (out[stance]) out[stance].push(ex.quote);
  }
  return out;
}

export function mapVideoListRow(row: BackendVideoListRow): AnalysisResult {
  const sampleSize = row.n_sampled ?? 0;
  const opinionPoolSize = Math.round(
    ((row.pct_sup ?? 0) + (row.pct_aga ?? 0) + (row.pct_neu ?? 0)) / 100 * sampleSize,
  );
  return {
    id: row.external_id,
    title: row.title || "(без названия)",
    source: row.channel_name || "—",
    domain: row.domain || "unassigned",
    sourceTier: row.source_tier,
    sampleSize,
    moodNet: row.mood_net ?? 0,
    moodCI: moodNetCI(row.pct_sup ?? 0, row.pct_aga ?? 0, row.pct_neu ?? 0, sampleSize),
    opinionPoolSize,
    signalNoiseRatio: sampleSize > 0 ? opinionPoolSize / sampleSize : 0,
    inorganicRatio: ((row.pct_sus ?? 0) + (row.pct_agn ?? 0)) / 100,
    categories: buildCategories(row, sampleSize),
    quotes: emptyQuotes(),  // подтягивается lazy через /videos/{id}/dashboard
    analyzedAt: formatTimestamp(row.classified_at),
  };
}

export function mapDashboard(d: BackendDashboard): AnalysisResult {
  const v = d.video;
  const verdict: BackendVerdictBlock | null = d.verdict;
  const sampleSize = verdict?.n_sampled ?? 0;
  const opinionPoolSize = verdict
    ? Math.round(
        ((verdict.pct_sup ?? 0) + (verdict.pct_aga ?? 0) + (verdict.pct_neu ?? 0))
        / 100 * sampleSize,
      )
    : 0;
  return {
    id: v.external_id,
    title: v.title || "(без названия)",
    source: v.channel_name || "—",
    domain: v.domain || "unassigned",
    sourceTier: v.source_tier,
    sampleSize,
    moodNet: verdict?.mood_net ?? 0,
    moodCI: verdict
      ? moodNetCI(verdict.pct_sup ?? 0, verdict.pct_aga ?? 0, verdict.pct_neu ?? 0, sampleSize)
      : 0,
    opinionPoolSize,
    signalNoiseRatio: sampleSize > 0 ? opinionPoolSize / sampleSize : 0,
    inorganicRatio: verdict
      ? ((verdict.pct_sus ?? 0) + (verdict.pct_agn ?? 0)) / 100
      : 0,
    categories: verdict ? buildCategories(verdict, sampleSize) : buildCategories({}, 0),
    quotes: quotesFromExemplars(d.exemplars ?? []),
    analyzedAt: formatTimestamp(verdict?.snapshot_at ?? d.history?.latest_at ?? null),
    mode: normalizeMode(verdict?.mode),
  };
}

// Режим снимка из бэка → ClassifyMode | undefined (мусор/legacy = undefined).
function normalizeMode(raw: unknown): ClassifyMode | undefined {
  return raw === "scout" || raw === "standard" || raw === "deep" ? raw : undefined;
}

export function mapMatrixCells(cells: BackendMatrixCell[]): GridCell[] {
  return cells.map((c) => ({
    domain: c.domain,
    sourceTier: c.source_tier,
    moodNet: c.avg_mood_net ?? null,
    count: c.n_videos ?? 0,
  }));
}

export function mapFeaturedItem(f: BackendFeaturedItem): AnalysisResult {
  const sampleSize = f.n_sampled ?? 0;
  const opinionPoolSize = Math.round(
    ((f.pct_sup ?? 0) + (f.pct_aga ?? 0) + (f.pct_neu ?? 0)) / 100 * sampleSize,
  );
  return {
    id: f.external_id,
    title: f.title || "(без названия)",
    source: f.channel_name || "—",
    domain: f.domain || "unassigned",
    sourceTier: f.source_tier,
    sampleSize,
    moodNet: f.mood_net ?? 0,
    moodCI: moodNetCI(f.pct_sup ?? 0, f.pct_aga ?? 0, f.pct_neu ?? 0, sampleSize),
    opinionPoolSize,
    signalNoiseRatio: sampleSize > 0 ? opinionPoolSize / sampleSize : 0,
    inorganicRatio: ((f.pct_sus ?? 0) + (f.pct_agn ?? 0)) / 100,
    categories: buildCategories(f, sampleSize),
    quotes: quotesFromExemplars(f.exemplars ?? []),
    analyzedAt: formatTimestamp(f.snapshot_at),
  };
}
