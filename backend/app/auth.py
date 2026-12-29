import base64
import hashlib
import hmac
import json
import os
import time
from typing import Literal, Optional
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel

SECRET_KEY = os.getenv("JWT_SECRET_KEY", "edupredict-dev-secret-change-in-prod")
security = HTTPBearer(auto_error=False)


class LoginRequest(BaseModel):
    email: str
    password: str
    role: Optional[Literal["student", "teacher", "admin"]] = None


class UserAccount(BaseModel):
    id: str
    name: str
    email: str
    role: Literal["student", "teacher", "admin"]
    student_id: Optional[str] = None
    active: bool = True


USERS_DB = {
    "aarav.sharma@academy.edu": {
        "id": "u-1", "name": "Aarav Sharma", "email": "aarav.sharma@academy.edu",
        "password": "student123", "role": "student", "student_id": "STU-2041", "active": True
    },
    "dr.meera.nair@academy.edu": {
        "id": "u-2", "name": "Dr. Meera Nair", "email": "dr.meera.nair@academy.edu",
        "password": "teacher123", "role": "teacher", "student_id": None, "active": True
    },
    "admin.vikram@academy.edu": {
        "id": "u-3", "name": "Vikram Rao", "email": "admin.vikram@academy.edu",
        "password": "admin123", "role": "admin", "student_id": None, "active": True
    },
}


def create_token(user: dict) -> str:
    payload = {
        "sub": user["email"],
        "role": user["role"],
        "name": user["name"],
        "student_id": user["student_id"],
        "exp": int(time.time()) + 86400,
    }
    raw = base64.urlsafe_b64encode(json.dumps(payload).encode()).decode()
    sig = hmac.new(SECRET_KEY.encode(), raw.encode(), hashlib.sha256).hexdigest()
    return f"{raw}.{sig}"


def verify_token(creds: Optional[HTTPAuthorizationCredentials] = Depends(security)) -> dict:
    if not creds:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Missing authentication token")
    try:
        raw, sig = creds.credentials.split(".", 1)
        expected = hmac.new(SECRET_KEY.encode(), raw.encode(), hashlib.sha256).hexdigest()
        if not hmac.compare_digest(sig, expected):
            raise ValueError("Invalid signature")
        payload = json.loads(base64.urlsafe_b64decode(raw.encode()).decode())
        if payload.get("exp", 0) < time.time():
            raise ValueError("Token expired")
        return payload
    except Exception:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired token")


def require_roles(*roles: str):
    def checker(user: dict = Depends(verify_token)) -> dict:
        if user.get("role") not in roles:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Insufficient role permissions")
        return user
    return checker
