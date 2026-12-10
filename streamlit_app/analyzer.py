"""
Automated Pandas dataset profiling and data quality diagnostics engine.
Analyzes column types, missing values, duplicates, unique values, distributions,
outliers, correlations, and candidate modeling roles without training any model.
"""

from __future__ import annotations

import re
from typing import Any

import numpy as np
import pandas as pd

ID_PATTERN = re.compile(
    r"(^id$|_id$|id$|^uuid$|^guid$|^sku$|^account_?no|^invoice_?no|^record_?id|"
    r"^patient_?id|^customer_?id|^sensor_?id|^order_?id)",
    re.IGNORECASE,
)
DATE_PATTERN = re.compile(
    r"(date|time|timestamp|created|updated|month|year|day|dt$|_at$|period)",
    re.IGNORECASE,
)
TARGET_PATTERN = re.compile(
    r"(churn|target|label|outcome|fraud|default|readmit|readmission|failure|price|"
    r"revenue|sales|spend|clv|ltv|score|rating|risk|status|converted|conversion|"
    r"survived|diagnosis|anomaly|demand|cost|profit|salary)",
    re.IGNORECASE,
)


def _infer_semantic_type(series: pd.Series, col_name: str) -> str:
    non_null = series.dropna()
    n_non_null = len(non_null)
    n_unique = int(non_null.nunique())

    if n_non_null == 0 or n_unique <= 1:
        return "constant"

    cardinality_ratio = n_unique / n_non_null

    if pd.api.types.is_datetime64_any_dtype(series):
        return "datetime"

    if pd.api.types.is_bool_dtype(series):
        return "boolean"

    if pd.api.types.is_numeric_dtype(series):
        if n_unique == 2 and set(non_null.unique()).issubset({0, 1}):
            return "boolean"
        if ID_PATTERN.search(col_name) and cardinality_ratio >= 0.95 and n_non_null >= 15:
            return "identifier"
        if pd.api.types.is_integer_dtype(series):
            return "integer"
        return "float"

    # Attempt datetime detection on object/string columns
    as_str = non_null.astype(str).str.strip()
    lower_set = set(as_str.str.lower().unique())
    if n_unique <= 2 and lower_set.issubset({"true", "false", "yes", "no", "y", "n", "0", "1", "t", "f"}):
        return "boolean"

    sample_str = as_str.head(200)
    date_like = sample_str.str.contains(r"[-/T:]", regex=True)
    if date_like.mean() >= 0.8:
        parsed_dates = pd.to_datetime(sample_str, errors="coerce", format="mixed")
        if parsed_dates.notna().mean() >= 0.85:
            return "datetime"

    avg_len = float(as_str.str.len().mean())
    if cardinality_ratio >= 0.98 and n_non_null >= 20 and (ID_PATTERN.search(col_name) or avg_len < 36):
        return "identifier"

    if avg_len >= 32 or (cardinality_ratio > 0.6 and avg_len >= 18):
        return "text"

    return "categorical"


def profile_dataframe(
    df: pd.DataFrame,
    file_name: str,
    file_format: str,
    sheet_name: str | None = None,
) -> dict[str, Any]:
    """Generate a complete statistical and data-quality profile for a Pandas DataFrame."""
    row_count, col_count = df.shape
    total_cells = int(row_count * col_count)
    total_missing = int(df.isna().sum().sum())
    overall_missing_pct = round((total_missing / total_cells) * 100, 2) if total_cells else 0.0

    duplicate_rows = int(df.duplicated().sum())
    duplicate_pct = round((duplicate_rows / row_count) * 100, 2) if row_count else 0.0
    complete_rows = int(df.dropna().shape[0])
    complete_pct = round((complete_rows / row_count) * 100, 2) if row_count else 0.0

    type_breakdown: dict[str, int] = {
        "integer": 0,
        "float": 0,
        "categorical": 0,
        "boolean": 0,
        "datetime": 0,
        "text": 0,
        "identifier": 0,
        "constant": 0,
    }
    columns_profile: list[dict[str, Any]] = []
    quality_issues: list[dict[str, Any]] = []

    for col in df.columns:
        series = df[col]
        col_name = str(col)
        inferred_type = _infer_semantic_type(series, col_name)
        type_breakdown[inferred_type] += 1

        missing_count = int(series.isna().sum())
        non_null = series.dropna()
        non_null_count = int(len(non_null))
        missing_pct = round((missing_count / row_count) * 100, 2) if row_count else 0.0
        unique_count = int(non_null.nunique())
        cardinality_ratio = round(unique_count / non_null_count, 4) if non_null_count else 0.0

        quality_flags: list[str] = []
        numeric_stats: dict[str, Any] | None = None
        top_values: list[dict[str, Any]] | None = None
        date_range: dict[str, str] | None = None
        avg_text_len: float | None = None

        if inferred_type in ("integer", "float") and non_null_count > 0:
            nums = pd.to_numeric(non_null, errors="coerce").dropna()
            if len(nums) > 0:
                q25, median, q75 = np.percentile(nums, [25, 50, 75])
                iqr = float(q75 - q25)
                lower, upper = q25 - 1.5 * iqr, q75 + 1.5 * iqr
                outliers = int(((nums < lower) | (nums > upper)).sum()) if iqr > 0 else 0
                skew_val = float(nums.skew()) if len(nums) > 2 else 0.0
                if np.isnan(skew_val):
                    skew_val = 0.0
                numeric_stats = {
                    "min": round(float(nums.min()), 4),
                    "max": round(float(nums.max()), 4),
                    "mean": round(float(nums.mean()), 4),
                    "median": round(float(median), 4),
                    "std": round(float(nums.std(ddof=1)) if len(nums) > 1 else 0.0, 4),
                    "q25": round(float(q25), 4),
                    "q75": round(float(q75), 4),
                    "iqr": round(iqr, 4),
                    "skewness": round(skew_val, 3),
                    "zero_count": int((nums == 0).sum()),
                    "negative_count": int((nums < 0).sum()),
                    "outlier_count": outliers,
                    "outlier_pct": round((outliers / len(nums)) * 100, 2),
                }
                if abs(skew_val) >= 2.0:
                    quality_flags.append(f"Strong skew ({round(skew_val, 2)})")
                    quality_issues.append(
                        {
                            "severity": "info",
                            "category": "Distribution Skew",
                            "column": col_name,
                            "title": f'Heavily skewed numeric column "{col_name}"',
                            "detail": f"Skewness is {round(skew_val, 2)} with {outliers} IQR outliers ({numeric_stats['outlier_pct']}%).",
                            "recommendation": "Use log1p/Yeo-Johnson transformations for linear/distance models or tree-based learners.",
                        }
                    )

        elif inferred_type == "datetime" and non_null_count > 0:
            parsed = pd.to_datetime(non_null, errors="coerce", format="mixed").dropna()
            if len(parsed) > 0:
                date_range = {
                    "min": str(parsed.min().date()),
                    "max": str(parsed.max().date()),
                }

        if inferred_type in ("categorical", "boolean", "constant") and non_null_count > 0:
            vc = non_null.astype(str).value_counts().head(6)
            top_values = [
                {"value": str(k), "count": int(v), "pct": round((int(v) / non_null_count) * 100, 1)}
                for k, v in vc.items()
            ]
            if len(top_values) >= 2 and unique_count <= 5 and top_values[0]["pct"] >= 80:
                quality_flags.append(f"Imbalanced ({top_values[0]['pct']}% dominant)")

        if inferred_type == "text" and non_null_count > 0:
            avg_text_len = round(float(non_null.astype(str).str.len().mean()), 1)

        if missing_pct >= 30:
            quality_flags.append(f"High missingness ({missing_pct}%)")
            quality_issues.append(
                {
                    "severity": "critical",
                    "category": "Missing Data",
                    "column": col_name,
                    "title": f'Severe missing values in "{col_name}"',
                    "detail": f"{missing_count:,} of {row_count:,} rows ({missing_pct}%) are missing.",
                    "recommendation": "Assess MCAR/MAR/MNAR mechanism, add missingness flags, or drop if non-informative.",
                }
            )
        elif missing_pct >= 5:
            quality_flags.append(f"Missing values ({missing_pct}%)")
            quality_issues.append(
                {
                    "severity": "warning",
                    "category": "Missing Data",
                    "column": col_name,
                    "title": f'Moderate missingness in "{col_name}"',
                    "detail": f"{missing_count:,} rows ({missing_pct}%) are missing.",
                    "recommendation": "Impute inside cross-validation folds to prevent data leakage.",
                }
            )
        elif missing_pct > 0:
            quality_flags.append(f"Minor missing ({missing_pct}%)")

        if inferred_type == "constant":
            quality_flags.append("Constant / zero-variance")
            quality_issues.append(
                {
                    "severity": "warning",
                    "category": "Redundant Feature",
                    "column": col_name,
                    "title": f'Constant column "{col_name}"',
                    "detail": "Contains <= 1 unique value and carries zero predictive variance.",
                    "recommendation": "Drop prior to modeling.",
                }
            )

        if inferred_type == "categorical" and unique_count > 25 and cardinality_ratio > 0.2:
            quality_flags.append(f"High cardinality ({unique_count})")
            quality_issues.append(
                {
                    "severity": "info",
                    "category": "Cardinality",
                    "column": col_name,
                    "title": f'High-cardinality categorical "{col_name}"',
                    "detail": f"{unique_count:,} distinct values ({round(cardinality_ratio * 100, 1)}% uniqueness).",
                    "recommendation": "Prefer target/frequency encoding or native categorical splitters over one-hot encoding.",
                }
            )

        candidate_role = "feature"
        if inferred_type == "constant":
            candidate_role = "exclude"
        elif inferred_type == "identifier":
            candidate_role = "identifier"
        elif inferred_type == "datetime" or DATE_PATTERN.search(col_name):
            candidate_role = "datetime"
        elif TARGET_PATTERN.search(col_name):
            candidate_role = "potential_target"

        columns_profile.append(
            {
                "name": col_name,
                "pandas_dtype": str(series.dtype),
                "inferred_type": inferred_type,
                "non_null_count": non_null_count,
                "missing_count": missing_count,
                "missing_pct": missing_pct,
                "unique_count": unique_count,
                "cardinality_ratio": cardinality_ratio,
                "sample_values": [str(v) for v in non_null.unique()[:5]],
                "numeric_stats": numeric_stats,
                "top_values": top_values,
                "date_range": date_range,
                "avg_text_length": avg_text_len,
                "quality_flags": quality_flags,
                "candidate_role": candidate_role,
            }
        )

    if duplicate_rows > 0:
        quality_issues.insert(
            0,
            {
                "severity": "critical" if duplicate_pct >= 5 else "warning",
                "category": "Duplicate Records",
                "column": None,
                "title": f"{duplicate_rows:,} exact duplicate rows detected",
                "detail": f"{duplicate_pct}% of observations are exact duplicates across all columns.",
                "recommendation": "Deduplicate prior to splitting train/validation sets to prevent leakage.",
            },
        )

    # Pairwise Pearson correlations for numeric columns
    num_df = df.select_dtypes(include=[np.number]).iloc[:, :20]
    top_correlations: list[dict[str, Any]] = []
    if num_df.shape[1] >= 2:
        corr_matrix = num_df.corr(method="pearson")
        cols = list(corr_matrix.columns)
        for i in range(len(cols)):
            for j in range(i + 1, len(cols)):
                val = corr_matrix.iloc[i, j]
                if pd.notna(val) and abs(float(val)) >= 0.35:
                    top_correlations.append(
                        {
                            "column_a": str(cols[i]),
                            "column_b": str(cols[j]),
                            "pearson_r": round(float(val), 3),
                        }
                    )
        top_correlations.sort(key=lambda x: abs(x["pearson_r"]), reverse=True)
        top_correlations = top_correlations[:12]

    # Rule-based data quality index (0-100)
    score = 100.0
    score -= min(35.0, overall_missing_pct * 1.4)
    score -= min(20.0, duplicate_pct * 1.8)
    score -= min(15.0, type_breakdown["constant"] * 5.0)
    severe_missing_cols = sum(1 for c in columns_profile if c["missing_pct"] >= 30)
    score -= min(15.0, severe_missing_cols * 5.0)
    if row_count < 50:
        score -= 10.0
    quality_score = max(10, int(round(score)))

    if quality_score >= 90:
        quality_tier = "Production Ready"
    elif quality_score >= 75:
        quality_tier = "Good with Minor Cleaning"
    elif quality_score >= 55:
        quality_tier = "Requires Remediation"
    else:
        quality_tier = "High Risk"

    preview_records = df.head(5).replace({np.nan: None}).to_dict(orient="records")

    return {
        "file_name": file_name,
        "file_format": file_format,
        "sheet_name": sheet_name,
        "row_count": int(row_count),
        "column_count": int(col_count),
        "total_cells": total_cells,
        "total_missing_cells": total_missing,
        "overall_missing_pct": overall_missing_pct,
        "duplicate_row_count": duplicate_rows,
        "duplicate_row_pct": duplicate_pct,
        "complete_row_count": complete_rows,
        "complete_row_pct": complete_pct,
        "quality_score": quality_score,
        "quality_tier": quality_tier,
        "type_breakdown": type_breakdown,
        "columns": columns_profile,
        "quality_issues": quality_issues,
        "top_correlations": top_correlations,
        "sample_rows": preview_records,
        "has_time_dimension": type_breakdown["datetime"] > 0,
        "has_text_columns": type_breakdown["text"] > 0,
    }
