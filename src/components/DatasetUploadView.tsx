import React, { useRef, useState } from 'react';
import { ArrowRight, FileSpreadsheet, Upload } from 'lucide-react';
import type { DatasetProfile, InferredColumnType } from '../types/analytics';
import { SAMPLE_DATASETS, type SampleDatasetDescriptor } from '../utils/sampleDatasets';

interface DatasetUploadViewProps {
  profile: DatasetProfile | null;
  parseError: string | null;
  isAnalyzingGemini: boolean;
  hasAdvisory: boolean;
  onFileSelected: (file: File) => void;
  onSheetChange: (sheetName: string) => void;
  onLoadSample: (sample: SampleDatasetDescriptor) => void;
  onNavigate: (tab: 'quality' | 'advisor' | 'report') => void;
}

const TYPE_LABELS: Record<InferredColumnType, string> = {
  integer: 'Integer',
  float: 'Float',
  categorical: 'Categorical',
  boolean: 'Boolean',
  datetime: 'Datetime',
  text: 'Free Text',
  identifier: 'Identifier',
  constant: 'Constant',
};

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function DatasetUploadView({
  profile,
  parseError,
  isAnalyzingGemini,
  hasAdvisory,
  onFileSelected,
  onSheetChange,
  onLoadSample,
  onNavigate,
}: DatasetUploadViewProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onFileSelected(file);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onFileSelected(file);
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-8">
      {/* Header & Upload Dropzone */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`lg:col-span-7 bg-white border rounded-xl p-6 sm:p-8 flex flex-col justify-between transition-colors ${
            isDragging
              ? 'border-blue-600 bg-blue-50/40'
              : 'border-slate-200 hover:border-slate-300'
          }`}
        >
          <div>
            <p className="text-xs font-medium text-slate-500">
              Dataset Ingestion · CSV, XLSX, XLS · Advisory Only (No Model Training)
            </p>
            <h1 className="mt-2 text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900">
              Upload a dataset for automated schema audit and ML architecture advice
            </h1>
            <p className="mt-2.5 text-sm text-slate-600 leading-relaxed max-w-2xl">
              Every column is inspected for semantic type, missingness, duplicates, cardinality,
              skewness, outliers, and correlations. Google Gemini then dynamically selects and
              ranks machine learning algorithms tailored to your exact data.
            </p>
          </div>

          <div className="mt-6 pt-5 border-t border-slate-100 flex flex-wrap items-center gap-3">
            <input
              ref={inputRef}
              type="file"
              accept=".csv,.tsv,.xlsx,.xls,.xlsm"
              onChange={handleInputChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
            >
              <Upload className="w-4 h-4" />
              Select CSV or Excel File
            </button>
            <span className="text-xs text-slate-500">
              or drag and drop a file onto this panel
            </span>
          </div>

          {parseError && (
            <div
              role="alert"
              className="mt-4 px-3.5 py-2.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800"
            >
              <span className="font-semibold">Upload Error:</span> {parseError}
            </div>
          )}
        </div>

        {/* Sample Datasets Panel */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Test Dynamic Adaptation with Sample Datasets
            </h2>
            <p className="mt-1 text-xs text-slate-500 leading-relaxed">
              Load datasets from distinct domains to observe how schema diagnostics, objectives,
              and Gemini algorithm rankings change automatically.
            </p>
          </div>

          <div className="mt-4 divide-y divide-slate-100">
            {SAMPLE_DATASETS.map((sample) => {
              const isActive = profile?.fileName === sample.fileName;
              return (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => onLoadSample(sample)}
                  className={`w-full text-left py-3 first:pt-1 last:pb-1 group flex items-start justify-between gap-3 transition-colors cursor-pointer ${
                    isActive ? 'text-blue-700' : 'text-slate-900 hover:text-blue-700'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium flex items-center gap-2">
                      <FileSpreadsheet className="w-4 h-4 shrink-0 text-slate-400 group-hover:text-blue-600" />
                      <span className="truncate">{sample.name}</span>
                      {isActive && (
                        <span className="text-xs font-normal text-blue-700 whitespace-nowrap">
                          · Active
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500 truncate">{sample.summary}</p>
                  </div>
                  <ArrowRight className="w-4 h-4 shrink-0 mt-0.5 text-slate-400 group-hover:text-blue-700 group-hover:translate-x-0.5 transition-transform" />
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Active Dataset Overview */}
      {profile ? (
        <>
          {/* File Metadata & Multi-Sheet Selector + Quick Actions */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="text-xs text-slate-500 flex flex-wrap items-center gap-1.5">
                  <span>{profile.fileFormat} Dataset</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {formatFileSize(profile.fileSizeBytes)}
                  </span>
                  {profile.sheetName && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>Worksheet: {profile.sheetName}</span>
                    </>
                  )}
                </div>
                <h2 className="mt-0.5 text-lg font-semibold text-slate-900 truncate">
                  {profile.fileName}
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {profile.availableSheets && profile.availableSheets.length > 1 && (
                  <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
                    <span>Sheet:</span>
                    <select
                      value={profile.sheetName}
                      onChange={(e) => onSheetChange(e.target.value)}
                      className="px-2.5 py-1.5 text-xs font-medium text-slate-900 bg-slate-50 border border-slate-200 rounded-md focus-visible:outline-2 focus-visible:outline-blue-700"
                    >
                      {profile.availableSheets.map((sheet) => (
                        <option key={sheet} value={sheet}>
                          {sheet}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                <button
                  type="button"
                  onClick={() => onNavigate('quality')}
                  className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Inspect Column Diagnostics
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('advisor')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isAnalyzingGemini
                    ? 'Viewing Gemini Analysis...'
                    : hasAdvisory
                      ? 'View ML Algorithm Rankings'
                      : 'Open Gemini ML Advisor'}
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* 5-Column KPI Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
              <div className="p-5">
                <div className="text-xs text-slate-500">Total Observations</div>
                <div className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-slate-900">
                  {profile.rowCount.toLocaleString()}
                </div>
                <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
                  {profile.completeRowPct}% complete rows
                </div>
              </div>

              <div className="p-5">
                <div className="text-xs text-slate-500">Feature Columns</div>
                <div className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-slate-900">
                  {profile.columnCount}
                </div>
                <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
                  {profile.totalCells.toLocaleString()} total cells
                </div>
              </div>

              <div className="p-5">
                <div className="text-xs text-slate-500">Data Quality Index</div>
                <div className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-slate-900">
                  {profile.qualityScore}
                  <span className="text-sm font-normal text-slate-400">/100</span>
                </div>
                <div
                  className={`mt-1 text-xs font-medium ${
                    profile.qualityScore >= 85
                      ? 'text-green-700'
                      : profile.qualityScore >= 65
                        ? 'text-amber-700'
                        : 'text-red-700'
                  }`}
                >
                  {profile.qualityTier}
                </div>
              </div>

              <div className="p-5">
                <div className="text-xs text-slate-500">Missing Values</div>
                <div className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-slate-900">
                  {profile.overallMissingPct}%
                </div>
                <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
                  {profile.totalMissingCells.toLocaleString()} empty cells
                </div>
              </div>

              <div className="p-5 col-span-2 sm:col-span-1">
                <div className="text-xs text-slate-500">Duplicate Rows</div>
                <div className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-slate-900">
                  {profile.duplicateRowCount.toLocaleString()}
                </div>
                <div
                  className={`mt-1 text-xs font-mono tabular-nums ${
                    profile.duplicateRowCount > 0 ? 'text-amber-700 font-medium' : 'text-green-700'
                  }`}
                >
                  {profile.duplicateRowCount > 0
                    ? `${profile.duplicateRowPct}% duplicates`
                    : 'Zero exact duplicates'}
                </div>
              </div>
            </div>

            {/* Semantic Type Composition Strip */}
            <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-slate-600">
              <span className="font-medium text-slate-800">Detected Schema Composition:</span>
              {(Object.entries(profile.typeBreakdown) as [InferredColumnType, number][])
                .filter(([, count]) => count > 0)
                .map(([type, count]) => (
                  <span key={type} className="inline-flex items-center gap-1.5">
                    <span>{TYPE_LABELS[type]}</span>
                    <span className="font-mono font-medium tabular-nums text-slate-900">
                      {count}
                    </span>
                  </span>
                ))}
            </div>
          </section>

          {/* Data Preview Table */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">Dataset Sample Preview</h2>
                <p className="text-xs text-slate-500">
                  Showing first {profile.previewRows.length} of{' '}
                  {profile.rowCount.toLocaleString()} rows across {profile.columnCount} columns
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200">
                    <th className="py-2.5 px-4 text-xs font-semibold text-slate-500 font-mono w-12">
                      #
                    </th>
                    {profile.columns.map((col) => (
                      <th
                        key={col.name}
                        className="py-2.5 px-4 text-xs font-semibold text-slate-700 whitespace-nowrap"
                      >
                        <div>{col.name}</div>
                        <div className="text-[11px] font-normal text-slate-400">
                          {col.inferredType}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {profile.previewRows.map((row, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-2.5 px-4 font-mono tabular-nums text-slate-400">
                        {idx + 1}
                      </td>
                      {profile.columns.map((col) => {
                        const val = row[col.name];
                        const isNum =
                          col.inferredType === 'integer' || col.inferredType === 'float';
                        return (
                          <td
                            key={col.name}
                            className={`py-2.5 px-4 max-w-[240px] truncate ${
                              isNum ? 'font-mono tabular-nums text-slate-900' : 'text-slate-700'
                            }`}
                            title={val === null ? 'Missing' : String(val)}
                          >
                            {val === null ? (
                              <span className="text-amber-700 font-mono text-[11px]">null</span>
                            ) : (
                              String(val)
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      ) : (
        <section className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <h2 className="text-lg font-semibold text-slate-900">No dataset loaded yet</h2>
          <p className="mt-1.5 text-sm text-slate-600 max-w-lg mx-auto">
            Upload your own CSV or Excel file above, or select one of the three built-in domain
            datasets to run automated profiling and dynamic Gemini algorithm ranking.
          </p>
        </section>
      )}
    </div>
  );
}
