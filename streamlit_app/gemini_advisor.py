"""
Google Gemini API advisor using the modern google-genai Python SDK.
Dynamically analyzes a profiled dataset and recommends/ranks machine learning
algorithms without restricting recommendations to any predefined list.
Does NOT train models.
"""

from __future__ import annotations

import json
import os
from typing import Any, Literal

from google import genai
from google.genai import types
from pydantic import BaseModel, Field


class AnalyticalObjective(BaseModel):
    objective_title: str
    problem_type: str
    priority: Literal["Primary", "Secondary", "Exploratory"]
    target_column: str
    key_input_features: list[str]
    rationale: str
    business_value: str


class TargetCandidate(BaseModel):
    column: str
    task_type: str
    reasoning: str
    distribution_note: str


class FeatureGroup(BaseModel):
    group_name: str
    columns: list[str]
    analytical_role: str


class ExcludedColumn(BaseModel):
    column: str
    reason: str


class FeatureEngineeringIdea(BaseModel):
    feature_name: str
    source_columns: list[str]
    technique: str
    expected_benefit: str


class VariableMapping(BaseModel):
    recommended_targets: list[TargetCandidate]
    input_feature_groups: list[FeatureGroup]
    columns_to_exclude: list[ExcludedColumn]
    feature_engineering_ideas: list[FeatureEngineeringIdea]


class RecommendedAlgorithm(BaseModel):
    rank: int = Field(ge=1)
    algorithm_name: str
    algorithm_family: str
    learning_paradigm: str
    suitability_rating: Literal[
        "Optimal Fit",
        "Strong Candidate",
        "Viable Alternative",
        "Specialized / Baseline",
    ]
    why_selected_for_this_dataset: str
    ranking_justification: str
    dataset_specific_preprocessing: list[str]
    statistical_techniques: list[str]
    evaluation_metrics: list[str]
    business_applications: list[str]
    expected_outcomes: list[str]
    limitations_and_risks: list[str]


class PreprocessingStep(BaseModel):
    step_order: int
    stage: str
    target_columns: list[str]
    action: str
    why_required: str


class StatisticalMethodology(BaseModel):
    validation_strategy: str
    hypothesis_tests: list[str]
    diagnostic_checks: list[str]
    leakage_prevention_notes: list[str]


class AdvisoryReport(BaseModel):
    dataset_domain_summary: str
    executive_assessment: str
    analytical_objectives: list[AnalyticalObjective]
    variable_mapping: VariableMapping
    recommended_algorithms: list[RecommendedAlgorithm]
    global_preprocessing_pipeline: list[PreprocessingStep]
    statistical_methodology: StatisticalMethodology
    business_impact_summary: str
    key_limitations_and_governance: list[str]


SYSTEM_INSTRUCTION = """You are a Principal Data Scientist and Machine Learning Architect serving as the AI-Powered Data Analytics Advisor.

Core Operating Rules:
1. NEVER train models or fabricate training accuracy/AUC scores. Provide purely analytical architecture and modeling advice.
2. Dynamically select and rank 4 to 6 machine learning, statistical, or probabilistic algorithms purely from the evidence in the uploaded dataset profile.
3. NEVER restrict your recommendations to a predefined or fixed list of algorithms. Draw freely across the full breadth of machine learning and statistics: gradient boosting, generalized linear/additive models, Bayesian models, survival analysis, time-series forecasting, anomaly detection, unsupervised density/mixture clustering, tabular neural networks, causal inference, or hybrid text-tabular architectures as warranted by the data.
4. Reference the dataset's exact column names, row count, missingness percentages, skewness, outliers, duplicates, cardinality, and correlations throughout every explanation.
5. Rankings must explicitly adapt when a different dataset is uploaded."""


def get_gemini_api_key() -> str:
    """Read GEMINI_API_KEY from environment or Streamlit secrets."""
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not api_key:
        try:
            import streamlit as st

            api_key = str(st.secrets.get("GEMINI_API_KEY", "")).strip()
        except Exception:
            pass
    if not api_key:
        raise RuntimeError(
            "GEMINI_API_KEY is not set. Export GEMINI_API_KEY in your environment "
            "or add it to .streamlit/secrets.toml."
        )
    return api_key


def generate_ml_advisory(
    profile: dict[str, Any],
    preferred_target: str | None = None,
    business_goal: str | None = None,
    model_name: str | None = None,
) -> AdvisoryReport:
    """Call Google Gemini API with structured JSON output to produce dynamic recommendations."""
    client = genai.Client(api_key=get_gemini_api_key())
    selected_model = model_name or os.environ.get("GEMINI_MODEL", "gemini-2.5-flash")

    steering = (
        f"Preferred Target Variable: {preferred_target or 'Auto-detect from schema'}\n"
        f"Business / Analytical Focus: {business_goal or 'Auto-identify optimal objectives'}"
    )

    prompt = (
        "Analyze the profiled dataset below and produce a tailored Machine Learning & "
        "Data Analytics Advisory Report. Do not train models and do not limit algorithm "
        "recommendations to any predefined list.\n\n"
        f"User Steering:\n{steering}\n\n"
        f"Dataset Profile JSON:\n{json.dumps(profile, indent=2, default=str)}"
    )

    response = client.models.generate_content(
        model=selected_model,
        contents=prompt,
        config=types.GenerateContentConfig(
            system_instruction=SYSTEM_INSTRUCTION,
            response_mime_type="application/json",
            response_schema=AdvisoryReport,
        ),
    )

    if not response.text:
        raise RuntimeError("Gemini returned an empty response.")

    report = AdvisoryReport.model_validate_json(response.text)
    report.recommended_algorithms.sort(key=lambda item: item.rank)
    return report
