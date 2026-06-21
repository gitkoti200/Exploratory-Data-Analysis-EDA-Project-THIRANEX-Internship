import { Fragment } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useRef, useState } from "react";
import Papa from "papaparse";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  ScatterChart,
  Scatter,
  CartesianGrid,
  Cell,
} from "recharts";
import {
  buildDataset,
  correlationMatrix,
  formatNumber,
  histogram,
  type Dataset,
  type ColumnProfile,
} from "@/lib/eda";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Prism — Interactive EDA for CSV data" },
      {
        name: "description",
        content:
          "Upload any CSV and instantly explore summaries, distributions, correlations, and key influencing factors.",
      },
    ],
  }),
  component: EdaApp,
});

const SAMPLE_CSV = `name,age,department,salary,years,satisfaction
Ada,29,Engineering,98000,4,8.2
Brian,42,Marketing,72000,12,6.5
Carla,35,Engineering,124000,9,7.8
Devon,51,Sales,88000,20,5.1
Elena,27,Engineering,86000,2,8.9
Farouk,38,Sales,95000,11,6.0
Gina,45,Marketing,81000,15,7.1
Henrik,31,Engineering,110000,6,8.5
Iris,49,Sales,102000,18,6.8
Jules,26,Marketing,65000,1,7.4
Kai,33,Engineering,118000,7,8.0
Lara,55,Sales,134000,25,5.6
Mira,28,Marketing,69000,3,7.9
Niko,40,Engineering,128000,10,8.7
Omar,47,Sales,99000,17,6.2
Pia,30,Marketing,74000,5,7.0
Quinn,36,Engineering,115000,8,8.3
Rhea,52,Sales,140000,22,5.9
Sage,34,Marketing,79000,6,7.6
Tomas,41,Engineering,132000,13,8.8`;

function EdaApp() {
  const [dataset, setDataset] = useState<Dataset | null>(null);
  const [fileName, setFileName] = useState<string>("");
  const [error, setError] = useState<string>("");
  const [selectedCol, setSelectedCol] = useState<string | null>(null);
  const [scatterX, setScatterX] = useState<string | null>(null);
  const [scatterY, setScatterY] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const loadCsvText = (text: string, name: string) => {
    try {
      const parsed = Papa.parse(text, { header: true, skipEmptyLines: true });
      if (!parsed.data || parsed.data.length === 0) {
        setError("No rows found in file.");
        return;
      }
      const ds = buildDataset(parsed.data as Record<string, unknown>[]);
      setDataset(ds);
      setFileName(name);
      setError("");
      const firstNum = ds.profiles.find((p) => p.type === "numeric");
      setSelectedCol(firstNum?.name ?? ds.columns[0] ?? null);
      const nums = ds.profiles.filter((p) => p.type === "numeric");
      setScatterX(nums[0]?.name ?? null);
      setScatterY(nums[1]?.name ?? nums[0]?.name ?? null);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const onFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => loadCsvText(String(reader.result ?? ""), file.name);
    reader.onerror = () => setError("Could not read file.");
    reader.readAsText(file);
  };

  return (
    <div className="min-h-screen">
      <Header
        fileName={fileName}
        onPick={() => inputRef.current?.click()}
        onSample={() => loadCsvText(SAMPLE_CSV, "sample_employees.csv")}
        hasData={!!dataset}
      />

      <input
        ref={inputRef}
        type="file"
        accept=".csv,text/csv"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onFile(f);
          e.target.value = "";
        }}
      />

      <main className="mx-auto max-w-7xl px-6 pb-24">
        {!dataset ? (
          <Landing
            onPick={() => inputRef.current?.click()}
            onSample={() => loadCsvText(SAMPLE_CSV, "sample_employees.csv")}
            error={error}
          />
        ) : (
          <Dashboard
            dataset={dataset}
            selectedCol={selectedCol}
            setSelectedCol={setSelectedCol}
            scatterX={scatterX}
            scatterY={scatterY}
            setScatterX={setScatterX}
            setScatterY={setScatterY}
          />
        )}
      </main>
    </div>
  );
}

function Header({
  fileName,
  onPick,
  onSample,
  hasData,
}: {
  fileName: string;
  onPick: () => void;
  onSample: () => void;
  hasData: boolean;
}) {
  return (
    <header className="sticky top-0 z-20 border-b border-border/60 bg-background/70 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
        <div className="flex items-center gap-3">
          <div className="grid h-9 w-9 place-items-center rounded-lg bg-gradient-to-br from-primary to-accent text-primary-foreground font-display font-bold">
            P
          </div>
          <div>
            <h1 className="font-display text-lg font-semibold leading-none">
              Prism
            </h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              Interactive Exploratory Data Analysis
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {fileName && (
            <span className="hidden md:inline text-xs font-mono text-muted-foreground mr-2">
              {fileName}
            </span>
          )}
          {hasData && (
            <button
              onClick={onSample}
              className="rounded-md border border-border bg-secondary/50 px-3 py-1.5 text-xs font-medium hover:bg-secondary transition-colors"
            >
              Load sample
            </button>
          )}
          <button
            onClick={onPick}
            className="rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:opacity-90 transition-opacity"
          >
            {hasData ? "New CSV" : "Upload CSV"}
          </button>
        </div>
      </div>
    </header>
  );
}

function Landing({
  onPick,
  onSample,
  error,
}: {
  onPick: () => void;
  onSample: () => void;
  error: string;
}) {
  return (
    <section className="pt-20 pb-12">
      <div className="grid-bg absolute inset-x-0 top-0 -z-10 h-[520px] opacity-[0.07]" />
      <div className="mx-auto max-w-3xl text-center">
        <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card/60 px-3 py-1 text-xs font-mono text-muted-foreground">
          <span className="h-1.5 w-1.5 rounded-full bg-accent animate-pulse" />
          v1 · runs entirely in your browser
        </span>
        <h2 className="mt-6 font-display text-5xl font-semibold tracking-tight md:text-6xl">
          Drop a CSV.{" "}
          <span className="text-gradient">See the story inside.</span>
        </h2>
        <p className="mt-5 text-base text-muted-foreground md:text-lg max-w-xl mx-auto">
          Prism profiles every column, charts distributions, and surfaces the
          correlations and influencing factors that matter — instantly, with no
          upload to a server.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <button
            onClick={onPick}
            className="rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground hover:opacity-90 transition-opacity shadow-lg shadow-primary/20"
          >
            Upload a CSV
          </button>
          <button
            onClick={onSample}
            className="rounded-lg border border-border bg-card/60 px-5 py-2.5 text-sm font-medium hover:bg-card transition-colors"
          >
            Try sample dataset
          </button>
        </div>
        {error && (
          <p className="mt-4 text-sm text-destructive">{error}</p>
        )}
      </div>

      <div className="mt-20 grid gap-4 md:grid-cols-3">
        {[
          {
            t: "Statistical summaries",
            d: "Type detection, missing-value rates, mean / median / std, quartiles and top categories for every column.",
          },
          {
            t: "Distributions & breakdowns",
            d: "Inspect any column with histograms or top-value bar charts, side by side with its profile card.",
          },
          {
            t: "Correlations & drivers",
            d: "Pearson correlation matrix plus an interactive scatter plot to validate the strongest relationships.",
          },
        ].map((f) => (
          <div key={f.t} className="surface-panel p-5">
            <div className="h-8 w-8 rounded-md bg-gradient-to-br from-primary/30 to-accent/30 grid place-items-center text-accent font-mono text-sm">
              ◆
            </div>
            <h3 className="mt-4 font-display text-base font-semibold">
              {f.t}
            </h3>
            <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
              {f.d}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

function Dashboard({
  dataset,
  selectedCol,
  setSelectedCol,
  scatterX,
  scatterY,
  setScatterX,
  setScatterY,
}: {
  dataset: Dataset;
  selectedCol: string | null;
  setSelectedCol: (s: string) => void;
  scatterX: string | null;
  scatterY: string | null;
  setScatterX: (s: string) => void;
  setScatterY: (s: string) => void;
}) {
  const numericProfiles = dataset.profiles.filter((p) => p.type === "numeric");
  const categoricalProfiles = dataset.profiles.filter(
    (p) => p.type !== "numeric"
  );
  const totalMissing = dataset.profiles.reduce((a, p) => a + p.missing, 0);
  const totalCells = dataset.rows.length * dataset.columns.length;

  const corr = useMemo(() => correlationMatrix(dataset), [dataset]);

  const topCorr = useMemo(() => {
    const pairs: { a: string; b: string; r: number }[] = [];
    for (let i = 0; i < corr.columns.length; i++) {
      for (let j = i + 1; j < corr.columns.length; j++) {
        const r = corr.matrix[i][j];
        if (Number.isFinite(r))
          pairs.push({ a: corr.columns[i], b: corr.columns[j], r });
      }
    }
    return pairs.sort((x, y) => Math.abs(y.r) - Math.abs(x.r)).slice(0, 6);
  }, [corr]);

  const selectedProfile =
    dataset.profiles.find((p) => p.name === selectedCol) ?? null;

  return (
    <div className="pt-8 space-y-8">
      {/* KPIs */}
      <div className="grid gap-4 md:grid-cols-4">
        <Kpi label="Rows" value={dataset.rows.length.toLocaleString()} />
        <Kpi label="Columns" value={String(dataset.columns.length)} />
        <Kpi
          label="Numeric / Categorical"
          value={`${numericProfiles.length} / ${categoricalProfiles.length}`}
        />
        <Kpi
          label="Missing cells"
          value={`${totalMissing.toLocaleString()} (${(
            (totalMissing / Math.max(1, totalCells)) *
            100
          ).toFixed(1)}%)`}
        />
      </div>

      {/* Column profiles */}
      <Section
        title="Column profiles"
        subtitle="Statistical summary for every column. Click a column to inspect its distribution."
      >
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {dataset.profiles.map((p) => (
            <ColumnCard
              key={p.name}
              profile={p}
              active={p.name === selectedCol}
              onClick={() => setSelectedCol(p.name)}
            />
          ))}
        </div>
      </Section>

      {/* Distribution */}
      {selectedProfile && (
        <Section
          title="Distribution"
          subtitle={`Viewing "${selectedProfile.name}" — ${selectedProfile.type}`}
        >
          <DistributionPanel dataset={dataset} profile={selectedProfile} />
        </Section>
      )}

      {/* Correlations */}
      {corr.columns.length >= 2 && (
        <Section
          title="Correlations"
          subtitle="Pearson coefficient between numeric columns. Values near ±1 indicate strong linear relationships."
        >
          <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
            <CorrelationHeatmap corr={corr} />
            <TopCorrelations
              pairs={topCorr}
              onPick={(a, b) => {
                setScatterX(a);
                setScatterY(b);
                document
                  .getElementById("scatter-panel")
                  ?.scrollIntoView({ behavior: "smooth", block: "start" });
              }}
            />
          </div>
        </Section>
      )}

      {/* Scatter */}
      {numericProfiles.length >= 2 && scatterX && scatterY && (
        <Section
          id="scatter-panel"
          title="Relationship explorer"
          subtitle="Plot any two numeric columns to validate a correlation visually."
        >
          <ScatterPanel
            dataset={dataset}
            numericCols={numericProfiles.map((p) => p.name)}
            x={scatterX}
            y={scatterY}
            setX={setScatterX}
            setY={setScatterY}
          />
        </Section>
      )}

      {/* Preview table */}
      <Section
        title="Data preview"
        subtitle={`First ${Math.min(20, dataset.rows.length)} of ${dataset.rows.length.toLocaleString()} rows.`}
      >
        <PreviewTable dataset={dataset} />
      </Section>
    </div>
  );
}

function Kpi({ label, value }: { label: string; value: string }) {
  return (
    <div className="surface-panel p-5">
      <p className="text-xs uppercase tracking-wider text-muted-foreground font-mono">
        {label}
      </p>
      <p className="mt-2 font-display text-2xl font-semibold">{value}</p>
    </div>
  );
}

function Section({
  title,
  subtitle,
  children,
  id,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  id?: string;
}) {
  return (
    <section id={id} className="space-y-4">
      <div>
        <h3 className="font-display text-xl font-semibold">{title}</h3>
        {subtitle && (
          <p className="text-sm text-muted-foreground mt-1">{subtitle}</p>
        )}
      </div>
      {children}
    </section>
  );
}

function ColumnCard({
  profile,
  active,
  onClick,
}: {
  profile: ColumnProfile;
  active: boolean;
  onClick: () => void;
}) {
  const typeColor =
    profile.type === "numeric"
      ? "text-accent border-accent/40"
      : profile.type === "boolean"
      ? "text-chart-3 border-chart-3/40"
      : "text-primary border-primary/40";

  return (
    <button
      onClick={onClick}
      className={`surface-panel p-4 text-left transition-all hover:border-primary/60 ${
        active ? "ring-2 ring-primary/60 border-primary/60" : ""
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <h4 className="font-mono text-sm font-medium truncate">{profile.name}</h4>
        <span
          className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-mono uppercase tracking-wide bg-card/40 ${typeColor}`}
        >
          {profile.type}
        </span>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
        <Stat k="count" v={profile.count.toLocaleString()} />
        <Stat
          k="missing"
          v={`${profile.missing} (${profile.missingPct.toFixed(1)}%)`}
        />
        <Stat k="unique" v={profile.unique.toLocaleString()} />
        {profile.type === "numeric" ? (
          <>
            <Stat k="mean" v={formatNumber(profile.mean)} />
            <Stat k="median" v={formatNumber(profile.median)} />
            <Stat k="std" v={formatNumber(profile.std)} />
            <Stat k="min" v={formatNumber(profile.min)} />
            <Stat k="max" v={formatNumber(profile.max)} />
          </>
        ) : (
          <Stat
            k="top"
            v={profile.topValues?.[0]?.value ?? "—"}
            full
          />
        )}
      </div>
    </button>
  );
}

function Stat({ k, v, full }: { k: string; v: string; full?: boolean }) {
  return (
    <div className={full ? "col-span-2" : ""}>
      <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
        {k}
      </span>
      <p className="font-mono text-xs truncate">{v}</p>
    </div>
  );
}

function DistributionPanel({
  dataset,
  profile,
}: {
  dataset: Dataset;
  profile: ColumnProfile;
}) {
  if (profile.type === "numeric") {
    const values = dataset.rows
      .map((r) => r[profile.name])
      .filter((v): v is number => typeof v === "number" && Number.isFinite(v));
    const data = histogram(values, 18);
    return (
      <div className="surface-panel p-5">
        <ChartHeader title={`${profile.name} — histogram`} count={values.length} />
        <div className="h-72 mt-4">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 8 }}>
              <CartesianGrid stroke="var(--grid)" vertical={false} />
              <XAxis
                dataKey="x"
                tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                axisLine={{ stroke: "var(--border)" }}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
                axisLine={{ stroke: "var(--border)" }}
                tickLine={false}
              />
              <Tooltip
                contentStyle={tooltipStyle}
                cursor={{ fill: "color-mix(in oklab, var(--primary) 12%, transparent)" }}
              />
              <Bar dataKey="count" fill="var(--primary)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    );
  }

  const top = profile.topValues ?? [];
  return (
    <div className="surface-panel p-5">
      <ChartHeader
        title={`${profile.name} — top values`}
        count={profile.unique}
        countLabel="unique"
      />
      <div className="h-72 mt-4">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={top}
            layout="vertical"
            margin={{ top: 8, right: 16, left: 16, bottom: 8 }}
          >
            <CartesianGrid stroke="var(--grid)" horizontal={false} />
            <XAxis
              type="number"
              tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
              axisLine={{ stroke: "var(--border)" }}
              tickLine={false}
            />
            <YAxis
              type="category"
              dataKey="value"
              width={120}
              tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
              axisLine={{ stroke: "var(--border)" }}
              tickLine={false}
            />
            <Tooltip
              contentStyle={tooltipStyle}
              cursor={{ fill: "color-mix(in oklab, var(--accent) 12%, transparent)" }}
            />
            <Bar dataKey="count" fill="var(--accent)" radius={[0, 4, 4, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function ChartHeader({
  title,
  count,
  countLabel = "values",
}: {
  title: string;
  count: number;
  countLabel?: string;
}) {
  return (
    <div className="flex items-baseline justify-between">
      <h4 className="font-display text-base font-semibold">{title}</h4>
      <span className="font-mono text-xs text-muted-foreground">
        n = {count.toLocaleString()} {countLabel}
      </span>
    </div>
  );
}

const tooltipStyle: React.CSSProperties = {
  background: "var(--popover)",
  border: "1px solid var(--border)",
  borderRadius: 8,
  fontSize: 12,
  color: "var(--popover-foreground)",
};

function CorrelationHeatmap({
  corr,
}: {
  corr: { columns: string[]; matrix: number[][] };
}) {
  const cell = (r: number) => {
    if (!Number.isFinite(r)) return "var(--muted)";
    const abs = Math.min(1, Math.abs(r));
    const color = r >= 0 ? "var(--accent)" : "var(--negative)";
    return `color-mix(in oklab, ${color} ${Math.round(abs * 75)}%, var(--card))`;
  };

  return (
    <div className="surface-panel p-5 overflow-x-auto">
      <ChartHeader
        title="Correlation matrix"
        count={corr.columns.length}
        countLabel="cols"
      />
      <div
        className="mt-4 inline-grid gap-1"
        style={{
          gridTemplateColumns: `120px repeat(${corr.columns.length}, minmax(56px, 1fr))`,
        }}
      >
        <div />
        {corr.columns.map((c) => (
          <div
            key={"h-" + c}
            className="font-mono text-[10px] text-muted-foreground text-center truncate px-1"
            title={c}
          >
            {c}
          </div>
        ))}
        {corr.columns.map((row, i) => (
          <Fragment key={"row-" + row}>
            <div
              key={"r-" + row}
              className="font-mono text-[11px] text-muted-foreground truncate pr-2 self-center"
              title={row}
            >
              {row}
            </div>
            {corr.columns.map((_, j) => {
              const r = corr.matrix[i][j];
              return (
                <div
                  key={`${i}-${j}`}
                  className="aspect-square rounded-sm grid place-items-center font-mono text-[10px] text-foreground/90"
                  style={{ background: cell(r) }}
                  title={`${row} × ${corr.columns[j]} = ${r.toFixed(3)}`}
                >
                  {Number.isFinite(r) ? r.toFixed(2) : "—"}
                </div>
              );
            })}
          </Fragment>
        ))}
      </div>
      <div className="mt-4 flex items-center gap-3 text-[10px] font-mono text-muted-foreground">
        <span>−1</span>
        <div className="h-2 flex-1 rounded-full bg-gradient-to-r from-[var(--negative)] via-muted to-[var(--accent)]" />
        <span>+1</span>
      </div>
    </div>
  );
}

function TopCorrelations({
  pairs,
  onPick,
}: {
  pairs: { a: string; b: string; r: number }[];
  onPick: (a: string, b: string) => void;
}) {
  return (
    <div className="surface-panel p-5">
      <h4 className="font-display text-base font-semibold">Strongest pairs</h4>
      <p className="text-xs text-muted-foreground mt-1">
        Sorted by |r|. Click to inspect in scatter.
      </p>
      <ul className="mt-4 space-y-2">
        {pairs.length === 0 && (
          <li className="text-sm text-muted-foreground">
            Need at least two numeric columns.
          </li>
        )}
        {pairs.map((p) => {
          const positive = p.r >= 0;
          return (
            <li key={p.a + p.b}>
              <button
                onClick={() => onPick(p.a, p.b)}
                className="w-full rounded-md border border-border bg-card/40 p-3 text-left hover:border-primary/60 transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs truncate">
                    {p.a} <span className="text-muted-foreground">×</span> {p.b}
                  </span>
                  <span
                    className="font-mono text-sm font-semibold tabular-nums"
                    style={{
                      color: positive ? "var(--positive)" : "var(--negative)",
                    }}
                  >
                    {p.r >= 0 ? "+" : ""}
                    {p.r.toFixed(3)}
                  </span>
                </div>
                <div className="mt-2 h-1 rounded-full bg-muted overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.min(100, Math.abs(p.r) * 100)}%`,
                      background: positive ? "var(--positive)" : "var(--negative)",
                    }}
                  />
                </div>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function ScatterPanel({
  dataset,
  numericCols,
  x,
  y,
  setX,
  setY,
}: {
  dataset: Dataset;
  numericCols: string[];
  x: string;
  y: string;
  setX: (s: string) => void;
  setY: (s: string) => void;
}) {
  const points = useMemo(() => {
    return dataset.rows
      .map((r) => ({ x: r[x], y: r[y] }))
      .filter(
        (p): p is { x: number; y: number } =>
          typeof p.x === "number" &&
          typeof p.y === "number" &&
          Number.isFinite(p.x) &&
          Number.isFinite(p.y)
      );
  }, [dataset.rows, x, y]);

  return (
    <div className="surface-panel p-5">
      <div className="flex flex-wrap items-center gap-3">
        <ColSelect label="X axis" value={x} options={numericCols} onChange={setX} />
        <ColSelect label="Y axis" value={y} options={numericCols} onChange={setY} />
        <span className="ml-auto font-mono text-xs text-muted-foreground">
          {points.length.toLocaleString()} pts
        </span>
      </div>
      <div className="h-80 mt-4">
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart margin={{ top: 8, right: 16, left: 0, bottom: 16 }}>
            <CartesianGrid stroke="var(--grid)" />
            <XAxis
              type="number"
              dataKey="x"
              name={x}
              tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
              axisLine={{ stroke: "var(--border)" }}
              tickLine={false}
              label={{
                value: x,
                position: "insideBottom",
                offset: -8,
                fill: "var(--muted-foreground)",
                fontSize: 11,
              }}
            />
            <YAxis
              type="number"
              dataKey="y"
              name={y}
              tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
              axisLine={{ stroke: "var(--border)" }}
              tickLine={false}
              label={{
                value: y,
                angle: -90,
                position: "insideLeft",
                fill: "var(--muted-foreground)",
                fontSize: 11,
              }}
            />
            <Tooltip
              contentStyle={tooltipStyle}
              cursor={{ stroke: "var(--primary)", strokeOpacity: 0.4 }}
            />
            <Scatter data={points} fill="var(--accent)">
              {points.map((_, i) => (
                <Cell key={i} fill="var(--accent)" fillOpacity={0.7} />
              ))}
            </Scatter>
          </ScatterChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

function ColSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (s: string) => void;
}) {
  return (
    <label className="flex items-center gap-2">
      <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
        {label}
      </span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="rounded-md border border-border bg-card px-2.5 py-1.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-primary/60"
      >
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </label>
  );
}

function PreviewTable({ dataset }: { dataset: Dataset }) {
  const rows = dataset.rows.slice(0, 20);
  return (
    <div className="surface-panel overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-secondary/40">
            <tr>
              {dataset.columns.map((c) => (
                <th
                  key={c}
                  className="text-left font-mono text-[11px] uppercase tracking-wider text-muted-foreground px-4 py-3"
                >
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr
                key={i}
                className="border-t border-border/60 hover:bg-secondary/30 transition-colors"
              >
                {dataset.columns.map((c) => {
                  const v = r[c];
                  const isNum = typeof v === "number";
                  return (
                    <td
                      key={c}
                      className={`px-4 py-2.5 font-mono text-xs ${
                        isNum ? "tabular-nums text-right" : ""
                      } ${v === null ? "text-muted-foreground/60 italic" : ""}`}
                    >
                      {v === null ? "null" : isNum ? formatNumber(v) : String(v)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
