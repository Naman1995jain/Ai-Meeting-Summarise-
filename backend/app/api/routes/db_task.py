from fastapi import APIRouter, HTTPException, Security, Depends
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.core.database_services.db_storage import DBStorage
from app.core.subscription_service import SubscriptionService
from app.schemas.model.schemas import TaskAddRequest, GetTaskRequest, TaskResponse
from app.utils.jwt_verification import verify_jwt_user, security
from app.utils.responses import APIResponse, error_messages
import logging
from typing import List, Dict, Any

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/v1/tasks", tags=["db_tasks"])
storage = DBStorage()


@router.post("/add")
async def add_db_task(
    request: TaskAddRequest,
    credentials: HTTPAuthorizationCredentials = Security(security),
    db: Session = Depends(get_db)
) -> Dict[str, Any]:
    """
    Add a new task to the database (requires JWT authentication).
    Checks subscription and daily limits before allowing task creation.
    """
    logger.info("Adding new task to database")
    try:
        user = verify_jwt_user(credentials, db)
    except Exception:
        error_messages.error(error_messages.INVALID_TOKEN, 401)

    logger.info(f"Authenticated user_id: {user.id}")
    
    # Check if user can create a task
    try:
        limit_check = SubscriptionService.can_user_create_task(user, db)
        
        if not limit_check["can_create"]:
            logger.warning(f"User {user.id} cannot create task: {limit_check['reason']}")
            
            # Return specific error with subscription info
            error_data = {
                "reason": limit_check["reason"],
                "current_count": limit_check["current_count"],
                "daily_limit": limit_check["daily_limit"],
                "subscription_link": limit_check["subscription_link"]
            }
            
            if limit_check["reason"] == "daily_limit_reached":
                return APIResponse.error(
                    message=f"Daily task limit of {limit_check['daily_limit']} reached. Subscribe for unlimited tasks.",
                    status_code=429,
                    data=error_data
                )
            else:
                return APIResponse.error(
                    message="Unable to create task due to subscription limits.",
                    status_code=429,
                    data=error_data
                )
    except Exception as e:
        logger.error(f"Error checking task limits for user_id={user.id}: {e}")
        # Continue with task creation if limit check fails
        pass

    task_data = request.dict()
    task_data["user_id"] = user.id

    try:
        created_task = storage.save_task(task_data, db)
        
        # Increment daily task count for non-subscribers
        has_active_subscription = SubscriptionService.check_user_subscription_status(user)
        if not has_active_subscription:
            SubscriptionService.increment_user_daily_task_count(user.id, db)
        
        logger.info(f"Task added successfully for user_id={user.id}")
        
        # Convert task to response format
        task_response = TaskResponse.from_orm(created_task).dict()
        return APIResponse.success(data={"task": task_response}, message="Task added successfully")
    except Exception as e:
        logger.error(f"Error adding task for user_id={user.id}: {e}", exc_info=True)
        return APIResponse.error(error_messages.DATABASE_ERROR, 500)


@router.get("/")
async def get_db_task(
    request: GetTaskRequest = Depends(),
    credentials: HTTPAuthorizationCredentials = Security(security),
    db: Session = Depends(get_db)
) -> Dict[str, Any]:
    logger.info("Fetching tasks from database")
    try:
        user = verify_jwt_user(credentials, db)
    except Exception:
        APIResponse.error(error_messages.INVALID_TOKEN, 401)

    logger.info(f"Authenticated user_id: {user.id}")
    try:
        tasks = storage.get_tasks_by_user(user.id, db)
        logger.info(f"Raw tasks retrieved: {[task.__dict__ for task in tasks]}")
        tasks_list = [TaskResponse.from_orm(task).dict() for task in tasks]
        return APIResponse.success(data={"tasks": tasks_list}, message="Tasks retrieved successfully")
    except Exception as e:
        logger.error(f"Error fetching tasks for user_id={user.id}: {e}", exc_info=True)
        APIResponse.error(error_messages.DATABASE_ERROR, 500)

@router.put("/{task_id}")
async def update_db_task(
    task_id: str,
    request: TaskAddRequest,
    credentials: HTTPAuthorizationCredentials = Security(security),
    db: Session = Depends(get_db)
) -> Dict[str, Any]:
    """
    Update an existing task and automatically sync check_task entries for new items.
    """
    logger.info(f"Updating task {task_id}")
    try:
        user = verify_jwt_user(credentials, db)
    except Exception:
        return APIResponse.error(error_messages.INVALID_TOKEN, 401)

    logger.info(f"Authenticated user_id: {user.id}")
    
    # Prepare the updated data
    updated_data = {
        "original_input": request.originalInput,
        "title": request.title,
        "summary": request.summary,
        "status": request.status,
        "action_items": request.actionItems,
        "project": request.project,
        "assignee": request.assignee,
        "tasks": request.tasks,
        "time": str(request.time),
        "model": request.model,
        "feedback": request.feedback or 0
    }

    try:
        success = storage.update_task_and_sync_check_tasks(task_id, user.id, updated_data, db)
        if not success:
            return APIResponse.error(error_messages.DATABASE_ERROR, 500)
        logger.info(f"Task {task_id} updated successfully for user_id={user.id}")
        return APIResponse.success(message="Task updated successfully")
    except ValueError as e:
        logger.error(f"Task not found: {e}")
        return APIResponse.error("Task not found", 404)
    except Exception as e:
        logger.error(f"Error updating task {task_id} for user_id={user.id}: {e}", exc_info=True)
        return APIResponse.error(error_messages.INTERNAL_ERROR, 500)
    