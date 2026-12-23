import PageTitle from '../design/PageTitle';
import { EmptyIcon, emptyPanelSx, emptyTextSx } from '../design/EmptyState';
import React, { useEffect, useState } from 'react';
import { Box, Typography, Paper, Alert, Button, Chip, TextField, MenuItem, Dialog, DialogTitle, DialogContent,
         DialogActions, IconButton, Tabs, Tab, CircularProgress, Avatar, useMediaQuery } from '@mui/material';
import { useTheme, alpha } from '@mui/material/styles';
import Add from '@mui/icons-material/Add';
import CheckCircleOutline from '@mui/icons-material/CheckCircleOutline';
import HighlightOff from '@mui/icons-material/HighlightOff';
import Schedule from '@mui/icons-material/Schedule';
import MedicationOutlined from '@mui/icons-material/MedicationOutlined';
import EditOutlined from '@mui/icons-material/EditOutlined';
import StopCircleOutlined from '@mui/icons-material/StopCircleOutlined';
import RemoveOutlined from '@mui/icons-material/RemoveOutlined';
import api from '../api';
import { fmtDate, t } from '../i18n';

const errorOf = (e: any, key: string) => (e?.response ? t(key) : t('medtrack.err_server'));
const blank = () => ({ person_ref: '', drug: '', dose: '', times: '08:00', start_date: '', end_date: '', rx: '' });
const timesOf = (text: string) => String(text).split(/[ ,;]+/).map(s => s.trim()).filter(Boolean);
const STATE: Record<string, { key: string; color: 'success' | 'error' | 'default'; icon: React.ReactElement }> = {
  taken: { key: 'medtrack.taken', color: 'success', icon: <CheckCircleOutline /> },
  missed: { key: 'medtrack.missed', color: 'error', icon: <HighlightOff /> },
  due: { key: 'medtrack.due', color: 'default', icon: <Schedule /> },
};
const StateChip: React.FC<{ s: string; unmarked?: boolean }> = ({ s, unmarked }) => {
  const d = STATE[s] || STATE.due;
  return <Chip size="small" color={d.color} variant={d.color === 'default' ? 'outlined' : 'filled'} icon={d.icon}
               label={s === 'missed' && unmarked ? t('medtrack.not_marked') : t(d.key)} />;
};

// Today's doses, by the time of day. Each person sees and marks only their own.
const PARTS = ['morning', 'noon', 'evening', 'night'];

const MyMedicines: React.FC = () => {
  const theme = useTheme();
  const phone = useMediaQuery(theme.breakpoints.down('sm'));
  const [data, setData] = useState<any | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [missing, setMissing] = useState<any | null>(null);
  const [reason, setReason] = useState('');useState('');
  const [draft, setDraft] = useState<any | null>(null);
  const [formError, setFormError] = useState('');
  const rxList: any[] = [];
  const people = null as any[] | null;
  const load = () => api.get('/api/medtrack/today').then(r => setData(r.data))
    .catch(e => { setData({ doses: [], week: [] }); setError(errorOf(e, 'medtrack.err_load')); });
  useEffect(() => { load(); }, []);
  const mark = async (d: any, state: string, why = '') => {
    setBusy(true);
    try {
      await api.post('/api/medtrack/doses/mark', { schedule_id: d.schedule_id, scheduled_for: d.scheduled_for, state, reason: why });
      setMissing(null); setReason(''); await load();
    } catch (e) { setError(errorOf(e, 'medtrack.err_save')); setMissing(null); }
    setBusy(false);
  };
  const pickRx = (id: string) => {
    const r = rxList.find(x => String(x.id) === id);
    setDraft({ ...draft, rx: id, directions: r?.directions || '', times: r ? (r.suggested_times || []).join(', ') : draft.times });
  };
  const saveDraft = async () => {
    setBusy(true); setFormError('');
    const times = timesOf(draft.times);
    try {
      if (draft.rx) {
        await api.post('/api/medtrack/schedules/from-prescription/' + draft.rx, { times, start_date: draft.start_date, end_date: draft.end_date });
      } else {
        const body = { person_ref: draft.person_ref, drug: draft.drug, dose: draft.dose, times, start_date: draft.start_date, end_date: draft.end_date };
        if (draft.id) await api.put('/api/medtrack/schedules/' + draft.id, body);
        else await api.post('/api/medtrack/schedules', body);
      }
      setDraft(null); load();
    } catch (e: any) {
      setFormError(e?.response?.status === 422 ? t('medtrack.err_form') : errorOf(e, 'medtrack.err_save'));
    }
    setBusy(false);
  };

  if (data === null) return <Box sx={{ p: 4, display: 'flex', justifyContent: 'center' }}><CircularProgress aria-label={t('medtrack.loading')} /></Box>;
  const doses: any[] = data.doses || [];
  return (
    <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 1280 }}>
      <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap', mb: 2 }}>
        <PageTitle hint={"MyMedicines"}>Today's medicines</PageTitle>
        {data.can_manage && <Button variant="outlined" startIcon={<Add />} onClick={() => { setFormError(''); setDraft(blank()); }}>{t('medtrack.add_schedule')}</Button>}
      </Box>
      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}
      {(data.week || []).length > 0 && (
        <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
          <Typography component="h2" variant="subtitle2" sx={{ mb: 1 }}>{t('medtrack.week')}</Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 0.5 }}>
            {data.week.map((w: any) => (
              <Box key={w.date} sx={{ textAlign: 'center', minWidth: 0 }} title={t('medtrack.taken_of', { taken: w.taken, total: w.total })}>
                <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>{fmtDate(w.date + 'T12:00:00', { weekday: 'short' })}</Typography>
                {w.total === 0 ? <RemoveOutlined fontSize="small" color="disabled" />
                  : w.missed > 0 ? <HighlightOff fontSize="small" color="error" />
                  : w.taken === w.total ? <CheckCircleOutline fontSize="small" color="success" />
                  : <Schedule fontSize="small" color="action" />}
                <Typography variant="caption" sx={{ display: 'block', fontVariantNumeric: 'tabular-nums' }}>{w.total ? w.taken + '/' + w.total : ''}</Typography>
              </Box>
            ))}
          </Box>
        </Paper>
      )}
      {doses.length === 0 ? (
        <Paper variant="outlined" sx={emptyPanelSx}>
          <EmptyIcon><MedicationOutlined /></EmptyIcon>
          <Typography sx={emptyTextSx}>{t(data.can_manage ? 'medtrack.none_add' : 'medtrack.none_today')}</Typography>
        </Paper>
      ) : PARTS.filter(p => doses.some(d => d.part === p)).map(p => (
        <Paper key={p} variant="outlined" sx={{ p: 2, mb: 2 }}>
          <Typography component="h2" variant="subtitle1" sx={{ fontWeight: 600, mb: 1 }}>{t('medtrack.part_' + p)}</Typography>
          {doses.filter(d => d.part === p).map(d => (
            <Box key={d.schedule_id + d.scheduled_for} sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', py: 1, borderTop: 1, borderColor: 'divider' }}>
              <Box sx={{ flex: 1, minWidth: 180 }}>
                <Typography sx={{ fontWeight: 600 }}>{d.drug}</Typography>
                <Typography variant="body2" color="text.secondary" sx={{ fontVariantNumeric: 'tabular-nums' }}>{[d.dose, d.time].filter(Boolean).join(' · ')}</Typography>
              </Box>
              <StateChip s={d.state} unmarked={d.unmarked} />
              {data.can_mark && <>
                <Button size="small" variant={d.state === 'taken' ? 'contained' : 'outlined'} color="success" startIcon={<CheckCircleOutline />} disabled={busy} onClick={() => mark(d, 'taken')}>{t('medtrack.mark_taken')}</Button>
                <Button size="small" variant={d.state === 'missed' && !d.unmarked ? 'contained' : 'outlined'} color="error" startIcon={<HighlightOff />} disabled={busy} onClick={() => { setReason(d.reason || ''); setMissing(d); }}>{t('medtrack.mark_missed')}</Button>
              </>}
            </Box>
          ))}
        </Paper>
      ))}
      <Dialog open={!!missing} onClose={() => setMissing(null)} fullWidth maxWidth="xs">
        <DialogTitle>{t('medtrack.missed_title')}</DialogTitle>
        <DialogContent>
          <TextField autoFocus fullWidth multiline minRows={2} size="small" sx={{ mt: 1 }} label={t('medtrack.reason')} inputProps={{ maxLength: 300 }} value={reason} onChange={e => setReason(e.target.value)} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setMissing(null)}>{t('common.cancel')}</Button>
          <Button variant="contained" color="error" disabled={busy} onClick={() => mark(missing, 'missed', reason)}>{t('medtrack.mark_missed')}</Button>
        </DialogActions>
      </Dialog>
      <Dialog open={!!draft} onClose={() => setDraft(null)} fullWidth maxWidth="sm" fullScreen={phone}>
        <DialogTitle>{t(draft?.id ? 'medtrack.edit_schedule' : 'medtrack.add_schedule')}</DialogTitle>
        {draft && <DialogContent dividers sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {formError && <Alert severity="error">{formError}</Alert>}
          {!draft.id && rxList.length > 0 && (
            <TextField select fullWidth size="small" label={t('medtrack.from_rx')} value={draft.rx} onChange={e => pickRx(e.target.value)}>
              <MenuItem value="">{t('medtrack.typed_in')}</MenuItem>
              {rxList.map(r => <MenuItem key={r.id} value={String(r.id)}>{r.number + ' · ' + r.person_name + ' · ' + r.drug}</MenuItem>)}
            </TextField>
          )}
          {!draft.id && !draft.rx && people !== null && (
            <TextField select required fullWidth size="small" label={t('medtrack.f_person')} value={draft.person_ref} onChange={e => setDraft({ ...draft, person_ref: e.target.value })}>
              {people.map(p => <MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>)}
            </TextField>
          )}
          {!draft.rx && <TextField autoFocus required fullWidth size="small" label={t('medtrack.f_drug')} value={draft.drug} onChange={e => setDraft({ ...draft, drug: e.target.value })} />}
          {!draft.rx && <TextField fullWidth size="small" label={t('medtrack.f_dose')} value={draft.dose} onChange={e => setDraft({ ...draft, dose: e.target.value })} />}
          {draft.directions && <Alert severity="info" icon={<MedicationOutlined />}>{draft.directions}</Alert>}
          <TextField required fullWidth size="small" label={t('medtrack.f_times')} helperText={t('medtrack.f_times_hint')} value={draft.times} onChange={e => setDraft({ ...draft, times: e.target.value })} />
          <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
            <TextField size="small" type="date" sx={{ flex: 1, minWidth: 150 }} InputLabelProps={{ shrink: true }} label={t('medtrack.f_start')} value={draft.start_date} onChange={e => setDraft({ ...draft, start_date: e.target.value })} />
            <TextField size="small" type="date" sx={{ flex: 1, minWidth: 150 }} InputLabelProps={{ shrink: true }} label={t('medtrack.f_end')} value={draft.end_date} onChange={e => setDraft({ ...draft, end_date: e.target.value })} />
          </Box>
        </DialogContent>}
        <DialogActions>
          <Button onClick={() => setDraft(null)}>{t('common.cancel')}</Button>
          <Button variant="contained" disabled={busy} onClick={saveDraft}>{t('common.save')}</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default MyMedicines;
