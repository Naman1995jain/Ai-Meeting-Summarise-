from fastapi import APIRouter, UploadFile, File, HTTPException, Form
from app.utils.helpers import save_upload_file_temp, cleanup_temp_file
from app.core.audio_processor import AudioProcessor
from app.core.ai_service import AIService
from app.schemas.model.schemas import TaskAnalysisResponse
import logging
import os
logger = logging.getLogger(__name__)
router = APIRouter()

audio_processor = AudioProcessor()
ai_service = AIService()

@router.post("/{model}/audio", response_model=TaskAnalysisResponse)
async def analyze_uploaded_audio(
    model: str,
    file: UploadFile = File(...),
    save_to_file: bool = Form(False),
    save_audio: bool = Form(True)  # New parameter to control audio saving
):
    """Process uploaded audio file and analyze transcription with the specified model"""
    if model not in ai_service.get_available_models():
        raise HTTPException(status_code=404, detail="Model not found")

    # Validate file extension
    valid_extensions = {".mp3", ".wav", ".webm", ".aac", ".m4a", ".flac", ".ogg", ".flac", ".amr" }
    file_extension = os.path.splitext(file.filename)[1].lower()
    if file_extension not in valid_extensions:
        raise HTTPException(status_code=400, detail="Unsupported file format. Use MP3, WAV, or WebM.")

    temp_path = await save_upload_file_temp(file)
    saved_audio_path = None
    audio_metadata = {}
    
    try:
        # Process audio with optional saving
        result = audio_processor.process_audio_file(
            temp_path, 
            is_wav=file_extension == ".wav",
            save_original=save_audio,
            original_filename=file.filename
        )
        
        # Handle different return formats based on whether audio was saved
        if save_audio and len(result) == 4:
            transcription, error, saved_audio_path, audio_metadata = result
        else:
            transcription, error = result
            
        if error:
            logger.error(f"Error processing audio: {error}")
            raise HTTPException(status_code=400, detail=error)

        # Analyze transcription using the specified model
        try:
            analysis_result = await ai_service.process_log_text(transcription, save_to_file=save_to_file, model=model)
        except ValueError as ve:
            # Validation errors (e.g., insufficient input) should return HTTP 400
            logger.warning(f"Validation error for model {model}: {str(ve)}")
            raise HTTPException(status_code=400, detail=str(ve))
        
        # Add audio metadata to the result if audio was saved
        if saved_audio_path:
            analysis_result["audio_file_path"] = saved_audio_path
            analysis_result["audio_metadata"] = audio_metadata
            logger.info(f"Audio saved and processed successfully. File: {saved_audio_path}")
        
        return analysis_result
        
    except HTTPException as he:
        # Preserve HTTPExceptions (like 400s raised above) so they are returned as-is
        raise he
    except Exception as e:
        # Log full traceback to help debugging unexpected 500 errors
        logger.exception(f"Error in analyze_uploaded_audio: {e}")
        raise HTTPException(status_code=500, detail=f"Error processing audio: {str(e)}")
    finally:
        cleanup_temp_file(temp_path)

@router.get("/audio/storage-info")
async def get_audio_storage_info():
    """Get information about audio storage"""
    try:
        storage_info = audio_processor.get_audio_storage_info()
        return {
            "status": "success",
            "data": storage_info
        }
    except Exception as e:
        logger.error(f"Error getting audio storage info: {e}")
        raise HTTPException(status_code=500, detail=f"Error getting storage info: {str(e)}")

@router.delete("/audio/{filename}")
async def delete_audio_file(filename: str):
    """Delete a specific audio file"""
    try:
        from pathlib import Path
        
        # Check both original and processed directories
        original_path = Path(audio_processor.original_audio_dir) / filename
        processed_path = Path(audio_processor.processed_audio_dir) / filename
        
        deleted_files = []
        
        if original_path.exists():
            original_path.unlink()
            deleted_files.append(str(original_path))
            logger.info(f"Deleted original audio file: {original_path}")
        
        if processed_path.exists():
            processed_path.unlink()
            deleted_files.append(str(processed_path))
            logger.info(f"Deleted processed audio file: {processed_path}")
        
        if not deleted_files:
            raise HTTPException(status_code=404, detail="Audio file not found")
        
        return {
            "status": "success",
            "message": f"Deleted {len(deleted_files)} file(s)",
            "deleted_files": deleted_files
        }
        
    except Exception as e:
        logger.error(f"Error deleting audio file: {e}")
        raise HTTPException(status_code=500, detail=f"Error deleting file: {str(e)}")