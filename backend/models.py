"""
Pydantic models for Screenshot Classifier API.
Defines request and response schemas for all endpoints.
"""

from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime


# Classification models
class ClassificationSuggestion(BaseModel):
    """AI-generated classification suggestion."""
    project: str = Field(..., description="Suggested project name")
    content_type: str = Field(..., description="Type of content in screenshot")
    intent: str = Field(..., description="Purpose/intent of the screenshot")
    confidence: float = Field(..., ge=0, le=1, description="Confidence score 0-1")
    reasoning: Optional[str] = Field(None, description="AI reasoning for suggestions")


class ClassifyRequest(BaseModel):
    """Request to classify a screenshot."""
    filepath: str = Field(..., description="Path to the screenshot file")
    existing_projects: Optional[List[str]] = Field(
        default=None,
        description="List of existing project names for context"
    )


class ClassifyResponse(BaseModel):
    """Response with classification suggestions."""
    screenshot_id: int
    original_filename: str
    suggestions: ClassificationSuggestion
    available_content_types: List[str]
    available_intents: List[str]
    available_projects: List[str]


class SaveClassificationRequest(BaseModel):
    """Request to save a classification and organize the file."""
    screenshot_id: int = Field(..., description="ID of the screenshot to classify")
    project: str = Field(..., description="Project name")
    content_type: str = Field(..., description="Content type")
    intent: str = Field(..., description="Intent/purpose")
    create_project_if_new: bool = Field(
        default=True,
        description="Create project if it doesn't exist"
    )


class SaveClassificationResponse(BaseModel):
    """Response after saving classification."""
    success: bool
    screenshot_id: int
    new_filename: str
    new_filepath: str
    message: str


# Screenshot models
class Screenshot(BaseModel):
    """Screenshot database record."""
    id: int
    original_filename: str
    new_filename: Optional[str] = None
    filepath: Optional[str] = None
    project: Optional[str] = None
    content_type: Optional[str] = None
    intent: Optional[str] = None
    timestamp: Optional[str] = None
    created_at: str
    classified_at: Optional[str] = None
    drive_synced: bool = False
    drive_url: Optional[str] = None

    class Config:
        from_attributes = True


class UnclassifiedResponse(BaseModel):
    """Response with list of unclassified screenshots."""
    count: int
    screenshots: List[Screenshot]


class HistoryResponse(BaseModel):
    """Response with classification history."""
    count: int
    screenshots: List[Screenshot]


# Project models
class Project(BaseModel):
    """Project database record."""
    id: int
    name: str
    folder_path: Optional[str] = None
    created_at: str

    class Config:
        from_attributes = True


class CreateProjectRequest(BaseModel):
    """Request to create a new project."""
    name: str = Field(..., min_length=1, description="Project name")
    folder_path: Optional[str] = Field(
        None,
        description="Custom folder path (defaults to organized dir + name)"
    )


class CreateProjectResponse(BaseModel):
    """Response after creating a project."""
    success: bool
    project: Project
    message: str


class ProjectsResponse(BaseModel):
    """Response with list of all projects."""
    count: int
    projects: List[Project]


# Reclassify models
class ReclassifyRequest(BaseModel):
    """Request to update an existing classification."""
    project: str = Field(..., description="New project name")
    content_type: str = Field(..., description="New content type")
    intent: str = Field(..., description="New intent")
    move_file: bool = Field(
        default=True,
        description="Whether to move file to new project folder"
    )


class ReclassifyResponse(BaseModel):
    """Response after reclassifying."""
    success: bool
    screenshot_id: int
    old_filepath: str
    new_filepath: str
    new_filename: str
    message: str


# Tags models
class TagsResponse(BaseModel):
    """Response with all available tags."""
    projects: List[str]
    content_types: List[str]
    intents: List[str]


# Health check
class HealthResponse(BaseModel):
    """Health check response."""
    status: str
    database: str
    timestamp: str


# Error response
class ErrorResponse(BaseModel):
    """Error response."""
    error: str
    detail: Optional[str] = None
