import os
import tempfile
import logging
import subprocess
import ssl
from urllib.error import URLError
try:
    # openai-whisper package
    import whisper
except Exception:
    whisper = None
from pathlib import Path
from typing import Tuple, Optional, Dict, Any
from app.utils.helpers import copy_temp_to_permanent, get_audio_file_metadata
from app.config import Settings

logger = logging.getLogger(__name__)

class AudioProcessor:
    """Handles audio file processing and speech-to-text conversion"""
    
    def __init__(self):
        self.settings = Settings()
        self.audio_dir = self.settings.DATA_DIR / "audio"
        self.original_audio_dir = self.audio_dir / "original"
        self.processed_audio_dir = self.audio_dir / "processed"
        # Whisper model will be loaded lazily. Device can be set with WHISPER_DEVICE env var (default: cpu)
        self._whisper_model = None
        self._whisper_device = os.environ.get('WHISPER_DEVICE', 'cpu')
        
        # Ensure directories exist
        self.original_audio_dir.mkdir(parents=True, exist_ok=True)
        self.processed_audio_dir.mkdir(parents=True, exist_ok=True)
    
    @staticmethod
    def convert_audio_to_wav(input_path, output_path):
        """Convert various audio formats (MP3, WebM, etc.) to WAV format using FFmpeg"""
        try:
            logger.info(f"Converting audio from {input_path} to {output_path}")
            subprocess.run([
                'ffmpeg', '-y', '-i', input_path, 
                '-acodec', 'pcm_s16le', 
                '-ar', '16000', 
                '-ac', '1', 
                output_path
            ], check=True, capture_output=True)
            return True, None
        except subprocess.CalledProcessError as e:
            error_msg = e.stderr.decode() if e.stderr else str(e)
            logger.error(f"FFmpeg error: {error_msg}")
            return False, f"Audio conversion error: {error_msg}"
        except Exception as e:
            logger.error(f"Unexpected error in audio conversion: {str(e)}")
            return False, f"Unexpected error: {str(e)}"

    def _load_whisper_model(self):
        """Lazy-load the Whisper model (base) and return it. Returns (model, error)

        The function sets self._whisper_model on success.
        """
        if self._whisper_model is not None:
            return self._whisper_model, None

        if whisper is None:
            msg = (
                "The `whisper` package is not installed. Install with: `pip install -U openai-whisper` "
                "and ensure `ffmpeg` is available in PATH."
            )
            logger.error(msg)
            return None, msg

        try:
            logger.info(f"Loading Whisper base model on device={self._whisper_device}")
            self._whisper_model = whisper.load_model('base', device=self._whisper_device)
            return self._whisper_model, None
        except URLError as e:
            # Common in environments with custom/self-signed TLS chains
            err_msg = str(e)
            logger.exception(f"Failed to download whisper model: {err_msg}")

            # Try to recover by using certifi's CA bundle if available
            try:
                import certifi
                ca_path = certifi.where()
                os.environ.setdefault('SSL_CERT_FILE', ca_path)
                logger.info(f"Set SSL_CERT_FILE to certifi bundle at {ca_path}; retrying whisper model load")
                # Retry once
                self._whisper_model = whisper.load_model('base', device=self._whisper_device)
                return self._whisper_model, None
            except Exception as retry_err:
                logger.exception(f"Retry with certifi failed: {retry_err}")
                msg = (
                    f"Failed to load whisper model due to SSL verification error: {err_msg}. "
                    "Tried setting SSL_CERT_FILE from certifi but retry failed. "
                    "Remedies: run the Python 'Install Certificates.command' (macOS Python installer), "
                    "set the SSL_CERT_FILE or REQUESTS_CA_BUNDLE environment variable to a valid CA bundle, "
                    "or pre-download the model and place it in Whisper's cache (~/.cache/whisper or set XDG_CACHE_HOME)."
                )
                return None, msg
        except Exception as e:
            err = f"Failed to load whisper model: {e}"
            logger.exception(err)
            return None, err

    def extract_text_from_wav(self, wav_file_path):
        """Extract text from WAV file using local OpenAI Whisper `base` model.

        Returns (text, error). On success error is None.
        """
        logger.info(f"Extracting text from WAV using Whisper: {wav_file_path}")

        model, err = self._load_whisper_model()
        if err:
            return None, err

        try:
            # whisper's transcribe returns a dict with key 'text'
            logger.debug("Calling whisper.transcribe()")
            result = model.transcribe(wav_file_path)
            text = result.get('text') if isinstance(result, dict) else None
            if not text:
                error = "Please speak clearly into the microphone."
                logger.warning(error)
                return None, error

            logger.info(f"Whisper extracted text: {text[:50]}...")
            return text, None
        except Exception as e:
            error = f"Error processing speech with Whisper: {str(e)}"
            logger.exception(error)
            return None, error

    @classmethod
    def process_audio_file(cls, file_path, is_wav=False, save_original=False, original_filename=None):
        """Process the uploaded audio file (MP3, WebM, WAV), convert to WAV if needed, and extract text"""
        instance = cls()
        
        # Save original file if requested
        saved_audio_path = None
        audio_metadata = {}
        
        if save_original and original_filename:
            saved_audio_path, error = copy_temp_to_permanent(
                file_path, 
                instance.original_audio_dir, 
                original_filename
            )
            if error:
                logger.warning(f"Failed to save original audio: {error}")
            else:
                audio_metadata = get_audio_file_metadata(saved_audio_path)
                logger.info(f"Original audio saved to: {saved_audio_path}")
        
        if is_wav:
            logger.info(f"Processing WAV file directly: {file_path}")
            transcription, error = instance.extract_text_from_wav(file_path)
            if transcription and saved_audio_path:
                return transcription, error, saved_audio_path, audio_metadata
            return transcription, error
        
        with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as temp_wav:
            wav_path = temp_wav.name
        
        try:
            logger.info(f"Processing audio file: {file_path}")
            conversion_success, error = cls.convert_audio_to_wav(file_path, wav_path)
            if not conversion_success:
                if saved_audio_path:
                    return None, error, saved_audio_path, audio_metadata
                return None, error
            
            # Optionally save processed WAV file
            processed_wav_path = None
            if save_original and original_filename:
                processed_wav_path, proc_error = copy_temp_to_permanent(
                    wav_path,
                    instance.processed_audio_dir,
                    f"processed_{original_filename}.wav"
                )
                if proc_error:
                    logger.warning(f"Failed to save processed WAV: {proc_error}")
            
            text, error = instance.extract_text_from_wav(wav_path)
            if error:
                if saved_audio_path:
                    return None, error, saved_audio_path, audio_metadata
                return None, error
            
            if saved_audio_path:
                return text, None, saved_audio_path, audio_metadata
            return text, None
            
        except Exception as e:
            logger.error(f"Error in process_audio_file: {str(e)}")
            error_msg = f"Error processing audio file: {str(e)}"
            if saved_audio_path:
                return None, error_msg, saved_audio_path, audio_metadata
            return None, error_msg
        finally:
            if os.path.exists(wav_path):
                os.unlink(wav_path)
                logger.info(f"Deleted temporary WAV file: {wav_path}")

    def get_audio_storage_info(self) -> Dict[str, Any]:
        """Get information about audio storage directories and files"""
        try:
            original_files = list(self.original_audio_dir.glob("*.*")) if self.original_audio_dir.exists() else []
            processed_files = list(self.processed_audio_dir.glob("*.*")) if self.processed_audio_dir.exists() else []
            
            return {
                "original_audio_dir": str(self.original_audio_dir),
                "processed_audio_dir": str(self.processed_audio_dir),
                "original_files_count": len(original_files),
                "processed_files_count": len(processed_files),
                "total_storage_used": sum(f.stat().st_size for f in original_files + processed_files)
            }
        except Exception as e:
            logger.error(f"Error getting audio storage info: {str(e)}")
            return {}