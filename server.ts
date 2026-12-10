import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const GEMINI_MODEL = 'gemini-4-hydrogen';

function createGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const ADVISORY_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    datasetDomainSummary: {
      type: Type.STRING,
      description: 'Concise 2-3 sentence characterization of the inferred domain, entity grain, and structure of this specific dataset.',
    },
    executiveAssessment: {
      type: Type.STRING,
      description: 'Executive summary of analytical readiness, key structural patterns, and overall modeling strategy without training any model.',
    },
    analyticalObjectives: {
      type: Type.ARRAY,
      description: '2 to 4 distinct, feasible analytical objectives directly supported by the uploaded dataset columns.',
      items: {
        type: Type.OBJECT,
        properties: {
          objectiveTitle: { type: Type.STRING },
          problemType: {
            type: Type.STRING,
            description: 'Specific paradigm, e.g., Imbalanced Binary Classification, Multivariate Time-Series Anomaly Detection, Unsupervised Customer Segmentation, Survival Analysis, Count Regression, etc.',
          },
          priority: {
            type: Type.STRING,
            enum: ['Primary', 'Secondary', 'Exploratory'],
          },
          targetColumn: {
            type: Type.STRING,
            description: 'Exact column name from the dataset, or "None (Unsupervised)" if no target applies.',
          },
          keyInputFeatures: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          rationale: { type: Type.STRING },
          businessValue: { type: Type.STRING },
        },
        required: [
          'objectiveTitle',
          'problemType',
          'priority',
          'targetColumn',
          'keyInputFeatures',
          'rationale',
          'businessValue',
        ],
      },
    },
    variableMapping: {
      type: Type.OBJECT,
      properties: {
        recommendedTargets: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              column: { type: Type.STRING },
              taskType: { type: Type.STRING },
              reasoning: { type: Type.STRING },
              classBalanceOrDistributionNote: { type: Type.STRING },
            },
            required: ['column', 'taskType', 'reasoning', 'classBalanceOrDistributionNote'],
          },
        },
        inputFeatureGroups: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              groupName: { type: Type.STRING },
              columns: { type: Type.ARRAY, items: { type: Type.STRING } },
              analyticalRole: { type: Type.STRING },
            },
            required: ['groupName', 'columns', 'analyticalRole'],
          },
        },
        columnsToExclude: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              column: { type: Type.STRING },
              reason: { type: Type.STRING },
            },
            required: ['column', 'reason'],
          },
        },
        featureEngineeringIdeas: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              featureName: { type: Type.STRING },
              sourceColumns: { type: Type.ARRAY, items: { type: Type.STRING } },
              technique: { type: Type.STRING },
              expectedBenefit: { type: Type.STRING },
            },
            required: ['featureName', 'sourceColumns', 'technique', 'expectedBenefit'],
          },
        },
      },
      required: [
        'recommendedTargets',
        'inputFeatureGroups',
        'columnsToExclude',
        'featureEngineeringIdeas',
      ],
    },
    recommendedAlgorithms: {
      type: Type.ARRAY,
      description: '4 to 6 dynamically selected and ranked ML/statistical algorithms chosen freely from the full breadth of machine learning and statistics based strictly on this dataset. Do NOT limit to a predefined list.',
      items: {
        type: Type.OBJECT,
        properties: {
          rank: { type: Type.INTEGER },
          algorithmName: { type: Type.STRING },
          algorithmFamily: { type: Type.STRING },
          learningParadigm: { type: Type.STRING },
          suitabilityRating: {
            type: Type.STRING,
            enum: ['Optimal Fit', 'Strong Candidate', 'Viable Alternative', 'Specialized / Baseline'],
          },
          whySelectedForThisDataset: { type: Type.STRING },
          rankingJustification: { type: Type.STRING },
          datasetSpecificPreprocessing: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          statisticalTechniques: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          evaluationMetrics: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          businessApplications: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          expectedOutcomes: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          limitationsAndRisks: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
        required: [
          'rank',
          'algorithmName',
          'algorithmFamily',
          'learningParadigm',
          'suitabilityRating',
          'whySelectedForThisDataset',
          'rankingJustification',
          'datasetSpecificPreprocessing',
          'statisticalTechniques',
          'evaluationMetrics',
          'businessApplications',
          'expectedOutcomes',
          'limitationsAndRisks',
        ],
      },
    },
    globalPreprocessingPipeline: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          stepOrder: { type: Type.INTEGER },
          stage: { type: Type.STRING },
          targetColumns: { type: Type.ARRAY, items: { type: Type.STRING } },
          action: { type: Type.STRING },
          whyRequired: { type: Type.STRING },
        },
        required: ['stepOrder', 'stage', 'targetColumns', 'action', 'whyRequired'],
      },
    },
    statisticalMethodology: {
      type: Type.OBJECT,
      properties: {
        validationStrategy: { type: Type.STRING },
        hypothesisTests: { type: Type.ARRAY, items: { type: Type.STRING } },
        diagnosticChecks: { type: Type.ARRAY, items: { type: Type.STRING } },
        leakagePreventionNotes: { type: Type.ARRAY, items: { type: Type.STRING } },
      },
      required: [
        'validationStrategy',
        'hypothesisTests',
        'diagnosticChecks',
        'leakagePreventionNotes',
      ],
    },
    businessImpactSummary: { type: Type.STRING },
    keyLimitationsAndGovernance: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
  },
  required: [
    'datasetDomainSummary',
    'executiveAssessment',
    'analyticalObjectives',
    'variableMapping',
    'recommendedAlgorithms',
    'globalPreprocessingPipeline',
    'statisticalMethodology',
    'businessImpactSummary',
    'keyLimitationsAndGovernance',
  ],
};

const SYSTEM_INSTRUCTION = `You are a Principal Data Scientist and Machine Learning Architect serving as the "AI-Powered Data Analytics Advisor".

Core Operating Rules:
1. You NEVER train models or invent fabricated accuracy/AUC numbers. Your role is strictly analytical diagnosis, architecture design, and evidence-based algorithm advisory.
2. You MUST dynamically select and rank machine learning, statistical, or probabilistic algorithms purely from the evidence in the uploaded dataset profile.
3. NEVER restrict your recommendations to a fixed, canned, or predefined algorithm list. Draw freely across the entire ML & statistical landscape as warranted by the data: e.g., gradient boosted trees (CatBoost, LightGBM, XGBoost), generalized linear/additive models (Logistic/Ridge/Lasso/ElasticNet, GAMs, Tweedie/Poisson/Negative Binomial GLMs), Bayesian hierarchical models, survival analysis (Cox Proportional Hazards, Random Survival Forests), time-series & state-space models (Prophet, SARIMAX, Temporal Fusion Transformer, N-BEATS, Isolation Forest / Matrix Profile / LSTM Autoencoder for sequential anomalies), unsupervised & density methods (HDBSCAN, Gaussian Mixture Models, UMAP + Spectral Clustering, K-Prototypes for mixed data), tabular neural networks (TabNet, FT-Transformer), causal inference (Double Machine Learning, Causal Forests), NLP/hybrid embeddings when free-text columns exist, etc.
4. Every recommendation MUST explicitly reference the dataset's actual column names, row count, missingness percentages, skewness/outliers, duplicates, cardinality, correlations, and temporal/text characteristics.
5. Rankings (1 through 5) must reflect genuine trade-offs for THIS dataset (sample size, interpretability, mixed categorical/numeric handling, class imbalance, missing-value tolerance, temporal leakage constraints, or lack of labeled target).
6. If the user specifies a preferred target variable or business focus, prioritize that focus while still noting secondary opportunities or data caveats.
7. Be concrete, authoritative, and concise. Avoid generic textbook filler that could apply to any dataset.`;

interface RetryableError extends Error {
  status?: number;
}

async function callGeminiWithRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const status = (err as RetryableError)?.status;
      const isTransient = !status || status >= 500 || status === 429;
      if (!isTransient || attempt === maxRetries) {
        throw err;
      }
      const delayMs = 600 * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastError;
}

const STREAMLIT_MANIFEST: Array<{
  name: string;
  language: 'python' | 'text' | 'markdown';
  description: string;
}> = [
  {
    name: 'app.py',
    language: 'python',
    description: 'Main Streamlit web application with CSV/Excel upload, interactive EDA tabs, Gemini advisor controls, and report downloads.',
  },
  {
    name: 'analyzer.py',
    language: 'python',
    description: 'Pandas & SciPy dataset profiler computing dtypes, missingness, duplicates, skewness, IQR outliers, correlations, and quality diagnostics.',
  },
  {
    name: 'gemini_advisor.py',
    language: 'python',
    description: 'Google Gemini API integration (google-genai SDK) with structured Pydantic schema for unconstrained ML algorithm ranking.',
  },
  {
    name: 'report_generator.py',
    language: 'python',
    description: 'Executive report exporter generating downloadable Markdown and standalone styled HTML reports.',
  },
  {
    name: 'requirements.txt',
    language: 'text',
    description: 'Python package dependencies for local execution and Streamlit Community Cloud deployment.',
  },
  {
    name: 'README.md',
    language: 'markdown',
    description: 'Step-by-step installation, environment setup, Streamlit Community Cloud deployment, and Docker instructions.',
  },
];

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, model: GEMINI_MODEL });
  });

  app.get('/api/streamlit-bundle', (_req, res) => {
    try {
      const baseDir = path.resolve(__dirname, 'streamlit_app');
      const files = STREAMLIT_MANIFEST.map((item) => {
        const fullPath = path.join(baseDir, item.name);
        const content = fs.existsSync(fullPath)
          ? fs.readFileSync(fullPath, 'utf-8')
          : '# Source file not found on disk.';
        return {
          name: item.name,
          path: `streamlit_app/${item.name}`,
          language: item.language,
          description: item.description,
          content,
        };
      });
      res.json({ files });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to load Python Streamlit bundle.',
      });
    }
  });

  app.post('/api/analyze-dataset', async (req, res) => {
    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured. Please configure your Gemini API key in Settings > Secrets to run AI recommendations.',
      });
      return;
    }

    const { profile, userSteering } = req.body ?? {};
    if (!profile || !Array.isArray(profile.columns) || profile.columns.length === 0) {
      res.status(400).json({ error: 'A valid profiled dataset payload with columns is required.' });
      return;
    }

    // Build a compact, high-signal dataset dossier for Gemini
    const compactProfile = {
      fileName: profile.fileName,
      fileFormat: profile.fileFormat,
      sheetName: profile.sheetName,
      rowCount: profile.rowCount,
      columnCount: profile.columnCount,
      overallMissingPct: profile.overallMissingPct,
      duplicateRowCount: profile.duplicateRowCount,
      duplicateRowPct: profile.duplicateRowPct,
      completeRowPct: profile.completeRowPct,
      qualityScore: profile.qualityScore,
      qualityTier: profile.qualityTier,
      typeBreakdown: profile.typeBreakdown,
      hasTimeDimension: profile.hasTimeDimension,
      hasTextColumns: profile.hasTextColumns,
      topCorrelations: (profile.topCorrelations ?? []).slice(0, 12),
      qualityIssues: (profile.qualityIssues ?? []).slice(0, 15).map((q: Record<string, unknown>) => ({
        severity: q.severity,
        category: q.category,
        column: q.column,
        title: q.title,
        detail: q.detail,
      })),
      columns: profile.columns.slice(0, 80).map((col: Record<string, unknown>) => ({
        name: col.name,
        inferredType: col.inferredType,
        missingPct: col.missingPct,
        uniqueCount: col.uniqueCount,
        cardinalityRatio: col.cardinalityRatio,
        candidateRole: col.candidateRole,
        qualityFlags: col.qualityFlags,
        numericStats: col.numericStats,
        topValues: col.topValues,
        dateRange: col.dateRange,
        avgTextLength: col.avgTextLength,
        sampleValues: Array.isArray(col.sampleValues) ? col.sampleValues.slice(0, 4) : [],
      })),
      sampleRows: Array.isArray(profile.previewRows) ? profile.previewRows.slice(0, 5) : [],
    };

    const steeringBlock =
      userSteering && (userSteering.preferredTarget || userSteering.businessGoal)
        ? `\nUser-Specified Analytical Focus:\n- Preferred Target Variable: ${userSteering.preferredTarget || 'Auto-detect from dataset'}\n- Business / Analytical Goal: ${userSteering.businessGoal || 'Not specified — infer best objectives'}\n`
        : '\nUser-Specified Analytical Focus: None (auto-identify optimal objectives, target/input roles, and paradigm from data).\n';

    const prompt = `Analyze the following profiled dataset and produce a comprehensive, dataset-specific Machine Learning & Data Analytics Advisory Report.
Do NOT train any model. Do NOT restrict algorithm recommendations to any predefined list — dynamically choose and rank 4 to 6 algorithms best suited to this exact dataset structure, size, domain, and data quality profile.
${steeringBlock}
Dataset Profile JSON:
${JSON.stringify(compactProfile, null, 2)}`;

    try {
      const response = await callGeminiWithRetry(() =>
        ai.models.generateContent({
          model: GEMINI_MODEL,
          contents: prompt,
          config: {
            systemInstruction: SYSTEM_INSTRUCTION,
            responseMimeType: 'application/json',
            responseSchema: ADVISORY_RESPONSE_SCHEMA,
            thinkingConfig: {
              thinkingLevel: ThinkingLevel.MEDIUM,
            },
          },
        })
      );

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({ error: 'Gemini returned an empty response. Please try again.' });
        return;
      }

      const parsed = JSON.parse(rawText);
      // Ensure ascending rank ordering
      if (Array.isArray(parsed.recommendedAlgorithms)) {
        parsed.recommendedAlgorithms.sort(
          (a: { rank?: number }, b: { rank?: number }) => (a.rank ?? 99) - (b.rank ?? 99)
        );
      }

      res.json({
        ...parsed,
        modelUsed: GEMINI_MODEL,
        generatedAt: new Date().toISOString(),
      });
    } catch (err: unknown) {
      const status = (err as RetryableError)?.status ?? 500;
      const msg = err instanceof Error ? err.message : 'Unexpected Gemini API error.';

      if (status === 403 || status === 400 || /API_KEY_INVALID|PERMISSION_DENIED/i.test(msg)) {
        res.status(status).json({
          error:
            'Gemini API authentication failed. Please verify your API key in Settings > Secrets.',
          details: msg,
        });
        return;
      }
      if (status === 429 || /RESOURCE_EXHAUSTED/i.test(msg)) {
        res.status(429).json({
          error:
            'Gemini API rate limit or quota reached. Please wait a moment and retry, or check billing/quota in Settings > Secrets.',
          details: msg,
        });
        return;
      }

      res.status(500).json({
        error: `Gemini analysis failed: ${msg}`,
      });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (isProd) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AI-Powered Data Analytics Advisor listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
