# Student Score Predictor (Full-Stack ML Application)

A complete full-stack student performance prediction system built with **FastAPI**, **scikit-learn**, **SQLAlchemy (SQLite)**, **React + Vite + Tailwind CSS**, and **Docker Compose**.

## Features
- **Multi-Model ML Pipeline**: Linear Regression, Ridge Regression, Random Forest, and Gradient Boosting with automatic evaluation (R², RMSE, MAE) and `joblib` persistence.
- **Single Student Prediction & Explainability**: Real-time score prediction, 95% confidence interval, letter grade, risk classification, per-feature impact breakdown, and tailored study recommendations.
- **Batch CSV Scoring**: Upload a CSV of students to predict scores, grades, and risk levels in bulk.
- **Student Records Database (CRUD)**: Save predictions to SQLite, record actual exam scores, and retrain models on newly labeled outcomes.

## Quick Start (Docker)
```bash
docker compose up --build
```
- Frontend: `http://localhost:5173`
- Backend API & Swagger Docs: `http://localhost:8000/docs`

## Local Development (Without Docker)
### Backend
```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```
