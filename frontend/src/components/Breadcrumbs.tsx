import React from 'react';
import { Breadcrumbs as MuiBreadcrumbs, Link, Typography, Box } from '@mui/material';
import { useLocation, Link as RouterLink } from 'react-router-dom';
import NavigateNextIcon from '@mui/icons-material/NavigateNext';

const NAV_LABELS: Record<string, string> = {
  "/": "Welcome",
  "/analysis": "Analysis",
  "/assistant": "Assistant",
  "/audit-logging": "Audit Trail",
  "/book-visit": "Book a visit",
  "/care-plans": "Care plans",
  "/cycle-timelines": "Cycle & pregnancy",
  "/dashboard": "Dashboard",
  "/data-privacy": "Data Privacy",
  "/encryption": "Security & Encryption",
  "/features": "Features",
  "/growth-charts": "Growth charts",
  "/health-records": "Health Records",
  "/help": "Help",
  "/immunizations": "Immunizations",
  "/login": "Login",
  "/maternity": "Maternity",
  "/medication-adherence": "Medication adherence",
  "/medication-reminders": "Medication Reminders",
  "/messages": "Messages",
  "/my-cycle": "My cycle",
  "/my-growth": "My child's growth",
  "/my-home": "My Home",
  "/my-medicines": "Today's medicines",
  "/my-plan": "My plan",
  "/my-progress": "My progress",
  "/my-recommendations": "My recommendations",
  "/my-reminders": "My reminders",
  "/my-vaccinations": "My vaccinations",
  "/my-video-visits": "My video visits",
  "/notices-sent": "Notices sent",
  "/notifications": "Notifications",
  "/patient-hub": "Patient Hub",
  "/patients": "Patients",
  "/pediatric-care": "Pediatric Care",
  "/pricing": "Pricing",
  "/profile": "Profile",
  "/progress": "Progress",
  "/public-health": "Public Health",
  "/recommendation-rules": "Recommendation rules",
  "/reminders-board": "Reminders",
  "/schedule-board": "Schedule",
  "/settings": "Settings",
  "/signup": "Signup",
  "/telemedicine": "Telemedicine",
  "/uploads": "Uploads",
  "/video-visits": "Video visits",
  "/working-hours": "Working hours",
};

const Breadcrumbs: React.FC = () => {
  const location = useLocation();
  const segments = location.pathname.split('/').filter(Boolean);
  if (segments.length === 0) return null;

  return (
    <Box sx={{ mb: 2 }}>
      <MuiBreadcrumbs separator={<NavigateNextIcon fontSize="small" />} sx={{ fontSize: '0.8rem' }}>
        <Link component={RouterLink} to="/home" underline="hover" color="inherit">Home</Link>
        {segments.map((seg, i) => {
          const path = '/' + segments.slice(0, i + 1).join('/');
          // `\b` — a single backslash here is a Python escape for BACKSPACE,
          // so this shipped as /\x08\w/g, which matches nothing: every
          // breadcrumb read `Home > medical intake` in lowercase.
          const label = NAV_LABELS[path] || seg.replace(/-/g, ' ')
            .replace(/\b\w/g, c => c.toUpperCase());
          const isLast = i === segments.length - 1;
          return isLast
            ? <Typography key={path} color="text.primary" sx={{ fontSize: '0.8rem', fontWeight: 600 }}>{label}</Typography>
            : <Link key={path} component={RouterLink} to={path} underline="hover" color="inherit">{label}</Link>;
        })}
      </MuiBreadcrumbs>
    </Box>
  );
};

export default Breadcrumbs;
