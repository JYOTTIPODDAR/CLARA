
from datetime import date, datetime, time

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class PatientCreate(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    email: EmailStr
    password: str = Field(min_length=8, max_length=72)
    age: int | None = Field(default=None, ge=0, le=120)
    language: str = Field(default="English", max_length=50)
    notes: str | None = None


class PatientUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=100)
    email: EmailStr | None = None
    age: int | None = Field(default=None, ge=0, le=120)
    language: str | None = Field(default=None, max_length=50)
    notes: str | None = None
    is_active: bool | None = None


class PatientResponse(BaseModel):
    id: int
    caregiver_id: int
    name: str
    email: EmailStr
    age: int | None
    language: str
    notes: str | None
    is_active: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
