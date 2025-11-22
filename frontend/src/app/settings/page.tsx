'use client';

import * as React from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Paper from '@mui/material/Paper';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import ListItemSecondaryAction from '@mui/material/ListItemSecondaryAction';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import Divider from '@mui/material/Divider';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import Alert from '@mui/material/Alert';
import Snackbar from '@mui/material/Snackbar';
import { alpha } from '@mui/material/styles';
import apiClient, { Project, TagsResponse, HealthResponse } from '@/lib/api';

function MaterialIcon({ name, filled = false, size = 24 }: { name: string; filled?: boolean; size?: number }) {
  return (
    <span
      className="material-symbols-rounded"
      style={{
        fontVariationSettings: filled ? "'FILL' 1" : "'FILL' 0",
        fontSize: size,
      }}
    >
      {name}
    </span>
  );
}

export default function SettingsPage() {
  const [projects, setProjects] = React.useState<Project[]>([]);
  const [tags, setTags] = React.useState<TagsResponse | null>(null);
  const [health, setHealth] = React.useState<HealthResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [createDialog, setCreateDialog] = React.useState(false);
  const [newProjectName, setNewProjectName] = React.useState('');
  const [creating, setCreating] = React.useState(false);
  const [snackbar, setSnackbar] = React.useState<{ open: boolean; message: string; severity: 'success' | 'error' }>({
    open: false,
    message: '',
    severity: 'success',
  });

  // Fetch data
  const fetchData = React.useCallback(async () => {
    try {
      setLoading(true);
      const [projectsData, tagsData, healthData] = await Promise.all([
        apiClient.getProjects(),
        apiClient.getTags(),
        apiClient.health(),
      ]);
      setProjects(projectsData.projects);
      setTags(tagsData);
      setHealth(healthData);
    } catch (error) {
      console.error('Failed to fetch data:', error);
      setSnackbar({ open: true, message: 'Failed to fetch settings', severity: 'error' });
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Create project
  const handleCreateProject = async () => {
    if (!newProjectName.trim()) return;

    try {
      setCreating(true);
      await apiClient.createProject({ name: newProjectName.trim().toLowerCase().replace(/\s+/g, '-') });
      setSnackbar({ open: true, message: 'Project created successfully', severity: 'success' });
      setCreateDialog(false);
      setNewProjectName('');
      fetchData();
    } catch (error) {
      console.error('Failed to create project:', error);
      setSnackbar({ open: true, message: 'Failed to create project', severity: 'error' });
    } finally {
      setCreating(false);
    }
  };

  if (loading) {
    return (
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '60vh',
          gap: 2,
        }}
      >
        <CircularProgress size={48} />
        <Typography color="text.secondary">Loading settings...</Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ maxWidth: 800, mx: 'auto' }}>
      {/* Header */}
      <Box sx={{ mb: 4 }}>
        <Typography variant="h4" sx={{ mb: 1 }}>
          Settings
        </Typography>
        <Typography variant="body1" color="text.secondary">
          Configure projects and view system status
        </Typography>
      </Box>

      {/* System Status */}
      <Paper sx={{ p: 3, mb: 3 }}>
        <Typography variant="h6" sx={{ mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
          <MaterialIcon name="monitor_heart" size={24} />
          System Status
        </Typography>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
          <Chip
            icon={<MaterialIcon name={health?.status === 'healthy' ? 'check_circle' : 'error'} size={18} />}
            label={`API: ${health?.status || 'Unknown'}`}
            color={health?.status === 'healthy' ? 'success' : 'error'}
            variant="outlined"
          />
          <Chip
            icon={<MaterialIcon name={health?.database === 'connected' ? 'database' : 'error'} size={18} />}
            label={`Database: ${health?.database || 'Unknown'}`}
            color={health?.database === 'connected' ? 'success' : 'error'}
            variant="outlined"
          />
          <Chip
            icon={<MaterialIcon name="schedule" size={18} />}
            label={`Last check: ${health?.timestamp ? new Date(health.timestamp).toLocaleTimeString() : '-'}`}
            variant="outlined"
          />
        </Box>
      </Paper>

      {/* Projects */}
      <Paper sx={{ p: 3, mb: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
          <Typography variant="h6" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <MaterialIcon name="folder" size={24} />
            Projects
          </Typography>
          <Button
            variant="contained"
            size="small"
            startIcon={<MaterialIcon name="add" size={18} />}
            onClick={() => setCreateDialog(true)}
          >
            New Project
          </Button>
        </Box>

        {projects.length === 0 ? (
          <Box
            sx={{
              p: 4,
              textAlign: 'center',
              backgroundColor: (theme) => alpha(theme.palette.primary.main, 0.05),
              borderRadius: 2,
            }}
          >
            <MaterialIcon name="folder_off" size={48} />
            <Typography variant="body1" color="text.secondary" sx={{ mt: 1 }}>
              No projects yet. Create your first project to get started.
            </Typography>
          </Box>
        ) : (
          <List disablePadding>
            {projects.map((project, index) => (
              <React.Fragment key={project.id}>
                {index > 0 && <Divider />}
                <ListItem sx={{ px: 0 }}>
                  <ListItemText
                    primary={project.name}
                    secondary={project.folder_path || 'No folder path set'}
                    primaryTypographyProps={{ fontWeight: 500 }}
                    secondaryTypographyProps={{ variant: 'caption' }}
                  />
                  <ListItemSecondaryAction>
                    <Typography variant="caption" color="text.secondary">
                      Created: {new Date(project.created_at).toLocaleDateString()}
                    </Typography>
                  </ListItemSecondaryAction>
                </ListItem>
              </React.Fragment>
            ))}
          </List>
        )}
      </Paper>

      {/* Content Types */}
      <Paper sx={{ p: 3, mb: 3 }}>
        <Typography variant="h6" sx={{ mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
          <MaterialIcon name="category" size={24} />
          Content Types
        </Typography>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
          {tags?.content_types.map((type) => (
            <Chip key={type} label={type} variant="outlined" />
          ))}
        </Box>
      </Paper>

      {/* Intents */}
      <Paper sx={{ p: 3, mb: 3 }}>
        <Typography variant="h6" sx={{ mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
          <MaterialIcon name="target" size={24} />
          Intents
        </Typography>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
          {tags?.intents.map((intent) => (
            <Chip key={intent} label={intent} variant="outlined" />
          ))}
        </Box>
      </Paper>

      {/* Configuration Info */}
      <Paper sx={{ p: 3 }}>
        <Typography variant="h6" sx={{ mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
          <MaterialIcon name="info" size={24} />
          Configuration
        </Typography>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Typography variant="body2">
            <strong>API Endpoint:</strong> http://localhost:8000
          </Typography>
          <Typography variant="body2">
            <strong>Screenshots Source:</strong> ~/Desktop
          </Typography>
          <Typography variant="body2">
            <strong>Organized Folder:</strong> ~/Documents/Screenshots
          </Typography>
          <Typography variant="body2">
            <strong>Scheduled Classification:</strong> 5:00 PM daily
          </Typography>
        </Box>
      </Paper>

      {/* Create Project Dialog */}
      <Dialog
        open={createDialog}
        onClose={() => setCreateDialog(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>Create New Project</DialogTitle>
        <DialogContent>
          <Box sx={{ pt: 1 }}>
            <TextField
              autoFocus
              label="Project Name"
              placeholder="e.g., dashboard-redesign"
              value={newProjectName}
              onChange={(e) => setNewProjectName(e.target.value)}
              fullWidth
              helperText="Use lowercase with hyphens (kebab-case)"
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCreateDialog(false)}>Cancel</Button>
          <Button
            onClick={handleCreateProject}
            variant="contained"
            disabled={creating || !newProjectName.trim()}
          >
            {creating ? 'Creating...' : 'Create Project'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Snackbar */}
      <Snackbar
        open={snackbar.open}
        autoHideDuration={4000}
        onClose={() => setSnackbar({ ...snackbar, open: false })}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert
          onClose={() => setSnackbar({ ...snackbar, open: false })}
          severity={snackbar.severity}
          variant="filled"
          sx={{ borderRadius: 3 }}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}
