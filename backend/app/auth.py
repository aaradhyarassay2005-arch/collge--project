from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, ConfigDict, Field

from app.database import database
from app.dependencies import get_current_user
from app.models import UserModel, UserRole
from app.security import create_access_token, hash_password, verify_password

router = APIRouter(prefix="/api/auth", tags=["authentication"])


class RegisterRequest(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    email: str = Field(min_length=3, max_length=320)
    password: str = Field(min_length=8, max_length=128)


class LoginRequest(BaseModel):
    email: str = Field(min_length=3, max_length=320)
    password: str


class PublicUser(BaseModel):
    id: str
    name: str
    email: str
    role: UserRole

    model_config = ConfigDict(from_attributes=True)


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: UserRole
    user: PublicUser


def public_user(user_doc: dict) -> PublicUser:
    return PublicUser(
        id=str(user_doc["_id"]),
        name=user_doc["name"],
        email=user_doc["email"],
        role=user_doc["role"],
    )


@router.post("/register", response_model=PublicUser, status_code=status.HTTP_201_CREATED)
async def register(payload: RegisterRequest) -> PublicUser:
    email = payload.email.strip().lower()
    if await database.users.find_one({"email": email}, {"_id": 1}):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email is already registered")

    user = UserModel(
        name=payload.name.strip(),
        email=email,
        password_hash=hash_password(payload.password),
        role="student",
    )
    user_doc = user.model_dump(by_alias=True)
    await database.users.insert_one(user_doc)
    return public_user(user_doc)


@router.post("/login", response_model=AuthResponse)
async def login(payload: LoginRequest) -> AuthResponse:
    email = payload.email.strip().lower()
    user_doc = await database.users.find_one({"email": email})
    if user_doc is None or not verify_password(payload.password, user_doc["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )

    user = public_user(user_doc)
    return AuthResponse(
        access_token=create_access_token(subject=user.id, role=user.role),
        role=user.role,
        user=user,
    )


@router.get("/me", response_model=PublicUser)
async def me(current_user: Annotated[UserModel, Depends(get_current_user)]) -> PublicUser:
    return PublicUser(
        id=current_user.id,
        name=current_user.name,
        email=current_user.email,
        role=current_user.role,
    )
