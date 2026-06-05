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
