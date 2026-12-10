"""
AI-Powered Data Analytics Advisor (Streamlit + Pandas + Google Gemini API)

Run locally:
    export GEMINI_API_KEY="your-key"
    streamlit run app.py
"""

from __future__ import annotations

import json
import pandas as pd
import streamlit as st

from analyzer import profile_dataframe
from gemini_advisor import AdvisoryReport, generate_ml_advisory
from report_generator import build_html_report, build_markdown_report

st.set_page_config(
    page_title="AI-Powered Data Analytics Advisor",
    layout="wide",
    initial_sidebar_state="expanded",
)

st.title("AI-Powered Data Analytics Advisor")
st.caption(
    "Automated Pandas dataset profiling, data quality auditing, and dynamic Google Gemini "
    "machine learning architecture recommendations. Advisory only — no models are trained."
)

# Sidebar: dataset upload & optional analytical steering
with st.sidebar:
    st.header("Dataset Input")
    uploaded_file = st.file_uploader(
        "Upload CSV or Excel dataset",
        type=["csv", "xlsx", "xls"],
        help="All columns, types, missing values, duplicates, and distributions are audited automatically.",
    )

    selected_sheet: str | None = None
    df: pd.DataFrame | None = None
    file_format = "CSV"

    if uploaded_file is not None:
        fname = uploaded_file.name.lower()
        try:
            if fname.endswith((".xlsx", ".xls")):
                file_format = "Excel"
                excel_file = pd.ExcelFile(uploaded_file)
                selected_sheet = st.selectbox("Select Excel Worksheet", excel_file.sheet_names)
                df = excel_file.parse(selected_sheet)
            else:
                file_format = "CSV"
                df = pd.read_csv(uploaded_file)
        except Exception as exc:
            st.error(f"Could not read uploaded file: {exc}")

if df is None:
    st.info(
        "Upload a CSV or Excel (.xlsx / .xls) file in the sidebar to begin automated "
        "data quality diagnostics and dynamic Gemini ML algorithm ranking."
    )
    st.stop()

# Profile uploaded dataset (cached in session state per file + sheet)
dataset_key = f"{uploaded_file.name}:{selected_sheet}:{df.shape}"
if st.session_state.get("dataset_key") != dataset_key:
    st.session_state["dataset_key"] = dataset_key
    st.session_state["profile"] = profile_dataframe(
        df=df,
        file_name=uploaded_file.name,
        file_format=file_format,
        sheet_name=selected_sheet,
    )
    st.session_state["advisory"] = None

profile = st.session_state["profile"]

# Sidebar steering controls for Gemini
with st.sidebar:
    st.divider()
    st.header("Gemini Advisory Focus")
    column_options = ["Auto-detect from dataset"] + [c["name"] for c in profile["columns"]]
    target_choice = st.selectbox("Preferred Target Variable (optional)", column_options)
    business_goal = st.text_area(
        "Business Goal or Constraints (optional)",
        placeholder="e.g., Prioritize explainability for regulatory review, or identify high-risk churn drivers.",
        height=90,
    )
    run_gemini = st.button("Generate Gemini ML Advisory", type="primary", use_container_width=True)

if run_gemini:
    with st.spinner("Analyzing dataset profile and ranking algorithms with Google Gemini..."):
        try:
            st.session_state["advisory"] = generate_ml_advisory(
                profile=profile,
                preferred_target=None if target_choice == "Auto-detect from dataset" else target_choice,
                business_goal=business_goal.strip() or None,
            )
        except Exception as exc:
            st.error(f"Gemini advisory failed: {exc}")

advisory: AdvisoryReport | None = st.session_state.get("advisory")

# Top KPI summary bar
k1, k2, k3, k4, k5 = st.columns(5)
k1.metric("Rows", f"{profile['row_count']:,}")
k2.metric("Columns", f"{profile['column_count']}")
k3.metric("Data Quality", f"{profile['quality_score']}/100", profile["quality_tier"])
k4.metric("Missing Cells", f"{profile['overall_missing_pct']}%")
k5.metric("Duplicate Rows", f"{profile['duplicate_row_count']:,}")

tab_overview, tab_quality, tab_advisor, tab_export = st.tabs(
    [
        "Dataset Overview & Schema",
        "Data Quality & Correlations",
        "Gemini ML Recommendations",
        "Downloadable Report",
    ]
)

with tab_overview:
    st.subheader("Data Preview (First 15 Rows)")
    st.dataframe(df.head(15), use_container_width=True)

    st.subheader("Automated Column Diagnostics")
    col_table = pd.DataFrame(
        [
            {
                "Column": c["name"],
                "Pandas Dtype": c["pandas_dtype"],
                "Semantic Type": c["inferred_type"],
                "Missing": c["missing_count"],
                "Missing %": c["missing_pct"],
                "Unique": c["unique_count"],
                "Cardinality %": round(c["cardinality_ratio"] * 100, 1),
                "Candidate Role": c["candidate_role"],
                "Quality Flags": "; ".join(c["quality_flags"]) or "Nominal",
            }
            for c in profile["columns"]
        ]
    )
    st.dataframe(col_table, use_container_width=True, hide_index=True)

with tab_quality:
    st.subheader("Quality Findings & Remediation")
    if not profile["quality_issues"]:
        st.success("No critical or warning-level data quality defects detected.")
    else:
        for issue in profile["quality_issues"]:
            prefix = issue["severity"].upper()
            with st.expander(f"[{prefix}] {issue['title']} — {issue['category']}", expanded=issue["severity"] == "critical"):
                st.write(issue["detail"])
                st.markdown(f"**Recommended Action:** {issue['recommendation']}")

    st.subheader("Notable Numeric Correlations (|r| >= 0.35)")
    if profile["top_correlations"]:
        st.dataframe(pd.DataFrame(profile["top_correlations"]), use_container_width=True, hide_index=True)
    else:
        st.caption("No strong linear pairwise correlations (|r| >= 0.35) detected among numeric columns.")

with tab_advisor:
    if advisory is None:
        st.info(
            "Click **Generate Gemini ML Advisory** in the sidebar to identify analytical objectives, "
            "map target and input variables, and dynamically rank suitable machine learning algorithms."
        )
    else:
        st.subheader("Domain Context & Executive Assessment")
        st.write(advisory.dataset_domain_summary)
        st.write(advisory.executive_assessment)

        st.subheader("Identified Analytical Objectives")
        for obj in advisory.analytical_objectives:
            with st.container(border=True):
                st.markdown(f"**{obj.objective_title}** — {obj.priority} · {obj.problem_type}")
                st.markdown(f"**Target:** `{obj.target_column}` · **Key Inputs:** {', '.join(obj.key_input_features)}")
                st.write(obj.rationale)
                st.caption(f"Business Value: {obj.business_value}")

        st.subheader("Target & Input Variable Mapping")
        v1, v2 = st.columns(2)
        with v1:
            st.markdown("**Candidate Targets**")
            for t in advisory.variable_mapping.recommended_targets:
                st.markdown(f"- `{t.column}` ({t.task_type}): {t.reasoning} *{t.distribution_note}*")
            if advisory.variable_mapping.columns_to_exclude:
                st.markdown("**Exclude from Modeling**")
                for ex in advisory.variable_mapping.columns_to_exclude:
                    st.markdown(f"- `{ex.column}`: {ex.reason}")
        with v2:
            st.markdown("**Input Feature Groups**")
            for grp in advisory.variable_mapping.input_feature_groups:
                st.markdown(f"- **{grp.group_name}** ({', '.join(grp.columns)}): {grp.analytical_role}")
            if advisory.variable_mapping.feature_engineering_ideas:
                st.markdown("**Feature Engineering Ideas**")
                for fe in advisory.variable_mapping.feature_engineering_ideas:
                    st.markdown(f"- **{fe.feature_name}** ({', '.join(fe.source_columns)}): {fe.technique}")

        st.subheader("Dynamically Ranked Machine Learning Algorithms")
        for algo in advisory.recommended_algorithms:
            with st.expander(
                f"Rank #{algo.rank} — {algo.algorithm_name} ({algo.suitability_rating} · {algo.learning_paradigm})",
                expanded=algo.rank == 1,
            ):
                st.markdown(f"**Family:** {algo.algorithm_family}")
                st.markdown(f"**Why Selected:** {algo.why_selected_for_this_dataset}")
                st.markdown(f"**Ranking Justification:** {algo.ranking_justification}")
                c_left, c_right = st.columns(2)
                with c_left:
                    st.markdown("**Dataset-Specific Preprocessing**")
                    for item in algo.dataset_specific_preprocessing:
                        st.markdown(f"- {item}")
                    st.markdown("**Statistical Techniques**")
                    for item in algo.statistical_techniques:
                        st.markdown(f"- {item}")
                    st.markdown(f"**Evaluation Metrics:** {', '.join(algo.evaluation_metrics)}")
                with c_right:
                    st.markdown("**Business Applications**")
                    for item in algo.business_applications:
                        st.markdown(f"- {item}")
                    st.markdown("**Expected Outcomes**")
                    for item in algo.expected_outcomes:
                        st.markdown(f"- {item}")
                    st.markdown("**Limitations & Risks**")
                    for item in algo.limitations_and_risks:
                        st.markdown(f"- {item}")

        st.subheader("Statistical Methodology & Governance")
        st.markdown(f"**Validation Strategy:** {advisory.statistical_methodology.validation_strategy}")
        st.markdown("**Business Impact:** " + advisory.business_impact_summary)
        for item in advisory.key_limitations_and_governance:
            st.markdown(f"- {item}")

with tab_export:
    st.subheader("Download Advisory Report")
    md_report = build_markdown_report(profile, advisory)
    html_report = build_html_report(profile, advisory)
    json_payload = json.dumps(
        {
            "dataset_profile": profile,
            "gemini_advisory": advisory.model_dump() if advisory else None,
        },
        indent=2,
        default=str,
    )

    stem = uploaded_file.name.rsplit(".", 1)[0]
    d1, d2, d3 = st.columns(3)
    d1.download_button(
        "Download Markdown (.md)",
        data=md_report,
        file_name=f"{stem}_analytics_advisory.md",
        mime="text/markdown",
        use_container_width=True,
    )
    d2.download_button(
        "Download Printable HTML (.html)",
        data=html_report,
        file_name=f"{stem}_analytics_advisory.html",
        mime="text/html",
        use_container_width=True,
    )
    d3.download_button(
        "Download Structured JSON (.json)",
        data=json_payload,
        file_name=f"{stem}_analytics_advisory.json",
        mime="application/json",
        use_container_width=True,
    )

    st.divider()
    st.markdown(md_report)
