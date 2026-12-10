import React, { useEffect, useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import type { StreamlitBundleFile } from '../types/analytics';
import { triggerFileDownload } from '../utils/reportGenerator';

export function StreamlitCodeView() {
  const [files, setFiles] = useState<StreamlitBundleFile[]>([]);
  const [activeFileName, setActiveFileName] = useState<string>('app.py');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);

  useEffect(() => {
    let cancelled = false;
    async function loadBundle() {
      setIsLoading(true);
      setError(null);
      try {
        const res = await fetch('/api/streamlit-bundle');
        if (!res.ok) throw new Error(`Failed to fetch Python source bundle (${res.status})`);
        const data = await res.json();
        if (!cancelled) {
          setFiles(data.files ?? []);
          if (data.files?.length > 0) {
            setActiveFileName(data.files[0].name);
          }
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Could not load source files.');
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }
    loadBundle();
    return () => {
      cancelled = true;
    };
  }, []);

  const activeFile = files.find((f) => f.name === activeFileName) ?? files[0];

  const handleCopy = async () => {
    if (!activeFile) return;
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  };

  const handleDownloadActive = () => {
    if (!activeFile) return;
    triggerFileDownload(activeFile.content, activeFile.name, 'text/plain;charset=utf-8');
  };

  const handleDownloadAllBundle = () => {
    if (files.length === 0) return;
    const combined = files
      .map(
        (f) =>
          `${'='.repeat(78)}\nFILE: ${f.path}\n${'='.repeat(78)}\n\n${f.content}\n`
      )
      .join('\n');
    triggerFileDownload(
      combined,
      'ai_data_analytics_advisor_streamlit_source.txt',
      'text/plain;charset=utf-8'
    );
  };

  return (
    <div className="space-y-6">
      {/* Header & Quick Deployment Summary */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs text-slate-500">
              Complete Python Source Bundle · Streamlit · Pandas · google-genai SDK
            </p>
            <h1 className="mt-1 text-xl font-semibold text-slate-900">
              Python, Streamlit & Pandas Implementation + Deployment Guide
            </h1>
            <p className="mt-1 text-sm text-slate-600 max-w-3xl">
              Inspect, copy, or download the complete standalone Python/Streamlit codebase
              (<code className="font-mono text-slate-800">app.py</code>,{' '}
              <code className="font-mono text-slate-800">analyzer.py</code>,{' '}
              <code className="font-mono text-slate-800">gemini_advisor.py</code>,{' '}
              <code className="font-mono text-slate-800">report_generator.py</code>,{' '}
              <code className="font-mono text-slate-800">requirements.txt</code>, and{' '}
              <code className="font-mono text-slate-800">README.md</code>).
            </p>
          </div>

          <button
            type="button"
            onClick={handleDownloadAllBundle}
            disabled={files.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:bg-blue-400 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Download Complete Bundle
          </button>
        </div>

        {/* 3-Column Deployment Steps */}
        <div className="mt-5 pt-5 border-t border-slate-100 grid grid-cols-1 md:grid-cols-3 gap-6 text-xs">
          <div>
            <div className="font-semibold text-slate-900">01. Local Run</div>
            <pre className="mt-2 p-3 bg-slate-50 border border-slate-200 rounded-lg font-mono text-slate-800 overflow-x-auto leading-relaxed">
{`pip install -r requirements.txt
export GEMINI_API_KEY="your-key"
streamlit run app.py`}
            </pre>
          </div>

          <div>
            <div className="font-semibold text-slate-900">02. Streamlit Community Cloud</div>
            <p className="mt-2 text-slate-600 leading-relaxed">
              Push the <code className="font-mono text-slate-800">streamlit_app/</code> folder to
              GitHub, connect it at <span className="font-medium text-slate-800">share.streamlit.io</span>,
              point main file to <code className="font-mono text-slate-800">streamlit_app/app.py</code>,
              and add <code className="font-mono text-slate-800">GEMINI_API_KEY</code> under
              Advanced Settings → Secrets.
            </p>
          </div>

          <div>
            <div className="font-semibold text-slate-900">03. Docker / Cloud Run</div>
            <pre className="mt-2 p-3 bg-slate-50 border border-slate-200 rounded-lg font-mono text-slate-800 overflow-x-auto leading-relaxed">
{`docker build -t analytics-advisor .
docker run -p 8501:8501 \\
  -e GEMINI_API_KEY="your-key" \\
  analytics-advisor`}
            </pre>
          </div>
        </div>
      </section>

      {/* Source File Viewer */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-sm text-slate-500">Loading Python source files...</div>
        ) : error ? (
          <div className="p-6 text-sm text-red-700">{error}</div>
        ) : (
          <>
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
                {files.map((file) => (
                  <button
                    key={file.name}
                    type="button"
                    onClick={() => setActiveFileName(file.name)}
                    className={`px-3 py-1.5 text-xs font-mono font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      activeFile?.name === file.name
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {file.name}
                  </button>
                ))}
              </div>

              {activeFile && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {copied ? (
                      <Check className="w-3.5 h-3.5 text-green-700" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    {copied ? 'Copied' : 'Copy File'}
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadActive}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download {activeFile.name}
                  </button>
                </div>
              )}
            </div>

            {activeFile && (
              <>
                <div className="px-6 py-2.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <span>{activeFile.description}</span>
                  <span className="font-mono tabular-nums">
                    {activeFile.path} · {activeFile.content.split('\n').length} lines
                  </span>
                </div>
                <pre className="p-6 bg-slate-950 text-slate-100 text-xs font-mono leading-relaxed overflow-x-auto max-h-[620px]">
                  <code>{activeFile.content}</code>
                </pre>
              </>
            )}
          </>
        )}
      </section>
    </div>
  );
}
