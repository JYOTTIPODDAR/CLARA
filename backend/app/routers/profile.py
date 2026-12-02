
from fastapi import APIRouter, Depends

from app.dependencies import get_current_caregiver
from app.models.caregiver import Caregiver
from app.schemas.caregiver import CaregiverResponse


router = APIRouter(prefix="/caregiver", tags=["Caregiver Profile"])


@router.get("/me", response_model=CaregiverResponse)
def get_my_profile(
    current_caregiver: Caregiver = Depends(get_current_caregiver),
):
    return current_caregiver
