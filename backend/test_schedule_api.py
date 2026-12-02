
from uuid import uuid4

from fastapi.testclient import TestClient

from app.main import app
from app.database import SessionLocal
from app.models.caregiver import Caregiver
from app.models.patient import Patient
from app.models.schedule import Schedule
from app.security import create_access_token


CAREGIVER_EMAIL = "aryan.test.2026@example.com"

client = TestClient(app)
db = SessionLocal()

suffix = uuid4().hex[:12]
patient_email = f"schedule.test.{suffix}@example.com"
patient_id = None
schedule_id = None

try:
    caregiver = (
        db.query(Caregiver)
        .filter(Caregiver.email == CAREGIVER_EMAIL)
        .first()
    )

    if caregiver is None:
        raise RuntimeError("Test caregiver not found")

    headers = {
        "Authorization": f"Bearer {create_access_token(str(caregiver.id))}"
    }

    # 1. Unauthenticated schedule access must be rejected.
    response = client.get("/patients/1/schedule")
    assert response.status_code == 401, (
        f"Expected 401, got {response.status_code}: {response.text}"
    )
    print("PASS: Unauthenticated schedule access rejected")

    # 2. Create a temporary patient.
    response = client.post(
        "/patients/",
        headers=headers,
        json={
            "name": "Schedule API Test Patient",
            "email": patient_email,
            "password": "TemporaryPass123!",
            "age": 70,
            "language": "English",
            "notes": "Temporary schedule API test",
        },
    )
    assert response.status_code == 201, (
        f"Patient creation failed: {response.status_code}: {response.text}"
    )
    patient_id = response.json()["id"]
    print("PASS: Temporary patient created")

    # 3. Create a schedule activity.
    response = client.post(
        f"/patients/{patient_id}/schedule",
        headers=headers,
        json={
            "title": "Morning Walk",
            "description": "Walk with caregiver",
            "activity_date": "2026-11-01",
            "activity_time": "08:00:00",
            "activity_type": "Exercise",
            "completed": False,
        },
    )
    assert response.status_code == 201, (
        f"Schedule creation failed: {response.status_code}: {response.text}"
    )

    schedule = response.json()
    schedule_id = schedule["id"]
    assert schedule["patient_id"] == patient_id
    assert schedule["completed"] is False
    print("PASS: Schedule activity created")

    # 4. List the patient's schedule.
    response = client.get(
        f"/patients/{patient_id}/schedule",
        headers=headers,
    )
    assert response.status_code == 200, response.text
    assert any(item["id"] == schedule_id for item in response.json())
    print("PASS: Patient schedule listed")

    # 5. Update activity and mark it completed.
    response = client.put(
        f"/schedule/{schedule_id}",
        headers=headers,
        json={
            "title": "Morning Walk Completed",
            "completed": True,
        },
    )
    assert response.status_code == 200, (
        f"Update failed: {response.status_code}: {response.text}"
    )
    assert response.json()["completed"] is True
    assert response.json()["title"] == "Morning Walk Completed"
    print("PASS: Schedule updated and marked completed")

    # 6. Verify another caregiver cannot access this patient's schedule.
    other_caregiver = (
        db.query(Caregiver)
        .filter(
            Caregiver.id != caregiver.id,
            Caregiver.is_active.is_(True),
        )
        .first()
    )

    if other_caregiver is not None:
        other_headers = {
            "Authorization": (
                f"Bearer {create_access_token(str(other_caregiver.id))}"
            )
        }
        response = client.get(
            f"/patients/{patient_id}/schedule",
            headers=other_headers,
        )
        assert response.status_code == 404, (
            f"Ownership check failed: {response.status_code}: {response.text}"
        )
        print("PASS: Cross-caregiver schedule access blocked")
    else:
        print("SKIP: Ownership test requires a second caregiver")

    # 7. Delete the temporary schedule activity.
    response = client.delete(
        f"/schedule/{schedule_id}",
        headers=headers,
    )
    assert response.status_code == 204, (
        f"Schedule deletion failed: {response.status_code}: {response.text}"
    )
    schedule_id = None
    print("PASS: Temporary schedule deleted")

    print("\nSchedule API tests completed successfully.")

finally:
    # Remove only the temporary records created by this test.
    try:
        if schedule_id is not None:
            db.query(Schedule).filter(
                Schedule.id == schedule_id,
                Schedule.patient_id == patient_id,
            ).delete(synchronize_session=False)

        if patient_id is not None:
            db.query(Patient).filter(
                Patient.id == patient_id,
                Patient.email == patient_email,
            ).delete(synchronize_session=False)

        db.commit()
    except Exception:
        db.rollback()
    finally:
        db.close()
