
from datetime import date, datetime, time

from pydantic import BaseModel, ConfigDict, Field


class ScheduleCreate(BaseModel):
    title: str = Field(min_length=1, max_length=150)
    description: str | None = None
    activity_date: date
    activity_time: time
    activity_type: str = Field(default="Activity", min_length=1, max_length=30)
    completed: bool = False


class ScheduleUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=150)
    description: str | None = None
    activity_date: date | None = None
    activity_time: time | None = None
    activity_type: str | None = Field(
        default=None,
        min_length=1,
        max_length=30,
    )
    completed: bool | None = None


class ScheduleResponse(BaseModel):
    id: int
    patient_id: int
    title: str
    description: str | None
    activity_date: date
    activity_time: time
    activity_type: str
    completed: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
