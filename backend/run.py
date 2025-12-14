# run.py

import uvicorn
import logging
from pathlib import Path

# Get the absolute path to logs directory
BASE_DIR = Path(__file__).resolve().parent
LOGS_DIR = BASE_DIR / "logs"

# Ensure logs directory exists
LOGS_DIR.mkdir(exist_ok=True)

if __name__ == "__main__":
    # Configure uvicorn logging
    log_config = uvicorn.config.LOGGING_CONFIG
    log_config["formatters"]["default"]["fmt"] = "%(asctime)s - %(name)s - %(levelname)s - %(message)s"
    log_config["formatters"]["access"]["fmt"] = "%(asctime)s - %(name)s - %(levelname)s - %(message)s"
    
    print(f"🚀 Starting server with logs in: {LOGS_DIR / 'app.log'}")
    
    uvicorn.run(
        "app.main:app",
        host="127.0.0.1",   # localhost only
        port=8000,
        reload=True,
        log_config=log_config
    )
