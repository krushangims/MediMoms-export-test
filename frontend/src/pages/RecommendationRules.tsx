import PageTitle from '../design/PageTitle';
import { EmptyIcon, emptyPanelSx } from '../design/EmptyState';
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
        <PageTitle hint={"RecommendationRules"}>{title}</PageTitle>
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

// The care team's side: the rules (measure, comparison, threshold, nights, tip), and one person's preview and pinned tips.
const BLANK = { metric: '', comparator: '<', threshold: '', window_days: 7, tip: '', active: true };

const RecommendationRules: React.FC = () => {
  const theme = useTheme();
  const phone = useMediaQuery(theme.breakpoints.down('sm'));
  const [tab, setTab] = useState(0);
  const [canManage, setCanManage] = useState(false);
  const [metrics, setMetrics] = useState<any[]>([]);
  const [rules, setRules] = useState<any[] | null>(null);
  const [people, setPeople] = useState<any[]>([]);
  const [person, setPerson] = useState('');
  const [preview, setPreview] = useState<any | null>(null);
  const [draft, setDraft] = useState<any | null>(null);
  const [pinText, setPinText] = useState('');
  const [removing, setRemoving] = useState<any | null>(null);
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const loadRules = () => api.get('/api/recommend/rules').then(r => setRules(listOf(r.data)))
    .catch(e => { setRules([]); setError(errorOf(e, 'feature.err_load', BY_STATUS)); });
  const loadPreview = (pid = person) => { if (!pid) { setPreview(null); return; }
    api.get('/api/recommend/for/' + pid).then(r => setPreview(r.data)).catch(e => { setPreview(null); setError(errorOf(e, 'feature.err_load', BY_STATUS)); }); };
  useEffect(() => {
    api.get('/api/recommend/status').then(r => setCanManage(!!r.data?.can_manage)).catch(() => {});
    api.get('/api/recommend/metrics').then(r => setMetrics(listOf(r.data))).catch(() => {});
    api.get('/api/recommend/people').then(r => setPeople(listOf(r.data))).catch(() => setPeople([]));
    loadRules();
  }, []);
  useEffect(() => { loadPreview(); }, [person]);
  const run = async (fn: () => Promise<any>, after: () => void, inForm = false) => {
    setBusy(true); if (inForm) setFormError(''); else setError('');
    try { await fn(); after(); }
    catch (e) { if (inForm) setFormError(errorOf(e, 'feature.err_save', BY_STATUS)); else setError(errorOf(e, 'feature.err_save', BY_STATUS)); }
    setBusy(false);
  };
  const unit = (m: string) => (metrics.find(x => x.key === m)?.unit || '');
  const labelOf = (m: string) => (metrics.find(x => x.key === m)?.label || m);
  const saveRule = () => {
    const b = { metric: draft.metric, comparator: draft.comparator, threshold: Number(draft.threshold), window_days: Number(draft.window_days), tip: draft.tip, active: !!draft.active };
    run(() => draft.id ? api.put('/api/recommend/rules/' + draft.id, b) : api.post('/api/recommend/rules', b), () => { setDraft(null); loadRules(); loadPreview(); }, true);
  };
  const toggle = (r: any) => run(() => api.put('/api/recommend/rules/' + r.id, { metric: r.metric, comparator: r.comparator, threshold: r.threshold, window_days: r.window_days, tip: r.tip, active: !r.active }), () => { loadRules(); loadPreview(); });
  const hasGeneral = (rules || []).some(r => r.general);
  return (
    <Page title="Recommendation rules" sub={t('rc.staff_intro')}
      action={canManage && tab === 0 ? <Button variant="contained" startIcon={<AddOutlined />} onClick={() => { setFormError(''); setDraft({ ...BLANK, metric: metrics[0]?.key || '' }); }}>{t('rc.add_rule')}</Button> : undefined}>
      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}
      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2, borderBottom: 1, borderColor: 'divider' }} variant="scrollable" allowScrollButtonsMobile>
        <Tab label={t('rc.tab_rules') + (rules ? ' (' + rules.filter(r => r.active).length + ')' : '')} />
        <Tab label={t('rc.tab_person')} />
      </Tabs>
      {tab === 0 && <>
        {hasGeneral && <Alert severity="warning" variant="outlined" sx={{ mb: 2 }}>{t('rc.general_note')}</Alert>}
        {rules === null ? <LinearProgress aria-label={t('common.loading')} />
          : rules.length === 0 ? (
            <Paper variant="outlined" sx={emptyPanelSx}>
              <EmptyIcon><TipsAndUpdatesOutlined /></EmptyIcon>
              <Typography sx={{ fontWeight: 600 }}>{t('rc.rules_empty_title')}</Typography>
              <Typography variant="body2" color="text.secondary">{t('rc.rules_empty')}</Typography>
            </Paper>
          ) : (
            <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' } }}>
              {rules.map(r => (
                <Paper key={r.id} variant="outlined" sx={{ p: 2, borderRadius: 3, opacity: r.active ? 1 : 0.6 }}>
                  <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start' }}>
                    <Box sx={{ minWidth: 0, flex: 1 }}>
                      <Typography variant="body2" sx={{ fontWeight: 700 }}>{t('rc.when', { label: r.label, cmp: t(CMP[r.comparator] || ''), value: r.threshold + (r.unit ? ' ' + r.unit : ''), days: r.window_days })}</Typography>
                      <Typography sx={{ mt: 0.5 }}>{r.tip}</Typography>
                      <Box sx={{ display: 'flex', gap: 0.75, mt: 1, flexWrap: 'wrap' }}>
                        {r.general && <Chip size="small" color="warning" variant="outlined" label={t('rc.general')} />}
                        <Chip size="small" variant="outlined" label={t('rc.source_' + (r.source || 'diary'))} />
                      </Box>
                    </Box>
                    {canManage && <Box sx={{ display: 'flex', alignItems: 'center' }}>
                      <Tooltip title={r.active ? t('rc.switch_off') : t('rc.switch_on')}><Switch checked={!!r.active} onChange={() => toggle(r)} inputProps={{ 'aria-label': t('rc.switch_on') }} /></Tooltip>
                      <IconButton aria-label={t('common.edit')} onClick={() => { setFormError(''); setDraft({ ...r }); }}><EditOutlined /></IconButton>
                      <IconButton aria-label={t('common.delete')} onClick={() => setRemoving({ kind: 'rule', x: r })}><DeleteOutline /></IconButton>
                    </Box>}
                  </Box>
                </Paper>
              ))}
            </Box>
          )}
      </>}
      {tab === 1 && <>
        <TextField select size="small" label={t('rc.person')} value={person} onChange={e => setPerson(e.target.value)} sx={{ minWidth: 260, maxWidth: '100%', mb: 2 }}>
          {people.map(p => <MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>)}
        </TextField>
        {!person ? <Alert severity="info">{t('rc.pick_person')}</Alert> : preview === null ? <LinearProgress aria-label={t('common.loading')} /> : <>
          {canManage && <Paper variant="outlined" sx={{ p: 2, borderRadius: 3, mb: 2 }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>{t('rc.pin_title')}</Typography>
            <Box sx={{ display: 'flex', gap: 1.5, flexDirection: { xs: 'column', sm: 'row' } }}>
              <TextField fullWidth multiline minRows={1} size="small" label={t('rc.pin_tip')} value={pinText} inputProps={{ maxLength: 1000 }} onChange={e => setPinText(e.target.value)} />
              <Button variant="contained" startIcon={<PushPinOutlined />} disabled={busy || pinText.trim().length < 5}
                onClick={() => run(() => api.post('/api/recommend/pins', { person_id: person, tip: pinText }), () => { setPinText(''); loadPreview(); })}>{t('rc.pin')}</Button>
            </Box>
          </Paper>}
          <Typography component="h2" variant="subtitle1" sx={{ fontWeight: 700, mb: 1 }}>{t('rc.preview_title')}</Typography>
          {preview.tips.length === 0 && preview.pinned.length === 0 ? <Alert severity="info">{t('rc.preview_empty')}</Alert> : (
            <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' } }}>
              {preview.pinned.map((p: any) => <PinCard key={'p' + p.id} p={p} action={canManage ? <IconButton aria-label={t('rc.unpin')} onClick={() => setRemoving({ kind: 'pin', x: p })}><DeleteOutline /></IconButton> : undefined} />)}
              {preview.tips.map((x: any) => <TipCard key={'r' + x.rule_id} x={x} />)}
            </Box>
          )}
          <Waiting w={preview.waiting || []} />
        </>}
      </>}

      <Dialog open={!!draft} onClose={() => setDraft(null)} fullWidth maxWidth="sm" fullScreen={phone}>
        <DialogTitle>{draft?.id ? t('rc.edit_rule') : t('rc.add_rule')}</DialogTitle>
        {draft && <DialogContent dividers sx={{ display: 'grid', gap: 2 }}>
          {formError && <Alert severity="error">{formError}</Alert>}
          <TextField select required label={t('rc.f_metric')} value={draft.metric} onChange={e => setDraft({ ...draft, metric: e.target.value })}>
            {metrics.map(m => <MenuItem key={m.key} value={m.key}>{m.label}{m.unit ? ' (' + m.unit + ')' : ''}</MenuItem>)}
          </TextField>
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr 1fr', sm: '1fr 1fr 1fr' } }}>
            <TextField select label={t('rc.f_cmp')} value={draft.comparator} onChange={e => setDraft({ ...draft, comparator: e.target.value })}>
              {Object.keys(CMP).map(c => <MenuItem key={c} value={c}>{t(CMP[c])}</MenuItem>)}
            </TextField>
            <TextField required type="number" label={t('rc.f_threshold') + (unit(draft.metric) ? ' (' + unit(draft.metric) + ')' : '')} value={draft.threshold} onChange={e => setDraft({ ...draft, threshold: e.target.value })} />
            <TextField type="number" label={t('rc.f_days')} value={draft.window_days} inputProps={{ min: 3, max: 90 }} onChange={e => setDraft({ ...draft, window_days: e.target.value })} />
          </Box>
          <TextField required multiline minRows={2} label={t('rc.f_tip')} value={draft.tip} inputProps={{ maxLength: 1000 }} onChange={e => setDraft({ ...draft, tip: e.target.value })}
            helperText={draft.metric ? t('rc.f_tip_hint', { label: labelOf(draft.metric) }) : ''} />
          <FormControlLabel control={<Switch checked={!!draft.active} onChange={e => setDraft({ ...draft, active: e.target.checked })} />} label={t('rc.active')} />
        </DialogContent>}
        <DialogActions>
          <Button onClick={() => setDraft(null)}>{t('common.cancel')}</Button>
          <Button variant="contained" disabled={busy || !draft?.metric || draft?.threshold === '' || (draft?.tip || '').trim().length < 5} onClick={saveRule}>{t('common.save')}</Button>
        </DialogActions>
      </Dialog>
      <Confirm open={!!removing} title={removing?.kind === 'pin' ? t('rc.unpin') : t('rc.delete_rule')}
        body={removing?.kind === 'pin' ? t('rc.unpin_body') : t('rc.delete_rule_body')} yes={t('common.delete')}
        onYes={() => run(() => removing.kind === 'pin' ? api.delete('/api/recommend/pins/' + removing.x.id) : api.delete('/api/recommend/rules/' + removing.x.id),
          () => { setRemoving(null); loadRules(); loadPreview(); })} onNo={() => setRemoving(null)} />
    </Page>
  );
};

export default RecommendationRules;
