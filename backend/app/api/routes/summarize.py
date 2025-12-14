import logging
from fastapi import APIRouter, HTTPException, File, UploadFile
from app.schemas.model.schemas import MeetingInput, MeetingSummary, AudioSummary
from app.core.summarizer import summarizer_registry
from app.core.audio_processor import AudioProcessor
from app.utils.helpers import save_upload_file_temp, cleanup_temp_file

logger = logging.getLogger(__name__)
router = APIRouter()

audio_processor = AudioProcessor()

@router.post("/{model}/text", response_model=MeetingSummary)
async def summarize_conversation(model: str, data: MeetingInput):
    """
    Summarize raw conversation text using the specified model.
    Expects JSON: { "conversation": "<your meeting transcript>" }
    Returns: { "summary": "<generated summary>" }
    """
    try:
        summarizer = summarizer_registry.get_summarizer(model)
        summary = await summarizer.summarize_text(data.conversation)
        return MeetingSummary(summary=summary)
    except ValueError as e:
        logger.error(f"Invalid model: {e}")
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        logger.error(f"Error summarizing conversation with {model}: {e}")
        raise HTTPException(status_code=500, detail="Failed to summarize text")

@router.post("/{model}/audio", response_model=AudioSummary)
async def summarize_audio(model: str, file: UploadFile = File(...)):
    """
    Upload an audio file (mp3, wav, etc.), transcribe it, then summarize using the specified model.
    Returns:
    {
      "transcription": "<speech-to-text result>",
      "summary":       "<meeting summary>"
    }
    """
    try:
        summarizer = summarizer_registry.get_summarizer(model)
        temp_path = await save_upload_file_temp(file)
        try:
            transcription, error = audio_processor.process_audio_file(temp_path)
            if error:
                logger.error(f"Transcription error: {error}")
                raise HTTPException(status_code=400, detail=error)
            summary = await summarizer.summarize_text(transcription)
            return AudioSummary(transcription=transcription, summary=summary)
        finally:
            cleanup_temp_file(temp_path)
    except ValueError as e:
        logger.error(f"Invalid model: {e}")
        raise HTTPException(status_code=404, detail=str(e))
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error in audio summarization with {model}: {e}")
        raise HTTPException(status_code=500, detail="Failed to process audio")