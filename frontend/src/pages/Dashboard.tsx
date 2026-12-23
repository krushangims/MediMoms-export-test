import React, { useState, useEffect } from 'react';
import { Box, Typography, Grid, Paper, CircularProgress, Alert } from '@mui/material';
import { useAppTheme } from '../hooks/useAppTheme';
import api from '../api';
import * as dashSession from '../auth/session';
import { Button as UiButton, Chip as UiChip, Table as UiTable, TableBody as UiTableBody, TableCell as UiTableCell, TableHead as UiTableHead, TableRow as UiTableRow } from '@mui/material';
import { useNavigate as useDashNavigate } from 'react-router-dom';
import { t, appLocale, statusLabel } from '../i18n';
import D_AddIcon from '@mui/icons-material/Add';
import D_ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import D_ChevronRightIcon from '@mui/icons-material/ChevronRight';
import D_CloudUploadIcon from '@mui/icons-material/CloudUpload';
import D_EventIcon from '@mui/icons-material/Event';
import D_NotificationsActiveIcon from '@mui/icons-material/NotificationsActive';
import D_TrendingUpIcon from '@mui/icons-material/TrendingUp';
import D_ViewModuleIcon from '@mui/icons-material/ViewModule';
import D_WarningAmberIcon from '@mui/icons-material/WarningAmber';

// The shared look: the app theme's own values (hooks/useAppTheme returns a
// constant, so it can be read here), so My Home and the dashboard wear the
// colours the sidebar and the preview wear (LabConnect AI, 2026-11-27: these
// were fixed teal values while the rest of the app took the idea's colours).
const _UT = useAppTheme() as any;
const _uhex = (c: unknown, fb: string): string => (typeof c === 'string' && /^#[0-9a-fA-F]{6}$/.test(c) ? c : fb);
const UI = {
  primary: _uhex(_UT.primary, '#4F46E5'), primaryLight: _uhex(_UT.primaryLight, '#EEF2FF'),
  accent: _uhex(_UT.secondary, '#0EA5E9'), bg: _uhex(_UT.background, '#F8FAFC'), card: _uhex(_UT.surface, '#FFFFFF'),
  border: _uhex(_UT.border, '#EAECF0'), text: _uhex(_UT.text, '#101828'), muted: _uhex(_UT.textSecondary, '#667085'), radius: '12px',
  font: 'Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
};
// Icon tiles: one quiet pastel pair per item, in turn, the brand's first.
const TONES = [
  { bg: UI.primaryLight, fg: UI.primary }, { bg: '#EFF8FF', fg: '#175CD3' }, { bg: '#ECFDF3', fg: '#067647' },
  { bg: '#FEF6EE', fg: '#B93815' }, { bg: '#F4F3FF', fg: '#5925DC' },
];
const CARD_SX = { p: { xs: 2, md: 2.5 }, bgcolor: UI.card, border: `1px solid ${UI.border}`, borderRadius: UI.radius, boxShadow: 'none', minWidth: 0 };
// What a row is, in words: its first short text that is not an id, a date or a link,
// and its other short fields as its values.
const dashEntry = (row: any): { title: string; values: string } => {
  const skip = /(^id$|_id$|status$|state$|stage$|url|link|date|time|_at$|email|phone|password|token)/i;
  const shown = Object.entries(row || {}).filter(([k, v]) => (typeof v === 'string' || typeof v === 'number')
    && String(v).trim() !== '' && String(v).length <= 80 && !skip.test(k) && !/^\d{4}-\d{2}-\d{2}/.test(String(v)));
  const first = shown.find(([, v]) => typeof v === 'string');
  const title = first ? String(first[1]) : (row?.id !== undefined ? '#' + String(row.id) : '—');
  return { title, values: shown.filter(e => e !== first).slice(0, 3).map(([, v]) => String(v)).join(' · ') };
};
// A row's own date: the first field named like one, else when it was created.
const dashWhen = (row: any): any => {
  const k = Object.keys(row || {}).find(k => /(^date$|_date$|_time$|_at$|^when$)/i.test(k) && k !== 'updated_at' && row[k]);
  return k ? row[k] : row?.created_at;
};
const dashDay = (v: any): string => {
  if (!v) return '';
  const s = String(v);
  const d = new Date(s.length === 10 ? s + 'T00:00' : s);
  return isNaN(d.getTime()) ? s : d.toLocaleDateString(appLocale(), { weekday: 'short', month: 'short', day: 'numeric' });
};
const dashState = (row: any): string => {
  const k = Object.keys(row || {}).find(k => /(^|_)(status|state|stage|priority|severity|triage_level)$/i.test(k));
  return k && row[k] != null ? String(row[k]) : '';
};
// States that ask for someone now.
const DASH_URGENT = /urgent|critical|emergenc|overdue|abnormal|escalat|high|alert|fail|denied/i;

// One figure at the top: an icon, what it counts, the number, its newest entry.
const DashKpi: React.FC<{ tone: number; Icon: any; label: string; value: string; note?: string; onOpen?: () => void }> = ({ tone, Icon, label, value, note, onOpen }) => {
  const c = TONES[tone % TONES.length];
  return (
    <Paper elevation={0} sx={{ ...CARD_SX, display: 'flex', flexDirection: 'column', gap: 1 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, minWidth: 0 }}>
        <Box sx={{ width: 36, height: 36, borderRadius: '10px', bgcolor: c.bg, color: c.fg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Icon fontSize="small" /></Box>
        <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: '0.85rem', fontWeight: 600, color: UI.muted }}>{label}</Typography>
      </Box>
      <Typography sx={{ fontSize: '1.75rem', fontWeight: 700, color: UI.text, lineHeight: 1.25, fontVariantNumeric: 'tabular-nums' }}>{value}</Typography>
      {note && <Typography noWrap sx={{ fontSize: '0.8rem', color: UI.muted }}>{note}</Typography>}
      {onOpen && (
        <Box component="button" type="button" onClick={onOpen}
          sx={{ mt: 'auto', alignSelf: 'flex-start', p: 0, border: 0, background: 'none', cursor: 'pointer', font: 'inherit',
                fontSize: '0.82rem', fontWeight: 600, color: UI.primary, '&:hover': { textDecoration: 'underline' } }}>{t('home.open_label', { label }) + ' →'}</Box>
      )}
    </Paper>
  );
};
// Stage 10.17 (DermaCare v2): states that wait for someone, and states that went well.
const DASH_WAIT = /wait|pending|due|requested|open|new|booked|scheduled/i;
const DASH_GOOD = /complet|resolved|improv|recover|normal|done|met$/i;
// A list's name for one of its entries: "Patients" -> "Patient".
const dashOne = (s: string): string => String(s || '').trim().replace(/ies$/i, 'y').replace(/([^s])s$/i, '$1');
// The thing a "New" button adds: "Patient Hub" -> "Patient", "Skin Lesion Tracking" -> "Skin Lesion".
const dashNewWord = (s: string): string => dashOne(String(s || '').trim()
  .replace(/\s+(hub|management|board|registry|tracking|tracker|list|centre|center|overview|log)$/i, '') || String(s || ''));
// States that are running: a calm blue, not the brand's tint (low contrast on light brands).
const DASH_ON = /activ|confirm|approv|progress|ongoing|enrolled|assigned/i;
// Two letters for a row's tile: "Riya Shah" -> "RS".
const dashInitials = (s: string): string => {
  const w = String(s || '').split(/[\s_\-·.,]+/).filter(x => /[A-Za-z0-9]/.test(x));
  return ((w[0]?.[0] || '') + (w.length > 1 ? w[w.length - 1][0] : (w[0]?.[1] || ''))).toUpperCase() || '#';
};
// A state's colours: red needs someone, amber waits, green went well, else the brand.
const dashTone = (s: string): { bg: string; fg: string } => DASH_URGENT.test(s) ? { bg: '#FEF3F2', fg: '#B42318' }
  : DASH_GOOD.test(s) ? { bg: '#ECFDF3', fg: '#067647' } : DASH_WAIT.test(s) ? { bg: '#FFFAEB', fg: '#B54708' }
  : DASH_ON.test(s) ? { bg: '#EFF8FF', fg: '#175CD3' } : { bg: '#F2F4F7', fg: '#344054' };
const DashChip: React.FC<{ state: string }> = ({ state }) => {
  const c = dashTone(state);
  return <UiChip size="small" label={statusLabel(state)} sx={{ height: 24, fontSize: '0.75rem', fontWeight: 600, bgcolor: c.bg, color: c.fg, borderRadius: '6px' }} />;
};
const DashAvatar: React.FC<{ text: string; tone: number; square?: boolean }> = ({ text, tone, square }) => {
  const c = TONES[tone % TONES.length];
  return (
    <Box sx={{ width: square ? 44 : 34, height: square ? 44 : 34, borderRadius: square ? '12px' : '50%', bgcolor: c.bg, color: c.fg, flexShrink: 0,
               fontSize: square ? '0.85rem' : '0.75rem', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{dashInitials(text)}</Box>
  );
};
// A card's heading, with "See all ->" to its list.
const DashCardHead: React.FC<{ title: string; onAll?: () => void }> = ({ title, onAll }) => (
  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, mb: 1.5, minWidth: 0 }}>
    <Typography component="h2" noWrap sx={{ fontSize: '1.08rem', fontWeight: 700, color: UI.text, minWidth: 0 }}>{title}</Typography>
    {onAll && (
      <Box component="button" type="button" onClick={onAll}
        sx={{ p: 0, border: 0, background: 'none', cursor: 'pointer', font: 'inherit', fontSize: '0.86rem', fontWeight: 600, color: UI.primary,
              display: 'inline-flex', alignItems: 'center', gap: 0.5, flexShrink: 0, '&:hover': { textDecoration: 'underline' } }}>
        {t('home.see_all')}<D_ArrowForwardIcon sx={{ fontSize: 16 }} />
      </Box>
    )}
  </Box>
);
const DASH_CARD = { borderRadius: '16px', p: { xs: 2, md: 2.75 }, boxShadow: '0 1px 2px rgba(16,24,40,0.04)' };
// One figure at the top: icon and name, a big number, how its entries stand.
const DashFigure: React.FC<{ tone: number; Icon: any; label: string; value: string; note?: string; onOpen?: () => void }> = ({ tone, Icon, label, value, note, onOpen }) => {
  const c = TONES[tone % TONES.length];
  return (
    <Paper elevation={0} role={onOpen ? 'link' : undefined} tabIndex={onOpen ? 0 : undefined} onClick={onOpen}
      onKeyDown={e => { if (onOpen && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onOpen(); } }}
      sx={{ ...CARD_SX, ...DASH_CARD, position: 'relative', overflow: 'hidden', display: 'flex', flexDirection: 'column', gap: 1.25, cursor: onOpen ? 'pointer' : 'default',
            background: `linear-gradient(160deg, ${c.bg} 0%, ${UI.card} 46%)`,
            transition: 'box-shadow 0.18s, transform 0.18s, border-color 0.18s',
            '&:hover': onOpen ? { boxShadow: '0 14px 32px rgba(16,24,40,0.09)', transform: 'translateY(-2px)', borderColor: c.fg + '40' } : {},
            '&:hover .dash-go': { opacity: 1, transform: 'translateX(0)' },
            '&:focus-visible': { outline: `2px solid ${UI.primary}`, outlineOffset: 2 } }}>
      <Box aria-hidden sx={{ position: 'absolute', left: 0, right: 0, top: 0, height: 3, bgcolor: c.fg, opacity: 0.55 }} />
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
        <Box sx={{ width: 44, height: 44, borderRadius: '14px', bgcolor: UI.card, color: c.fg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                   boxShadow: `0 6px 16px ${c.fg}26, inset 0 0 0 1px ${c.fg}1F` }}><Icon fontSize="small" /></Box>
        <Typography noWrap sx={{ flex: 1, minWidth: 0, fontSize: '0.95rem', fontWeight: 700, color: UI.text }}>{label}</Typography>
        {onOpen && <D_ArrowForwardIcon className="dash-go" fontSize="small" sx={{ color: c.fg, opacity: 0, transform: 'translateX(-4px)', transition: 'opacity 0.18s, transform 0.18s' }} />}
      </Box>
      <Typography sx={{ fontSize: '2.3rem', fontWeight: 800, color: UI.text, lineHeight: 1.05, letterSpacing: '-0.02em', fontVariantNumeric: 'tabular-nums' }}>{value}</Typography>
      <Typography noWrap sx={{ fontSize: '0.84rem', fontWeight: 500, color: UI.muted, minHeight: '1.3em' }}>{note || ''}</Typography>
    </Paper>
  );
};
// "Welcome back" only from the second visit: the first time the app opens
// in this browser it says "Welcome" (user, 2026-12-09).
const dashSeenBefore: boolean = (() => {
  try { const seen = localStorage.getItem('app.home_seen') === '1'; localStorage.setItem('app.home_seen', '1'); return seen; }
  catch { return false; }
})();
// How a list's entries stand: "2 Active · 1 Pending".
const dashBreakdown = (rows: any[]): string => {
  const n = new Map<string, number>();
  rows.forEach(r => { const s = dashState(r); if (s) n.set(s, (n.get(s) || 0) + 1); });
  return Array.from(n.entries()).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([s, c]) => `${c} ${statusLabel(s)}`).join(' · ');
};

const Dashboard: React.FC = () => {
  const theme = useAppTheme();
  const goTo = useDashNavigate();
  const [loading, setLoading] = useState(true);
  const [patients_count, setPatientsCount] = useState<number | null>(null);
  const [reminders_count, setRemindersCount] = useState<number | null>(null);
  const [files_count, setFilesCount] = useState<number | null>(null);
  // Which figures could not be loaded. Rendered under the tiles, so a dash
  // on a card is explained instead of just sitting there.
  const [failedMetrics, setFailedMetrics] = useState<string[]>([]);
  // Each figure's rows, by its place in kpiDefs: newest entries and alerts.
  const [dashRows, setDashRows] = useState<Record<number, any[]>>({});
  const [dashMe, setDashMe] = useState<any>(null);
  useEffect(() => { api.get('/api/auth/me').then(r => setDashMe(r?.data?.user ?? r?.data)).catch(() => {}); }, []);

  // 10.18: each role's own default page. Only the screens this role's menu
  // shows (session hiddenFor); the server still decides what it may read.
  const [dashHidden, setDashHidden] = useState<string[] | null>(null);
  const [dashRole, setDashRole] = useState('');
  useEffect(() => {
    dashSession.loadSession()
      .then((s: any) => {
        const hf = (dashSession as any).hiddenFor;
        setDashRole(String(s?.role || ''));
        setDashHidden(typeof hf === 'function' ? (hf(s?.role) || []) : []);
      })
      .catch(() => setDashHidden([]));
  }, []);
  const dashMine = (k: { path?: string }) => !k.path || !(dashHidden || []).includes(k.path);
  const kpiAll = [{ label: "Patient Hub", value: (patients_count !== null ? String(patients_count) : "—"), icon: "chart", idx: 0, path: '/patient-hub', Icon: D_ViewModuleIcon }, { label: "Reminders", value: (reminders_count !== null ? String(reminders_count) : "—"), icon: "chart", idx: 1, path: '/reminders-board', Icon: D_NotificationsActiveIcon }, { label: "Uploads", value: (files_count !== null ? String(files_count) : "—"), icon: "chart", idx: 2, path: '/uploads', Icon: D_CloudUploadIcon }];
  const dashWants = (i: number) => !!kpiAll[i] && dashMine(kpiAll[i]);
  const kpiDefs = kpiAll.filter(dashMine);
  const DASH_SCREENS: { label: string; path: string }[] = [{"label": "Patient Hub", "path": "/patient-hub"}, {"label": "Reminders", "path": "/reminders-board"}, {"label": "Uploads", "path": "/uploads"}];
  const dashShortcuts = DASH_SCREENS.filter(dashMine).slice(0, 8);

  useEffect(() => {
    setLoading(true);
    if (dashHidden === null) return;   // the role first: its screens decide the fetches
    Promise.all([
    (dashWants(0) ? api.get('/api/patients').then(r => {      const d = r?.data;      const arr = Array.isArray(d) ? d        : Array.isArray(d?.items) ? d.items        : Array.isArray(d?.results) ? d.results        : Array.isArray(d?.data) ? d.data        : null;      setPatientsCount(arr === null ? null : arr.length); if (arr) setDashRows(prev => ({ ...prev, [0]: arr }));    }).catch(err => { console.error('[KPI] /api/patients failed:', err?.response?.status, err?.message); setPatientsCount(null); setFailedMetrics(prev => prev.includes('Patient Hub') ? prev : [...prev, 'Patient Hub']); }) : Promise.resolve()),
    (dashWants(1) ? api.get('/api/reminders').then(r => {      const d = r?.data;      const arr = Array.isArray(d) ? d        : Array.isArray(d?.items) ? d.items        : Array.isArray(d?.results) ? d.results        : Array.isArray(d?.data) ? d.data        : null;      setRemindersCount(arr === null ? null : arr.length); if (arr) setDashRows(prev => ({ ...prev, [1]: arr }));    }).catch(err => { console.error('[KPI] /api/reminders failed:', err?.response?.status, err?.message); setRemindersCount(null); setFailedMetrics(prev => prev.includes('Reminders') ? prev : [...prev, 'Reminders']); }) : Promise.resolve()),
    (dashWants(2) ? api.get('/api/files').then(r => {      const d = r?.data;      const arr = Array.isArray(d) ? d        : Array.isArray(d?.items) ? d.items        : Array.isArray(d?.results) ? d.results        : Array.isArray(d?.data) ? d.data        : null;      setFilesCount(arr === null ? null : arr.length); if (arr) setDashRows(prev => ({ ...prev, [2]: arr }));    }).catch(err => { console.error('[KPI] /api/files failed:', err?.response?.status, err?.message); setFilesCount(null); setFailedMetrics(prev => prev.includes('Uploads') ? prev : [...prev, 'Uploads']); }) : Promise.resolve())
    ]).finally(() => setLoading(false));
  }, [dashHidden]);

  // The screens this person works in (a staff role: its own first).
  const quickDefs = kpiDefs;
  if (loading) return <Box sx={{ display: 'flex', justifyContent: 'center', py: 8, bgcolor: UI.bg }}><CircularProgress sx={{ color: UI.primary }} /></Box>;
  const dashFirst = String(dashMe?.first_name ?? dashMe?.full_name ?? dashMe?.name ?? '').split(' ')[0];
  // Every screen's entries, newest first; the ones whose state says so need attention.
  const dashRecent = quickDefs.flatMap((k, i) => (dashRows[k.idx] || []).map(row => ({ k, i, row })))
    .sort((a, b) => String(dashWhen(b.row) ?? '').localeCompare(String(dashWhen(a.row) ?? '')));
  const dashAlerts = dashRecent.filter(x => DASH_URGENT.test(dashState(x.row)));
  const dashNewest = (idx: number): string => {
    const rows = [...(dashRows[idx] || [])].sort((a, b) => String(dashWhen(b) ?? '').localeCompare(String(dashWhen(a) ?? '')));
    return rows[0] ? t('home.latest') + ': ' + dashEntry(rows[0]).title : '';
  };
  const dashPrimary = quickDefs.find(k => k.path);
  // The header's "New" buttons, the first list as a table, the next two as
  // row cards, notes, each list's share and the last seven days.
  const dashNew = quickDefs.filter(k => k.path).slice(0, 3);
  const dashMain = quickDefs.find(k => (dashRows[k.idx] || []).length > 0) || quickDefs[0];
  const dashMainRows: any[] = dashMain ? (dashRows[dashMain.idx] || []).slice(0, 6) : [];
  const dashLead = dashMainRows.findIndex(r => DASH_WAIT.test(dashState(r)));
  const dashSide = quickDefs.filter(k => k !== dashMain && (dashRows[k.idx] || []).length > 0).slice(0, 2);
  const dashNotes = [...dashAlerts.slice(0, 2), ...dashRecent.filter(x => DASH_GOOD.test(dashState(x.row))).slice(0, dashAlerts.length ? 1 : 2)];
  const dashTotal = quickDefs.reduce((n, k) => n + (dashRows[k.idx] || []).length, 0);
  const dashShare = quickDefs.map(k => ({ k, n: (dashRows[k.idx] || []).length })).filter(x => x.n > 0)
    .sort((a, b) => b.n - a.n).slice(0, 4).map(x => ({ ...x, pct: Math.round((x.n / Math.max(1, dashTotal)) * 100) }));
  const dashWeek = Array.from({ length: 7 }, (_, j) => {
    const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (6 - j));
    const key = d.toDateString();
    const n = dashRecent.filter(x => {
      const w = dashWhen(x.row);
      if (!w) return false;
      const s = String(w);
      const v = new Date(s.length === 10 ? s + 'T00:00' : s);
      return !isNaN(v.getTime()) && v.toDateString() === key;
    }).length;
    return { n, label: d.toLocaleDateString(appLocale(), { weekday: 'short' }) };
  });
  const dashWeekMax = Math.max(0, ...dashWeek.map(d => d.n));

  return (
    <Box sx={{ p: { xs: 0, sm: 1, md: 3 }, bgcolor: UI.bg, color: UI.text, minHeight: '100vh', fontFamily: UI.font }}>
      {/* Header: a soft brand banner with the greeting and the quick "New" actions (owner 2026-12-10: no date or tagline) */}
      <Box sx={{ position: 'relative', overflow: 'hidden', borderRadius: '20px', mb: 3, px: { xs: 2.25, md: 3.5 }, py: { xs: 2.5, md: 3 },
                 border: `1px solid ${UI.primary}1F`, boxShadow: '0 1px 2px rgba(16,24,40,0.04), 0 12px 32px rgba(16,24,40,0.05)',
                 background: `linear-gradient(120deg, ${UI.primary}14 0%, ${UI.card} 55%, ${UI.primary}0A 100%)`,
                 display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2.5, flexWrap: 'wrap' }}>
        <Box aria-hidden sx={{ position: 'absolute', width: 220, height: 220, borderRadius: '50%', right: -60, top: -110, bgcolor: `${UI.primary}12`, pointerEvents: 'none' }} />
        <Box sx={{ position: 'relative', minWidth: 0, flex: '1 1 260px', display: 'flex', alignItems: 'center', gap: 1.75 }}>
          <Box aria-hidden sx={{ width: 52, height: 52, borderRadius: '16px', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
                                 bgcolor: UI.primary, color: '#FFFFFF', fontWeight: 800, fontSize: '1.05rem', boxShadow: `0 10px 24px ${UI.primary}40` }}>
            {dashFirst ? dashFirst.slice(0, 1).toUpperCase() : <D_ViewModuleIcon />}
          </Box>
          <Typography component="h1" variant="h4" sx={{ minWidth: 0, fontSize: { xs: '1.5rem', md: '1.95rem' }, fontWeight: 800, color: UI.text, lineHeight: 1.15, letterSpacing: '-0.015em' }}>
            {dashSeenBefore
              ? (dashFirst ? t('home.welcome_name', { name: dashFirst }) : t('auth.welcome_back'))
              : (dashFirst ? t('home.welcome_first', { name: dashFirst }) : t('home.welcome'))}
          </Typography>
        </Box>
        {dashNew.length > 0 && (
          <Box sx={{ position: 'relative', display: 'flex', gap: 1, flexWrap: 'wrap', flex: { xs: '1 1 100%', md: '0 0 auto' } }}>
            {dashNew.map((k, i) => (
              <UiButton key={k.path} variant={i === 0 ? 'contained' : 'outlined'} startIcon={<D_AddIcon />} onClick={() => goTo(k.path)}
                sx={{ flex: { xs: '1 1 auto', md: '0 0 auto' }, textTransform: 'none', fontWeight: 700, borderRadius: '999px', px: 2.25, py: 0.9,
                      ...(i === 0
                        ? { bgcolor: UI.primary, color: '#FFFFFF', boxShadow: `0 8px 20px ${UI.primary}33`, '&:hover': { bgcolor: UI.primary, opacity: 0.92, boxShadow: `0 8px 20px ${UI.primary}33` } }
                        : { bgcolor: UI.card, color: UI.text, borderColor: UI.border, boxShadow: '0 1px 2px rgba(16,24,40,0.04)', '&:hover': { borderColor: UI.primary, bgcolor: UI.card, color: UI.primary } }) }}>
                {t('common.new') + ' ' + dashNewWord(k.label)}
              </UiButton>
            ))}
          </Box>
        )}
      </Box>

      {/* 10.18: a role whose menu keeps no list still opens on its own screens */}
      {kpiDefs.length === 0 && dashShortcuts.length > 0 && (
        <Box sx={{ display: 'grid', gap: 2, mb: 2.5, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, minmax(0, 1fr))' } }}>
          {dashShortcuts.map((s, i) => (
            <Paper key={s.path} elevation={0} role="link" tabIndex={0} onClick={() => goTo(s.path)}
              onKeyDown={e => { if (e.key === 'Enter') goTo(s.path); }}
              sx={{ ...CARD_SX, ...DASH_CARD, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 1.5,
                    '&:hover': { borderColor: UI.primary } }}>
              <Box aria-hidden sx={{ width: 40, height: 40, borderRadius: '12px', flexShrink: 0, display: 'flex', alignItems: 'center',
                                     justifyContent: 'center', bgcolor: UI.primary + '14', color: UI.primary }}><D_ViewModuleIcon fontSize="small" /></Box>
              <Typography sx={{ fontWeight: 600, color: UI.text, flex: 1, minWidth: 0 }}>{s.label}</Typography>
              <D_ArrowForwardIcon fontSize="small" sx={{ color: UI.muted }} />
            </Paper>
          ))}
        </Box>
      )}
      {/* KPI Cards */}
      <Box sx={{ display: 'grid', gap: 2.5, mb: 2.5, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, minmax(0, 1fr))' } }}>
        {kpiDefs.map((kpi, i) => (
          i >= 4 ? null : <DashFigure key={i} tone={i} Icon={kpi.Icon} label={kpi.label} value={kpi.value}
            note={dashBreakdown(dashRows[kpi.idx] || []) || dashNewest(kpi.idx)} onOpen={kpi.path ? () => goTo(kpi.path) : undefined} />
        ))}
      </Box>
      {/* End KPI Cards */}

      {failedMetrics.length > 0 && (
        <Alert severity="warning" sx={{ mb: 2, borderRadius: UI.radius }}>
          {failedMetrics.length} of {kpiDefs.length} figure{kpiDefs.length === 1 ? '' : 's'} could not be loaded
          ({failedMetrics.join(', ')}). The cards below show a dash rather than a count.
        </Alert>
      )}

      {/* Recent Activity */}
      <Box sx={{ display: 'grid', gap: 2.5, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: dashSide.length ? 'minmax(0, 3fr) minmax(0, 2fr)' : 'minmax(0, 1fr)' }, alignItems: 'stretch', mb: 2.5 }}>
        {/* The first list, as a table: when, who or what, its details, its state */}
        <Paper elevation={0} sx={{ ...CARD_SX, ...DASH_CARD }}>
          <DashCardHead title={dashMain ? dashMain.label : t('home.recent_activity')} onAll={dashMain?.path ? () => goTo(dashMain.path) : undefined} />
          {dashMainRows.length === 0
            ? <Typography sx={{ color: UI.muted, fontSize: '0.9rem' }}>{t('home.recent_empty')}</Typography>
            : (<Box sx={{ overflowX: 'auto', mx: { xs: -1, md: 0 } }}>
              <UiTable size="small" sx={{ minWidth: { xs: 520, md: 0 }, '& th, & td': { borderColor: UI.border, px: 1.25 } }}>
                <UiTableHead>
                  <UiTableRow>
                    {[t('home.col_date'), t('home.entry'), t('home.col_values'), t('common.status'), ''].map((h, j) => (
                      <UiTableCell key={j} sx={{ fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: UI.muted, whiteSpace: 'nowrap', py: 1.25 }}>{h}</UiTableCell>
                    ))}
                  </UiTableRow>
                </UiTableHead>
                <UiTableBody>
                  {dashMainRows.map((row, j) => {
                    const e = dashEntry(row);
                    const s = dashState(row);
                    const lead = j === dashLead;
                    return (
                      <UiTableRow key={row?.id ?? j}
                        sx={{ bgcolor: lead ? `${UI.primary}0D` : 'transparent', '& td': { py: 1.6 },
                              '& td:first-of-type': { boxShadow: lead ? `inset 3px 0 0 ${UI.primary}` : 'none' }, '&:last-child td': { borderBottom: 0 } }}>
                        <UiTableCell sx={{ whiteSpace: 'nowrap', color: UI.text, fontWeight: 700, fontSize: '0.88rem' }}>{dashDay(dashWhen(row)) || '—'}</UiTableCell>
                        <UiTableCell>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, minWidth: 0 }}>
                            <DashAvatar text={e.title} tone={0} />
                            <Typography noWrap sx={{ fontWeight: 600, color: UI.text, fontSize: '0.9rem', maxWidth: 220 }}>{e.title}</Typography>
                          </Box>
                        </UiTableCell>
                        <UiTableCell sx={{ color: UI.text, fontSize: '0.88rem', maxWidth: { xs: 240, md: 160, lg: 240 }, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{e.values || '—'}</UiTableCell>
                        <UiTableCell>{s ? <DashChip state={s} /> : <Typography component="span" sx={{ color: UI.muted }}>—</Typography>}</UiTableCell>
                        <UiTableCell align="right">
                          {dashMain?.path && (
                            <UiButton size="small" variant={lead ? 'contained' : 'outlined'} onClick={() => goTo(dashMain.path)}
                              sx={{ textTransform: 'none', fontWeight: 600, borderRadius: '8px', minWidth: 64, boxShadow: 'none',
                                    ...(lead ? { bgcolor: UI.primary, color: '#FFFFFF', '&:hover': { bgcolor: UI.primary, opacity: 0.9, boxShadow: 'none' } }
                                             : { color: UI.text, borderColor: UI.border, '&:hover': { borderColor: UI.primary, color: UI.primary } }) }}>
                              {t('home.open')}
                            </UiButton>
                          )}
                        </UiTableCell>
                      </UiTableRow>
                    );
                  })}
                </UiTableBody>
              </UiTable>
            </Box>)}
        </Paper>
        {/* The next two lists, as rows: a tile, its name and details, its state or an action */}
        {dashSide.length > 0 && <Box sx={{ display: 'grid', gap: 2.5, minWidth: 0, alignContent: 'start' }}>
          {dashSide.map((k, n) => (
            <Paper key={k.idx} elevation={0} sx={{ ...CARD_SX, ...DASH_CARD }}>
              <DashCardHead title={k.label} onAll={k.path ? () => goTo(k.path) : undefined} />
              {(dashRows[k.idx] || []).slice(0, 3).map((row, j) => {
                const e = dashEntry(row);
                const s = dashState(row);
                const day = dashDay(dashWhen(row));
                return (
                  <Box key={row?.id ?? j} sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: 1.4, borderTop: j ? `1px solid ${UI.border}` : 'none', minWidth: 0 }}>
                    {n === 0 && <DashAvatar text={e.title} tone={j + 1} square />}
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography noWrap sx={{ fontWeight: 700, fontSize: '0.92rem', color: UI.text }}>{e.title}</Typography>
                      <Typography noWrap sx={{ fontSize: '0.8rem', color: UI.muted }}>{[e.values.split(' · ')[0], day].filter(Boolean).join(' · ') || '—'}</Typography>
                    </Box>
                    {n === 0
                      ? (s ? <DashChip state={s} /> : null)
                      : (k.path && (
                        <UiButton size="small" variant="outlined" onClick={() => goTo(k.path)}
                          sx={{ textTransform: 'none', fontWeight: 600, borderRadius: '8px', minWidth: 56, color: UI.text, borderColor: UI.border, flexShrink: 0,
                                '&:hover': { borderColor: UI.primary, color: UI.primary } }}>{t('home.open')}</UiButton>
                      ))}
                  </Box>
                );
              })}
            </Paper>
          ))}
        </Box>}
      </Box>

      {/* What needs someone, where the work is, and the last seven days */}
      <Box sx={{ display: 'grid', gap: 2.5, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))', md: 'repeat(3, minmax(0, 1fr))' }, alignItems: 'stretch' }}>
        <Paper elevation={0} sx={{ ...CARD_SX, ...DASH_CARD }}>
          <DashCardHead title={t('home.needs_attention')} />
          {dashNotes.length === 0
            ? (<Box sx={{ border: `1.5px dashed ${UI.border}`, borderRadius: UI.radius, px: 2, py: 2.5, textAlign: 'center' }}>
                <Typography sx={{ fontSize: '0.88rem', color: UI.muted }}>{t('home.all_clear')}</Typography>
              </Box>)
            : dashNotes.map((x, j) => {
              const bad = DASH_URGENT.test(dashState(x.row));
              const c = bad ? { bg: '#FEF3F2', fg: '#B42318', line: '#FECDCA' } : { bg: '#F0FDF4', fg: '#067647', line: '#ABEFC6' };
              const NoteIcon = bad ? D_WarningAmberIcon : D_TrendingUpIcon;
              return (
                <Box key={j} role={x.k.path ? 'link' : undefined} tabIndex={x.k.path ? 0 : undefined} onClick={x.k.path ? () => goTo(x.k.path) : undefined}
                  sx={{ display: 'flex', alignItems: 'center', gap: 1.5, p: 1.5, mt: j ? 1.25 : 0, bgcolor: c.bg, border: `1px solid ${c.line}`, borderRadius: '12px',
                        cursor: x.k.path ? 'pointer' : 'default', minWidth: 0 }}>
                  <Box sx={{ width: 36, height: 36, borderRadius: '10px', bgcolor: '#FFFFFF', color: c.fg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><NoteIcon fontSize="small" /></Box>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography noWrap sx={{ fontWeight: 700, fontSize: '0.9rem', color: UI.text }}>{dashEntry(x.row).title + ': ' + statusLabel(dashState(x.row))}</Typography>
                    <Typography noWrap sx={{ fontSize: '0.8rem', color: UI.muted }}>{x.k.label}{dashWhen(x.row) ? ' · ' + dashDay(dashWhen(x.row)) : ''}</Typography>
                  </Box>
                </Box>
              );
            })}
        </Paper>
        <Paper elevation={0} sx={{ ...CARD_SX, ...DASH_CARD }}>
          <DashCardHead title={t('home.overview')} />
          {dashShare.length === 0
            ? <Typography sx={{ color: UI.muted, fontSize: '0.88rem' }}>{t('home.nothing_yet')}</Typography>
            : dashShare.map(x => (
              <Box key={x.k.idx} role={x.k.path ? 'link' : undefined} onClick={x.k.path ? () => goTo(x.k.path) : undefined}
                sx={{ mb: 1.75, cursor: x.k.path ? 'pointer' : 'default', '&:last-child': { mb: 0 } }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1, mb: 0.75 }}>
                  <Typography noWrap sx={{ fontSize: '0.9rem', color: UI.text, minWidth: 0 }}>{x.k.label}</Typography>
                  <Typography sx={{ fontSize: '0.9rem', fontWeight: 700, color: UI.text, fontVariantNumeric: 'tabular-nums' }}>{x.pct}%</Typography>
                </Box>
                <Box sx={{ height: 8, borderRadius: 999, bgcolor: UI.primaryLight, overflow: 'hidden' }}>
                  <Box sx={{ width: `${Math.max(4, x.pct)}%`, height: '100%', borderRadius: 999, bgcolor: UI.primary, opacity: 0.85 }} />
                </Box>
              </Box>
            ))}
        </Paper>
        <Paper elevation={0} sx={{ ...CARD_SX, ...DASH_CARD }}>
          <DashCardHead title={t('home.last_7_days')} />
          {dashWeekMax === 0
            ? <Typography sx={{ color: UI.muted, fontSize: '0.88rem' }}>{t('home.nothing_yet')}</Typography>
            : (<Box sx={{ display: 'flex', alignItems: 'flex-end', gap: 1.25, height: 170, pt: 2 }}>
              {dashWeek.map((d, j) => (
                <Box key={j} sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', height: '100%', gap: 0.5 }}>
                  <Typography sx={{ fontSize: '0.75rem', fontWeight: 600, color: UI.text, fontVariantNumeric: 'tabular-nums' }}>{d.n || ''}</Typography>
                  <Box sx={{ width: '100%', maxWidth: 40, height: `${Math.max(4, Math.round((d.n / dashWeekMax) * 110))}px`, borderRadius: '8px 8px 4px 4px',
                             bgcolor: UI.primary, opacity: j === dashWeek.length - 1 ? 0.95 : 0.45 }} />
                  <Typography noWrap sx={{ fontSize: '0.75rem', color: UI.muted }}>{d.label}</Typography>
                </Box>
              ))}
            </Box>)}
        </Paper>
      </Box>
      {/* End Recent Activity */}
    </Box>
  );
};

export default Dashboard;
