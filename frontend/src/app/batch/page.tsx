'use client';

import * as React from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Paper from '@mui/material/Paper';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Checkbox from '@mui/material/Checkbox';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import LinearProgress from '@mui/material/LinearProgress';
import Alert from '@mui/material/Alert';
import Snackbar from '@mui/material/Snackbar';
import { alpha } from '@mui/material/styles';
import apiClient, { Screenshot, ClassificationSuggestion } from '@/lib/api';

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

interface BatchItem {
  screenshot: Screenshot;
  suggestions: ClassificationSuggestion | null;
  selected: boolean;
  status: 'pending' | 'classifying' | 'classified' | 'saving' | 'saved' | 'error';
  error?: string;
}

export default function BatchPage() {
  const [items, setItems] = React.useState<BatchItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [processing, setProcessing] = React.useState(false);
  const [progress, setProgress] = React.useState(0);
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
      setItems(
        data.screenshots.map((s) => ({
          screenshot: s,
          suggestions: null,
          selected: true,
          status: 'pending',
        }))
      );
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

  // Toggle selection
  const toggleSelect = (index: number) => {
    setItems((prev) =>
      prev.map((item, i) => (i === index ? { ...item, selected: !item.selected } : item))
    );
  };

  // Select all
  const selectAll = () => {
    setItems((prev) => prev.map((item) => ({ ...item, selected: true })));
  };

  // Deselect all
  const deselectAll = () => {
    setItems((prev) => prev.map((item) => ({ ...item, selected: false })));
  };

  // Classify all selected
  const classifySelected = async () => {
    const selectedItems = items.filter((item) => item.selected && item.status === 'pending');
    if (selectedItems.length === 0) return;

    setProcessing(true);
    setProgress(0);

    for (let i = 0; i < selectedItems.length; i++) {
      const item = selectedItems[i];
      const index = items.findIndex((it) => it.screenshot.id === item.screenshot.id);

      // Update status to classifying
      setItems((prev) =>
        prev.map((it, idx) => (idx === index ? { ...it, status: 'classifying' } : it))
      );

      try {
        const data = await apiClient.classify(item.screenshot.filepath!);
        setItems((prev) =>
          prev.map((it, idx) =>
            idx === index
              ? { ...it, suggestions: data.suggestions, status: 'classified' }
              : it
          )
        );
      } catch {
        setItems((prev) =>
          prev.map((it, idx) =>
            idx === index ? { ...it, status: 'error', error: 'Failed to classify' } : it
          )
        );
      }

      setProgress(((i + 1) / selectedItems.length) * 100);
    }

    setProcessing(false);
    setSnackbar({
      open: true,
      message: `Classified ${selectedItems.length} screenshots`,
      severity: 'success',
    });
  };

  // Save all classified
  const saveAllClassified = async () => {
    const classifiedItems = items.filter((item) => item.status === 'classified' && item.suggestions);
    if (classifiedItems.length === 0) return;

    setProcessing(true);
    setProgress(0);

    let savedCount = 0;
    for (let i = 0; i < classifiedItems.length; i++) {
      const item = classifiedItems[i];
      const index = items.findIndex((it) => it.screenshot.id === item.screenshot.id);

      setItems((prev) =>
        prev.map((it, idx) => (idx === index ? { ...it, status: 'saving' } : it))
      );

      try {
        await apiClient.saveClassification({
          screenshot_id: item.screenshot.id,
          project: item.suggestions!.project,
          content_type: item.suggestions!.content_type,
          intent: item.suggestions!.intent,
          create_project_if_new: true,
        });

        setItems((prev) =>
          prev.map((it, idx) => (idx === index ? { ...it, status: 'saved' } : it))
        );
        savedCount++;
      } catch {
        setItems((prev) =>
          prev.map((it, idx) =>
            idx === index ? { ...it, status: 'error', error: 'Failed to save' } : it
          )
        );
      }

      setProgress(((i + 1) / classifiedItems.length) * 100);
    }

    setProcessing(false);

    // Remove saved items
    setTimeout(() => {
      setItems((prev) => prev.filter((it) => it.status !== 'saved'));
    }, 1000);

    setSnackbar({
      open: true,
      message: `Saved ${savedCount} screenshots`,
      severity: 'success',
    });
  };

  const selectedCount = items.filter((item) => item.selected).length;
  const classifiedCount = items.filter((item) => item.status === 'classified').length;
  const pendingCount = items.filter((item) => item.status === 'pending').length;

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

  return (
    <Box>
      {/* Header */}
      <Box sx={{ mb: 4 }}>
        <Typography variant="h4" sx={{ mb: 1 }}>
          Batch Classification
        </Typography>
        <Typography variant="body1" color="text.secondary">
          Classify multiple screenshots at once with AI assistance
        </Typography>
      </Box>

      {items.length === 0 ? (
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
            No unclassified screenshots found.
          </Typography>
          <Button
            variant="outlined"
            startIcon={<MaterialIcon name="refresh" size={20} />}
            onClick={fetchScreenshots}
          >
            Refresh
          </Button>
        </Paper>
      ) : (
        <>
          {/* Action bar */}
          <Paper
            sx={{
              p: 2,
              mb: 3,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 2,
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              <Button size="small" onClick={selectAll}>
                Select All
              </Button>
              <Button size="small" onClick={deselectAll}>
                Deselect All
              </Button>
              <Typography variant="body2" color="text.secondary">
                {selectedCount} of {items.length} selected
              </Typography>
            </Box>
            <Box sx={{ display: 'flex', gap: 1 }}>
              <Button
                variant="outlined"
                onClick={classifySelected}
                disabled={processing || pendingCount === 0}
                startIcon={<MaterialIcon name="psychology" size={20} />}
              >
                Classify Selected ({pendingCount})
              </Button>
              <Button
                variant="contained"
                onClick={saveAllClassified}
                disabled={processing || classifiedCount === 0}
                startIcon={<MaterialIcon name="save" size={20} />}
              >
                Save All ({classifiedCount})
              </Button>
            </Box>
          </Paper>

          {/* Progress bar */}
          {processing && (
            <Box sx={{ mb: 3 }}>
              <LinearProgress variant="determinate" value={progress} sx={{ borderRadius: 2 }} />
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1, textAlign: 'center' }}>
                Processing... {Math.round(progress)}%
              </Typography>
            </Box>
          )}

          {/* Grid of screenshots */}
          <Box sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(3, 1fr)' },
            gap: 2
          }}>
            {items.map((item, index) => (
              <Box key={item.screenshot.id}>
                <Card
                  sx={{
                    height: '100%',
                    opacity: item.status === 'saved' ? 0.5 : 1,
                    border: item.selected ? '2px solid' : '2px solid transparent',
                    borderColor: item.selected ? 'primary.main' : 'transparent',
                  }}
                >
                  {/* Thumbnail */}
                  <Box
                    sx={{
                      height: 120,
                      backgroundColor: (theme) => alpha(theme.palette.primary.main, 0.05),
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      position: 'relative',
                    }}
                  >
                    {item.status === 'classifying' || item.status === 'saving' ? (
                      <CircularProgress size={32} />
                    ) : (
                      <MaterialIcon name="image" size={48} />
                    )}
                    <Checkbox
                      checked={item.selected}
                      onChange={() => toggleSelect(index)}
                      sx={{ position: 'absolute', top: 4, left: 4 }}
                    />
                  </Box>

                  <CardContent sx={{ pb: 1 }}>
                    <Typography variant="body2" noWrap title={item.screenshot.original_filename}>
                      {item.screenshot.original_filename}
                    </Typography>

                    {/* Status chip */}
                    <Box sx={{ mt: 1 }}>
                      {item.status === 'pending' && (
                        <Chip size="small" label="Pending" color="default" />
                      )}
                      {item.status === 'classifying' && (
                        <Chip size="small" label="Classifying..." color="info" />
                      )}
                      {item.status === 'classified' && item.suggestions && (
                        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                          <Chip size="small" label={item.suggestions.project} color="primary" />
                          <Chip size="small" label={item.suggestions.intent} color="success" />
                        </Box>
                      )}
                      {item.status === 'saving' && (
                        <Chip size="small" label="Saving..." color="warning" />
                      )}
                      {item.status === 'saved' && (
                        <Chip size="small" label="Saved" color="success" icon={<MaterialIcon name="check" size={16} />} />
                      )}
                      {item.status === 'error' && (
                        <Chip size="small" label={item.error || 'Error'} color="error" />
                      )}
                    </Box>
                  </CardContent>
                </Card>
              </Box>
            ))}
          </Box>
        </>
      )}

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
