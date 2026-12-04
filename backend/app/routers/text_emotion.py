
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from starlette.concurrency import run_in_threadpool

from AI_ML.text_emotion.model import predict_emotion

router = APIRouter(
    prefix="/text-emotion",
    tags=["Text Emotion Recognition"]
)


class TextEmotionRequest(BaseModel):
    text: str


@router.get("/health")
def health():
    return {
        "status": "Text Emotion API is running"
    }


@router.post("/predict")
async def predict_text_emotion(request: TextEmotionRequest):

    if not request.text.strip():
        raise HTTPException(
            status_code=400,
            detail="Text cannot be empty"
        )

    try:
        result = await run_in_threadpool(
            predict_emotion,
            request.text
        )

        return {
            "success": True,
            "result": result
        }

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=str(e)
        )
