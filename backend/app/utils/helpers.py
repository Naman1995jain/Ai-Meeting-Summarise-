import os
import tempfile
import logging
import shutil
import uuid
from datetime import datetime
from pathlib import Path
from fastapi import UploadFile
from typing import List, Dict, Any, Tuple, Optional
import csv
import io
from app.schemas.database.user import Task
logger = logging.getLogger(__name__)

async def save_upload_file_temp(upload_file: UploadFile) -> str:
    """
    Save an uploaded file to a temporary location
    
    Args:
        upload_file: The uploaded file
        
    Returns:
        The path to the temporary file
    """
    try:
        suffix = '.' + upload_file.filename.split('.')[-1]
        with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as temp:
            content = await upload_file.read()
            temp.write(content)
            temp_path = temp.name
        return temp_path
    except Exception as e:
        logger.error(f"Error saving upload file: {e}")
        raise

def cleanup_temp_file(file_path: str) -> None:
    """
    Remove a temporary file if it exists
    
    Args:
        file_path: Path to the file to remove
    """
    try:
        if os.path.exists(file_path):
            os.unlink(file_path)
            logger.info(f"Deleted temporary file: {file_path}")
    except Exception as e:
        logger.error(f"Error deleting temporary file {file_path}: {e}")

def convert_flat_dict_to_task_data(task_data: dict) -> dict:
    """
    Convert a flattened form dictionary into the structure expected by the storage module
    
    Args:
        task_data: The flattened form data
        
    Returns:
        A structured dictionary for storage
    """
    return {
        "text": task_data.get("originalInput", ""),
        "entities": {
            "assignee": task_data.get("assignee", ""),
            "task": task_data.get("task", ""),
            "project": task_data.get("project", ""),
            "time": task_data.get("time", "")
        },
        "gemini": {
            "title": task_data.get("title", ""),
            "summary": task_data.get("summary", ""),
            "status": task_data.get("status", ""),
            "action_items": task_data.get("actionItems", "") or task_data.get("action_items", "")
        }
    }
    
# Helper function for CSV generation
def generate_tasks_csv(tasks: List[Task]) -> str:
    """
    Generate a CSV string from a list of Task objects.
    """
    output = io.StringIO()
    fieldnames = [
        "id", "user_id", "original_input", "title", "summary", "status",
        "action_items", "project", "assignee", "tasks", "time",
        "feedback", "model", "created_at"
    ]
    writer = csv.DictWriter(output, fieldnames=fieldnames)
    writer.writeheader()
    
    for task in tasks:
        task_dict = {
            "id": task.id,
            "user_id": task.user_id,
            "original_input": task.original_input,
            "title": task.title,
            "summary": task.summary,
            "status": task.status,
            "action_items": task.action_items,
            "project": task.project,
            "assignee": task.assignee,
            "tasks": task.tasks,
            "time": task.time,
            "feedback": task.feedback,
            "model": task.model,
            "created_at": task.created_at.isoformat()
        }
        writer.writerow(task_dict)
    
    return output.getvalue()

def generate_unique_filename(original_filename: str, prefix: str = "") -> str:
    """
    Generate a unique filename with timestamp and UUID
    
    Args:
        original_filename: The original filename from upload
        prefix: Optional prefix for the filename
        
    Returns:
        A unique filename with original extension
    """
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    unique_id = str(uuid.uuid4())[:8]
    file_extension = Path(original_filename).suffix.lower()
    
    if prefix:
        return f"{prefix}_{timestamp}_{unique_id}{file_extension}"
    return f"{timestamp}_{unique_id}{file_extension}"

def save_audio_file_permanent(upload_file: UploadFile, storage_dir: Path, filename: str = None) -> Tuple[str, Optional[str]]:
    """
    Save uploaded audio file permanently to storage directory
    
    Args:
        upload_file: The uploaded file object
        storage_dir: Directory to save the file
        filename: Optional custom filename, if None will generate unique name
        
    Returns:
        Tuple of (file_path, error_message)
    """
    try:
        # Ensure storage directory exists
        storage_dir.mkdir(parents=True, exist_ok=True)
        
        # Generate filename if not provided
        if filename is None:
            filename = generate_unique_filename(upload_file.filename, "audio")
        
        file_path = storage_dir / filename
        
        # Reset file pointer to beginning
        upload_file.file.seek(0)
        
        # Save file
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(upload_file.file, buffer)
        
        logger.info(f"Audio file saved permanently to: {file_path}")
        return str(file_path), None
        
    except Exception as e:
        error_msg = f"Error saving audio file permanently: {str(e)}"
        logger.error(error_msg)
        return "", error_msg

def copy_temp_to_permanent(temp_path: str, permanent_dir: Path, original_filename: str) -> Tuple[str, Optional[str]]:
    """
    Copy a temporary file to permanent storage
    
    Args:
        temp_path: Path to temporary file
        permanent_dir: Directory for permanent storage
        original_filename: Original filename for generating permanent name
        
    Returns:
        Tuple of (permanent_file_path, error_message)
    """
    try:
        # Ensure storage directory exists
        permanent_dir.mkdir(parents=True, exist_ok=True)
        
        # Generate unique filename
        permanent_filename = generate_unique_filename(original_filename, "audio")
        permanent_path = permanent_dir / permanent_filename
        
        # Copy file
        shutil.copy2(temp_path, permanent_path)
        
        logger.info(f"File copied from {temp_path} to {permanent_path}")
        return str(permanent_path), None
        
    except Exception as e:
        error_msg = f"Error copying temp file to permanent storage: {str(e)}"
        logger.error(error_msg)
        return "", error_msg

def get_audio_file_metadata(file_path: str) -> Dict[str, Any]:
    """
    Extract metadata from audio file
    
    Args:
        file_path: Path to audio file
        
    Returns:
        Dictionary containing file metadata
    """
    try:
        file_stat = os.stat(file_path)
        file_info = Path(file_path)
        
        return {
            "filename": file_info.name,
            "file_size": file_stat.st_size,
            "file_extension": file_info.suffix.lower(),
            "created_at": datetime.fromtimestamp(file_stat.st_ctime).isoformat(),
            "modified_at": datetime.fromtimestamp(file_stat.st_mtime).isoformat(),
            "full_path": file_path
        }
    except Exception as e:
        logger.error(f"Error getting audio file metadata: {str(e)}")
        return {}