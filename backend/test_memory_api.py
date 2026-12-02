
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.main import app
from app.database import SessionLocal
from app.models.caregiver import Caregiver
from app.models.patient import Patient
from app.models.memory import Memory
from app.security import create_access_token, hash_password


client = TestClient(app)


def run_tests():
    db: Session = SessionLocal()

    caregiver = None
    patient = None
    memory_id = None
    second_caregiver = None
    second_patient = None

    try:
        # 1. Find the existing test caregiver.
        caregiver = (
            db.query(Caregiver)
            .filter(
                Caregiver.email == "aryan.test.2026@example.com"
            )
            .first()
        )

        if caregiver is None:
            raise RuntimeError(
                "Test caregiver not found. Register a caregiver first."
            )

        token = create_access_token(str(caregiver.id))
        headers = {
            "Authorization": f"Bearer {token}"
        }

        # 2. Unauthenticated access must be rejected.
        response = client.get("/patients/1/memories")

        assert response.status_code == 401, response.text
        print("PASS: Unauthenticated memory access rejected")

        # 3. Create a temporary patient.
        patient = Patient(
            caregiver_id=caregiver.id,
            name="Memory Test Patient",
            email="memory.test.2026@example.com",
            hashed_password=hash_password("TempPass123!"),
            age=70,
            language="English",
            notes="Temporary API test record",
            is_active=1,
        )

        db.add(patient)
        db.commit()
        db.refresh(patient)

        print("PASS: Temporary patient created")

        # 4. Create a memory.
        response = client.post(
            f"/patients/{patient.id}/memories",
            headers=headers,
            json={
                "category": "preference",
                "content": "Enjoys listening to old songs",
                "source": "caregiver",
                "importance": 4,
            },
        )

        assert response.status_code == 201, response.text

        created_memory = response.json()
        memory_id = created_memory["id"]

        assert created_memory["patient_id"] == patient.id
        assert (
            created_memory["content"]
            == "Enjoys listening to old songs"
        )

        print("PASS: Memory created")

        # 5. List patient memories.
        response = client.get(
            f"/patients/{patient.id}/memories",
            headers=headers,
        )

        assert response.status_code == 200, response.text

        assert any(
            item["id"] == memory_id
            for item in response.json()
        ), "Created memory was not found in the list"

        print("PASS: Patient memories listed")

        # 6. Update the memory.
        response = client.put(
            f"/memories/{memory_id}",
            headers=headers,
            json={
                "content": "Enjoys listening to old Hindi songs",
                "importance": 5,
            },
        )

        assert response.status_code == 200, response.text

        updated_memory = response.json()

        assert (
            updated_memory["content"]
            == "Enjoys listening to old Hindi songs"
        )
        assert updated_memory["importance"] == 5

        print("PASS: Memory updated")

        # 7. Reject an empty update.
        response = client.put(
            f"/memories/{memory_id}",
            headers=headers,
            json={},
        )

        assert response.status_code == 400, response.text

        print("PASS: Empty memory update rejected")

        # 8. Create another caregiver for ownership tests.
        second_caregiver = Caregiver(
            name="Memory Other Caregiver",
            email="memory.other.2026@example.com",
            hashed_password=hash_password("OtherPass123!"),
            is_active=True,
        )

        db.add(second_caregiver)
        db.commit()
        db.refresh(second_caregiver)

        second_patient = Patient(
            caregiver_id=second_caregiver.id,
            name="Other Memory Patient",
            email="memory.other.patient.2026@example.com",
            hashed_password=hash_password("OtherPatient123!"),
            age=65,
            language="English",
            notes="Temporary ownership test",
            is_active=1,
        )

        db.add(second_patient)
        db.commit()
        db.refresh(second_patient)

        other_token = create_access_token(
            str(second_caregiver.id)
        )

        other_headers = {
            "Authorization": f"Bearer {other_token}"
        }

        # Another caregiver cannot list this patient's memories.
        response = client.get(
            f"/patients/{patient.id}/memories",
            headers=other_headers,
        )

        assert response.status_code == 404, response.text

        # Another caregiver cannot update this memory.
        response = client.put(
            f"/memories/{memory_id}",
            headers=other_headers,
            json={"content": "Unauthorized change"},
        )

        assert response.status_code == 404, response.text

        # Another caregiver cannot delete this memory.
        response = client.delete(
            f"/memories/{memory_id}",
            headers=other_headers,
        )

        assert response.status_code == 404, response.text

        print("PASS: Cross-caregiver memory access blocked")

        # 9. Delete the memory using its owning caregiver.
        response = client.delete(
            f"/memories/{memory_id}",
            headers=headers,
        )

        assert response.status_code == 204, response.text

        # Keep memory_id unchanged so we can verify deletion.
        print("PASS: Memory deleted")

        # 10. Verify the deleted memory no longer appears.
        response = client.get(
            f"/patients/{patient.id}/memories",
            headers=headers,
        )

        assert response.status_code == 200, response.text

        assert all(
            item["id"] != memory_id
            for item in response.json()
        ), "Deleted memory is still present!"

        print("PASS: Deleted memory no longer appears in the list")

        print("\nAll Memory API tests completed successfully!")

    finally:
        # Clean up only temporary test records.
        # Do not delete the existing test caregiver.
        try:
            if memory_id is not None:
                db.query(Memory).filter(
                    Memory.id == memory_id
                ).delete(synchronize_session=False)

            if patient is not None:
                db.query(Patient).filter(
                    Patient.id == patient.id
                ).delete(synchronize_session=False)

            if second_patient is not None:
                db.query(Patient).filter(
                    Patient.id == second_patient.id
                ).delete(synchronize_session=False)

            if second_caregiver is not None:
                db.query(Caregiver).filter(
                    Caregiver.id == second_caregiver.id
                ).delete(synchronize_session=False)

            db.commit()

        except Exception:
            db.rollback()
            raise

        finally:
            db.close()


if __name__ == "__main__":
    run_tests()
