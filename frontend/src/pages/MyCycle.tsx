import PageTitle from '../design/PageTitle';
import React, { useEffect, useState } from 'react';
import { Alert, Autocomplete, Box, Button, Checkbox, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle,
         FormControlLabel, FormGroup, IconButton, MenuItem, Paper, TextField, Tooltip, Typography, useMediaQuery } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import WaterDropOutlined from '@mui/icons-material/WaterDropOutlined';
import PregnantWomanOutlined from '@mui/icons-material/PregnantWomanOutlined';
import CalendarMonthOutlined from '@mui/icons-material/CalendarMonthOutlined';
import AddOutlined from '@mui/icons-material/AddOutlined';
import EditOutlined from '@mui/icons-material/EditOutlined';
import DeleteOutline from '@mui/icons-material/DeleteOutline';
import EventOutlined from '@mui/icons-material/EventOutlined';
import api from '../api';
import { fmtDate, fmtNumber, t } from '../i18n';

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
        <PageTitle hint={"MyCycle"}>{title}</PageTitle>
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

const BY_STATUS: Record<number, string> = { 403: 'feature.err_forbidden', 404: 's5.err_missing', 409: 's5.err_conflict',
  413: 's5.err_too_big', 415: 's5.err_type', 422: 's5.err_invalid' };
// A date the server sends as YYYY-MM-DD is that day wherever the browser is.
const dayOf = (s?: string | null) => {
  if (!s) return '—';
  const [y, m, d] = String(s).slice(0, 10).split('-').map(Number);
  return y ? fmtDate(new Date(y, (m || 1) - 1, d || 1), { dateStyle: 'medium' }) : '—';
};
const whenOf = (s?: string | null) => (s ? fmtDate(s, { dateStyle: 'medium', timeStyle: 'short' }) : '—');
const todayYmd = () => { const d = new Date(); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-'); };
const PersonPicker: React.FC<{ url: string; value: any; onChange: (p: any) => void; label: string }> = ({ url, value, onChange, label }) => {
  const [opts, setOpts] = useState<any[]>([]);
  const find = (q: string) => api.get(url, { params: { q } }).then(r => setOpts(listOf(r.data))).catch(() => setOpts([]));
  useEffect(() => { find(''); }, [url]);
  return (
    <Autocomplete size="small" options={opts} value={value} sx={{ minWidth: 240, maxWidth: '100%' }}
      getOptionLabel={(o: any) => o?.name || ''} isOptionEqualToValue={(a: any, b: any) => String(a.id) === String(b.id)}
      onChange={(_e, v) => onChange(v)} onInputChange={(_e, v, why) => { if (why === 'input') find(v); }}
      noOptionsText={t('common.no_results')} renderInput={p => <TextField {...p} label={label} />} />
  );
};
// the designed pages' empty panel: the icon on a tinted circle over a soft tint (2026-12-07)
const Empty: React.FC<{ icon: React.ReactNode; title: string; body?: string }> = ({ icon, title, body }) => (
  <Paper variant="outlined" sx={(th: any) => ({ p: { xs: 3, md: 5 }, textAlign: 'center', borderRadius: '16px', borderStyle: 'dashed', boxShadow: 'none',
                                                background: `linear-gradient(180deg, ${th.palette.primary.main}0D 0%, ${th.palette.background.paper} 70%)` })}>
    <Box sx={(th: any) => ({ width: 64, height: 64, mx: 'auto', mb: 1.5, borderRadius: '50%', display: 'flex', alignItems: 'center',
                             justifyContent: 'center', color: 'primary.main', background: `${th.palette.primary.main}1F`, '& svg': { fontSize: 30 } })}>{icon}</Box>
    <Typography sx={{ fontWeight: 600 }}>{title}</Typography>
    {body && <Typography variant="body2" color="text.secondary">{body}</Typography>}
  </Paper>
);

const FLOWS = ['spotting', 'light', 'medium', 'heavy'];
const SYMPTOMS = ['cramps', 'headache', 'bloating', 'breast_tenderness', 'mood', 'fatigue', 'acne', 'back_pain', 'nausea'];
const TRI_COLOR = ['', 'info', 'secondary', 'success'] as const;

const Tile: React.FC<{ label: string; value: string; sub?: string }> = ({ label, value, sub }) => {
  const theme = useTheme();
  return (
    <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 3, minWidth: 0, background: `linear-gradient(135deg, ${alpha(theme.palette.primary.main, 0.06)}, transparent 70%)` }}>
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>{label}</Typography>
      <Typography sx={{ fontWeight: 800, fontSize: '1.2rem' }}>{value}</Typography>
      {sub && <Typography variant="caption" color="text.secondary">{sub}</Typography>}
    </Paper>
  );
};

// The 40-week line: three trimesters, today's place, the due date at the end.
const PregnancyCard: React.FC<{ p: any; action?: React.ReactNode }> = ({ p, action }) => {
  const theme = useTheme();
  const at = Math.min(100, (p.ga_days / 280) * 100);
  const seg = (from: number, to: number, c: string) => <Box sx={{ position: 'absolute', top: 0, bottom: 0, left: (from / 280 * 100) + '%', width: ((to - from) / 280 * 100) + '%', bgcolor: alpha(c, 0.22) }} />;
  return (
    <Paper variant="outlined" sx={{ p: { xs: 2, md: 2.5 }, borderRadius: 3, mb: 2 }}>
      <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap', mb: 2 }}>
        <Box sx={{ width: 52, height: 52, borderRadius: 3, display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: alpha(theme.palette.primary.main, 0.1) }}>
          <PregnantWomanOutlined color="primary" />
        </Box>
        <Box sx={{ flex: '1 1 200px', minWidth: 0 }}>
          <Typography sx={{ fontWeight: 800, fontSize: '1.5rem' }}>{t('cy.ga', { w: p.weeks, d: p.days })}</Typography>
          <Typography variant="body2" color="text.secondary">{t('cy.edd_x', { date: dayOf(p.edd) })} · {p.days_to_due >= 0 ? t('cy.days_to_due', { n: p.days_to_due }) : t('cy.days_past_due', { n: -p.days_to_due })}</Typography>
        </Box>
        <Chip color={TRI_COLOR[p.trimester] as any} label={t('cy.trimester_' + p.trimester)} />
        {action}
      </Box>
      <Box sx={{ position: 'relative', height: 14, borderRadius: 7, overflow: 'hidden', bgcolor: theme.palette.action.hover }} role="img" aria-label={t('cy.ga', { w: p.weeks, d: p.days })}>
        {seg(0, 98, theme.palette.info.main)}{seg(98, 196, theme.palette.secondary.main)}{seg(196, 280, theme.palette.success.main)}
        <Box sx={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: at + '%', bgcolor: alpha(theme.palette.primary.main, 0.55) }} />
      </Box>
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', mt: 0.75 }}>
        <Typography variant="caption" color="text.secondary">{t('cy.trimester_1')}</Typography>
        <Typography variant="caption" color="text.secondary" sx={{ textAlign: 'center' }}>{t('cy.t2_from', { date: dayOf(p.t2_from) })}</Typography>
        <Typography variant="caption" color="text.secondary" sx={{ textAlign: 'right' }}>{t('cy.t3_from', { date: dayOf(p.t3_from) })}</Typography>
      </Box>
      <Box sx={{ mt: 1.5, display: 'grid', gap: 0.5 }}>
        <Typography variant="body2">{p.basis === 'confirmed'
          ? t('cy.basis_confirmed', { name: p.confirmed_by_name || '—', date: whenOf(p.confirmed_at) })
          : t('cy.basis_lmp', { date: dayOf(p.lmp) })}</Typography>
        {p.basis === 'confirmed' && p.lmp && <Typography variant="caption" color="text.secondary">{t('cy.lmp_would_be', { lmp: dayOf(p.lmp), date: dayOf(p.lmp_edd) })}</Typography>}
        {p.confirmed_note && <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: 'pre-wrap' }}>{p.confirmed_note}</Typography>}
      </Box>
      {p.stale && <Alert severity="warning" sx={{ mt: 1.5 }}>{t('cy.stale')}</Alert>}
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5 }}>{t('cy.preg_note')}</Typography>
    </Paper>
  );
};

// The whole timeline: pregnancy (when on), the cycle figures and every period logged.
const Timeline: React.FC<{ d: any; rowActions?: (p: any) => React.ReactNode; pregAction?: React.ReactNode }> = ({ d, rowActions, pregAction }) => {
  const c = d.cycle || {};
  const n = (v: any) => (v == null ? '—' : fmtNumber(v));
  return (
    <Box>
      {d.pregnancy && <PregnancyCard p={d.pregnancy} action={pregAction} />}
      <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, minmax(0, 1fr))' }, mb: 1.5 }}>
        <Tile label={t('cy.avg_cycle')} value={c.average == null ? '—' : t('cy.n_days', { n: n(c.average) })} sub={c.used ? t('cy.of_last_n', { n: c.used }) : t('cy.need_two')} />
        <Tile label={t('cy.avg_period')} value={d.avg_period_days == null ? '—' : t('cy.n_days', { n: n(d.avg_period_days) })} />
        <Tile label={t('cy.last_start')} value={c.last_start ? dayOf(c.last_start) : '—'} />
        <Tile label={t('cy.next_estimate')} value={c.next_estimate ? dayOf(c.next_estimate) : '—'}
          sub={d.pregnancy ? t('cy.paused_pregnant') : c.next_in_days == null ? '' : c.next_in_days >= 0 ? t('cy.in_n_days', { n: c.next_in_days }) : t('cy.estimate_passed', { n: -c.next_in_days })} />
      </Box>
      <Alert severity="info" sx={{ mb: 2 }}>{t('cy.estimate_note')}</Alert>
      {!!(c.lengths || []).length && <Box sx={{ mb: 2 }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 0.75 }}>{t('cy.cycle_lengths')}</Typography>
        <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap' }}>
          {c.lengths.map((x: any) => <Tooltip key={x.from} title={dayOf(x.from) + ' → ' + dayOf(x.to)}><Chip size="small" variant="outlined" label={t('cy.n_days', { n: x.days })} /></Tooltip>)}
        </Box>
      </Box>}
      <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>{t('cy.periods')}</Typography>
      {!(d.periods || []).length ? <Empty icon={<WaterDropOutlined />} title={t('cy.no_periods')} body={rowActions ? t('cy.no_periods_mine') : undefined} />
        : d.periods.map((p: any) => <Paper key={p.id} variant="outlined" sx={{ p: 1.5, borderRadius: 3, mb: 1, display: 'flex', gap: 1.5, alignItems: 'flex-start', flexWrap: 'wrap' }}>
          <WaterDropOutlined color="primary" sx={{ mt: 0.25 }} />
          <Box sx={{ flex: '1 1 200px', minWidth: 0 }}>
            <Typography sx={{ fontWeight: 600 }}>{dayOf(p.start)} → {p.end ? dayOf(p.end) : t('cy.ongoing')}</Typography>
            <Typography variant="caption" color="text.secondary">{[p.days ? t('cy.n_days', { n: p.days }) : '', p.flow ? t('cy.flow_' + p.flow) : ''].filter(Boolean).join(' · ')}</Typography>
            {!!p.symptoms.length && <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap', mt: 0.75 }}>{p.symptoms.map((s: string) => <Chip key={s} size="small" label={t('cy.sym_' + s)} />)}</Box>}
            {p.note && <Typography variant="body2" sx={{ mt: 0.75, whiteSpace: 'pre-wrap' }}>{p.note}</Typography>}
          </Box>
          {rowActions && <Box sx={{ display: 'flex' }}>{rowActions(p)}</Box>}
        </Paper>)}
      {!!(d.past_pregnancies || []).length && <Box sx={{ mt: 2 }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 0.75 }}>{t('cy.past_pregnancies')}</Typography>
        {d.past_pregnancies.map((p: any) => <Typography key={p.id} variant="body2" color="text.secondary">{t('cy.past_row', { edd: dayOf(p.edd), ended: dayOf(p.ended_on) })}</Typography>)}
      </Box>}
    </Box>
  );
};

const BLANK = () => ({ start: todayYmd(), end: '', flow: '', symptoms: [] as string[], note: '' });

// The person's own log: periods, the figures the server worked out, and pregnancy mode.
const MyCycle: React.FC = () => {
  const theme = useTheme();
  const phone = useMediaQuery(theme.breakpoints.down('sm'));
  const [d, setD] = useState<any>(null);
  const [error, setError] = useState('');
  const [draft, setDraft] = useState<any>(null);
  const [lmp, setLmp] = useState<string | null>(null);
  const [removing, setRemoving] = useState<any>(null);
  const [ending, setEnding] = useState(false);
  const [dialogError, setDialogError] = useState('');
  const load = () => api.get('/api/cycle/mine').then(r => { setD(r.data); setError(''); })
    .catch(e => { setD({ periods: [], cycle: {} }); setError(errorOf(e, 'feature.err_load', BY_STATUS)); });
  useEffect(() => { load(); }, []);
  const fail = (e: any) => setDialogError(errorOf(e, 'feature.err_save', BY_STATUS));
  const savePeriod = () => {
    const body = { ...draft, end: draft.end || null };
    (draft.id ? api.put('/api/cycle/mine/periods/' + draft.id, body) : api.post('/api/cycle/mine/periods', body))
      .then(r => { setD(r.data); setDraft(null); }).catch(fail);
  };
  const saveLmp = () => api.put('/api/cycle/mine/pregnancy', { lmp }).then(r => { setD(r.data); setLmp(null); }).catch(fail);
  const remove = () => api.delete('/api/cycle/mine/periods/' + removing.id).then(r => { setD(r.data); setRemoving(null); })
    .catch(e => { setRemoving(null); setError(errorOf(e, 'feature.err_save', BY_STATUS)); });
  const endPreg = () => api.post('/api/cycle/mine/pregnancy/end').then(r => { setD(r.data); setEnding(false); })
    .catch(e => { setEnding(false); setError(errorOf(e, 'feature.err_save', BY_STATUS)); });
  const toggle = (s: string) => setDraft({ ...draft, symptoms: draft.symptoms.includes(s) ? draft.symptoms.filter((x: string) => x !== s) : [...draft.symptoms, s] });
  if (d === null) return <Box sx={{ p: 4, textAlign: 'center' }}><CircularProgress aria-label={t('common.loading')} /></Box>;
  return (
    <Page title="My cycle" sub={t('cy.mine_intro')}
      action={<Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
        <Button variant="outlined" startIcon={<PregnantWomanOutlined />} onClick={() => { setDialogError(''); setLmp(d.pregnancy?.lmp || ''); }}>
          {d.pregnancy ? t('cy.edit_lmp') : t('cy.pregnancy_mode')}</Button>
        <Button variant="contained" startIcon={<AddOutlined />} onClick={() => { setDialogError(''); setDraft(BLANK()); }}>{t('cy.log_period')}</Button>
      </Box>}>
      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}
      <Timeline d={d}
        pregAction={<Button size="small" color="inherit" onClick={() => setEnding(true)}>{t('cy.end_pregnancy')}</Button>}
        rowActions={p => <>
          <IconButton size="small" aria-label={t('common.edit')} onClick={() => { setDialogError(''); setDraft({ ...p, end: p.end || '' }); }}><EditOutlined fontSize="small" /></IconButton>
          <IconButton size="small" aria-label={t('common.delete')} onClick={() => setRemoving(p)}><DeleteOutline fontSize="small" /></IconButton>
        </>} />
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 2 }}>{t('cy.private_note')}</Typography>

      <Dialog open={!!draft} onClose={() => setDraft(null)} fullWidth maxWidth="sm" fullScreen={phone}>
        <DialogTitle>{draft?.id ? t('common.edit') : t('cy.log_period')}</DialogTitle>
        {draft && <DialogContent dividers sx={{ display: 'grid', gap: 2 }}>
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
            <TextField required size="small" type="date" label={t('cy.start')} InputLabelProps={{ shrink: true }} inputProps={{ max: todayYmd() }} value={draft.start} onChange={e => setDraft({ ...draft, start: e.target.value })} />
            <TextField size="small" type="date" label={t('cy.end')} helperText={t('cy.end_hint')} InputLabelProps={{ shrink: true }} inputProps={{ max: todayYmd(), min: draft.start || undefined }} value={draft.end} onChange={e => setDraft({ ...draft, end: e.target.value })} />
          </Box>
          <TextField select size="small" label={t('cy.flow')} value={draft.flow} onChange={e => setDraft({ ...draft, flow: e.target.value })}>
            <MenuItem value="">—</MenuItem>
            {FLOWS.map(f => <MenuItem key={f} value={f}>{t('cy.flow_' + f)}</MenuItem>)}
          </TextField>
          <Box>
            <Typography variant="subtitle2" sx={{ mb: 0.5 }}>{t('cy.symptoms')}</Typography>
            <FormGroup sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', sm: 'repeat(3, minmax(0, 1fr))' } }}>
              {SYMPTOMS.map(s => <FormControlLabel key={s} control={<Checkbox size="small" checked={draft.symptoms.includes(s)} onChange={() => toggle(s)} />} label={t('cy.sym_' + s)} />)}
            </FormGroup>
          </Box>
          <TextField size="small" multiline minRows={2} label={t('s5.notes_optional')} value={draft.note} inputProps={{ maxLength: 1000 }} onChange={e => setDraft({ ...draft, note: e.target.value })} />
          {dialogError && <Alert severity="error">{dialogError}</Alert>}
        </DialogContent>}
        <DialogActions><Button onClick={() => setDraft(null)}>{t('common.cancel')}</Button>
          <Button variant="contained" disabled={!draft?.start} onClick={savePeriod}>{t('common.save')}</Button></DialogActions>
      </Dialog>
      <Dialog open={lmp !== null} onClose={() => setLmp(null)} fullWidth maxWidth="xs">
        <DialogTitle>{t('cy.pregnancy_mode')}</DialogTitle>
        <DialogContent dividers sx={{ display: 'grid', gap: 2 }}>
          <Typography variant="body2" color="text.secondary">{t('cy.lmp_intro')}</Typography>
          <TextField required size="small" type="date" label={t('cy.lmp')} InputLabelProps={{ shrink: true }} inputProps={{ max: todayYmd() }} value={lmp || ''} onChange={e => setLmp(e.target.value)} />
          {d.pregnancy?.basis === 'confirmed' && <Alert severity="info">{t('cy.confirmed_wins')}</Alert>}
          {dialogError && <Alert severity="error">{dialogError}</Alert>}
        </DialogContent>
        <DialogActions><Button onClick={() => setLmp(null)}>{t('common.cancel')}</Button>
          <Button variant="contained" disabled={!lmp} onClick={saveLmp}>{t('common.save')}</Button></DialogActions>
      </Dialog>
      <Confirm open={!!removing} title={t('cy.delete_title')} body={t('cy.delete_body', { date: dayOf(removing?.start) })} yes={t('common.delete')} onYes={remove} onNo={() => setRemoving(null)} />
      <Confirm open={ending} title={t('cy.end_pregnancy')} body={t('cy.end_body')} yes={t('cy.end_pregnancy')} onYes={endPreg} onNo={() => setEnding(false)} />
    </Page>
  );
};

export default MyCycle;
