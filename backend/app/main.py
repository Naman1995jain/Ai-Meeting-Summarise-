# main.py
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
import logging
import os
from pathlib import Path
from app.core.ai_service import AIService
from app.api.routes import audio, tasks, projects, summarize, auth, feedback, ai, db_task, project_db
from app.api.routes import subscription, test_subscription
from app.api.routes import ollama_text, delete_account
from app.config import Settings
from app.schemas.model.schemas import TaskAnalysisResponse, LogEntryWithSave

# Get the absolute path to the backend directory
BASE_DIR = Path(__file__).resolve().parent.parent
LOGS_DIR = BASE_DIR / "logs"

# Ensure logs directory exists
LOGS_DIR.mkdir(exist_ok=True)

# Set up logging with absolute path
log_file_path = LOGS_DIR / "app.log"
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
    handlers=[
        logging.FileHandler(log_file_path, mode='a', encoding='utf-8'),
        logging.StreamHandler()
    ],
    force=True  # Override any existing logging configuration
)

logger = logging.getLogger(__name__)
logger.info("="*50)
logger.info("Backend server starting up...")
logger.info(f"Logging to file: {log_file_path}")
logger.info("Logging initialized successfully")
logger.info("="*50)

def create_app() -> FastAPI:
    # Load all the settings
    settings = Settings()
    
    # Initialize FastAPI
    app = FastAPI(
        title="DOT APP API",
        description="API infra for processing all the logs, summaries and custom models",
        version="1.0.0"
    )
    
    # CORS middleware
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.CORS_ORIGINS,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # Include Routes
    app.include_router(audio.router, prefix="/analyze", tags=["audio"])
    app.include_router(tasks.router, prefix="/tasks", tags=["tasks"])
    app.include_router(projects.router, prefix="/projects", tags=["projects"])
    app.include_router(summarize.router, prefix="/summarize", tags=["summarize"])
    app.include_router(auth.router)
    app.include_router(feedback.router)
    app.include_router(delete_account.router)  # Add delete account route
    app.include_router(db_task.router)
    app.include_router(project_db.router)
    # Removed obsolete routes: subtasks, action_items, check_tasks, check_action_tasks
    app.include_router(subscription.router)  # Add subscription routes
    app.include_router(test_subscription.router)  # Add test routes for local development
    # Add a root webhook alias so Stripe CLI forwards to /webhook work by default
    # This proxies POST /webhook to the same handler used by the subscription router
    app.add_api_route("/webhook", subscription.stripe_webhook, methods=["POST"]) 
    app.include_router(ai.router, prefix="", tags=["ai"])  # include the AI routes here
    # Public Ollama text endpoint (no JWT required)
    app.include_router(ollama_text.router, prefix="/ollama", tags=["ollama"])

    # Health check endpoint
    @app.get('/health')
    async def health_check():
        logger.info("Health check endpoint called")
        return {"status": "healthy"}
    
    @app.get('/')
    async def root():
        logger.info("Root endpoint called")
        return {"message": "Welcome to DOT APP API"}
    
    # Add startup and shutdown events
    @app.on_event("startup")
    async def startup_event():
        logger.info("🚀 FastAPI application startup completed!")
        logger.info("API is ready to accept requests")
    
    @app.on_event("shutdown")
    async def shutdown_event():
        logger.info("🛑 FastAPI application is shutting down...")
    
    logger.info("Application configuration completed")
    
    return app

# Create the app instance
app = create_app()
