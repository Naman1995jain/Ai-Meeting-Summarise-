from fastapi import APIRouter, Depends, Security, HTTPException, Query
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.database_services.db_storage import DBStorage
from app.schemas.model.schemas import ActionItemAddRequest, ActionItemResponse
from app.utils.jwt_verification import verify_jwt_user, security
from app.utils.responses import APIResponse, error_messages
import logging
from typing import List, Dict, Any

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/v1/action-items", tags=["action_items"])
storage = DBStorage()

@router.post("/add")
async def add_action_item(
    task_id: str = Query(..., description="Task ID to add action item to"),
    request: ActionItemAddRequest = ...,
    credentials: HTTPAuthorizationCredentials = Security(security),
    db: Session = Depends(get_db)
):
    """Add a new action item to a task"""
    try:
        user = verify_jwt_user(credentials, db)
    except Exception:
        return APIResponse.error(error_messages.INVALID_TOKEN, 401)

    try:
        action_item_data = request.dict()
        result = storage.create_action_item(task_id, action_item_data, db)
        return APIResponse.success(data={"action_item": result}, message="Action item added successfully")
    except Exception as e:
        logger.error(f"Error adding action item: {e}", exc_info=True)
        return APIResponse.error(error_messages.DATABASE_ERROR, 500)

@router.get("/list")
async def list_action_items(
    task_id: str = Query(..., description="Task ID to list action items for"),
    credentials: HTTPAuthorizationCredentials = Security(security),
    db: Session = Depends(get_db)
):
    """List all action items for a task"""
    try:
        user = verify_jwt_user(credentials, db)
    except Exception:
        return APIResponse.error(error_messages.INVALID_TOKEN, 401)

    try:
        action_items = storage.list_action_items_for_task(task_id, db)
        return APIResponse.success(data={"action_items": action_items}, message="Action items retrieved successfully")
    except Exception as e:
        logger.error(f"Error listing action items: {e}", exc_info=True)
        return APIResponse.error(error_messages.DATABASE_ERROR, 500)