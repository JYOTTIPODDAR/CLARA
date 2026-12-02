
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class ConversationCreate(BaseModel):
    role: str = Field(min_length=1, max_length=20)
    content: str = Field(min_length=1)
    session_id: str | None = Field(default=None, max_length=100)


class ConversationResponse(BaseModel):
    id: int
    patient_id: int
    role: str
    content: str
    session_id: str | None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
