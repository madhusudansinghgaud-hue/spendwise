import re

from fastapi import APIRouter, Depends, Header, HTTPException
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import Optional
from datetime import date
from database import get_db
from security import (
    create_access_token,
    decode_token,
    hash_password,
    verify_password,
)
import models


router = APIRouter(prefix="/api/auth", tags=["auth"])

USERNAME_RE = re.compile(r"^[a-z0-9_]{3,32}$")
MIN_PASSWORD_LENGTH = 8


class ProfileUpdate(BaseModel):
    display_name: Optional[str] = None
    avatar: Optional[str] = None
    role_title: Optional[str] = None
    theme: Optional[str] = None
    monthly_income: Optional[float] = None
    allocation_mode: Optional[str] = None


class PasswordChange(BaseModel):
    current_password: str
    new_password: str


class LoginRequest(BaseModel):
    username: str
    password: str


class RegisterRequest(BaseModel):
    username: str
    display_name: str
    avatar: str = "👨‍💻"
    role_title: str = "Smart Budgeter"
    password: str


def normalize_username(raw: str) -> str:
    username = (raw or "").strip().lower()
    if not USERNAME_RE.match(username):
        raise HTTPException(
            status_code=400,
            detail="Username must be 3-32 characters using lowercase letters, numbers or underscores",
        )
    return username


def validate_password(password: str) -> str:
    if not password or len(password) < MIN_PASSWORD_LENGTH:
        raise HTTPException(
            status_code=400,
            detail=f"Password must be at least {MIN_PASSWORD_LENGTH} characters",
        )
    return password


def user_payload(user: models.User) -> dict:
    return {
        "id": user.id,
        "username": user.username,
        "display_name": user.display_name,
        "avatar": user.avatar,
        "role_title": user.role_title,
        "theme": user.theme or "dark",
        "monthly_income": user.monthly_income or 50000.0,
        "allocation_mode": user.allocation_mode or "auto",
    }

def ensure_user_seeded(user: models.User, db: Session):
    cat_count = db.query(models.Category).filter(models.Category.user_id == user.id).count()
    if cat_count == 0:
        defaults = [
            {"name": "Groceries", "icon": "🛒", "color": "#10b981", "daily_limit": 500.0, "monthly_limit": 8000.0},
            {"name": "Cigarettes", "icon": "🚬", "color": "#f59e0b", "daily_limit": 150.0, "monthly_limit": 3000.0},
            {"name": "Beverages", "icon": "☕", "color": "#8b5cf6", "daily_limit": 200.0, "monthly_limit": 4000.0},
            {"name": "Transport", "icon": "🚗", "color": "#3b82f6", "daily_limit": 300.0, "monthly_limit": 5000.0},
            {"name": "Food", "icon": "🍔", "color": "#ef4444", "daily_limit": 400.0, "monthly_limit": 7000.0},
            {"name": "Entertainment", "icon": "🎮", "color": "#ec4899", "daily_limit": 300.0, "monthly_limit": 3000.0},
        ]
        for d in defaults:
            db.add(models.Category(**d, user_id=user.id))
        db.commit()

    buf = db.query(models.BufferFund).filter(models.BufferFund.user_id == user.id).first()
    if not buf:
        db.add(models.BufferFund(daily_buffer=150.0, monthly_buffer=3000.0, user_id=user.id))
        db.commit()

    inv = db.query(models.InvestmentPlan).filter(models.InvestmentPlan.user_id == user.id).first()
    if not inv:
        db.add(models.InvestmentPlan(
            name="Monthly Wealth Builder",
            monthly_salary=50000.0,
            investment_target=10000.0,
            investment_type="Mutual Funds SIP",
            notes="Target ₹10,000/month wealth accumulation",
            is_active=True,
            user_id=user.id
        ))
        db.commit()


def get_current_user(
    authorization: Optional[str] = Header(None, alias="Authorization"),
    db: Session = Depends(get_db)
) -> models.User:
    """Resolve the authenticated user from a Bearer token.

    Header-based identity (``X-User-Id`` / ``X-Username``) is deliberately no
    longer accepted: those headers can be forged by any client.
    """
    token = ""
    if authorization:
        scheme, _, value = authorization.partition(" ")
        if scheme.lower() == "bearer":
            token = value.strip()

    if not token:
        raise HTTPException(
            status_code=401,
            detail="Authentication required",
            headers={"WWW-Authenticate": "Bearer"},
        )

    payload = decode_token(token)
    if not payload:
        raise HTTPException(
            status_code=401,
            detail="Session expired or invalid. Please log in again.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user = db.query(models.User).filter(models.User.id == payload.get("sub")).first()
    if not user:
        raise HTTPException(
            status_code=401,
            detail="Account no longer exists",
            headers={"WWW-Authenticate": "Bearer"},
        )

    ensure_user_seeded(user, db)
    return user


@router.get("/profile")
def get_profile(user: models.User = Depends(get_current_user)):
    return user_payload(user)


@router.put("/profile")
def update_profile(
    payload: ProfileUpdate,
    user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    for field, value in payload.model_dump(exclude_unset=True).items():
        if value is not None:
            setattr(user, field, value)

    # Sync monthly_salary with active InvestmentPlan if updated
    if payload.monthly_income is not None:
        plan = db.query(models.InvestmentPlan).filter(
            models.InvestmentPlan.user_id == user.id,
            models.InvestmentPlan.is_active == True
        ).first()
        if plan:
            plan.monthly_salary = payload.monthly_income

    db.commit()
    db.refresh(user)

    return {
        "message": "Profile updated successfully!",
        "user": user_payload(user)
    }


@router.post("/change-password")
def change_password(
    payload: PasswordChange,
    user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if not verify_password(payload.current_password, user.password_hash):
        raise HTTPException(status_code=400, detail="Current password is incorrect")
    user.password_hash = hash_password(validate_password(payload.new_password))
    db.commit()
    return {"message": "Password updated"}


@router.post("/login")
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    username = (payload.username or "").strip().lower()
    user = db.query(models.User).filter(models.User.username == username).first()

    # Same generic error for unknown user, missing password and wrong password
    # so the endpoint cannot be used to enumerate accounts.
    if not user or not user.password_hash or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid username or password")

    ensure_user_seeded(user, db)

    return {
        "message": f"Welcome, {user.display_name}!",
        "access_token": create_access_token(user.id, user.username),
        "token_type": "bearer",
        "user": user_payload(user),
    }


@router.post("/register")
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    username = normalize_username(payload.username)
    validate_password(payload.password)

    existing = db.query(models.User).filter(models.User.username == username).first()
    if existing:
        raise HTTPException(status_code=400, detail="Username already exists")

    new_user = models.User(
        username=username,
        password_hash=hash_password(payload.password),
        display_name=payload.display_name or username.capitalize(),
        avatar=payload.avatar or "👨‍💻",
        role_title=payload.role_title or "Smart Budgeter",
        theme="dark"
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    ensure_user_seeded(new_user, db)

    return {
        "message": "User registered successfully!",
        "access_token": create_access_token(new_user.id, new_user.username),
        "token_type": "bearer",
        "user": user_payload(new_user),
    }


import budget_engine


class CategoryInput(BaseModel):
    name: str
    icon: str = "💰"
    color: str = "#6366f1"
    daily_limit: float = 0.0
    monthly_limit: float = 0.0
    is_essential: bool = True
    priority: int = 1
    allocation_mode: str = "auto"


class OnboardingRequest(BaseModel):
    username: str
    password: str
    display_name: str
    avatar: str = "👨‍💻"
    role_title: str = "Smart Budgeter"
    theme: str = "dark"
    monthly_income: float = 10000.0
    other_income: float = 0.0
    existing_obligations: float = 0.0
    savings_target: Optional[float] = None
    investment_type: str = "Mutual Funds SIP"
    daily_buffer: Optional[float] = None
    monthly_buffer: Optional[float] = None
    categories: list[CategoryInput] = []
    allocation_mode: str = "auto"


class IncomeUpdateRequest(BaseModel):
    monthly_income: float
    recalculate: bool = True


@router.post("/onboard")
def onboard(payload: OnboardingRequest, db: Session = Depends(get_db)):
    username = normalize_username(payload.username)
    validate_password(payload.password)

    existing = db.query(models.User).filter(models.User.username == username).first()
    if existing:
        raise HTTPException(
            status_code=400,
            detail="That username is already taken. Log in instead.",
        )

    user = models.User(
        username=username,
        password_hash=hash_password(payload.password),
        display_name=payload.display_name or username.capitalize(),
        avatar=payload.avatar or "👨‍💻",
        role_title=payload.role_title or "Smart Budgeter",
        theme=payload.theme or "dark",
        monthly_income=payload.monthly_income,
        allocation_mode=payload.allocation_mode
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    # 1. Clean previous categories and budgets for this user if re-onboarding
    db.query(models.Category).filter(models.Category.user_id == user.id).delete()
    db.query(models.CategoryMonthlyBudget).filter(models.CategoryMonthlyBudget.user_id == user.id).delete()
    db.query(models.InvestmentPlan).filter(models.InvestmentPlan.user_id == user.id).delete()
    db.query(models.BufferFund).filter(models.BufferFund.user_id == user.id).delete()
    db.commit()

    # 2. Prepare categories
    cats_to_create = payload.categories
    if not cats_to_create:
        cats_to_create = [
            CategoryInput(name="Groceries", icon="🛒", color="#10b981", is_essential=True, priority=1),
            CategoryInput(name="Fuel & Transportation", icon="🚗", color="#3b82f6", is_essential=True, priority=1),
            CategoryInput(name="Utilities & Mobile", icon="💡", color="#8b5cf6", is_essential=True, priority=2),
            CategoryInput(name="Personal Expenses", icon="🛍️", color="#f59e0b", is_essential=False, priority=6),
            CategoryInput(name="Food & Dining", icon="🍔", color="#ef4444", is_essential=False, priority=6),
        ]

    cat_dicts = [c.model_dump() for c in cats_to_create]

    # 3. Calculate budget distribution ensuring Total planned <= Available income
    alloc_res = budget_engine.calculate_budget_allocation(
        monthly_income=payload.monthly_income,
        other_income=payload.other_income,
        existing_obligations=payload.existing_obligations,
        categories=cat_dicts
    )

    today = date.today()
    current_month_str = f"{today.year}-{today.month:02d}"

    alloc_map = {a["name"]: a for a in alloc_res["allocations"]}
    for c in cats_to_create:
        matched = alloc_map.get(c.name)
        m_alloc = matched["monthly_allocation"] if matched else round(c.monthly_limit or 0, 0)
        d_limit = matched["daily_limit"] if matched else round(m_alloc / 30.0, 1)

        db_cat = models.Category(
            name=c.name,
            icon=c.icon,
            color=c.color,
            daily_limit=d_limit,
            monthly_limit=m_alloc,
            is_essential=c.is_essential,
            priority=c.priority,
            allocation_mode=c.allocation_mode or "auto",
            user_id=user.id
        )
        db.add(db_cat)
        db.flush()

        # Create CategoryMonthlyBudget entry for current month
        db.add(models.CategoryMonthlyBudget(
            user_id=user.id,
            category_id=db_cat.id,
            month_year=current_month_str,
            budget_amount=m_alloc,
            allocation_mode="auto"
        ))

    # 4. Create Investment Plan
    inv_target = alloc_res["investment_target"] if alloc_res.get("investment_target") is not None else (payload.savings_target or 1000.0)
    db.add(models.InvestmentPlan(
        name="Personal Wealth Target",
        monthly_salary=payload.monthly_income,
        investment_target=inv_target,
        investment_type=payload.investment_type or "Mutual Funds SIP",
        notes="Configured automatically via income budget engine",
        is_active=True,
        user_id=user.id
    ))

    # 5. Create Buffer Fund
    buf_target = alloc_res["buffer_fund"] if alloc_res.get("buffer_fund") is not None else (payload.monthly_buffer or 1000.0)
    db.add(models.BufferFund(
        daily_buffer=round(buf_target / 30.0, 1),
        monthly_buffer=buf_target,
        user_id=user.id
    ))

    db.commit()
    db.refresh(user)

    return {
        "message": f"Welcome aboard, {user.display_name}! Your intelligent budget is ready.",
        "access_token": create_access_token(user.id, user.username),
        "token_type": "bearer",
        "user": user_payload(user),
        "budget_summary": alloc_res
    }


@router.put("/income")
def update_user_income(
    payload: IncomeUpdateRequest,
    user: models.User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Update monthly income and optionally recalculate all category budgets, buffer, and investments.
    """
    if payload.monthly_income <= 0:
        raise HTTPException(status_code=400, detail="Monthly income must be greater than 0")

    old_income = user.monthly_income or 50000.0
    user.monthly_income = payload.monthly_income

    plan = db.query(models.InvestmentPlan).filter(
        models.InvestmentPlan.user_id == user.id,
        models.InvestmentPlan.is_active == True
    ).first()
    if plan:
        plan.monthly_salary = payload.monthly_income

    today = date.today()
    month_str = f"{today.year}-{today.month:02d}"

    categories = db.query(models.Category).filter(models.Category.user_id == user.id).all()
    cat_dicts = [
        {
            "id": c.id,
            "name": c.name,
            "icon": c.icon,
            "color": c.color,
            "is_essential": c.is_essential if hasattr(c, 'is_essential') and c.is_essential is not None else True,
            "priority": c.priority if hasattr(c, 'priority') and c.priority is not None else 1,
            "monthly_limit": c.monthly_limit,
            "allocation_mode": c.allocation_mode or "auto"
        }
        for c in categories
    ]

    alloc_res = budget_engine.calculate_budget_allocation(
        monthly_income=payload.monthly_income,
        categories=cat_dicts
    )

    if payload.recalculate or (user.allocation_mode == "auto"):
        for alloc in alloc_res["allocations"]:
            cid = alloc["id"]
            assigned = alloc["monthly_allocation"]
            b_entry = db.query(models.CategoryMonthlyBudget).filter(
                models.CategoryMonthlyBudget.user_id == user.id,
                models.CategoryMonthlyBudget.category_id == cid,
                models.CategoryMonthlyBudget.month_year == month_str
            ).first()
            if b_entry:
                b_entry.budget_amount = assigned
                b_entry.allocation_mode = "auto"
            else:
                db.add(models.CategoryMonthlyBudget(
                    user_id=user.id,
                    category_id=cid,
                    month_year=month_str,
                    budget_amount=assigned,
                    allocation_mode="auto"
                ))
            c_row = db.query(models.Category).filter(models.Category.id == cid).first()
            if c_row:
                c_row.monthly_limit = assigned
                c_row.daily_limit = alloc["daily_limit"]

        if alloc_res.get("buffer_fund", 0) > 0:
            buf = db.query(models.BufferFund).filter(models.BufferFund.user_id == user.id).first()
            if buf:
                buf.monthly_buffer = alloc_res["buffer_fund"]
                buf.daily_buffer = round(alloc_res["buffer_fund"] / 30.0, 1)

        if alloc_res.get("investment_target", 0) > 0 and plan:
            plan.investment_target = alloc_res["investment_target"]

    db.commit()

    return {
        "message": f"Monthly income updated from ₹{old_income:,.0f} to ₹{payload.monthly_income:,.0f}",
        "monthly_income": payload.monthly_income,
        "allocation_mode": user.allocation_mode,
        "budget_summary": alloc_res
    }
