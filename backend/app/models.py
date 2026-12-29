from datetime import datetime, timezone
from sqlalchemy import Column, DateTime, Float, Integer, String
from app.database import Base


class StudentRecord(Base):
    __tablename__ = "student_records"

    id = Column(Integer, primary_key=True, index=True)
    student_id = Column(String(32), index=True, nullable=False)
    student_name = Column(String(120), nullable=False)
    study_hours = Column(Float, nullable=False)
    attendance = Column(Float, nullable=False)
    previous_score = Column(Float, nullable=False)
    assignments_completed = Column(Float, nullable=False)
    sleep_hours = Column(Float, nullable=False)
    practice_tests = Column(Integer, nullable=False)
    tutoring = Column(String(24), nullable=False)
    resources = Column(String(24), nullable=False)
    extracurricular = Column(String(24), nullable=False)
    predicted_score = Column(Float, nullable=False)
    actual_score = Column(Float, nullable=True)
    letter_grade = Column(String(4), nullable=False)
    risk_level = Column(String(32), nullable=False)
    model_used = Column(String(32), nullable=False, default="ridge")
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
