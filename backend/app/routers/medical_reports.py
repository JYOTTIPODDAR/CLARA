
import os
import uuid
from datetime import date
from pathlib import Path

from fastapi import (
    APIRouter,
    Depends,
    File,
    Form,
    HTTPException,
    UploadFile,
    status,
)
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.dependencies import get_db, get_token_payload
from app.models.caregiver import Caregiver
from app.models.patient import Patient
from app.models.medical_report import MedicalReport
from app.schemas.medical_report import (
    MedicalReportResponse,
    MedicalReportUpdate,
)

router = APIRouter(tags=["Medical Reports"])

UPLOAD_DIR = Path(__file__).resolve().parents[2] / "uploads" / "medical_reports"

ALLOWED_EXTENSIONS = {".pdf", ".jpg", ".jpeg", ".png"}
MAX_FILE_SIZE = 10 * 1024 * 1024


def get_current_actor(payload: dict, db: Session):
    subject = payload.get("sub")

    if not isinstance(subject, str) or not subject:
        raise HTTPException(status_code=401, detail="Invalid authentication token")

    if subject.startswith("patient:"):
        try:
            patient_id = int(subject.split(":", 1)[1])
        except (ValueError, TypeError):
            raise HTTPException(status_code=401, detail="Invalid patient token")

        actor = db.query(Patient).filter(
            Patient.id == patient_id,
            Patient.is_active == 1,
        ).first()

        if actor is None:
            raise HTTPException(status_code=401, detail="Patient account not found")

        return "patient", actor

    try:
        caregiver_id = int(subject)
    except (ValueError, TypeError):
        raise HTTPException(status_code=401, detail="Invalid caregiver token")

    actor = db.query(Caregiver).filter(
        Caregiver.id == caregiver_id,
        Caregiver.is_active.is_(True),
    ).first()

    if actor is None:
        raise HTTPException(status_code=401, detail="Caregiver account not found")

    return "caregiver", actor


def get_accessible_patient(patient_id: int, actor_type: str, actor, db: Session):
    query = db.query(Patient).filter(Patient.id == patient_id)

    if actor_type == "patient":
        query = query.filter(Patient.id == actor.id)
    else:
        query = query.filter(Patient.caregiver_id == actor.id)

    patient = query.first()

    if patient is None:
        raise HTTPException(status_code=404, detail="Patient not found")

    return patient


def get_accessible_report(report_id: int, actor_type: str, actor, db: Session):
    query = (
        db.query(MedicalReport)
        .join(Patient, MedicalReport.patient_id == Patient.id)
        .filter(MedicalReport.id == report_id)
    )

    if actor_type == "patient":
        query = query.filter(Patient.id == actor.id)
    else:
        query = query.filter(Patient.caregiver_id == actor.id)

    report = query.first()

    if report is None:
        raise HTTPException(status_code=404, detail="Medical report not found")

    return report


def get_report_file(report: MedicalReport) -> Path:
    file_path = (UPLOAD_DIR / report.file_path).resolve()

    if file_path.parent != UPLOAD_DIR.resolve():
        raise HTTPException(status_code=400, detail="Invalid report file path")

    if not file_path.is_file():
        raise HTTPException(status_code=404, detail="Report file not found")

    return file_path


@router.post(
    "/patients/{patient_id}/medical-reports",
    response_model=MedicalReportResponse,
    status_code=status.HTTP_201_CREATED,
)
async def upload_medical_report(
    patient_id: int,
    title: str = Form(..., min_length=2, max_length=200),
    report_date: date = Form(...),
    doctor_notes: str | None = Form(default=None),
    file: UploadFile = File(...),
    payload: dict = Depends(get_token_payload),
    db: Session = Depends(get_db),
):
    actor_type, actor = get_current_actor(payload, db)
    get_accessible_patient(patient_id, actor_type, actor, db)

    original_name = Path(file.filename or "").name
    extension = Path(original_name).suffix.lower()

    if extension not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail="Only PDF, JPG, JPEG and PNG files are allowed",
        )

    content_types = {
        ".pdf": "application/pdf",
        ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg",
        ".png": "image/png",
    }

    if file.content_type != content_types[extension]:
        raise HTTPException(
            status_code=400,
            detail="File type does not match the selected extension",
        )

    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

    stored_name = f"{uuid.uuid4().hex}{extension}"
    destination = UPLOAD_DIR / stored_name

    size = 0

    try:
        with destination.open("wb") as output:
            while True:
                chunk = await file.read(1024 * 1024)

                if not chunk:
                    break

                size += len(chunk)

                if size > MAX_FILE_SIZE:
                    raise HTTPException(
                        status_code=413,
                        detail="Maximum file size is 10 MB",
                    )

                output.write(chunk)

        if size == 0:
            raise HTTPException(status_code=400, detail="Uploaded file is empty")

        report = MedicalReport(
            patient_id=patient_id,
            title=title,
            report_date=report_date,
            doctor_notes=doctor_notes,
            file_name=original_name,
            file_path=stored_name,
            file_type=content_types[extension],
        )

        db.add(report)
        db.commit()
        db.refresh(report)

        return report

    except Exception:
        db.rollback()

        if destination.exists():
            destination.unlink()

        raise

    finally:
        await file.close()


@router.get(
    "/patients/{patient_id}/medical-reports",
    response_model=list[MedicalReportResponse],
)
def list_medical_reports(
    patient_id: int,
    payload: dict = Depends(get_token_payload),
    db: Session = Depends(get_db),
):
    actor_type, actor = get_current_actor(payload, db)
    get_accessible_patient(patient_id, actor_type, actor, db)

    return (
        db.query(MedicalReport)
        .filter(MedicalReport.patient_id == patient_id)
        .order_by(MedicalReport.report_date.desc(), MedicalReport.id.desc())
        .all()
    )


@router.get("/medical-reports/{report_id}/download")
def download_medical_report(
    report_id: int,
    payload: dict = Depends(get_token_payload),
    db: Session = Depends(get_db),
):
    actor_type, actor = get_current_actor(payload, db)
    report = get_accessible_report(report_id, actor_type, actor, db)
    file_path = get_report_file(report)

    return FileResponse(
        path=file_path,
        filename=report.file_name,
        media_type=report.file_type,
    )


@router.put(
    "/medical-reports/{report_id}",
    response_model=MedicalReportResponse,
)
def update_medical_report(
    report_id: int,
    report_data: MedicalReportUpdate,
    payload: dict = Depends(get_token_payload),
    db: Session = Depends(get_db),
):
    actor_type, actor = get_current_actor(payload, db)
    report = get_accessible_report(report_id, actor_type, actor, db)

    updates = report_data.model_dump(exclude_unset=True)

    if not updates:
        raise HTTPException(status_code=400, detail="Provide at least one field to update")

    if any(value is None for value in updates.values()):
        raise HTTPException(status_code=422, detail="Updated fields cannot be null")

    for field, value in updates.items():
        setattr(report, field, value)

    try:
        db.commit()
        db.refresh(report)
        return report
    except Exception:
        db.rollback()
        raise


@router.delete(
    "/medical-reports/{report_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def delete_medical_report(
    report_id: int,
    payload: dict = Depends(get_token_payload),
    db: Session = Depends(get_db),
):
    actor_type, actor = get_current_actor(payload, db)
    report = get_accessible_report(report_id, actor_type, actor, db)

    file_path = get_report_file(report)

    try:
        db.delete(report)
        db.commit()

        if file_path.exists():
            os.remove(file_path)

    except Exception:
        db.rollback()
        raise

    return None
