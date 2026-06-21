export type ColumnType = "numeric" | "categorical" | "datetime" | "boolean";

export interface ColumnProfile {
  name: string;
  type: ColumnType;
  count: number;
  missing: number;
  missingPct: number;
  unique: number;
  // numeric
  min?: number;
  max?: number;
  mean?: number;
  median?: number;
  std?: number;
  q1?: number;
  q3?: number;
  // categorical
  topValues?: { value: string; count: number }[];
  // sample values
  sample: (string | number | null)[];
}

export interface Dataset {
  columns: string[];
  rows: Record<string, string | number | null>[];
  profiles: ColumnProfile[];
}

const isNumericLike = (v: unknown): v is number => {
  if (v === null || v === undefined || v === "") return false;
  if (typeof v === "number") return Number.isFinite(v);
  if (typeof v === "string") {
    const n = Number(v.replace(/,/g, ""));
    return v.trim() !== "" && Number.isFinite(n);
  }
  return false;
};

const toNumber = (v: unknown): number => {
  if (typeof v === "number") return v;
  if (typeof v === "string") return Number(v.replace(/,/g, ""));
  return NaN;
};

const quantile = (sortedArr: number[], q: number): number => {
  if (sortedArr.length === 0) return NaN;
  const pos = (sortedArr.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  if (sortedArr[base + 1] !== undefined) {
    return sortedArr[base] + rest * (sortedArr[base + 1] - sortedArr[base]);
  }
  return sortedArr[base];
};

export function profileColumn(
  name: string,
  values: (string | number | null)[]
): ColumnProfile {
  const total = values.length;
  const nonNull = values.filter((v) => v !== null && v !== undefined && v !== "");
  const missing = total - nonNull.length;

  // Detect type
  const numericCount = nonNull.filter(isNumericLike).length;
  const boolSet = new Set(["true", "false", "0", "1", "yes", "no"]);
  const boolCount = nonNull.filter((v) =>
    boolSet.has(String(v).toLowerCase())
  ).length;

  let type: ColumnType;
  if (numericCount === nonNull.length && nonNull.length > 0) {
    type = "numeric";
  } else if (boolCount === nonNull.length && nonNull.length > 0) {
    type = "boolean";
  } else {
    type = "categorical";
  }

  const uniqueSet = new Set(nonNull.map((v) => String(v)));
  const profile: ColumnProfile = {
    name,
    type,
    count: nonNull.length,
    missing,
    missingPct: total === 0 ? 0 : (missing / total) * 100,
    unique: uniqueSet.size,
    sample: nonNull.slice(0, 5),
  };

  if (type === "numeric") {
    const nums = nonNull.map(toNumber).filter((n) => Number.isFinite(n));
    nums.sort((a, b) => a - b);
    const sum = nums.reduce((a, b) => a + b, 0);
    const mean = sum / nums.length;
    const variance =
      nums.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, nums.length - 1);
    profile.min = nums[0];
    profile.max = nums[nums.length - 1];
    profile.mean = mean;
    profile.median = quantile(nums, 0.5);
    profile.q1 = quantile(nums, 0.25);
    profile.q3 = quantile(nums, 0.75);
    profile.std = Math.sqrt(variance);
  } else {
    const counts = new Map<string, number>();
    for (const v of nonNull) {
      const k = String(v);
      counts.set(k, (counts.get(k) ?? 0) + 1);
    }
    profile.topValues = [...counts.entries()]
      .map(([value, count]) => ({ value, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);
  }

  return profile;
}

export function buildDataset(
  rows: Record<string, unknown>[]
): Dataset {
  if (rows.length === 0) return { columns: [], rows: [], profiles: [] };
  const columns = Object.keys(rows[0]);

  const normalized: Record<string, string | number | null>[] = rows.map((r) => {
    const out: Record<string, string | number | null> = {};
    for (const c of columns) {
      const v = r[c];
      if (v === null || v === undefined || v === "") {
        out[c] = null;
      } else if (typeof v === "number") {
        out[c] = v;
      } else {
        const s = String(v);
        const n = Number(s.replace(/,/g, ""));
        out[c] = s.trim() !== "" && Number.isFinite(n) ? n : s;
      }
    }
    return out;
  });

  const profiles = columns.map((c) =>
    profileColumn(
      c,
      normalized.map((r) => r[c])
    )
  );

  return { columns, rows: normalized, profiles };
}

export function pearson(x: number[], y: number[]): number {
  const n = Math.min(x.length, y.length);
  if (n < 2) return NaN;
  let sx = 0, sy = 0;
  for (let i = 0; i < n; i++) { sx += x[i]; sy += y[i]; }
  const mx = sx / n, my = sy / n;
  let num = 0, dx2 = 0, dy2 = 0;
  for (let i = 0; i < n; i++) {
    const dx = x[i] - mx;
    const dy = y[i] - my;
    num += dx * dy;
    dx2 += dx * dx;
    dy2 += dy * dy;
  }
  const denom = Math.sqrt(dx2 * dy2);
  return denom === 0 ? NaN : num / denom;
}

export function correlationMatrix(
  dataset: Dataset
): { columns: string[]; matrix: number[][] } {
  const numCols = dataset.profiles.filter((p) => p.type === "numeric").map((p) => p.name);
  const series: Record<string, number[]> = {};
  for (const c of numCols) {
    series[c] = dataset.rows
      .map((r) => r[c])
      .filter((v): v is number => typeof v === "number" && Number.isFinite(v));
  }
  // pairwise with index alignment using paired filter
  const matrix: number[][] = numCols.map(() => numCols.map(() => 0));
  for (let i = 0; i < numCols.length; i++) {
    for (let j = 0; j < numCols.length; j++) {
      if (i === j) { matrix[i][j] = 1; continue; }
      if (j < i) { matrix[i][j] = matrix[j][i]; continue; }
      const a: number[] = [];
      const b: number[] = [];
      for (const r of dataset.rows) {
        const va = r[numCols[i]];
        const vb = r[numCols[j]];
        if (typeof va === "number" && typeof vb === "number" && Number.isFinite(va) && Number.isFinite(vb)) {
          a.push(va);
          b.push(vb);
        }
      }
      matrix[i][j] = pearson(a, b);
    }
  }
  return { columns: numCols, matrix };
}

export function histogram(values: number[], bins = 20): { x: string; count: number }[] {
  const filtered = values.filter((v) => Number.isFinite(v));
  if (filtered.length === 0) return [];
  const min = Math.min(...filtered);
  const max = Math.max(...filtered);
  if (min === max) return [{ x: min.toFixed(2), count: filtered.length }];
  const width = (max - min) / bins;
  const counts = new Array(bins).fill(0);
  for (const v of filtered) {
    let idx = Math.floor((v - min) / width);
    if (idx >= bins) idx = bins - 1;
    counts[idx]++;
  }
  return counts.map((count, i) => ({
    x: (min + i * width).toFixed(min > 100 || max > 100 ? 0 : 2),
    count,
  }));
}

export function formatNumber(n: number | undefined): string {
  if (n === undefined || !Number.isFinite(n)) return "—";
  if (Math.abs(n) >= 1000) return n.toLocaleString(undefined, { maximumFractionDigits: 2 });
  if (Math.abs(n) < 0.01 && n !== 0) return n.toExponential(2);
  return n.toLocaleString(undefined, { maximumFractionDigits: 3 });
}
