from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any
from datetime import datetime

# Audio and Task analysis models
class LogEntryWithSave(BaseModel):
    text: str
    save_to_file: bool = True


# New Task Schema Models based on summary.py structure
class NextStepItem(BaseModel):
    """Single action item in next_steps array"""
    action: str

class SummarySection(BaseModel):
    """Single section in summary_sections array"""
    section_title: str
    status: str  # "In Progress", "Client Approvals", "Blocked", "Complete", "On Hold", "Needs Clarification", "Backlog"
    content: str

class MeetingSummary(BaseModel):
    """The complete meeting summary structure"""
    quick_recap: str
    urgent_items: List[str]
    next_steps: List[NextStepItem]
    summary_sections: List[SummarySection]
    key_questions: Optional[List[str]] = []  # Array of follow-up questions

class TaskAnalysisResponse(BaseModel):
    """Response from AI service with analyzed task data"""
    original_input: str
    title: str
    meeting_summary: MeetingSummary
    # Raw model output (may be dict/list or string). Allow any so services can return structured JSON.
    original_output: Optional[Any] = None
    project: Optional[str] = "Unspecified"
    assignee: Optional[str] = "Unassigned"
    status: Optional[str] = "In Progress"
    model: str


# Request model for adding a task
default_time = datetime.utcnow()
class TaskAddRequest(BaseModel):
    originalInput: str
    title: str
    # Full raw JSON output returned by the model (stringified JSON or raw dict)
    originalOutput: Optional[Any] = None
    quick_recap: str
    urgent_items: Optional[Any] = None  # can be list or JSON string
    next_steps: Optional[Any] = None  # can be list of objects or JSON string
    summary_sections: Optional[Any] = None  # can be list of objects or JSON string
    key_questions: Optional[Any] = None  # can be list or JSON string
    project: str = "Unspecified"
    assignee: str = "Unassigned"
    status: str = "In Progress"
    model: str
    feedback: Optional[int] = None
    dislike_feedback: Optional[str] = None


# Request model for retrieving tasks (with optional pagination)
class GetTaskRequest(BaseModel):
    skip: Optional[int] = Field(0, ge=0)
    limit: Optional[int] = Field(100, ge=1)


# Response model for individual task entries
class TaskResponse(BaseModel):
    id: str
    user_id: str
    originalInput: str = Field(..., alias="original_input")
    original_output: Optional[str] = Field(None, alias="original_output")
    title: str
    quick_recap: str
    urgent_items: str  # JSON string
    next_steps: str  # JSON string
    summary_sections: str  # JSON string
    key_questions: Optional[str] = "[]"  # JSON string
    project: str
    assignee: str
    status: str
    feedback: Optional[int]
    dislike_feedback: Optional[str]
    model: str
    created_at: datetime

    class Config:
        from_attributes = True
        populate_by_name = True

# Project models
class Project(BaseModel):
    name: str
    value: str

class ProjectsList(BaseModel):
    projects: List[Project]

class ProjectExcerpt(BaseModel):
    excerpt: List[Dict[str, Any]]
    error: Optional[str] = None

# Feedback update model
class TaskFeedbackUpdate(BaseModel):
    feedback: Optional[int] = Field(None, description="1 for like, 0 for dislike, null to clear feedback")
    dislike_feedback: Optional[str] = Field(None, description="Optional feedback text when disliking")

class TaskFeedbackResponse(BaseModel):
    success: bool
    task_id: str
    feedback: Optional[int]
    dislike_feedback: Optional[str]
    message: str

# Summarization models (kept for backward compatibility)
class MeetingInput(BaseModel):
    conversation: str

class AudioSummary(BaseModel):
    transcription: str
    summary: str
