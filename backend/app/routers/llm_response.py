
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from typing import Optional, List, Dict

from AI_ML.llm_response.model import generate_response

router = APIRouter(
    prefix="/llm-response",
    tags=["LLM Response"]
)


class LLMRequest(BaseModel):
    user_message: str = Field(..., min_length=1)
    emotion: str = "neutral"
    language: str = "auto"
    conversation_history: Optional[List[Dict[str, str]]] = None


@router.post("/generate")
def generate_llm_response(request: LLMRequest):

    try:
        result = generate_response(
            user_message=request.user_message,
            emotion=request.emotion,
            language=request.language,
            conversation_history=request.conversation_history
        )

        return {
            "status": "success",
            "data": result
        }

    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
