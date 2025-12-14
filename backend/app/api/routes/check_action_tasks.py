from fastapi import APIRouter, Depends, Security, HTTPException
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.database_services.db_storage import DBStorage
from app.schemas.model.schemas import CheckActionTaskRequest, CheckActionTaskResponse, CheckActionTaskUpdateRequest
from app.utils.jwt_verification import verify_jwt_user, security
from app.utils.responses import APIResponse, error_messages
import logging
from typing import List, Dict, Any

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/v1/check-action-tasks", tags=["check_action_tasks"])
storage = DBStorage()

@router.post("/toggle")
async def toggle_check_action_task(
    request: CheckActionTaskRequest,
    credentials: HTTPAuthorizationCredentials = Security(security),
    db: Session = Depends(get_db)
):
    """
    Toggle a check action task status. Creates new record if it doesn't exist, 
    or updates existing record.
    """
    try:
        user = verify_jwt_user(credentials, db)
    except Exception:
        return APIResponse.error(error_messages.INVALID_TOKEN, 401)

    try:
        check_action_data = request.dict()
        result = storage.get_or_create_check_action_task(user.id, check_action_data, db)
        return APIResponse.success(data={"check_action_task": result}, message="Check action task toggled successfully")
    except Exception as e:
        logger.error(f"Error toggling check action task: {e}", exc_info=True)
        return APIResponse.error(error_messages.DATABASE_ERROR, 500)

@router.get("/list")
async def list_check_action_tasks(
    task_id: str = None,
    credentials: HTTPAuthorizationCredentials = Security(security),
    db: Session = Depends(get_db)
):
    """
    Get all check action tasks for a user, optionally filtered by task_id
    """
    try:
        user = verify_jwt_user(credentials, db)
    except Exception:
        return APIResponse.error(error_messages.INVALID_TOKEN, 401)

    try:
        check_action_tasks = storage.get_check_action_tasks_by_user(user.id, task_id, db)
        return APIResponse.success(data={"check_action_tasks": check_action_tasks}, message="Check action tasks retrieved successfully")
    except Exception as e:
        logger.error(f"Error listing check action tasks: {e}", exc_info=True)
        return APIResponse.error(error_messages.DATABASE_ERROR, 500)

@router.put("/{check_action_task_id}")
async def update_check_action_task(
    check_action_task_id: str,
    request: CheckActionTaskUpdateRequest,
    credentials: HTTPAuthorizationCredentials = Security(security),
    db: Session = Depends(get_db)
):
    """
    Update the completion status of a specific check action task
    """
    try:
        user = verify_jwt_user(credentials, db)
    except Exception:
        return APIResponse.error(error_messages.INVALID_TOKEN, 401)

    try:
        result = storage.update_check_action_task(check_action_task_id, user.id, request.is_completed, db)
        return APIResponse.success(data={"check_action_task": result}, message="Check action task updated successfully")
    except ValueError as e:
        return APIResponse.error(str(e), 404)
    except Exception as e:
        logger.error(f"Error updating check action task: {e}", exc_info=True)
        return APIResponse.error(error_messages.DATABASE_ERROR, 500)