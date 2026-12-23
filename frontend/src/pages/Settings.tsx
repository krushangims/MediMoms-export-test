import React, { useEffect, useState } from 'react';
import { Box, Typography, Button, Switch, FormControlLabel, Alert, Paper, CircularProgress, TextField } from '@mui/material';
import SecurityIcon from '@mui/icons-material/Security';
import DownloadIcon from '@mui/icons-material/Download';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import { useAppTheme } from '../hooks/useAppTheme';
import api from '../api';
import LanguageSwitcher from '../components/LanguageSwitcher';
import { LANGS, useT } from '../i18n';

type MfaStatus = { enabled: boolean; backup_codes_left: number; required?: boolean };
type MfaRolePolicy = { role: string; required: boolean };

const TwoStepCard: React.FC<{ card: any }> = ({ card }) => {
  const theme = useAppTheme();
  const { t } = useT();
  const [status, setStatus] = useState<MfaStatus | null>(null);
  const [setup, setSetup] = useState<{ secret: string; qr: string | null } | null>(null);
  const [code, setCode] = useState('');
  const [backup, setBackup] = useState<string[]>([]);
  const [turningOff, setTurningOff] = useState(false);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = () => api.get('/api/auth/mfa/status').then(r => setStatus(r.data)).catch(() => setStatus(null));
  useEffect(() => { load(); }, []);
  // Admins only: which roles must use two-step sign-in. Anyone else gets 403 and sees nothing.
  const [policy, setPolicy] = useState<MfaRolePolicy[] | null>(null);
  useEffect(() => { api.get('/api/auth/mfa/policy').then(r => setPolicy(r.data || [])).catch(() => setPolicy(null)); }, []);
  const setRequired = async (role: string, required: boolean) => {
    setError('');
    try {
      await api.put('/api/auth/mfa/policy', { role, required });
      setPolicy(p => (p || []).map(x => x.role === role ? { ...x, required } : x));
      load();
    } catch (e) { fail(e); }
  };
  const fail = (e: any) => setError(typeof e?.response?.data?.detail === 'string' ? e.response.data.detail : 'Something went wrong. Please try again.');

  const start = async () => {
    setBusy(true); setError('');
    try {
      const r = await api.post('/api/auth/mfa/setup');
      setSetup({ secret: r.data.secret, qr: r.data.qr || null });
      setCode('');
    } catch (e) { fail(e); }
    setBusy(false);
  };
  const confirm = async () => {
    setBusy(true); setError('');
    try {
      const r = await api.post('/api/auth/mfa/confirm', { code: code.trim() });
      setBackup(r.data.backup_codes || []);
      setSetup(null); setCode('');
      load();
    } catch (e) { fail(e); }
    setBusy(false);
  };
  const turnOff = async () => {
    setBusy(true); setError('');
    try {
      await api.post('/api/auth/mfa/disable', { password, code: code.trim() });
      setTurningOff(false); setPassword(''); setCode('');
      load();
    } catch (e) { fail(e); }
    setBusy(false);
  };
  const download = () => {
    const blob = new Blob([backup.join('\n') + '\n'], { type: 'text/plain' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'backup-codes.txt';
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const grouped = (s: string) => (s.match(/.{1,4}/g) || []).join(' ');
  const mono = { fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace' };

  if (status === null) return null;
  return (
    <Paper elevation={0} sx={card}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
        <SecurityIcon sx={{ color: theme.primary }} />
        <Typography component="h2" sx={{ fontSize: '1rem', fontWeight: 600, color: theme.text }}>{t('settings.mfa_title')}</Typography>
      </Box>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {status.required && !status.enabled && (
        <Alert severity="warning" sx={{ mb: 2 }}>{t('settings.mfa_required_for_you')}</Alert>
      )}

      {backup.length > 0 ? (
        <Box>
          <Typography sx={{ fontWeight: 600, color: theme.text, mb: 0.5 }}>{t('settings.mfa_backup_title')}</Typography>
          <Typography sx={{ color: theme.textSecondary, fontSize: '0.85rem', mb: 1.5 }}>{t('settings.mfa_backup_intro')}</Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1, mb: 2, maxWidth: 320 }}>
            {backup.map(c => <Typography key={c} sx={{ ...mono, fontSize: '0.95rem', color: theme.text }}>{c}</Typography>)}
          </Box>
          <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
            <Button variant="outlined" startIcon={<DownloadIcon />} onClick={download} sx={{ textTransform: 'none' }}>{t('settings.mfa_download')}</Button>
            <Button variant="contained" onClick={() => setBackup([])} sx={{ textTransform: 'none' }}>{t('settings.mfa_saved')}</Button>
          </Box>
        </Box>
      ) : status.enabled ? (
        <Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
            <CheckCircleIcon sx={{ color: 'success.main', fontSize: 20 }} />
            <Typography sx={{ color: theme.text }}>{t('settings.mfa_on')}</Typography>
          </Box>
          <Typography sx={{ color: theme.textSecondary, fontSize: '0.85rem', mb: 2 }}>{t('settings.mfa_backup_left')}: {status.backup_codes_left}</Typography>
          {turningOff ? (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, maxWidth: 320 }}>
              <TextField size="small" type="password" label={t('settings.mfa_password')} value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" />
              <TextField size="small" label={t('settings.mfa_confirm_code')} value={code} onChange={e => setCode(e.target.value)} inputProps={{ inputMode: 'numeric', maxLength: 12 }} autoComplete="one-time-code" />
              <Box sx={{ display: 'flex', gap: 1.5 }}>
                <Button variant="contained" color="error" disabled={busy || !password || code.trim().length < 6} onClick={turnOff} sx={{ textTransform: 'none' }}>{t('settings.mfa_turn_off')}</Button>
                <Button variant="text" onClick={() => { setTurningOff(false); setPassword(''); setCode(''); setError(''); }} sx={{ textTransform: 'none' }}>{t('settings.mfa_cancel')}</Button>
              </Box>
            </Box>
          ) : (
            <Button variant="outlined" color="error" onClick={() => setTurningOff(true)} sx={{ textTransform: 'none' }}>{t('settings.mfa_turn_off')}</Button>
          )}
        </Box>
      ) : setup ? (
        <Box>
          <Typography sx={{ color: theme.textSecondary, fontSize: '0.85rem', mb: 1.5 }}>{t('settings.mfa_scan')}</Typography>
          {setup.qr
            ? <Box component="img" src={setup.qr} alt="QR code" sx={{ width: 180, height: 180, border: `1px solid ${theme.border}`, borderRadius: 1, bgcolor: '#fff', p: 1, mb: 1.5 }} />
            : <Alert severity="info" sx={{ mb: 1.5 }}>{t('settings.mfa_no_qr')}</Alert>}
          <Typography sx={{ color: theme.textSecondary, fontSize: '0.8rem' }}>{t('settings.mfa_key')}</Typography>
          <Typography sx={{ ...mono, fontSize: '1rem', color: theme.text, wordBreak: 'break-all', mb: 2 }}>{grouped(setup.secret)}</Typography>
          <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', alignItems: 'center' }}>
            <TextField size="small" label={t('settings.mfa_confirm_code')} value={code} onChange={e => setCode(e.target.value)} autoFocus
              inputProps={{ inputMode: 'numeric', maxLength: 6, style: { letterSpacing: '0.3em', ...mono } }} autoComplete="one-time-code" />
            <Button variant="contained" disabled={busy || code.trim().length !== 6} onClick={confirm} sx={{ textTransform: 'none' }}>{t('settings.mfa_confirm')}</Button>
            <Button variant="text" onClick={() => { setSetup(null); setCode(''); setError(''); }} sx={{ textTransform: 'none' }}>{t('settings.mfa_cancel')}</Button>
          </Box>
        </Box>
      ) : (
        <Box>
          <Typography sx={{ color: theme.textSecondary, fontSize: '0.85rem', mb: 2 }}>{t('settings.mfa_off_intro')}</Typography>
          <Button variant="contained" startIcon={<SecurityIcon />} disabled={busy} onClick={start} sx={{ textTransform: 'none' }}>{t('settings.mfa_turn_on')}</Button>
        </Box>
      )}

      {policy && policy.length > 0 && (
        <Box sx={{ mt: 3, pt: 2, borderTop: `1px solid ${theme.border}` }}>
          <Typography sx={{ fontWeight: 600, color: theme.text, mb: 0.5 }}>{t('settings.mfa_policy_title')}</Typography>
          <Typography sx={{ color: theme.textSecondary, fontSize: '0.85rem', mb: 1 }}>{t('settings.mfa_policy_intro')}</Typography>
          {policy.map(p => (
            <FormControlLabel key={p.role} sx={{ display: 'flex' }} label={p.role.replace(/_/g, ' ')}
              control={<Switch checked={p.required} onChange={e => setRequired(p.role, e.target.checked)} />} />
          ))}
        </Box>
      )}
    </Paper>
  );
};

type Prefs = { email_notifications: boolean; sms_notifications: boolean };
const ON: Prefs = { email_notifications: true, sms_notifications: true };

const Settings: React.FC = () => {
  const theme = useAppTheme();
  const { t } = useT();
  const [saved, setSaved] = useState<Prefs>(ON);
  const [prefs, setPrefs] = useState<Prefs>(ON);
  // What the server can really send. Nothing configured: nothing to turn off.
  const [channels, setChannels] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [done, setDone] = useState(false);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    Promise.all([
      api.get('/api/settings').then(r => {
        const p = { ...ON, ...(r?.data || {}) };
        setSaved(p); setPrefs(p);
      }).catch(() => setLoadFailed(true)),
      api.get('/api/notify/channels').then(r => setChannels(r?.data?.channels || [])).catch(() => setChannels([])),
    ]).finally(() => setLoading(false));
  }, []);

  const email = channels.includes('email');
  const sms = channels.includes('sms');
  const changed = prefs.email_notifications !== saved.email_notifications
    || prefs.sms_notifications !== saved.sms_notifications;

  const handleSave = async () => {
    setSaving(true);
    setFailed(false);
    try {
      const r = await api.put('/api/settings', prefs);
      const p = { ...ON, ...(r?.data || prefs) };
      setSaved(p); setPrefs(p);
      setDone(true);
      setTimeout(() => setDone(false), 3000);
    } catch {
      setFailed(true);
    }
    setSaving(false);
  };

  const card = { p: 3, mb: 3, borderRadius: theme.borderRadius + 'px', border: `1px solid ${theme.border}`, bgcolor: theme.surface };

  return (
    <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 1280, bgcolor: theme.background, minHeight: '100vh', fontFamily: theme.fontFamily }}>
      <Typography component="h1" sx={{ fontSize: '1.5rem', fontWeight: 600, letterSpacing: '-0.01em', color: theme.text }}>Settings</Typography>
      <Typography sx={{ color: theme.textSecondary, fontSize: '0.9375rem', mt: 0.5, mb: 3 }}>Your preferences, privacy and account security.</Typography>
      {done && <Alert severity="success" sx={{ mb: 2 }}>Settings saved successfully</Alert>}
      {failed && <Alert severity="error" sx={{ mb: 2 }}>Could not save. Please try again.</Alert>}
      {loadFailed && <Alert severity="warning" sx={{ mb: 2 }}>Your saved settings could not be loaded.</Alert>}

      <Paper elevation={0} sx={card}>
        <Typography component="h2" sx={{ fontSize: '1rem', fontWeight: 600, color: theme.text, mb: 1 }}>Notifications</Typography>
        {loading ? <CircularProgress size={20} /> : (email || sms) ? (
          <>
            {/* The same lines the "Notices sent" screen shows (notify_layer). */}
            <Typography sx={{ color: theme.textSecondary, fontSize: '0.85rem', mb: 1.5 }}>
              {email && sms ? <>People are told by email and text message when something new is waiting. They say only that, never the details.</> : email ? <>People are told by email when something new is waiting. The email says only that, never the details.</> : <>People are told by text message when something new is waiting. The text says only that, never the details.</>}
            </Typography>
            {email && <FormControlLabel sx={{ display: 'flex' }} label="Email"
              control={<Switch checked={prefs.email_notifications} onChange={e => setPrefs({ ...prefs, email_notifications: e.target.checked })} />} />}
            {sms && <FormControlLabel sx={{ display: 'flex' }} label="Text message"
              control={<Switch checked={prefs.sms_notifications} onChange={e => setPrefs({ ...prefs, sms_notifications: e.target.checked })} />} />}
          </>
        ) : (
          <Typography sx={{ color: theme.textSecondary, fontSize: '0.9rem' }}>
            Nobody is emailed or texted yet: people see new things when they sign in.
          </Typography>
        )}
      </Paper>

      <TwoStepCard card={card} />

      {/* The app's real language. With one language there is nothing to pick. */}
      {LANGS.length > 1 && (
        <Paper elevation={0} sx={card}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
            <Typography sx={{ color: theme.textSecondary, fontSize: '0.9rem', minWidth: 90 }}>{t('nav.language')}</Typography>
            <LanguageSwitcher color={theme.text} />
          </Box>
        </Paper>
      )}

      {(email || sms) && (
        <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
          <Button variant="contained" onClick={handleSave} disabled={saving || !changed}
            sx={{ bgcolor: theme.primary, textTransform: 'none', fontWeight: 600, borderRadius: theme.borderRadius + 'px', '&:hover': { bgcolor: theme.primary, opacity: 0.9 } }}>
            {saving ? 'Saving...' : 'Save Changes'}
          </Button>
          <Button variant="outlined" onClick={() => setPrefs(saved)} disabled={!changed}
            sx={{ textTransform: 'none', fontWeight: 600, borderRadius: theme.borderRadius + 'px', borderColor: theme.border, color: theme.textSecondary }}>
            Cancel
          </Button>
        </Box>
      )}
    </Box>
  );
};

export default Settings;
