import PageTitle from '../design/PageTitle';
import { EmptyIcon, emptyPanelSx, emptyTextSx } from '../design/EmptyState';
import React, { useEffect, useRef, useState } from 'react';
import { Box, Typography, Paper, Alert, Button, Chip, TextField, MenuItem, Dialog, DialogTitle, DialogContent,
         DialogContentText, DialogActions, IconButton, LinearProgress, CircularProgress } from '@mui/material';
import CloudUploadOutlined from '@mui/icons-material/CloudUploadOutlined';
import DescriptionOutlined from '@mui/icons-material/DescriptionOutlined';
import PictureAsPdfOutlined from '@mui/icons-material/PictureAsPdfOutlined';
import DeleteOutline from '@mui/icons-material/DeleteOutline';
import DownloadOutlined from '@mui/icons-material/DownloadOutlined';
import FolderOpenOutlined from '@mui/icons-material/FolderOpenOutlined';
import api from '../api';
import { fmtDate, fmtNumber, t } from '../i18n';

// Real files, kept in the app's own database (files_layer). Nothing here is sample data.
const MAX_MB = 4;
const errorOf = (e: any, fallback: string) => {
  const st = e?.response?.status;
  if (!st || (st === 404 && !e?.response?.data?.detail)) return t('feature.err_server');
  if (st === 413) return t('files.err_too_big', { mb: MAX_MB });
  if (st === 415) return t('files.err_type');
  if (st === 403) return t('feature.err_forbidden');
  if (st === 429) return t('files.err_busy');
  return fallback;
};
const sizeOf = (n: number) => n >= 1048576 ? fmtNumber(n / 1048576, { maximumFractionDigits: 1 }) + ' MB'
  : fmtNumber(Math.max(1, Math.round(n / 1024))) + ' KB';
// A data URL, never an /api path in an <img>: the builder's preview has no
// server, and the app's content policy allows data: but not blob:.
const toDataUrl = (b: Blob) => new Promise<string>((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(String(r.result));
  r.onerror = () => reject(r.error);
  r.readAsDataURL(b);
});
const fetchBlob = (id: number) => api.get('/api/files/' + id + '/download', { responseType: 'blob' }).then(r => r.data as Blob);
const saveAs = (blob: Blob, name: string) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  URL.revokeObjectURL(url);
};
const isImage = (f: any) => String(f?.mime || '').startsWith('image/');
const TypeIcon: React.FC<{ f: any }> = ({ f }) => f.mime === 'application/pdf'
  ? <PictureAsPdfOutlined color="primary" fontSize="large" /> : <DescriptionOutlined color="primary" fontSize="large" />;

const Thumb: React.FC<{ f: any }> = ({ f }) => {
  const [src, setSrc] = useState('');
  useEffect(() => {
    let live = true;
    if (isImage(f)) fetchBlob(f.id).then(toDataUrl).then(u => { if (live) setSrc(u); }).catch(() => {});
    return () => { live = false; };
  }, [f.id]);
  return (
    <Box sx={{ height: 112, bgcolor: 'action.hover', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      {src ? <Box component="img" src={src} alt="" sx={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <TypeIcon f={f} />}
    </Box>
  );
};

type Sending = { key: string; name: string; pct: number; error?: string };

// The upload box. It really sends each file, and says so only once the server has it.
const FileUploadZone: React.FC<{ accept: string; disabled?: boolean; onFiles: (files: File[]) => void }> = ({ accept, disabled, onFiles }) => {
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  return (
    <Paper variant="outlined"
      onDragOver={e => { e.preventDefault(); if (!disabled) setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={e => { e.preventDefault(); setOver(false); if (!disabled) onFiles(Array.from(e.dataTransfer.files || [])); }}
      sx={{ p: { xs: 2, md: 3 }, mb: 2, textAlign: 'center', borderStyle: 'dashed', borderWidth: 2,
            borderColor: over ? 'primary.main' : 'divider', bgcolor: over ? 'action.hover' : 'background.paper' }}>
      <CloudUploadOutlined color="primary" sx={{ fontSize: 36, mb: 0.5 }} />
      <Typography sx={{ fontWeight: 600 }}>{t('files.drop')}</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>{t('files.limits', { mb: MAX_MB })}</Typography>
      <Button variant="contained" disabled={disabled} onClick={() => input.current?.click()}>{t('files.browse')}</Button>
      <input ref={input} data-testid="file-input" type="file" hidden multiple accept={accept}
        onChange={e => { onFiles(Array.from(e.target.files || [])); e.target.value = ''; }} />
    </Paper>
  );
};


const Uploads: React.FC = () => {
  const [cfg, setCfg] = useState<any>(null);
  const [person, setPerson] = useState('');
  const [rows, setRows] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [sending, setSending] = useState<Sending[]>([]);
  const [open, setOpen] = useState<any>(null);
  const [preview, setPreview] = useState('');
  const [activity, setActivity] = useState<any[]>([]);
  const [removing, setRemoving] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  

  const load = (more = false) => {
    if (!more) setLoading(true);
    api.get('/api/files', { params: { person_id: person || undefined, limit: 24, offset: more ? rows.length : 0 } })
      .then(r => { setRows(more ? [...rows, ...r.data.items] : r.data.items); setTotal(r.data.total); })
      .catch(e => setError(errorOf(e, t('feature.err_load'))))
      .finally(() => setLoading(false));
  };
  useEffect(() => { api.get('/api/files/config').then(r => setCfg(r.data)).catch(e => setError(errorOf(e, t('feature.err_load')))); }, []);
  useEffect(() => { load(); }, [person]);

  const send = async (list: File[]) => {
    setError('');
    for (const file of list) {
      const key = file.name + '-' + Date.now() + '-' + Math.random();
      const mark = (patch: Partial<Sending>) => setSending(s => s.map(x => x.key === key ? { ...x, ...patch } : x));
      if (file.size > MAX_MB * 1048576) {
        setSending(s => [...s, { key, name: file.name, pct: 0, error: t('files.err_too_big', { mb: MAX_MB }) }]);
        continue;
      }
      setSending(s => [...s, { key, name: file.name, pct: 0 }]);
      const body = new FormData();
      body.append('file', file);
      if (person) body.append('person_id', person);
      try {
        // The client defaults to JSON, which would flatten a FormData: say multipart, and axios adds the boundary.
        await api.post('/api/files', body, { headers: { 'Content-Type': 'multipart/form-data' },
          onUploadProgress: p => mark({ pct: p.total ? Math.round(p.loaded * 100 / p.total) : 0 }) });
        setSending(s => s.filter(x => x.key !== key));
        load();
      } catch (e) { mark({ error: errorOf(e, t('files.err_upload')) }); }
    }
  };

  const show = async (f: any) => {
    setOpen(f); setPreview(''); setActivity([]);
    api.get('/api/files/' + f.id + '/events').then(r => setActivity(r.data || [])).catch(() => {});
    if (isImage(f)) {
      try { setPreview(await toDataUrl(await fetchBlob(f.id))); } catch (e) { setError(errorOf(e, t('feature.err_load'))); }
    }
  };
  const download = async (f: any) => {
    setBusy(true);
    try { saveAs(await fetchBlob(f.id), f.name); } catch (e) { setError(errorOf(e, t('feature.err_load'))); } finally { setBusy(false); }
  };
  const remove = async () => {
    setBusy(true); setError('');
    try { await api.delete('/api/files/' + removing.id); setRemoving(null); setOpen(null); load(); }
    catch (e) { setRemoving(null); setError(errorOf(e, t('files.err_delete'))); } finally { setBusy(false); }
  };

  return (
    <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 1280 }}>
      <PageTitle hint={"Uploads"}>Uploads</PageTitle>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>{t('files.intro')}</Typography>
      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError('')}>{error}</Alert>}
      {!!cfg?.people?.length && (
        <TextField select size="small" label={t('files.whose')} value={person} onChange={e => setPerson(e.target.value)} sx={{ mb: 2, minWidth: 260, maxWidth: '100%' }}>
          <MenuItem value="">{t('files.mine')}</MenuItem>
          {cfg.people.map((p: any) => <MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>)}
        </TextField>
      )}
      {cfg?.can_upload !== false && <FileUploadZone accept="application/pdf,image/jpeg,image/png,image/webp,.jpg,.pdf,.png,.webp" onFiles={send} />}
      {sending.map(s => (
        <Paper key={s.key} variant="outlined" sx={{ p: 1.5, mb: 1 }}>
          <Typography variant="body2" noWrap sx={{ fontWeight: 600 }}>{s.name}</Typography>
          {s.error
            ? <Alert severity="error" sx={{ mt: 1 }} onClose={() => setSending(x => x.filter(y => y.key !== s.key))}>{s.error}</Alert>
            : <LinearProgress variant="determinate" value={s.pct} sx={{ mt: 1 }} aria-label={t('files.sending')} />}
        </Paper>
      ))}
      {loading ? <Box sx={{ p: 3 }}><CircularProgress size={24} aria-label={t('common.loading')} /></Box>
        : rows.length === 0 ? (
          <Paper variant="outlined" sx={emptyPanelSx}>
            <EmptyIcon><FolderOpenOutlined /></EmptyIcon>
            <Typography sx={emptyTextSx}>{t('files.empty')}</Typography>
          </Paper>
        ) : (
          <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', sm: 'repeat(3, minmax(0, 1fr))', lg: 'repeat(5, minmax(0, 1fr))' } }}>
            {rows.map(f => (
              <Paper key={f.id} variant="outlined" sx={{ overflow: 'hidden', cursor: 'pointer' }} tabIndex={0} role="button"
                onClick={() => show(f)} onKeyDown={e => { if (e.key === 'Enter') show(f); }}>
                <Thumb f={f} />
                <Box sx={{ p: 1.25 }}>
                  <Typography variant="body2" noWrap sx={{ fontWeight: 600 }} title={f.name}>{f.name}</Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', fontVariantNumeric: 'tabular-nums' }}>{sizeOf(f.size)} · {fmtDate(f.created_at, { dateStyle: 'medium' })}</Typography>
                  <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>{f.uploaded_by_name}</Typography>
                </Box>
              </Paper>
            ))}
          </Box>
        )}
      {rows.length < total && <Box sx={{ mt: 2, textAlign: 'center' }}><Button onClick={() => load(true)}>{t('files.more')}</Button></Box>}
      

      <Dialog open={!!open} onClose={() => setOpen(null)} fullWidth maxWidth="md">
        <DialogTitle sx={{ overflowWrap: 'anywhere' }}>{open?.name}</DialogTitle>
        <DialogContent>
          {open && isImage(open) && (preview
            ? <Box component="img" src={preview} alt={open.name} sx={{ maxWidth: '100%', maxHeight: '60vh', display: 'block', mx: 'auto' }} />
            : <CircularProgress size={24} aria-label={t('common.loading')} />)}
          {open && !isImage(open) && <Alert severity="info" icon={<DescriptionOutlined />}>{t('files.no_preview')}</Alert>}
          {activity.length > 0 && (
            <Box sx={{ mt: 2 }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 0.5 }}>{t('files.activity')}</Typography>
              {activity.slice(0, 5).map((a, i) => (
                <Typography key={i} variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                  {t('files.event_' + a.action)} · {a.actor_name} · {fmtDate(a.at, { dateStyle: 'medium', timeStyle: 'short' })}
                </Typography>
              ))}
            </Box>
          )}
        </DialogContent>
        <DialogActions sx={{ flexWrap: 'wrap' }}>
          {open?.can_delete && <Button color="error" startIcon={<DeleteOutline />} onClick={() => setRemoving(open)}>{t('common.delete')}</Button>}
          <Box sx={{ flex: 1 }} />
          
          <Button onClick={() => setOpen(null)}>{t('common.close')}</Button>
          <Button variant="contained" disabled={busy} startIcon={<DownloadOutlined />} onClick={() => download(open)}>{t('files.download')}</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={!!removing} onClose={() => setRemoving(null)} fullWidth maxWidth="xs">
        <DialogTitle>{t('files.delete_title')}</DialogTitle>
        <DialogContent><DialogContentText>{t('files.delete_body', { name: removing?.name || '' })}</DialogContentText></DialogContent>
        <DialogActions>
          <Button onClick={() => setRemoving(null)}>{t('common.cancel')}</Button>
          <Button color="error" variant="contained" disabled={busy} onClick={remove}>{t('common.delete')}</Button>
        </DialogActions>
      </Dialog>
      
    </Box>
  );
};

export default Uploads;
