export type InferredColumnType =
  | 'integer'
  | 'float'
  | 'categorical'
  | 'boolean'
  | 'datetime'
  | 'text'
  | 'identifier'
  | 'constant';

export interface NumericStats {
  min: number;
  max: number;
  mean: number;
  median: number;
  std: number;
  q25: number;
  q75: number;
  iqr: number;
  skewness: number;
  zeroCount: number;
  negativeCount: number;
  outlierCount: number;
  outlierPct: number;
}

export interface CategoricalTopValue {
  value: string;
  count: number;
  pct: number;
}

export interface ColumnProfile {
  name: string;
  inferredType: InferredColumnType;
  nonNullCount: number;
  missingCount: number;
  missingPct: number;
  uniqueCount: number;
  cardinalityRatio: number;
  sampleValues: string[];
  numericStats?: NumericStats;
  topValues?: CategoricalTopValue[];
  avgTextLength?: number;
  dateRange?: { min: string; max: string };
  qualityFlags: string[];
  candidateRole: 'identifier' | 'datetime' | 'potential_target' | 'feature' | 'exclude';
}

export interface QualityIssue {
  severity: 'critical' | 'warning' | 'info';
  category: string;
  column?: string;
  title: string;
  detail: string;
  recommendation: string;
}

export interface CorrelationPair {
  columnA: string;
  columnB: string;
  pearsonR: number;
}

export interface DatasetProfile {
  fileName: string;
  fileFormat: 'CSV' | 'Excel';
  sheetName?: string;
  availableSheets?: string[];
  fileSizeBytes: number;
  rowCount: number;
  columnCount: number;
  totalCells: number;
  totalMissingCells: number;
  overallMissingPct: number;
  duplicateRowCount: number;
  duplicateRowPct: number;
  completeRowCount: number;
  completeRowPct: number;
  qualityScore: number;
  qualityTier: 'Production Ready' | 'Good with Minor Cleaning' | 'Requires Remediation' | 'High Risk';
  typeBreakdown: Record<InferredColumnType, number>;
  columns: ColumnProfile[];
  qualityIssues: QualityIssue[];
  topCorrelations: CorrelationPair[];
  previewRows: Record<string, string | number | boolean | null>[];
  hasTimeDimension: boolean;
  hasTextColumns: boolean;
  analyzedAt: string;
}

export interface AnalyticalObjective {
  objectiveTitle: string;
  problemType: string;
  priority: 'Primary' | 'Secondary' | 'Exploratory';
  targetColumn: string;
  keyInputFeatures: string[];
  rationale: string;
  businessValue: string;
}

export interface VariableMapping {
  recommendedTargets: Array<{
    column: string;
    taskType: string;
    reasoning: string;
    classBalanceOrDistributionNote: string;
  }>;
  inputFeatureGroups: Array<{
    groupName: string;
    columns: string[];
    analyticalRole: string;
  }>;
  columnsToExclude: Array<{
    column: string;
    reason: string;
  }>;
  featureEngineeringIdeas: Array<{
    featureName: string;
    sourceColumns: string[];
    technique: string;
    expectedBenefit: string;
  }>;
}

export interface RecommendedAlgorithm {
  rank: number;
  algorithmName: string;
  algorithmFamily: string;
  learningParadigm: string;
  suitabilityRating: 'Optimal Fit' | 'Strong Candidate' | 'Viable Alternative' | 'Specialized / Baseline';
  whySelectedForThisDataset: string;
  rankingJustification: string;
  datasetSpecificPreprocessing: string[];
  statisticalTechniques: string[];
  evaluationMetrics: string[];
  businessApplications: string[];
  expectedOutcomes: string[];
  limitationsAndRisks: string[];
}

export interface GeminiAdvisoryResult {
  datasetDomainSummary: string;
  executiveAssessment: string;
  analyticalObjectives: AnalyticalObjective[];
  variableMapping: VariableMapping;
  recommendedAlgorithms: RecommendedAlgorithm[];
  globalPreprocessingPipeline: Array<{
    stepOrder: number;
    stage: string;
    targetColumns: string[];
    action: string;
    whyRequired: string;
  }>;
  statisticalMethodology: {
    validationStrategy: string;
    hypothesisTests: string[];
    diagnosticChecks: string[];
    leakagePreventionNotes: string[];
  };
  businessImpactSummary: string;
  keyLimitationsAndGovernance: string[];
  modelUsed: string;
  generatedAt: string;
}

export interface StreamlitBundleFile {
  name: string;
  path: string;
  language: 'python' | 'text' | 'markdown';
  description: string;
  content: string;
}
