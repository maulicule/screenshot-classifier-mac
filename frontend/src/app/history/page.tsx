'use client';

import * as React from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Paper from '@mui/material/Paper';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import TextField from '@mui/material/TextField';
import MenuItem from '@mui/material/MenuItem';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import Alert from '@mui/material/Alert';
import Snackbar from '@mui/material/Snackbar';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TablePagination from '@mui/material/TablePagination';
import IconButton from '@mui/material/IconButton';
import { alpha } from '@mui/material/styles';
import apiClient, { Screenshot, Project, TagsResponse } from '@/lib/api';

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

export default function HistoryPage() {
  const [screenshots, setScreenshots] = React.useState<Screenshot[]>([]);
  const [projects, setProjects] = React.useState<Project[]>([]);
  const [tags, setTags] = React.useState<TagsResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [filterProject, setFilterProject] = React.useState<string>('');
  const [page, setPage] = React.useState(0);
  const [rowsPerPage, setRowsPerPage] = React.useState(25);
  const [totalCount, setTotalCount] = React.useState(0);
  const [editDialog, setEditDialog] = React.useState<{
    open: boolean;
    screenshot: Screenshot | null;
  }>({ open: false, screenshot: null });
  const [editForm, setEditForm] = React.useState({
    project: '',
    content_type: '',
    intent: '',
  });
  const [saving, setSaving] = React.useState(false);
  const [snackbar, setSnackbar] = React.useState<{ open: boolean; message: string; severity: 'success' | 'error' }>({
    open: false,
    message: '',
    severity: 'success',
  });

  // Fetch data
  const fetchData = React.useCallback(async () => {
    try {
      setLoading(true);
      const [historyData, projectsData, tagsData] = await Promise.all([
        apiClient.getHistory({
          limit: rowsPerPage,
          offset: page * rowsPerPage,
          project: filterProject || undefined,
        }),
        apiClient.getProjects(),
        apiClient.getTags(),
      ]);
      setScreenshots(historyData.screenshots);
      setTotalCount(historyData.count);
      setProjects(projectsData.projects);
      setTags(tagsData);
    } catch (error) {
      console.error('Failed to fetch data:', error);
      setSnackbar({ open: true, message: 'Failed to fetch history', severity: 'error' });
    } finally {
      setLoading(false);
    }
  }, [page, rowsPerPage, filterProject]);

  React.useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Open edit dialog
  const handleEdit = (screenshot: Screenshot) => {
    setEditForm({
      project: screenshot.project || '',
      content_type: screenshot.content_type || '',
      intent: screenshot.intent || '',
    });
    setEditDialog({ open: true, screenshot });
  };

  // Save edit
  const handleSaveEdit = async () => {
    if (!editDialog.screenshot) return;

    try {
      setSaving(true);
      await apiClient.reclassify(editDialog.screenshot.id, {
        project: editForm.project,
        content_type: editForm.content_type,
        intent: editForm.intent,
        move_file: true,
      });

      setSnackbar({ open: true, message: 'Screenshot updated successfully', severity: 'success' });
      setEditDialog({ open: false, screenshot: null });
      fetchData();
    } catch (error) {
      console.error('Failed to update:', error);
      setSnackbar({ open: true, message: 'Failed to update screenshot', severity: 'error' });
    } finally {
      setSaving(false);
    }
  };

  // Format date
  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return '-';
    try {
      return new Date(dateStr).toLocaleString();
    } catch {
      return dateStr;
    }
  };

  if (loading && screenshots.length === 0) {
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
        <Typography color="text.secondary">Loading history...</Typography>
      </Box>
    );
  }

  return (
    <Box>
      {/* Header */}
      <Box sx={{ mb: 4 }}>
        <Typography variant="h4" sx={{ mb: 1 }}>
          Classification History
        </Typography>
        <Typography variant="body1" color="text.secondary">
          View and edit past classifications
        </Typography>
      </Box>

      {/* Filters */}
      <Paper sx={{ p: 2, mb: 3 }}>
        <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
          <TextField
            select
            label="Filter by Project"
            value={filterProject}
            onChange={(e) => {
              setFilterProject(e.target.value);
              setPage(0);
            }}
            size="small"
            sx={{ minWidth: 200 }}
          >
            <MenuItem value="">All Projects</MenuItem>
            {projects.map((project) => (
              <MenuItem key={project.id} value={project.name}>
                {project.name}
              </MenuItem>
            ))}
          </TextField>
          <Button
            variant="outlined"
            size="small"
            onClick={() => {
              setFilterProject('');
              setPage(0);
            }}
            startIcon={<MaterialIcon name="clear" size={18} />}
          >
            Clear Filter
          </Button>
          <Box sx={{ flexGrow: 1 }} />
          <Button
            variant="text"
            onClick={fetchData}
            startIcon={<MaterialIcon name="refresh" size={20} />}
          >
            Refresh
          </Button>
        </Box>
      </Paper>

      {screenshots.length === 0 ? (
        <Paper
          sx={{
            p: 6,
            textAlign: 'center',
            backgroundColor: (theme) => alpha(theme.palette.primary.main, 0.05),
          }}
        >
          <MaterialIcon name="history" size={64} />
          <Typography variant="h5" sx={{ mt: 2, mb: 1 }}>
            No history yet
          </Typography>
          <Typography variant="body1" color="text.secondary">
            Classified screenshots will appear here.
          </Typography>
        </Paper>
      ) : (
        <Paper>
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Filename</TableCell>
                  <TableCell>Project</TableCell>
                  <TableCell>Content Type</TableCell>
                  <TableCell>Intent</TableCell>
                  <TableCell>Classified</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {screenshots.map((screenshot) => (
                  <TableRow key={screenshot.id} hover>
                    <TableCell>
                      <Typography variant="body2" noWrap sx={{ maxWidth: 200 }} title={screenshot.new_filename || screenshot.original_filename}>
                        {screenshot.new_filename || screenshot.original_filename}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Chip label={screenshot.project || '-'} size="small" color="primary" variant="outlined" />
                    </TableCell>
                    <TableCell>
                      <Chip label={screenshot.content_type || '-'} size="small" color="secondary" variant="outlined" />
                    </TableCell>
                    <TableCell>
                      <Chip label={screenshot.intent || '-'} size="small" color="success" variant="outlined" />
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" color="text.secondary">
                        {formatDate(screenshot.classified_at)}
                      </Typography>
                    </TableCell>
                    <TableCell align="right">
                      <IconButton size="small" onClick={() => handleEdit(screenshot)}>
                        <MaterialIcon name="edit" size={20} />
                      </IconButton>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
          <TablePagination
            component="div"
            count={totalCount}
            page={page}
            onPageChange={(_, newPage) => setPage(newPage)}
            rowsPerPage={rowsPerPage}
            onRowsPerPageChange={(e) => {
              setRowsPerPage(parseInt(e.target.value, 10));
              setPage(0);
            }}
            rowsPerPageOptions={[10, 25, 50, 100]}
          />
        </Paper>
      )}

      {/* Edit Dialog */}
      <Dialog
        open={editDialog.open}
        onClose={() => setEditDialog({ open: false, screenshot: null })}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>Edit Classification</DialogTitle>
        <DialogContent>
          <Box sx={{ pt: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Typography variant="body2" color="text.secondary">
              {editDialog.screenshot?.original_filename}
            </Typography>
            <TextField
              select
              label="Project"
              value={editForm.project}
              onChange={(e) => setEditForm({ ...editForm, project: e.target.value })}
              fullWidth
            >
              {tags?.projects.map((project) => (
                <MenuItem key={project} value={project}>
                  {project}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              label="Content Type"
              value={editForm.content_type}
              onChange={(e) => setEditForm({ ...editForm, content_type: e.target.value })}
              fullWidth
            >
              {tags?.content_types.map((type) => (
                <MenuItem key={type} value={type}>
                  {type}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              label="Intent"
              value={editForm.intent}
              onChange={(e) => setEditForm({ ...editForm, intent: e.target.value })}
              fullWidth
            >
              {tags?.intents.map((intent) => (
                <MenuItem key={intent} value={intent}>
                  {intent}
                </MenuItem>
              ))}
            </TextField>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditDialog({ open: false, screenshot: null })}>Cancel</Button>
          <Button onClick={handleSaveEdit} variant="contained" disabled={saving}>
            {saving ? 'Saving...' : 'Save Changes'}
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
