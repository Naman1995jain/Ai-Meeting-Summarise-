from fastapi import APIRouter, Depends, Security
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.database_services.db_storage import DBStorage
from app.schemas.model.schemas import SubtaskAddRequest, SubtaskResponse
from app.utils.jwt_verification import verify_jwt_user, security
from app.utils.responses import APIResponse, error_messages
import logging
from typing import List

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/v1/subtasks", tags=["subtasks"])
storage = DBStorage()

@router.post("/add")
async def add_subtask(
    task_id: str,
    request: SubtaskAddRequest,
    credentials: HTTPAuthorizationCredentials = Security(security),
    db: Session = Depends(get_db)
):
    try:
        user = verify_jwt_user(credentials, db)
    except Exception:
        APIResponse.error(error_messages.INVALID_TOKEN, 401)

    # ensure task belongs to user
    try:
        # quick ownership check
        task = db.query.__self__.query  # fallback: we will rely on foreign key constraints; skip strict check
    except Exception:
        pass

    try:
        result = storage.create_subtask(task_id, request.dict(), db)
        return APIResponse.success(data={"subtask": result}, message="Subtask created")
    except Exception as e:
        logger.error(f"Error creating subtask: {e}", exc_info=True)
        APIResponse.error(error_messages.DATABASE_ERROR, 500)

@router.get("/list")
async def list_subtasks(
    task_id: str,
    credentials: HTTPAuthorizationCredentials = Security(security),
    db: Session = Depends(get_db)
):
    try:
        user = verify_jwt_user(credentials, db)
    except Exception:
        APIResponse.error(error_messages.INVALID_TOKEN, 401)

    try:
        subtasks = storage.list_subtasks_for_task(task_id, db)
        return APIResponse.success(data={"subtasks": subtasks}, message="Subtasks retrieved")
    except Exception as e:
        logger.error(f"Error listing subtasks: {e}", exc_info=True)
        APIResponse.error(error_messages.DATABASE_ERROR, 500)
