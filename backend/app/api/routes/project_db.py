from fastapi import APIRouter, Depends, Security, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from sqlalchemy.sql import func
from app.core.database import get_db
from app.core.database_services.db_storage import DBStorage
from app.schemas.database.user import Task
from app.schemas.model.schemas import TaskResponse
from app.utils.jwt_verification import verify_jwt_user, security
from app.utils.responses import APIResponse, error_messages
from fastapi.security import HTTPAuthorizationCredentials
from app.utils.helpers import generate_tasks_csv
import logging
from typing import List, Dict, Any
import csv
import io
from pydantic import BaseModel, validator

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/v1/projects", tags=["db_projects"])
storage = DBStorage()

# Pydantic schemas
class ProjectResponse(BaseModel):
    id: str  # Using project name as ID Eg. if the project name is My App then the project id will be My App
    name: str

    class Config:
        from_attributes = True
        populate_by_name = True

class GetProjectTasksRequest(BaseModel):
    download_csv: bool = False

class ProjectTasksResponse(BaseModel):
    project_name: str
    tasks: List[TaskResponse]

# Helper function for CSV generation
# def generate_tasks_csv(tasks: List[Task]) -> str:
#     """
#     Generate a CSV string from a list of Task objects.
#     """
#     output = io.StringIO()
#     fieldnames = [
#         "id", "user_id", "original_input", "title", "summary", "status",
#         "action_items", "project", "assignee", "tasks", "time",
#         "feedback", "model", "created_at"
#     ]
#     writer = csv.DictWriter(output, fieldnames=fieldnames)
#     writer.writeheader()
    
#     for task in tasks:
#         task_dict = {
#             "id": task.id,
#             "user_id": task.user_id,
#             "original_input": task.original_input,
#             "title": task.title,
#             "summary": task.summary,
#             "status": task.status,
#             "action_items": task.action_items,
#             "project": task.project,
#             "assignee": task.assignee,
#             "tasks": task.tasks,
#             "time": task.time,
#             "feedback": task.feedback,
#             "model": task.model,
#             "created_at": task.created_at.isoformat()
#         }
#         writer.writerow(task_dict)
    
#     return output.getvalue()

@router.get("/", response_model=Dict[str, Any])
async def get_user_projects(
    credentials: HTTPAuthorizationCredentials = Security(security),
    db: Session = Depends(get_db)
) -> Dict[str, Any]:
    """
    Retrieve all project names for the authenticated user.
    """
    logger.info("Fetching projects for user")
    try:
        user = verify_jwt_user(credentials, db)
        logger.info(f"Authenticated user_id: {user.id}")
    except Exception as e:
        logger.error(f"JWT verification failed: {str(e)}", exc_info=True)
        return APIResponse.error(error_messages.INVALID_TOKEN, 401)

    try:
        # Query distinct project names for the user
        projects = (
            db.query(Task.project.label("name"))
            .filter(Task.user_id == user.id)
            .distinct()
            .all()
        )
        project_list = [
            ProjectResponse(id=project.name, name=project.name).dict()
            for project in projects
        ]
        logger.info(f"Retrieved {len(project_list)} projects for user_id: {user.id}")
        return APIResponse.success(
            data={"projects": project_list},
            message="Projects retrieved successfully"
        )
    except Exception as e:
        logger.error(f"Error fetching projects for user_id={user.id}: {str(e)}", exc_info=True)
        return APIResponse.error(error_messages.DATABASE_ERROR, 500)

@router.get("/{project_id}", response_model=Dict[str, Any])
async def get_project_tasks(
    project_id: str,
    request: GetProjectTasksRequest = Depends(),
    credentials: HTTPAuthorizationCredentials = Security(security),
    db: Session = Depends(get_db)
) -> Any:
    """
    Retrieve all tasks for a specific project name for the authenticated user.
    Optionally return tasks as a downloadable CSV file.
    """
    logger.info(f"Fetching tasks for project: {project_id}")
    
    # Validate project_id
    if not project_id or len(project_id) > 255:
        logger.error(f"Invalid project_id: {project_id}")
        return APIResponse.error(
            message="Project name must be non-empty and at most 255 characters",
            status_code=400
        )

    try:
        user = verify_jwt_user(credentials, db)
        logger.info(f"Authenticated user_id: {user.id}")
    except Exception as e:
        logger.error(f"JWT verification failed: {str(e)}", exc_info=True)
        return APIResponse.error(error_messages.INVALID_TOKEN, 401)

    try:
        # Check if project exists for the user
        project_exists = (
            db.query(Task)
            .filter(Task.user_id == user.id, Task.project == project_id)
            .first()
        )
        if not project_exists:
            logger.info(f"No tasks found for project: {project_id}, user_id: {user.id}")
            return APIResponse.error(
                message=f"No tasks found for project: {project_id}",
                status_code=404
            )

        # Query tasks for the user and project
        tasks = (
            db.query(Task)
            .filter(Task.user_id == user.id, Task.project == project_id)
            .all()
        )

        if request.download_csv:
            # Generate CSV and return as downloadable file
            csv_content = generate_tasks_csv(tasks)
            logger.info(f"Generated CSV for {len(tasks)} tasks in project: {project_id}")
            return StreamingResponse(
                content=iter([csv_content]),
                media_type="text/csv",
                headers={"Content-Disposition": f"attachment; filename={project_id}_tasks.csv"}
            )

        # Serialize tasks to JSON
        tasks_list = [TaskResponse.from_orm(task).dict() for task in tasks]
        response = ProjectTasksResponse(project_name=project_id, tasks=tasks_list)
        logger.info(f"Retrieved {len(tasks)} tasks for project: {project_id}, user_id: {user.id}")
        return APIResponse.success(
            data=response.dict(),
            message="Tasks retrieved successfully"
        )
    except HTTPException as he:
        # Re-raise HTTPException to ensure proper status code
        raise he
    except Exception as e:
        logger.error(f"Error fetching tasks for project={project_id}, user_id={user.id}: {str(e)}", exc_info=True)
        return APIResponse.error(error_messages.DATABASE_ERROR, 500)