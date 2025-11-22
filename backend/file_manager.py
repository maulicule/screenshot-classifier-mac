"""
File manager for Screenshot Classifier.
Handles file renaming, moving, and organization.
"""

import os
import shutil
from datetime import datetime
from pathlib import Path
from typing import Tuple
from dotenv import load_dotenv

# Load environment variables
load_dotenv(Path(__file__).parent.parent / ".env")

# Get configured directories
SCREENSHOTS_SOURCE_DIR = Path(os.getenv("SCREENSHOTS_SOURCE_DIR", "~/Desktop")).expanduser()
SCREENSHOTS_ORGANIZED_DIR = Path(os.getenv("SCREENSHOTS_ORGANIZED_DIR", "~/Documents/Screenshots")).expanduser()


def ensure_directory_exists(directory: Path) -> None:
    """Create directory if it doesn't exist."""
    directory.mkdir(parents=True, exist_ok=True)


def generate_filename(
    project: str,
    content_type: str,
    intent: str,
    timestamp: str,
    extension: str
) -> str:
    """
    Generate a standardized filename based on classification.

    Format: {project}_{content}_{intent}_{timestamp}.{ext}
    Example: onboarding-flow_production_bug_20241121-143022.png
    """
    # Clean and format each component
    project = project.lower().replace(" ", "-").replace("_", "-")

    # Shorten content type for filename (remove 'screenshot' suffix)
    content_short = content_type.lower().replace(" screenshot", "").replace(" ", "-")

    intent_clean = intent.lower().replace(" ", "-")

    # Ensure extension has no leading dot
    extension = extension.lstrip(".")

    return f"{project}_{content_short}_{intent_clean}_{timestamp}.{extension}"


def get_project_folder(project: str) -> Path:
    """Get the folder path for a project."""
    project_folder = project.lower().replace(" ", "-")
    return SCREENSHOTS_ORGANIZED_DIR / project_folder


def get_timestamp_from_filename(filename: str) -> str:
    """
    Extract or generate a timestamp from a filename.

    macOS screenshots typically have format like:
    - Screenshot 2024-11-21 at 2.30.22 PM.png
    - Screen Shot 2024-11-21 at 14.30.22.png

    Returns timestamp in format: YYYYMMDD-HHMMSS
    """
    # Try to parse macOS screenshot format
    import re

    # Pattern for "Screenshot 2024-11-21 at 2.30.22 PM.png"
    pattern1 = r"(\d{4})-(\d{2})-(\d{2}) at (\d{1,2})\.(\d{2})\.(\d{2}) (AM|PM)"
    match1 = re.search(pattern1, filename)

    if match1:
        year, month, day = match1.group(1), match1.group(2), match1.group(3)
        hour, minute, second = int(match1.group(4)), match1.group(5), match1.group(6)
        ampm = match1.group(7)

        # Convert to 24-hour format
        if ampm == "PM" and hour != 12:
            hour += 12
        elif ampm == "AM" and hour == 12:
            hour = 0

        return f"{year}{month}{day}-{hour:02d}{minute}{second}"

    # Pattern for "Screenshot 2024-11-21 at 14.30.22.png"
    pattern2 = r"(\d{4})-(\d{2})-(\d{2}) at (\d{2})\.(\d{2})\.(\d{2})"
    match2 = re.search(pattern2, filename)

    if match2:
        year, month, day = match2.group(1), match2.group(2), match2.group(3)
        hour, minute, second = match2.group(4), match2.group(5), match2.group(6)
        return f"{year}{month}{day}-{hour}{minute}{second}"

    # If no pattern matches, use current timestamp
    return datetime.now().strftime("%Y%m%d-%H%M%S")


def organize_screenshot(
    source_path: str,
    project: str,
    content_type: str,
    intent: str,
    timestamp: str = None
) -> Tuple[str, str]:
    """
    Rename and move a screenshot to its organized location.

    Args:
        source_path: Current path of the screenshot
        project: Project name
        content_type: Content type classification
        intent: Intent classification
        timestamp: Optional timestamp (extracted from filename if not provided)

    Returns:
        Tuple of (new_filename, new_filepath)
    """
    source = Path(source_path)

    if not source.exists():
        raise FileNotFoundError(f"Source file not found: {source_path}")

    # Get extension
    extension = source.suffix.lstrip(".")

    # Get or generate timestamp
    if timestamp is None:
        timestamp = get_timestamp_from_filename(source.name)

    # Generate new filename
    new_filename = generate_filename(
        project=project,
        content_type=content_type,
        intent=intent,
        timestamp=timestamp,
        extension=extension
    )

    # Get project folder
    project_folder = get_project_folder(project)
    ensure_directory_exists(project_folder)

    # Full destination path
    destination = project_folder / new_filename

    # Handle filename conflicts
    counter = 1
    original_filename = new_filename
    while destination.exists():
        name_without_ext = original_filename.rsplit(".", 1)[0]
        new_filename = f"{name_without_ext}_{counter}.{extension}"
        destination = project_folder / new_filename
        counter += 1

    # Move the file
    shutil.move(str(source), str(destination))

    return new_filename, str(destination)


def move_to_project(
    current_path: str,
    new_project: str,
    content_type: str,
    intent: str
) -> Tuple[str, str]:
    """
    Move a screenshot to a different project folder (for reclassification).

    Args:
        current_path: Current path of the screenshot
        new_project: New project name
        content_type: New content type
        intent: New intent

    Returns:
        Tuple of (new_filename, new_filepath)
    """
    source = Path(current_path)

    if not source.exists():
        raise FileNotFoundError(f"File not found: {current_path}")

    # Extract timestamp from existing filename or current filename
    timestamp = get_timestamp_from_filename(source.name)

    # Generate new filename with new classification
    extension = source.suffix.lstrip(".")
    new_filename = generate_filename(
        project=new_project,
        content_type=content_type,
        intent=intent,
        timestamp=timestamp,
        extension=extension
    )

    # Get new project folder
    project_folder = get_project_folder(new_project)
    ensure_directory_exists(project_folder)

    # Full destination path
    destination = project_folder / new_filename

    # Handle filename conflicts
    counter = 1
    original_filename = new_filename
    while destination.exists():
        name_without_ext = original_filename.rsplit(".", 1)[0]
        new_filename = f"{name_without_ext}_{counter}.{extension}"
        destination = project_folder / new_filename
        counter += 1

    # Move the file
    shutil.move(str(source), str(destination))

    return new_filename, str(destination)


def get_source_screenshots() -> list:
    """
    Get all screenshot files from the source directory (Desktop).

    Returns list of tuples: (filename, full_path)
    """
    screenshots = []
    valid_extensions = {".png", ".jpg", ".jpeg", ".gif", ".webp"}

    if not SCREENSHOTS_SOURCE_DIR.exists():
        return screenshots

    for file in SCREENSHOTS_SOURCE_DIR.iterdir():
        if file.is_file() and file.suffix.lower() in valid_extensions:
            # Check if it looks like a screenshot (macOS naming)
            if "screenshot" in file.name.lower() or "screen shot" in file.name.lower():
                screenshots.append((file.name, str(file)))

    # Sort by modification time, newest first
    screenshots.sort(key=lambda x: os.path.getmtime(x[1]), reverse=True)

    return screenshots


def get_organized_screenshots(project: str = None) -> list:
    """
    Get all organized screenshots, optionally filtered by project.

    Returns list of dicts with file info.
    """
    screenshots = []
    valid_extensions = {".png", ".jpg", ".jpeg", ".gif", ".webp"}

    if not SCREENSHOTS_ORGANIZED_DIR.exists():
        return screenshots

    if project:
        # Get screenshots from specific project folder
        project_folder = get_project_folder(project)
        if project_folder.exists():
            for file in project_folder.iterdir():
                if file.is_file() and file.suffix.lower() in valid_extensions:
                    screenshots.append({
                        "filename": file.name,
                        "filepath": str(file),
                        "project": project,
                        "modified": os.path.getmtime(file)
                    })
    else:
        # Get all screenshots from all project folders
        for project_folder in SCREENSHOTS_ORGANIZED_DIR.iterdir():
            if project_folder.is_dir():
                for file in project_folder.iterdir():
                    if file.is_file() and file.suffix.lower() in valid_extensions:
                        screenshots.append({
                            "filename": file.name,
                            "filepath": str(file),
                            "project": project_folder.name,
                            "modified": os.path.getmtime(file)
                        })

    # Sort by modification time, newest first
    screenshots.sort(key=lambda x: x["modified"], reverse=True)

    return screenshots


def delete_screenshot(filepath: str) -> bool:
    """
    Delete a screenshot file.

    Args:
        filepath: Path to the file to delete

    Returns:
        True if deleted successfully
    """
    path = Path(filepath)
    if path.exists():
        path.unlink()
        return True
    return False
