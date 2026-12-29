from datetime import datetime
from typing import Dict, List, Literal, Optional
from pydantic import BaseModel, Field


class StudentFeatures(BaseModel):
    student_id: Optional[str] = Field(default=None, max_length=32)
    student_name: str = Field(default="Unnamed Student", min_length=1, max_length=120)
    study_hours: float = Field(..., ge=0, le=40)
    attendance: float = Field(..., ge=0, le=100)
    previous_score: float = Field(..., ge=0, le=100)
    assignments_completed: float = Field(..., ge=0, le=100)
    sleep_hours: float = Field(..., ge=3, le=12)
    practice_tests: int = Field(..., ge=0, le=20)
    tutoring: Literal["None", "Weekly", "Intensive"] = "None"
    resources: Literal["Limited", "Standard", "Full"] = "Standard"
    extracurricular: Literal["None", "Balanced", "Heavy"] = "Balanced"
    model_type: Literal["linear", "ridge", "random_forest", "gradient_boosting"] = "ridge"


class FeatureContribution(BaseModel):
    feature: str
    impact: float


class PredictionResponse(BaseModel):
    predicted_score: float
    confidence_low: float
    confidence_high: float
    letter_grade: str
    risk_level: str
    model_used: str
    contributions: List[FeatureContribution]
    recommendations: List[str]


class StudentRecordCreate(StudentFeatures):
    actual_score: Optional[float] = Field(default=None, ge=0, le=100)


class StudentRecordUpdate(BaseModel):
    actual_score: Optional[float] = Field(default=None, ge=0, le=100)
    student_name: Optional[str] = Field(default=None, min_length=1, max_length=120)


class StudentRecordOut(BaseModel):
    id: int
    student_id: str
    student_name: str
    study_hours: float
    attendance: float
    previous_score: float
    assignments_completed: float
    sleep_hours: float
    practice_tests: int
    tutoring: str
    resources: str
    extracurricular: str
    predicted_score: float
    actual_score: Optional[float]
    letter_grade: str
    risk_level: str
    model_used: str
    created_at: datetime

    class Config:
        from_attributes = True


class ModelMetricsOut(BaseModel):
    active_model: str
    models: Dict[str, Dict[str, float]]
    training_samples: int
    feature_importance: List[FeatureContribution]
