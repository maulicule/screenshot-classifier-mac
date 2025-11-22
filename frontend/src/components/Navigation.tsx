'use client';

import * as React from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Box from '@mui/material/Box';
import Drawer from '@mui/material/Drawer';
import AppBar from '@mui/material/AppBar';
import Toolbar from '@mui/material/Toolbar';
import List from '@mui/material/List';
import Typography from '@mui/material/Typography';
import ListItem from '@mui/material/ListItem';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import IconButton from '@mui/material/IconButton';
import Badge from '@mui/material/Badge';
import { useTheme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';

const drawerWidth = 280;

interface NavItem {
  label: string;
  icon: string;
  path: string;
  badge?: number;
}

const navItems: NavItem[] = [
  { label: 'Classify', icon: 'auto_fix_high', path: '/' },
  { label: 'Batch', icon: 'photo_library', path: '/batch' },
  { label: 'History', icon: 'history', path: '/history' },
  { label: 'Settings', icon: 'settings', path: '/settings' },
];

function MaterialIcon({ name, filled = false }: { name: string; filled?: boolean }) {
  return (
    <span
      className="material-symbols-rounded"
      style={{
        fontVariationSettings: filled ? "'FILL' 1" : "'FILL' 0",
        fontSize: 24,
      }}
    >
      {name}
    </span>
  );
}

export default function Navigation({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [unclassifiedCount, setUnclassifiedCount] = React.useState(0);

  // Fetch unclassified count
  React.useEffect(() => {
    const fetchCount = async () => {
      try {
        const response = await fetch('http://localhost:8000/unclassified');
        const data = await response.json();
        setUnclassifiedCount(data.count);
      } catch (error) {
        console.error('Failed to fetch unclassified count:', error);
      }
    };

    fetchCount();
    const interval = setInterval(fetchCount, 30000); // Refresh every 30 seconds
    return () => clearInterval(interval);
  }, []);

  const handleDrawerToggle = () => {
    setMobileOpen(!mobileOpen);
  };

  const drawer = (
    <Box sx={{ overflow: 'auto', py: 2 }}>
      <Box sx={{ px: 3, py: 2, mb: 1 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <MaterialIcon name="screenshot_region" filled />
          <Typography variant="h6" sx={{ fontWeight: 500 }}>
            Screenshot Classifier
          </Typography>
        </Box>
      </Box>
      <List>
        {navItems.map((item) => {
          const isSelected = pathname === item.path;
          const showBadge = item.path === '/' && unclassifiedCount > 0;

          return (
            <ListItem key={item.path} disablePadding>
              <ListItemButton
                selected={isSelected}
                onClick={() => {
                  router.push(item.path);
                  if (isMobile) setMobileOpen(false);
                }}
                sx={{
                  minHeight: 56,
                  px: 3,
                }}
              >
                <ListItemIcon sx={{ minWidth: 40 }}>
                  {showBadge ? (
                    <Badge badgeContent={unclassifiedCount} color="error" max={99}>
                      <MaterialIcon name={item.icon} filled={isSelected} />
                    </Badge>
                  ) : (
                    <MaterialIcon name={item.icon} filled={isSelected} />
                  )}
                </ListItemIcon>
                <ListItemText
                  primary={item.label}
                  primaryTypographyProps={{
                    fontWeight: isSelected ? 600 : 400,
                  }}
                />
              </ListItemButton>
            </ListItem>
          );
        })}
      </List>
    </Box>
  );

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh' }}>
      {/* Mobile App Bar */}
      {isMobile && (
        <AppBar
          position="fixed"
          sx={{
            display: { md: 'none' },
          }}
        >
          <Toolbar>
            <IconButton
              color="inherit"
              aria-label="open drawer"
              edge="start"
              onClick={handleDrawerToggle}
              sx={{ mr: 2 }}
            >
              <MaterialIcon name="menu" />
            </IconButton>
            <Typography variant="h6" noWrap component="div" sx={{ fontWeight: 500 }}>
              Screenshot Classifier
            </Typography>
          </Toolbar>
        </AppBar>
      )}

      {/* Drawer */}
      <Box
        component="nav"
        sx={{ width: { md: drawerWidth }, flexShrink: { md: 0 } }}
      >
        {/* Mobile drawer */}
        <Drawer
          variant="temporary"
          open={mobileOpen}
          onClose={handleDrawerToggle}
          ModalProps={{ keepMounted: true }}
          sx={{
            display: { xs: 'block', md: 'none' },
            '& .MuiDrawer-paper': {
              boxSizing: 'border-box',
              width: drawerWidth,
              backgroundColor: 'background.default',
            },
          }}
        >
          {drawer}
        </Drawer>

        {/* Desktop drawer */}
        <Drawer
          variant="permanent"
          sx={{
            display: { xs: 'none', md: 'block' },
            '& .MuiDrawer-paper': {
              boxSizing: 'border-box',
              width: drawerWidth,
              backgroundColor: 'background.default',
              borderRight: '1px solid',
              borderColor: 'divider',
            },
          }}
          open
        >
          {drawer}
        </Drawer>
      </Box>

      {/* Main content */}
      <Box
        component="main"
        sx={{
          flexGrow: 1,
          p: 3,
          width: { md: `calc(100% - ${drawerWidth}px)` },
          mt: { xs: 8, md: 0 },
          backgroundColor: 'background.default',
          minHeight: '100vh',
        }}
      >
        {children}
      </Box>
    </Box>
  );
}
