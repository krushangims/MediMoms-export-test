import React from 'react';
import { Box, Typography } from '@mui/material';
import { useAppTheme } from '../hooks/useAppTheme';

const SECTIONS: { title: string; body: string }[] = [
  { title: 'What we collect', body: 'Your account details, pregnancy and maternal health records, baby vaccination and growth records, appointments, messages and files you or your care team upload.' },
  { title: 'Why we use it', body: 'To provide your care: appointments, reminders, care plans, records and secure messaging between you and your doctor.' },
  { title: 'Who can see it', body: 'You and the care team treating you. Every access to health records is logged.' },
  { title: 'Your rights', body: 'You can ask to see, correct, export or delete your data, and withdraw consent, as allowed under HIPAA (USA), UK GDPR (UK), PIPEDA (Canada) and the DPDP Act (India).' },
  { title: 'Contact', body: 'For any privacy request, contact the clinic running this MediMoms service.' },
];

const PrivacyPage: React.FC = () => {
  const theme = useAppTheme();
  return (
    <Box sx={{ p: 3, maxWidth: 900, mx: 'auto', bgcolor: theme.background, minHeight: '100vh', fontFamily: theme.fontFamily }}>
      <Typography variant="h4" sx={{ fontWeight: 700, color: theme.text, mb: 1 }}>Privacy Notice</Typography>
      <Typography sx={{ color: theme.textSecondary, mb: 3 }}>How MediMoms handles your personal and health information.</Typography>
      {SECTIONS.map(s => (
        <Box key={s.title} sx={{ mb: 2, p: 2, bgcolor: theme.surface, border: `1px solid ${theme.border}`, borderRadius: theme.borderRadius + 'px' }}>
          <Typography sx={{ fontWeight: 600, color: theme.text, mb: 0.5 }}>{s.title}</Typography>
          <Typography sx={{ color: theme.textSecondary }}>{s.body}</Typography>
        </Box>
      ))}
    </Box>
  );
};

export default PrivacyPage;
