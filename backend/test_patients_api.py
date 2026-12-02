
from uuid import uuid4

from fastapi.testclient import TestClient

from app.main import app
from app.database import SessionLocal
from app.models.caregiver import Caregiver
from app.models.patient import Patient
from app.security import create_access_token


CAREGIVER_EMAIL = "aryan.test.2026@example.com"

client = TestClient(app)
db = SessionLocal()
patient_email = f"api.test.{uuid4().hex[:12]}@example.com"
patient_id = None

try:
    # Find the caregiver created during our earlier API tests.
    caregiver = (
        db.query(Caregiver)
        .filter(Caregiver.email == CAREGIVER_EMAIL)
        .first()
    )

    if caregiver is None:
        raise RuntimeError(
            f"Test caregiver not found: {CAREGIVER_EMAIL}"
        )

    token = create_access_token(str(caregiver.id))
    headers = {"Authorization": f"Bearer {token}"}

    # 1. Unauthenticated request must be rejected.
    response = client.get("/patients/")
    assert response.status_code == 401, (
        f"Expected 401, got {response.status_code}: {response.text}"
    )
    print("PASS: Unauthorized access rejected")

    # 2. Create a temporary patient.
    response = client.post(
        "/patients/",
        headers=headers,
        json={
            "name": "API Test Patient",
            "email": patient_email,
            "password": "TemporaryPass123!",
            "age": 70,
            "language": "English",
            "notes": "Temporary automated API test",
        },
    )
    assert response.status_code == 201, (
        f"Create failed: {response.status_code}: {response.text}"
    )

    patient_data = response.json()
    patient_id = patient_data["id"]

    assert patient_data["caregiver_id"] == caregiver.id
    assert "hashed_password" not in patient_data
    assert "password" not in patient_data
    print("PASS: Patient created; password not exposed")

    # 3. Duplicate patient email must be rejected.
    response = client.post(
        "/patients/",
        headers=headers,
        json={
            "name": "Duplicate Patient",
            "email": patient_email,
            "password": "TemporaryPass123!",
        },
    )
    assert response.status_code == 409, (
        f"Expected 409, got {response.status_code}: {response.text}"
    )
    print("PASS: Duplicate email rejected")

    # 4. List patients and find the new record.
    response = client.get("/patients/", headers=headers)
    assert response.status_code == 200, response.text
    assert any(p["id"] == patient_id for p in response.json())
    print("PASS: Patient list returned")

    # 5. Fetch patient details.
    response = client.get(
        f"/patients/{patient_id}",
        headers=headers,
    )
    assert response.status_code == 200, response.text
    assert response.json()["email"] == patient_email
    print("PASS: Patient details returned")

    # 6. Update patient details.
    response = client.put(
        f"/patients/{patient_id}",
        headers=headers,
        json={
            "name": "Updated API Test Patient",
            "age": 71,
        },
    )
    assert response.status_code == 200, (
        f"Update failed: {response.status_code}: {response.text}"
    )
    assert response.json()["name"] == "Updated API Test Patient"
    assert response.json()["age"] == 71
    print("PASS: Patient updated")

    # 7. Another caregiver must not access this patient.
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
                "Bearer " + create_access_token(str(other_caregiver.id))
            )
        }
        response = client.get(
            f"/patients/{patient_id}",
            headers=other_headers,
        )
        assert response.status_code == 404, (
            f"Ownership check failed: "
            f"{response.status_code}: {response.text}"
        )
        print("PASS: Cross-caregiver access blocked")
    else:
        print("SKIP: Ownership test needs a second caregiver account")

    # 8. Delete only the temporary patient created by this test.
    response = client.delete(
        f"/patients/{patient_id}",
        headers=headers,
    )
    assert response.status_code == 204, (
        f"Delete failed: {response.status_code}: {response.text}"
    )
    patient_id = None
    print("PASS: Temporary patient deleted")

    # 9. Deleted patient must no longer be available.
    # The endpoint should return 404 after deletion.
    # A fresh query confirms the record is gone.
    db.expire_all()
    deleted_patient = (
        db.query(Patient)
        .filter(Patient.email == patient_email)
        .first()
    )
    assert deleted_patient is None
    print("PASS: Deleted patient absent from database")

    print("\nPatient API tests completed successfully.")

finally:
    # Safety cleanup: remove only this test's temporary patient.
    if patient_id is not None:
        try:
            db.query(Patient).filter(
                Patient.id == patient_id,
                Patient.email == patient_email,
            ).delete(synchronize_session=False)
            db.commit()
        except Exception:
            db.rollback()

    db.close()
