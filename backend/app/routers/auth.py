from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.auth import (
    VALID_ROLES,
    CurrentUser,
    create_access_token,
    get_current_user,
    hash_password,
    require_roles,
    verify_password,
)
from app.database import get_db
from app.models import User
from app.services.audit import log_audit

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


class LoginRequest(BaseModel):
    username: str = Field(min_length=2, max_length=64)
    password: str = Field(min_length=4, max_length=128)


class RegisterRequest(BaseModel):
    username: str = Field(min_length=3, max_length=64)
    full_name: str = Field(min_length=2, max_length=120)
    email: str = Field(min_length=5, max_length=150)
    password: str = Field(min_length=8, max_length=128)


class AdminCreateUserRequest(RegisterRequest):
    role: str = "Viewer"
    facility_id: int | None = None


@router.post("/login")
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.username == payload.username.strip()).first()
    if not user or not user.is_active or not verify_password(payload.password, user.password_hash):
        log_audit(
            db,
            actor=payload.username.strip(),
            actor_role="Anonymous",
            action="LOGIN_FAILED",
            entity_type="User",
            entity_id=payload.username.strip(),
            details="Failed login attempt with invalid credentials.",
        )
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    token = create_access_token(user)
    log_audit(
        db,
        actor=user.username,
        actor_role=user.role,
        action="LOGIN_SUCCESS",
        entity_type="User",
        entity_id=user.id,
        details=f"User {user.username} ({user.role}) authenticated via JWT.",
    )
    db.commit()
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "id": user.id,
            "username": user.username,
            "full_name": user.full_name,
            "email": user.email,
            "role": user.role,
            "facility_id": user.facility_id,
        },
    }


@router.post("/register", status_code=status.HTTP_201_CREATED)
def register_viewer(payload: RegisterRequest, db: Session = Depends(get_db)):
    """Public registration strictly creates Viewer accounts; prevents self-assigning Admin."""
    if db.query(User).filter((User.username == payload.username) | (User.email == payload.email)).first():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Username or email already exists.")
    user = User(
        username=payload.username.strip(),
        full_name=payload.full_name.strip(),
        email=payload.email.strip(),
        password_hash=hash_password(payload.password),
        role="Viewer",
        facility_id=None,
    )
    db.add(user)
    db.flush()
    log_audit(
        db,
        actor=user.username,
        actor_role="Viewer",
        action="REGISTER_USER",
        entity_type="User",
        entity_id=user.id,
        details=f"Registered Viewer account '{user.username}'.",
    )
    db.commit()
    return {"id": user.id, "username": user.username, "role": user.role}


@router.post("/users", status_code=status.HTTP_201_CREATED)
def admin_create_user(
    payload: AdminCreateUserRequest,
    db: Session = Depends(get_db),
    admin: CurrentUser = Depends(require_roles("Admin")),
):
    if payload.role not in VALID_ROLES:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=f"Invalid role '{payload.role}'.")
    if db.query(User).filter((User.username == payload.username) | (User.email == payload.email)).first():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Username or email already exists.")
    user = User(
        username=payload.username.strip(),
        full_name=payload.full_name.strip(),
        email=payload.email.strip(),
        password_hash=hash_password(payload.password),
        role=payload.role,
        facility_id=payload.facility_id,
    )
    db.add(user)
    db.flush()
    log_audit(
        db,
        actor=admin.username,
        actor_role=admin.role,
        action="ADMIN_CREATE_USER",
        entity_type="User",
        entity_id=user.id,
        details=f"Admin created user '{user.username}' with role '{user.role}'.",
    )
    db.commit()
    return {"id": user.id, "username": user.username, "role": user.role, "facility_id": user.facility_id}


@router.get("/me")
def get_me(user: CurrentUser = Depends(get_current_user)):
    return {
        "id": user.id,
        "username": user.username,
        "full_name": user.full_name,
        "role": user.role,
        "facility_id": user.facility_id,
    }
