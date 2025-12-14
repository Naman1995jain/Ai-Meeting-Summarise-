import logging
import uuid
import json
from sqlalchemy.orm import Session
from app.schemas.database.user import Task
from typing import List

logger = logging.getLogger(__name__)

class DBStorage:
    """Manages database storage for task data with new simplified schema"""
    
    def save_task(self, task_data: dict, db: Session) -> Task:
        """
        Save task data to the tasks table with new schema structure.
        Returns the created task object.
        """
        logger.info(f"Saving task to database: {task_data}")
        
        try:
            # Convert lists/dicts to JSON strings for storage
            urgent_items = task_data.get("urgent_items", [])
            next_steps = task_data.get("next_steps", [])
            summary_sections = task_data.get("summary_sections", [])
            key_questions = task_data.get("key_questions", [])
            # Original output can be provided as 'original_output' (snake) or 'originalOutput' (camel)
            orig_out_raw = task_data.get("original_output", task_data.get("originalOutput", None))

            # Ensure they are JSON strings
            if isinstance(urgent_items, list):
                urgent_items = json.dumps(urgent_items)
            if isinstance(next_steps, list):
                next_steps = json.dumps(next_steps)
            if isinstance(summary_sections, list):
                summary_sections = json.dumps(summary_sections)
            if isinstance(key_questions, list):
                key_questions = json.dumps(key_questions)
            # Normalize and possibly inject title into original_output so the saved JSON contains the title field
            original_output = None
            parsed_out = None
            if isinstance(orig_out_raw, dict):
                parsed_out = orig_out_raw
            elif isinstance(orig_out_raw, str) and orig_out_raw.strip():
                try:
                    parsed_out = json.loads(orig_out_raw)
                except Exception:
                    parsed_out = None

            # Determine title preference: prefer model-provided title in parsed_out, then client title, then meeting_summary quick_recap
            provided_title = None
            if parsed_out and isinstance(parsed_out, dict) and parsed_out.get("title"):
                provided_title = parsed_out.get("title")
            if not provided_title:
                provided_title = task_data.get("title") or None
            if not provided_title:
                meeting_summary = task_data.get("meeting_summary")
                if isinstance(meeting_summary, str):
                    try:
                        meeting_summary = json.loads(meeting_summary)
                    except Exception:
                        meeting_summary = None
                if isinstance(meeting_summary, dict):
                    provided_title = meeting_summary.get("title") or (meeting_summary.get("quick_recap")[:200] if meeting_summary.get("quick_recap") else None)

            # Ensure parsed_out contains the title so original_output saved will include it
            if parsed_out and isinstance(parsed_out, dict):
                if provided_title:
                    parsed_out["title"] = provided_title
                try:
                    original_output = json.dumps(parsed_out)
                except Exception:
                    original_output = str(parsed_out)
            else:
                # If we don't have parsed JSON, store the raw value (string or None)
                original_output = orig_out_raw

            # Choose final title to persist
            final_title = provided_title or task_data.get("title", "")

            task = Task(
                id=str(uuid.uuid4()),
                user_id=task_data.get("user_id", ""),
                original_input=task_data.get("originalInput", ""),
                original_output=original_output,
                title=final_title,
                quick_recap=task_data.get("quick_recap", ""),
                urgent_items=urgent_items,
                next_steps=next_steps,
                summary_sections=summary_sections,
                key_questions=key_questions,
                project=task_data.get("project", "Unspecified"),
                assignee=task_data.get("assignee", "Unassigned"),
                status=task_data.get("status", "In Progress"),
                feedback=task_data.get("feedback", None),
                dislike_feedback=task_data.get("dislike_feedback", None),
                model=task_data.get("model", "unknown")
            )
            db.add(task)
            db.commit()
            db.refresh(task)
            logger.info(f"Successfully saved task with id: {task.id}")
            
            return task
        except Exception as e:
            logger.error(f"Error saving to database: {str(e)}", exc_info=True)
            db.rollback()
            raise e
    
    def get_tasks_by_user(self, user_id: str, db: Session) -> List[Task]:
        """Get all tasks for a specific user"""
        try:
            return db.query(Task).filter(Task.user_id == user_id).all()
        except Exception as e:
            logger.error(f"Error fetching tasks: {e}", exc_info=True)
            raise
    
    def get_task_by_id(self, task_id: str, user_id: str, db: Session) -> Task:
        """Get a specific task by ID for a user"""
        try:
            return db.query(Task).filter(
                Task.id == task_id,
                Task.user_id == user_id
            ).first()
        except Exception as e:
            logger.error(f"Error fetching task {task_id}: {e}", exc_info=True)
            raise
    
    def update_task(self, task_id: str, user_id: str, updated_data: dict, db: Session) -> Task:
        """Update an existing task"""
        try:
            task = self.get_task_by_id(task_id, user_id, db)
            if not task:
                raise ValueError(f"Task with id {task_id} not found for user {user_id}")

            # Update fields
            for key, value in updated_data.items():
                if hasattr(task, key):
                    # Convert lists to JSON strings if needed
                    if key in ["urgent_items", "next_steps", "summary_sections", "key_questions"] and isinstance(value, list):
                        value = json.dumps(value)
                    # Convert structured original_output to JSON string
                    if key == "original_output" and isinstance(value, (dict, list)):
                        # if title is provided separately in updated_data, inject it into the original_output JSON
                        try:
                            if isinstance(value, dict):
                                # prefer updated_data title over existing
                                upd_title = updated_data.get("title") or value.get("title")
                                if upd_title:
                                    value["title"] = upd_title
                                value = json.dumps(value)
                            else:
                                value = json.dumps(value)
                        except Exception:
                            value = str(value)
                    # If updating title, also try to inject into existing original_output stored on the task
                    if key == "title":
                        # update title on the task object; also attempt to merge into original_output
                        try:
                            existing = task.original_output
                            if existing and isinstance(existing, str):
                                parsed = json.loads(existing)
                                if isinstance(parsed, dict):
                                    parsed["title"] = value
                                    task.original_output = json.dumps(parsed)
                        except Exception:
                            # ignore parse errors
                            pass
                    setattr(task, key, value)

            db.commit()
            db.refresh(task)
            logger.info(f"Updated task {task_id}")
            return task
        except Exception as e:
            logger.error(f"Error updating task: {e}", exc_info=True)
            db.rollback()
            raise
    
    def delete_task(self, task_id: str, user_id: str, db: Session) -> bool:
        """Delete a task"""
        try:
            task = self.get_task_by_id(task_id, user_id, db)
            if not task:
                raise ValueError(f"Task with id {task_id} not found for user {user_id}")
            
            db.delete(task)
            db.commit()
            logger.info(f"Deleted task {task_id}")
            return True
        except Exception as e:
            logger.error(f"Error deleting task: {e}", exc_info=True)
            db.rollback()
            raise
    
    def update_task_feedback(self, task_id: str, user_id: str, feedback: int, db: Session, dislike_feedback: str = None) -> Task:
        """Update feedback for a task"""
        try:
            task = self.get_task_by_id(task_id, user_id, db)
            if not task:
                raise ValueError(f"Task with id {task_id} not found for user {user_id}")
            
            task.feedback = feedback
            
            # Update dislike_feedback only if provided, otherwise keep existing value
            if dislike_feedback is not None:
                task.dislike_feedback = dislike_feedback
            # Clear dislike_feedback if user likes or clears feedback
            elif feedback == 1 or feedback is None:
                task.dislike_feedback = None
            
            db.commit()
            db.refresh(task)
            logger.info(f"Updated feedback for task {task_id} to {feedback}")
            return task
        except Exception as e:
            logger.error(f"Error updating task feedback: {e}", exc_info=True)
            db.rollback()
            raise
