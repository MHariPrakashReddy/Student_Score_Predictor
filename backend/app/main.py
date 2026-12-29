import io
import uuid
from typing import List
import pandas as pd
from fastapi import Depends, FastAPI, File, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

from app.database import Base, engine as db_engine, get_db
from app.ml_pipeline import ALL_FEATURES, engine as ml_engine
from app.models import StudentRecord
from app.schemas import (
    ModelMetricsOut,
    PredictionResponse,
    StudentFeatures,
    StudentRecordCreate,
    StudentRecordOut,
    StudentRecordUpdate,
)

Base.metadata.create_all(bind=db_engine)

app = FastAPI(
    title="Student Score Predictor API",
    description="Full-stack ML backend for predicting student exam performance, batch CSV scoring, and model analytics.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health_check():
    return {"status": "ok", "models_loaded": list(ml_engine.pipelines.keys())}


@app.post("/api/predict", response_model=PredictionResponse)
def predict_single(payload: StudentFeatures):
    return ml_engine.predict_one(payload.model_dump(), model_type=payload.model_type)


@app.post("/api/predict/batch")
async def predict_batch(
    file: UploadFile = File(...),
    model_type: str = Query(default="ridge"),
):
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Please upload a valid .csv file.")
    raw = await file.read()
    try:
        df = pd.read_csv(io.BytesIO(raw))
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Failed to parse CSV: {exc}")

    missing = [col for col in ALL_FEATURES if col not in df.columns]
    if missing:
        raise HTTPException(status_code=400, detail=f"Missing required columns: {', '.join(missing)}")

    results = []
    for idx, row in df.iterrows():
        item = row.to_dict()
        pred = ml_engine.predict_one(item, model_type=model_type)
        results.append({
            "student_id": str(item.get("student_id", f"CSV-{idx + 1}")),
            "student_name": str(item.get("student_name", f"Student {idx + 1}")),
            "predicted_score": pred["predicted_score"],
            "letter_grade": pred["letter_grade"],
            "risk_level": pred["risk_level"],
            "top_recommendation": pred["recommendations"][0],
        })

    scores = [r["predicted_score"] for r in results]
    return {
        "count": len(results),
        "average_score": round(sum(scores) / len(scores), 1) if scores else 0.0,
        "at_risk_count": sum(1 for r in results if r["risk_level"] == "At Risk"),
        "results": results,
    }


@app.get("/api/students", response_model=List[StudentRecordOut])
def list_students(
    risk_level: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    query = db.query(StudentRecord).order_by(StudentRecord.created_at.desc())
    if risk_level:
        query = query.filter(StudentRecord.risk_level == risk_level)
    return query.all()


@app.post("/api/students", response_model=StudentRecordOut, status_code=201)
def create_student_record(payload: StudentRecordCreate, db: Session = Depends(get_db)):
    pred = ml_engine.predict_one(payload.model_dump(), model_type=payload.model_type)
    record = StudentRecord(
        student_id=payload.student_id or f"STU-{uuid.uuid4().hex[:6].upper()}",
        student_name=payload.student_name,
        study_hours=payload.study_hours,
        attendance=payload.attendance,
        previous_score=payload.previous_score,
        assignments_completed=payload.assignments_completed,
        sleep_hours=payload.sleep_hours,
        practice_tests=payload.practice_tests,
        tutoring=payload.tutoring,
        resources=payload.resources,
        extracurricular=payload.extracurricular,
        predicted_score=pred["predicted_score"],
        actual_score=payload.actual_score,
        letter_grade=pred["letter_grade"],
        risk_level=pred["risk_level"],
        model_used=pred["model_used"],
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


@app.patch("/api/students/{record_id}", response_model=StudentRecordOut)
def update_student_record(record_id: int, payload: StudentRecordUpdate, db: Session = Depends(get_db)):
    record = db.query(StudentRecord).filter(StudentRecord.id == record_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Student record not found")
    if payload.actual_score is not None:
        record.actual_score = payload.actual_score
    if payload.student_name is not None:
        record.student_name = payload.student_name
    db.commit()
    db.refresh(record)
    return record


@app.delete("/api/students/{record_id}")
def delete_student_record(record_id: int, db: Session = Depends(get_db)):
    record = db.query(StudentRecord).filter(StudentRecord.id == record_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Student record not found")
    db.delete(record)
    db.commit()
    return {"deleted": record_id}


@app.get("/api/model/metrics", response_model=ModelMetricsOut)
def get_model_metrics(model_type: str = Query(default="ridge")):
    return {
        "active_model": model_type,
        "models": ml_engine.metrics,
        "training_samples": ml_engine.training_samples,
        "feature_importance": ml_engine.feature_importance,
    }


@app.post("/api/model/retrain")
def retrain_models(db: Session = Depends(get_db)):
    labeled = db.query(StudentRecord).filter(StudentRecord.actual_score.isnot(None)).all()
    extra_rows = [
        {
            "study_hours": r.study_hours,
            "attendance": r.attendance,
            "previous_score": r.previous_score,
            "assignments_completed": r.assignments_completed,
            "sleep_hours": r.sleep_hours,
            "practice_tests": r.practice_tests,
            "tutoring": r.tutoring,
            "resources": r.resources,
            "extracurricular": r.extracurricular,
            "final_score": r.actual_score,
        }
        for r in labeled
    ]
    metrics = ml_engine.train_all(extra_rows=extra_rows)
    return {
        "status": "retrained",
        "training_samples": ml_engine.training_samples,
        "extra_labeled_records": len(extra_rows),
        "metrics": metrics,
    }


from app.auth import LoginRequest, USERS_DB, create_token, require_roles, verify_token


@app.post("/api/auth/login")
def login(payload: LoginRequest):
    user = USERS_DB.get(payload.email.strip().lower())
    if not user or user["password"] != payload.password:
        raise HTTPException(status_code=401, detail="Invalid email or password")
    if not user["active"]:
        raise HTTPException(status_code=403, detail="Account suspended")
    token = create_token(user)
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {k: v for k, v in user.items() if k != "password"},
    }


@app.get("/api/auth/me")
def get_me(current_user: dict = Depends(verify_token)):
    return current_user


@app.get("/api/admin/users")
def list_portal_users(current_user: dict = Depends(require_roles("admin"))):
    return [{k: v for k, v in u.items() if k != "password"} for u in USERS_DB.values()]


from pydantic import BaseModel as _BaseModel


class _CreateUserPayload(_BaseModel):
    name: str
    email: str
    role: str = "student"


@app.post("/api/admin/users", status_code=201)
def create_portal_user(payload: _CreateUserPayload, current_user: dict = Depends(require_roles("admin"))):
    email = payload.email.strip().lower()
    if email in USERS_DB:
        raise HTTPException(status_code=400, detail="An account with this email already exists")
    role = payload.role if payload.role in ("student", "teacher", "admin") else "student"
    default_pwd = "admin123" if role == "admin" else "teacher123" if role == "teacher" else "student123"
    user = {
        "id": f"u-{uuid.uuid4().hex[:6]}",
        "name": payload.name.strip(),
        "email": email,
        "password": default_pwd,
        "role": role,
        "student_id": f"STU-{uuid.uuid4().hex[:4].upper()}" if role == "student" else None,
        "active": True,
    }
    USERS_DB[email] = user
    return {k: v for k, v in user.items() if k != "password"}


@app.patch("/api/admin/users/{user_id}/toggle")
def toggle_portal_user(user_id: str, current_user: dict = Depends(require_roles("admin"))):
    for u in USERS_DB.values():
        if u["id"] == user_id:
            if u["email"] == current_user.get("sub"):
                raise HTTPException(status_code=400, detail="Cannot suspend your own active admin account")
            u["active"] = not u["active"]
            return {k: v for k, v in u.items() if k != "password"}
    raise HTTPException(status_code=404, detail="User not found")
