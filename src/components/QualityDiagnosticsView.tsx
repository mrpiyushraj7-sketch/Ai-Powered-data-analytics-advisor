import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Search } from 'lucide-react';
import type { ColumnProfile, DatasetProfile } from '../types/analytics';

interface QualityDiagnosticsViewProps {
  profile: DatasetProfile | null;
  onGoToUpload: () => void;
}

type ColumnFilter = 'all' | 'numeric' | 'categorical' | 'temporal_text' | 'issues';

export function QualityDiagnosticsView({
  profile,
  onGoToUpload,
}: QualityDiagnosticsViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<ColumnFilter>('all');
  const [expandedCol, setExpandedCol] = useState<string | null>(null);

  const filteredColumns = useMemo(() => {
    if (!profile) return [];
    return profile.columns.filter((col) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = col.name.toLowerCase().includes(q);
        const matchType = col.inferredType.toLowerCase().includes(q);
        const matchFlag = col.qualityFlags.some((f) => f.toLowerCase().includes(q));
        if (!matchName && !matchType && !matchFlag) return false;
      }
      if (filter === 'numeric') {
        return col.inferredType === 'integer' || col.inferredType === 'float';
      }
      if (filter === 'categorical') {
        return col.inferredType === 'categorical' || col.inferredType === 'boolean';
      }
      if (filter === 'temporal_text') {
        return (
          col.inferredType === 'datetime' ||
          col.inferredType === 'text' ||
          col.inferredType === 'identifier'
        );
      }
      if (filter === 'issues') {
        return col.qualityFlags.length > 0 || col.missingCount > 0;
      }
      return true;
    });
  }, [profile, searchQuery, filter]);

  if (!profile) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
        <h2 className="text-lg font-semibold text-slate-900">
          Upload a dataset to inspect schema and data quality
        </h2>
        <p className="mt-1.5 text-sm text-slate-600 max-w-md mx-auto">
          Column-level missingness, cardinality, distribution skewness, IQR outliers, duplicate
          records, and numeric correlations will appear here automatically.
        </p>
        <button
          type="button"
          onClick={onGoToUpload}
          className="mt-5 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Go to Dataset Upload
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Column Diagnostics Grid */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-lg font-semibold text-slate-900">
              Column Schema & Statistical Diagnostics
            </h1>
            <p className="text-xs text-slate-500">
              {profile.columnCount} columns profiled · Click any row to inspect distributions,
              quartiles, outliers, or top category frequencies
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter columns..."
                aria-label="Filter columns"
                className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:bg-white focus:border-blue-600 focus:outline-none w-48"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  ['all', 'All'],
                  ['numeric', 'Numeric'],
                  ['categorical', 'Categorical'],
                  ['temporal_text', 'Date / Text'],
                  ['issues', 'With Flags'],
                ] as [ColumnFilter, string][]
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    filter === key
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-2.5 pl-6 pr-3 w-8" />
                <th className="py-2.5 px-3">Column Name</th>
                <th className="py-2.5 px-3">Semantic Type</th>
                <th className="py-2.5 px-3 text-right">Missing</th>
                <th className="py-2.5 px-3 text-right">Unique</th>
                <th className="py-2.5 px-3 text-right">Cardinality</th>
                <th className="py-2.5 px-3">Initial Role</th>
                <th className="py-2.5 pl-3 pr-6">Quality Signals</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredColumns.map((col) => {
                const isExpanded = expandedCol === col.name;
                return (
                  <React.Fragment key={col.name}>
                    <tr
                      onClick={() => setExpandedCol(isExpanded ? null : col.name)}
                      className="hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      <td className="py-3 pl-6 pr-3 text-slate-400">
                        {isExpanded ? (
                          <ChevronDown className="w-4 h-4 text-slate-600" />
                        ) : (
                          <ChevronRight className="w-4 h-4" />
                        )}
                      </td>
                      <td className="py-3 px-3 font-medium text-slate-900 font-mono">
                        {col.name}
                      </td>
                      <td className="py-3 px-3 text-slate-600 capitalize">{col.inferredType}</td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums">
                        <div className="inline-flex items-center justify-end gap-2">
                          <div className="w-14 h-1.5 bg-slate-100 rounded-full overflow-hidden hidden sm:block">
                            <div
                              className={`h-full rounded-full ${
                                col.missingPct >= 30
                                  ? 'bg-red-600'
                                  : col.missingPct >= 5
                                    ? 'bg-amber-500'
                                    : 'bg-blue-600'
                              }`}
                              style={{ width: `${Math.min(100, col.missingPct)}%` }}
                            />
                          </div>
                          <span
                            className={
                              col.missingPct >= 30
                                ? 'text-red-700 font-medium'
                                : col.missingPct > 0
                                  ? 'text-amber-700'
                                  : 'text-slate-600'
                            }
                          >
                            {col.missingPct}%
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-800">
                        {col.uniqueCount.toLocaleString()}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600">
                        {(col.cardinalityRatio * 100).toFixed(1)}%
                      </td>
                      <td className="py-3 px-3 text-slate-600">
                        {col.candidateRole.replace('_', ' ')}
                      </td>
                      <td className="py-3 pl-3 pr-6 text-slate-600">
                        {col.qualityFlags.length > 0 ? (
                          <span className="text-amber-800">{col.qualityFlags.join(' · ')}</span>
                        ) : (
                          <span className="text-green-700">Nominal</span>
                        )}
                      </td>
                    </tr>
                    {isExpanded && <ExpandedColumnRow col={col} />}
                  </React.Fragment>
                );
              })}

              {filteredColumns.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-sm text-slate-500">
                    No columns match your current search or filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Quality Findings & Numeric Correlations */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Data Quality Audit</h2>
              <p className="text-xs text-slate-500">
                {profile.qualityIssues.length} diagnostic finding
                {profile.qualityIssues.length === 1 ? '' : 's'} identified across the dataset
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-600">
              Score {profile.qualityScore}/100
            </span>
          </div>

          {profile.qualityIssues.length === 0 ? (
            <div className="p-6 text-sm text-green-800">
              No structural quality defects, high missingness, or duplicate records detected.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {profile.qualityIssues.map((issue, i) => (
                <div key={i} className="px-6 py-4">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className={`font-semibold ${
                        issue.severity === 'critical'
                          ? 'text-red-700'
                          : issue.severity === 'warning'
                            ? 'text-amber-700'
                            : 'text-blue-700'
                      }`}
                    >
                      {issue.severity === 'critical'
                        ? 'Critical'
                        : issue.severity === 'warning'
                          ? 'Warning'
                          : 'Observation'}
                    </span>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span className="text-slate-500">{issue.category}</span>
                    {issue.column && (
                      <>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <span className="font-mono text-slate-700">{issue.column}</span>
                      </>
                    )}
                  </div>
                  <h3 className="mt-1 text-sm font-semibold text-slate-900">{issue.title}</h3>
                  <p className="mt-1 text-xs text-slate-600 leading-relaxed">{issue.detail}</p>
                  <p className="mt-1.5 text-xs text-slate-700">
                    <span className="font-medium text-slate-900">Suggested remediation: </span>
                    {issue.recommendation}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Numeric Correlations */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-900">
              Strongest Numeric Correlations
            </h2>
            <p className="text-xs text-slate-500">
              Pairwise Pearson r coefficients with |r| ≥ 0.35
            </p>
          </div>

          {profile.topCorrelations.length === 0 ? (
            <div className="p-6 text-xs text-slate-500">
              No numeric feature pairs exceeded |r| ≥ 0.35, or fewer than two numeric columns exist.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {profile.topCorrelations.map((pair, idx) => {
                const absR = Math.abs(pair.pearsonR);
                const isPositive = pair.pearsonR >= 0;
                return (
                  <div key={idx} className="px-6 py-3 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <div className="text-xs font-mono text-slate-900 truncate">
                        {pair.columnA} <span className="text-slate-400">↔</span> {pair.columnB}
                      </div>
                      <div className="mt-1.5 w-36 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            isPositive ? 'bg-blue-700' : 'bg-amber-600'
                          }`}
                          style={{ width: `${Math.round(absR * 100)}%` }}
                        />
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div
                        className={`text-sm font-mono font-semibold tabular-nums ${
                          absR >= 0.85 ? 'text-amber-700' : 'text-slate-900'
                        }`}
                      >
                        {pair.pearsonR > 0 ? `+${pair.pearsonR.toFixed(3)}` : pair.pearsonR.toFixed(3)}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {absR >= 0.85 ? 'Collinear' : isPositive ? 'Positive' : 'Inverse'}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

function ExpandedColumnRow({ col }: { col: ColumnProfile }) {
  return (
    <tr className="bg-slate-50/70">
      <td colSpan={8} className="px-6 py-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <div className="text-xs font-semibold text-slate-800 mb-2">
              Summary Statistics & Metadata
            </div>
            <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-2 text-xs">
              <div>
                <dt className="text-slate-500">Non-Null Count</dt>
                <dd className="font-mono tabular-nums text-slate-900">
                  {col.nonNullCount.toLocaleString()}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Missing Count</dt>
                <dd className="font-mono tabular-nums text-slate-900">
                  {col.missingCount.toLocaleString()} ({col.missingPct}%)
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Unique Values</dt>
                <dd className="font-mono tabular-nums text-slate-900">
                  {col.uniqueCount.toLocaleString()}
                </dd>
              </div>

              {col.numericStats && (
                <>
                  <div>
                    <dt className="text-slate-500">Min / Max</dt>
                    <dd className="font-mono tabular-nums text-slate-900">
                      {col.numericStats.min} / {col.numericStats.max}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Mean / Median</dt>
                    <dd className="font-mono tabular-nums text-slate-900">
                      {col.numericStats.mean} / {col.numericStats.median}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Std Dev / IQR</dt>
                    <dd className="font-mono tabular-nums text-slate-900">
                      {col.numericStats.std} / {col.numericStats.iqr}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Skewness</dt>
                    <dd className="font-mono tabular-nums text-slate-900">
                      {col.numericStats.skewness}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">IQR Outliers</dt>
                    <dd className="font-mono tabular-nums text-slate-900">
                      {col.numericStats.outlierCount} ({col.numericStats.outlierPct}%)
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Zeros / Negatives</dt>
                    <dd className="font-mono tabular-nums text-slate-900">
                      {col.numericStats.zeroCount} / {col.numericStats.negativeCount}
                    </dd>
                  </div>
                </>
              )}

              {col.dateRange && (
                <div className="col-span-2">
                  <dt className="text-slate-500">Observed Date Span</dt>
                  <dd className="font-mono tabular-nums text-slate-900">
                    {col.dateRange.min} to {col.dateRange.max}
                  </dd>
                </div>
              )}

              {col.avgTextLength !== undefined && (
                <div>
                  <dt className="text-slate-500">Avg Character Length</dt>
                  <dd className="font-mono tabular-nums text-slate-900">
                    {col.avgTextLength} chars
                  </dd>
                </div>
              )}
            </dl>
          </div>

          <div>
            {col.topValues && col.topValues.length > 0 ? (
              <>
                <div className="text-xs font-semibold text-slate-800 mb-2">
                  Top Value Distribution
                </div>
                <div className="space-y-1.5">
                  {col.topValues.map((tv) => (
                    <div key={tv.value} className="flex items-center gap-3 text-xs">
                      <span className="w-28 truncate font-mono text-slate-700" title={tv.value}>
                        {tv.value}
                      </span>
                      <div className="flex-1 h-2 bg-slate-200 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-blue-700 rounded-full"
                          style={{ width: `${Math.min(100, tv.pct)}%` }}
                        />
                      </div>
                      <span className="w-24 text-right font-mono tabular-nums text-slate-600">
                        {tv.count} ({tv.pct}%)
                      </span>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <>
                <div className="text-xs font-semibold text-slate-800 mb-2">Sample Values</div>
                <p className="text-xs font-mono text-slate-600 leading-relaxed break-words">
                  {col.sampleValues.length > 0 ? col.sampleValues.join('  |  ') : 'No non-null values'}
                </p>
              </>
            )}
          </div>
        </div>
      </td>
    </tr>
  );
}
