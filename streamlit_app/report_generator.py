"""
Generates downloadable Markdown and standalone styled HTML executive reports
combining Pandas dataset diagnostics with Gemini ML recommendations.
"""

from __future__ import annotations

from datetime import datetime
from html import escape
from typing import Any

from gemini_advisor import AdvisoryReport


def build_markdown_report(profile: dict[str, Any], advisory: AdvisoryReport | None) -> str:
    lines: list[str] = [
        "# AI-Powered Data Analytics Advisory Report",
        "",
        f"- **Dataset:** {profile['file_name']}"
        + (f" (Sheet: {profile['sheet_name']})" if profile.get("sheet_name") else ""),
        f"- **Dimensions:** {profile['row_count']:,} rows × {profile['column_count']} columns",
        f"- **Data Quality Score:** {profile['quality_score']}/100 ({profile['quality_tier']})",
        f"- **Missing Cells:** {profile['total_missing_cells']:,} ({profile['overall_missing_pct']}%)",
        f"- **Duplicate Rows:** {profile['duplicate_row_count']:,} ({profile['duplicate_row_pct']}%)",
        f"- **Generated:** {datetime.now().strftime('%Y-%m-%d %H:%M')}",
        "- **Mode:** Advisory & Architecture Design Only (No Models Trained)",
        "",
    ]

    if advisory:
        lines.extend(
            [
                "## 1. Executive Summary & Domain Context",
                "",
                advisory.dataset_domain_summary,
                "",
                advisory.executive_assessment,
                "",
            ]
        )

    lines.extend(
        [
            "## 2. Schema & Column Quality Diagnostics",
            "",
            "| Column | Inferred Type | Missing (%) | Unique | Candidate Role | Flags |",
            "| :--- | :--- | ---: | ---: | :--- | :--- |",
        ]
    )
    for col in profile["columns"]:
        flags = "; ".join(col["quality_flags"]) if col["quality_flags"] else "Nominal"
        lines.append(
            f"| {col['name']} | {col['inferred_type']} | "
            f"{col['missing_count']} ({col['missing_pct']}%) | "
            f"{col['unique_count']} | {col['candidate_role']} | {flags} |"
        )
    lines.append("")

    if advisory:
        lines.extend(["## 3. Analytical Objectives & Variable Mapping", ""])
        for obj in advisory.analytical_objectives:
            lines.extend(
                [
                    f"### {obj.objective_title} ({obj.priority} — {obj.problem_type})",
                    f"- **Target Variable:** {obj.target_column}",
                    f"- **Key Inputs:** {', '.join(obj.key_input_features)}",
                    f"- **Rationale:** {obj.rationale}",
                    f"- **Business Value:** {obj.business_value}",
                    "",
                ]
            )

        lines.extend(["## 4. Dynamically Ranked ML Algorithms", ""])
        for algo in advisory.recommended_algorithms:
            lines.extend(
                [
                    f"### Rank #{algo.rank}: {algo.algorithm_name}",
                    f"**Family:** {algo.algorithm_family} | **Paradigm:** {algo.learning_paradigm} | **Suitability:** {algo.suitability_rating}",
                    "",
                    f"**Why Selected:** {algo.why_selected_for_this_dataset}",
                    "",
                    f"**Ranking Justification:** {algo.ranking_justification}",
                    "",
                    "**Preprocessing Steps:**",
                    *[f"- {s}" for s in algo.dataset_specific_preprocessing],
                    "",
                    "**Statistical Techniques:**",
                    *[f"- {s}" for s in algo.statistical_techniques],
                    "",
                    f"**Evaluation Metrics:** {', '.join(algo.evaluation_metrics)}",
                    "",
                    "**Business Applications:**",
                    *[f"- {b}" for b in algo.business_applications],
                    "",
                    "**Expected Outcomes:**",
                    *[f"- {o}" for o in algo.expected_outcomes],
                    "",
                    "**Limitations & Risks:**",
                    *[f"- {r}" for r in algo.limitations_and_risks],
                    "",
                ]
            )

        lines.extend(
            [
                "## 5. Statistical Methodology & Governance",
                "",
                f"- **Validation Strategy:** {advisory.statistical_methodology.validation_strategy}",
                f"- **Hypothesis Tests:** {'; '.join(advisory.statistical_methodology.hypothesis_tests)}",
                f"- **Diagnostic Checks:** {'; '.join(advisory.statistical_methodology.diagnostic_checks)}",
                f"- **Leakage Prevention:** {'; '.join(advisory.statistical_methodology.leakage_prevention_notes)}",
                "",
                "## 6. Business Impact & Limitations",
                "",
                advisory.business_impact_summary,
                "",
                *[f"- {lim}" for lim in advisory.key_limitations_and_governance],
            ]
        )

    return "\n".join(lines)


def build_html_report(profile: dict[str, Any], advisory: AdvisoryReport | None) -> str:
    col_rows = "".join(
        f"<tr><td><strong>{escape(c['name'])}</strong></td>"
        f"<td>{escape(c['inferred_type'])}</td>"
        f"<td style='text-align:right'>{c['missing_count']:,} ({c['missing_pct']}%)</td>"
        f"<td style='text-align:right'>{c['unique_count']:,}</td>"
        f"<td>{escape(c['candidate_role'])}</td>"
        f"<td>{escape('; '.join(c['quality_flags']) or 'Nominal')}</td></tr>"
        for c in profile["columns"]
    )

    algo_html = ""
    if advisory:
        for a in advisory.recommended_algorithms:
            algo_html += f"""
            <section class="card">
              <div class="meta">Rank #{a.rank} · {escape(a.algorithm_family)} · {escape(a.learning_paradigm)} · {escape(a.suitability_rating)}</div>
              <h3>{escape(a.algorithm_name)}</h3>
              <p><strong>Selection Rationale:</strong> {escape(a.why_selected_for_this_dataset)}</p>
              <p><strong>Ranking Justification:</strong> {escape(a.ranking_justification)}</p>
              <p><strong>Preprocessing:</strong> {escape('; '.join(a.dataset_specific_preprocessing))}</p>
              <p><strong>Statistical Techniques:</strong> {escape('; '.join(a.statistical_techniques))}</p>
              <p><strong>Business Applications:</strong> {escape('; '.join(a.business_applications))}</p>
              <p><strong>Expected Outcomes:</strong> {escape('; '.join(a.expected_outcomes))}</p>
              <p><strong>Limitations &amp; Risks:</strong> {escape('; '.join(a.limitations_and_risks))}</p>
            </section>
            """

    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Data Analytics Advisory Report — {escape(profile['file_name'])}</title>
<style>
  body {{ font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; max-width: 960px; margin: 0 auto; padding: 36px 24px; color: #0f172a; line-height: 1.6; }}
  h1 {{ font-size: 26px; margin-bottom: 8px; }}
  h2 {{ font-size: 19px; margin-top: 32px; border-bottom: 1px solid #e2e8f0; padding-bottom: 6px; }}
  table {{ width: 100%; border-collapse: collapse; font-size: 13px; margin: 14px 0; }}
  th, td {{ border-bottom: 1px solid #e2e8f0; padding: 8px; text-align: left; }}
  th {{ background: #f8fafc; }}
  .card {{ border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin-bottom: 14px; }}
  .meta {{ font-size: 12px; color: #475569; margin-bottom: 6px; }}
</style>
</head>
<body>
  <div class="meta">AI-Powered Data Analytics Advisor · Advisory Only (No Models Trained)</div>
  <h1>{escape(profile['file_name'])}</h1>
  <p>Rows: {profile['row_count']:,} · Columns: {profile['column_count']} · Quality Score: {profile['quality_score']}/100 ({escape(profile['quality_tier'])})</p>
  <h2>Schema &amp; Quality Profile</h2>
  <table>
    <thead><tr><th>Column</th><th>Type</th><th style="text-align:right">Missing</th><th style="text-align:right">Unique</th><th>Role</th><th>Flags</th></tr></thead>
    <tbody>{col_rows}</tbody>
  </table>
  <h2>Dynamically Ranked ML Algorithms</h2>
  {algo_html or '<p>No Gemini advisory generated yet.</p>'}
</body>
</html>"""
