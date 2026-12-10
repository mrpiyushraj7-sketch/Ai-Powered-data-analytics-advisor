import type { DatasetProfile, GeminiAdvisoryResult } from '../types/analytics';

export function buildMarkdownReport(
  profile: DatasetProfile,
  advisory: GeminiAdvisoryResult | null
): string {
  const lines: string[] = [];
  lines.push(`# AI-Powered Data Analytics Advisory Report`);
  lines.push('');
  lines.push(`- **Dataset:** ${profile.fileName}${profile.sheetName ? ` (Sheet: ${profile.sheetName})` : ''}`);
  lines.push(`- **Format:** ${profile.fileFormat}`);
  lines.push(`- **Dimensions:** ${profile.rowCount.toLocaleString()} rows × ${profile.columnCount} columns`);
  lines.push(`- **Data Quality Index:** ${profile.qualityScore}/100 (${profile.qualityTier})`);
  lines.push(`- **Missing Cells:** ${profile.totalMissingCells.toLocaleString()} (${profile.overallMissingPct}%)`);
  lines.push(`- **Exact Duplicate Rows:** ${profile.duplicateRowCount.toLocaleString()} (${profile.duplicateRowPct}%)`);
  lines.push(`- **Report Generated:** ${new Date().toLocaleString()}`);
  lines.push(`- **Scope:** Analytical & ML Architecture Advisory Only (No Models Trained)`);
  lines.push('');

  if (advisory) {
    lines.push(`## 1. Executive Summary & Domain Context`);
    lines.push('');
    lines.push(advisory.datasetDomainSummary);
    lines.push('');
    lines.push(advisory.executiveAssessment);
    lines.push('');
  }

  lines.push(`## 2. Automated Schema & Column Diagnostics`);
  lines.push('');
  lines.push(`| Column | Type | Missing (%) | Unique | Cardinality | Candidate Role | Quality Flags |`);
  lines.push(`| :--- | :--- | ---: | ---: | ---: | :--- | :--- |`);
  for (const col of profile.columns) {
    lines.push(
      `| ${col.name} | ${col.inferredType} | ${col.missingCount} (${col.missingPct}%) | ${col.uniqueCount} | ${(col.cardinalityRatio * 100).toFixed(1)}% | ${col.candidateRole} | ${col.qualityFlags.length > 0 ? col.qualityFlags.join('; ') : 'Nominal'} |`
    );
  }
  lines.push('');

  if (profile.qualityIssues.length > 0) {
    lines.push(`### Data Quality Findings`);
    lines.push('');
    for (const issue of profile.qualityIssues) {
      lines.push(
        `- **[${issue.severity.toUpperCase()}] ${issue.title}** (${issue.category}): ${issue.detail} *Recommendation:* ${issue.recommendation}`
      );
    }
    lines.push('');
  }

  if (profile.topCorrelations.length > 0) {
    lines.push(`### Notable Numeric Correlations (|r| >= 0.35)`);
    lines.push('');
    lines.push(`| Feature A | Feature B | Pearson r |`);
    lines.push(`| :--- | :--- | ---: |`);
    for (const c of profile.topCorrelations) {
      lines.push(`| ${c.columnA} | ${c.columnB} | ${c.pearsonR} |`);
    }
    lines.push('');
  }

  if (advisory) {
    lines.push(`## 3. Analytical Objectives & Variable Mapping`);
    lines.push('');
    for (const obj of advisory.analyticalObjectives) {
      lines.push(`### ${obj.objectiveTitle} (${obj.priority} — ${obj.problemType})`);
      lines.push(`- **Target Variable:** ${obj.targetColumn}`);
      lines.push(`- **Key Inputs:** ${obj.keyInputFeatures.join(', ')}`);
      lines.push(`- **Rationale:** ${obj.rationale}`);
      lines.push(`- **Business Value:** ${obj.businessValue}`);
      lines.push('');
    }

    lines.push(`### Candidate Target Variables`);
    lines.push('');
    for (const t of advisory.variableMapping.recommendedTargets) {
      lines.push(`- **${t.column}** (${t.taskType}): ${t.reasoning} *Distribution note:* ${t.classBalanceOrDistributionNote}`);
    }
    lines.push('');

    lines.push(`### Input Feature Groups`);
    lines.push('');
    for (const g of advisory.variableMapping.inputFeatureGroups) {
      lines.push(`- **${g.groupName}** (${g.columns.join(', ')}): ${g.analyticalRole}`);
    }
    lines.push('');

    if (advisory.variableMapping.columnsToExclude.length > 0) {
      lines.push(`### Columns Recommended for Exclusion`);
      lines.push('');
      for (const ex of advisory.variableMapping.columnsToExclude) {
        lines.push(`- **${ex.column}:** ${ex.reason}`);
      }
      lines.push('');
    }

    if (advisory.variableMapping.featureEngineeringIdeas.length > 0) {
      lines.push(`### Feature Engineering Opportunities`);
      lines.push('');
      for (const fe of advisory.variableMapping.featureEngineeringIdeas) {
        lines.push(`- **${fe.featureName}** (from ${fe.sourceColumns.join(', ')}): ${fe.technique} — ${fe.expectedBenefit}`);
      }
      lines.push('');
    }

    lines.push(`## 4. Dynamically Ranked Machine Learning Algorithms`);
    lines.push('');
    for (const algo of advisory.recommendedAlgorithms) {
      lines.push(`### Rank #${algo.rank}: ${algo.algorithmName}`);
      lines.push(`**Family:** ${algo.algorithmFamily} | **Paradigm:** ${algo.learningParadigm} | **Fit:** ${algo.suitabilityRating}`);
      lines.push('');
      lines.push(`**Why Selected for This Dataset:** ${algo.whySelectedForThisDataset}`);
      lines.push('');
      lines.push(`**Ranking Justification:** ${algo.rankingJustification}`);
      lines.push('');
      lines.push(`**Dataset-Specific Preprocessing:**`);
      for (const p of algo.datasetSpecificPreprocessing) lines.push(`- ${p}`);
      lines.push('');
      lines.push(`**Statistical Techniques & Diagnostics:**`);
      for (const s of algo.statisticalTechniques) lines.push(`- ${s}`);
      lines.push('');
      lines.push(`**Recommended Evaluation Metrics:** ${algo.evaluationMetrics.join(', ')}`);
      lines.push('');
      lines.push(`**Business Applications:**`);
      for (const b of algo.businessApplications) lines.push(`- ${b}`);
      lines.push('');
      lines.push(`**Expected Outcomes:**`);
      for (const o of algo.expectedOutcomes) lines.push(`- ${o}`);
      lines.push('');
      lines.push(`**Limitations & Risks:**`);
      for (const l of algo.limitationsAndRisks) lines.push(`- ${l}`);
      lines.push('');
    }

    lines.push(`## 5. End-to-End Preprocessing Pipeline`);
    lines.push('');
    for (const step of advisory.globalPreprocessingPipeline) {
      lines.push(
        `${step.stepOrder}. **${step.stage}** (${step.targetColumns.join(', ')}): ${step.action} — *Why:* ${step.whyRequired}`
      );
    }
    lines.push('');

    lines.push(`## 6. Statistical Methodology & Validation Governance`);
    lines.push('');
    lines.push(`- **Validation Strategy:** ${advisory.statisticalMethodology.validationStrategy}`);
    lines.push(`- **Hypothesis Tests:** ${advisory.statisticalMethodology.hypothesisTests.join('; ')}`);
    lines.push(`- **Diagnostic Checks:** ${advisory.statisticalMethodology.diagnosticChecks.join('; ')}`);
    lines.push(`- **Leakage Prevention:** ${advisory.statisticalMethodology.leakagePreventionNotes.join('; ')}`);
    lines.push('');

    lines.push(`## 7. Business Impact, Limitations & Governance`);
    lines.push('');
    lines.push(advisory.businessImpactSummary);
    lines.push('');
    for (const lim of advisory.keyLimitationsAndGovernance) {
      lines.push(`- ${lim}`);
    }
    lines.push('');
  }

  return lines.join('\n');
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildHtmlReport(
  profile: DatasetProfile,
  advisory: GeminiAdvisoryResult | null
): string {
  const columnRows = profile.columns
    .map(
      (c) => `<tr>
      <td><strong>${escapeHtml(c.name)}</strong></td>
      <td>${escapeHtml(c.inferredType)}</td>
      <td style="text-align:right">${c.missingCount.toLocaleString()} (${c.missingPct}%)</td>
      <td style="text-align:right">${c.uniqueCount.toLocaleString()}</td>
      <td>${escapeHtml(c.candidateRole)}</td>
      <td>${escapeHtml(c.qualityFlags.length ? c.qualityFlags.join('; ') : 'Nominal')}</td>
    </tr>`
    )
    .join('');

  const algoSections = advisory
    ? advisory.recommendedAlgorithms
        .map(
          (a) => `<section class="card">
        <div class="meta">Rank #${a.rank} · ${escapeHtml(a.algorithmFamily)} · ${escapeHtml(a.learningParadigm)} · ${escapeHtml(a.suitabilityRating)}</div>
        <h3>${escapeHtml(a.algorithmName)}</h3>
        <p><strong>Selection Rationale:</strong> ${escapeHtml(a.whySelectedForThisDataset)}</p>
        <p><strong>Ranking Justification:</strong> ${escapeHtml(a.rankingJustification)}</p>
        <div class="grid-2">
          <div>
            <h4>Preprocessing</h4>
            <ul>${a.datasetSpecificPreprocessing.map((x) => `<li>${escapeHtml(x)}</li>`).join('')}</ul>
            <h4>Statistical Techniques</h4>
            <ul>${a.statisticalTechniques.map((x) => `<li>${escapeHtml(x)}</li>`).join('')}</ul>
          </div>
          <div>
            <h4>Business Applications</h4>
            <ul>${a.businessApplications.map((x) => `<li>${escapeHtml(x)}</li>`).join('')}</ul>
            <h4>Expected Outcomes</h4>
            <ul>${a.expectedOutcomes.map((x) => `<li>${escapeHtml(x)}</li>`).join('')}</ul>
          </div>
        </div>
        <p><strong>Evaluation Metrics:</strong> ${escapeHtml(a.evaluationMetrics.join(', '))}</p>
        <p><strong>Limitations &amp; Risks:</strong> ${escapeHtml(a.limitationsAndRisks.join(' | '))}</p>
      </section>`
        )
        .join('')
    : '<p>Run the Gemini ML Advisor to include dynamic algorithm rankings in this report.</p>';

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Data Analytics Advisory Report — ${escapeHtml(profile.fileName)}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0f172a; background: #ffffff; max-width: 980px; margin: 0 auto; padding: 40px 28px; line-height: 1.6; }
  h1 { font-size: 28px; margin: 0 0 8px; letter-spacing: -0.02em; }
  h2 { font-size: 20px; margin: 36px 0 12px; padding-bottom: 8px; border-bottom: 1px solid #e2e8f0; }
  h3 { font-size: 17px; margin: 6px 0 10px; }
  h4 { font-size: 13px; text-transform: none; color: #334155; margin: 12px 0 4px; }
  .meta { font-size: 12px; color: #475569; margin-bottom: 6px; }
  .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin: 20px 0 28px; }
  .kpi { border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px; }
  .kpi-label { font-size: 12px; color: #64748b; }
  .kpi-val { font-size: 22px; font-weight: 700; font-variant-numeric: tabular-nums; margin-top: 4px; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; margin: 12px 0 24px; }
  th, td { border-bottom: 1px solid #e2e8f0; padding: 8px 10px; text-align: left; }
  th { background: #f8fafc; font-weight: 600; color: #334155; }
  .card { border: 1px solid #e2e8f0; border-radius: 10px; padding: 18px 20px; margin-bottom: 16px; page-break-inside: avoid; }
  .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 18px; }
  ul { margin: 4px 0 10px; padding-left: 18px; }
  li { margin-bottom: 4px; font-size: 13.5px; }
  @media print { body { padding: 16px; } }
</style>
</head>
<body>
  <div class="meta">AI-Powered Data Analytics Advisor · Advisory Report (No Models Trained) · ${escapeHtml(new Date().toLocaleString())}</div>
  <h1>${escapeHtml(profile.fileName)}${profile.sheetName ? ` — ${escapeHtml(profile.sheetName)}` : ''}</h1>
  ${advisory ? `<p>${escapeHtml(advisory.datasetDomainSummary)}</p><p>${escapeHtml(advisory.executiveAssessment)}</p>` : ''}

  <div class="kpis">
    <div class="kpi"><div class="kpi-label">Rows × Columns</div><div class="kpi-val">${profile.rowCount.toLocaleString()} × ${profile.columnCount}</div></div>
    <div class="kpi"><div class="kpi-label">Data Quality Score</div><div class="kpi-val">${profile.qualityScore}/100</div></div>
    <div class="kpi"><div class="kpi-label">Missing Cells</div><div class="kpi-val">${profile.overallMissingPct}%</div></div>
    <div class="kpi"><div class="kpi-label">Duplicate Rows</div><div class="kpi-val">${profile.duplicateRowCount.toLocaleString()}</div></div>
  </div>

  <h2>1. Schema &amp; Column Diagnostics</h2>
  <table>
    <thead><tr><th>Column</th><th>Type</th><th style="text-align:right">Missing</th><th style="text-align:right">Unique</th><th>Role</th><th>Quality Flags</th></tr></thead>
    <tbody>${columnRows}</tbody>
  </table>

  <h2>2. Dynamically Ranked Machine Learning Algorithms</h2>
  ${algoSections}

  ${
    advisory
      ? `<h2>3. Statistical Methodology &amp; Governance</h2>
      <p><strong>Validation Strategy:</strong> ${escapeHtml(advisory.statisticalMethodology.validationStrategy)}</p>
      <p><strong>Business Impact:</strong> ${escapeHtml(advisory.businessImpactSummary)}</p>
      <ul>${advisory.keyLimitationsAndGovernance.map((g) => `<li>${escapeHtml(g)}</li>`).join('')}</ul>`
      : ''
  }
</body>
</html>`;
}

export function triggerFileDownload(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
