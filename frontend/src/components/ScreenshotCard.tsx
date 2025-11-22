'use client';

import * as React from 'react';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import CardActions from '@mui/material/CardActions';
import Typography from '@mui/material/Typography';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Box from '@mui/material/Box';
import Skeleton from '@mui/material/Skeleton';
import LinearProgress from '@mui/material/LinearProgress';
import { alpha } from '@mui/material/styles';
import { getImageUrl } from '@/lib/api';
import type { Screenshot, ClassificationSuggestion } from '@/lib/api';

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

interface ScreenshotCardProps {
  screenshot: Screenshot;
  suggestions?: ClassificationSuggestion | null;
  isLoading?: boolean;
  isClassifying?: boolean;
  onClassify?: () => void;
  onSave?: (project: string, contentType: string, intent: string) => void;
  onSkip?: () => void;
  availableProjects?: string[];
  availableContentTypes?: string[];
  availableIntents?: string[];
}

export default function ScreenshotCard({
  screenshot,
  suggestions,
  isLoading = false,
  isClassifying = false,
  onClassify,
  onSave,
  onSkip,
  availableProjects = [],
  availableContentTypes = [],
  availableIntents = [],
}: ScreenshotCardProps) {
  const [selectedProject, setSelectedProject] = React.useState<string>('');
  const [selectedContentType, setSelectedContentType] = React.useState<string>('');
  const [selectedIntent, setSelectedIntent] = React.useState<string>('');
  const [imageError, setImageError] = React.useState(false);

  // Reset image error when screenshot changes
  React.useEffect(() => {
    setImageError(false);
  }, [screenshot.id, screenshot.filepath]);

  // Update selections when suggestions change
  React.useEffect(() => {
    if (suggestions) {
      setSelectedProject(suggestions.project);
      setSelectedContentType(suggestions.content_type);
      setSelectedIntent(suggestions.intent);
    }
  }, [suggestions]);

  const handleSave = () => {
    if (onSave && selectedProject && selectedContentType && selectedIntent) {
      onSave(selectedProject, selectedContentType, selectedIntent);
    }
  };

  const isReadyToSave = selectedProject && selectedContentType && selectedIntent;

  // Format timestamp for display
  const formatTimestamp = (timestamp: string | null) => {
    if (!timestamp) return '';
    // timestamp format: YYYYMMDD-HHMMSS
    const match = timestamp.match(/(\d{4})(\d{2})(\d{2})-(\d{2})(\d{2})(\d{2})/);
    if (match) {
      const [, year, month, day, hour, minute] = match;
      return `${month}/${day}/${year} ${hour}:${minute}`;
    }
    return timestamp;
  };

  return (
    <Card
      sx={{
        maxWidth: 600,
        width: '100%',
        backgroundColor: 'background.paper',
      }}
    >
      {/* Image Preview */}
      <Box
        sx={{
          width: '100%',
          height: 300,
          backgroundColor: (theme) => alpha(theme.palette.primary.main, 0.05),
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
          position: 'relative',
        }}
      >
        {isClassifying && (
          <LinearProgress
            sx={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
            }}
          />
        )}
        {imageError || !screenshot.filepath ? (
          <Box sx={{ textAlign: 'center', color: 'text.secondary' }}>
            <MaterialIcon name="broken_image" size={48} />
            <Typography variant="body2" sx={{ mt: 1 }}>
              Preview unavailable
            </Typography>
          </Box>
        ) : (
          <Box
            component="img"
            src={getImageUrl(screenshot.filepath)}
            alt={screenshot.original_filename}
            onError={(e) => {
              console.error('Image load error:', screenshot.filepath, e);
              setImageError(true);
            }}
            onLoad={() => console.log('Image loaded:', screenshot.filepath)}
            sx={{
              maxWidth: '100%',
              maxHeight: '100%',
              objectFit: 'contain',
            }}
          />
        )}
      </Box>

      <CardContent>
        {/* Filename and timestamp */}
        <Typography variant="body2" color="text.secondary" gutterBottom>
          {formatTimestamp(screenshot.timestamp)}
        </Typography>
        <Typography variant="h6" component="div" sx={{ mb: 2, wordBreak: 'break-word' }}>
          {screenshot.original_filename}
        </Typography>

        {/* Classification Section */}
        {isLoading ? (
          <Box>
            <Skeleton variant="text" width="60%" />
            <Skeleton variant="rectangular" height={40} sx={{ mt: 1, borderRadius: 2 }} />
            <Skeleton variant="rectangular" height={40} sx={{ mt: 1, borderRadius: 2 }} />
            <Skeleton variant="rectangular" height={40} sx={{ mt: 1, borderRadius: 2 }} />
          </Box>
        ) : suggestions ? (
          <Box>
            {/* Confidence indicator */}
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
              <MaterialIcon name="psychology" size={20} />
              <Typography variant="body2" color="text.secondary">
                AI Confidence: {Math.round(suggestions.confidence * 100)}%
              </Typography>
            </Box>

            {/* Project Selection */}
            <Box sx={{ mb: 2 }}>
              <Typography variant="overline" color="text.secondary">
                Project
              </Typography>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 0.5 }}>
                {[suggestions.project, ...availableProjects.filter(p => p !== suggestions.project)].slice(0, 6).map((project) => (
                  <Chip
                    key={project}
                    label={project}
                    onClick={() => setSelectedProject(project)}
                    color={selectedProject === project ? 'primary' : 'default'}
                    variant={selectedProject === project ? 'filled' : 'outlined'}
                    sx={{ fontWeight: selectedProject === project ? 600 : 400 }}
                  />
                ))}
              </Box>
            </Box>

            {/* Content Type Selection */}
            <Box sx={{ mb: 2 }}>
              <Typography variant="overline" color="text.secondary">
                Content Type
              </Typography>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 0.5 }}>
                {[suggestions.content_type, ...availableContentTypes.filter(c => c !== suggestions.content_type)].map((type) => (
                  <Chip
                    key={type}
                    label={type}
                    onClick={() => setSelectedContentType(type)}
                    color={selectedContentType === type ? 'secondary' : 'default'}
                    variant={selectedContentType === type ? 'filled' : 'outlined'}
                    size="small"
                    sx={{ fontWeight: selectedContentType === type ? 600 : 400 }}
                  />
                ))}
              </Box>
            </Box>

            {/* Intent Selection */}
            <Box sx={{ mb: 2 }}>
              <Typography variant="overline" color="text.secondary">
                Intent
              </Typography>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 0.5 }}>
                {[suggestions.intent, ...availableIntents.filter(i => i !== suggestions.intent)].map((intent) => (
                  <Chip
                    key={intent}
                    label={intent}
                    onClick={() => setSelectedIntent(intent)}
                    color={selectedIntent === intent ? 'success' : 'default'}
                    variant={selectedIntent === intent ? 'filled' : 'outlined'}
                    size="small"
                    sx={{ fontWeight: selectedIntent === intent ? 600 : 400 }}
                  />
                ))}
              </Box>
            </Box>

            {/* AI Reasoning */}
            {suggestions.reasoning && (
              <Box
                sx={{
                  p: 2,
                  backgroundColor: (theme) => alpha(theme.palette.primary.main, 0.05),
                  borderRadius: 2,
                  mt: 2,
                }}
              >
                <Typography variant="body2" color="text.secondary">
                  <MaterialIcon name="lightbulb" size={16} /> {suggestions.reasoning}
                </Typography>
              </Box>
            )}
          </Box>
        ) : (
          <Box sx={{ textAlign: 'center', py: 3 }}>
            <MaterialIcon name="auto_fix_high" size={48} />
            <Typography variant="body1" color="text.secondary" sx={{ mt: 1 }}>
              Click Analyze to get AI suggestions
            </Typography>
          </Box>
        )}
      </CardContent>

      <CardActions sx={{ px: 2, pb: 2, justifyContent: 'space-between' }}>
        <Button
          variant="text"
          onClick={onSkip}
          startIcon={<MaterialIcon name="skip_next" size={20} />}
        >
          Skip
        </Button>
        <Box sx={{ display: 'flex', gap: 1 }}>
          {!suggestions && (
            <Button
              variant="outlined"
              onClick={onClassify}
              disabled={isClassifying}
              startIcon={<MaterialIcon name="psychology" size={20} />}
            >
              {isClassifying ? 'Analyzing...' : 'Analyze'}
            </Button>
          )}
          {suggestions && (
            <Button
              variant="contained"
              onClick={handleSave}
              disabled={!isReadyToSave}
              startIcon={<MaterialIcon name="check" size={20} />}
            >
              Save & Organize
            </Button>
          )}
        </Box>
      </CardActions>
    </Card>
  );
}
