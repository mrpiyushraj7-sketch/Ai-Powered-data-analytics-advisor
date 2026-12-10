import React, { useState } from 'react';
import { ChevronDown, ChevronRight, RefreshCw } from 'lucide-react';
import type { DatasetProfile, GeminiAdvisoryResult } from '../types/analytics';

interface GeminiAdvisorViewProps {
  profile: DatasetProfile | null;
  advisory: GeminiAdvisoryResult | null;
  isLoading: boolean;
  error: string | null;
  preferredTarget: string;
  businessGoal: string;
  onPreferredTargetChange: (val: string) => void;
  onBusinessGoalChange: (val: string) => void;
  onRunAdvisor: () => void;
  onGoToUpload: () => void;
  onGoToReport: () => void;
}

export function GeminiAdvisorView({
  profile,
  advisory,
  isLoading,
  error,
  preferredTarget,
  businessGoal,
  onPreferredTargetChange,
  onBusinessGoalChange,
  onRunAdvisor,
  onGoToUpload,
  onGoToReport,
}: GeminiAdvisorViewProps) {
  const [selectedRank, setSelectedRank] = useState<number>(1);
  const [expandedPipeline, setExpandedPipeline] = useState<boolean>(true);

  if (!profile) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
        <h2 className="text-lg font-semibold text-slate-900">
          Upload a dataset to generate Gemini ML recommendations
        </h2>
        <p className="mt-1.5 text-sm text-slate-600 max-w-md mx-auto">
          Once a CSV or Excel dataset is profiled, Google Gemini will identify analytical
          objectives, target/input variables, and dynamically rank suitable machine learning
          algorithms without restricting to any predefined list.
        </p>
        <button
          type="button"
          onClick={onGoToUpload}
          className="mt-5 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Upload Dataset
        </button>
      </div>
    );
  }

  const activeAlgo =
    advisory?.recommendedAlgorithms.find((a) => a.rank === selectedRank) ??
    advisory?.recommendedAlgorithms[0];

  return (
    <div className="space-y-8">
      {/* Advisory Controls & Steering Bar */}
      <section className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <p className="text-xs text-slate-500">
              Dynamic Gemini ML Advisory · Unconstrained Algorithm Space · Zero Model Training
            </p>
            <h1 className="mt-1 text-xl font-semibold text-slate-900">
              ML Architecture & Algorithm Ranking for {profile.fileName}
            </h1>
          </div>
          {advisory && (
            <button
              type="button"
              onClick={onGoToReport}
              className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Export Full Report
            </button>
          )}
        </div>

        <div className="mt-4 grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-4">
            <label
              htmlFor="target-select"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Preferred Target Variable (optional)
            </label>
            <select
              id="target-select"
              value={preferredTarget}
              onChange={(e) => onPreferredTargetChange(e.target.value)}
              className="w-full px-3 py-2 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:border-blue-600 focus:outline-none"
            >
              <option value="">Auto-detect from dataset schema</option>
              <option value="None (Unsupervised Discovery)">
                None — Unsupervised / Discovery Only
              </option>
              {profile.columns.map((col) => (
                <option key={col.name} value={col.name}>
                  {col.name} ({col.inferredType})
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-5">
            <label
              htmlFor="business-goal"
              className="block text-xs font-medium text-slate-700 mb-1.5"
            >
              Business Objective or Constraints (optional)
            </label>
            <input
              id="business-goal"
              type="text"
              value={businessGoal}
              onChange={(e) => onBusinessGoalChange(e.target.value)}
              placeholder="e.g., Require regulatory interpretability, detect rare faults early"
              className="w-full px-3 py-2 text-sm text-slate-900 bg-slate-50 border border-slate-200 rounded-lg placeholder:text-slate-400 focus:bg-white focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="md:col-span-3">
            <button
              type="button"
              onClick={onRunAdvisor}
              disabled={isLoading}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:bg-blue-400 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
              {isLoading
                ? 'Analyzing Dataset...'
                : advisory
                  ? 'Re-run Gemini Advisor'
                  : 'Generate ML Advisory'}
            </button>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800 flex flex-wrap items-center justify-between gap-3"
          >
            <div>
              <span className="font-semibold">Advisory Request Failed: </span>
              {error}
            </div>
            <button
              type="button"
              onClick={onRunAdvisor}
              className="px-3 py-1.5 text-xs font-medium text-red-800 bg-white border border-red-200 hover:bg-red-100 rounded-md whitespace-nowrap shrink-0 cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}
      </section>

      {/* Loading Skeleton */}
      {isLoading && (
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div className="text-sm font-medium text-slate-900">
              Google Gemini is auditing {profile.columnCount} columns and ranking candidate
              algorithms for {profile.fileName}...
            </div>
            <span className="text-xs font-mono text-slate-500">Advisory reasoning in progress</span>
          </div>
          <div className="space-y-3 animate-pulse">
            <div className="h-4 bg-slate-100 rounded w-3/4" />
            <div className="h-4 bg-slate-100 rounded w-5/6" />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3">
              <div className="h-28 bg-slate-100 rounded-lg" />
              <div className="h-28 bg-slate-100 rounded-lg" />
              <div className="h-28 bg-slate-100 rounded-lg" />
            </div>
          </div>
        </section>
      )}

      {/* Populated Gemini Advisory Results */}
      {!isLoading && advisory && (
        <>
          {/* 1. Executive Domain Assessment */}
          <section className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="text-base font-semibold text-slate-900">
              01. Domain Context & Executive Readiness Assessment
            </h2>
            <p className="mt-2.5 text-sm text-slate-800 leading-relaxed max-w-4xl">
              {advisory.datasetDomainSummary}
            </p>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed max-w-4xl">
              {advisory.executiveAssessment}
            </p>
          </section>

          {/* 2. Analytical Objectives & Variable Mapping */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200">
                <h2 className="text-base font-semibold text-slate-900">
                  02. Identified Analytical Objectives
                </h2>
                <p className="text-xs text-slate-500">
                  Feasible modeling tasks derived from the schema and statistical profile
                </p>
              </div>
              <div className="divide-y divide-slate-100">
                {advisory.analyticalObjectives.map((obj, idx) => (
                  <div key={idx} className="px-6 py-4">
                    <div className="text-xs text-slate-500 flex flex-wrap items-center gap-1.5">
                      <span
                        className={`font-semibold ${
                          obj.priority === 'Primary'
                            ? 'text-blue-700'
                            : obj.priority === 'Secondary'
                              ? 'text-slate-700'
                              : 'text-slate-500'
                        }`}
                      >
                        {obj.priority}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{obj.problemType}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        Target:{' '}
                        <code className="font-mono text-slate-800">{obj.targetColumn}</code>
                      </span>
                    </div>
                    <h3 className="mt-1 text-sm font-semibold text-slate-900">
                      {obj.objectiveTitle}
                    </h3>
                    <p className="mt-1 text-xs text-slate-600 leading-relaxed">{obj.rationale}</p>
                    <p className="mt-1.5 text-xs text-slate-700">
                      <span className="font-medium text-slate-900">Business value: </span>
                      {obj.businessValue}
                    </p>
                    {obj.keyInputFeatures.length > 0 && (
                      <p className="mt-1.5 text-xs text-slate-500">
                        <span className="font-medium text-slate-700">Key inputs: </span>
                        <span className="font-mono">{obj.keyInputFeatures.join(', ')}</span>
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Variable Mapping */}
            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200">
                <h2 className="text-base font-semibold text-slate-900">
                  03. Target, Input & Feature Engineering Map
                </h2>
                <p className="text-xs text-slate-500">
                  Variable role assignments, leakage exclusions, and derived signal ideas
                </p>
              </div>
              <div className="p-6 space-y-5 text-xs">
                <div>
                  <h3 className="text-xs font-semibold text-slate-900">Candidate Target Variables</h3>
                  <div className="mt-2 space-y-2.5">
                    {advisory.variableMapping.recommendedTargets.map((t, i) => (
                      <div key={i} className="pb-2.5 border-b border-slate-100 last:border-b-0 last:pb-0">
                        <div className="font-mono font-semibold text-blue-800">
                          {t.column}{' '}
                          <span className="font-sans font-normal text-slate-500">
                            · {t.taskType}
                          </span>
                        </div>
                        <p className="mt-0.5 text-slate-600 leading-relaxed">{t.reasoning}</p>
                        <p className="mt-0.5 text-slate-500">{t.classBalanceOrDistributionNote}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100">
                  <h3 className="text-xs font-semibold text-slate-900">Input Feature Groups</h3>
                  <div className="mt-2 space-y-2">
                    {advisory.variableMapping.inputFeatureGroups.map((g, i) => (
                      <div key={i}>
                        <span className="font-semibold text-slate-800">{g.groupName}: </span>
                        <span className="font-mono text-slate-700">{g.columns.join(', ')}</span>
                        <p className="text-slate-500 mt-0.5">{g.analyticalRole}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {advisory.variableMapping.columnsToExclude.length > 0 && (
                  <div className="pt-4 border-t border-slate-100">
                    <h3 className="text-xs font-semibold text-slate-900">
                      Exclude from Model Inputs
                    </h3>
                    <ul className="mt-1.5 space-y-1 text-slate-600">
                      {advisory.variableMapping.columnsToExclude.map((ex, i) => (
                        <li key={i}>
                          <code className="font-mono font-medium text-red-700">{ex.column}</code> —{' '}
                          {ex.reason}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {advisory.variableMapping.featureEngineeringIdeas.length > 0 && (
                  <div className="pt-4 border-t border-slate-100">
                    <h3 className="text-xs font-semibold text-slate-900">
                      High-Leverage Feature Engineering
                    </h3>
                    <div className="mt-2 space-y-2">
                      {advisory.variableMapping.featureEngineeringIdeas.map((fe, i) => (
                        <div key={i}>
                          <span className="font-mono font-medium text-slate-900">
                            {fe.featureName}
                          </span>{' '}
                          <span className="text-slate-500">
                            (from {fe.sourceColumns.join(', ')})
                          </span>
                          <p className="text-slate-600 mt-0.5">
                            {fe.technique} — {fe.expectedBenefit}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* 3. Dynamically Ranked ML Algorithms */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  04. Dynamically Ranked Machine Learning Algorithms
                </h2>
                <p className="text-xs text-slate-500">
                  Selected freely by Gemini based on your dataset&apos;s structure, cardinality,
                  sample size, and quality diagnostics — no predefined algorithm cap
                </p>
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                {advisory.recommendedAlgorithms.length} algorithms ranked
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
              {/* Left Ranking Rail */}
              <div className="lg:col-span-4 divide-y divide-slate-100">
                {advisory.recommendedAlgorithms.map((algo) => {
                  const isSelected = activeAlgo?.rank === algo.rank;
                  return (
                    <button
                      key={algo.rank}
                      type="button"
                      onClick={() => setSelectedRank(algo.rank)}
                      className={`w-full text-left px-5 py-4 transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-blue-50/70'
                          : 'bg-white hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span
                          className={`font-mono font-semibold tabular-nums ${
                            isSelected ? 'text-blue-700' : 'text-slate-500'
                          }`}
                        >
                          Rank #{algo.rank}
                        </span>
                        <span
                          className={`font-medium ${
                            algo.suitabilityRating === 'Optimal Fit'
                              ? 'text-green-700'
                              : algo.suitabilityRating === 'Strong Candidate'
                                ? 'text-blue-700'
                                : 'text-slate-600'
                          }`}
                        >
                          {algo.suitabilityRating}
                        </span>
                      </div>
                      <div
                        className={`mt-1 text-sm font-semibold ${
                          isSelected ? 'text-blue-950' : 'text-slate-900'
                        }`}
                      >
                        {algo.algorithmName}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500">
                        {algo.algorithmFamily} · {algo.learningParadigm}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Right Deep-Dive Specification Panel */}
              {activeAlgo && (
                <div className="lg:col-span-8 p-6 space-y-6">
                  <div>
                    <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2">
                      <span className="font-mono font-semibold text-blue-700">
                        Rank #{activeAlgo.rank}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{activeAlgo.algorithmFamily}</span>
                      <span aria-hidden="true">·</span>
                      <span>{activeAlgo.learningParadigm}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium text-slate-800">
                        {activeAlgo.suitabilityRating}
                      </span>
                    </div>
                    <h3 className="mt-1.5 text-xl font-semibold text-slate-900">
                      {activeAlgo.algorithmName}
                    </h3>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2 border-t border-slate-100">
                    <div>
                      <h4 className="text-xs font-semibold text-slate-900">
                        Why Selected for This Dataset
                      </h4>
                      <p className="mt-1.5 text-sm text-slate-700 leading-relaxed">
                        {activeAlgo.whySelectedForThisDataset}
                      </p>
                    </div>
                    <div>
                      <h4 className="text-xs font-semibold text-slate-900">
                        Ranking Justification & Trade-offs
                      </h4>
                      <p className="mt-1.5 text-sm text-slate-700 leading-relaxed">
                        {activeAlgo.rankingJustification}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-slate-100 text-xs">
                    <div>
                      <h4 className="font-semibold text-slate-900">
                        Dataset-Specific Preprocessing
                      </h4>
                      <ul className="mt-2 space-y-1.5 text-slate-600 list-disc pl-4">
                        {activeAlgo.datasetSpecificPreprocessing.map((item, i) => (
                          <li key={i} className="leading-relaxed">
                            {item}
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div>
                      <h4 className="font-semibold text-slate-900">
                        Statistical Techniques & Diagnostics
                      </h4>
                      <ul className="mt-2 space-y-1.5 text-slate-600 list-disc pl-4">
                        {activeAlgo.statisticalTechniques.map((item, i) => (
                          <li key={i} className="leading-relaxed">
                            {item}
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div>
                      <h4 className="font-semibold text-slate-900">Business Applications</h4>
                      <ul className="mt-2 space-y-1.5 text-slate-600 list-disc pl-4">
                        {activeAlgo.businessApplications.map((item, i) => (
                          <li key={i} className="leading-relaxed">
                            {item}
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div>
                      <h4 className="font-semibold text-slate-900">Expected Outcomes</h4>
                      <ul className="mt-2 space-y-1.5 text-slate-600 list-disc pl-4">
                        {activeAlgo.expectedOutcomes.map((item, i) => (
                          <li key={i} className="leading-relaxed">
                            {item}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-slate-100 grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
                    <div>
                      <h4 className="font-semibold text-slate-900">
                        Recommended Evaluation Metrics
                      </h4>
                      <p className="mt-1.5 font-mono text-slate-700 leading-relaxed">
                        {activeAlgo.evaluationMetrics.join('  ·  ')}
                      </p>
                    </div>
                    <div>
                      <h4 className="font-semibold text-red-800">Limitations & Risks</h4>
                      <ul className="mt-1.5 space-y-1 text-slate-700 list-disc pl-4">
                        {activeAlgo.limitationsAndRisks.map((item, i) => (
                          <li key={i} className="leading-relaxed">
                            {item}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* 4. Global Preprocessing Pipeline & Statistical Methodology */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
              <button
                type="button"
                onClick={() => setExpandedPipeline((v) => !v)}
                className="w-full px-6 py-4 border-b border-slate-200 flex items-center justify-between text-left cursor-pointer hover:bg-slate-50 transition-colors"
              >
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    05. End-to-End Preprocessing Blueprint
                  </h2>
                  <p className="text-xs text-slate-500">
                    Ordered transformation steps mapped to your dataset columns
                  </p>
                </div>
                {expandedPipeline ? (
                  <ChevronDown className="w-4 h-4 text-slate-500" />
                ) : (
                  <ChevronRight className="w-4 h-4 text-slate-500" />
                )}
              </button>

              {expandedPipeline && (
                <div className="divide-y divide-slate-100">
                  {advisory.globalPreprocessingPipeline.map((step) => (
                    <div key={step.stepOrder} className="px-6 py-4">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono font-semibold text-blue-700 tabular-nums">
                          Step {String(step.stepOrder).padStart(2, '0')}
                        </span>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <span className="font-semibold text-slate-900">{step.stage}</span>
                        {step.targetColumns.length > 0 && (
                          <>
                            <span aria-hidden="true" className="text-slate-300">
                              ·
                            </span>
                            <span className="font-mono text-slate-500">
                              {step.targetColumns.join(', ')}
                            </span>
                          </>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-slate-700 leading-relaxed">{step.action}</p>
                      <p className="mt-1 text-xs text-slate-500">
                        <span className="font-medium text-slate-700">Rationale: </span>
                        {step.whyRequired}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5 text-xs">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  06. Statistical Methodology & Governance
                </h2>
                <p className="mt-2 text-sm text-slate-700 leading-relaxed">
                  <span className="font-semibold text-slate-900">Validation Strategy: </span>
                  {advisory.statisticalMethodology.validationStrategy}
                </p>
              </div>

              <div className="pt-4 border-t border-slate-100">
                <h3 className="font-semibold text-slate-900">Recommended Hypothesis Tests</h3>
                <ul className="mt-1.5 space-y-1 text-slate-600 list-disc pl-4">
                  {advisory.statisticalMethodology.hypothesisTests.map((t, i) => (
                    <li key={i}>{t}</li>
                  ))}
                </ul>
              </div>

              <div className="pt-4 border-t border-slate-100">
                <h3 className="font-semibold text-slate-900">Diagnostic & Leakage Checks</h3>
                <ul className="mt-1.5 space-y-1 text-slate-600 list-disc pl-4">
                  {advisory.statisticalMethodology.diagnosticChecks.map((d, i) => (
                    <li key={i}>{d}</li>
                  ))}
                  {advisory.statisticalMethodology.leakagePreventionNotes.map((l, i) => (
                    <li key={`leak-${i}`}>{l}</li>
                  ))}
                </ul>
              </div>

              <div className="pt-4 border-t border-slate-100">
                <h3 className="font-semibold text-slate-900">Business Impact & Key Limitations</h3>
                <p className="mt-1.5 text-slate-700 leading-relaxed">
                  {advisory.businessImpactSummary}
                </p>
                <ul className="mt-2 space-y-1 text-slate-600 list-disc pl-4">
                  {advisory.keyLimitationsAndGovernance.map((g, i) => (
                    <li key={i}>{g}</li>
                  ))}
                </ul>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
