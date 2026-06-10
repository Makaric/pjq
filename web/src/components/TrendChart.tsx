// PJQ — движок линейного графика Витрины на recharts (v3).
// Раньше тут был самопальный SVG (ручные getX/getY, path'ы, расчёт осей и crosshair).
// Визуал сохранён один в один: стек-площади (лидер сверху) / наложенные линии с
// разрывами, неоновые градиентные заливки, пунктирная сетка, crosshair по ховеру,
// клик = выбор бакета, dimming категорий по ховеру легенды, значения у правого края,
// кастомный тултип. Данные те же (TrendPoint[] из бэка/мока), бэк не трогаем.
import {
  ResponsiveContainer,
  ComposedChart,
  Area,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  LabelList,
} from "recharts";
import { Period, TrendPoint } from "../data/trendsMock";

// id градиента из имени категории (пробелы/& выкидываем — как в старом SVG).
const gradId = (cat: string): string => `pjq-grad-${cat.replace(/[\s&]/g, "")}`;

export interface TrendChartProps {
  points: TrendPoint[];
  // Порядок отрисовки серий: для стека — снизу вверх (лидер последний = сверху);
  // для линий — порядок наложения. Совпадает со старым stackOrder.
  seriesOrder: string[];
  // Категории для тултипа (лидер первый) — порядок строк в попапе.
  tooltipCategories: string[];
  stacked: boolean;
  yLo: number;
  yHi: number;
  yScale?: "linear" | "log"; // log → сравнение категорий разного масштаба
  colors: Record<string, string>;
  catLabel: (c: string) => string;
  formatValue: (v: number) => string;
  fmtBucket: (per: Period, ts?: string, fallback?: string) => string;
  period: Period;
  selectedIdx: number | null;
  onSelectIdx: (i: number) => void;
  hoveredCategory: string | null;
  currentIdx: number;
  t: (k: string) => string;
}

export default function TrendChart({
  points,
  seriesOrder,
  tooltipCategories,
  stacked,
  yLo,
  yHi,
  yScale = "linear",
  colors,
  catLabel,
  formatValue,
  fmtBucket,
  period,
  selectedIdx,
  onSelectIdx,
  hoveredCategory,
  currentIdx,
  t,
}: TrendChartProps) {
  const numPoints = points.length;

  // Строки для recharts: __idx (ось X, числовой ключ бакета) + значение на категорию.
  // Стек требует чисел (отсутствие → 0); линии рвём на пропусках (отсутствие → undefined).
  const rows = points.map((p, i) => {
    const row: Record<string, number | string | undefined> = { __idx: i };
    for (const cat of seriesOrder) {
      const v = p.values[cat];
      row[cat] = v !== undefined ? v : stacked ? 0 : undefined;
    }
    return row;
  });

  // Y-тики: log → степени десятки yLo..yHi (yLo/yHi уже округлены до 10^n);
  // linear → 5 ровных отметок yLo..yHi (как старая gridTicks [0,.25,.5,.75,1]).
  const isLog = yScale === "log" && yLo > 0 && yHi > yLo;
  const yTicks = isLog
    ? (() => {
        const ticks: number[] = [];
        for (let v = yLo; v <= yHi + 1e-9; v *= 10) ticks.push(v);
        return ticks;
      })()
    : [0, 0.25, 0.5, 0.75, 1].map((r) => yLo + r * (yHi - yLo));

  // Прореживание X-подписей: при почасовом окне точек до 24 — каждый N-й + правый край.
  const xTickStep = Math.max(1, Math.ceil(numPoints / 8));
  const showXTick = (i: number) => i % xTickStep === 0 || i === numPoints - 1;

  // ── Кастомный X-тик: локализованная подпись + точка у оси, выбранный = emerald ──
  const renderXTick = (props: any) => {
    const { x, y, payload } = props;
    const i = Number(payload?.value);
    const pt = points[i];
    if (!pt) return <g />;
    const isSelected = selectedIdx === i;
    const label = fmtBucket(period, pt.ts, pt.bucket);
    return (
      <g>
        <circle cx={x} cy={y - 8} r={isSelected ? 3 : 1.5} fill={isSelected ? "#10b981" : "#27272a"} />
        {(showXTick(i) || isSelected) && (
          <text
            x={x}
            y={y + 8}
            textAnchor="middle"
            fill={isSelected ? "#10b981" : "#52525b"}
            fontFamily="monospace"
            fontSize="9.5"
            fontWeight={isSelected ? "bold" : "normal"}
            className="select-none"
          >
            {label}
          </text>
        )}
      </g>
    );
  };

  // ── Лейбл текущего значения у правого конца линии (только последний бакет) ──
  const renderEndLabel = (cat: string, color: string) => (props: any) => {
    const { x, y, value, index } = props;
    if (index !== currentIdx || value === undefined || value === null) return <g />;
    return (
      <text
        x={x + 8}
        y={y + 3}
        textAnchor="start"
        fill={color}
        fontFamily="monospace"
        fontSize="9.5"
        fontWeight="bold"
        className="pointer-events-none select-none"
        style={{ paintOrder: "stroke", stroke: "#09090b", strokeWidth: 3 }}
      >
        {formatValue(Number(value))}
      </text>
    );
  };

  // ── Кастомный тултип: бакет + значения по категориям + сумма (как старый) ──
  const renderTooltip = (props: any) => {
    if (!props?.active || props.label === undefined || props.label === null) return null;
    const i = Number(props.label);
    const pt = points[i];
    if (!pt) return null;
    const total = tooltipCategories.reduce((s, c) => s + (pt.values[c] || 0), 0);
    return (
      <div className="bg-zinc-950/95 border border-zinc-800 p-3.5 rounded-lg shadow-2xl backdrop-blur-md text-[11px] font-mono select-none min-w-[210px] space-y-2">
        <div className="flex justify-between items-center text-zinc-500 font-bold border-b border-zinc-900 pb-1.5">
          <span className="text-[10px] tracking-wider uppercase text-zinc-400">{t("trends.tooltip.point")}</span>
          <span className="text-emerald-400">{fmtBucket(period, pt.ts, pt.bucket)}</span>
        </div>
        <div className="space-y-1">
          {tooltipCategories.map((cat) => {
            const val = pt.values[cat] || 0;
            const isSelf = hoveredCategory === cat;
            return (
              <div key={cat} className={`flex justify-between items-center gap-3 py-0.5 ${isSelf ? "bg-zinc-900/60 font-bold" : ""}`}>
                <div className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full border border-black/30" style={{ backgroundColor: colors[cat] }} />
                  <span className="text-zinc-300 font-sans">{catLabel(cat)}</span>
                </div>
                <span className="text-zinc-100">{formatValue(val)}</span>
              </div>
            );
          })}
        </div>
        {stacked && (
          <div className="pt-2 border-t border-zinc-900/80 flex justify-between items-center text-zinc-400 font-bold text-[10.5px]">
            <span>{t("trends.tooltip.total")}</span>
            <span className="text-emerald-400">{formatValue(total)}</span>
          </div>
        )}
      </div>
    );
  };

  // Прозрачности серии по ховеру легенды (повторяет старую логику dimming).
  const seriesOpacity = (cat: string) => {
    const dimmed = hoveredCategory !== null && hoveredCategory !== cat;
    const self = hoveredCategory === cat;
    return {
      stroke: dimmed ? 0.12 : 1,
      fill: dimmed ? 0.05 : self ? 1 : stacked ? 0.85 : 0.6,
      width: self ? 2.4 : stacked ? 1.5 : 2,
    };
  };

  return (
    <ResponsiveContainer width="100%" height={400}>
      <ComposedChart
        data={rows}
        margin={{ top: 16, right: 56, bottom: 4, left: 4 }}
        onClick={(state: any) => {
          const idx = state?.activeTooltipIndex;
          if (idx !== undefined && idx !== null) onSelectIdx(Number(idx));
        }}
      >
        <defs>
          {seriesOrder.map((cat) => {
            const col = colors[cat] || "#ffffff";
            return (
              <linearGradient key={cat} id={gradId(cat)} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={col} stopOpacity={stacked ? 0.22 : 0.14} />
                <stop offset="100%" stopColor={col} stopOpacity={0} />
              </linearGradient>
            );
          })}
        </defs>

        <CartesianGrid stroke="#52525b" strokeDasharray="3 4" strokeOpacity={0.4} />

        <XAxis
          dataKey="__idx"
          type="category"
          interval={0}
          tick={renderXTick}
          axisLine={false}
          tickLine={false}
          height={28}
        />
        <YAxis
          scale={isLog ? "log" : "linear"}
          domain={[yLo, yHi]}
          allowDataOverflow={isLog}
          ticks={yTicks}
          tickFormatter={(v: number) => formatValue(v)}
          tick={{ fill: "#4b5563", fontFamily: "monospace", fontSize: 9 }}
          axisLine={false}
          tickLine={false}
          width={46}
        />

        <Tooltip
          content={renderTooltip}
          cursor={{ stroke: "#52525b", strokeDasharray: "2 4", strokeWidth: 1.2 }}
          isAnimationActive={false}
        />

        {/* Нулевая ось для mood (yLo<0) — сплошная, как в старом графике */}
        {yLo < 0 && <ReferenceLine y={0} stroke="#3f3f46" strokeWidth={1.2} />}

        {/* Маркер выбранного бакета */}
        {selectedIdx !== null && (
          <ReferenceLine x={selectedIdx} stroke="#059669" strokeWidth={1.5} strokeOpacity={0.5} />
        )}

        {seriesOrder.map((cat) => {
          const color = colors[cat] || "#ffffff";
          const op = seriesOpacity(cat);
          if (stacked) {
            return (
              <Area
                key={cat}
                type="monotone"
                dataKey={cat}
                stackId="pjq"
                stroke={color}
                strokeWidth={op.width}
                strokeOpacity={op.stroke}
                fill={`url(#${gradId(cat)})`}
                fillOpacity={op.fill}
                isAnimationActive={false}
                dot={false}
                activeDot={{ r: 3.5, fill: color, stroke: "#09090b", strokeWidth: 1.5 }}
              >
                <LabelList dataKey={cat} content={renderEndLabel(cat, color)} />
              </Area>
            );
          }
          return (
            <Line
              key={cat}
              type="monotone"
              dataKey={cat}
              stroke={color}
              strokeWidth={op.width}
              strokeOpacity={op.stroke}
              connectNulls={false}
              isAnimationActive={false}
              dot={false}
              activeDot={{ r: 3.5, fill: color, stroke: "#09090b", strokeWidth: 1.5 }}
            >
              <LabelList dataKey={cat} content={renderEndLabel(cat, color)} />
            </Line>
          );
        })}
      </ComposedChart>
    </ResponsiveContainer>
  );
}
