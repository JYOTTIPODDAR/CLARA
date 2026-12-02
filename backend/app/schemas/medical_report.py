
from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field


class MedicalReportResponse(BaseModel):
    id: int
    patient_id: int
    title: str
    report_date: date
    doctor_notes: str | None = None
    file_name: str
    file_type: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class MedicalReportUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=2, max_length=200)
    report_date: date | None = None
    doctor_notes: str | None = None
