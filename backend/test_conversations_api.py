
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.main import app
from app.database import SessionLocal
from app.models.caregiver import Caregiver
from app.models.patient import Patient
from app.models.conversation import Conversation
from app.security import create_access_token, hash_password


client = TestClient(app)


def run_tests():
    db: Session = SessionLocal()

    patient = None
    second_patient = None
    second_caregiver = None
    conversation_id = None
    second_conversation_id = None

    try:
        # Find the existing test caregiver.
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

        headers = {
            "Authorization": (
                f"Bearer {create_access_token(str(caregiver.id))}"
            )
        }

        # 1. Unauthenticated access must be rejected.
        response = client.get("/patients/1/conversations")
        assert response.status_code == 401, response.text
        print("PASS: Unauthenticated conversation access rejected")

        # 2. Create a temporary patient.
        patient = Patient(
            caregiver_id=caregiver.id,
            name="Conversation Test Patient",
            email="conversation.test.2026@example.com",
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

        # 3. Create a patient conversation.
        response = client.post(
            f"/patients/{patient.id}/conversations",
            headers=headers,
            json={
                "role": "user",
                "content": "Hello CLARA",
                "session_id": "test-session-001",
            },
        )

        assert response.status_code == 201, response.text

        created = response.json()
        conversation_id = created["id"]

        assert created["patient_id"] == patient.id
        assert created["role"] == "user"
        assert created["content"] == "Hello CLARA"
        assert created["session_id"] == "test-session-001"

        print("PASS: Conversation created")

        # 4. Create a second message in the same session.
        response = client.post(
            f"/patients/{patient.id}/conversations",
            headers=headers,
            json={
                "role": "assistant",
                "content": "Hello! How can I help you today?",
                "session_id": "test-session-001",
            },
        )

        assert response.status_code == 201, response.text

        second_conversation_id = response.json()["id"]

        print("PASS: Second conversation message created")

        # 5. Retrieve the conversation history.
        response = client.get(
            f"/patients/{patient.id}/conversations",
            headers=headers,
        )

        assert response.status_code == 200, response.text

        history = response.json()

        assert any(
            item["id"] == conversation_id
            for item in history
        )

        assert any(
            item["id"] == second_conversation_id
            for item in history
        )

        print("PASS: Conversation history retrieved")

        # 6. Filter by session ID.
        response = client.get(
            f"/patients/{patient.id}/conversations",
            headers=headers,
            params={"session_id": "test-session-001"},
        )

        assert response.status_code == 200, response.text
        assert len(response.json()) == 2

        print("PASS: Session filtering works")

        # 7. Verify pagination.
        response = client.get(
            f"/patients/{patient.id}/conversations",
            headers=headers,
            params={"limit": 1, "offset": 0},
        )

        assert response.status_code == 200, response.text
        assert len(response.json()) == 1

        print("PASS: Conversation pagination works")

        # 8. Create another caregiver and patient.
        second_caregiver = Caregiver(
            name="Conversation Other Caregiver",
            email="conversation.other.2026@example.com",
            hashed_password=hash_password("OtherPass123!"),
            is_active=True,
        )

        db.add(second_caregiver)
        db.commit()
        db.refresh(second_caregiver)

        second_patient = Patient(
            caregiver_id=second_caregiver.id,
            name="Other Conversation Patient",
            email="conversation.other.patient.2026@example.com",
            hashed_password=hash_password("OtherPatient123!"),
            age=65,
            language="English",
            notes="Temporary ownership test",
            is_active=1,
        )

        db.add(second_patient)
        db.commit()
        db.refresh(second_patient)

        other_headers = {
            "Authorization": (
                f"Bearer {create_access_token(str(second_caregiver.id))}"
            )
        }

        # 9. Other caregiver cannot access patient history.
        response = client.get(
            f"/patients/{patient.id}/conversations",
            headers=other_headers,
        )

        assert response.status_code == 404, response.text

        # Other caregiver cannot delete this conversation.
        response = client.delete(
            f"/conversations/{conversation_id}",
            headers=other_headers,
        )

        assert response.status_code == 404, response.text

        print("PASS: Cross-caregiver conversation access blocked")

        # 10. Delete the conversation as its owning caregiver.
        response = client.delete(
            f"/conversations/{conversation_id}",
            headers=headers,
        )

        assert response.status_code == 204, response.text
        print("PASS: Conversation deleted")

        # 11. Verify the deleted conversation is absent.
        response = client.get(
            f"/patients/{patient.id}/conversations",
            headers=headers,
        )

        assert response.status_code == 200, response.text

        assert all(
            item["id"] != conversation_id
            for item in response.json()
        ), "Deleted conversation is still present!"

        print("PASS: Deleted conversation no longer appears")

        print("\nAll Conversation API tests completed successfully!")

    finally:
        # Delete only temporary test records.
        try:
            if patient is not None:
                db.query(Conversation).filter(
                    Conversation.patient_id == patient.id
                ).delete(synchronize_session=False)

            if second_patient is not None:
                db.query(Conversation).filter(
                    Conversation.patient_id == second_patient.id
                ).delete(synchronize_session=False)

            if conversation_id is not None:
                db.query(Conversation).filter(
                    Conversation.id == conversation_id
                ).delete(synchronize_session=False)

            if second_conversation_id is not None:
                db.query(Conversation).filter(
                    Conversation.id == second_conversation_id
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
