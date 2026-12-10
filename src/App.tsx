import React, { useCallback, useRef, useState } from 'react';
import {
  BarChart3,
  Code2,
  Cpu,
  Download,
  FileSpreadsheet,
  Menu,
  Upload,
  X,
} from 'lucide-react';
import { DatasetUploadView } from './components/DatasetUploadView';
import { GeminiAdvisorView } from './components/GeminiAdvisorView';
import { QualityDiagnosticsView } from './components/QualityDiagnosticsView';
import { ReportExportView } from './components/ReportExportView';
import { StreamlitCodeView } from './components/StreamlitCodeView';
import type { DatasetProfile, GeminiAdvisoryResult } from './types/analytics';
import {
  parseCsvString,
  parseUploadedFile,
  profileDataset,
} from './utils/datasetProfiler';
import { SAMPLE_DATASETS, type SampleDatasetDescriptor } from './utils/sampleDatasets';

type WorkspaceTab = 'upload' | 'quality' | 'advisor' | 'report' | 'streamlit';

const NAV_ITEMS: Array<{
  id: WorkspaceTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'upload', label: 'Dataset Overview', icon: FileSpreadsheet },
  { id: 'quality', label: 'Quality & Schema', icon: BarChart3 },
  { id: 'advisor', label: 'Gemini ML Advisor', icon: Cpu },
  { id: 'report', label: 'Export Report', icon: Download },
  { id: 'streamlit', label: 'Python & Streamlit Code', icon: Code2 },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('upload');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [rawFile, setRawFile] = useState<File | null>(null);
  const [profile, setProfile] = useState<DatasetProfile | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);

  const [advisory, setAdvisory] = useState<GeminiAdvisoryResult | null>(null);
  const [isAnalyzingGemini, setIsAnalyzingGemini] = useState(false);
  const [geminiError, setGeminiError] = useState<string | null>(null);

  const [preferredTarget, setPreferredTarget] = useState<string>('');
  const [businessGoal, setBusinessGoal] = useState<string>('');

  const topFileInputRef = useRef<HTMLInputElement | null>(null);
  const requestSeqRef = useRef<number>(0);

  const runGeminiAnalysis = useCallback(
    async (
      targetProfile: DatasetProfile,
      steering?: { preferredTarget?: string; businessGoal?: string }
    ) => {
      const seq = ++requestSeqRef.current;
      setIsAnalyzingGemini(true);
      setGeminiError(null);
      try {
        const res = await fetch('/api/analyze-dataset', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            profile: targetProfile,
            userSteering: {
              preferredTarget: steering?.preferredTarget?.trim() || '',
              businessGoal: steering?.businessGoal?.trim() || '',
            },
          }),
        });
        const data = await res.json();
        if (seq !== requestSeqRef.current) return;
        if (!res.ok) {
          throw new Error(data?.error || `Server responded with status ${res.status}`);
        }
        setAdvisory(data as GeminiAdvisoryResult);
      } catch (err) {
        if (seq !== requestSeqRef.current) return;
        setGeminiError(
          err instanceof Error ? err.message : 'Unable to generate Gemini ML advisory.'
        );
      } finally {
        if (seq === requestSeqRef.current) {
          setIsAnalyzingGemini(false);
        }
      }
    },
    []
  );

  const handleFileSelected = useCallback(
    async (file: File) => {
      setParseError(null);
      setGeminiError(null);
      setAdvisory(null);
      setPreferredTarget('');
      setBusinessGoal('');
      try {
        const parsed = await parseUploadedFile(file);
        const computedProfile = profileDataset(parsed);
        setRawFile(file);
        setProfile(computedProfile);
        // Kick off Gemini analysis immediately in background so ML Advisor tab populates smoothly
        void runGeminiAnalysis(computedProfile);
      } catch (err) {
        setParseError(err instanceof Error ? err.message : 'Failed to parse uploaded file.');
      }
    },
    [runGeminiAnalysis]
  );

  const handleSheetChange = useCallback(
    async (sheetName: string) => {
      if (!rawFile) return;
      setParseError(null);
      setGeminiError(null);
      setAdvisory(null);
      setPreferredTarget('');
      try {
        const parsed = await parseUploadedFile(rawFile, sheetName);
        const computedProfile = profileDataset(parsed);
        setProfile(computedProfile);
        void runGeminiAnalysis(computedProfile);
      } catch (err) {
        setParseError(err instanceof Error ? err.message : 'Failed to read worksheet.');
      }
    },
    [rawFile, runGeminiAnalysis]
  );

  const handleLoadSample = useCallback(
    (sample: SampleDatasetDescriptor) => {
      setParseError(null);
      setGeminiError(null);
      setAdvisory(null);
      setRawFile(null);
      setPreferredTarget('');
      setBusinessGoal('');
      try {
        const csvText = sample.generateCsv();
        const parsed = parseCsvString(csvText, sample.fileName);
        const computedProfile = profileDataset(parsed);
        setProfile(computedProfile);
        void runGeminiAnalysis(computedProfile);
      } catch (err) {
        setParseError(err instanceof Error ? err.message : 'Failed to load sample dataset.');
      }
    },
    [runGeminiAnalysis]
  );

  const handleManualGeminiRun = useCallback(() => {
    if (!profile) return;
    void runGeminiAnalysis(profile, { preferredTarget, businessGoal });
  }, [profile, preferredTarget, businessGoal, runGeminiAnalysis]);

  const activeNavLabel = NAV_ITEMS.find((i) => i.id === activeTab)?.label ?? 'Dataset Overview';

  const selectTab = (tab: WorkspaceTab) => {
    setActiveTab(tab);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar (260px Enterprise Workspace Canvas) */}
      <aside className="hidden lg:flex lg:flex-col w-[260px] shrink-0 bg-white border-r border-slate-200 sticky top-0 h-screen">
        <div className="h-14 px-5 flex items-center border-b border-slate-200">
          <span className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            Data Analytics Advisor
          </span>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Workspace navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectTab(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-slate-100 text-blue-700'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-blue-700' : 'text-slate-400'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Active Dataset Summary in Sidebar Footer */}
        <div className="p-4 border-t border-slate-200 text-xs">
          {profile ? (
            <div className="space-y-1">
              <div className="text-slate-500">Active Dataset</div>
              <div className="font-mono font-medium text-slate-900 truncate" title={profile.fileName}>
                {profile.fileName}
              </div>
              <div className="text-slate-500 font-mono tabular-nums">
                {profile.rowCount.toLocaleString()} rows · {profile.columnCount} cols
              </div>
              <div className="pt-1 text-slate-600">
                {isAnalyzingGemini
                  ? 'Gemini analyzing schema...'
                  : advisory
                    ? `${advisory.recommendedAlgorithms.length} ML models ranked`
                    : 'Profile ready'}
              </div>
            </div>
          ) : (
            <div className="text-slate-500 leading-relaxed">
              Upload a CSV or Excel dataset to profile schema and generate dynamic Gemini ML advice.
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-50 w-72 max-w-[85vw] bg-white h-full border-r border-slate-200 flex flex-col">
            <div className="h-14 px-5 flex items-center justify-between border-b border-slate-200">
              <span className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
                Data Analytics Advisor
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectTab(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-slate-100 text-blue-700'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-blue-700' : 'text-slate-400'}`} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Contextual Top Bar (SaaS Top Bar Contract: Breadcrumb on Left, 1-2 Actions on Right) */}
        <header className="h-14 bg-white border-b border-slate-200 px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-md cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-500 whitespace-nowrap hidden sm:inline">
                Analytics Advisor
              </span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="font-medium text-slate-900 whitespace-nowrap truncate">
                {activeNavLabel}
              </span>
              {profile && (
                <>
                  <span className="text-slate-300 hidden md:inline" aria-hidden="true">
                    /
                  </span>
                  <span className="font-mono text-xs text-slate-500 truncate max-w-[200px] hidden md:inline">
                    {profile.fileName}
                  </span>
                </>
              )}
            </nav>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <input
              ref={topFileInputRef}
              type="file"
              accept=".csv,.tsv,.xlsx,.xls,.xlsm"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  void handleFileSelected(file);
                  setActiveTab('upload');
                  e.target.value = '';
                }
              }}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => topFileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              Upload Dataset
            </button>
            {profile && (
              <button
                type="button"
                onClick={() => setActiveTab('report')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Export Report
              </button>
            )}
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-8 py-6 sm:py-8">
          {activeTab === 'upload' && (
            <DatasetUploadView
              profile={profile}
              parseError={parseError}
              isAnalyzingGemini={isAnalyzingGemini}
              hasAdvisory={Boolean(advisory)}
              onFileSelected={handleFileSelected}
              onSheetChange={handleSheetChange}
              onLoadSample={handleLoadSample}
              onNavigate={(tab) => setActiveTab(tab)}
            />
          )}

          {activeTab === 'quality' && (
            <QualityDiagnosticsView
              profile={profile}
              onGoToUpload={() => setActiveTab('upload')}
            />
          )}

          {activeTab === 'advisor' && (
            <GeminiAdvisorView
              profile={profile}
              advisory={advisory}
              isLoading={isAnalyzingGemini}
              error={geminiError}
              preferredTarget={preferredTarget}
              businessGoal={businessGoal}
              onPreferredTargetChange={setPreferredTarget}
              onBusinessGoalChange={setBusinessGoal}
              onRunAdvisor={handleManualGeminiRun}
              onGoToUpload={() => setActiveTab('upload')}
              onGoToReport={() => setActiveTab('report')}
            />
          )}

          {activeTab === 'report' && (
            <ReportExportView
              profile={profile}
              advisory={advisory}
              onGoToUpload={() => setActiveTab('upload')}
              onGoToAdvisor={() => setActiveTab('advisor')}
            />
          )}

          {activeTab === 'streamlit' && <StreamlitCodeView />}
        </main>
      </div>
    </div>
  );
}
