import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import type {
  CategoricalTopValue,
  ColumnProfile,
  CorrelationPair,
  DatasetProfile,
  InferredColumnType,
  NumericStats,
  QualityIssue,
} from '../types/analytics';

const MISSING_TOKENS = new Set([
  '',
  'na',
  'n/a',
  'nan',
  'null',
  'none',
  'nil',
  'undefined',
  '-',
  '--',
  '?',
  'missing',
]);

const BOOLEAN_TOKENS = new Set(['true', 'false', 'yes', 'no', 'y', 'n', '0', '1', 't', 'f']);

const ID_NAME_REGEX = /(^id$|_id$|id$|^uuid$|^guid$|^sku$|^account_?no|^invoice_?no|^record_?id|^patient_?id|^customer_?id|^sensor_?id|^order_?id)/i;
const DATE_NAME_REGEX = /(date|time|timestamp|created|updated|month|year|day|dt$|_at$|period)/i;
const TARGET_NAME_REGEX = /(churn|target|label|outcome|fraud|default|readmit|readmission|failure|price|revenue|sales|spend|clv|ltv|score|rating|risk|status|converted|conversion|survived|diagnosis|anomaly|demand|cost|profit|salary)/i;

function isMissing(val: unknown): boolean {
  if (val === null || val === undefined) return true;
  if (typeof val === 'number') return Number.isNaN(val);
  const str = String(val).trim().toLowerCase();
  return MISSING_TOKENS.has(str);
}

function parseNumeric(val: unknown): number | null {
  if (typeof val === 'number') {
    return Number.isFinite(val) ? val : null;
  }
  if (typeof val !== 'string') return null;
  const cleaned = val.trim().replace(/[$,%\s]/g, '').replace(/,/g, '');
  if (!cleaned) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

function looksLikeDate(val: unknown): number | null {
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    return val.getTime();
  }
  if (typeof val !== 'string') return null;
  const s = val.trim();
  if (s.length < 6 || s.length > 35) return null;
  // Require date separators or ISO structure so plain numbers aren't parsed as dates
  if (!/[-/T:]/.test(s) && !/^[A-Za-z]{3,9}\s+\d{1,2},?\s+\d{4}$/.test(s)) return null;
  const ts = Date.parse(s);
  if (Number.isNaN(ts)) return null;
  const year = new Date(ts).getUTCFullYear();
  if (year < 1900 || year > 2100) return null;
  return ts;
}

function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  if (sorted[base + 1] !== undefined) {
    return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
  }
  return sorted[base];
}

function round(n: number, decimals = 4): number {
  if (!Number.isFinite(n)) return 0;
  const factor = 10 ** decimals;
  return Math.round(n * factor) / factor;
}

function computeNumericStats(values: number[]): NumericStats {
  const n = values.length;
  const sorted = [...values].sort((a, b) => a - b);
  const min = sorted[0];
  const max = sorted[n - 1];
  const sum = values.reduce((acc, v) => acc + v, 0);
  const mean = sum / n;
  const median = quantile(sorted, 0.5);
  const q25 = quantile(sorted, 0.25);
  const q75 = quantile(sorted, 0.75);
  const iqr = q75 - q25;

  let m2 = 0;
  let m3 = 0;
  let zeroCount = 0;
  let negativeCount = 0;
  const lowerFence = q25 - 1.5 * iqr;
  const upperFence = q75 + 1.5 * iqr;
  let outlierCount = 0;

  for (let i = 0; i < n; i++) {
    const v = values[i];
    const d = v - mean;
    m2 += d * d;
    m3 += d * d * d;
    if (v === 0) zeroCount++;
    if (v < 0) negativeCount++;
    if (iqr > 0 && (v < lowerFence || v > upperFence)) outlierCount++;
  }

  const variance = n > 1 ? m2 / (n - 1) : 0;
  const std = Math.sqrt(variance);
  const skewness = std > 0 && n > 2 ? (m3 / n) / Math.pow(m2 / n, 1.5) : 0;

  return {
    min: round(min, 4),
    max: round(max, 4),
    mean: round(mean, 4),
    median: round(median, 4),
    std: round(std, 4),
    q25: round(q25, 4),
    q75: round(q75, 4),
    iqr: round(iqr, 4),
    skewness: round(skewness, 3),
    zeroCount,
    negativeCount,
    outlierCount,
    outlierPct: round((outlierCount / n) * 100, 2),
  };
}

function computePearson(x: (number | null)[], y: (number | null)[]): number | null {
  let n = 0;
  let sumX = 0;
  let sumY = 0;
  let sumXY = 0;
  let sumX2 = 0;
  let sumY2 = 0;

  for (let i = 0; i < x.length; i++) {
    const a = x[i];
    const b = y[i];
    if (a === null || b === null) continue;
    n++;
    sumX += a;
    sumY += b;
    sumXY += a * b;
    sumX2 += a * a;
    sumY2 += b * b;
  }

  if (n < 5) return null;
  const num = n * sumXY - sumX * sumY;
  const den = Math.sqrt((n * sumX2 - sumX * sumX) * (n * sumY2 - sumY * sumY));
  if (!Number.isFinite(den) || den === 0) return null;
  return num / den;
}

export interface ParsedTableData {
  rows: Record<string, unknown>[];
  columns: string[];
  fileName: string;
  fileFormat: 'CSV' | 'Excel';
  sheetName?: string;
  availableSheets?: string[];
  fileSizeBytes: number;
}

export async function parseUploadedFile(
  file: File,
  selectedSheet?: string
): Promise<ParsedTableData> {
  const lower = file.name.toLowerCase();
  const isExcel = lower.endsWith('.xlsx') || lower.endsWith('.xls') || lower.endsWith('.xlsm');

  if (isExcel) {
    const buffer = await file.arrayBuffer();
    const workbook = XLSX.read(buffer, { type: 'array', cellDates: true });
    const availableSheets = workbook.SheetNames;
    if (availableSheets.length === 0) {
      throw new Error('The uploaded Excel workbook contains no readable worksheets.');
    }
    const sheetName =
      selectedSheet && availableSheets.includes(selectedSheet)
        ? selectedSheet
        : availableSheets[0];
    const sheet = workbook.Sheets[sheetName];
    const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
      defval: null,
      raw: true,
    });
    if (rawRows.length === 0) {
      throw new Error(`Worksheet "${sheetName}" appears to be empty.`);
    }
    const columns = Array.from(
      new Set(rawRows.flatMap((row) => Object.keys(row)))
    ).filter((c) => c.trim().length > 0);
    return {
      rows: rawRows,
      columns,
      fileName: file.name,
      fileFormat: 'Excel',
      sheetName,
      availableSheets,
      fileSizeBytes: file.size,
    };
  }

  // CSV / TSV parsing
  const text = await file.text();
  return parseCsvString(text, file.name, file.size);
}

export function parseCsvString(
  csvText: string,
  fileName: string,
  fileSizeBytes?: number
): ParsedTableData {
  const result = Papa.parse<Record<string, unknown>>(csvText, {
    header: true,
    skipEmptyLines: 'greedy',
    dynamicTyping: false,
  });

  if (result.errors.length > 0 && result.data.length === 0) {
    throw new Error(`CSV parsing failed: ${result.errors[0].message}`);
  }

  const columns = (result.meta.fields ?? []).filter((c) => c && c.trim().length > 0);
  if (columns.length === 0 || result.data.length === 0) {
    throw new Error('The uploaded CSV file has no valid header columns or data rows.');
  }

  return {
    rows: result.data,
    columns,
    fileName,
    fileFormat: 'CSV',
    fileSizeBytes: fileSizeBytes ?? new Blob([csvText]).size,
  };
}

export function profileDataset(parsed: ParsedTableData): DatasetProfile {
  const { rows, columns, fileName, fileFormat, sheetName, availableSheets, fileSizeBytes } = parsed;
  const rowCount = rows.length;
  const columnCount = columns.length;
  const totalCells = rowCount * columnCount;

  // Duplicate row detection & complete row count
  const seenRowHashes = new Set<string>();
  let duplicateRowCount = 0;
  let completeRowCount = 0;

  for (let i = 0; i < rowCount; i++) {
    const row = rows[i];
    let rowComplete = true;
    const keyParts: string[] = new Array(columnCount);
    for (let j = 0; j < columnCount; j++) {
      const val = row[columns[j]];
      if (isMissing(val)) {
        rowComplete = false;
        keyParts[j] = '∅';
      } else {
        keyParts[j] = val instanceof Date ? val.toISOString() : String(val).trim();
      }
    }
    if (rowComplete) completeRowCount++;
    const rowKey = keyParts.join('\u001f');
    if (seenRowHashes.has(rowKey)) {
      duplicateRowCount++;
    } else {
      seenRowHashes.add(rowKey);
    }
  }

  const typeBreakdown: Record<InferredColumnType, number> = {
    integer: 0,
    float: 0,
    categorical: 0,
    boolean: 0,
    datetime: 0,
    text: 0,
    identifier: 0,
    constant: 0,
  };

  let totalMissingCells = 0;
  const qualityIssues: QualityIssue[] = [];
  const columnProfiles: ColumnProfile[] = [];
  const numericColumnVectors: Record<string, (number | null)[]> = {};

  for (const col of columns) {
    let missingCount = 0;
    const nonNullStrings: string[] = [];
    const freqMap = new Map<string, number>();
    const numericValues: number[] = [];
    const numericVector: (number | null)[] = new Array(rowCount).fill(null);
    const dateTimestamps: number[] = [];
    let boolMatches = 0;
    let intMatches = 0;
    let totalTextLength = 0;

    for (let i = 0; i < rowCount; i++) {
      const raw = rows[i][col];
      if (isMissing(raw)) {
        missingCount++;
        continue;
      }

      const strVal = raw instanceof Date ? raw.toISOString().split('T')[0] : String(raw).trim();
      nonNullStrings.push(strVal);
      totalTextLength += strVal.length;
      freqMap.set(strVal, (freqMap.get(strVal) ?? 0) + 1);

      if (BOOLEAN_TOKENS.has(strVal.toLowerCase())) {
        boolMatches++;
      }

      const num = parseNumeric(raw);
      if (num !== null) {
        numericValues.push(num);
        numericVector[i] = num;
        if (Number.isInteger(num)) intMatches++;
      }

      const ts = looksLikeDate(raw);
      if (ts !== null) {
        dateTimestamps.push(ts);
      }
    }

    totalMissingCells += missingCount;
    const nonNullCount = rowCount - missingCount;
    const missingPct = rowCount > 0 ? round((missingCount / rowCount) * 100, 2) : 0;
    const uniqueCount = freqMap.size;
    const cardinalityRatio = nonNullCount > 0 ? round(uniqueCount / nonNullCount, 4) : 0;
    const avgTextLength = nonNullCount > 0 ? round(totalTextLength / nonNullCount, 1) : 0;

    // Infer semantic column type
    let inferredType: InferredColumnType = 'categorical';
    if (uniqueCount <= 1 && nonNullCount > 0) {
      inferredType = 'constant';
    } else if (nonNullCount === 0) {
      inferredType = 'constant';
    } else if (dateTimestamps.length / nonNullCount >= 0.85) {
      inferredType = 'datetime';
    } else if (
      uniqueCount <= 2 &&
      boolMatches / nonNullCount >= 0.95 &&
      !ID_NAME_REGEX.test(col)
    ) {
      inferredType = 'boolean';
    } else if (
      cardinalityRatio >= 0.98 &&
      nonNullCount >= 20 &&
      (ID_NAME_REGEX.test(col) || numericValues.length / nonNullCount < 0.85)
    ) {
      inferredType = 'identifier';
    } else if (numericValues.length / nonNullCount >= 0.85) {
      if (ID_NAME_REGEX.test(col) && cardinalityRatio >= 0.95 && nonNullCount >= 15) {
        inferredType = 'identifier';
      } else if (intMatches === numericValues.length) {
        inferredType = 'integer';
      } else {
        inferredType = 'float';
      }
    } else if (avgTextLength >= 32 || (cardinalityRatio > 0.6 && avgTextLength >= 18)) {
      inferredType = 'text';
    } else {
      inferredType = 'categorical';
    }

    typeBreakdown[inferredType]++;

    // Stats by type
    let numericStats: NumericStats | undefined;
    let topValues: CategoricalTopValue[] | undefined;
    let dateRange: { min: string; max: string } | undefined;

    if (inferredType === 'integer' || inferredType === 'float') {
      if (numericValues.length > 0) {
        numericStats = computeNumericStats(numericValues);
        numericColumnVectors[col] = numericVector;
      }
    } else if (inferredType === 'datetime' && dateTimestamps.length > 0) {
      let minTs = dateTimestamps[0];
      let maxTs = dateTimestamps[0];
      for (const ts of dateTimestamps) {
        if (ts < minTs) minTs = ts;
        if (ts > maxTs) maxTs = ts;
      }
      dateRange = {
        min: new Date(minTs).toISOString().split('T')[0],
        max: new Date(maxTs).toISOString().split('T')[0],
      };
    }

    if (
      inferredType === 'categorical' ||
      inferredType === 'boolean' ||
      inferredType === 'constant'
    ) {
      topValues = Array.from(freqMap.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6)
        .map(([value, count]) => ({
          value,
          count,
          pct: nonNullCount > 0 ? round((count / nonNullCount) * 100, 1) : 0,
        }));
    }

    // Quality flags per column
    const qualityFlags: string[] = [];
    if (missingPct >= 30) {
      qualityFlags.push(`High missingness (${missingPct}%)`);
      qualityIssues.push({
        severity: 'critical',
        category: 'Missing Data',
        column: col,
        title: `Severe missing values in "${col}"`,
        detail: `${missingCount.toLocaleString()} of ${rowCount.toLocaleString()} records (${missingPct}%) are missing.`,
        recommendation:
          'Evaluate missingness mechanism (MCAR/MAR/MNAR), add missingness indicator flags, or consider dropping if non-informative.',
      });
    } else if (missingPct > 0) {
      qualityFlags.push(`Missing values (${missingPct}%)`);
      if (missingPct >= 5) {
        qualityIssues.push({
          severity: 'warning',
          category: 'Missing Data',
          column: col,
          title: `Moderate missingness in "${col}"`,
          detail: `${missingCount.toLocaleString()} rows (${missingPct}%) lack values in this column.`,
          recommendation:
            inferredType === 'integer' || inferredType === 'float'
              ? 'Use median/iterative imputation inside cross-validation folds to avoid leakage.'
              : 'Impute with an explicit "Unknown" category or model-native missing handling.',
        });
      }
    }

    if (inferredType === 'constant') {
      qualityFlags.push('Zero-variance / constant');
      qualityIssues.push({
        severity: 'warning',
        category: 'Redundant Feature',
        column: col,
        title: `Constant column "${col}"`,
        detail: 'Contains only a single unique value (or all nulls) and carries zero predictive variance.',
        recommendation: 'Exclude from modeling pipelines.',
      });
    }

    if (inferredType === 'identifier') {
      qualityFlags.push('High-cardinality identifier');
    }

    if (inferredType === 'categorical' && uniqueCount > 25 && cardinalityRatio > 0.2) {
      qualityFlags.push(`High cardinality (${uniqueCount} categories)`);
      qualityIssues.push({
        severity: 'info',
        category: 'Cardinality',
        column: col,
        title: `High-cardinality categorical "${col}"`,
        detail: `${uniqueCount.toLocaleString()} distinct values (${round(cardinalityRatio * 100, 1)}% uniqueness).`,
        recommendation:
          'Avoid naive one-hot encoding; prefer target encoding, frequency encoding, or native categorical splitters (e.g., CatBoost/LightGBM).',
      });
    }

    if (numericStats && Math.abs(numericStats.skewness) >= 2.0) {
      qualityFlags.push(`Strong skew (${numericStats.skewness})`);
      qualityIssues.push({
        severity: 'info',
        category: 'Distribution Skew',
        column: col,
        title: `Heavily skewed numeric column "${col}"`,
        detail: `Skewness is ${numericStats.skewness} with ${numericStats.outlierCount} IQR outliers (${numericStats.outlierPct}%).`,
        recommendation:
          'Apply log1p/Yeo-Johnson transforms for linear or distance-based models, or use rank/tree-based algorithms.',
      });
    } else if (numericStats && numericStats.outlierPct >= 5) {
      qualityFlags.push(`Outliers (${numericStats.outlierPct}%)`);
    }

    if (
      (inferredType === 'boolean' || (inferredType === 'categorical' && uniqueCount <= 5)) &&
      topValues &&
      topValues.length >= 2 &&
      topValues[0].pct >= 80
    ) {
      qualityFlags.push(`Imbalanced (${topValues[0].pct}% dominant class)`);
    }

    // Candidate role heuristic (initial hint; Gemini refines dynamically)
    let candidateRole: ColumnProfile['candidateRole'] = 'feature';
    if (inferredType === 'constant') {
      candidateRole = 'exclude';
    } else if (inferredType === 'identifier') {
      candidateRole = 'identifier';
    } else if (inferredType === 'datetime' || DATE_NAME_REGEX.test(col)) {
      candidateRole = 'datetime';
    } else if (TARGET_NAME_REGEX.test(col)) {
      candidateRole = 'potential_target';
    }

    const sampleValues = Array.from(freqMap.keys()).slice(0, 5);

    columnProfiles.push({
      name: col,
      inferredType,
      nonNullCount,
      missingCount,
      missingPct,
      uniqueCount,
      cardinalityRatio,
      sampleValues,
      numericStats,
      topValues,
      avgTextLength: inferredType === 'text' ? avgTextLength : undefined,
      dateRange,
      qualityFlags,
      candidateRole,
    });
  }

  // Global dataset-level quality checks
  const overallMissingPct = totalCells > 0 ? round((totalMissingCells / totalCells) * 100, 2) : 0;
  const duplicateRowPct = rowCount > 0 ? round((duplicateRowCount / rowCount) * 100, 2) : 0;
  const completeRowPct = rowCount > 0 ? round((completeRowCount / rowCount) * 100, 2) : 0;

  if (duplicateRowCount > 0) {
    qualityIssues.unshift({
      severity: duplicateRowPct >= 5 ? 'critical' : 'warning',
      category: 'Duplicate Records',
      title: `${duplicateRowCount.toLocaleString()} exact duplicate rows detected`,
      detail: `${duplicateRowPct}% of rows are exact duplicates across all columns.`,
      recommendation:
        'Deduplicate before train/validation splitting to prevent target leakage and inflated evaluation scores.',
    });
  }

  if (rowCount < 100) {
    qualityIssues.push({
      severity: 'warning',
      category: 'Sample Size',
      title: `Small sample size (${rowCount} rows)`,
      detail: 'High-capacity models may overfit on fewer than 100 observations.',
      recommendation:
        'Favor regularized linear/Bayesian models, low-depth ensembles, and repeated cross-validation.',
    });
  }

  // Pairwise Pearson correlations for numeric columns (limit to top 20 numeric cols for speed)
  const numericNames = Object.keys(numericColumnVectors).slice(0, 20);
  const correlations: CorrelationPair[] = [];
  for (let i = 0; i < numericNames.length; i++) {
    for (let j = i + 1; j < numericNames.length; j++) {
      const r = computePearson(
        numericColumnVectors[numericNames[i]],
        numericColumnVectors[numericNames[j]]
      );
      if (r !== null && Math.abs(r) >= 0.35) {
        correlations.push({
          columnA: numericNames[i],
          columnB: numericNames[j],
          pearsonR: round(r, 3),
        });
      }
    }
  }
  correlations.sort((a, b) => Math.abs(b.pearsonR) - Math.abs(a.pearsonR));
  const topCorrelations = correlations.slice(0, 12);

  if (topCorrelations.some((c) => Math.abs(c.pearsonR) >= 0.9)) {
    const highest = topCorrelations[0];
    qualityIssues.push({
      severity: 'warning',
      category: 'Multicollinearity',
      title: `Very high correlation between "${highest.columnA}" and "${highest.columnB}"`,
      detail: `Pearson r = ${highest.pearsonR}. Strong collinearity can destabilize linear coefficients.`,
      recommendation: 'Inspect VIF, apply regularization (Ridge/ElasticNet), or drop redundant features.',
    });
  }

  // Composite quality score (transparent rule-based index, 0-100)
  let score = 100;
  score -= Math.min(35, overallMissingPct * 1.4);
  score -= Math.min(20, duplicateRowPct * 1.8);
  score -= Math.min(15, typeBreakdown.constant * 5);
  const severeMissingCols = columnProfiles.filter((c) => c.missingPct >= 30).length;
  score -= Math.min(15, severeMissingCols * 5);
  if (rowCount < 50) score -= 10;
  const qualityScore = Math.max(10, Math.round(score));

  let qualityTier: DatasetProfile['qualityTier'] = 'Production Ready';
  if (qualityScore < 55) qualityTier = 'High Risk';
  else if (qualityScore < 75) qualityTier = 'Requires Remediation';
  else if (qualityScore < 90) qualityTier = 'Good with Minor Cleaning';

  // Preview rows (sanitized for display)
  const previewRows = rows.slice(0, 12).map((row) => {
    const clean: Record<string, string | number | boolean | null> = {};
    for (const col of columns) {
      const v = row[col];
      if (isMissing(v)) {
        clean[col] = null;
      } else if (v instanceof Date) {
        clean[col] = v.toISOString().split('T')[0];
      } else if (typeof v === 'number' || typeof v === 'boolean') {
        clean[col] = v;
      } else {
        clean[col] = String(v);
      }
    }
    return clean;
  });

  // Sort quality issues by severity
  const sevOrder = { critical: 0, warning: 1, info: 2 };
  qualityIssues.sort((a, b) => sevOrder[a.severity] - sevOrder[b.severity]);

  return {
    fileName,
    fileFormat,
    sheetName,
    availableSheets,
    fileSizeBytes,
    rowCount,
    columnCount,
    totalCells,
    totalMissingCells,
    overallMissingPct,
    duplicateRowCount,
    duplicateRowPct,
    completeRowCount,
    completeRowPct,
    qualityScore,
    qualityTier,
    typeBreakdown,
    columns: columnProfiles,
    qualityIssues,
    topCorrelations,
    previewRows,
    hasTimeDimension: typeBreakdown.datetime > 0,
    hasTextColumns: typeBreakdown.text > 0,
    analyzedAt: new Date().toISOString(),
  };
}
