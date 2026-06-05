import { useState } from "react";
import {
  FileText,
  HelpCircle,
  Copy,
  Check,
  ChevronRight,
} from "lucide-react";
import { useI18n } from "../i18n";

export default function RubricView() {
  const { t } = useI18n();
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [activeCategoryDetail, setActiveCategoryDetail] = useState<string>("SUP");

  const triggerCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedCode(id);
    setTimeout(() => setCopiedCode(null), 1500);
  };

  const categoryCodes = ["SUP", "AGA", "NEU", "THIN", "OFF", "SUS", "AGN"] as const;
  const inFormulaSet = new Set(["SUP", "AGA", "NEU"]);

  const rubricYamlContent = `version: "1.2"
observatory: "PJQ — Public Judgment Quotient"
classification_rubric:
  SUP:
    name: "Support"
    weight_formula: 1.0
    indicator_keywords: ["agree", "exactly", "deep analysis", "confirmed", "right"]
  AGA:
    name: "Against / Critical"
    weight_formula: -1.0
    indicator_keywords: ["disagree", "mistake", "cliche", "actually not", "debunk"]
  NEU:
    name: "Neutral"
    weight_formula: 0.0
    indicator_keywords: ["on-topic question", "why", "on one hand", "source"]
  THIN:
    name: "Thin Positive"
    influence_on_net: false
    indicator_keywords: ["like", "love", "top", "great", "fire"]
  OFF:
    name: "Offtopic"
    influence_on_net: false
    indicator_keywords: ["audio", "edit", "mic", "music", "jacket"]
  SUS:
    name: "Inorganic / Bot"
    influence_on_net: false
    indicator_keywords: ["airdrop", "telegram", "fast money", "free"]
  AGN:
    name: "Own Agenda"
    influence_on_net: false
    indicator_keywords: ["subscribe to me", "my channel", "doing reviews"]`;

  const requestPayloadExample = `{
  "title": "How brain plasticity saves from...",
  "source": "Sci-Outreach",
  "domain": "EDU",
  "sourceTier": "independent",
  "rawComments": "Useful breakdown... \\n This is clickbait... \\n Great!",
  "runRealAI": true
}`;

  const currentCode = activeCategoryDetail;
  const currentInFormula = inFormulaSet.has(currentCode);

  return (
    <div className="space-y-12 py-6 text-zinc-300" id="rubric-container">

      {/* Introduction */}
      <section className="space-y-4 max-w-4xl">
        <div className="flex items-center gap-2">
          <FileText className="h-5 w-5 text-emerald-400" />
          <h2 className="text-xl font-sans font-bold text-white tracking-tight">{t("rubric.title")}</h2>
        </div>
        <p className="text-xs sm:text-sm text-zinc-400 font-sans leading-relaxed">
          {t("rubric.intro")}
        </p>
      </section>

      {/* Math Formula */}
      <section className="bg-zinc-950 border border-zinc-900 rounded-xl p-6 space-y-4 max-w-4xl relative overflow-hidden">
        <div className="absolute top-0 right-0 p-4 shrink-0 font-mono text-[9px] text-zinc-600 uppercase">
          {t("rubric.formula.tag")}
        </div>

        <h3 className="text-xs font-mono text-zinc-300 tracking-wider font-bold uppercase">{t("rubric.formula.title")}</h3>
        <p className="text-xs font-sans text-zinc-400 leading-relaxed">
          {t("rubric.formula.body")}
        </p>

        <div className="bg-zinc-900/40 border border-zinc-850 p-6 rounded-lg text-center font-mono text-sm sm:text-base text-zinc-100 flex flex-col items-center justify-center space-y-2">
          <div className="flex items-center gap-3">
            <span className="font-bold text-emerald-400">Mood-Net</span>
            <span>=</span>
            <div className="flex flex-col items-center">
              <span className="border-b border-zinc-650 px-4 pb-1">SUP — AGA</span>
              <span className="pt-1">SUP + AGA + NEU</span>
            </div>
          </div>
          <span className="text-[10px] text-zinc-500 mt-2">{t("rubric.formula.range")}</span>
        </div>
      </section>

      {/* Interactive Rubric Directory */}
      <section className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start max-w-7xl">

        {/* Left tabs */}
        <div className="md:col-span-4 bg-zinc-950 border border-zinc-900 rounded-xl p-4 space-y-2">
          <span className="text-[10px] font-mono text-zinc-500 tracking-wider uppercase block mb-3 px-1">{t("rubric.directory")}</span>

          <div className="space-y-1">
            {categoryCodes.map((code) => {
              const active = activeCategoryDetail === code;
              const inFormula = inFormulaSet.has(code);
              return (
                <button
                  key={code}
                  onClick={() => setActiveCategoryDetail(code)}
                  className={`w-full text-left p-3 rounded-lg text-xs font-sans transition-all duration-150 flex items-center justify-between cursor-pointer ${
                    active
                      ? "bg-zinc-850 text-white border border-zinc-700/50"
                      : "text-zinc-400 hover:text-white hover:bg-zinc-900/50"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className={`text-[9px] font-mono font-bold px-1.5 py-0.5 rounded leading-none ${
                      inFormula ? "bg-emerald-500/10 text-emerald-400" : "bg-zinc-900 text-zinc-500"
                    }`}>
                      {code}
                    </span>
                    <span className="font-bold truncate">{t(`cat.${code}.short`)}</span>
                  </div>
                  <ChevronRight className="h-3.5 w-3.5 text-zinc-600" />
                </button>
              );
            })}
          </div>
        </div>

        {/* Right detail */}
        <div className="md:col-span-8 bg-zinc-950 border border-zinc-900 rounded-xl p-6 min-h-[350px]">
          <div className="space-y-5">
            <div className="flex justify-between items-start border-b border-zinc-900 pb-3 flex-wrap gap-2">
              <div>
                <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest block">{t("rubric.detail.heading")}</span>
                <h3 className="text-base font-bold text-white font-sans mt-0.5">{t(`cat.${currentCode}.full`)}</h3>
              </div>
              <span className={`text-[10px] font-mono px-2.5 py-1 rounded font-bold uppercase ${
                currentInFormula ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20" : "bg-zinc-900 text-zinc-500 border border-zinc-850"
              }`}>
                {currentInFormula ? t("common.in_formula") : t("common.not_in_formula")}
              </span>
            </div>

            <div className="space-y-4 text-xs font-sans">
              <div className="space-y-1">
                <span className="text-[10px] uppercase font-mono text-zinc-500 block font-semibold">{t("rubric.detail.core")}</span>
                <p className="text-zinc-300 leading-relaxed font-sans">{t(`cat.${currentCode}.desc.long`)}</p>
              </div>

              <div className="space-y-1">
                <span className="text-[10px] uppercase font-mono text-zinc-500 block font-semibold">{t("rubric.detail.rules")}</span>
                <p className="text-zinc-400 leading-relaxed font-sans">{t(`cat.${currentCode}.rules`)}</p>
              </div>

              <div className="space-y-2 pt-2">
                <span className="text-[10px] uppercase font-mono text-zinc-500 block font-semibold">{t("rubric.detail.examples")}</span>
                <div className="space-y-2.5">
                  {[0, 1].map((idx) => (
                    <div key={idx} className="p-3 bg-zinc-900/40 border border-zinc-900 rounded-lg text-zinc-350 italic text-[11px] leading-relaxed">
                      {t(`rubric.ex.${currentCode}.${idx}`)}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

      </section>

      {/* rubric.yaml + API docs */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start max-w-7xl pt-4 border-t border-zinc-900">

        <div className="space-y-4">
          <div className="space-y-1">
            <h3 className="text-sm font-mono text-white tracking-wider font-bold uppercase">{t("rubric.yaml.title")}</h3>
            <p className="text-xs text-zinc-400 font-sans leading-relaxed">
              {t("rubric.yaml.body")}
            </p>
          </div>

          <div className="bg-zinc-950 rounded-xl border border-zinc-900 relative p-4 font-mono text-[10px]">
            <button
              onClick={() => triggerCopy(rubricYamlContent, "yaml")}
              className="absolute top-3 right-3 p-1 text-zinc-600 hover:text-zinc-300 transition-colors cursor-pointer"
              title={t("common.copy")}
            >
              {copiedCode === "yaml" ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            </button>
            <pre className="text-zinc-400 overflow-x-auto">
              {rubricYamlContent}
            </pre>
          </div>
        </div>

        <div className="space-y-4">
          <div className="space-y-1">
            <h3 className="text-sm font-mono text-white tracking-wider font-bold uppercase">{t("rubric.api.title")}</h3>
            <p className="text-xs text-zinc-400 font-sans leading-relaxed">
              {t("rubric.api.body")}
            </p>
          </div>

          <div className="bg-zinc-950 rounded-xl border border-zinc-900 p-5 space-y-4 font-mono text-[11px]">

            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded font-bold uppercase text-[9px]">
                POST
              </span>
              <span className="text-zinc-200 font-semibold text-[10.5px]">/api/v1/classify</span>
            </div>

            <div className="space-y-2">
              <span className="text-zinc-500 block text-[9.5px] uppercase font-bold">{t("rubric.api.payload")}</span>
              <div className="bg-zinc-900 p-3 rounded border border-zinc-850 relative text-[10px] text-zinc-400 overflow-x-auto">
                <pre>{requestPayloadExample}</pre>
                <button
                  onClick={() => triggerCopy(requestPayloadExample, "req")}
                  className="absolute top-2 right-2 p-1 text-zinc-650 hover:text-zinc-400 cursor-pointer"
                  title={t("common.copy")}
                >
                  {copiedCode === "req" ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                </button>
              </div>
            </div>

            <div className="p-3 bg-zinc-900/40 border border-zinc-900 rounded font-sans text-xs text-zinc-400 leading-relaxed">
              <div className="font-semibold text-zinc-300 font-mono text-[10px] uppercase mb-1 flex items-center gap-1.5">
                <HelpCircle className="h-3 w-3" />
                {t("rubric.api.response")}
              </div>
              {t("rubric.api.response.body")}
            </div>

          </div>
        </div>

      </section>

    </div>
  );
}
