import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, FileCode, FileText } from 'lucide-react';
import type { DatasetProfile, GeminiAdvisoryResult } from '../types/analytics';
import {
  buildHtmlReport,
  buildMarkdownReport,
  triggerFileDownload,
} from '../utils/reportGenerator';

interface ReportExportViewProps {
  profile: DatasetProfile | null;
  advisory: GeminiAdvisoryResult | null;
  onGoToUpload: () => void;
  onGoToAdvisor: () => void;
}

export function ReportExportView({
  profile,
  advisory,
  onGoToUpload,
  onGoToAdvisor,
}: ReportExportViewProps) {
  const [copied, setCopied] = useState(false);

  const markdownReport = useMemo(() => {
    if (!profile) return '';
    return buildMarkdownReport(profile, advisory);
  }, [profile, advisory]);

  if (!profile) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
        <h2 className="text-lg font-semibold text-slate-900">No advisory report ready yet</h2>
        <p className="mt-1.5 text-sm text-slate-600 max-w-md mx-auto">
          Upload a dataset and run the Gemini ML Advisor to generate a downloadable executive
          report in Markdown, printable HTML, or structured JSON.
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

  const baseName = profile.fileName.replace(/\.[^.]+$/, '');

  const handleDownloadMarkdown = () => {
    triggerFileDownload(markdownReport, `${baseName}_analytics_advisory.md`, 'text/markdown;charset=utf-8');
  };

  const handleDownloadHtml = () => {
    const html = buildHtmlReport(profile, advisory);
    triggerFileDownload(html, `${baseName}_analytics_advisory.html`, 'text/html;charset=utf-8');
  };

  const handleDownloadJson = () => {
    const json = JSON.stringify({ datasetProfile: profile, geminiAdvisory: advisory }, null, 2);
    triggerFileDownload(json, `${baseName}_analytics_advisory.json`, 'application/json;charset=utf-8');
  };

  const handleCopyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(markdownReport);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked in restricted frame
    }
  };

  return (
    <div className="space-y-6">
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs text-slate-500">
              Executive Deliverable · {profile.fileName} ·{' '}
              {advisory ? 'Includes Gemini ML Rankings' : 'Schema Profile Only'}
            </p>
            <h1 className="mt-1 text-xl font-semibold text-slate-900">
              Downloadable Analytics Advisory Report
            </h1>
            <p className="mt-1 text-sm text-slate-600 max-w-2xl">
              Export your complete dataset audit, data quality findings, variable mapping,
              dynamically ranked ML algorithms, preprocessing blueprint, and governance notes.
            </p>
          </div>

          {!advisory && (
            <button
              type="button"
              onClick={onGoToAdvisor}
              className="px-3.5 py-2 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Run Gemini Advisor First
            </button>
          )}
        </div>

        <div className="mt-5 pt-5 border-t border-slate-100 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleDownloadHtml}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Download Printable HTML (.html)
          </button>

          <button
            type="button"
            onClick={handleDownloadMarkdown}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileText className="w-4 h-4" />
            Download Markdown (.md)
          </button>

          <button
            type="button"
            onClick={handleDownloadJson}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileCode className="w-4 h-4" />
            Download Structured JSON (.json)
          </button>

          <button
            type="button"
            onClick={handleCopyMarkdown}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copied ? <Check className="w-4 h-4 text-green-700" /> : <Copy className="w-4 h-4" />}
            {copied ? 'Copied Markdown' : 'Copy Markdown'}
          </button>
        </div>
      </section>

      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-700">
            Report Preview (Markdown Source)
          </span>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            {markdownReport.split('\n').length} lines
          </span>
        </div>
        <pre className="p-6 text-xs font-mono text-slate-800 leading-relaxed whitespace-pre-wrap overflow-x-auto max-h-[640px]">
          {markdownReport}
        </pre>
      </section>
    </div>
  );
}
