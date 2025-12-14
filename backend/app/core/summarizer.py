import logging
from abc import ABC, abstractmethod
from app.config import Settings
from app.core.nvidia_service import NvidiaService

logger = logging.getLogger(__name__)

class SummarizerRegistry:
    """Manages available summarizers"""
    def __init__(self):
        self.summarizers = {}

    def register(self, model_name: str, summarizer_class):
        """Register a summarizer for a given model name"""
        self.summarizers[model_name] = summarizer_class
        logger.info(f"Registered summarizer: {model_name}")

    def get_summarizer(self, model_name: str):
        """Get a summarizer instance by model name"""
        summarizer_class = self.summarizers.get(model_name)
        if not summarizer_class:
            logger.error(f"Summarizer not found for model: {model_name}")
            raise ValueError(f"Summarizer not found for model: {model_name}")
        return summarizer_class()

# Global registry
summarizer_registry = SummarizerRegistry()

class MeetingSummarizer(ABC):
    """Abstract base class for meeting summarizers"""
    @abstractmethod
    async def summarize_text(self, text: str) -> str:
        """Summarize the input text"""
        pass

class NvidiaSummarizer(MeetingSummarizer):
    """Summarizer using NVIDIA API"""
    def __init__(self):
        self.nvidia_service = NvidiaService()

    async def summarize_text(self, text: str) -> str:
        """Generate a meeting summary using NVIDIA"""
        try:
            summary = await self.nvidia_service.summarize_text(text)
            return summary
        except Exception as e:
            logger.error(f"Error generating NVIDIA summary: {e}")
            return f"Error generating summary: {str(e)}"

# Register summarizers

summarizer_registry.register("nvidia", NvidiaSummarizer)