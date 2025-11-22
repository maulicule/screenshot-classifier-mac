import axios from 'axios';

export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

// Helper to get image URL
export const getImageUrl = (filepath: string | null | undefined): string => {
  if (!filepath) return '';
  return `${API_BASE_URL}/image?filepath=${encodeURIComponent(filepath)}`;
};

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Types
export interface Screenshot {
  id: number;
  original_filename: string;
  new_filename: string | null;
  filepath: string | null;
  project: string | null;
  content_type: string | null;
  intent: string | null;
  timestamp: string | null;
  created_at: string;
  classified_at: string | null;
  drive_synced: boolean;
  drive_url: string | null;
}

export interface ClassificationSuggestion {
  project: string;
  content_type: string;
  intent: string;
  confidence: number;
  reasoning: string | null;
}

export interface ClassifyResponse {
  screenshot_id: number;
  original_filename: string;
  suggestions: ClassificationSuggestion;
  available_content_types: string[];
  available_intents: string[];
  available_projects: string[];
}

export interface Project {
  id: number;
  name: string;
  folder_path: string | null;
  created_at: string;
}

export interface TagsResponse {
  projects: string[];
  content_types: string[];
  intents: string[];
}

export interface HealthResponse {
  status: string;
  database: string;
  timestamp: string;
}

// API functions
export const apiClient = {
  // Health check
  health: async (): Promise<HealthResponse> => {
    const response = await api.get('/health');
    return response.data;
  },

  // Get unclassified screenshots
  getUnclassified: async (): Promise<{ count: number; screenshots: Screenshot[] }> => {
    const response = await api.get('/unclassified');
    return response.data;
  },

  // Classify a screenshot (get AI suggestions)
  classify: async (filepath: string, existingProjects?: string[]): Promise<ClassifyResponse> => {
    const response = await api.post('/classify', {
      filepath,
      existing_projects: existingProjects,
    });
    return response.data;
  },

  // Save classification
  saveClassification: async (data: {
    screenshot_id: number;
    project: string;
    content_type: string;
    intent: string;
    create_project_if_new?: boolean;
  }): Promise<{
    success: boolean;
    screenshot_id: number;
    new_filename: string;
    new_filepath: string;
    message: string;
  }> => {
    const response = await api.post('/save-classification', data);
    return response.data;
  },

  // Get history
  getHistory: async (params?: {
    limit?: number;
    offset?: number;
    project?: string;
  }): Promise<{ count: number; screenshots: Screenshot[] }> => {
    const response = await api.get('/history', { params });
    return response.data;
  },

  // Reclassify
  reclassify: async (
    screenshotId: number,
    data: {
      project: string;
      content_type: string;
      intent: string;
      move_file?: boolean;
    }
  ): Promise<{
    success: boolean;
    screenshot_id: number;
    old_filepath: string;
    new_filepath: string;
    new_filename: string;
    message: string;
  }> => {
    const response = await api.put(`/reclassify/${screenshotId}`, data);
    return response.data;
  },

  // Get projects
  getProjects: async (): Promise<{ count: number; projects: Project[] }> => {
    const response = await api.get('/projects');
    return response.data;
  },

  // Create project
  createProject: async (data: {
    name: string;
    folder_path?: string;
  }): Promise<{
    success: boolean;
    project: Project;
    message: string;
  }> => {
    const response = await api.post('/projects', data);
    return response.data;
  },

  // Get tags
  getTags: async (): Promise<TagsResponse> => {
    const response = await api.get('/tags');
    return response.data;
  },
};

export default apiClient;
