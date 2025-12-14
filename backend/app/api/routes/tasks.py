from fastapi import APIRouter, HTTPException, Depends
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.database_services.db_storage import DBStorage
from app.schemas.model.schemas import TaskAddRequest, TaskResponse, TaskFeedbackUpdate, TaskFeedbackResponse
from app.utils.jwt_verification import get_current_user
from typing import List
import logging
import json

logger = logging.getLogger(__name__)
router = APIRouter()
db_storage = DBStorage()

@router.post("/add", response_model=TaskResponse)
async def add_task(
    request: TaskAddRequest,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """Add a new task to the database"""
    try:
        # Prepare task data for database
        task_data = {
            "user_id": current_user["user_id"],
            "originalInput": request.originalInput,
            "original_output": request.originalOutput if hasattr(request, "originalOutput") else None,
            "title": request.title,
            "quick_recap": request.quick_recap,
            "urgent_items": request.urgent_items if isinstance(request.urgent_items, str) else json.dumps(request.urgent_items),
            "next_steps": request.next_steps if isinstance(request.next_steps, str) else json.dumps(request.next_steps),
            "summary_sections": request.summary_sections if isinstance(request.summary_sections, str) else json.dumps(request.summary_sections),
            "key_questions": request.key_questions if isinstance(request.key_questions, str) else json.dumps(request.key_questions if request.key_questions else []),
            "project": request.project,
            "assignee": request.assignee,
            "status": request.status,
            "model": request.model,
            "feedback": request.feedback,
            "dislike_feedback": request.dislike_feedback
        }
        
        # Save to database
        task = db_storage.save_task(task_data, db)
        
        return TaskResponse(
            id=task.id,
            user_id=task.user_id,
            original_input=task.original_input,
            original_output=task.original_output,
            title=task.title,
            quick_recap=task.quick_recap,
            urgent_items=task.urgent_items,
            next_steps=task.next_steps,
            summary_sections=task.summary_sections,
            key_questions=task.key_questions if hasattr(task, 'key_questions') else "[]",
            project=task.project,
            assignee=task.assignee,
            status=task.status,
            feedback=task.feedback,
            dislike_feedback=task.dislike_feedback,
            model=task.model,
            created_at=task.created_at
        )
    except Exception as e:
        logger.error(f"Error adding task: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/list", response_model=List[TaskResponse])
async def get_tasks(
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """Get all tasks for the current user"""
    try:
        tasks = db_storage.get_tasks_by_user(current_user["user_id"], db)
        
        return [
            TaskResponse(
                id=task.id,
                user_id=task.user_id,
                original_input=task.original_input,
                original_output=task.original_output,
                title=task.title,
                quick_recap=task.quick_recap,
                urgent_items=task.urgent_items,
                next_steps=task.next_steps,
                summary_sections=task.summary_sections,
                key_questions=(task.key_questions if isinstance(task.key_questions, str) else json.dumps(task.key_questions if hasattr(task, 'key_questions') and task.key_questions is not None else [])),
                project=task.project,
                assignee=task.assignee,
                status=task.status,
                feedback=task.feedback,
                dislike_feedback=task.dislike_feedback,
                model=task.model,
                created_at=task.created_at
            )
            for task in tasks
        ]
    except Exception as e:
        logger.error(f"Error fetching tasks: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/{task_id}", response_model=TaskResponse)
async def get_task(
    task_id: str,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """Get a specific task by ID"""
    try:
        task = db_storage.get_task_by_id(task_id, current_user["user_id"], db)
        if not task:
            raise HTTPException(status_code=404, detail="Task not found")
        
        # Ensure key_questions is returned as a JSON string for frontend parsing
        return TaskResponse(
            id=task.id,
            user_id=task.user_id,
            original_input=task.original_input,
            original_output=task.original_output,
            title=task.title,
            quick_recap=task.quick_recap,
            urgent_items=task.urgent_items,
            next_steps=task.next_steps,
            summary_sections=task.summary_sections,
            key_questions=(task.key_questions if isinstance(task.key_questions, str) else json.dumps(task.key_questions if hasattr(task, 'key_questions') and task.key_questions is not None else [])),
            project=task.project,
            assignee=task.assignee,
            status=task.status,
            feedback=task.feedback,
            dislike_feedback=task.dislike_feedback,
            model=task.model,
            created_at=task.created_at
        )
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error fetching task: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=str(e))

@router.put("/{task_id}", response_model=TaskResponse)
async def update_task(
    task_id: str,
    request: TaskAddRequest,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """Update an existing task"""
    try:
        updated_data = {
            "original_input": request.originalInput,
            "original_output": request.originalOutput if hasattr(request, "originalOutput") else None,
            "title": request.title,
            "quick_recap": request.quick_recap,
            "urgent_items": request.urgent_items if isinstance(request.urgent_items, str) else json.dumps(request.urgent_items),
            "next_steps": request.next_steps if isinstance(request.next_steps, str) else json.dumps(request.next_steps),
            "summary_sections": request.summary_sections if isinstance(request.summary_sections, str) else json.dumps(request.summary_sections),
            "key_questions": request.key_questions if isinstance(request.key_questions, str) else json.dumps(request.key_questions if request.key_questions else []),
            "project": request.project,
            "assignee": request.assignee,
            "status": request.status,
            "model": request.model,
            "feedback": request.feedback,
            "dislike_feedback": request.dislike_feedback
        }
        
        task = db_storage.update_task(task_id, current_user["user_id"], updated_data, db)
        
        return TaskResponse(
            id=task.id,
            user_id=task.user_id,
            original_input=task.original_input,
            title=task.title,
            quick_recap=task.quick_recap,
            urgent_items=task.urgent_items,
            next_steps=task.next_steps,
            summary_sections=task.summary_sections,
            key_questions=(task.key_questions if isinstance(task.key_questions, str) else json.dumps(task.key_questions if hasattr(task, 'key_questions') and task.key_questions is not None else [])),
            project=task.project,
            assignee=task.assignee,
            status=task.status,
            feedback=task.feedback,
            dislike_feedback=task.dislike_feedback,
            model=task.model,
            created_at=task.created_at
        )
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        logger.error(f"Error updating task: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=str(e))

@router.delete("/{task_id}")
async def delete_task(
    task_id: str,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """Delete a task"""
    try:
        success = db_storage.delete_task(task_id, current_user["user_id"], db)
        return {"success": success, "message": "Task deleted successfully"}
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        logger.error(f"Error deleting task: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=str(e))

@router.patch("/{task_id}/feedback")
async def update_task_feedback(
    task_id: str,
    feedback: int,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """Update feedback for a task"""
    try:
        task = db_storage.update_task_feedback(task_id, current_user["user_id"], feedback, db)
        return {"success": True, "feedback": task.feedback}
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        logger.error(f"Error updating feedback: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=str(e))
@router.put("/{task_id}/feedback", response_model=TaskFeedbackResponse)
async def update_task_feedback_put(
    task_id: str,
    request: TaskFeedbackUpdate,
    db: Session = Depends(get_db),
    current_user: dict = Depends(get_current_user)
):
    """
    Update feedback for a task using PUT method.
    
    - feedback: 1 for like, 0 for dislike, null to clear feedback
    
    The task starts with null feedback value. User can:
    - Like: Set feedback to 1
    - Dislike: Set feedback to 0
    - Clear: Set feedback to null (None)
    """
    try:
        # Validate feedback value
        if request.feedback is not None and request.feedback not in [0, 1]:
            raise HTTPException(
                status_code=400, 
                detail="Feedback must be 1 (like), 0 for dislike, or null (clear)"
            )
        
        # Update the task feedback
        task = db_storage.update_task_feedback(
            task_id, 
            current_user["user_id"], 
            request.feedback if request.feedback is not None else None, 
            db,
            dislike_feedback=request.dislike_feedback
        )
        
        # Determine message based on feedback value
        if request.feedback == 1:
            message = "Task liked successfully"
        elif request.feedback == 0:
            if request.dislike_feedback:
                message = "Task disliked with feedback submitted successfully"
            else:
                message = "Task disliked successfully"
        else:
            message = "Task feedback cleared successfully"
        
        return TaskFeedbackResponse(
            success=True,
            task_id=task.id,
            feedback=task.feedback,
            dislike_feedback=task.dislike_feedback,
            message=message
        )
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error updating feedback: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=str(e))
