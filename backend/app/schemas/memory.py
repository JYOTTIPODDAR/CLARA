
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class MemoryCreate(BaseModel):
    category: str = Field(default="general", min_length=1, max_length=50)
    content: str = Field(min_length=1)
    source: str = Field(default="conversation", min_length=1, max_length=50)
    importance: int = Field(default=1, ge=1, le=5)


class MemoryUpdate(BaseModel):
    category: str | None = Field(
        default=None,
        min_length=1,
        max_length=50,
    )
    content: str | None = Field(default=None, min_length=1)
    source: str | None = Field(
        default=None,
        min_length=1,
        max_length=50,
    )
    importance: int | None = Field(default=None, ge=1, le=5)


class MemoryResponse(BaseModel):
    id: int
    patient_id: int
    category: str
    content: str
    source: str
    importance: int
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)
