from pydantic import BaseModel

class FeedbackSubmitRequest(BaseModel):
    comment: str

class FeedbackSubmitResponse(BaseModel):
    feedback_id: str