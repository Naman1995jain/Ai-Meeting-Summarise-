from fastapi import APIRouter, HTTPException, Response
from fastapi.responses import FileResponse
from app.schemas.model.schemas import ProjectsList, ProjectExcerpt
from app.core.storage import DataStorage
import logging

logger = logging.getLogger(__name__)
router = APIRouter()

storage = DataStorage()

@router.get("/", response_model=ProjectsList)
async def list_projects():
    """Return list of all projects"""
    projects, error = storage.get_all_projects()
    if error:
        logger.error(f"Error fetching projects: {error}")
        raise HTTPException(status_code=500, detail=error)
    return ProjectsList(projects=projects)

@router.get("/{project}/excerpt", response_model=ProjectExcerpt)
async def project_excerpt(project: str, limit: int = 5):
    """Return first few tasks of a project"""
    excerpt, error = storage.get_project_excerpt(project, limit)
    return ProjectExcerpt(excerpt=excerpt, error=error)

@router.get("/{project}/download")
async def download_project(project: str):
    """Download the CSV for a project"""
    csv_path = storage.data_dir / (storage.sanitize_project_name(project) + ".csv")
    if not csv_path.exists():
        raise HTTPException(status_code=404, detail="Project not found")
    return FileResponse(path=csv_path, media_type="text/csv", filename=csv_path.name)
