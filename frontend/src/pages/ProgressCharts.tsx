import PageTitle from '../design/PageTitle';
import { EmptyIcon, emptyPanelSx, emptyTextSx } from '../design/EmptyState';
import React, { useEffect, useMemo, useState } from 'react';
import { Box, Typography, Paper, Alert, Button, Chip, TextField, MenuItem, Dialog, DialogTitle, DialogContent, DialogActions,
         Slider, Switch, FormControlLabel, ToggleButton, ToggleButtonGroup, Table, TableHead, TableBody, TableRow, TableCell,
         TableContainer, CircularProgress, useTheme } from '@mui/material';
import { alpha } from '@mui/material/styles';
import ShowChartOutlined from '@mui/icons-material/ShowChartOutlined';
import ArrowUpwardRounded from '@mui/icons-material/ArrowUpwardRounded';
import ArrowDownwardRounded from '@mui/icons-material/ArrowDownwardRounded';
import TrendingFlatRounded from '@mui/icons-material/TrendingFlatRounded';
import EditNoteOutlined from '@mui/icons-material/EditNoteOutlined';
import AddOutlined from '@mui/icons-material/AddOutlined';
import api from '../api';
import { fmtDate, fmtNumber, t, tx } from '../i18n';

const errorOf = (e: any, fallback: string) => {
  const st = e?.response?.status;
  if (!st || (st === 404 && !e?.response?.data?.detail)) return t('feature.err_server');
  if (st === 403) return t('feature.err_forbidden');
  if (st === 422) return t('progress.err_range');
  if (st === 409) return t('progress.err_conflict');
  return fallback;
};
const nameOf = (m: any) => m.i18n ? t(m.i18n) : tx(m.label);
const unitOf = (m: any) => m.unit ? ' ' + m.unit : '';
const one = (n: number) => fmtNumber(n, { maximumFractionDigits: 1 });
const shown = (m: any, v: number) => m.kind === 'yes_no' ? (v ? t('common.yes') : t('common.no')) : one(v) + unitOf(m);
const signed = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '') + one(Math.abs(n));
const day = (at: string) => fmtDate(at, { day: 'numeric', month: 'short', year: 'numeric' });

const RANGES: [string, number][] = [['1m', 31], ['3m', 92], ['12m', 366], ['all', 0]];
const inRange = (points: any[], days: number) => {
  if (!days) return points;
  const from = Date.now() - days * 86400000;
  return points.filter(p => new Date(p.at).getTime() >= from);
};

// One value over time. `compact` is the card's small version: no axis words.
const LineChart: React.FC<{ measure: any; points: any[]; compact?: boolean }> = ({ measure, points, compact }) => {
  const theme = useTheme();
  const [hover, setHover] = useState<number | null>(null);
  const W = compact ? 280 : 640, H = compact ? 72 : 240;
  const L = compact ? 8 : 44, R = compact ? 8 : 16, T = compact ? 8 : 14, B = compact ? 8 : 30;
  const times = points.map(p => new Date(p.at).getTime());
  const t0 = times.length ? Math.min(...times) : 0, t1 = times.length ? Math.max(...times) : 0;
  const vals = points.map(p => p.value).concat(measure.goal != null ? [measure.goal] : []);
  const lo = vals.length ? Math.min(...vals) : 0, hi = vals.length ? Math.max(...vals) : 1;
  const pad = (hi - lo) * 0.1 || 1;
  const y0 = Math.max(measure.low, lo - pad), y1 = Math.min(measure.high, hi + pad);
  const x = (at: number) => t1 === t0 ? (L + W - R) / 2 : L + (at - t0) * (W - L - R) / (t1 - t0);
  const y = (v: number) => H - B - (v - y0) * (H - T - B) / ((y1 - y0) || 1);
  const line = points.map((p, i) => (i ? 'L' : 'M') + x(times[i]).toFixed(1) + ',' + y(p.value).toFixed(1)).join(' ');
  const ink = theme.palette.primary.main, grid = theme.palette.divider, muted = theme.palette.text.secondary;
  const ticks = compact ? [] : [y0, (y0 + y1) / 2, y1];
  const h = hover != null ? points[hover] : null;
  return (
    <Box sx={{ position: 'relative', width: '100%' }}>
      <svg viewBox={'0 0 ' + W + ' ' + H} width="100%" role="img" aria-label={nameOf(measure)} style={{ display: 'block' }}>
        {ticks.map((v, i) => (
          <g key={i}>
            <line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke={grid} strokeWidth={1} />
            <text x={L - 6} y={y(v) + 4} textAnchor="end" fontSize={11} fill={muted}>{one(v)}</text>
          </g>
        ))}
        {measure.goal != null && <line x1={L} x2={W - R} y1={y(measure.goal)} y2={y(measure.goal)} stroke={muted} strokeWidth={1} strokeDasharray="4 4" />}
        {!compact && points.length > 0 && <text x={L} y={H - 8} fontSize={11} fill={muted}>{day(points[0].at)}</text>}
        {!compact && points.length > 1 && <text x={W - R} y={H - 8} textAnchor="end" fontSize={11} fill={muted}>{day(points[points.length - 1].at)}</text>}
        <path d={line} fill="none" stroke={ink} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {points.map((p, i) => (
          <g key={i} data-testid="chart-point" onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onClick={() => setHover(i)}>
            <circle cx={x(times[i])} cy={y(p.value)} r={14} fill="transparent" />
            <circle cx={x(times[i])} cy={y(p.value)} r={compact ? 3 : 4} fill={ink} stroke={theme.palette.background.paper} strokeWidth={2} />
          </g>
        ))}
      </svg>
      {h && (
        <Paper variant="outlined" sx={{ position: 'absolute', top: 0, insetInlineEnd: 0, px: 1, py: 0.5, pointerEvents: 'none' }}>
          <Typography variant="caption" sx={{ display: 'block', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{shown(measure, h.value)}</Typography>
          <Typography variant="caption" color="text.secondary">{day(h.at)}</Typography>
        </Paper>
      )}
    </Box>
  );
};

// A yes/no measure is counted, never drawn as a line between 0 and 1.
const yesOf = (m: any) => (m.points || []).filter((p: any) => Number(p.value) === 1).length;
const yesLine = (m: any) => tx('Yes {x} of {y}', { x: fmtNumber(yesOf(m)), y: fmtNumber((m.points || []).length) });

const ChangeLine: React.FC<{ m: any }> = ({ m }) => (
  <Typography variant="body2" color="text.secondary" sx={{ fontVariantNumeric: 'tabular-nums' }}>
    {m.kind === 'yes_no'
      ? ((m.points || []).length ? yesLine(m) + (m.first ? ' · ' + t('progress.first_value', { date: day(m.first.at) }) : '') : t('progress.no_values'))
      : m.change != null ? t('progress.change_since', { change: signed(m.change) + unitOf(m), date: day(m.first.at) })
      : m.first ? t('progress.first_value', { date: day(m.first.at) }) : t('progress.no_values')}
  </Typography>
);

// Each yes/no entry as a square, oldest first: filled for yes.
const YesNo: React.FC<{ m: any; big?: boolean }> = ({ m, big }) => {
  const theme = useTheme();
  const pts: any[] = (m.points || []).slice(big ? -90 : -28);
  return (
    <Box role="img" aria-label={yesLine(m)} sx={{ display: 'flex', flexWrap: 'wrap', gap: big ? '6px' : '4px' }}>
      {pts.map((p, i) => (
        <Box key={i} title={day(p.at) + ': ' + shown(m, p.value)}
          sx={{ width: big ? 16 : 11, height: big ? 16 : 11, borderRadius: big ? '5px' : '3px',
                backgroundColor: Number(p.value) === 1 ? theme.palette.success.main : alpha(theme.palette.text.secondary, 0.16) }} />
      ))}
    </Box>
  );
};

// The change since the first value, as an arrow: green / amber when the measure
// has a goal (closer to it or further), otherwise only its direction.
const Delta: React.FC<{ m: any }> = ({ m }) => {
  const theme = useTheme();
  if (m.kind === 'yes_no' || m.change == null) return null;
  const up = m.change > 0, flat = m.change === 0;
  const toward = m.goal != null && m.first && m.latest && !flat
    ? Math.abs(m.goal - m.latest.value) < Math.abs(m.goal - m.first.value) : null;
  const col = toward === null ? (flat ? theme.palette.text.secondary : up ? theme.palette.primary.main : theme.palette.info.main)
    : toward ? theme.palette.success.main : theme.palette.warning.main;
  const Icon = flat ? TrendingFlatRounded : up ? ArrowUpwardRounded : ArrowDownwardRounded;
  return (
    <Box component="span" title={toward === null ? '' : toward ? tx('Closer to the goal') : tx('Further from the goal')}
      sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.25, px: 1, py: 0.25, borderRadius: '999px', fontWeight: 700,
            fontSize: '0.8rem', fontVariantNumeric: 'tabular-nums', color: col, backgroundColor: alpha(col, 0.1), whiteSpace: 'nowrap' }}>
      <Icon sx={{ fontSize: 16 }} />{signed(m.change)}{unitOf(m)}
    </Box>
  );
};
// Under the arrow: where the change is counted from (the arrow already says how much).
const Since: React.FC<{ m: any }> = ({ m }) => (m.kind !== 'yes_no' && m.change != null && m.first
  ? <Typography variant="body2" color="text.secondary">{tx('since the first value, {date}', { date: day(m.first.at) })}</Typography>
  : <ChangeLine m={m} />);
// The value without its unit (the unit sits beside it, smaller).
const bare = (m: any) => (m.kind === 'yes_no' ? ((m.points || []).length ? yesLine(m) : '—') : m.latest ? one(m.latest.value) : '—');

// The full chart: ranges, the goal, and a table view.
const ChartDialog: React.FC<{ m: any; onClose: () => void }> = ({ m, onClose }) => {
  const [range, setRange] = useState('all');
  const [asTable, setAsTable] = useState(false);
  const days = (RANGES.find(r => r[0] === range) || RANGES[3])[1];
  const points = useMemo(() => inRange(m?.points || [], days), [m, days]);
  if (!m) return null;
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="md">
      <DialogTitle>{nameOf(m)}</DialogTitle>
      <DialogContent>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
          <ToggleButtonGroup size="small" exclusive value={range} onChange={(_e, v) => v && setRange(v)} aria-label={t('progress.range')}>
            {RANGES.map(([k]) => <ToggleButton key={k} value={k}>{t('progress.range_' + k)}</ToggleButton>)}
          </ToggleButtonGroup>
          <FormControlLabel control={<Switch checked={asTable} onChange={e => setAsTable(e.target.checked)} />} label={t('progress.table')} />
        </Box>
        <ChangeLine m={m} />
        {m.goal != null && <Typography variant="caption" color="text.secondary">{t('progress.goal_line', { goal: shown(m, m.goal) })}</Typography>}
        {points.length === 0 ? <Typography color="text.secondary" sx={{ py: 3 }}>{t('progress.none_in_range')}</Typography>
          : asTable ? (
            <TableContainer sx={{ mt: 1, maxHeight: 340 }}>
              <Table size="small" stickyHeader>
                <TableHead><TableRow><TableCell>{t('progress.date')}</TableCell><TableCell align="right">{t('progress.value')}</TableCell></TableRow></TableHead>
                <TableBody>
                  {[...points].reverse().map((p, i) => (
                    <TableRow key={i}><TableCell>{fmtDate(p.at, { dateStyle: 'medium', timeStyle: 'short' })}</TableCell>
                      <TableCell align="right" sx={{ fontVariantNumeric: 'tabular-nums' }}>{shown(m, p.value)}</TableCell></TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          ) : m.kind === 'yes_no' ? <Box sx={{ mt: 1.5 }}><YesNo m={{ ...m, points }} big /></Box>
          : <Box sx={{ mt: 1 }}><LineChart measure={m} points={points} /></Box>}
      </DialogContent>
      <DialogActions><Button onClick={onClose}>{t('common.close')}</Button></DialogActions>
    </Dialog>
  );
};

// "Log today": one control per measure, each pre-set to its last value; one Save.
const LogDialog: React.FC<{ measures: any[]; personId?: string; onClose: () => void; onSaved: () => void }> = ({ measures, personId, onClose, onSaved }) => {
  const [form, setForm] = useState<Record<string, any>>(() => Object.fromEntries(measures.map(m => [m.key, m.latest ? m.latest.value : ''])));
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: any) => { setForm(f => ({ ...f, [k]: v })); setTouched(x => ({ ...x, [k]: true })); };
  const chosen = measures.filter(m => touched[m.key] && form[m.key] !== '');
  const save = async () => {
    setBusy(true); setError('');
    try {
      await api.post('/api/progress/entries', { person_id: personId || undefined, at: new Date().toISOString(),
        entries: chosen.map(m => ({ measure_key: m.key, value: Number(String(form[m.key]).replace(',', '.')) })) });
      onSaved();
    } catch (e) { setError(errorOf(e, t('feature.err_save'))); } finally { setBusy(false); }
  };
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>{t('progress.log_today')}</DialogTitle>
      <DialogContent>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>{t('progress.log_hint')}</Typography>
        {measures.map(m => (
          <Box key={m.key} sx={{ mb: 2 }}>
            {m.kind === 'scale' ? (
              <>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>{nameOf(m)}{form[m.key] !== '' ? ': ' + one(Number(form[m.key])) : ''}</Typography>
                <Slider value={form[m.key] === '' ? m.low : Number(form[m.key])} min={m.low} max={m.high} step={1} valueLabelDisplay="auto"
                  marks={[{ value: m.low, label: one(m.low) }, { value: m.high, label: one(m.high) }]}
                  aria-label={nameOf(m)} onChange={(_e, v) => set(m.key, v as number)} />
              </>
            ) : m.kind === 'yes_no' ? (
              <FormControlLabel control={<Switch checked={Number(form[m.key]) === 1} onChange={e => set(m.key, e.target.checked ? 1 : 0)} />} label={nameOf(m)} />
            ) : (
              <TextField fullWidth size="small" inputMode="decimal" label={nameOf(m) + unitOf(m)} value={form[m.key]}
                helperText={t('progress.between', { low: one(m.low), high: one(m.high) })} onChange={e => set(m.key, e.target.value)} />
            )}
          </Box>
        ))}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t('common.cancel')}</Button>
        <Button variant="contained" disabled={busy || chosen.length === 0} onClick={save}>{t('common.save')}</Button>
      </DialogActions>
    </Dialog>
  );
};

// One card per measure: the latest value large, the change in words, a small line.
const Charts: React.FC<{ url: string; personId?: string; canLog: boolean; noMeasures: string }> = ({ url, personId, canLog, noMeasures }) => {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState('');
  const [open, setOpen] = useState<any>(null);
  const [logging, setLogging] = useState(false);
  const load = () => { setError(''); api.get(url).then(r => setData(r.data)).catch(e => setError(errorOf(e, t('feature.err_load')))); };
  useEffect(() => { setData(null); load(); }, [url]);
  if (error) return <Alert severity="error">{error}</Alert>;
  if (!data) return <Box sx={{ p: 3 }}><CircularProgress size={24} aria-label={t('common.loading')} /></Box>;
  const list: any[] = data.measures || [];
  if (!list.length) return (
    <Paper variant="outlined" sx={emptyPanelSx}>
      <EmptyIcon><ShowChartOutlined /></EmptyIcon>
      <Typography sx={emptyTextSx}>{noMeasures}</Typography>
    </Paper>
  );
  // The chart grid (owner 2026-12-08): the measure with the most values as the
  // hero, a line measure before a yes/no one; the others as smaller cards.
  const count = (m: any) => (m.points || []).length;
  const ranked = [...list].sort((a, b) => Number(b.kind !== 'yes_no') - Number(a.kind !== 'yes_no') || count(b) - count(a));
  const hero = ranked.find(m => count(m) > 0 && m.kind !== 'yes_no') || ranked.find(m => count(m) > 0) || null;
  const rest = list.filter(m => m !== hero);
  const open_ = (m: any) => ({ role: 'button', tabIndex: 0, onClick: () => setOpen(m),
                               onKeyDown: (e: React.KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setOpen(m); } } });
  return (
    <>
      {canLog && <Box sx={{ mb: 2 }}><Button variant="contained" startIcon={<EditNoteOutlined />} sx={{ borderRadius: '12px' }} onClick={() => setLogging(true)}>{t('progress.log_today')}</Button></Box>}
      {hero && (
        <Paper variant="outlined" {...open_(hero)}
          sx={(th: any) => ({ p: { xs: 2, md: 3 }, mb: 2, borderRadius: '20px', cursor: 'pointer', overflow: 'hidden',
                              background: `linear-gradient(135deg, ${alpha(th.palette.primary.main, 0.08)} 0%, ${th.palette.background.paper} 55%)`,
                              boxShadow: `0 1px 2px rgba(16,24,40,0.04), 0 14px 34px ${alpha(th.palette.primary.main, 0.08)}`,
                              transition: 'box-shadow .2s ease', '&:hover': { boxShadow: `0 2px 4px rgba(16,24,40,0.05), 0 18px 40px ${alpha(th.palette.primary.main, 0.14)}` } })}>
          <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap' }}>
            <Box sx={{ minWidth: 0 }}>
              <Typography sx={{ fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'primary.main' }}>
                {tx('Most recorded')} · {tx('{n} values', { n: fmtNumber(count(hero)) })}</Typography>
              <Typography variant="h6" sx={{ fontWeight: 700, lineHeight: 1.3 }}>{nameOf(hero)}</Typography>
              <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1.25, flexWrap: 'wrap', mt: 0.5 }}>
                <Typography sx={{ fontSize: { xs: '2rem', md: '2.5rem' }, fontWeight: 800, lineHeight: 1.1, letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums' }}>{bare(hero)}</Typography>
                {hero.kind !== 'yes_no' && hero.unit && <Typography color="text.secondary" sx={{ fontWeight: 600 }}>{hero.unit}</Typography>}
                <Delta m={hero} />
              </Box>
              <Since m={hero} />
            </Box>
            {hero.goal != null && hero.kind !== 'yes_no' && <Chip size="small" variant="outlined" label={t('progress.goal_line', { goal: shown(hero, hero.goal) })} />}
          </Box>
          <Box sx={{ mt: 2 }}>{hero.kind === 'yes_no' ? <YesNo m={hero} big /> : <LineChart measure={hero} points={hero.points} />}</Box>
        </Paper>
      )}
      <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(3, minmax(0, 1fr))' } }}>
        {rest.map(m => (
          <Paper key={m.key} variant="outlined" {...open_(m)}
            sx={(th: any) => ({ p: 2, borderRadius: '16px', cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: 0.5, minWidth: 0,
                                boxShadow: '0 1px 2px rgba(16,24,40,0.04)', transition: 'box-shadow .2s ease, transform .15s ease',
                                '&:hover': { transform: 'translateY(-2px)', boxShadow: `0 12px 26px ${alpha(th.palette.primary.main, 0.12)}` } })}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 600, flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{nameOf(m)}</Typography>
              {m.kind !== 'yes_no' && m.unit && <Chip size="small" variant="outlined" label={m.unit} sx={{ height: 22 }} />}
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1, flexWrap: 'wrap' }}>
              <Typography sx={{ fontSize: m.kind === 'yes_no' ? '1.45rem' : '1.9rem', fontWeight: 700, lineHeight: 1.2, fontVariantNumeric: 'tabular-nums' }}>{bare(m)}</Typography>
              <Delta m={m} />
            </Box>
            <Since m={m} />
            {count(m) > 0 && <Box sx={{ mt: 1 }}>{m.kind === 'yes_no' ? <YesNo m={m} /> : <LineChart measure={m} points={m.points} compact />}</Box>}
          </Paper>
        ))}
      </Box>
      {open && <ChartDialog m={open} onClose={() => setOpen(null)} />}
      {logging && <LogDialog measures={list} personId={personId} onClose={() => setLogging(false)} onSaved={() => { setLogging(false); load(); }} />}
    </>
  );
};

const BLANK = { label: '', unit: '', kind: 'number', low: '0', high: '10', goal: '' };

const ProgressCharts: React.FC = () => {
  const [people, setPeople] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [person, setPerson] = useState<any>(null);
  const [measures, setMeasures] = useState<any[]>([]);
  const [edit, setEdit] = useState<any>(null);       // null, or the dialog's form (with `key` when editing)
  const [busy, setBusy] = useState(false);
  const [dialogError, setDialogError] = useState('');
  const [stamp, setStamp] = useState(0);
  const load = () => {
    api.get('/api/progress/people').then(r => setPeople(r.data.items || [])).catch(e => setError(errorOf(e, t('feature.err_load')))).finally(() => setLoading(false));
    api.get('/api/progress/measures').then(r => setMeasures(r.data || [])).catch(() => {});
  };
  useEffect(() => { load(); }, []);
  const save = async () => {
    setBusy(true); setDialogError('');
    const body = { label: edit.label, unit: edit.unit, kind: edit.kind, low: Number(edit.low), high: Number(edit.high),
                   goal: edit.goal === '' ? null : Number(edit.goal) };
    try {
      if (edit.key) await api.put('/api/progress/measures/' + edit.key, body);
      else await api.post('/api/progress/measures', body);
      setEdit(null); setStamp(s => s + 1); load();
    } catch (e) { setDialogError(errorOf(e, t('feature.err_save'))); } finally { setBusy(false); }
  };
  return (
    <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 1280 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1, flexWrap: 'wrap', mb: 2 }}>
        <Box>
          <PageTitle hint={"ProgressCharts"}>Progress</PageTitle>
          <Typography variant="body2" color="text.secondary">{t('progress.staff_intro')}</Typography>
        </Box>
        <Button variant="outlined" startIcon={<AddOutlined />} onClick={() => { setDialogError(''); setEdit({ ...BLANK }); }}>{t('progress.add_measure')}</Button>
      </Box>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {measures.length > 0 && (
        <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap', mb: 2 }}>
          {measures.map(m => <Chip key={m.key} variant="outlined" size="small" icon={<ShowChartOutlined />}
            label={nameOf(m) + (m.goal != null ? ' · ' + t('progress.goal_line', { goal: shown(m, m.goal) }) : '')}
            onClick={() => { setDialogError(''); setEdit({ ...m, key: m.key, low: String(m.low), high: String(m.high), goal: m.goal == null ? '' : String(m.goal) }); }} />)}
        </Box>
      )}
      {person ? (
        <>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2, flexWrap: 'wrap' }}>
            <Button onClick={() => { setPerson(null); load(); }}>{t('common.back')}</Button>
            <Typography sx={{ fontWeight: 600 }}>{person.name}</Typography>
          </Box>
          <Charts key={stamp} url={'/api/progress/' + person.id} personId={person.id} canLog noMeasures={t('progress.no_measures_staff')} />
        </>
      ) : loading ? <Box sx={{ p: 3 }}><CircularProgress size={24} aria-label={t('common.loading')} /></Box>
        : people.length === 0 ? (
          <Paper variant="outlined" sx={emptyPanelSx}>
            <EmptyIcon><ShowChartOutlined /></EmptyIcon>
            <Typography sx={emptyTextSx}>{t('progress.no_people')}</Typography>
          </Paper>
        ) : (
          /* 10.19: one card per person, biggest change first (same order, same click) */
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0,1fr)', sm: 'repeat(2, minmax(0,1fr))', lg: 'repeat(3, minmax(0,1fr))' } }}>
            {people.map(p => {
              const ch = p.biggest ? Number(p.biggest.change) : 0;
              const Arrow = ch > 0 ? ArrowUpwardRounded : ch < 0 ? ArrowDownwardRounded : TrendingFlatRounded;
              const initials = String(p.name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w: string) => w[0]).join('').toUpperCase();
              return (
                <Paper key={p.id} variant="outlined" tabIndex={0} role="button" onClick={() => setPerson(p)} onKeyDown={e => { if (e.key === 'Enter') setPerson(p); }}
                  sx={{ p: 2, borderRadius: '16px', cursor: 'pointer', minWidth: 0, transition: 'all .15s',
                        '&:hover': { borderColor: 'primary.main', boxShadow: th => `0 10px 28px ${alpha(th.palette.primary.main, 0.12)}`, transform: 'translateY(-1px)' } }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1.5 }}>
                    <Box sx={{ width: 40, height: 40, borderRadius: '50%', display: 'grid', placeItems: 'center', fontWeight: 700, fontSize: '0.85rem', flexShrink: 0,
                               color: 'primary.main', bgcolor: th => alpha(th.palette.primary.main, 0.1) }}>{initials}</Box>
                    <Box sx={{ minWidth: 0, flex: 1 }}>
                      <Typography noWrap sx={{ fontWeight: 600 }}>{p.name}</Typography>
                      <Typography variant="caption" color="text.secondary">{t('progress.last')}: {p.last ? day(p.last) : '—'}</Typography>
                    </Box>
                  </Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, p: 1.25, borderRadius: '12px', bgcolor: th => alpha(th.palette.primary.main, 0.05) }}>
                    {p.biggest ? (
                      <>
                        <Box sx={{ width: 28, height: 28, borderRadius: '8px', display: 'grid', placeItems: 'center', bgcolor: 'background.paper', color: 'primary.main', flexShrink: 0 }}>
                          <Arrow sx={{ fontSize: 18 }} />
                        </Box>
                        <Box sx={{ minWidth: 0 }}>
                          <Typography variant="caption" color="text.secondary" noWrap component="div">{t('progress.biggest')}</Typography>
                          <Typography noWrap sx={{ fontWeight: 600, fontSize: '0.9rem', fontVariantNumeric: 'tabular-nums' }}>
                            {nameOf(p.biggest)}: {signed(p.biggest.change)}{unitOf(p.biggest)}
                          </Typography>
                        </Box>
                      </>
                    ) : (
                      <Typography variant="body2" color="text.secondary">{t('progress.biggest')}: —</Typography>
                    )}
                  </Box>
                </Paper>
              );
            })}
          </Box>
        )}
      <Dialog open={!!edit} onClose={() => setEdit(null)} fullWidth maxWidth="sm">
        <DialogTitle>{edit?.key ? t('progress.edit_measure') : t('progress.add_measure')}</DialogTitle>
        <DialogContent>
          {dialogError && <Alert severity="error" sx={{ mb: 2 }}>{dialogError}</Alert>}
          {edit && (
            <Box sx={{ display: 'grid', gap: 2, pt: 1, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
              <TextField required autoFocus label={t('progress.measure_name')} value={edit.label} onChange={e => setEdit({ ...edit, label: e.target.value })} sx={{ gridColumn: '1 / -1' }} />
              <TextField select label={t('progress.kind')} value={edit.kind} onChange={e => setEdit({ ...edit, kind: e.target.value })}>
                <MenuItem value="number">{t('progress.kind_number')}</MenuItem>
                <MenuItem value="scale">{t('progress.kind_scale')}</MenuItem>
                <MenuItem value="yes_no">{t('progress.kind_yes_no')}</MenuItem>
              </TextField>
              <TextField label={t('progress.unit')} value={edit.unit} onChange={e => setEdit({ ...edit, unit: e.target.value })} />
              {edit.kind !== 'yes_no' && <TextField required inputMode="decimal" label={t('progress.lowest')} value={edit.low} onChange={e => setEdit({ ...edit, low: e.target.value })} />}
              {edit.kind !== 'yes_no' && <TextField required inputMode="decimal" label={t('progress.highest')} value={edit.high} onChange={e => setEdit({ ...edit, high: e.target.value })} />}
              <TextField inputMode="decimal" label={t('progress.goal')} helperText={t('progress.goal_hint')} value={edit.goal} onChange={e => setEdit({ ...edit, goal: e.target.value })} sx={{ gridColumn: '1 / -1' }} />
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEdit(null)}>{t('common.cancel')}</Button>
          <Button variant="contained" disabled={busy || !edit?.label?.trim()} onClick={save}>{t('common.save')}</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default ProgressCharts;
