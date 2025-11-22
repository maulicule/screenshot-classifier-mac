"""
FastAPI backend for Screenshot Classifier.
Provides REST API for screenshot classification, organization, and management.
"""

import os
from contextlib import asynccontextmanager
from datetime import datetime
from pathlib import Path
from typing import Optional

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse

import database
import file_manager
from classifier import classify_screenshot
from models import (
    ClassifyRequest,
    ClassifyResponse,
    CreateProjectRequest,
    CreateProjectResponse,
    ErrorResponse,
    HealthResponse,
    HistoryResponse,
    Project,
    ProjectsResponse,
    ReclassifyRequest,
    ReclassifyResponse,
    SaveClassificationRequest,
    SaveClassificationResponse,
    Screenshot,
    TagsResponse,
    UnclassifiedResponse,
)

# Load environment variables
load_dotenv(Path(__file__).parent.parent / ".env")

# Get port from environment
PORT = int(os.getenv("BACKEND_PORT", 8000))


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Initialize database on startup."""
    await database.init_db()
    yield


# Create FastAPI app
app = FastAPI(
    title="Screenshot Classifier API",
    description="AI-powered screenshot classification and organization",
    version="1.0.0",
    lifespan=lifespan,
)

# Configure CORS for frontend access
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://localhost:3001",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:3001",
    ],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization", "Accept"],
)


# Health check endpoint
@app.get("/health", response_model=HealthResponse, tags=["System"])
async def health_check():
    """Check API and database health."""
    try:
        # Test database connection
        await database.get_all_projects()
        db_status = "connected"
    except Exception:
        db_status = "error"

    return HealthResponse(
        status="healthy" if db_status == "connected" else "degraded",
        database=db_status,
        timestamp=datetime.now().isoformat(),
    )


# Classification endpoints
@app.post("/classify", response_model=ClassifyResponse, tags=["Classification"])
async def classify(request: ClassifyRequest):
    """
    Get AI-powered classification suggestions for a screenshot.

    The screenshot is analyzed by Claude and suggestions are returned
    for project, content type, and intent.
    """
    filepath = request.filepath

    # Verify file exists
    if not os.path.exists(filepath):
        raise HTTPException(status_code=404, detail=f"File not found: {filepath}")

    # Get existing data for context
    existing_projects = request.existing_projects
    if existing_projects is None:
        projects = await database.get_all_projects()
        existing_projects = [p["name"] for p in projects]

    # Add screenshot to database if not already there
    filename = os.path.basename(filepath)
    timestamp = file_manager.get_timestamp_from_filename(filename)

    # Check if already in database
    unclassified = await database.get_unclassified_screenshots()
    existing = next(
        (s for s in unclassified if s["original_filename"] == filename),
        None,
    )

    if existing:
        screenshot_id = existing["id"]
    else:
        screenshot_id = await database.add_screenshot(filename, filepath, timestamp)

    # Get AI classification
    try:
        suggestions = await classify_screenshot(filepath, existing_projects)
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Classification failed: {str(e)}",
        )

    # Get available tags
    tags = await database.get_all_tags()

    return ClassifyResponse(
        screenshot_id=screenshot_id,
        original_filename=filename,
        suggestions=suggestions,
        available_content_types=tags["content_types"],
        available_intents=tags["intents"],
        available_projects=existing_projects,
    )


@app.post(
    "/save-classification",
    response_model=SaveClassificationResponse,
    tags=["Classification"],
)
async def save_classification(request: SaveClassificationRequest):
    """
    Save classification and organize the file.

    Renames the file according to the naming convention and moves it
    to the appropriate project folder.
    """
    # Get screenshot from database
    screenshot = await database.get_screenshot_by_id(request.screenshot_id)
    if not screenshot:
        raise HTTPException(
            status_code=404,
            detail=f"Screenshot not found: {request.screenshot_id}",
        )

    # Check if file exists
    filepath = screenshot["filepath"]
    if not os.path.exists(filepath):
        raise HTTPException(
            status_code=404,
            detail=f"File no longer exists: {filepath}",
        )

    # Create project if needed
    if request.create_project_if_new:
        existing_project = await database.get_project_by_name(request.project)
        if not existing_project:
            folder_path = str(file_manager.get_project_folder(request.project))
            await database.create_project(request.project, folder_path)

    # Organize the file (rename and move)
    try:
        new_filename, new_filepath = file_manager.organize_screenshot(
            source_path=filepath,
            project=request.project,
            content_type=request.content_type,
            intent=request.intent,
            timestamp=screenshot.get("timestamp"),
        )
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Failed to organize file: {str(e)}",
        )

    # Update database
    await database.update_screenshot_classification(
        screenshot_id=request.screenshot_id,
        new_filename=new_filename,
        new_filepath=new_filepath,
        project=request.project,
        content_type=request.content_type,
        intent=request.intent,
    )

    # Update tag frequencies
    await database.increment_tag_frequency("project", request.project)
    await database.increment_tag_frequency("content", request.content_type)
    await database.increment_tag_frequency("intent", request.intent)

    return SaveClassificationResponse(
        success=True,
        screenshot_id=request.screenshot_id,
        new_filename=new_filename,
        new_filepath=new_filepath,
        message=f"Screenshot classified and moved to {new_filepath}",
    )


# Unclassified screenshots endpoint
@app.get("/unclassified", response_model=UnclassifiedResponse, tags=["Screenshots"])
async def get_unclassified():
    """
    Get all unclassified screenshots.

    Returns screenshots that have been detected but not yet classified.
    Also scans the source directory for new screenshots.
    """
    # Scan source directory for new screenshots
    source_screenshots = file_manager.get_source_screenshots()

    # Get existing unclassified from database
    existing = await database.get_unclassified_screenshots()
    existing_filenames = {s["original_filename"] for s in existing}

    # Add any new screenshots to database
    for filename, filepath in source_screenshots:
        if filename not in existing_filenames:
            timestamp = file_manager.get_timestamp_from_filename(filename)
            await database.add_screenshot(filename, filepath, timestamp)

    # Get updated list
    unclassified = await database.get_unclassified_screenshots()

    # Filter out screenshots whose files no longer exist
    valid_screenshots = []
    for s in unclassified:
        if os.path.exists(s["filepath"]):
            valid_screenshots.append(
                Screenshot(
                    id=s["id"],
                    original_filename=s["original_filename"],
                    new_filename=s.get("new_filename"),
                    filepath=s["filepath"],
                    project=s.get("project"),
                    content_type=s.get("content_type"),
                    intent=s.get("intent"),
                    timestamp=s.get("timestamp"),
                    created_at=s["created_at"],
                    classified_at=s.get("classified_at"),
                    drive_synced=bool(s.get("drive_synced")),
                    drive_url=s.get("drive_url"),
                )
            )

    return UnclassifiedResponse(count=len(valid_screenshots), screenshots=valid_screenshots)


# History endpoint
@app.get("/history", response_model=HistoryResponse, tags=["Screenshots"])
async def get_history(
    limit: int = Query(default=50, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    project: Optional[str] = Query(default=None),
):
    """
    Get classification history.

    Returns previously classified screenshots with optional filtering.
    """
    screenshots = await database.get_screenshots_history(
        limit=limit,
        offset=offset,
        project=project,
    )

    result = []
    for s in screenshots:
        result.append(
            Screenshot(
                id=s["id"],
                original_filename=s["original_filename"],
                new_filename=s.get("new_filename"),
                filepath=s.get("filepath"),
                project=s.get("project"),
                content_type=s.get("content_type"),
                intent=s.get("intent"),
                timestamp=s.get("timestamp"),
                created_at=s["created_at"],
                classified_at=s.get("classified_at"),
                drive_synced=bool(s.get("drive_synced")),
                drive_url=s.get("drive_url"),
            )
        )

    return HistoryResponse(count=len(result), screenshots=result)


# Reclassify endpoint
@app.put(
    "/reclassify/{screenshot_id}",
    response_model=ReclassifyResponse,
    tags=["Classification"],
)
async def reclassify(screenshot_id: int, request: ReclassifyRequest):
    """
    Update an existing classification.

    Optionally moves the file to a new project folder.
    """
    # Get screenshot from database
    screenshot = await database.get_screenshot_by_id(screenshot_id)
    if not screenshot:
        raise HTTPException(
            status_code=404,
            detail=f"Screenshot not found: {screenshot_id}",
        )

    old_filepath = screenshot["filepath"]

    # Check if file exists
    if not os.path.exists(old_filepath):
        raise HTTPException(
            status_code=404,
            detail=f"File no longer exists: {old_filepath}",
        )

    new_filepath = old_filepath
    new_filename = screenshot.get("new_filename") or screenshot["original_filename"]

    # Move file if requested
    if request.move_file:
        try:
            # Create project if needed
            existing_project = await database.get_project_by_name(request.project)
            if not existing_project:
                folder_path = str(file_manager.get_project_folder(request.project))
                await database.create_project(request.project, folder_path)

            new_filename, new_filepath = file_manager.move_to_project(
                current_path=old_filepath,
                new_project=request.project,
                content_type=request.content_type,
                intent=request.intent,
            )
        except Exception as e:
            raise HTTPException(
                status_code=500,
                detail=f"Failed to move file: {str(e)}",
            )

    # Update database
    await database.update_screenshot_classification(
        screenshot_id=screenshot_id,
        new_filename=new_filename,
        new_filepath=new_filepath,
        project=request.project,
        content_type=request.content_type,
        intent=request.intent,
    )

    # Update tag frequencies
    await database.increment_tag_frequency("project", request.project)
    await database.increment_tag_frequency("content", request.content_type)
    await database.increment_tag_frequency("intent", request.intent)

    return ReclassifyResponse(
        success=True,
        screenshot_id=screenshot_id,
        old_filepath=old_filepath,
        new_filepath=new_filepath,
        new_filename=new_filename,
        message=f"Screenshot reclassified successfully",
    )


# Projects endpoints
@app.get("/projects", response_model=ProjectsResponse, tags=["Projects"])
async def get_projects():
    """Get all projects."""
    projects = await database.get_all_projects()

    result = []
    for p in projects:
        result.append(
            Project(
                id=p["id"],
                name=p["name"],
                folder_path=p.get("folder_path"),
                created_at=p["created_at"],
            )
        )

    return ProjectsResponse(count=len(result), projects=result)


@app.post("/projects", response_model=CreateProjectResponse, tags=["Projects"])
async def create_project(request: CreateProjectRequest):
    """Create a new project."""
    # Check if project already exists
    existing = await database.get_project_by_name(request.name)
    if existing:
        raise HTTPException(
            status_code=400,
            detail=f"Project already exists: {request.name}",
        )

    # Set folder path
    folder_path = request.folder_path
    if not folder_path:
        folder_path = str(file_manager.get_project_folder(request.name))

    # Create project folder
    file_manager.ensure_directory_exists(Path(folder_path))

    # Create in database
    project_id = await database.create_project(request.name, folder_path)

    project = Project(
        id=project_id,
        name=request.name,
        folder_path=folder_path,
        created_at=datetime.now().isoformat(),
    )

    return CreateProjectResponse(
        success=True,
        project=project,
        message=f"Project '{request.name}' created successfully",
    )


# Tags endpoint
@app.get("/tags", response_model=TagsResponse, tags=["Tags"])
async def get_tags():
    """Get all available tags organized by category."""
    tags = await database.get_all_tags()
    return TagsResponse(
        projects=tags["projects"],
        content_types=tags["content_types"],
        intents=tags["intents"],
    )


# Image serving endpoint
@app.get("/image", tags=["Screenshots"])
async def get_image(filepath: str = Query(..., description="Path to the image file")):
    """
    Serve a screenshot image file.

    This endpoint allows the frontend to display screenshot images
    that are stored on the local filesystem.
    """
    # Decode the filepath
    from urllib.parse import unquote
    decoded_path = unquote(filepath)

    # Security check: ensure the path exists and is a file
    if not os.path.exists(decoded_path):
        raise HTTPException(status_code=404, detail="Image not found")

    if not os.path.isfile(decoded_path):
        raise HTTPException(status_code=400, detail="Path is not a file")

    # Check if it's an image file
    valid_extensions = {".png", ".jpg", ".jpeg", ".gif", ".webp"}
    ext = Path(decoded_path).suffix.lower()
    if ext not in valid_extensions:
        raise HTTPException(status_code=400, detail="Not a valid image file")

    # Determine media type
    media_types = {
        ".png": "image/png",
        ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg",
        ".gif": "image/gif",
        ".webp": "image/webp",
    }
    media_type = media_types.get(ext, "image/png")

    return FileResponse(decoded_path, media_type=media_type)


# Run with uvicorn when executed directly
if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=PORT,
        reload=True,
    )
