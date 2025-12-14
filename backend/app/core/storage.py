import csv
import logging
import re
import time
from pathlib import Path
from app.config import Settings

logger = logging.getLogger(__name__)

class DataStorage:
    """Manages CSV file storage for task data"""
    
    def __init__(self):
        self.settings = Settings()
        self.data_dir = self.settings.DATA_DIR
        self.data_dir.mkdir(exist_ok=True)
        
    def sanitize_project_name(self, project_name):
        """Sanitize project name for use as filename"""
        return re.sub(r'[^\w\s-]', '', project_name).strip().replace(' ', '_')
        
    def save_to_csv(self, task_data):
        """Save task data to a project-specific CSV file"""
        logger.info(f"Adding new task to CSV: {task_data}")
        
        project_name = task_data.get("project", "Unspecified")
        sanitized_project = self.sanitize_project_name(project_name)
        csv_path = self.data_dir / f"{sanitized_project}.csv"
        
        file_exists = csv_path.exists()
        
        fieldnames = [
            "id", "timestamp", "tasks", "assignee", "status", "time", 
            "title", "summary", "action_items", "project", "original_input", "model", "feedback",
            "audio_file_path", "audio_filename", "audio_file_size", "audio_created_at"
        ]
        
        data_row = {
            "id": task_data.get("id", str(int(time.time()))),
            "timestamp": time.strftime("%Y-%m-%d %H:%M:%S"),
            "tasks": task_data.get("tasks", ""),
            "assignee": task_data.get("assignee", ""),
            "status": task_data.get("status", ""),
            "time": task_data.get("time", ""),
            "title": task_data.get("title", ""),
            "summary": task_data.get("summary", ""),
            "action_items": task_data.get("action_items", ""),
            "project": project_name,
            "original_input": task_data.get("original_input", ""),
            "model": task_data.get("model", ""),
            "feedback": task_data.get("feedback", 0),  # Default to 0 for consistency
            "audio_file_path": task_data.get("audio_file_path", ""),
            "audio_filename": task_data.get("audio_metadata", {}).get("filename", ""),
            "audio_file_size": task_data.get("audio_metadata", {}).get("file_size", ""),
            "audio_created_at": task_data.get("audio_metadata", {}).get("created_at", "")
        }
        
        try:
            with open(csv_path, mode='a', newline='', encoding='utf-8') as file:
                writer = csv.DictWriter(file, fieldnames=fieldnames)
                if not file_exists:
                    writer.writeheader()
                writer.writerow(data_row)
            logger.info(f"Successfully saved task data to {csv_path}")
            return True
        except Exception as e:
            logger.error(f"Error saving to CSV: {str(e)}")
            return False

    def get_all_projects(self):
        """Get a list of all projects from CSV files"""
        try:
            projects = []
            for file in self.data_dir.glob("*.csv"):
                project_name = file.stem.replace('_', ' ')
                projects.append({
                    "name": project_name,
                    "value": project_name
                })
            if not projects:
                logger.info("No projects found in data directory")
            return projects, None
        except Exception as e:
            logger.error(f"Error fetching projects: {str(e)}")
            return [], f"Error fetching projects: {str(e)}"

    def get_project_excerpt(self, project, limit=5):
        """Get first few rows of a project CSV"""
        try:
            sanitized_project = self.sanitize_project_name(project)
            csv_path = self.data_dir / f"{sanitized_project}.csv"
            
            if not csv_path.exists():
                return [], "Project not found"
                
            with open(csv_path, mode='r', encoding='utf-8') as file:
                reader = csv.DictReader(file)
                rows = [row for row in reader][:limit]
                
            return rows, None
        except Exception as e:
            logger.error(f"Error getting project excerpt: {str(e)}")
            return [], str(e)
    
    def get_project_audio_files(self, project):
        """Get list of audio files associated with a project"""
        try:
            sanitized_project = self.sanitize_project_name(project)
            csv_path = self.data_dir / f"{sanitized_project}.csv"
            
            if not csv_path.exists():
                return [], "Project not found"
            
            audio_files = []
            with open(csv_path, mode='r', encoding='utf-8') as file:
                reader = csv.DictReader(file)
                for row in reader:
                    if row.get('audio_file_path'):
                        audio_files.append({
                            "task_id": row.get('id'),
                            "audio_file_path": row.get('audio_file_path'),
                            "audio_filename": row.get('audio_filename'),
                            "audio_file_size": row.get('audio_file_size'),
                            "audio_created_at": row.get('audio_created_at'),
                            "task_title": row.get('title'),
                            "timestamp": row.get('timestamp')
                        })
            
            return audio_files, None
            
        except Exception as e:
            logger.error(f"Error getting project audio files: {str(e)}")
            return [], str(e)
    
    def cleanup_orphaned_audio_files(self):
        """Remove audio files that are no longer referenced in any CSV"""
        try:
            # Get all audio file paths from all CSV files
            referenced_files = set()
            
            for csv_file in self.data_dir.glob("*.csv"):
                try:
                    with open(csv_file, mode='r', encoding='utf-8') as file:
                        reader = csv.DictReader(file)
                        for row in reader:
                            audio_path = row.get('audio_file_path')
                            if audio_path:
                                referenced_files.add(audio_path)
                except Exception as e:
                    logger.warning(f"Error reading {csv_file}: {e}")
            
            # Check audio directories for orphaned files
            audio_dir = self.data_dir / "audio"
            orphaned_files = []
            
            if audio_dir.exists():
                for audio_file in audio_dir.rglob("*.*"):
                    if audio_file.is_file() and str(audio_file) not in referenced_files:
                        orphaned_files.append(str(audio_file))
            
            return orphaned_files, None
            
        except Exception as e:
            logger.error(f"Error checking for orphaned audio files: {str(e)}")
            return [], str(e)