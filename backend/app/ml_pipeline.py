from pathlib import Path
from typing import Dict, List, Tuple
import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import GradientBoostingRegressor, RandomForestRegressor
from sklearn.linear_model import LinearRegression, Ridge
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

DATA_PATH = Path(__file__).resolve().parent.parent / "data" / "student_performance.csv"
ARTIFACT_DIR = Path(__file__).resolve().parent.parent / "artifacts"
ARTIFACT_DIR.mkdir(parents=True, exist_ok=True)

NUMERIC_FEATURES = [
    "study_hours",
    "attendance",
    "previous_score",
    "assignments_completed",
    "sleep_hours",
    "practice_tests",
]
CATEGORICAL_FEATURES = ["tutoring", "resources", "extracurricular"]
ALL_FEATURES = NUMERIC_FEATURES + CATEGORICAL_FEATURES


def score_to_grade(score: float) -> str:
    if score >= 93:
        return "A+"
    if score >= 88:
        return "A"
    if score >= 83:
        return "A-"
    if score >= 78:
        return "B+"
    if score >= 73:
        return "B"
    if score >= 68:
        return "C+"
    if score >= 60:
        return "C"
    if score >= 50:
        return "D"
    return "F"


def score_to_risk(score: float) -> str:
    if score >= 85:
        return "High Achieving"
    if score >= 70:
        return "On Track"
    if score >= 58:
        return "Needs Support"
    return "At Risk"


class ScorePredictorEngine:
    def __init__(self):
        self.pipelines: Dict[str, Pipeline] = {}
        self.metrics: Dict[str, Dict[str, float]] = {}
        self.baseline_means: Dict[str, float] = {}
        self.training_samples: int = 0
        self.feature_importance: List[Dict[str, float]] = []
        self.train_all()

    def _build_preprocessor(self) -> ColumnTransformer:
        return ColumnTransformer(
            transformers=[
                ("num", StandardScaler(), NUMERIC_FEATURES),
                (
                    "cat",
                    OneHotEncoder(handle_unknown="ignore", sparse_output=False),
                    CATEGORICAL_FEATURES,
                ),
            ]
        )

    def _add_derived(self, df: pd.DataFrame) -> pd.DataFrame:
        out = df.copy()
        out["sleep_penalty"] = (out["sleep_hours"] - 7.8) ** 2
        return out

    def train_all(self, extra_rows: List[dict] | None = None) -> Dict[str, Dict[str, float]]:
        df = pd.read_csv(DATA_PATH)
        if extra_rows:
            extra_df = pd.DataFrame(extra_rows)
            df = pd.concat([df, extra_df], ignore_index=True)

        self.training_samples = len(df)
        for col in NUMERIC_FEATURES:
            self.baseline_means[col] = float(df[col].mean())

        X = df[ALL_FEATURES]
        y = df["final_score"].astype(float)

        X_train, X_test, y_train, y_test = train_test_split(
            X, y, test_size=0.2, random_state=42
        )

        estimators = {
            "linear": LinearRegression(),
            "ridge": Ridge(alpha=1.5),
            "random_forest": RandomForestRegressor(n_estimators=120, max_depth=8, random_state=42),
            "gradient_boosting": GradientBoostingRegressor(n_estimators=100, max_depth=3, random_state=42),
        }

        for name, est in estimators.items():
            pipe = Pipeline([
                ("prep", self._build_preprocessor()),
                ("model", est),
            ])
            pipe.fit(X_train, y_train)
            preds = np.clip(pipe.predict(X_test), 0, 100)
            rmse = float(np.sqrt(mean_squared_error(y_test, preds)))
            mae = float(mean_absolute_error(y_test, preds))
            r2 = float(r2_score(y_test, preds))
            self.pipelines[name] = pipe
            self.metrics[name] = {
                "r2": round(r2, 4),
                "rmse": round(rmse, 2),
                "mae": round(mae, 2),
            }
            joblib.dump(pipe, ARTIFACT_DIR / f"{name}_pipeline.joblib")

        # Compute standardized feature importance from Ridge model
        ridge_pipe = self.pipelines["ridge"]
        coefs = ridge_pipe.named_steps["model"].coef_
        names = ridge_pipe.named_steps["prep"].get_feature_names_out()
        grouped: Dict[str, float] = {}
        for raw_name, val in zip(names, coefs):
            clean = raw_name.replace("num__", "").replace("cat__", "").split("_")[0]
            if raw_name.startswith("num__"):
                clean = raw_name.replace("num__", "")
            grouped[clean] = grouped.get(clean, 0.0) + abs(float(val))
        total = sum(grouped.values()) or 1.0
        self.feature_importance = sorted(
            [{"feature": k, "impact": round((v / total) * 100, 1)} for k, v in grouped.items()],
            key=lambda x: x["impact"],
            reverse=True,
        )
        return self.metrics

    def predict_one(self, payload: dict, model_type: str = "ridge") -> dict:
        if model_type not in self.pipelines:
            model_type = "ridge"
        pipe = self.pipelines[model_type]
        row_df = pd.DataFrame([{k: payload[k] for k in ALL_FEATURES}])
        pred = float(np.clip(pipe.predict(row_df)[0], 0, 100))
        rmse = self.metrics[model_type]["rmse"]
        ci_low = round(max(0.0, pred - 1.96 * rmse), 1)
        ci_high = round(min(100.0, pred + 1.96 * rmse), 1)

        # Estimate per-feature impact via leave-baseline-in perturbation
        baseline_row = {
            "study_hours": self.baseline_means["study_hours"],
            "attendance": self.baseline_means["attendance"],
            "previous_score": self.baseline_means["previous_score"],
            "assignments_completed": self.baseline_means["assignments_completed"],
            "sleep_hours": 7.5,
            "practice_tests": self.baseline_means["practice_tests"],
            "tutoring": "None",
            "resources": "Standard",
            "extracurricular": "Balanced",
        }
        contributions = []
        for feat in ALL_FEATURES:
            perturbed = {k: payload[k] for k in ALL_FEATURES}
            perturbed[feat] = baseline_row[feat]
            base_pred = float(np.clip(pipe.predict(pd.DataFrame([perturbed]))[0], 0, 100))
            contributions.append({
                "feature": feat,
                "impact": round(pred - base_pred, 2),
            })
        contributions.sort(key=lambda x: abs(x["impact"]), reverse=True)

        recs = self._generate_recommendations(payload)
        return {
            "predicted_score": round(pred, 1),
            "confidence_low": ci_low,
            "confidence_high": ci_high,
            "letter_grade": score_to_grade(pred),
            "risk_level": score_to_risk(pred),
            "model_used": model_type,
            "contributions": contributions,
            "recommendations": recs,
        }

    def _generate_recommendations(self, p: dict) -> List[str]:
        recs = []
        if p["attendance"] < 85:
            recs.append(f"Raise attendance from {p['attendance']:.0f}% to 90%+ to capture consistent class instruction gains.")
        if p["study_hours"] < 15:
            recs.append(f"Increase focused study from {p['study_hours']:.1f} to 18 hrs/week using spaced practice blocks.")
        if p["assignments_completed"] < 85:
            recs.append(f"Complete missing coursework ({p['assignments_completed']:.0f}% done) to lock in reliable score points.")
        if p["sleep_hours"] < 6.5 or p["sleep_hours"] > 9.2:
            recs.append("Target 7.5–8.5 hours of sleep per night to optimize memory consolidation and exam recall.")
        if p["practice_tests"] < 5:
            recs.append("Add 3–4 timed practice exams before finals to reduce test anxiety and close weak topics.")
        if p["tutoring"] == "None" and p["previous_score"] < 70:
            recs.append("Schedule weekly tutoring or peer study sessions focused on foundational concepts.")
        if not recs:
            recs.append("Strong academic habits across the board—maintain your current study cadence and review weak subtopics.")
        return recs[:4]


engine = ScorePredictorEngine()
