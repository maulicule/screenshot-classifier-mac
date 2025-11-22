"""
Claude API integration for screenshot classification.
Uses Claude's vision capabilities to analyze screenshots and suggest tags.
"""

import anthropic
import base64
import json
import os
from pathlib import Path
from typing import Optional
from dotenv import load_dotenv

from models import ClassificationSuggestion

# Load environment variables
load_dotenv(Path(__file__).parent.parent / ".env")

# Initialize Anthropic client
client = anthropic.Anthropic(
    api_key=os.getenv("ANTHROPIC_API_KEY")
)

# Default model
MODEL = "claude-sonnet-4-20250514"

# Content types and intents for reference
CONTENT_TYPES = [
    "production screenshot",
    "sandbox environment screenshot",
    "figma design screenshot",
    "slack",
    "codebase",
    "team call",
    "document",
    "other website"
]

INTENTS = [
    "testing",
    "bug",
    "observation",
    "communication"
]


def get_image_media_type(filepath: str) -> str:
    """Get the media type based on file extension."""
    ext = Path(filepath).suffix.lower()
    media_types = {
        ".png": "image/png",
        ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg",
        ".gif": "image/gif",
        ".webp": "image/webp"
    }
    return media_types.get(ext, "image/png")


def encode_image_to_base64(filepath: str) -> str:
    """Read and encode an image file to base64."""
    with open(filepath, "rb") as image_file:
        return base64.standard_b64encode(image_file.read()).decode("utf-8")


async def classify_screenshot(
    filepath: str,
    existing_projects: Optional[list] = None
) -> ClassificationSuggestion:
    """
    Use Claude to analyze a screenshot and suggest classification tags.

    Args:
        filepath: Path to the screenshot file
        existing_projects: List of existing project names for context

    Returns:
        ClassificationSuggestion with project, content_type, intent, and confidence
    """
    if not os.path.exists(filepath):
        raise FileNotFoundError(f"Screenshot not found: {filepath}")

    # Encode the image
    image_data = encode_image_to_base64(filepath)
    media_type = get_image_media_type(filepath)

    # Build project context
    project_context = ""
    if existing_projects:
        project_context = f"""
Existing projects in the system (prefer suggesting one of these if relevant):
{', '.join(existing_projects)}

If the screenshot doesn't clearly match any existing project, suggest a new project name.
"""

    # Build the prompt
    system_prompt = """You are a screenshot classification assistant. Your job is to analyze screenshots and suggest appropriate tags for organizing them.

You must respond with ONLY a valid JSON object (no markdown, no code blocks, no explanation).

The JSON must have this exact structure:
{
    "project": "string - project name in kebab-case",
    "content_type": "string - must be one of the allowed content types",
    "intent": "string - must be one of the allowed intents",
    "confidence": number between 0 and 1,
    "reasoning": "string - brief explanation of your classification"
}"""

    user_prompt = f"""Analyze this screenshot and suggest classification tags.

CONTENT TYPE OPTIONS (choose exactly one):
- production screenshot (live/production environment of an app)
- sandbox environment screenshot (staging/dev/test environment)
- figma design screenshot (design mockups, Figma interface)
- slack (Slack conversations, messages)
- codebase (code editor, terminal, IDE)
- team call (video calls, meetings, Zoom/Meet/Teams)
- document (docs, spreadsheets, PDFs, notes)
- other website (any other website or app)

INTENT OPTIONS (choose exactly one):
- testing (verifying functionality, QA)
- bug (documenting an issue or error)
- observation (general note, reference, documentation)
- communication (sharing with team, discussions)

{project_context}

PROJECT NAME GUIDELINES:
- Use kebab-case (lowercase with hyphens)
- Be specific but concise
- Examples: "user-auth-flow", "dashboard-redesign", "api-integration"

Respond with ONLY the JSON object, no other text."""

    # Call Claude API
    message = client.messages.create(
        model=MODEL,
        max_tokens=500,
        messages=[
            {
                "role": "user",
                "content": [
                    {
                        "type": "image",
                        "source": {
                            "type": "base64",
                            "media_type": media_type,
                            "data": image_data
                        }
                    },
                    {
                        "type": "text",
                        "text": user_prompt
                    }
                ]
            }
        ],
        system=system_prompt
    )

    # Parse the response
    response_text = message.content[0].text.strip()

    # Try to extract JSON from the response
    try:
        # Handle potential markdown code blocks
        if response_text.startswith("```"):
            lines = response_text.split("\n")
            json_lines = []
            in_json = False
            for line in lines:
                if line.startswith("```") and not in_json:
                    in_json = True
                    continue
                elif line.startswith("```") and in_json:
                    break
                elif in_json:
                    json_lines.append(line)
            response_text = "\n".join(json_lines)

        result = json.loads(response_text)
    except json.JSONDecodeError:
        # Fallback if JSON parsing fails
        result = {
            "project": "unclassified",
            "content_type": "other website",
            "intent": "observation",
            "confidence": 0.3,
            "reasoning": "Failed to parse AI response, using defaults"
        }

    # Validate and sanitize content_type
    if result.get("content_type") not in CONTENT_TYPES:
        result["content_type"] = "other website"

    # Validate and sanitize intent
    if result.get("intent") not in INTENTS:
        result["intent"] = "observation"

    # Ensure project name is kebab-case
    project = result.get("project", "unclassified")
    project = project.lower().replace(" ", "-").replace("_", "-")
    result["project"] = project

    # Ensure confidence is valid
    confidence = result.get("confidence", 0.5)
    if not isinstance(confidence, (int, float)) or confidence < 0 or confidence > 1:
        confidence = 0.5
    result["confidence"] = confidence

    return ClassificationSuggestion(
        project=result["project"],
        content_type=result["content_type"],
        intent=result["intent"],
        confidence=result["confidence"],
        reasoning=result.get("reasoning")
    )


async def batch_classify_screenshots(
    filepaths: list,
    existing_projects: Optional[list] = None
) -> list:
    """
    Classify multiple screenshots.

    Args:
        filepaths: List of paths to screenshot files
        existing_projects: List of existing project names

    Returns:
        List of ClassificationSuggestion objects
    """
    results = []
    for filepath in filepaths:
        try:
            suggestion = await classify_screenshot(filepath, existing_projects)
            results.append({
                "filepath": filepath,
                "suggestion": suggestion,
                "error": None
            })
        except Exception as e:
            results.append({
                "filepath": filepath,
                "suggestion": None,
                "error": str(e)
            })
    return results
