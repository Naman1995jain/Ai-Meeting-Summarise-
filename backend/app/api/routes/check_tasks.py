from fastapi import APIRouter, Depends, Security, HTTPException
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.database_services.db_storage import DBStorage
from app.schemas.model.schemas import CheckTaskRequest, CheckTaskResponse, CheckTaskUpdateRequest
from app.utils.jwt_verification import verify_jwt_user, security
from app.utils.responses import APIResponse, error_messages
import logging
from typing import List, Dict, Any

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/v1/check-tasks", tags=["check_tasks"])
storage = DBStorage()

@router.post("/toggle")
async def toggle_check_task(
    request: CheckTaskRequest,
    credentials: HTTPAuthorizationCredentials = Security(security),
    db: Session = Depends(get_db)
):
    """
    Toggle a check task status. Creates new record if it doesn't exist, 
    or updates existing record.
    """
    try:
        user = verify_jwt_user(credentials, db)
    except Exception:
        return APIResponse.error(error_messages.INVALID_TOKEN, 401)

    try:
        check_data = request.dict()
        result = storage.get_or_create_check_task(user.id, check_data, db)
        return APIResponse.success(data={"check_task": result}, message="Check task toggled successfully")
    except Exception as e:
        logger.error(f"Error toggling check task: {e}", exc_info=True)
        return APIResponse.error(error_messages.DATABASE_ERROR, 500)

@router.get("/list")
async def list_check_tasks(
    task_id: str = None,
    credentials: HTTPAuthorizationCredentials = Security(security),
    db: Session = Depends(get_db)
):
    """
    Get all check tasks for a user, optionally filtered by task_id
    """
    try:
        user = verify_jwt_user(credentials, db)
    except Exception:
        return APIResponse.error(error_messages.INVALID_TOKEN, 401)

    try:
        check_tasks = storage.get_check_tasks_by_user(user.id, task_id, db)
        return APIResponse.success(data={"check_tasks": check_tasks}, message="Check tasks retrieved successfully")
    except Exception as e:
        logger.error(f"Error listing check tasks: {e}", exc_info=True)
        return APIResponse.error(error_messages.DATABASE_ERROR, 500)

@router.put("/{check_task_id}")
async def update_check_task(
    check_task_id: str,
    request: CheckTaskUpdateRequest,
    credentials: HTTPAuthorizationCredentials = Security(security),
    db: Session = Depends(get_db)
):
    """
    Update the completion status of a specific check task
    """
    try:
        user = verify_jwt_user(credentials, db)
    except Exception:
        return APIResponse.error(error_messages.INVALID_TOKEN, 401)

    try:
        result = storage.update_check_task(check_task_id, user.id, request.is_completed, db)
        return APIResponse.success(data={"check_task": result}, message="Check task updated successfully")
    except ValueError as e:
        return APIResponse.error(str(e), 404)
    except Exception as e:
        logger.error(f"Error updating check task: {e}", exc_info=True)
        return APIResponse.error(error_messages.DATABASE_ERROR, 500)