import PageTitle from '../design/PageTitle';
import React, { useEffect, useState } from 'react';
import { Alert, Autocomplete, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle,
         IconButton, MenuItem, Paper, Tab, Tabs, Table, TableBody, TableCell, TableHead, TableRow, TextField,
         Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import ChildCareOutlined from '@mui/icons-material/ChildCareOutlined';
import AddOutlined from '@mui/icons-material/AddOutlined';
import DeleteOutline from '@mui/icons-material/DeleteOutline';
import EditOutlined from '@mui/icons-material/EditOutlined';
import UploadFileOutlined from '@mui/icons-material/UploadFileOutlined';
import TableChartOutlined from '@mui/icons-material/TableChartOutlined';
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
        <PageTitle hint={"GrowthCharts"}>{title}</PageTitle>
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

const MEASURES = ['weight', 'length', 'head'];
const UNIT: Record<string, string> = { weight: 'kg', length: 'cm', head: 'cm' };
const FIELD: Record<string, string> = { weight: 'weight_kg', length: 'length_cm', head: 'head_cm' };
const one = (n: number) => fmtNumber(n, { maximumFractionDigits: 1 });
const ageText = (m: number) => t('gr.age_months', { n: one(m) });
const pctText = (v: any) => t('gr.percentile_z', { p: one(v.percentile), z: fmtNumber(v.z, { maximumFractionDigits: 2 }) });

// One measure by age in months. The app draws the child's own points only: no reference curves.
const GrowthChart: React.FC<{ measure: string; points: any[] }> = ({ measure, points }) => {
  const theme = useTheme();
  const pts = points.filter(p => p.values?.[measure]).map(p => ({ x: Number(p.age_months), y: Number(p.values[measure].value), v: p.values[measure], on: p.measured_on }));
  if (!pts.length) return <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>{t('gr.no_values')}</Typography>;
  const W = 560, H = 220, L = 44, R = 14, T = 12, B = 30;
  const xs = pts.map(p => p.x), ys = pts.map(p => p.y);
  const x0 = Math.min(0, ...xs), x1 = Math.max(x0 + 1, ...xs);
  const lo = Math.min(...ys), hi = Math.max(...ys), pad = (hi - lo) * 0.15 || 1;
  const y0 = Math.max(0, lo - pad), y1 = hi + pad;
  const X = (v: number) => L + (v - x0) * (W - L - R) / ((x1 - x0) || 1);
  const Y = (v: number) => H - B - (v - y0) * (H - T - B) / ((y1 - y0) || 1);
  const ink = theme.palette.primary.main, grid = theme.palette.divider, muted = theme.palette.text.secondary;
  return (
    <svg viewBox={'0 0 ' + W + ' ' + H} width="100%" role="img" aria-label={t('gr.m_' + measure)} style={{ display: 'block' }}>
      {[y0, (y0 + y1) / 2, y1].map((v, i) => <g key={i}>
        <line x1={L} x2={W - R} y1={Y(v)} y2={Y(v)} stroke={grid} strokeWidth={1} />
        <text x={L - 6} y={Y(v) + 4} textAnchor="end" fontSize={11} fill={muted}>{one(v)}</text></g>)}
      <text x={L} y={H - 8} fontSize={11} fill={muted}>{ageText(x0)}</text>
      <text x={W - R} y={H - 8} textAnchor="end" fontSize={11} fill={muted}>{ageText(x1)}</text>
      {pts.length > 1 && <polyline points={pts.map(p => X(p.x).toFixed(1) + ',' + Y(p.y).toFixed(1)).join(' ')} fill="none" stroke={ink} strokeWidth={2} strokeLinejoin="round" />}
      {pts.map((p, i) => <circle key={i} cx={X(p.x)} cy={Y(p.y)} r={4} fill={ink} stroke={theme.palette.background.paper} strokeWidth={2}>
        <title>{dayOf(p.on) + ' · ' + ageText(p.x) + ' · ' + one(p.y) + ' ' + UNIT[measure] + (p.v.percentile != null ? ' · ' + pctText(p.v) + ' (' + p.v.source + ')' : '')}</title>
      </circle>)}
    </svg>
  );
};

// A value, and its percentile with the table it came from; never a label.
const Cell: React.FC<{ v: any; measure: string; hasRef: boolean }> = ({ v, measure, hasRef }) => !v ? <Typography variant="body2" color="text.secondary">—</Typography> : (
  <Box>
    <Typography variant="body2" sx={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{one(v.value)} {UNIT[measure]}</Typography>
    {v.percentile != null
      ? <Typography variant="caption" color="text.secondary" component="div">{pctText(v)} · {t('gr.source', { source: v.source })}</Typography>
      : <Typography variant="caption" color="text.secondary" component="div">{t(hasRef ? 'gr.outside_table' : 'gr.no_table')}</Typography>}
  </Box>
);

const ChildForm: React.FC<{ value: any; set: (v: any) => void; parentPicker: boolean }> = ({ value, set, parentPicker }) => (
  <Box sx={{ display: 'grid', gap: 2 }}>
    {parentPicker && <PersonPicker url="/api/growth/people" value={value.person || null} onChange={p => set({ ...value, person: p })} label={t('gr.parent')} />}
    <TextField required size="small" label={t('gr.child_name')} value={value.name || ''} inputProps={{ maxLength: 120 }} onChange={e => set({ ...value, name: e.target.value })} />
    <TextField required size="small" type="date" label={t('gr.birth_date')} InputLabelProps={{ shrink: true }} inputProps={{ max: todayYmd() }} value={value.birth_date || ''} onChange={e => set({ ...value, birth_date: e.target.value })} />
    <TextField select required size="small" label={t('gr.sex')} value={value.sex || ''} onChange={e => set({ ...value, sex: e.target.value })}>
      <MenuItem value="female">{t('gr.sex_female')}</MenuItem><MenuItem value="male">{t('gr.sex_male')}</MenuItem></TextField>
  </Box>
);
const childBody = (v: any) => ({ name: v.name, birth_date: v.birth_date, sex: v.sex, person_id: v.person?.id ? String(v.person.id) : '' });
const childReady = (v: any, parentPicker: boolean) => !!(String(v?.name || '').trim() && v?.birth_date && v?.sex && (!parentPicker || v?.person));

const ChildView: React.FC<{ cid: number; staff: boolean; onBack: () => void }> = ({ cid, staff, onBack }) => {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState('');
  const [adding, setAdding] = useState<any>(null);
  const [editing, setEditing] = useState<any>(null);
  const [removing, setRemoving] = useState<any>(null);
  const [dialogError, setDialogError] = useState('');
  const load = () => api.get('/api/growth/children/' + cid).then(r => setData(r.data)).catch(e => setError(errorOf(e, 'feature.err_load', BY_STATUS)));
  useEffect(() => { load(); }, [cid]);
  const saveMeasure = () => {
    const b: any = { measured_on: adding.measured_on, note: adding.note || '' };
    MEASURES.forEach(k => { const v = String(adding[k] ?? '').trim(); b[FIELD[k]] = v === '' ? null : Number(v); });
    api.post('/api/growth/children/' + cid + '/measurements', b).then(() => { setAdding(null); load(); })
      .catch(e => setDialogError(errorOf(e, 'feature.err_save', BY_STATUS)));
  };
  const saveChild = () => api.put('/api/growth/children/' + cid, childBody(editing)).then(() => { setEditing(null); load(); })
    .catch(e => setDialogError(errorOf(e, 'feature.err_save', BY_STATUS)));
  const remove = () => api.delete('/api/growth/measurements/' + removing.id).then(() => { setRemoving(null); load(); })
    .catch(e => { setRemoving(null); setError(errorOf(e, 'feature.err_save', BY_STATUS)); });
  if (!data) return error ? <Alert severity="error">{error}</Alert> : <Box sx={{ p: 4, textAlign: 'center' }}><CircularProgress aria-label={t('common.loading')} /></Box>;
  const c = data.child;
  const pts: any[] = data.points || [];
  const anyValue = MEASURES.some(k => String(adding?.[k] ?? '').trim() !== '');
  return <>
    <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap', mb: 2 }}>
      <Button onClick={onBack}>← {t('gr.children')}</Button>
      <Box sx={{ flex: 1, minWidth: 180 }}>
        <Typography variant="h6" sx={{ fontWeight: 700 }}>{c.name}</Typography>
        <Typography variant="caption" color="text.secondary">{t('gr.born', { date: dayOf(c.birth_date) })} · {t('gr.sex_' + c.sex)}{staff && c.owner_name ? ' · ' + t('gr.parent') + ': ' + c.owner_name : ''}</Typography>
      </Box>
      <Button startIcon={<EditOutlined />} onClick={() => { setDialogError(''); setEditing({ name: c.name, birth_date: c.birth_date, sex: c.sex }); }}>{t('common.edit')}</Button>
      <Button variant="contained" startIcon={<AddOutlined />} onClick={() => { setDialogError(''); setAdding({ measured_on: todayYmd() }); }}>{t('gr.add_measurement')}</Button>
    </Box>
    <Alert severity="info" sx={{ mb: 2 }}>{t('gr.review_note')}</Alert>
    {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}
    <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', lg: 'repeat(3, 1fr)' }, mb: 2 }}>
      {MEASURES.map(k => <Paper key={k} variant="outlined" sx={{ p: 2, borderRadius: 3, minWidth: 0 }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 800 }}>{t('gr.m_' + k)} ({UNIT[k]})</Typography>
        {!data.refs?.[k] && <Typography variant="caption" color="text.secondary" component="p">{t('gr.no_table')}</Typography>}
        <GrowthChart measure={k} points={pts} />
      </Paper>)}
    </Box>
    {!pts.length ? <Empty icon={<ChildCareOutlined />} title={t('gr.no_values')} body={t('gr.no_values_body')} />
      : <Paper variant="outlined" sx={{ overflowX: 'auto', borderRadius: 3 }}>
        <Table size="small">
          <TableHead><TableRow><TableCell>{t('gr.measured_on')}</TableCell><TableCell>{t('gr.age')}</TableCell>
            {MEASURES.map(k => <TableCell key={k}>{t('gr.m_' + k)}</TableCell>)}<TableCell>{t('gr.entered_by')}</TableCell><TableCell /></TableRow></TableHead>
          <TableBody>{[...pts].reverse().map(p => <TableRow key={p.id}>
            <TableCell sx={{ whiteSpace: 'nowrap' }}>{dayOf(p.measured_on)}</TableCell>
            <TableCell sx={{ whiteSpace: 'nowrap' }}>{ageText(p.age_months)}</TableCell>
            {MEASURES.map(k => <TableCell key={k}><Cell v={p.values?.[k]} measure={k} hasRef={!!data.refs?.[k]} /></TableCell>)}
            <TableCell><Typography variant="body2">{p.entered_by_name}</Typography>{p.note && <Typography variant="caption" color="text.secondary">{p.note}</Typography>}</TableCell>
            <TableCell align="right"><IconButton size="small" aria-label={t('common.delete')} onClick={() => setRemoving(p)}><DeleteOutline fontSize="small" /></IconButton></TableCell>
          </TableRow>)}</TableBody>
        </Table>
      </Paper>}
    <Dialog open={!!adding} onClose={() => setAdding(null)} fullWidth maxWidth="xs">
      <DialogTitle>{t('gr.add_measurement')}</DialogTitle>
      <DialogContent dividers sx={{ display: 'grid', gap: 2 }}>
        <TextField required size="small" type="date" label={t('gr.measured_on')} InputLabelProps={{ shrink: true }} inputProps={{ min: c.birth_date, max: todayYmd() }} value={adding?.measured_on || ''} onChange={e => setAdding({ ...adding, measured_on: e.target.value })} />
        {MEASURES.map(k => <TextField key={k} size="small" type="number" label={t('gr.m_' + k) + ' (' + UNIT[k] + ')'} inputProps={{ step: '0.1', min: 0 }} value={adding?.[k] ?? ''} onChange={e => setAdding({ ...adding, [k]: e.target.value })} />)}
        <Typography variant="caption" color="text.secondary">{t('gr.one_needed')}</Typography>
        <TextField size="small" label={t('s5.notes_optional')} value={adding?.note || ''} inputProps={{ maxLength: 300 }} onChange={e => setAdding({ ...adding, note: e.target.value })} />
        {dialogError && <Alert severity="error">{dialogError}</Alert>}
      </DialogContent>
      <DialogActions><Button onClick={() => setAdding(null)}>{t('common.cancel')}</Button><Button variant="contained" disabled={!adding?.measured_on || !anyValue} onClick={saveMeasure}>{t('common.save')}</Button></DialogActions>
    </Dialog>
    <Dialog open={!!editing} onClose={() => setEditing(null)} fullWidth maxWidth="xs">
      <DialogTitle>{t('gr.edit_child')}</DialogTitle>
      <DialogContent dividers>{editing && <ChildForm value={editing} set={setEditing} parentPicker={false} />}
        {dialogError && <Alert severity="error" sx={{ mt: 2 }}>{dialogError}</Alert>}</DialogContent>
      <DialogActions><Button onClick={() => setEditing(null)}>{t('common.cancel')}</Button><Button variant="contained" disabled={!childReady(editing, false)} onClick={saveChild}>{t('common.save')}</Button></DialogActions>
    </Dialog>
    <Confirm open={!!removing} title={t('gr.delete_measure_title')} body={t('gr.delete_measure_body', { date: dayOf(removing?.measured_on) })} yes={t('common.delete')} onYes={remove} onNo={() => setRemoving(null)} />
  </>;
};

const REF_STATUS: Record<number, string> = { ...BY_STATUS, 403: 'gr.admin_only', 422: 'gr.bad_csv', 413: 'gr.file_too_big' };

const GrowthCharts: React.FC = () => {
  const [tab, setTab] = useState(0);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [kids, setKids] = useState<any[] | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const [adding, setAdding] = useState<any>(null);
  const [dialogError, setDialogError] = useState('');
  const [filter, setFilter] = useState('');
  const [refs, setRefs] = useState<any | null>(null);
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState<any>(null);
  const loadKids = () => api.get('/api/growth/children').then(r => setKids(listOf(r.data))).catch(e => { setKids([]); setError(errorOf(e, 'feature.err_load', BY_STATUS)); });
  const loadRefs = () => api.get('/api/growth/references').then(r => setRefs(r.data)).catch(e => { setRefs({ items: [] }); setError(errorOf(e, 'feature.err_load', BY_STATUS)); });
  useEffect(() => { loadKids(); }, []);
  useEffect(() => { if (tab === 1) loadRefs(); }, [tab]);
  const addChild = () => api.post('/api/growth/children', childBody(adding)).then(r => { setAdding(null); loadKids(); setOpen(r.data.id); })
    .catch(e => setDialogError(errorOf(e, 'feature.err_save', BY_STATUS)));
  const upload = async (f?: File | null) => {
    if (!f) return;
    setError(''); setNote('');
    if (f.size > 2000000) { setError(t('gr.file_too_big')); return; }
    setBusy(true);
    try { const r = await api.post('/api/growth/references', { csv: await f.text() }); setRefs({ ...refs, items: r.data.items }); setNote(t('gr.uploaded_ok', { n: r.data.saved })); }
    catch (e) { setError(errorOf(e, 'feature.err_save', REF_STATUS)); }
    setBusy(false);
  };
  const removeRef = () => api.delete('/api/growth/references/' + removing.measure + '/' + removing.sex).then(() => { setRemoving(null); loadRefs(); })
    .catch(e => { setRemoving(null); setError(errorOf(e, 'feature.err_save', REF_STATUS)); });
  const shown = (kids || []).filter(k => !filter || (k.name + ' ' + (k.owner_name || '')).toLowerCase().includes(filter.toLowerCase()));
  return (
    <Page title="Growth charts" sub={t('gr.staff_intro')}>
      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}
      {open != null ? <ChildView cid={open} staff onBack={() => { setOpen(null); loadKids(); }} /> : <>
        <Tabs value={tab} onChange={(_e, v) => setTab(v)} sx={{ mb: 2 }} variant="scrollable" allowScrollButtonsMobile>
          <Tab label={t('gr.children')} /><Tab label={t('gr.references')} /></Tabs>
        {tab === 0 && <>
          <Box sx={{ display: 'flex', gap: 1.5, mb: 2, flexWrap: 'wrap', alignItems: 'center' }}>
            <TextField size="small" label={t('gr.search')} value={filter} onChange={e => setFilter(e.target.value)} sx={{ width: { xs: '100%', sm: 280 } }} />
            <Box sx={{ flex: 1 }} />
            <Button variant="contained" startIcon={<AddOutlined />} onClick={() => { setDialogError(''); setAdding({}); }}>{t('gr.add_child')}</Button>
          </Box>
          {kids === null ? <CircularProgress aria-label={t('common.loading')} /> : !shown.length ? <Empty icon={<ChildCareOutlined />} title={t('gr.no_children')} body={t('gr.no_children_staff')} />
            : <Box sx={{ display: 'grid', gap: 1 }}>{shown.map(k => <Paper key={k.id} variant="outlined" onClick={() => setOpen(k.id)} sx={{ p: 1.5, borderRadius: 2, cursor: 'pointer', display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap', '&:hover': { bgcolor: 'action.hover' } }}>
              <Typography sx={{ fontWeight: 600, flex: 1, minWidth: 140 }}>{k.name}</Typography>
              <Chip size="small" label={t('gr.sex_' + k.sex)} />
              <Typography variant="caption" color="text.secondary">{t('gr.born', { date: dayOf(k.birth_date) })} · {t('gr.parent')}: {k.owner_name || '—'}</Typography></Paper>)}</Box>}
        </>}
        {tab === 1 && <>
          <Alert severity="info" sx={{ mb: 2 }}>{t('gr.ref_intro')}<Box component="code" sx={{ display: 'block', mt: 1, fontSize: 12 }}>measure,sex,age_months,L,M,S,source</Box></Alert>
          {note && <Alert severity="success" sx={{ mb: 2 }} onClose={() => setNote('')}>{note}</Alert>}
          {refs?.can_upload && <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 1.5 }}>
            <Button variant="contained" component="label" startIcon={<UploadFileOutlined />} disabled={busy}>{t('gr.upload')}
              <input hidden type="file" accept=".csv,text/csv" onChange={e => { upload(e.target.files?.[0]); e.target.value = ''; }} /></Button></Box>}
          {refs && !refs.can_upload && <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>{t('gr.admin_only')}</Typography>}
          {refs === null ? <CircularProgress aria-label={t('common.loading')} /> : !refs.items.length ? <Empty icon={<TableChartOutlined />} title={t('gr.no_refs')} body={t('gr.no_refs_body')} />
            : <Paper variant="outlined" sx={{ overflowX: 'auto', borderRadius: 3 }}>
              <Table size="small">
                <TableHead><TableRow><TableCell>{t('gr.measure')}</TableCell><TableCell>{t('gr.sex')}</TableCell><TableCell>{t('gr.ages')}</TableCell>
                  <TableCell>{t('gr.source_col')}</TableCell><TableCell>{t('gr.uploaded_col')}</TableCell><TableCell /></TableRow></TableHead>
                <TableBody>{refs.items.map((g: any) => <TableRow key={g.measure + g.sex}>
                  <TableCell>{t('gr.m_' + g.measure)}</TableCell><TableCell>{t('gr.sex_' + g.sex)}</TableCell>
                  <TableCell sx={{ whiteSpace: 'nowrap' }}>{t('gr.ages_range', { from: one(g.from_months), to: one(g.to_months), n: g.rows })}</TableCell>
                  <TableCell sx={{ overflowWrap: 'anywhere' }}>{g.source}</TableCell>
                  <TableCell><Typography variant="caption">{g.uploaded_by_name} · {whenOf(g.uploaded_at)}</Typography></TableCell>
                  <TableCell align="right">{refs.can_upload && <IconButton size="small" aria-label={t('common.delete')} onClick={() => setRemoving(g)}><DeleteOutline fontSize="small" /></IconButton>}</TableCell>
                </TableRow>)}</TableBody>
              </Table>
            </Paper>}
        </>}
      </>}
      <Dialog open={!!adding} onClose={() => setAdding(null)} fullWidth maxWidth="xs">
        <DialogTitle>{t('gr.add_child')}</DialogTitle>
        <DialogContent dividers>{adding && <ChildForm value={adding} set={setAdding} parentPicker />}
          {dialogError && <Alert severity="error" sx={{ mt: 2 }}>{dialogError}</Alert>}</DialogContent>
        <DialogActions><Button onClick={() => setAdding(null)}>{t('common.cancel')}</Button><Button variant="contained" disabled={!childReady(adding, true)} onClick={addChild}>{t('common.save')}</Button></DialogActions>
      </Dialog>
      <Confirm open={!!removing} title={t('gr.delete_ref_title')} body={t('gr.delete_ref_body')} yes={t('common.delete')} onYes={removeRef} onNo={() => setRemoving(null)} />
    </Page>
  );
};

export default GrowthCharts;
