'use client';

import * as React from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Paper from '@mui/material/Paper';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Alert from '@mui/material/Alert';
import Snackbar from '@mui/material/Snackbar';
import { alpha } from '@mui/material/styles';
import ScreenshotCard from '@/components/ScreenshotCard';
import apiClient, { Screenshot, ClassifyResponse } from '@/lib/api';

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

export default function ClassifyPage() {
  const [screenshots, setScreenshots] = React.useState<Screenshot[]>([]);
  const [currentIndex, setCurrentIndex] = React.useState(0);
  const [loading, setLoading] = React.useState(true);
  const [classifying, setClassifying] = React.useState(false);
  const [, setSaving] = React.useState(false);
  const [classificationData, setClassificationData] = React.useState<ClassifyResponse | null>(null);
  const [snackbar, setSnackbar] = React.useState<{ open: boolean; message: string; severity: 'success' | 'error' }>({
    open: false,
    message: '',
    severity: 'success',
  });

  // Fetch unclassified screenshots
  const fetchScreenshots = React.useCallback(async () => {
    try {
      setLoading(true);
      const data = await apiClient.getUnclassified();
      setScreenshots(data.screenshots);
      setCurrentIndex(0);
      setClassificationData(null);
    } catch (error) {
      console.error('Failed to fetch screenshots:', error);
      setSnackbar({ open: true, message: 'Failed to fetch screenshots', severity: 'error' });
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    fetchScreenshots();
  }, [fetchScreenshots]);

  const currentScreenshot = screenshots[currentIndex];

  // Classify current screenshot
  const handleClassify = async () => {
    if (!currentScreenshot) return;

    try {
      setClassifying(true);
      const data = await apiClient.classify(currentScreenshot.filepath!);
      setClassificationData(data);
    } catch (error) {
      console.error('Failed to classify:', error);
      setSnackbar({ open: true, message: 'Failed to get AI suggestions', severity: 'error' });
    } finally {
      setClassifying(false);
    }
  };

  // Save classification
  const handleSave = async (project: string, contentType: string, intent: string) => {
    if (!currentScreenshot || !classificationData) return;

    try {
      setSaving(true);
      await apiClient.saveClassification({
        screenshot_id: classificationData.screenshot_id,
        project,
        content_type: contentType,
        intent,
        create_project_if_new: true,
      });

      setSnackbar({ open: true, message: 'Screenshot classified and organized!', severity: 'success' });

      // Move to next screenshot
      const newScreenshots = screenshots.filter((_, i) => i !== currentIndex);
      setScreenshots(newScreenshots);
      setClassificationData(null);

      if (currentIndex >= newScreenshots.length && newScreenshots.length > 0) {
        setCurrentIndex(newScreenshots.length - 1);
      }
    } catch (error) {
      console.error('Failed to save:', error);
      setSnackbar({ open: true, message: 'Failed to save classification', severity: 'error' });
    } finally {
      setSaving(false);
    }
  };

  // Skip current screenshot
  const handleSkip = () => {
    setClassificationData(null);
    if (currentIndex < screenshots.length - 1) {
      setCurrentIndex(currentIndex + 1);
    } else if (screenshots.length > 1) {
      setCurrentIndex(0);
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
        <Typography color="text.secondary">Loading screenshots...</Typography>
      </Box>
    );
  }

  if (screenshots.length === 0) {
    return (
      <Box sx={{ maxWidth: 600, mx: 'auto' }}>
        <Typography variant="h4" sx={{ mb: 1 }}>
          Classify Screenshots
        </Typography>
        <Typography variant="body1" color="text.secondary" sx={{ mb: 4 }}>
          Organize your screenshots with AI-powered classification
        </Typography>

        <Paper
          sx={{
            p: 6,
            textAlign: 'center',
            backgroundColor: (theme) => alpha(theme.palette.success.main, 0.05),
          }}
        >
          <MaterialIcon name="check_circle" size={64} />
          <Typography variant="h5" sx={{ mt: 2, mb: 1 }}>
            All caught up!
          </Typography>
          <Typography variant="body1" color="text.secondary" sx={{ mb: 3 }}>
            No unclassified screenshots found. Take some screenshots and they will appear here.
          </Typography>
          <Button
            variant="outlined"
            startIcon={<MaterialIcon name="refresh" size={20} />}
            onClick={fetchScreenshots}
          >
            Refresh
          </Button>
        </Paper>
      </Box>
    );
  }

  return (
    <Box sx={{ maxWidth: 800, mx: 'auto' }}>
      {/* Header */}
      <Box sx={{ mb: 4 }}>
        <Typography variant="h4" sx={{ mb: 1 }}>
          Classify Screenshots
        </Typography>
        <Typography variant="body1" color="text.secondary">
          {screenshots.length} screenshot{screenshots.length !== 1 ? 's' : ''} waiting for classification
        </Typography>
      </Box>

      {/* Progress indicator */}
      <Paper
        sx={{
          p: 2,
          mb: 3,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          backgroundColor: (theme) => alpha(theme.palette.primary.main, 0.05),
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <MaterialIcon name="photo_library" size={20} />
          <Typography variant="body2">
            Viewing {currentIndex + 1} of {screenshots.length}
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button
            size="small"
            disabled={currentIndex === 0}
            onClick={() => {
              setCurrentIndex(currentIndex - 1);
              setClassificationData(null);
            }}
            startIcon={<MaterialIcon name="chevron_left" size={18} />}
          >
            Previous
          </Button>
          <Button
            size="small"
            disabled={currentIndex === screenshots.length - 1}
            onClick={() => {
              setCurrentIndex(currentIndex + 1);
              setClassificationData(null);
            }}
            endIcon={<MaterialIcon name="chevron_right" size={18} />}
          >
            Next
          </Button>
        </Box>
      </Paper>

      {/* Screenshot Card */}
      <Box sx={{ display: 'flex', justifyContent: 'center' }}>
        <ScreenshotCard
          screenshot={currentScreenshot}
          suggestions={classificationData?.suggestions}
          isClassifying={classifying}
          onClassify={handleClassify}
          onSave={handleSave}
          onSkip={handleSkip}
          availableProjects={classificationData?.available_projects || []}
          availableContentTypes={classificationData?.available_content_types || []}
          availableIntents={classificationData?.available_intents || []}
        />
      </Box>

      {/* Quick actions */}
      <Box sx={{ mt: 3, display: 'flex', justifyContent: 'center', gap: 2 }}>
        <Button
          variant="text"
          startIcon={<MaterialIcon name="refresh" size={20} />}
          onClick={fetchScreenshots}
        >
          Refresh List
        </Button>
      </Box>

      {/* Snackbar for notifications */}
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
