import PageTitle from '../design/PageTitle';
import { EmptyState } from '../design/EmptyState';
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

// What the staff need: who missed what, each person's adherence, the schedules.
// Drawn as an adherence board: the missed doses first (most missed on top),
// a ring and a 14-day strip per person, then the schedules.
const DAYS = 14;
const ymd = (d: Date) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const lastDays = () => Array.from({ length: DAYS }, (_x, i) => { const d = new Date(); d.setDate(d.getDate() - (DAYS - 1 - i)); return ymd(d); });
const initialsOf = (s: string) => String(s || '').split(' ').filter(Boolean).slice(0, 2).map(w => w.charAt(0)).join('').toUpperCase() || '?';
const toneOf = (p: number | null) => p === null ? 'text.disabled' : p >= 80 ? 'success.main' : p >= 50 ? 'warning.main' : 'error.main';
const Ring: React.FC<{ value: number | null }> = ({ value }) => (
  <Box sx={{ position: 'relative', width: 64, height: 64, flexShrink: 0 }}>
    <CircularProgress variant="determinate" value={100} size={64} thickness={4.5} sx={{ color: 'divider', position: 'absolute', inset: 0 }} />
    <CircularProgress variant="determinate" value={value || 0} size={64} thickness={4.5} aria-hidden
      sx={{ color: toneOf(value), position: 'absolute', inset: 0, '& circle': { strokeLinecap: 'round' } }} />
    <Box sx={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}>
      <Typography variant="body2" sx={{ fontWeight: 800, fontVariantNumeric: 'tabular-nums', color: value === null ? 'text.secondary' : 'text.primary' }}>
        {value === null ? '—' : value + '%'}
      </Typography>
    </Box>
  </Box>
);

const MedicationAdherence: React.FC = () => {
  const theme = useTheme();
  const phone = useMediaQuery(theme.breakpoints.down('sm'));
  const [missedRows, setMissedRows] = useState<any[] | null>(null);
  const [adherence, setAdherence] = useState<any[]>([]);
  const [plans, setPlans] = useState<any[]>([]);
  const [people, setPeople] = useState<any[] | null>([]);
  const [rxList, setRxList] = useState<any[]>([]);
  const [canManage, setCanManage] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<any | null>(null);
  const [formError, setFormError] = useState('');
  const [stopping, setStopping] = useState<any | null>(null);
  const load = () => {
    api.get('/api/medtrack/missed', { params: { days: DAYS } }).then(r => setMissedRows(r.data?.items || []))
      .catch(e => { setMissedRows([]); setError(errorOf(e, 'medtrack.err_load')); });
    api.get('/api/medtrack/adherence', { params: { days: DAYS } }).then(r => setAdherence(r.data?.items || [])).catch(() => setAdherence([]));
    api.get('/api/medtrack/schedules').then(r => setPlans(r.data?.items || [])).catch(() => setPlans([]));
    api.get('/api/medtrack/prescriptions').then(r => setRxList(Array.isArray(r.data) ? r.data : [])).catch(() => setRxList([]));
  };
  useEffect(() => {
    load();
    api.get('/api/medtrack/status').then(r => setCanManage(!!r.data?.can_manage)).catch(() => {});
    api.get('/api/medtrack/people').then(r => setPeople(Array.isArray(r.data) ? r.data : [])).catch(() => {});
  }, []);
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

  const stop = async () => {
    setBusy(true);
    try { await api.delete('/api/medtrack/schedules/' + stopping.id); setStopping(null); load(); }
    catch (e) { setError(errorOf(e, 'medtrack.err_save')); setStopping(null); }
    setBusy(false);
  };
  if (missedRows === null) return <Box sx={{ p: 4, display: 'flex', justifyContent: 'center' }}><CircularProgress aria-label={t('medtrack.loading')} /></Box>;

  // Counted from the rows only: the missed doses by person, and per day.
  const days = lastDays();
  const missedBy: Record<string, { ref: string; name: string; items: any[] }> = {};
  missedRows.forEach(d => {
    const k = String(d.person_ref);
    (missedBy[k] = missedBy[k] || { ref: k, name: d.person_name, items: [] }).items.push(d);
  });
  const missedPeople = Object.values(missedBy)
    .sort((a, b) => b.items.length - a.items.length || String(a.name).localeCompare(String(b.name)));
  const missedOn = (ref: string, day: string) => (missedBy[String(ref)]?.items || []).filter(d => d.date === day).length;
  const card = { p: { xs: 1.75, sm: 2 }, borderRadius: 3 };
  const head = (icon: React.ReactElement, title: string, n: number, tone: 'error' | 'primary' | 'success') => (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, mb: 1.5, mt: 1 }}>
      <Avatar variant="rounded" sx={{ width: 34, height: 34, borderRadius: 2, bgcolor: alpha(theme.palette[tone].main, 0.12), color: tone + '.main' }}>{icon}</Avatar>
      <Typography component="h2" variant="subtitle1" sx={{ fontWeight: 700, flex: 1, minWidth: 0 }}>{title}</Typography>
      <Chip size="small" label={n} sx={{ fontWeight: 700, bgcolor: alpha(theme.palette[tone].main, 0.1), color: tone + '.main' }} />
    </Box>
  );
  const face = (name: string, tone: 'error' | 'primary') => (
    <Avatar sx={{ width: 40, height: 40, fontWeight: 700, fontSize: '0.9rem', bgcolor: alpha(theme.palette[tone].main, 0.12), color: tone + '.main' }}>{initialsOf(name)}</Avatar>
  );

  return (
    <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 1280 }}>
      <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap', mb: 2 }}>
        <Box>
          <PageTitle hint={"MedicationAdherence"}>Medication adherence</PageTitle>
          <Typography variant="body2" color="text.secondary">{t('medtrack.last_days', { days: DAYS })}</Typography>
        </Box>
        {canManage && <Button variant="contained" startIcon={<Add />} sx={{ borderRadius: 999, boxShadow: 'none' }} onClick={() => { setFormError(''); setDraft(blank()); }}>{t('medtrack.add_schedule')}</Button>}
      </Box>
      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}

      {/* 1. who missed what: the most missed first */}
      {head(<HighlightOff fontSize="small" />, t('medtrack.tab_missed'), missedRows.length, missedRows.length ? 'error' : 'success')}
      {missedPeople.length === 0 ? (
        <Paper variant="outlined" sx={{ ...card, mb: 3, display: 'flex', alignItems: 'center', gap: 1.5, borderColor: alpha(theme.palette.success.main, 0.35), bgcolor: alpha(theme.palette.success.main, 0.05) }}>
          <CheckCircleOutline color="success" />
          <EmptyState hint={"MedicationAdherence"}>{t('medtrack.no_missed')}</EmptyState>
        </Paper>
      ) : (
        <Box sx={{ display: 'grid', gap: 1.5, mb: 3, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))' } }}>
          {missedPeople.map(p => (
            <Paper key={p.ref} variant="outlined" sx={{ ...card, borderLeft: 4, borderLeftColor: 'error.main' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, mb: 1 }}>
                {face(p.name, 'error')}
                <Typography sx={{ fontWeight: 700, flex: 1, minWidth: 0 }} noWrap>{p.name}</Typography>
                <Chip size="small" color="error" icon={<HighlightOff />} label={p.items.length} sx={{ fontWeight: 700 }} />
              </Box>
              <Box sx={{ maxHeight: 248, overflow: 'auto' }}>
                {p.items.map(d => (
                  <Box key={d.schedule_id + d.scheduled_for} sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', py: 1, borderTop: 1, borderColor: 'divider' }}>
                    <MedicationOutlined fontSize="small" sx={{ color: 'text.secondary' }} />
                    <Box sx={{ flex: 1, minWidth: 160 }}>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>{[d.drug, d.dose].filter(Boolean).join(' · ')}</Typography>
                      <Typography variant="caption" color="text.secondary" sx={{ fontVariantNumeric: 'tabular-nums' }}>{fmtDate(d.date + 'T12:00:00', { dateStyle: 'medium' }) + ' ' + d.time}</Typography>
                      {d.reason && <Typography variant="body2" sx={{ fontStyle: 'italic', color: 'text.secondary' }}>{d.reason}</Typography>}
                    </Box>
                    <StateChip s="missed" unmarked={d.unmarked} />
                  </Box>
                ))}
              </Box>
            </Paper>
          ))}
        </Box>
      )}

      {/* 2. each person's adherence: a ring, and which of the last days had a missed dose */}
      {head(<CheckCircleOutline fontSize="small" />, t('medtrack.tab_adherence'), adherence.length, 'primary')}
      {adherence.length === 0 ? (
        <Paper variant="outlined" sx={{ ...card, mb: 3 }}><Typography color="text.secondary">{t('medtrack.no_schedules')}</Typography></Paper>
      ) : (
        <Box sx={{ display: 'grid', gap: 1.5, mb: 3, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(3, minmax(0, 1fr))' } }}>
          {adherence.map(p => (
            <Paper key={p.person_ref} variant="outlined" sx={{ ...card, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <Ring value={p.percent} />
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography sx={{ fontWeight: 700 }} noWrap>{p.person_name}</Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ fontVariantNumeric: 'tabular-nums' }}>{t('medtrack.taken_of', { taken: p.taken, total: p.taken + p.missed })}</Typography>
                  {p.missed > 0 && <Typography variant="caption" sx={{ color: 'error.main', fontWeight: 600 }}>{t('medtrack.missed') + ': ' + p.missed}</Typography>}
                </Box>
              </Box>
              <Box>
                <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(' + DAYS + ', minmax(0, 1fr))', gap: { xs: 0.4, sm: 0.5 } }}>
                  {days.map(day => {
                    const n = missedOn(p.person_ref, day);
                    return (
                      <Box key={day} title={fmtDate(day + 'T12:00:00', { dateStyle: 'medium' }) + (n ? ' · ' + t('medtrack.missed') + ': ' + n : '')}
                        sx={{ height: 12, borderRadius: 999, bgcolor: n ? 'error.main' : alpha(theme.palette.text.primary, 0.08),
                          outline: day === days[DAYS - 1] ? '2px solid' : 'none', outlineColor: alpha(theme.palette.primary.main, 0.35), outlineOffset: 1 }} />
                    );
                  })}
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 0.5 }}>
                  <Typography variant="caption" color="text.secondary">{fmtDate(days[0] + 'T12:00:00', { month: 'short', day: 'numeric' })}</Typography>
                  <Typography variant="caption" color="text.secondary">{fmtDate(days[DAYS - 1] + 'T12:00:00', { month: 'short', day: 'numeric' })}</Typography>
                </Box>
              </Box>
            </Paper>
          ))}
        </Box>
      )}

      {/* 3. the schedules: a table on a wide screen, cards on a phone */}
      {head(<MedicationOutlined fontSize="small" />, t('medtrack.tab_schedules'), plans.length, 'primary')}
      {plans.length === 0 ? (
        <Paper variant="outlined" sx={{ ...card, textAlign: 'center', py: 4 }}>
          <MedicationOutlined color="primary" sx={{ fontSize: 40, mb: 1 }} />
          <EmptyState hint={"MedicationAdherence"}>{t('medtrack.no_schedules')}</EmptyState>
        </Paper>
      ) : (
        <Paper variant="outlined" sx={{ borderRadius: 3, overflow: 'hidden' }}>
          <Box sx={{ display: { xs: 'none', md: 'grid' }, gridTemplateColumns: '40px minmax(0, 1fr) minmax(0, 1.3fr) minmax(0, 1fr) 88px', gap: 2, px: 2, py: 1.25,
            bgcolor: alpha(theme.palette.primary.main, 0.04), borderBottom: 1, borderColor: 'divider' }}>
            <span />
            <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary' }}>{t('medtrack.f_person')}</Typography>
            <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary' }}>{t('medtrack.f_drug')}</Typography>
            <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary' }}>{t('medtrack.f_times')}</Typography>
            <span />
          </Box>
          {plans.map((s, i) => (
            <Box key={s.id} sx={{ display: 'grid', alignItems: 'center', columnGap: 2, rowGap: 0.5, px: 2, py: 1.5,
              borderTop: i ? 1 : 0, borderColor: 'divider', opacity: s.active ? 1 : 0.65,
              gridTemplateColumns: { xs: '40px minmax(0, 1fr) auto', md: '40px minmax(0, 1fr) minmax(0, 1.3fr) minmax(0, 1fr) 88px' } }}>
              <Avatar sx={{ width: 36, height: 36, gridRow: { xs: 'span 3', md: 'auto' }, alignSelf: 'start',
                bgcolor: s.active ? alpha(theme.palette.primary.main, 0.12) : alpha(theme.palette.text.primary, 0.06), color: s.active ? 'primary.main' : 'text.disabled' }}>
                <MedicationOutlined fontSize="small" />
              </Avatar>
              <Typography sx={{ fontWeight: 600, minWidth: 0 }} noWrap>{s.person_name}</Typography>
              <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 0.5, alignItems: 'center', order: { xs: 0, md: 2 } }}>
                {!s.active && <Chip size="small" variant="outlined" color="warning" label={t('medtrack.stopped')} />}
                {canManage && s.active && <>
                  <IconButton size="small" aria-label={t('medtrack.edit_schedule')} title={t('medtrack.edit_schedule')} onClick={() => { setFormError(''); setDraft({ ...s, times: s.times.join(', '), rx: '' }); }}><EditOutlined fontSize="small" /></IconButton>
                  <IconButton size="small" color="error" aria-label={t('medtrack.stop_schedule')} title={t('medtrack.stop_schedule')} onClick={() => setStopping(s)}><StopCircleOutlined fontSize="small" /></IconButton>
                </>}
              </Box>
              <Box sx={{ minWidth: 0, order: 1, gridColumn: { xs: '2 / 4', md: 'auto' }, display: 'flex', alignItems: 'center', gap: 1 }}>
                {s.active && <Box component="span" sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: 'success.main', flexShrink: 0 }} />}
                <Typography variant="body2" noWrap sx={{ minWidth: 0 }}><b>{s.drug}</b>{s.dose ? ' · ' + s.dose : ''}</Typography>
              </Box>
              <Box sx={{ order: 1, gridColumn: { xs: '2 / 4', md: 'auto' }, display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
                {s.times.map((at: string) => (
                  <Chip key={at} size="small" icon={<Schedule />} label={at}
                    sx={{ fontVariantNumeric: 'tabular-nums', bgcolor: alpha(theme.palette.primary.main, 0.06), color: 'text.primary' }} />
                ))}
              </Box>
            </Box>
          ))}
        </Paper>
      )}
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
      <Dialog open={!!stopping} onClose={() => setStopping(null)} fullWidth maxWidth="xs">
        <DialogTitle>{t('medtrack.stop_schedule')}</DialogTitle>
        <DialogContent><Typography variant="body2">{stopping ? stopping.person_name + ' · ' + stopping.drug + ': ' : ''}{t('medtrack.stop_confirm')}</Typography></DialogContent>
        <DialogActions>
          <Button autoFocus onClick={() => setStopping(null)}>{t('common.cancel')}</Button>
          <Button color="error" variant="contained" disabled={busy} onClick={stop}>{t('medtrack.stop_schedule')}</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default MedicationAdherence;
