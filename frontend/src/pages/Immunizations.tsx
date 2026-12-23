import PageTitle from '../design/PageTitle';
import React, { useEffect, useState } from 'react';
import { Alert, Autocomplete, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle,
         FormControlLabel, IconButton, MenuItem, Paper, Switch, Tab, Table, TableBody, TableCell, TableHead, TableRow, Tabs,
         TextField, Typography } from '@mui/material';
import VaccinesOutlined from '@mui/icons-material/VaccinesOutlined';
import CakeOutlined from '@mui/icons-material/CakeOutlined';
import AddOutlined from '@mui/icons-material/AddOutlined';
import EditOutlined from '@mui/icons-material/EditOutlined';
import BlockOutlined from '@mui/icons-material/BlockOutlined';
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
        <PageTitle hint={"Immunizations"}>{title}</PageTitle>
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

const STATE: Record<string, 'success' | 'info' | 'warning' | 'error' | 'default'> = { given: 'success', upcoming: 'default', due: 'warning', overdue: 'error', no_dob: 'default' };
const ageText = (r: any) => t('im.at_age_' + r.age_unit, { n: r.age_value });

// One person's card: date of birth, each dose of the schedule with its state, and doses outside it.
const ImmCard: React.FC<{ subjectKey: string }> = ({ subjectKey }) => {
  const [c, setC] = useState<any | null>(null);
  const [error, setError] = useState('');
  const [dob, setDob] = useState<string | null>(null);
  const [rec, setRec] = useState<any>(null);
  const [voiding, setVoiding] = useState<any>(null);
  const [dialogError, setDialogError] = useState('');
  const load = () => api.get('/api/immunization/for/' + encodeURIComponent(subjectKey)).then(r => { setC(r.data); setError(''); })
    .catch(e => { setC(null); setError(errorOf(e, 'feature.err_load', BY_STATUS)); });
  useEffect(() => { setC(null); load(); }, [subjectKey]);
  const fail = (e: any) => setDialogError(errorOf(e, 'feature.err_save', BY_STATUS));
  const saveDob = () => api.put('/api/immunization/for/' + encodeURIComponent(subjectKey) + '/dob', { dob })
    .then(r => { setC({ ...c, ...r.data }); setDob(null); }).catch(fail);
  const saveDose = () => api.post('/api/immunization/for/' + encodeURIComponent(subjectKey) + '/doses', { ...rec, schedule_id: rec.schedule_id || null })
    .then(r => { setC({ ...c, ...r.data }); setRec(null); }).catch(fail);
  const saveVoid = () => api.post('/api/immunization/doses/' + voiding.id + '/void', { reason: voiding.reason })
    .then(r => { setC({ ...c, ...r.data }); setVoiding(null); }).catch(fail);
  if (error) return <Alert severity="error">{error}</Alert>;
  if (!c) return <Box sx={{ p: 4, textAlign: 'center' }}><CircularProgress aria-label={t('common.loading')} /></Box>;
  const canAdd = c.can_record || c.can_report;
  const Given: React.FC<{ d: any }> = ({ d }) => <Box>
    <Typography variant="body2">{t('im.given_on', { date: dayOf(d.given_on) })}{d.batch_no ? ' · ' + t('im.batch_x', { batch: d.batch_no }) : ''}{d.site ? ' · ' + d.site : ''}</Typography>
    <Typography variant="caption" color="text.secondary">{d.reported ? t('im.reported') : d.recorded_by_name}{d.note ? ' — ' + d.note : ''}</Typography>
  </Box>;
  return (
    <Box>
      <Paper variant="outlined" sx={{ p: 2, borderRadius: 3, mb: 2, display: 'flex', gap: 1.5, alignItems: 'center', flexWrap: 'wrap' }}>
        <Box sx={{ flex: 1, minWidth: 200 }}>
          <Typography sx={{ fontWeight: 700 }}>{c.name}</Typography>
          <Typography variant="body2" color="text.secondary"><CakeOutlined sx={{ fontSize: 16, verticalAlign: 'text-bottom', mr: 0.5 }} />
            {c.dob ? t('im.born', { date: dayOf(c.dob) }) : t('im.no_dob')}</Typography>
        </Box>
        {(['overdue', 'due', 'upcoming', 'given'] as const).map(s => <Chip key={s} size="small" color={STATE[s]} variant={s === 'upcoming' ? 'outlined' : 'filled'}
          label={t('im.state_' + s) + ' · ' + (c.counts?.[s] || 0)} />)}
        {canAdd && <Button size="small" onClick={() => { setDialogError(''); setDob(c.dob || ''); }}>{c.dob ? t('im.change_dob') : t('im.add_dob')}</Button>}
      </Paper>
      {!c.rows.length ? <Empty icon={<VaccinesOutlined />} title={t('im.no_schedule_title')} body={t(c.can_record ? 'im.no_schedule_staff' : 'im.no_schedule')} />
        : <Paper variant="outlined" sx={{ overflowX: 'auto', borderRadius: 3 }}>
          <Table size="small">
            <TableHead><TableRow><TableCell>{t('im.vaccine')}</TableCell><TableCell>{t('im.due')}</TableCell>
              <TableCell>{t('common.status')}</TableCell><TableCell>{t('im.given')}</TableCell><TableCell /></TableRow></TableHead>
            <TableBody>{c.rows.map((r: any) => <TableRow key={r.schedule_id}>
              <TableCell><Typography variant="body2" sx={{ fontWeight: 600 }}>{r.vaccine}</Typography>
                <Typography variant="caption" color="text.secondary">{[r.dose_label, ageText(r)].filter(Boolean).join(' · ')}</Typography></TableCell>
              <TableCell>{r.due_on ? dayOf(r.due_on) : '—'}</TableCell>
              <TableCell><Chip size="small" color={STATE[r.state]} variant={r.state === 'upcoming' || r.state === 'no_dob' ? 'outlined' : 'filled'} label={t('im.state_' + r.state)} /></TableCell>
              <TableCell>{r.given ? <Given d={r.given} /> : '—'}</TableCell>
              <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                {!r.given && canAdd && <Button size="small" onClick={() => { setDialogError(''); setRec({ schedule_id: r.schedule_id, vaccine: r.vaccine, dose_label: r.dose_label, given_on: todayYmd(), batch_no: '', site: '', note: '' }); }}>{t('im.record')}</Button>}
                {r.given && (c.can_record || r.given.reported) && <IconButton size="small" aria-label={t('im.void')} onClick={() => { setDialogError(''); setVoiding({ ...r.given, reason: '' }); }}><BlockOutlined fontSize="small" /></IconButton>}
              </TableCell>
            </TableRow>)}</TableBody>
          </Table>
        </Paper>}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 2, mb: 1 }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 700, flex: 1 }}>{t('im.other_doses')}</Typography>
        {canAdd && <Button size="small" startIcon={<AddOutlined />} onClick={() => { setDialogError(''); setRec({ schedule_id: null, vaccine: '', dose_label: '', given_on: todayYmd(), batch_no: '', site: '', note: '' }); }}>{t('im.record_other')}</Button>}
      </Box>
      {!c.other_doses.length ? <Typography variant="body2" color="text.secondary">—</Typography>
        : c.other_doses.map((d: any) => <Paper key={d.id} variant="outlined" sx={{ p: 1.5, borderRadius: 2, mb: 1, display: 'flex', gap: 1, alignItems: 'center' }}>
          <Box sx={{ flex: 1, minWidth: 0 }}><Typography variant="body2" sx={{ fontWeight: 600 }}>{d.vaccine}{d.dose_label ? ' · ' + d.dose_label : ''}</Typography><Given d={d} /></Box>
          {(c.can_record || d.reported) && <IconButton size="small" aria-label={t('im.void')} onClick={() => { setDialogError(''); setVoiding({ ...d, reason: '' }); }}><BlockOutlined fontSize="small" /></IconButton>}
        </Paper>)}

      <Dialog open={dob !== null} onClose={() => setDob(null)} fullWidth maxWidth="xs">
        <DialogTitle>{t('im.dob')}</DialogTitle>
        <DialogContent dividers sx={{ display: 'grid', gap: 2 }}>
          <TextField size="small" type="date" label={t('im.dob')} InputLabelProps={{ shrink: true }} inputProps={{ max: todayYmd() }} value={dob || ''} onChange={e => setDob(e.target.value)} />
          {dialogError && <Alert severity="error">{dialogError}</Alert>}
        </DialogContent>
        <DialogActions><Button onClick={() => setDob(null)}>{t('common.cancel')}</Button><Button variant="contained" disabled={!dob} onClick={saveDob}>{t('common.save')}</Button></DialogActions>
      </Dialog>
      <Dialog open={!!rec} onClose={() => setRec(null)} fullWidth maxWidth="xs">
        <DialogTitle>{rec?.schedule_id ? rec.vaccine + (rec.dose_label ? ' · ' + rec.dose_label : '') : t('im.record_other')}</DialogTitle>
        <DialogContent dividers sx={{ display: 'grid', gap: 2 }}>
          {!c.can_record && <Alert severity="info">{t('im.report_note')}</Alert>}
          {!rec?.schedule_id && <>
            <TextField required size="small" label={t('im.vaccine')} value={rec?.vaccine || ''} inputProps={{ maxLength: 120 }} onChange={e => setRec({ ...rec, vaccine: e.target.value })} />
            <TextField size="small" label={t('im.dose')} value={rec?.dose_label || ''} inputProps={{ maxLength: 60 }} onChange={e => setRec({ ...rec, dose_label: e.target.value })} />
          </>}
          <TextField required size="small" type="date" label={t('im.given_day')} InputLabelProps={{ shrink: true }} inputProps={{ max: todayYmd(), min: c.dob || undefined }} value={rec?.given_on || ''} onChange={e => setRec({ ...rec, given_on: e.target.value })} />
          <TextField size="small" label={t('im.batch')} value={rec?.batch_no || ''} inputProps={{ maxLength: 80 }} onChange={e => setRec({ ...rec, batch_no: e.target.value })} />
          <TextField size="small" label={t('im.site')} value={rec?.site || ''} inputProps={{ maxLength: 80 }} onChange={e => setRec({ ...rec, site: e.target.value })} />
          <TextField size="small" label={t('s5.notes_optional')} value={rec?.note || ''} inputProps={{ maxLength: 1000 }} onChange={e => setRec({ ...rec, note: e.target.value })} />
          {dialogError && <Alert severity="error">{dialogError}</Alert>}
        </DialogContent>
        <DialogActions><Button onClick={() => setRec(null)}>{t('common.cancel')}</Button>
          <Button variant="contained" disabled={!rec?.given_on || (!rec?.schedule_id && !String(rec?.vaccine || '').trim())} onClick={saveDose}>{t('common.save')}</Button></DialogActions>
      </Dialog>
      <Dialog open={!!voiding} onClose={() => setVoiding(null)} fullWidth maxWidth="xs">
        <DialogTitle>{t('im.void')}</DialogTitle>
        <DialogContent dividers sx={{ display: 'grid', gap: 2 }}>
          <Typography variant="body2" color="text.secondary">{t('im.void_body')}</Typography>
          <TextField required autoFocus size="small" label={t('im.void_reason')} value={voiding?.reason || ''} inputProps={{ maxLength: 500 }} onChange={e => setVoiding({ ...voiding, reason: e.target.value })} />
          {dialogError && <Alert severity="error">{dialogError}</Alert>}
        </DialogContent>
        <DialogActions><Button onClick={() => setVoiding(null)}>{t('common.cancel')}</Button>
          <Button color="error" variant="contained" disabled={!String(voiding?.reason || '').trim()} onClick={saveVoid}>{t('im.void')}</Button></DialogActions>
      </Dialog>
    </Box>
  );
};

const BLANK = { vaccine: '', dose_label: '', age_value: 0, age_unit: 'months', window_days: 30, notes: '', active: true };
const UNITS = ['days', 'weeks', 'months', 'years'];

// Staff: one person's card, and the schedule the clinic follows.
const Immunizations: React.FC = () => {
  const [tab, setTab] = useState(0);
  const [person, setPerson] = useState<any>(null);
  const [sched, setSched] = useState<any[] | null>(null);
  const [draft, setDraft] = useState<any>(null);
  const [error, setError] = useState('');
  const [dialogError, setDialogError] = useState('');
  const loadSched = () => api.get('/api/immunization/schedule', { params: { all: true } }).then(r => { setSched(listOf(r.data)); setError(''); })
    .catch(e => { setSched([]); setError(errorOf(e, 'feature.err_load', BY_STATUS)); });
  useEffect(() => { if (tab === 1) loadSched(); }, [tab]);
  const save = () => (draft.id ? api.put('/api/immunization/schedule/' + draft.id, draft) : api.post('/api/immunization/schedule', draft))
    .then(() => { setDraft(null); loadSched(); }).catch(e => setDialogError(errorOf(e, 'feature.err_save', BY_STATUS)));
  return (
    <Page title="Immunizations" sub={t('im.staff_intro')}>
      <Tabs value={tab} onChange={(_e, v) => setTab(v)} sx={{ mb: 2 }}><Tab label={t('im.people_tab')} /><Tab label={t('im.schedule_tab')} /></Tabs>
      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}
      {tab === 0 && <>
        <Box sx={{ mb: 2 }}><PersonPicker url="/api/immunization/people" value={person} onChange={setPerson} label={t('s5.person')} /></Box>
        {person ? <ImmCard subjectKey={String(person.id)} /> : <Empty icon={<VaccinesOutlined />} title={t('s5.pick_person')} />}
      </>}
      {tab === 1 && <>
        <Alert severity="info" sx={{ mb: 2 }}>{t('im.schedule_note')}</Alert>
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 1.5 }}>
          <Button variant="contained" startIcon={<AddOutlined />} onClick={() => { setDialogError(''); setDraft({ ...BLANK }); }}>{t('im.add_dose')}</Button>
        </Box>
        {sched === null ? <Box sx={{ p: 4, textAlign: 'center' }}><CircularProgress aria-label={t('common.loading')} /></Box>
          : !sched.length ? <Empty icon={<VaccinesOutlined />} title={t('im.no_schedule_title')} body={t('im.no_schedule_staff')} />
          : <Paper variant="outlined" sx={{ overflowX: 'auto', borderRadius: 3 }}>
            <Table size="small">
              <TableHead><TableRow><TableCell>{t('im.vaccine')}</TableCell><TableCell>{t('im.dose')}</TableCell><TableCell>{t('im.due_at')}</TableCell>
                <TableCell>{t('im.window')}</TableCell><TableCell /></TableRow></TableHead>
              <TableBody>{sched.map(s => <TableRow key={s.id} sx={{ opacity: s.active ? 1 : 0.5 }}>
                <TableCell sx={{ fontWeight: 600 }}>{s.vaccine}</TableCell><TableCell>{s.dose_label || '—'}</TableCell>
                <TableCell>{ageText(s)}</TableCell><TableCell>{t('im.window_days', { n: s.window_days })}</TableCell>
                <TableCell align="right"><IconButton size="small" aria-label={t('common.edit')} onClick={() => { setDialogError(''); setDraft({ ...s }); }}><EditOutlined fontSize="small" /></IconButton></TableCell>
              </TableRow>)}</TableBody>
            </Table>
          </Paper>}
      </>}
      <Dialog open={!!draft} onClose={() => setDraft(null)} fullWidth maxWidth="xs">
        <DialogTitle>{draft?.id ? t('common.edit') : t('im.add_dose')}</DialogTitle>
        <DialogContent dividers sx={{ display: 'grid', gap: 2 }}>
          <TextField required autoFocus size="small" label={t('im.vaccine')} value={draft?.vaccine || ''} inputProps={{ maxLength: 120 }} onChange={e => setDraft({ ...draft, vaccine: e.target.value })} />
          <TextField size="small" label={t('im.dose')} helperText={t('im.dose_hint')} value={draft?.dose_label || ''} inputProps={{ maxLength: 60 }} onChange={e => setDraft({ ...draft, dose_label: e.target.value })} />
          <Box sx={{ display: 'flex', gap: 1 }}>
            <TextField required size="small" type="number" label={t('im.due_at')} value={draft?.age_value ?? 0} inputProps={{ min: 0 }} sx={{ flex: 1 }}
              onChange={e => setDraft({ ...draft, age_value: Math.max(0, Number(e.target.value) || 0) })} />
            <TextField select size="small" value={draft?.age_unit || 'months'} inputProps={{ 'aria-label': t('im.due_at') }} sx={{ width: 140 }} onChange={e => setDraft({ ...draft, age_unit: e.target.value })}>
              {UNITS.map(x => <MenuItem key={x} value={x}>{t('im.unit_' + x)}</MenuItem>)}
            </TextField>
          </Box>
          <TextField size="small" type="number" label={t('im.window')} helperText={t('im.window_hint')} value={draft?.window_days ?? 30} inputProps={{ min: 0 }}
            onChange={e => setDraft({ ...draft, window_days: Math.max(0, Number(e.target.value) || 0) })} />
          <TextField size="small" multiline minRows={2} label={t('s5.notes_optional')} value={draft?.notes || ''} inputProps={{ maxLength: 1000 }} onChange={e => setDraft({ ...draft, notes: e.target.value })} />
          <FormControlLabel control={<Switch checked={draft?.active !== false} onChange={e => setDraft({ ...draft, active: e.target.checked })} />} label={t('im.in_schedule')} />
          {dialogError && <Alert severity="error">{dialogError}</Alert>}
        </DialogContent>
        <DialogActions><Button onClick={() => setDraft(null)}>{t('common.cancel')}</Button>
          <Button variant="contained" disabled={!String(draft?.vaccine || '').trim()} onClick={save}>{t('common.save')}</Button></DialogActions>
      </Dialog>
    </Page>
  );
};

export default Immunizations;
