import type { ClassifyMode } from "./api/types";

export interface CategoryDetail {
  count: number;
  percentage: number;
  label: string;
}

// Backend uses semi_official (with underscore) in schema/verdicts.sql CHECK
// constraint. Domain codes also follow backend taxonomy: POL/ECON/BIZ/TECH/
// EDU/ENV/SOC/MED/TRV/ENT/LIFE + unassigned. Don't drift apart - any rename
// here MUST be mirrored in schema/verdicts.sql or live API responses will
// fail validation.

export type SourceTier = "official" | "semi_official" | "independent" | "unassigned";

export type DomainCode =
  | "POL"
  | "ECON"
  | "BIZ"
  | "TECH"
  | "EDU"
  | "ENV"
  | "SOC"
  | "MED"
  | "TRV"
  | "ENT"
  | "LIFE"
  | "unassigned";

export interface AnalysisResult {
  id: string;
  title: string;
  source: string;
  domain: string;
  sourceTier: SourceTier;
  sampleSize: number;
  moodNet: number;
  moodCI?: number;       // 95% доверительный интервал mood (±), из ошибки выборки
  opinionPoolSize: number;
  signalNoiseRatio: number;
  inorganicRatio: number;
  categories: {
    [key: string]: CategoryDetail;
  };
  quotes: {
    [key: string]: string[];
  };
  analyzedAt: string;
  mode?: ClassifyMode;   // режим замера (scout/standard/deep); пусто для featured/demo
}

// Идентичность записи в архиве = пара (видео, режим). id остаётся чистым
// external_id (его ждут экран вердикта и dashboard API), а режим различает
// standard- и deep-замер одного видео — иначе они схлопываются в одну строку.
export function analysisKey(item: Pick<AnalysisResult, "id" | "mode">): string {
  return item.mode ? `${item.id}__${item.mode}` : item.id;
}

export interface DomainMeta {
  code: DomainCode;
  label: string;
  icon: string;
  description: string;
}

export interface CabinetTransaction {
  id: string;
  timestamp: string;
  action: string;
  amount: string;
  status: "completed" | "pending" | "failed";
  hash?: string;
}
