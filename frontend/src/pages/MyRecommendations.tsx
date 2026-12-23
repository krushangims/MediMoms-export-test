import PageTitle from '../design/PageTitle';
import React, { useEffect, useState } from 'react';
import { Box, Typography, Paper, Alert, Button, Chip, TextField, MenuItem, Dialog, DialogTitle, DialogContent,
         DialogActions, Switch, FormControlLabel, LinearProgress, CircularProgress, Tabs, Tab, Tooltip,
         IconButton, useMediaQuery } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import TipsAndUpdatesOutlined from '@mui/icons-material/TipsAndUpdatesOutlined';
import PushPinOutlined from '@mui/icons-material/PushPinOutlined';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import HourglassEmptyOutlined from '@mui/icons-material/HourglassEmptyOutlined';
import AutoAwesomeOutlined from '@mui/icons-material/AutoAwesomeOutlined';
import AddOutlined from '@mui/icons-material/AddOutlined';
import EditOutlined from '@mui/icons-material/EditOutlined';
import DeleteOutline from '@mui/icons-material/DeleteOutline';
import api from '../api';
import { fmtDate, t } from '../i18n';

// The server's status says what went wrong; the words are in this app's languages.
const errorOf = (e: any, fallback: string, byStatus?: Record<number, string>) => {
  const st = e?.response?.status;
  if (!st) return t('b12.server_down');
  return t((byStatus && byStatus[st]) || fallback);
};
const listOf = (d: any): any[] => (Array.isArray(d) ? d : Array.isArray(d?.items) ? d.items : []);
const PRINT_CSS = '@media print { body * { visibility: hidden !important; } .print-area, .print-area * { visibility: visible !important; } .print-area { position: fixed; left: 0; top: 0; width: 100%; } }';
const Page: React.FC<{ title: string; sub?: string; action?: React.ReactNode; children: React.ReactNode }> = ({ title, sub, action, children }) => (
  <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 1280 }}>
    <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 2, mb: 2, flexWrap: 'wrap' }}>
      <Box sx={{ minWidth: 0 }}>
        <PageTitle hint={"MyRecommendations"}>{title}</PageTitle>
        {sub && <Typography variant="body2" color="text.secondary">{sub}</Typography>}
      </Box>
      {action}
    </Box>
    {children}
  </Box>
);
const Confirm: React.FC<{ open: boolean; title: string; body: string; yes: string; onYes: () => void; onNo: () => void }> = ({ open, title, body, yes, onYes, onNo }) => (
  <Dialog open={open} onClose={onNo} fullWidth maxWidth="xs">
    <DialogTitle>{title}</DialogTitle>
    <DialogContent><Typography color="text.secondary">{body}</Typography></DialogContent>
    <DialogActions>
      <Button onClick={onNo}>{t('common.cancel')}</Button>
      <Button color="error" variant="contained" onClick={onYes}>{yes}</Button>
    </DialogActions>
  </Dialog>
);

const BY_STATUS = { 403: 'feature.err_forbidden', 404: 'rc.err_missing', 422: 'rc.err_invalid', 429: 'rc.err_busy' };
const longDay = (s?: string | null) => (s ? fmtDate(s, { dateStyle: 'medium' }) : '');
const CMP: Record<string, string> = { '<': 'rc.cmp_lt', '<=': 'rc.cmp_le', '>': 'rc.cmp_gt', '>=': 'rc.cmp_ge' };

// One tip: what to do, and why it was given (the person's own number against the rule).
const TipCard: React.FC<{ x: any }> = ({ x }) => {
  const theme = useTheme();
  return (
    <Paper variant="outlined" sx={{ p: { xs: 1.75, md: 2.25 }, borderRadius: 3, display: 'flex', gap: 1.75, alignItems: 'flex-start',
      background: `linear-gradient(135deg, ${alpha(theme.palette.primary.main, 0.05)}, transparent 60%)` }}>
      <Box sx={{ width: 44, height: 44, borderRadius: 2, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
        bgcolor: alpha(theme.palette.primary.main, 0.12) }}><TipsAndUpdatesOutlined color="primary" /></Box>
      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Typography sx={{ fontWeight: 700, lineHeight: 1.35 }}>{x.tip}</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}><b>{t('rc.why')}</b> {x.why}</Typography>
        {x.general && <Chip size="small" variant="outlined" label={t('rc.general')} sx={{ mt: 1 }} />}
      </Box>
    </Paper>
  );
};

const PinCard: React.FC<{ p: any; action?: React.ReactNode }> = ({ p, action }) => {
  const theme = useTheme();
  return (
    <Paper variant="outlined" sx={{ p: { xs: 1.75, md: 2.25 }, borderRadius: 3, display: 'flex', gap: 1.75, alignItems: 'flex-start',
      borderColor: alpha(theme.palette.secondary.main, 0.4), bgcolor: alpha(theme.palette.secondary.main, 0.04) }}>
      <Box sx={{ width: 44, height: 44, borderRadius: 2, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
        bgcolor: alpha(theme.palette.secondary.main, 0.12) }}><PushPinOutlined color="secondary" /></Box>
      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Typography sx={{ fontWeight: 700, lineHeight: 1.35, whiteSpace: 'pre-wrap' }}>{p.tip}</Typography>
        <Typography variant="caption" color="text.secondary">{t('rc.pinned_by', { by: p.by_name || '—', date: longDay(p.created_at) })}</Typography>
      </Box>
      {action}
    </Paper>
  );
};

const Waiting: React.FC<{ w: any[] }> = ({ w }) => w.length === 0 ? null : (
  <Paper variant="outlined" sx={{ p: 2, borderRadius: 3, borderStyle: 'dashed', mt: 2 }}>
    <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', mb: 0.75 }}><HourglassEmptyOutlined fontSize="small" color="action" />
      <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>{t('rc.waiting_title')}</Typography></Box>
    {w.map(x => <Typography key={x.rule_id} variant="body2" color="text.secondary">{t('rc.waiting_line', { label: x.label, nights: x.nights, needed: x.needed, days: x.window_days })}</Typography>)}
  </Paper>
);

// The person's own tips: from their care team, and from the clinic's rules with the reason for each.
const MyRecommendations: React.FC = () => {
  const theme = useTheme();
  const [data, setData] = useState<any | null>(null);
  const [ai, setAi] = useState<any>(null);
  const [error, setError] = useState('');
  const [plain, setPlain] = useState<any | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    api.get('/api/recommend/status').then(r => setAi(r.data?.ai || null)).catch(() => {});
    api.get('/api/recommend/mine').then(r => setData(r.data))
      .catch(e => { setData({ tips: [], waiting: [], pinned: [] }); setError(errorOf(e, 'feature.err_load', BY_STATUS)); });
  }, []);
  const simplify = async () => {
    setBusy(true);
    try { const r = await api.post('/api/recommend/mine/plain'); setPlain(r.data); }
    catch (e) { setError(errorOf(e, 'feature.err_load', BY_STATUS)); }
    setBusy(false);
  };
  if (data === null) return <Box sx={{ p: 4, display: 'flex', justifyContent: 'center' }}><CircularProgress aria-label={t('common.loading')} /></Box>;
  const empty = data.tips.length === 0 && data.pinned.length === 0;
  return (
    <Page title="My recommendations" sub={t('rc.mine_intro')}
      action={ai?.available && !empty ? <Button variant="outlined" startIcon={<AutoAwesomeOutlined />} disabled={busy} onClick={simplify}>{t('rc.simplify')}</Button> : undefined}>
      <Alert severity="info" icon={<InfoOutlined />} sx={{ mb: 2 }}>{t('rc.not_diagnosis')}</Alert>
      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}
      {plain && <Paper variant="outlined" sx={{ p: 2, borderRadius: 3, mb: 2 }}>
        <Chip size="small" icon={<AutoAwesomeOutlined />} color={plain.is_mock ? 'default' : 'primary'} label={plain.is_mock ? t('rc.not_ai') : t('rc.ai_written', { model: plain.model })} sx={{ mb: 1 }} />
        <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>{plain.text || t('rc.nothing_yet')}</Typography>
      </Paper>}
      {empty ? (
        <Paper variant="outlined" sx={{ p: 5, textAlign: 'center', borderRadius: 3, borderStyle: 'dashed' }}>
          <Box sx={{ width: 64, height: 64, mx: 'auto', mb: 1.5, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: alpha(theme.palette.primary.main, 0.1) }}>
            <TipsAndUpdatesOutlined color="primary" sx={{ fontSize: 32 }} />
          </Box>
          <Typography sx={{ fontWeight: 600 }}>{t('rc.mine_empty_title')}</Typography>
          <Typography variant="body2" color="text.secondary">{t('rc.mine_empty')}</Typography>
        </Paper>
      ) : (
        <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' } }}>
          {data.pinned.map((p: any) => <PinCard key={'p' + p.id} p={p} />)}
          {data.tips.map((x: any) => <TipCard key={'r' + x.rule_id} x={x} />)}
        </Box>
      )}
      <Waiting w={data.waiting || []} />
    </Page>
  );
};

export default MyRecommendations;
