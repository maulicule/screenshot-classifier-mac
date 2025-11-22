"""
Database module for Screenshot Classifier.
Handles SQLite database operations for screenshots, projects, and tags.
"""

import aiosqlite
import os
from datetime import datetime
from pathlib import Path

# Database path
DB_PATH = Path(__file__).parent / "screenshots.db"


async def get_db_connection():
    """Get a database connection."""
    return await aiosqlite.connect(DB_PATH)


async def init_db():
    """Initialize the database with required tables."""
    async with aiosqlite.connect(DB_PATH) as db:
        # Enable foreign keys
        await db.execute("PRAGMA foreign_keys = ON")

        # Create screenshots table
        await db.execute("""
            CREATE TABLE IF NOT EXISTS screenshots (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                original_filename TEXT NOT NULL,
                new_filename TEXT,
                filepath TEXT,
                project TEXT,
                content_type TEXT,
                intent TEXT,
                timestamp TEXT,
                created_at TEXT NOT NULL DEFAULT (datetime('now')),
                classified_at TEXT,
                drive_synced INTEGER DEFAULT 0,
                drive_url TEXT
            )
        """)

        # Create projects table
        await db.execute("""
            CREATE TABLE IF NOT EXISTS projects (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL UNIQUE,
                folder_path TEXT,
                created_at TEXT NOT NULL DEFAULT (datetime('now'))
            )
        """)

        # Create tags table for flexibility
        await db.execute("""
            CREATE TABLE IF NOT EXISTS tags (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                category TEXT NOT NULL CHECK(category IN ('project', 'content', 'intent')),
                value TEXT NOT NULL,
                frequency INTEGER DEFAULT 1,
                UNIQUE(category, value)
            )
        """)

        # Create indexes for common queries
        await db.execute("""
            CREATE INDEX IF NOT EXISTS idx_screenshots_project ON screenshots(project)
        """)
        await db.execute("""
            CREATE INDEX IF NOT EXISTS idx_screenshots_classified ON screenshots(classified_at)
        """)
        await db.execute("""
            CREATE INDEX IF NOT EXISTS idx_tags_category ON tags(category)
        """)

        await db.commit()

        # Insert default content types and intents if tags table is empty
        cursor = await db.execute("SELECT COUNT(*) FROM tags")
        count = await cursor.fetchone()

        if count[0] == 0:
            default_content_types = [
                "production screenshot",
                "sandbox environment screenshot",
                "figma design screenshot",
                "slack",
                "codebase",
                "team call",
                "document",
                "other website"
            ]

            default_intents = [
                "testing",
                "bug",
                "observation",
                "communication"
            ]

            for content_type in default_content_types:
                await db.execute(
                    "INSERT OR IGNORE INTO tags (category, value) VALUES (?, ?)",
                    ("content", content_type)
                )

            for intent in default_intents:
                await db.execute(
                    "INSERT OR IGNORE INTO tags (category, value) VALUES (?, ?)",
                    ("intent", intent)
                )

            await db.commit()


# Screenshot operations
async def add_screenshot(original_filename: str, filepath: str, timestamp: str = None) -> int:
    """Add a new unclassified screenshot to the database."""
    async with aiosqlite.connect(DB_PATH) as db:
        if timestamp is None:
            timestamp = datetime.now().strftime("%Y%m%d-%H%M%S")

        cursor = await db.execute(
            """
            INSERT INTO screenshots (original_filename, filepath, timestamp)
            VALUES (?, ?, ?)
            """,
            (original_filename, filepath, timestamp)
        )
        await db.commit()
        return cursor.lastrowid


async def get_unclassified_screenshots() -> list:
    """Get all unclassified screenshots."""
    async with aiosqlite.connect(DB_PATH) as db:
        db.row_factory = aiosqlite.Row
        cursor = await db.execute(
            """
            SELECT * FROM screenshots
            WHERE classified_at IS NULL
            ORDER BY created_at DESC
            """
        )
        rows = await cursor.fetchall()
        return [dict(row) for row in rows]


async def get_screenshot_by_id(screenshot_id: int) -> dict:
    """Get a screenshot by ID."""
    async with aiosqlite.connect(DB_PATH) as db:
        db.row_factory = aiosqlite.Row
        cursor = await db.execute(
            "SELECT * FROM screenshots WHERE id = ?",
            (screenshot_id,)
        )
        row = await cursor.fetchone()
        return dict(row) if row else None


async def update_screenshot_classification(
    screenshot_id: int,
    new_filename: str,
    new_filepath: str,
    project: str,
    content_type: str,
    intent: str
) -> bool:
    """Update a screenshot with classification data."""
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute(
            """
            UPDATE screenshots
            SET new_filename = ?, filepath = ?, project = ?,
                content_type = ?, intent = ?, classified_at = datetime('now')
            WHERE id = ?
            """,
            (new_filename, new_filepath, project, content_type, intent, screenshot_id)
        )
        await db.commit()
        return True


async def update_drive_sync_status(screenshot_id: int, drive_url: str = None) -> bool:
    """Update the Drive sync status for a screenshot."""
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute(
            """
            UPDATE screenshots
            SET drive_synced = 1, drive_url = ?
            WHERE id = ?
            """,
            (drive_url, screenshot_id)
        )
        await db.commit()
        return True


async def get_screenshots_history(limit: int = 50, offset: int = 0, project: str = None) -> list:
    """Get classification history with optional project filter."""
    async with aiosqlite.connect(DB_PATH) as db:
        db.row_factory = aiosqlite.Row

        if project:
            cursor = await db.execute(
                """
                SELECT * FROM screenshots
                WHERE classified_at IS NOT NULL AND project = ?
                ORDER BY classified_at DESC
                LIMIT ? OFFSET ?
                """,
                (project, limit, offset)
            )
        else:
            cursor = await db.execute(
                """
                SELECT * FROM screenshots
                WHERE classified_at IS NOT NULL
                ORDER BY classified_at DESC
                LIMIT ? OFFSET ?
                """,
                (limit, offset)
            )

        rows = await cursor.fetchall()
        return [dict(row) for row in rows]


# Project operations
async def get_all_projects() -> list:
    """Get all projects."""
    async with aiosqlite.connect(DB_PATH) as db:
        db.row_factory = aiosqlite.Row
        cursor = await db.execute(
            "SELECT * FROM projects ORDER BY name"
        )
        rows = await cursor.fetchall()
        return [dict(row) for row in rows]


async def create_project(name: str, folder_path: str = None) -> int:
    """Create a new project."""
    async with aiosqlite.connect(DB_PATH) as db:
        cursor = await db.execute(
            "INSERT INTO projects (name, folder_path) VALUES (?, ?)",
            (name, folder_path)
        )
        await db.commit()

        # Also add to tags
        await db.execute(
            "INSERT OR IGNORE INTO tags (category, value) VALUES ('project', ?)",
            (name,)
        )
        await db.commit()

        return cursor.lastrowid


async def get_project_by_name(name: str) -> dict:
    """Get a project by name."""
    async with aiosqlite.connect(DB_PATH) as db:
        db.row_factory = aiosqlite.Row
        cursor = await db.execute(
            "SELECT * FROM projects WHERE name = ?",
            (name,)
        )
        row = await cursor.fetchone()
        return dict(row) if row else None


# Tag operations
async def get_tags_by_category(category: str) -> list:
    """Get all tags for a category, ordered by frequency."""
    async with aiosqlite.connect(DB_PATH) as db:
        db.row_factory = aiosqlite.Row
        cursor = await db.execute(
            """
            SELECT * FROM tags
            WHERE category = ?
            ORDER BY frequency DESC, value
            """,
            (category,)
        )
        rows = await cursor.fetchall()
        return [dict(row) for row in rows]


async def increment_tag_frequency(category: str, value: str) -> None:
    """Increment the frequency of a tag, creating it if it doesn't exist."""
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute(
            """
            INSERT INTO tags (category, value, frequency)
            VALUES (?, ?, 1)
            ON CONFLICT(category, value) DO UPDATE SET frequency = frequency + 1
            """,
            (category, value)
        )
        await db.commit()


async def get_all_tags() -> dict:
    """Get all tags organized by category."""
    projects = await get_tags_by_category("project")
    content_types = await get_tags_by_category("content")
    intents = await get_tags_by_category("intent")

    return {
        "projects": [t["value"] for t in projects],
        "content_types": [t["value"] for t in content_types],
        "intents": [t["value"] for t in intents]
    }
