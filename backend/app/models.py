from datetime import datetime
from typing import Literal
from uuid import uuid4

from pydantic import BaseModel, ConfigDict, Field, UUID4

UserRole = Literal["admin", "volunteer", "student"]


class MongoModel(BaseModel):
    model_config = ConfigDict(extra="ignore", populate_by_name=True)


class UserModel(MongoModel):
    id: str = Field(default_factory=lambda: str(uuid4()), alias="_id")
    name: str = Field(min_length=1, max_length=120)
    email: str = Field(min_length=3, max_length=320)
    password_hash: str
    role: UserRole = "student"


class EventModel(MongoModel):
    title: str = Field(min_length=1, max_length=200)
    description: str
    date: datetime
    venue: str = Field(min_length=1, max_length=200)
    capacity: int = Field(gt=0)
    created_by: str


class RegistrationModel(MongoModel):
    event_id: str
    user_id: str
    ticket_id: UUID4 = Field(default_factory=uuid4)
    checked_in: bool = False
    checked_in_at: datetime | None = None
