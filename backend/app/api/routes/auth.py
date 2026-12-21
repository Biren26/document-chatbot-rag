from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.concurrency import run_in_threadpool
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.core.security import (
    DUMMY_PASSWORD_HASH,
    create_access_token,
    hash_password,
    verify_password,
)
from app.database.session import get_db
from app.models.user import User
from app.schemas.auth import RegisterRequest, TokenResponse, UserResponse


router = APIRouter(
    prefix="/auth",
    tags=["Auth"]
)

MAX_PASSWORD_LENGTH = 128


def build_token_response(user: User) -> TokenResponse:
    return TokenResponse(
        access_token=create_access_token(user.id),
        user=UserResponse.model_validate(user)
    )


@router.post(
    "/register",
    response_model=TokenResponse,
    status_code=status.HTTP_201_CREATED
)
async def register(
    request: RegisterRequest,
    db: AsyncSession = Depends(get_db)
):
    email = request.email.lower()

    email_taken = HTTPException(
        status_code=status.HTTP_409_CONFLICT,
        detail="An account with this email already exists"
    )

    existing = await db.scalar(
        select(User.id).where(User.email == email)
    )

    if existing:
        raise email_taken

    user = User(
        email=email,
        full_name=request.full_name.strip(),
        hashed_password=await run_in_threadpool(
            hash_password, request.password
        )
    )

    db.add(user)

    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        raise email_taken

    await db.refresh(user)

    return build_token_response(user)


@router.post("/login", response_model=TokenResponse)
async def login(
    form: OAuth2PasswordRequestForm = Depends(),
    db: AsyncSession = Depends(get_db)
):
    # The OAuth2 form calls the field "username"; this API uses the email.
    email = form.username.strip().lower()
    password = form.password[:MAX_PASSWORD_LENGTH + 1]

    user = await db.scalar(
        select(User).where(User.email == email)
    )

    password_ok = await run_in_threadpool(
        verify_password,
        password,
        user.hashed_password if user else DUMMY_PASSWORD_HASH
    )

    if user is None or not password_ok:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"}
        )

    return build_token_response(user)


@router.get("/me", response_model=UserResponse)
async def read_current_user(
    current_user: User = Depends(get_current_user)
):
    return current_user
