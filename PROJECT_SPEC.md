# Screenshot Classifier - Project Specification

## User Workflow

### Real-time Classification
1. User takes screenshot → saved to ~/Desktop
2. fswatch detects new file
3. Menu bar app shows notification badge
4. User clicks menu bar icon → Next.js UI opens in browser
5. Claude API suggests tags (project, content, intent)
6. User reviews/edits tags
7. File renamed to: `project_content_intent_timestamp.ext`
8. File moved to: `~/Documents/Screenshots/{project}/`
9. Metadata saved to SQLite
10. rclone syncs to Google Drive

### Scheduled Classification (5pm daily)
- Batch process all unclassified screenshots
- Open UI with list view for quick tagging

### Manual Classification
- User can open UI anytime via menu bar
- View/reclassify existing screenshots

## Database Schema (SQLite)

### screenshots table
- id (primary key)
- original_filename
- new_filename
- filepath
- project
- content_type
- intent
- timestamp
- created_at
- drive_synced (boolean)
- drive_url

### projects table
- id (primary key)
- name
- folder_path
- created_at

### tags table (for future flexibility)
- id
- category (project/content/intent)
- value
- frequency (how often used)

## Content Type Categories
- production screenshot
- sandbox environment screenshot
- figma design screenshot
- slack
- codebase
- team call
- document
- other website

## Intent Categories
- testing
- bug
- observation
- communication

## File Naming Convention
`{project}_{content}_{intent}_{timestamp}.{ext}`

Example: `onboarding-flow_production_bug_20241121-143022.png`

## Folder Structure
```
~/Documents/Screenshots/
├── project-alpha/
│   ├── project-alpha_production_bug_20241121-143022.png
│   └── project-alpha_figma_observation_20241121-144530.png
├── project-beta/
└── personal/
```

## Tech Implementation Details

### Frontend (Next.js)
- Port: 3000
- Styling: Material You Expressive via @mui/material
- Font: Google Sans Flex from Google Fonts
- Icons: Material Symbols Rounded from Google Fonts
- Pages:
  - `/` - Classification interface
  - `/batch` - Batch classification view
  - `/history` - View/edit past classifications
  - `/settings` - Configure projects, sync settings

### Backend (Python FastAPI)
- Port: 8000
- Endpoints:
  - POST `/classify` - Get AI suggestions for screenshot
  - POST `/save-classification` - Save tags and organize file
  - GET `/unclassified` - Get list of pending screenshots
  - GET `/projects` - Get all projects
  - POST `/projects` - Create new project
  - GET `/history` - Get classification history
  - PUT `/reclassify/{id}` - Update existing classification

### Menu Bar App (Python rumps)
- Icon: Screenshot region icon (Material Symbols)
- Badge: Show count of unclassified screenshots
- Menu items:
  - "Classify Now" → Opens web UI
  - "View History" → Opens history page
  - "Settings" → Opens settings page
  - "Sync Status" → Shows last sync time
  - "Quit"

### File Watcher (fswatch)
- Monitor: ~/Desktop (or default macOS screenshot location)
- On new file: Notify menu bar app → Update badge count

### Google Drive Sync (rclone)
- Remote name: "gdrive"
- Sync source: ~/Documents/Screenshots/
- Sync mode: Real-time (triggered after classification)
- Efficient handling: Only sync changed files

## Claude API Integration
- Model: claude-sonnet-4-20250514
- Input: Screenshot image (base64)
- Prompt: Analyze and suggest project, content type, and intent
- Output: Structured JSON with suggestions and confidence scores

## Environment Variables Needed
```
ANTHROPIC_API_KEY=your_api_key_here
SCREENSHOTS_SOURCE_DIR=~/Desktop
SCREENSHOTS_ORGANIZED_DIR=~/Documents/Screenshots
GDRIVE_REMOTE_NAME=gdrive
CLASSIFICATION_SCHEDULE=17:00
```

## Development Phases
1. ✅ Project setup and specification
2. Backend API + SQLite schema
3. Next.js frontend with Material Design
4. Claude API integration
5. Menu bar app
6. File watcher integration
7. rclone setup and sync
8. Scheduled task (cron/launchd)
9. Testing and refinement
```

Save the file (Cmd+S)

## Step 5: Fill in .gitignore

Click on `.gitignore` and paste:
```
# Python
__pycache__/
*.py[cod]
*$py.class
*.so
.Python
env/
venv/
ENV/
*.egg-info/
dist/
build/

# Node
node_modules/
.next/
out/
*.log
npm-debug.log*

# SQLite
*.db
*.sqlite
*.sqlite3

# Environment
.env
.env.local

# macOS
.DS_Store
.AppleDouble
.LSOverride

# IDE
.vscode/
*.swp
*.swo

# Secrets
anthropic_api_key.txt
rclone.conf
```

Save the file (Cmd+S)

## Step 6: Fill in .env.example

Click on `.env.example` and paste:
```
ANTHROPIC_API_KEY=your_api_key_here
SCREENSHOTS_SOURCE_DIR=/Users/yourusername/Desktop
SCREENSHOTS_ORGANIZED_DIR=/Users/yourusername/Documents/Screenshots
GDRIVE_REMOTE_NAME=gdrive
CLASSIFICATION_SCHEDULE=17:00
BACKEND_PORT=8000
FRONTEND_PORT=3000
```

Save the file (Cmd+S)

## Step 7: Get Your Anthropic API Key

1. Open your browser and go to: https://console.anthropic.com/
2. Sign in (or create an account if you don't have one)
3. Click on "API Keys" in the left sidebar
4. Click "Create Key"
5. Copy the key (starts with `sk-ant-`)

## Step 8: Fill in .env with Your API Key

Click on `.env` in VSCode and paste:
```
ANTHROPIC_API_KEY=sk-ant-paste-your-key-here
SCREENSHOTS_SOURCE_DIR=/Users/yourusername/Desktop
SCREENSHOTS_ORGANIZED_DIR=/Users/yourusername/Documents/Screenshots
GDRIVE_REMOTE_NAME=gdrive
CLASSIFICATION_SCHEDULE=17:00
BACKEND_PORT=8000
FRONTEND_PORT=3000