import React from 'react';
import { Box, Typography } from '@mui/material';
import PreviewBrandMark from './PreviewBrandMark';

/**
 * One landing page drawn from a landing look (Stage 10.21,
 * docs/product/healthcare-categories.md): the idea's category family decides
 * the sections and the interactive block, the layout decides the hero and the
 * order, the palette decides the colours.
 *
 * The preview (WelcomePreview) and the generated app (frontend/src/shared/,
 * shipped by page_assembler) render this same file with the same look, which
 * the backend picks once per project (landing_looks.py). It imports nothing
 * but React, MUI and the brand tile, and is given every text: all of it comes
 * from the idea. It shows no figure the app was not given; the only numbers
 * are counts of the idea's own features, roles and standards.
 */

export interface LandingLookData {
  family: { id: string; name?: string; sections?: string[]; interactive?: string; symbol?: string };
  layout: { id: string; kind?: string; name?: string; order?: string[] };
  palette: {
    id: string; primary: string; secondary: string; accent: string; page: string;
    surface?: string; ink?: string; muted?: string; glows?: string[];
  };
  /** The idea named colours, or a person set them: the app's theme wins. */
  brandFromTheme?: boolean;
}

export interface LandingLookProps {
  look: LandingLookData;
  appName: string;
  logoUrl?: string | null;
  logoMark?: string | null;
  themePrimary?: string;
  themeSecondary?: string;
  font?: string;
  headline: string;
  subtitle?: string;
  features: { title: string; description?: string }[];
  steps: { title: string; description?: string }[];
  roles: { title: string; desc?: string }[];
  badges: { name: string; line: string }[];
  ctaHeading?: string;
  ctaSubtitle?: string;
  primaryLabel?: string;
  secondaryLabel?: string;
  copyright?: string;
  /** Questions and answers for the FAQ section (as the older landings). */
  faqs?: [string, string][];
  /** The preview's phone frame; the build passes the window's width. */
  forceNarrow?: boolean;
  onSignIn: () => void;
  onSignUp: () => void;
}

const HEX = /^#[0-9a-fA-F]{6}$/;
const FONT = '"Inter", "Segoe UI", system-ui, -apple-system, sans-serif';
/** Headlines, as in the 12-08 landing artifact (falls back to Inter). */
const DISPLAY = '"Plus Jakarta Sans", "Inter", "Segoe UI", system-ui, sans-serif';

/** Family symbols, drawn when no logo was uploaded (24 x 24). */
const SYMBOLS: Record<string, string> = {
  cross: 'M10 3h4v7h7v4h-7v7h-4v-7H3v-4h7z',
  ear: 'M10 3h4v7h7v4h-7v7h-4v-7H3v-4h7z',
  skin: 'M12 2c-5.33 4.55-8 8.48-8 11.8 0 4.98 3.8 8.2 8 8.2s8-3.22 8-8.2c0-3.32-2.67-7.25-8-11.8z',
  mind: 'M12 3a7 7 0 0 0-7 7c0 2.38 1.19 4.47 3 5.74V19a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2v-3.26c1.81-1.27 3-3.36 3-5.74a7 7 0 0 0-7-7z',
  leaf: 'M6.05 8.05c-2.73 2.73-2.73 7.15-.02 9.88 1.47-3.4 4.09-6.24 7.36-7.93-2.77 2.34-4.71 5.61-5.39 9.32 2.6 1.23 5.8.78 7.95-1.37C19.43 14.47 20 4 20 4S9.53 4.57 6.05 8.05z',
  heart: 'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z',
  pill: 'M4.22 11.29l7.07-7.07c2.34-2.34 6.14-2.34 8.48 0 2.34 2.34 2.34 6.14 0 8.48l-7.07 7.07c-2.34 2.34-6.14 2.34-8.48 0-2.34-2.34-2.34-6.14 0-8.48zm1.42 1.42c-1.56 1.56-1.56 4.09 0 5.65 1.56 1.56 4.09 1.56 5.65 0l3.18-3.18-5.65-5.65-3.18 3.18z',
  flask: 'M19.8 18.4L14 10.67V6.5l1.35-1.69c.26-.33.03-.81-.39-.81H9.04c-.42 0-.65.48-.39.81L10 6.5v4.17L4.2 18.4c-.49.66-.02 1.6.8 1.6h14c.82 0 1.29-.94.8-1.6z',
  pin: 'M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z',
};
const CHECK = 'M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z';
const LOCK = 'M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z';
const SEARCH = 'M15.5 14h-.79l-.28-.27A6.47 6.47 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z';
const SHIELD = 'M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4z';
const PERSON = 'M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z';

/** Each family section's heading, in the family's own words. */
const SECTION_TITLES: Record<string, [string, string]> = {
  bento_features: ['Features', 'Everything in one place'],
  care_team: ['Care team', 'Built for everyone involved'],
  visit_flow: ['Your visit', 'From booking to follow-up'],
  compliance: ['Privacy', 'Built around protected health information'],
  how_it_works: ['How it works', 'Simple from the first step'],
  photo_progress: ['Progress', 'See change, photo by photo'],
  clinician_queue: ['For clinicians', 'Review what needs you first'],
  check_in: ['Check in', 'A gentle daily check-in'],
  privacy: ['Privacy', 'Your space stays yours'],
  therapist: ['People', 'Support from the right person'],
  benefits: ['Benefits', 'Small steps, every day'],
  daily_routine: ['Your day', 'A routine that fits your day'],
  progress: ['Progress', 'Watch your habits grow'],
  readings: ['Readings', 'Every reading in one view'],
  alerts: ['Alerts', 'Know when something changes'],
  care_plan: ['Care plan', 'One plan, shared by the team'],
  categories: ['Browse', 'Find what you need'],
  delivery: ['Delivery', 'From order to your door'],
  pharmacist_check: ['Checked', 'Reviewed before it reaches you'],
  tests: ['Tests', 'Choose the right test'],
  home_collection: ['At home', 'Book a visit, skip the queue'],
  reports: ['Reports', 'Results you can read'],
  specialities: ['Specialities', 'Find the right specialist'],
  how_booking_works: ['Booking', 'Book in a few taps'],
  trust: ['Trust', 'Safe, private and clear'],
};
const SECTION_STYLE: Record<string, 'features' | 'people' | 'flow' | 'trust' | 'panel'> = {
  bento_features: 'features', benefits: 'features', categories: 'features', tests: 'features', specialities: 'features',
  care_team: 'people', therapist: 'people', clinician_queue: 'people', pharmacist_check: 'people',
  visit_flow: 'flow', how_it_works: 'flow', how_booking_works: 'flow', daily_routine: 'flow',
  delivery: 'flow', home_collection: 'flow', care_plan: 'flow',
  compliance: 'trust', privacy: 'trust', trust: 'trust',
  photo_progress: 'panel', check_in: 'panel', progress: 'panel', readings: 'panel', alerts: 'panel', reports: 'panel',
};
const SPLIT_HEROES = new Set([
  'app_window', 'photo_journey', 'readings_chart', 'order_tracker', 'progress_ring',
  'split_stats', 'dashboard_peek', 'trust_shield', 'role_switcher', 'feature_rail',
]);
const MOODS = ['Low', 'Okay', 'Good', 'Great'];

const Icon: React.FC<{ d: string; size?: number; color: string }> = ({ d, size = 20, color }) => (
  <Box component="svg" viewBox="0 0 24 24" sx={{ width: size, height: size, flexShrink: 0, display: 'block' }} aria-hidden>
    <path d={d} fill={color} />
  </Box>
);

const LandingLook: React.FC<LandingLookProps> = (props) => {
  const { look, appName, features, steps, roles, badges } = props;
  const pal = look.palette;
  const P = look.brandFromTheme && HEX.test(props.themePrimary || '') ? (props.themePrimary as string) : pal.primary;
  const S = look.brandFromTheme && HEX.test(props.themeSecondary || '') ? (props.themeSecondary as string) : pal.secondary;
  const A = pal.accent;
  const ink = pal.ink || '#0B1220';
  const muted = pal.muted || '#475467';
  const surface = pal.surface || '#FFFFFF';
  const glows = pal.glows && pal.glows.length >= 3 ? pal.glows : [`${P}22`, `${S}22`, `${A}22`];
  const font = props.font || FONT;
  // the artifact's two soft tints: the brand at 10% and the second colour at 15%
  const soft = `${P}1A`;
  const soft2 = `${S}26`;
  const fam = look.family;
  const lay = look.layout;
  const baseOrder = lay.order && lay.order.length ? lay.order : ['nav', 'hero', 'family_sections', 'roles', 'cta'];
  // Every landing has a Privacy and an FAQ section, as the older landings did,
  // so the top menu (Features · How it works · Privacy · FAQ) always has a target.
  const famPrivacy = baseOrder.includes('family_sections')
    ? (fam.sections || []).slice(1).find(id => SECTION_STYLE[id] === 'trust') : undefined;
  const faqList = (props.faqs || []).filter(([q, a]) => q && a).slice(0, 6);
  const order = (() => {
    const out = baseOrder.filter(p => p !== 'cta');
    if (!out.includes('controls') && !famPrivacy) out.push('controls');
    if (faqList.length) out.push('faq');
    return baseOrder.includes('cta') ? [...out, 'cta'] : out;
  })();
  const privacyId = order.includes('controls') ? 'privacy' : (famPrivacy || 'privacy');

  const rootRef = React.useRef<HTMLDivElement | null>(null);
  const [width, setWidth] = React.useState<number>(props.forceNarrow ? 400 : 1200);
  const [tab, setTab] = React.useState(0);
  const [chip, setChip] = React.useState(0);
  const [mood, setMood] = React.useState(-1);
  const [range, setRange] = React.useState(1);
  const [rail, setRail] = React.useState(0);
  const [who, setWho] = React.useState(0);
  const [menuOpen, setMenuOpen] = React.useState(false);
  const [faqOpen, setFaqOpen] = React.useState(0);
  const [panelPick, setPanelPick] = React.useState(0);
  const [ribbon, setRibbon] = React.useState(0);
  const [stepAt, setStepAt] = React.useState(0);
  const [stepHold, setStepHold] = React.useState(false);
  // Steps journey and role switcher heroes walk themselves through their
  // steps / features until the visitor picks one.
  React.useEffect(() => {
    if ((lay.id !== 'steps_journey' && lay.id !== 'role_switcher') || stepHold || typeof window === 'undefined') return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = window.setInterval(() => setStepAt(t => t + 1), 3800);
    return () => window.clearInterval(id);
  }, [lay.id, stepHold]);
  React.useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const narrow = !!props.forceNarrow || width < 760;
  const mid = !narrow && width < 1040;
  const cols = narrow ? 1 : mid ? 2 : 3;

  // Idea texts arrive rough: "Document upload Document upload", "Multi-EHR
  // connect: link hospitals, labs and". A feature keeps a short name (before
  // the colon, a repeat said once, no dangling "and"); the rest becomes its
  // description when it has none (owner 2026-12-10).
  const sayOnce = (s: string) => s.replace(/^(.{4,}?)\s+\1(?=\s|$)/i, '$1');
  const trimTail = (s: string) => s.replace(/[\s,;:–-]+(and|or|with|for|of|the)?\s*$/i, '').trim();
  const feats = features.filter(f => f && f.title).slice(0, 9).map(f => {
    const raw = sayOnce(String(f.title).trim());
    const cut = raw.indexOf(':');
    const name = trimTail(cut > 2 ? raw.slice(0, cut) : raw);
    const rest = cut > 2 ? trimTail(raw.slice(cut + 1)) : '';
    // a description that opens with the raw title ("Name: what it does") keeps only what it does
    let desc = sayOnce(String(f.description || '').trim());
    const escName = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    desc = desc.replace(new RegExp(`^${escName}\\s*:\\s*`, 'i'), '');
    if (!desc && rest) desc = rest + '.';
    desc = desc ? desc.charAt(0).toUpperCase() + desc.slice(1) : '';
    return { title: name.charAt(0).toUpperCase() + name.slice(1), description: desc };
  });
  // The first sentence of a text, said once.
  const lineOf = (s?: string) => sayOnce((String(s || '').split(/\.\s/)[0] || '').replace(/\.$/, ''));
  // Two or three short points from a description ("A, B and C" -> A / B / C);
  // none when the sentence will not split cleanly (brackets, long parts).
  const pointsOf = (s?: string) => {
    const line = lineOf(s);
    if (/[()]/.test(line)) return [];
    const parts = line.split(/,\s*|\s+and\s+|\s*\+\s*|;\s*/).map(x => x.trim()).filter(x => x.length > 2);
    return parts.length >= 2 && parts.length <= 4 && parts.every(p => p.length <= 60) ? parts.slice(0, 3) : [];
  };
  const stepList = steps.filter(s => s && s.title).slice(0, 4);
  const roleList = roles.filter(r => r && r.title).slice(0, 4);
  const firstFeature = feats[0]?.title || appName;
  // The menu links only to sections this landing has: "How it works" is the
  // steps, else the family's own flow section (e.g. "Your visit").
  const stepsPart = order.includes('steps') && stepList.length > 0;
  const hasHow = stepsPart || (stepList.length > 0 && order.includes('family_sections')
    && (fam.sections || []).slice(1).some(id => SECTION_STYLE[id] === 'flow'));
  const navLinks: [string, string][] = [
    ...(feats.length ? [['features', 'Features'] as [string, string]] : []),
    ...(hasHow ? [['how', 'How it works'] as [string, string]] : []),
    [privacyId, 'Privacy'],
    ...(faqList.length ? [['faq', 'FAQ'] as [string, string]] : []),
  ];
  // The links sit in the bar on a wide screen; narrower (the side panel, a
  // phone) they go behind a menu button, as on the older landings.
  const menuMode = width < 1040;
  const go = (id: string) => {
    setMenuOpen(false);
    const el = rootRef.current?.querySelector(`[data-lk="${id}"]`) as HTMLElement | null;
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  /* ── shared looks ───────────────────────────────────────────── */
  const card = {
    backgroundColor: surface, borderRadius: '20px', border: '1px solid rgba(15,23,42,0.07)',
    boxShadow: '0 1px 2px rgba(15,23,42,0.04), 0 12px 32px rgba(15,23,42,0.06)',
  };
  const focus = { '&:focus-visible': { outline: `3px solid ${P}66`, outlineOffset: '2px' } };
  const btn = {
    border: 0, m: 0, fontFamily: font, cursor: 'pointer', minHeight: 44, px: 2.75, py: 1.2,
    borderRadius: '12px', fontWeight: 700, fontSize: '0.92rem', display: 'inline-flex',
    alignItems: 'center', justifyContent: 'center', ...focus,
  };
  const primaryBtn = { ...btn, backgroundColor: P, color: '#fff', boxShadow: `0 10px 26px ${P}40`, '&:hover': { filter: 'brightness(0.95)' } };
  const ghostBtn = { ...btn, backgroundColor: surface, color: ink, border: '1px solid rgba(15,23,42,0.12)', '&:hover': { borderColor: `${P}66` } };
  const eyebrow = { fontSize: '0.72rem', fontWeight: 800, letterSpacing: '0.12em', textTransform: 'uppercase' as const, color: P, fontFamily: font };
  const h2 = { fontSize: narrow ? '1.6rem' : '2.2rem', fontWeight: 800, letterSpacing: '-0.025em', lineHeight: 1.15, color: ink, fontFamily: DISPLAY };
  const body = { fontSize: '0.95rem', lineHeight: 1.65, color: muted, fontFamily: font };
  const wrap = { maxWidth: 1160, mx: 'auto', px: narrow ? 2.25 : 4 };
  const section = { ...wrap, py: narrow ? 5 : 8 };
  const chipSx = (on: boolean) => ({
    ...focus, border: 0, m: 0, cursor: 'pointer', fontFamily: font, px: 1.75, py: 0.9, borderRadius: '999px',
    fontSize: '0.82rem', fontWeight: 600, minHeight: 36,
    backgroundColor: on ? P : surface, color: on ? '#fff' : ink,
    boxShadow: on ? `0 6px 16px ${P}33` : 'inset 0 0 0 1px rgba(15,23,42,0.1)',
  });
  const tile = (i: number) => [P, S, A][i % 3];
  const Heading: React.FC<{ id: string; kicker: string; title: string; text?: string }> = ({ id, kicker, title, text }) => (
    <Box data-lk={id} sx={{ textAlign: 'center', maxWidth: 680, mx: 'auto', mb: narrow ? 3.5 : 5 }}>
      <Typography sx={eyebrow}>{kicker}</Typography>
      <Typography component="h2" sx={{ ...h2, mt: 1 }}>{title}</Typography>
      {text && <Typography sx={{ ...body, mt: 1.5 }}>{text}</Typography>}
    </Box>
  );

  /* ── small building blocks ──────────────────────────────────── */
  const FeatureCard: React.FC<{ f: { title: string; description?: string }; i: number; big?: boolean }> = ({ f, i, big }) => (
    <Box sx={{ ...card, p: big ? 3.5 : 2.75, height: '100%', boxSizing: 'border-box' }}>
      <Box sx={{ width: 42, height: 42, borderRadius: '12px', backgroundColor: `${tile(i)}1A`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Icon d={SYMBOLS[fam.symbol || 'cross'] || SYMBOLS.cross} color={tile(i)} />
      </Box>
      <Typography sx={{ mt: 2, fontWeight: 700, fontSize: big ? '1.15rem' : '1rem', color: ink, fontFamily: font }}>{f.title}</Typography>
      {f.description && <Typography sx={{ ...body, mt: 0.75, fontSize: '0.88rem' }}>{f.description}</Typography>}
    </Box>
  );
  const Grid: React.FC<{ n?: number; children: React.ReactNode }> = ({ n, children }) => (
    <Box sx={{ display: 'grid', gridTemplateColumns: `repeat(${Math.min(n || cols, cols)}, minmax(0, 1fr))`, gap: 2.25 }}>{children}</Box>
  );
  const Bars: React.FC<{ n?: number; seed?: number; h?: number }> = ({ n = 12, seed = 0, h = 110 }) => (
    <Box sx={{ display: 'flex', alignItems: 'flex-end', gap: '6px', height: h }}>
      {Array.from({ length: n }, (_, i) => (
        <Box key={i} sx={{ flex: 1, borderRadius: '6px 6px 2px 2px', height: `${35 + ((i * 37 + seed * 23) % 60)}%`, background: `linear-gradient(180deg, ${P}, ${S})`, opacity: 0.35 + ((i + seed) % 4) * 0.18 }} />
      ))}
    </Box>
  );
  const Line: React.FC<{ seed?: number }> = ({ seed = 0 }) => {
    const pts = Array.from({ length: 9 }, (_, i) => `${i * 40},${70 - ((i * 29 + seed * 17) % 45)}`).join(' ');
    return (
      <Box component="svg" viewBox="0 0 320 90" sx={{ width: '100%', height: 90, display: 'block' }} aria-hidden>
        <polyline points={`0,90 ${pts} 320,90`} fill={`${P}14`} stroke="none" />
        <polyline points={pts} fill="none" stroke={P} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <line x1="0" x2="320" y1="30" y2="30" stroke={A} strokeDasharray="6 6" strokeWidth="1.5" />
      </Box>
    );
  };
  const Rows: React.FC<{ items: string[] }> = ({ items }) => (
    <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 1 }}>
      {items.map((t, i) => (
        <Box key={i} sx={{ display: 'flex', alignItems: 'center', gap: 1.25, p: 1.25, borderRadius: '12px', minWidth: 0, backgroundColor: i === 0 ? `${P}10` : '#F8FAFC' }}>
          <Box sx={{ width: 30, height: 30, flexShrink: 0, borderRadius: '9px', backgroundColor: `${tile(i)}22`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Icon d={CHECK} size={16} color={tile(i)} />
          </Box>
          <Typography sx={{ minWidth: 0, fontSize: '0.84rem', fontWeight: 600, color: ink, fontFamily: font, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t}</Typography>
        </Box>
      ))}
    </Box>
  );
  const Window: React.FC<{ children: React.ReactNode; title?: string }> = ({ children, title }) => (
    <Box sx={{ ...card, overflow: 'hidden', boxShadow: `0 30px 70px ${P}26, 0 2px 6px rgba(15,23,42,0.06)` }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, px: 2, py: 1.25, borderBottom: '1px solid rgba(15,23,42,0.06)', backgroundColor: '#FBFCFE' }}>
        {['#F87171', '#FBBF24', '#34D399'].map(c => <Box key={c} sx={{ width: 9, height: 9, borderRadius: '50%', backgroundColor: c }} />)}
        <Typography sx={{ ml: 1.25, fontSize: '0.75rem', color: muted, fontFamily: font, fontWeight: 600 }}>{title || appName}</Typography>
      </Box>
      <Box sx={{ p: 2.25 }}>{children}</Box>
    </Box>
  );
  const featTitles = (n: number) => (feats.length ? feats : [{ title: appName }]).slice(0, n).map(f => f.title);

  /* ── the family's interactive block (React state only) ──────── */
  const Interactive = (): React.ReactNode => {
    const kind = fam.interactive || 'role_tabs';
    if (kind === 'mood_check_in') {
      return (
        <Box sx={{ ...card, p: 3, textAlign: 'center' }}>
          <Typography sx={{ fontWeight: 700, color: ink, fontFamily: font }}>How are you feeling today?</Typography>
          <Box sx={{ display: 'flex', gap: 1, justifyContent: 'center', flexWrap: 'wrap', mt: 2 }}>
            {MOODS.map((m, i) => <Box key={m} component="button" type="button" onClick={() => setMood(i)} aria-pressed={mood === i} sx={chipSx(mood === i)}>{m}</Box>)}
          </Box>
          <Typography sx={{ ...body, mt: 2, fontSize: '0.86rem' }}>
            {mood < 0 ? 'Tap one to try it.' : `Noted: “${MOODS[mood]}”. In ${appName}, only you and the people you allow can see your check-ins.`}
          </Typography>
        </Box>
      );
    }
    if (kind === 'range_toggle') {
      const ranges = ['Day', 'Week', 'Month'];
      return (
        <Box sx={{ ...card, p: 3 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1, mb: 2 }}>
            <Typography sx={{ fontWeight: 700, color: ink, fontFamily: font }}>{firstFeature}</Typography>
            <Box sx={{ display: 'flex', gap: 0.75 }}>
              {ranges.map((r, i) => <Box key={r} component="button" type="button" onClick={() => setRange(i)} aria-pressed={range === i} sx={chipSx(range === i)}>{r}</Box>)}
            </Box>
          </Box>
          <Line seed={range} />
          <Typography sx={{ ...body, mt: 1, fontSize: '0.8rem' }}>The dashed line is the target range your care team sets.</Typography>
        </Box>
      );
    }
    if (kind === 'role_tabs' || kind === 'week_switcher') {
      const items = kind === 'role_tabs'
        ? roleList.map(r => ({ title: r.title, text: r.desc || '' }))
        : stepList.map(s => ({ title: s.title, text: s.description || '' }));
      if (items.length < 2) return null;
      const at = Math.min(tab, items.length - 1);
      const cur = items[at];
      const isRoles = kind === 'role_tabs';
      const navBtn = (on: boolean) => ({ ...focus, border: on ? 0 : '1px solid rgba(15,23,42,0.12)', cursor: 'pointer', minHeight: 40, px: 2, borderRadius: '999px',
        fontFamily: font, fontWeight: 700, fontSize: '0.85rem', backgroundColor: on ? P : surface, color: on ? '#fff' : ink,
        boxShadow: on ? `0 8px 20px ${P}33` : 'none', '&:disabled': { opacity: 0.4, cursor: 'default' } });
      // A stepper: numbered stops on a line, the open one told in full,
      // with Back / Next (owner 2026-12-10: the plain tabs looked bare).
      return (
        <Box sx={{ ...card, p: narrow ? 2.5 : 3.5, position: 'relative', overflow: 'hidden' }}>
          <Box aria-hidden sx={{ position: 'absolute', width: 260, height: 260, borderRadius: '50%', right: -90, top: -130, background: `radial-gradient(closest-side, ${glows[0]}, transparent)` }} />
          <Box sx={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, mb: 2.5 }}>
            <Typography sx={eyebrow}>{isRoles ? 'Who uses it' : 'Getting started'}</Typography>
            <Typography sx={{ fontSize: '0.8rem', fontWeight: 700, color: muted, fontFamily: font }}>{isRoles ? `${at + 1} of ${items.length}` : `Step ${at + 1} of ${items.length}`}</Typography>
          </Box>
          <Box role="tablist" sx={{ position: 'relative', display: 'grid', gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))`, gap: 1 }}>
            <Box aria-hidden sx={{ position: 'absolute', left: `${50 / items.length}%`, right: `${50 / items.length}%`, top: 19, height: 3, borderRadius: '2px', backgroundColor: soft }}>
              <Box sx={{ height: '100%', width: `${items.length > 1 ? (at / (items.length - 1)) * 100 : 0}%`, borderRadius: '2px', background: `linear-gradient(90deg, ${P}, ${S})`, transition: 'width .3s' }} />
            </Box>
            {items.map((it, i) => {
              const done = i < at, on = i === at;
              return (
                <Box key={it.title + i} component="button" type="button" role="tab" aria-selected={on} onClick={() => setTab(i)}
                  sx={{ ...focus, position: 'relative', border: 0, background: 'none', cursor: 'pointer', p: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1, fontFamily: font }}>
                  <Box sx={{ width: 40, height: 40, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '0.9rem', fontFamily: DISPLAY,
                             backgroundColor: on || done ? P : surface, color: on || done ? '#fff' : muted,
                             border: on || done ? 0 : '2px solid rgba(15,23,42,0.12)', boxShadow: on ? `0 0 0 6px ${P}22` : 'none', transition: 'all .2s' }}>
                    {done ? <Icon d={CHECK} size={18} color="#fff" /> : isRoles ? <Icon d={PERSON} size={18} color={on ? '#fff' : muted} /> : i + 1}
                  </Box>
                  <Typography sx={{ fontSize: narrow ? '0.72rem' : '0.82rem', fontWeight: on ? 800 : 600, color: on ? ink : muted, fontFamily: font, textAlign: 'center', lineHeight: 1.3 }}>{it.title}</Typography>
                </Box>
              );
            })}
          </Box>
          <Box sx={{ position: 'relative', mt: 3, p: narrow ? 2 : 2.5, borderRadius: '16px', background: `linear-gradient(135deg, ${soft}, ${surface})`, border: `1px solid ${P}1F`,
                     display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
            <Box sx={{ width: 48, height: 48, flexShrink: 0, borderRadius: '15px', background: `linear-gradient(135deg, ${P}, ${S})`, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: `0 10px 24px ${P}33` }}>
              <Icon d={isRoles ? PERSON : CHECK} color="#fff" />
            </Box>
            <Box sx={{ flex: '1 1 220px', minWidth: 0 }}>
              <Typography sx={{ fontWeight: 800, fontSize: '1.05rem', color: ink, fontFamily: DISPLAY }}>{cur.title}</Typography>
              {cur.text && <Typography sx={{ ...body, mt: 0.4, fontSize: '0.9rem' }}>{cur.text}</Typography>}
            </Box>
            <Box sx={{ display: 'flex', gap: 1, flexShrink: 0 }}>
              <Box component="button" type="button" disabled={at === 0} onClick={() => setTab(Math.max(0, at - 1))} sx={navBtn(false)}>Back</Box>
              {at < items.length - 1
                ? <Box component="button" type="button" onClick={() => setTab(at + 1)} sx={navBtn(true)}>Next</Box>
                : <Box component="button" type="button" onClick={props.onSignUp} sx={navBtn(true)}>{props.primaryLabel || 'Get started'}</Box>}
            </Box>
          </Box>
        </Box>
      );
    }
    // category / test / speciality chips, goal picker: the idea's features
    if (feats.length < 2) return null;
    const cur = feats[Math.min(chip, feats.length - 1)];
    return (
      <Box sx={{ ...card, p: 3 }}>
        <Typography sx={{ fontWeight: 700, color: ink, fontFamily: font, mb: 1.5 }}>{kind === 'goal_picker' ? 'Pick a goal to start with' : 'Browse'}</Typography>
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          {feats.slice(0, 6).map((f, i) => <Box key={f.title} component="button" type="button" onClick={() => setChip(i)} aria-pressed={chip === i} sx={chipSx(chip === i)}>{f.title}</Box>)}
        </Box>
        <Box sx={{ mt: 2.5, p: 2, borderRadius: '14px', backgroundColor: `${P}0D` }}>
          <Typography sx={{ fontWeight: 700, color: ink, fontFamily: font }}>{cur.title}</Typography>
          {cur.description && <Typography sx={{ ...body, mt: 0.5, fontSize: '0.88rem' }}>{cur.description}</Typography>}
        </Box>
      </Box>
    );
  };

  /* ── hero visuals: 13 family heroes + 10 layouts ────────────── */
  const HeroVisual = (): React.ReactNode => {
    switch (lay.id) {
      case 'app_window':
        return (
          // Every track is minmax(0, …) so long feature names shrink instead of
          // pushing the window past its column (it was cut off, owner 12-10);
          // the side list only shows where the window is wide enough.
          <Window>
            <Box sx={{ display: 'grid', gridTemplateColumns: width >= 1180 ? 'minmax(0, 0.95fr) minmax(0, 1.5fr)' : 'minmax(0, 1fr)', gap: 2 }}>
              {width >= 1180 && <Rows items={featTitles(4)} />}
              <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 1.25, minWidth: 0 }}>
                <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 1 }}>
                  {featTitles(3).map((t, i) => (
                    <Box key={i} sx={{ p: 1.25, borderRadius: '12px', backgroundColor: `${tile(i)}12`, minWidth: 0 }}>
                      <Typography sx={{ fontSize: '1.25rem', fontWeight: 800, color: tile(i), fontFamily: DISPLAY, lineHeight: 1 }}>{[12, 8, 5][i]}</Typography>
                      <Typography sx={{ mt: 0.6, fontSize: '0.7rem', fontWeight: 600, color: ink, fontFamily: font, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t}</Typography>
                    </Box>
                  ))}
                </Box>
                <Box sx={{ p: 1.5, borderRadius: '14px', backgroundColor: '#F8FAFC' }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                    <Typography sx={{ fontSize: '0.72rem', fontWeight: 700, color: ink, fontFamily: font }}>This week</Typography>
                  </Box>
                  <Bars n={7} h={80} />
                  <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', mt: 0.5 }}>
                    {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, k) => <Typography key={k} sx={{ fontSize: '0.62rem', color: muted, textAlign: 'center', fontFamily: font }}>{d}</Typography>)}
                  </Box>
                </Box>
                {width < 1180 && (
                  <Box sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 0.75 }}>
                    {featTitles(4).slice(0, 2).map((t, k) => (
                      <Box key={k} sx={{ display: 'flex', alignItems: 'center', gap: 1, p: 1, borderRadius: '10px', backgroundColor: k ? '#F8FAFC' : soft, minWidth: 0 }}>
                        <Icon d={CHECK} size={14} color={tile(k)} />
                        <Typography sx={{ fontSize: '0.76rem', fontWeight: 600, color: ink, fontFamily: font, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t}</Typography>
                      </Box>
                    ))}
                  </Box>
                )}
              </Box>
            </Box>
          </Window>
        );
      case 'photo_journey':
        return (
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1.5 }}>
            {(stepList.length >= 3 ? stepList : [{ title: 'Start' }, { title: 'Check' }, { title: 'Now' }]).slice(0, 3).map((s, i) => (
              <Box key={i} sx={{ ...card, p: 1, transform: narrow ? 'none' : `translateY(${i === 1 ? -18 : 0}px)` }}>
                <Box sx={{ aspectRatio: '3 / 4', borderRadius: '14px', background: `radial-gradient(circle at 40% 35%, ${glows[i % 3]}, ${tile(i)}55)` }} />
                <Typography sx={{ mt: 1, fontSize: '0.75rem', fontWeight: 700, color: ink, textAlign: 'center', fontFamily: font, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.title}</Typography>
              </Box>
            ))}
          </Box>
        );
      case 'readings_chart':
        return <Window title={firstFeature}><Line seed={2} /><Box sx={{ mt: 2 }}><Rows items={featTitles(3)} /></Box></Window>;
      case 'progress_ring':
        return (
          <Box sx={{ ...card, p: 3, display: 'flex', gap: 3, alignItems: 'center', flexDirection: narrow ? 'column' : 'row' }}>
            <Box component="svg" viewBox="0 0 120 120" sx={{ width: 150, height: 150, flexShrink: 0 }} aria-hidden>
              <circle cx="60" cy="60" r="50" fill="none" stroke={`${P}1F`} strokeWidth="12" />
              <circle cx="60" cy="60" r="50" fill="none" stroke={P} strokeWidth="12" strokeLinecap="round" strokeDasharray="220 314" transform="rotate(-90 60 60)" />
              <circle cx="60" cy="60" r="34" fill="none" stroke={`${S}1F`} strokeWidth="9" />
              <circle cx="60" cy="60" r="34" fill="none" stroke={S} strokeWidth="9" strokeLinecap="round" strokeDasharray="120 214" transform="rotate(-90 60 60)" />
            </Box>
            <Box sx={{ flex: 1, width: '100%' }}><Rows items={featTitles(3)} /></Box>
          </Box>
        );
      case 'order_tracker':
        return (
          <Window title="Order status">
            {(stepList.length ? stepList : [{ title: 'Placed' }, { title: 'Checked' }, { title: 'On its way' }]).map((s, i, arr) => (
              <Box key={i} sx={{ display: 'flex', gap: 1.5 }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                  <Box sx={{ width: 26, height: 26, borderRadius: '50%', backgroundColor: i < arr.length - 1 ? P : `${P}22`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <Icon d={CHECK} size={15} color={i < arr.length - 1 ? '#fff' : P} />
                  </Box>
                  {i < arr.length - 1 && <Box sx={{ width: 2, flex: 1, minHeight: 22, backgroundColor: `${P}44` }} />}
                </Box>
                <Box sx={{ pb: 2 }}>
                  <Typography sx={{ fontWeight: 700, fontSize: '0.9rem', color: ink, fontFamily: font }}>{s.title}</Typography>
                  {s.description && <Typography sx={{ ...body, fontSize: '0.8rem' }}>{s.description}</Typography>}
                </Box>
              </Box>
            ))}
          </Window>
        );
      default:
        return null;
    }
  };

  /** Heroes drawn under centred text (search, breathing, quote, steps). */
  const HeroBelow = (): React.ReactNode => {
    switch (lay.id) {
      case 'search_products':
      case 'search_slots':
      case 'search_map':
        return (
          <Box sx={{ maxWidth: 760, mx: 'auto', width: '100%' }}>
            <Box sx={{ ...card, display: 'flex', alignItems: 'center', gap: 1.5, p: 1, pl: 2, borderRadius: '16px' }}>
              <Icon d={SEARCH} color={muted} />
              <Typography sx={{ flex: 1, color: muted, fontSize: '0.92rem', fontFamily: font, textAlign: 'left', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>Search {firstFeature.toLowerCase()}…</Typography>
              <Box component="button" type="button" onClick={props.onSignUp} sx={{ ...primaryBtn, minHeight: 40, py: 0.9 }}>Search</Box>
            </Box>
            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', justifyContent: 'center', mt: 2 }}>
              {(lay.id === 'search_slots' ? ['Morning', 'Afternoon', 'Evening', 'At home'] : featTitles(5)).map(t => (
                <Box key={t} sx={{ px: 1.5, py: 0.6, borderRadius: '999px', backgroundColor: surface, boxShadow: 'inset 0 0 0 1px rgba(15,23,42,0.1)', fontSize: '0.8rem', fontWeight: 600, color: ink, fontFamily: font }}>{t}</Box>
              ))}
            </Box>
            {lay.id === 'search_map' && (
              <Box sx={{ ...card, mt: 3, height: narrow ? 160 : 220, position: 'relative', overflow: 'hidden', background: `linear-gradient(135deg, ${glows[0]}, ${glows[1]})` }}>
                {[[18, 30], [46, 58], [70, 26], [82, 66]].map(([x, y], i) => (
                  <Box key={i} sx={{ position: 'absolute', left: `${x}%`, top: `${y}%`, transform: 'translate(-50%, -100%)' }}><Icon d={SYMBOLS.pin} size={30} color={tile(i)} /></Box>
                ))}
              </Box>
            )}
          </Box>
        );
      case 'calm_breathing':
        return (
          <Box sx={{ display: 'flex', justifyContent: 'center' }}>
            <Box sx={{
              width: 180, height: 180, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center',
              background: `radial-gradient(circle, ${surface} 35%, ${glows[0]} 36%, ${glows[1]} 70%, transparent 71%)`,
              animation: 'lkBreath 8s ease-in-out infinite',
              '@keyframes lkBreath': { '0%, 100%': { transform: 'scale(0.9)' }, '50%': { transform: 'scale(1.06)' } },
              '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
            }}>
              <Typography sx={{ color: P, fontWeight: 700, fontFamily: font, fontSize: '0.9rem' }}>Breathe in… out</Typography>
            </Box>
          </Box>
        );
      case 'quote':
        return props.subtitle ? (
          <Box sx={{ ...card, maxWidth: 720, mx: 'auto', p: narrow ? 3 : 4, borderLeft: `4px solid ${P}`, textAlign: 'left' }}>
            <Typography sx={{ fontSize: narrow ? '1.05rem' : '1.25rem', lineHeight: 1.6, color: ink, fontFamily: 'Georgia, "Times New Roman", serif', fontStyle: 'italic' }}>“{props.subtitle}”</Typography>
            <Typography sx={{ ...body, mt: 1.5, fontSize: '0.85rem', fontWeight: 600 }}>{appName}</Typography>
          </Box>
        ) : null;
      case 'steps_journey': {
        // A clickable timeline (owner 12-10): numbered stops on a line that
        // fills as the steps go by; across on wide screens, down on narrow.
        // Same step texts as before, no extra words.
        if (!stepList.length) return null;
        const n = stepList.length;
        const on = stepAt % n;
        const down = width < 720;
        const pick = (i: number) => { setStepHold(true); setStepAt(i); };
        const fill = n > 1 ? on / (n - 1) : 1;
        const dot = (i: number) => {
          const done = i < on, cur = i === on;
          return (
            <Box sx={{ position: 'relative', zIndex: 1, width: cur ? 52 : 44, height: cur ? 52 : 44, flexShrink: 0, borderRadius: '50%',
                       display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all .35s ease',
                       background: cur || done ? `linear-gradient(135deg, ${P}, ${S})` : surface,
                       border: cur || done ? 'none' : `2px solid ${P}33`,
                       boxShadow: cur ? `0 0 0 6px ${P}1F, 0 12px 26px ${P}40` : done ? `0 6px 14px ${P}2E` : 'none' }}>
              {done
                ? <Icon d={CHECK} size={18} color="#fff" />
                : <Typography sx={{ fontFamily: DISPLAY, fontWeight: 800, fontSize: cur ? '1.05rem' : '0.92rem', color: cur ? '#fff' : P }}>{i + 1}</Typography>}
            </Box>
          );
        };
        const text = (s: { title: string; description?: string }, i: number) => (
          <Box sx={{ minWidth: 0, textAlign: down ? 'left' : 'center' }}>
            <Typography sx={{ fontFamily: DISPLAY, fontWeight: 800, letterSpacing: '-0.01em', fontSize: i === on ? '1.02rem' : '0.95rem', lineHeight: 1.3,
                              color: i === on ? ink : `${ink}CC`, transition: 'color .3s ease' }}>{s.title}</Typography>
            {s.description && (
              <Typography sx={{ ...body, mt: 0.6, fontSize: '0.84rem', lineHeight: 1.55, opacity: i === on ? 1 : 0.72, transition: 'opacity .3s ease' }}>{s.description}</Typography>
            )}
          </Box>
        );
        return (
          <Box role="tablist" aria-label="How it works"
               sx={{ position: 'relative', maxWidth: 1000, mx: 'auto', width: '100%', boxSizing: 'border-box', borderRadius: '24px', p: down ? 2 : 3,
                     background: `linear-gradient(180deg, ${surface}, ${surface}F2)`, border: '1px solid rgba(15,23,42,0.06)',
                     boxShadow: `0 30px 60px ${P}14, 0 2px 6px rgba(15,23,42,0.04)`, overflow: 'hidden' }}>
            <Box aria-hidden sx={{ position: 'absolute', width: 260, height: 260, borderRadius: '50%', right: -90, top: -120, background: `radial-gradient(closest-side, ${glows[0]}, transparent)`, pointerEvents: 'none' }} />
            {down ? (
              <Box sx={{ position: 'relative', display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 0.5 }}>
                <Box aria-hidden sx={{ position: 'absolute', left: 25, top: 26, bottom: 26, width: 3, borderRadius: 2, backgroundColor: `${P}1A` }}>
                  <Box sx={{ width: '100%', height: `${fill * 100}%`, borderRadius: 2, background: `linear-gradient(180deg, ${P}, ${S})`, transition: 'height .45s ease' }} />
                </Box>
                {stepList.map((s, i) => (
                  <Box key={i} component="button" type="button" role="tab" aria-selected={i === on} onClick={() => pick(i)}
                       sx={{ all: 'unset', cursor: 'pointer', display: 'flex', alignItems: 'flex-start', gap: 1.75, p: 1, borderRadius: '16px',
                             backgroundColor: i === on ? `${P}0D` : 'transparent', transition: 'background-color .3s ease',
                             '&:focus-visible': { outline: `2px solid ${P}`, outlineOffset: 2 } }}>
                    <Box sx={{ width: 52, display: 'flex', justifyContent: 'center', flexShrink: 0 }}>{dot(i)}</Box>
                    <Box sx={{ pt: 1.1, minWidth: 0 }}>{text(s, i)}</Box>
                  </Box>
                ))}
              </Box>
            ) : (
              <Box sx={{ position: 'relative', display: 'grid', gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))`, gap: 2 }}>
                <Box aria-hidden sx={{ position: 'absolute', top: 26, left: `${50 / n}%`, right: `${50 / n}%`, height: 3, borderRadius: 2, backgroundColor: `${P}1A` }}>
                  <Box sx={{ height: '100%', width: `${fill * 100}%`, borderRadius: 2, background: `linear-gradient(90deg, ${P}, ${S})`, transition: 'width .45s ease' }} />
                </Box>
                {stepList.map((s, i) => (
                  <Box key={i} component="button" type="button" role="tab" aria-selected={i === on} onClick={() => pick(i)}
                       sx={{ all: 'unset', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1.5, minWidth: 0,
                             '&:hover .sj-card': { transform: 'translateY(-3px)' }, '&:focus-visible': { outline: `2px solid ${P}`, outlineOffset: 4, borderRadius: '16px' } }}>
                    <Box sx={{ height: 52, display: 'flex', alignItems: 'center' }}>{dot(i)}</Box>
                    <Box className="sj-card" sx={{ width: '100%', boxSizing: 'border-box', p: 2, borderRadius: '18px', transition: 'all .35s ease',
                                                   backgroundColor: i === on ? surface : 'transparent',
                                                   border: `1px solid ${i === on ? `${P}26` : 'transparent'}`,
                                                   boxShadow: i === on ? `0 16px 34px ${P}1F` : 'none' }}>
                      {text(s, i)}
                    </Box>
                  </Box>
                ))}
              </Box>
            )}
          </Box>
        );
      }
      case 'cards_directory':
        return (
          <Box sx={{ display: 'grid', gridTemplateColumns: `repeat(${narrow ? 1 : mid ? 2 : 4}, 1fr)`, gap: 1.5, maxWidth: 1040, mx: 'auto', width: '100%' }}>
            {(roleList.length >= 2 ? roleList.map(r => r.title) : featTitles(4)).slice(0, 4).map((t, i) => (
              <Box key={t} sx={{ ...card, p: 2, display: 'flex', alignItems: 'center', gap: 1.25, textAlign: 'left' }}>
                <Box sx={{ width: 40, height: 40, borderRadius: '50%', backgroundColor: `${tile(i)}1F`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon d={PERSON} color={tile(i)} /></Box>
                <Typography sx={{ fontWeight: 700, fontSize: '0.88rem', color: ink, fontFamily: font }}>{t}</Typography>
              </Box>
            ))}
          </Box>
        );
      default:
        return null;
    }
  };

  /* ── the 10 new layouts' heroes, drawn as in the 12-08 artifact ─ */
  const headline = (props.headline || appName).trim();
  const H1 = (text: string, center?: boolean, size = 52): React.ReactNode => {
    const words = text.split(/\s+/).filter(Boolean);
    // A bare name ("OrthoCare") gets the idea's first feature as its coloured
    // second half, as the artifact's "Your dental clinic, at a glance."
    const short = words.length <= 2 && feats.length > 0;
    const cut = short ? words.length : words.length > 3 ? words.length - 2 : words.length;
    // "Cardiology Management." + ":" read "Management.:" (owner 12-10): drop the end mark first
    const lead = short ? `${words.join(' ').replace(/[.:!?,;]+$/, '')}:` : words.slice(0, cut).join(' ');
    const tail = short ? `${feats[0].title.charAt(0).toLowerCase()}${feats[0].title.slice(1)}.` : words.slice(cut).join(' ');
    return (
      <Typography component="h1" sx={{
        m: 0, fontFamily: DISPLAY, fontWeight: 800, color: ink, letterSpacing: '-0.03em', lineHeight: 1.05,
        fontSize: narrow ? '2.15rem' : mid ? `${Math.round(size * 0.82)}px` : `${size}px`,
        textAlign: center ? 'center' : 'left', maxWidth: center ? 780 : 'none', mx: center ? 'auto' : 0,
      }}>
        {lead}{tail && <>{lead ? ' ' : ''}<Box component="span" sx={{ color: P }}>{tail}</Box></>}
      </Typography>
    );
  };
  const Sub = (center?: boolean): React.ReactNode => props.subtitle ? (
    <Typography sx={{ m: 0, fontSize: narrow ? '1rem' : '1.06rem', lineHeight: 1.6, color: muted, fontFamily: font, textAlign: center ? 'center' : 'left', maxWidth: 620, mx: center ? 'auto' : 0 }}>{props.subtitle}</Typography>
  ) : null;
  const Ctas = (center?: boolean): React.ReactNode => (
    <Box sx={{ display: 'flex', gap: 1.25, flexWrap: 'wrap', justifyContent: center ? 'center' : 'flex-start' }}>
      <Box component="button" type="button" onClick={props.onSignUp} sx={{ ...primaryBtn, px: 2.75, py: 1.6 }}>{props.primaryLabel || 'Get started'}</Box>
      <Box component="button" type="button" onClick={props.onSignIn} sx={{ ...ghostBtn, px: 2.75, py: 1.6 }}>{props.secondaryLabel || 'Sign in'}</Box>
    </Box>
  );
  const whiteBox = { backgroundColor: surface, border: '1px solid #E8ECF3', borderRadius: '18px' };
  const lbl = { fontSize: '0.84rem', fontWeight: 700, color: ink, fontFamily: font };
  const titles = (n: number) => featTitles(n);
  const NewHero = (): React.ReactNode => {
    switch (lay.id) {
      case 'split_stats': {
        const figures = [
          ['Features in the app', feats.length, P],
          ['Roles, each with its own view', roleList.length, S],
          ['Standards it is built around', badges.length, ink],
        ].filter(([, n]) => (n as number) > 0) as [string, number, string][];
        return (
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: narrow ? 4 : 5, alignItems: 'center' }}>
            <Box sx={{ flex: '1 1 420px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2.25 }}>{H1(headline)}{Sub()}{Ctas()}</Box>
            <Box sx={{ flex: '1 1 340px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              {figures.map(([l, n, c], i) => (
                <Box key={l} sx={{ ...(i === figures.length - 1 ? { backgroundColor: soft, borderRadius: '18px' } : whiteBox), p: 2.25, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2 }}>
                  <Typography sx={{ color: i === figures.length - 1 ? '#344054' : muted, fontFamily: font, fontSize: '0.95rem' }}>{l}</Typography>
                  <Typography sx={{ fontSize: '1.9rem', fontWeight: 800, color: c, fontFamily: DISPLAY, lineHeight: 1 }}>{n}</Typography>
                </Box>
              ))}
            </Box>
          </Box>
        );
      }
      case 'centered_spotlight': {
        // Three cards from the idea's own features: each its name, first
        // sentence and a small detail; the middle one carries the real counts.
        const fs = (feats.length ? feats : [{ title: appName, description: props.subtitle || '' }]).slice(0, 3);
        // Some idea texts repeat a phrase ("Booking flow Booking flow"): keep it once.
        const once = (s: string) => s.replace(/^(.{6,}?)\s+\1(?=\s|$)/i, '$1');
        const first = (s?: string) => once((String(s || '').split(/\.\s/)[0] || '').replace(/\.$/, ''));
        const more = feats.slice(3, 5).map(f => once(f.title));
        const side = (f: { title: string; description?: string } | undefined, i: number, tilt: number) => f && (
          <Box sx={{ ...whiteBox, width: narrow ? '100%' : 250, maxWidth: 340, boxSizing: 'border-box', p: 2.25, textAlign: 'left',
                     transform: narrow ? 'none' : `rotate(${tilt}deg) translateY(14px)`, boxShadow: `0 22px 48px ${P}1F, 0 2px 6px rgba(15,23,42,0.05)`,
                     transition: 'transform .25s', '&:hover': narrow ? {} : { transform: 'rotate(0deg) translateY(4px)' },
                     '@media (prefers-reduced-motion: reduce)': { transition: 'none' } }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
              <Box sx={{ width: 38, height: 38, borderRadius: '12px', flexShrink: 0, background: `linear-gradient(135deg, ${tile(i)}26, ${tile(i)}0D)`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Icon d={SYMBOLS[fam.symbol || 'cross'] || SYMBOLS.cross} color={tile(i)} size={19} />
              </Box>
              <Typography sx={{ fontWeight: 800, fontSize: '0.95rem', color: ink, fontFamily: font, lineHeight: 1.25 }}>{f.title}</Typography>
            </Box>
            {first(f.description) && <Typography sx={{ ...body, mt: 1.25, fontSize: '0.8rem', lineHeight: 1.55 }}>{first(f.description)}</Typography>}
            {i === 0 ? (
              <Box sx={{ mt: 1.5, display: 'grid', gap: 0.75 }}>
                {(more.length ? more : [f.title]).map((m, k) => (
                  <Box key={k} sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 1, py: 0.75, borderRadius: '10px', backgroundColor: k ? '#F8FAFC' : soft }}>
                    <Icon d={CHECK} size={14} color={tile(k)} />
                    <Typography sx={{ fontSize: '0.74rem', fontWeight: 600, color: ink, fontFamily: font, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m}</Typography>
                  </Box>
                ))}
              </Box>
            ) : (
              <Box sx={{ mt: 1.5, display: 'flex', gap: 0.75, flexWrap: 'wrap' }}>
                {(badges.length ? badges.map(x => x.name) : ['Role-based access', 'Audit trail']).slice(0, 3).map(n => (
                  <Box key={n} sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, px: 1, py: 0.4, borderRadius: '999px', backgroundColor: soft2, fontSize: '0.7rem', fontWeight: 700, color: ink, fontFamily: font }}>
                    <Icon d={SHIELD} size={11} color={S} />{n}
                  </Box>
                ))}
              </Box>
            )}
          </Box>
        );
        const centre = fs[1] || fs[0];
        return (
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3, textAlign: 'center', position: 'relative' }}>
            {H1(headline, true, 54)}{Sub(true)}{Ctas(true)}
            <Box sx={{ position: 'relative', width: '100%', display: 'flex', flexDirection: narrow ? 'column' : 'row', gap: narrow ? 1.75 : 2.5, justifyContent: 'center', alignItems: narrow ? 'center' : 'flex-start', mt: 2 }}>
              <Box aria-hidden sx={{ position: 'absolute', inset: '10% 15%', borderRadius: '50%', background: `radial-gradient(closest-side, ${P}2E, transparent)`, filter: 'blur(30px)', pointerEvents: 'none' }} />
              {fs.length > 1 && side(fs[0], 0, -5)}
              <Box sx={{ position: 'relative', width: narrow ? '100%' : 290, maxWidth: 340, boxSizing: 'border-box', borderRadius: '22px', p: 2.5, textAlign: 'left', color: '#fff', overflow: 'hidden',
                         background: `linear-gradient(150deg, ${P} 0%, ${S} 100%)`, boxShadow: `0 30px 60px ${P}55` }}>
                <Box aria-hidden sx={{ position: 'absolute', width: 160, height: 160, borderRadius: '50%', right: -50, top: -60, backgroundColor: 'rgba(255,255,255,0.12)' }} />
                <Box sx={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
                  <Typography sx={{ ...lbl, color: 'rgba(255,255,255,0.85)' }}>{appName}</Typography>
                </Box>
                <Typography sx={{ position: 'relative', mt: 1.5, fontSize: '1.4rem', fontWeight: 800, fontFamily: DISPLAY, lineHeight: 1.15 }}>{centre.title}</Typography>
                {first(centre.description) && <Typography sx={{ position: 'relative', mt: 1, fontSize: '0.8rem', lineHeight: 1.5, opacity: 0.9, fontFamily: font }}>{first(centre.description)}</Typography>}
                <Box sx={{ position: 'relative', mt: 2, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
                  {[[String(feats.length || 1), feats.length === 1 ? 'Feature' : 'Features'], [String(badges.length || roles.length || 1), badges.length ? (badges.length === 1 ? 'Standard' : 'Standards') : 'Roles']].map(([n, l]) => (
                    <Box key={l} sx={{ borderRadius: '12px', backgroundColor: 'rgba(255,255,255,0.16)', px: 1.25, py: 1 }}>
                      <Typography sx={{ fontSize: '1.35rem', fontWeight: 800, fontFamily: DISPLAY, lineHeight: 1 }}>{n}</Typography>
                      <Typography sx={{ mt: 0.4, fontSize: '0.7rem', opacity: 0.85, fontFamily: font }}>{l}</Typography>
                    </Box>
                  ))}
                </Box>
              </Box>
              {side(fs[2], 2, 5)}
            </Box>
          </Box>
        );
      }
      case 'feature_rail': {
        // A rail of the idea's features beside one shown in full: what it
        // does, its points, and a small sample screen (owner 2026-12-10).
        const list = (feats.length ? feats : [{ title: appName, description: props.subtitle || '' }]).slice(0, 5);
        const at = Math.min(rail, list.length - 1);
        const cur = list[at];
        const pts = pointsOf(cur.description);
        const railSide = width >= 900;
        return (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.75 }}>
            {H1(headline, false, 48)}{Sub()}{Ctas()}
            <Box sx={{ display: 'grid', gridTemplateColumns: railSide ? 'minmax(0, 300px) minmax(0, 1fr)' : 'minmax(0, 1fr)', gap: 2.25, alignItems: 'stretch' }}>
              <Box role="tablist" aria-label="Features" sx={{ display: 'flex', flexDirection: railSide ? 'column' : 'row', gap: 1, overflowX: railSide ? 'visible' : 'auto', pb: railSide ? 0 : 0.5, scrollSnapType: railSide ? 'none' : 'x mandatory', scrollbarWidth: 'none', '&::-webkit-scrollbar': { display: 'none' } }}>
                {list.map((f, i) => {
                  const on = i === at;
                  return (
                    <Box key={f.title + i} component="button" type="button" role="tab" aria-selected={on} onClick={() => setRail(i)}
                      sx={{ ...focus, flex: railSide ? 'none' : '0 0 auto', scrollSnapAlign: 'start', maxWidth: railSide ? 'none' : 240, border: `1px solid ${on ? 'transparent' : 'rgba(15,23,42,0.07)'}`, m: 0, cursor: 'pointer', textAlign: 'left',
                            display: 'flex', alignItems: 'center', gap: 1.25, px: 1.5, py: 1.25, borderRadius: '14px', fontFamily: font,
                            background: on ? `linear-gradient(135deg, ${P}, ${S})` : surface, color: on ? '#fff' : ink,
                            boxShadow: on ? `0 12px 28px ${P}40` : 'none', transition: 'all .2s', '&:hover': on ? {} : { borderColor: `${P}55` } }}>
                      <Box sx={{ width: 30, height: 30, flexShrink: 0, borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '0.8rem',
                                 backgroundColor: on ? 'rgba(255,255,255,0.22)' : `${tile(i)}1A`, color: on ? '#fff' : tile(i) }}>{i + 1}</Box>
                      <Typography sx={{ fontWeight: 700, fontSize: '0.88rem', fontFamily: font, color: 'inherit', lineHeight: 1.3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: railSide ? 'normal' : 'nowrap' }}>{f.title}</Typography>
                    </Box>
                  );
                })}
              </Box>
              <Box sx={{ ...whiteBox, minWidth: 0, borderRadius: '22px', p: narrow ? 2.25 : 3, display: 'grid', gridTemplateColumns: width >= 1100 ? 'minmax(0, 1fr) minmax(0, 0.9fr)' : 'minmax(0, 1fr)', gap: 2.5,
                         boxShadow: `0 24px 60px ${P}1A`, position: 'relative', overflow: 'hidden' }}>
                <Box aria-hidden sx={{ position: 'absolute', width: 240, height: 240, borderRadius: '50%', right: -80, top: -110, background: `radial-gradient(closest-side, ${glows[0]}, transparent)` }} />
                <Box sx={{ position: 'relative', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 1.25 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                    <Box sx={{ width: 44, height: 44, borderRadius: '14px', flexShrink: 0, background: `linear-gradient(135deg, ${P}, ${S})`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <Icon d={SYMBOLS[fam.symbol || 'cross'] || SYMBOLS.cross} color="#fff" />
                    </Box>
                    <Box sx={{ minWidth: 0 }}>
                      <Typography sx={{ fontSize: '0.72rem', fontWeight: 700, color: P, fontFamily: font }}>Feature {at + 1} of {list.length}</Typography>
                      <Typography sx={{ fontWeight: 800, fontSize: '1.15rem', color: ink, fontFamily: DISPLAY, lineHeight: 1.2 }}>{cur.title}</Typography>
                    </Box>
                  </Box>
                  {lineOf(cur.description) && <Typography sx={{ ...body, fontSize: '0.9rem' }}>{lineOf(cur.description)}.</Typography>}
                  {pts.length > 1 && (
                    <Box sx={{ display: 'grid', gap: 0.75 }}>
                      {pts.map((p, k) => (
                        <Box key={k} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Box sx={{ width: 20, height: 20, borderRadius: '50%', flexShrink: 0, backgroundColor: soft, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon d={CHECK} size={13} color={P} /></Box>
                          <Typography sx={{ fontSize: '0.84rem', fontWeight: 600, color: ink, fontFamily: font }}>{p.charAt(0).toUpperCase() + p.slice(1)}</Typography>
                        </Box>
                      ))}
                    </Box>
                  )}
                  <Box sx={{ mt: 'auto', pt: 1, display: 'flex', gap: 1 }}>
                    <Box component="button" type="button" aria-label="Previous feature" disabled={at === 0} onClick={() => setRail(at - 1)} sx={{ ...ghostBtn, minHeight: 38, px: 1.75, py: 0.6, borderRadius: '999px', '&:disabled': { opacity: 0.4, cursor: 'default' } }}>Back</Box>
                    <Box component="button" type="button" aria-label="Next feature" disabled={at === list.length - 1} onClick={() => setRail(at + 1)} sx={{ ...primaryBtn, minHeight: 38, px: 1.75, py: 0.6, borderRadius: '999px', '&:disabled': { opacity: 0.4, cursor: 'default' } }}>Next</Box>
                  </Box>
                </Box>
                <Box sx={{ position: 'relative', minWidth: 0, borderRadius: '16px', backgroundColor: pal.page, border: '1px solid rgba(15,23,42,0.06)', p: 1.5, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 0.9, alignContent: 'start' }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Typography sx={{ minWidth: 0, fontSize: '0.74rem', fontWeight: 800, color: ink, fontFamily: font, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{cur.title}</Typography>
                  </Box>
                  {[['Today', 'New', A], ['Yesterday', 'Done', '#12B76A'], ['Mon', 'In review', P]].map(([when, st, c], k) => (
                    <Box key={k} sx={{ display: 'flex', alignItems: 'center', gap: 1, p: 1, borderRadius: '10px', backgroundColor: surface, boxShadow: '0 1px 2px rgba(15,23,42,0.05)' }}>
                      <Box sx={{ width: 26, height: 26, borderRadius: '8px', flexShrink: 0, backgroundColor: `${tile(k)}1A`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.68rem', fontWeight: 800, color: tile(k), fontFamily: font }}>{k + 1}</Box>
                      <Box sx={{ minWidth: 0, flex: 1 }}>
                        <Typography sx={{ fontSize: '0.74rem', fontWeight: 700, color: ink, fontFamily: font, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{(pts[k] || (list.length > 1 ? list[(at + k + 1) % list.length].title : cur.title)).replace(/^./, m => m.toUpperCase())}</Typography>
                        <Typography sx={{ fontSize: '0.64rem', color: muted, fontFamily: font }}>{when}</Typography>
                      </Box>
                      <Box sx={{ px: 0.9, py: 0.25, borderRadius: '999px', fontSize: '0.62rem', fontWeight: 700, fontFamily: font, color: c as string, backgroundColor: `${c}1A`, whiteSpace: 'nowrap' }}>{st}</Box>
                    </Box>
                  ))}
                </Box>
              </Box>
            </Box>
          </Box>
        );
      }
      case 'story_zigzag': {
        const rows = feats.slice(0, 2);
        return (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3.25 }}>
            {H1(headline, false, 46)}{Sub()}{Ctas()}
            {rows.map((f, i) => (
              <Box key={f.title} sx={{ display: 'flex', flexWrap: i % 2 ? 'wrap-reverse' : 'wrap', gap: 3, alignItems: 'center' }}>
                {i % 2 === 1 && <Box sx={{ flex: '1 1 340px', height: 150, borderRadius: '20px', background: `linear-gradient(135deg, ${soft2}, #FFFFFF)`, border: '1px solid #E8ECF3' }} />}
                <Box sx={{ flex: '1 1 340px', display: 'flex', flexDirection: 'column', gap: 1 }}>
                  <Typography sx={{ fontSize: '1.35rem', fontWeight: 800, color: ink, fontFamily: DISPLAY }}>{f.title}</Typography>
                  {f.description && <Typography sx={{ color: muted, lineHeight: 1.6, fontFamily: font }}>{f.description}</Typography>}
                </Box>
                {i % 2 === 0 && <Box sx={{ flex: '1 1 340px', height: 150, borderRadius: '20px', background: `linear-gradient(135deg, ${soft}, #FFFFFF)`, border: '1px solid #E8ECF3' }} />}
              </Box>
            ))}
          </Box>
        );
      }
      case 'card_mosaic': {
        const t = titles(6);
        const tiles: [string | undefined, Record<string, unknown>][] = [
          [t[0], { gridRow: 'span 2', backgroundColor: P, color: '#fff' }],
          [t[1], { ...whiteBox }],
          [t[2], { gridRow: 'span 2', backgroundColor: soft }],
          [t[3], { ...whiteBox }],
          [t[4], { backgroundColor: soft2 }],
          [t[5], { backgroundColor: A, color: '#0B1220' }],
        ];
        return (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.75 }}>
            {H1(headline, false, 48)}{Sub()}{Ctas()}
            <Box sx={{ display: 'grid', gridTemplateColumns: `repeat(${narrow ? 2 : 4}, minmax(0, 1fr))`, gridAutoRows: '90px', gap: 1.5 }}>
              {tiles.filter(([x]) => x).map(([x, st], i) => (
                <Box key={i} sx={{ borderRadius: '18px', p: 2, color: ink, ...st }}>
                  <Typography sx={{ fontWeight: 700, fontSize: '0.9rem', fontFamily: font, color: 'inherit' }}>{x}</Typography>
                </Box>
              ))}
            </Box>
          </Box>
        );
      }
      case 'search_first':
        return (
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2.25, textAlign: 'center' }}>
            {H1(headline, true, 50)}{Sub(true)}
            <Box sx={{ width: '100%', maxWidth: 680, display: 'flex', gap: 1, backgroundColor: surface, border: `2px solid ${P}`, borderRadius: '16px', p: 1 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', pl: 1 }}><Icon d={SEARCH} color={muted} /></Box>
              <Typography sx={{ flex: 1, minWidth: 0, textAlign: 'left', alignSelf: 'center', color: muted, fontFamily: font, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>Search {firstFeature.toLowerCase()}…</Typography>
              <Box component="button" type="button" onClick={props.onSignUp} sx={{ ...primaryBtn, minHeight: 42, py: 1, borderRadius: '10px' }}>Search</Box>
            </Box>
            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', justifyContent: 'center' }}>
              {titles(4).map(x => <Box key={x} sx={{ px: 1.5, py: 1, borderRadius: '999px', backgroundColor: soft, fontSize: '0.82rem', fontWeight: 600, color: ink, fontFamily: font }}>{x}</Box>)}
            </Box>
            {Ctas(true)}
          </Box>
        );
      case 'journey_ribbon': {
        // Stops from the steps, then the features; each is clickable and the
        // open one is told in full underneath (owner 2026-12-10).
        const stopList = [...stepList.map(s => ({ title: s.title, text: s.description || '' })), ...feats.map(f => ({ title: f.title, text: f.description || '' }))]
          .filter((s, k, all) => all.findIndex(x => x.title === s.title) === k).slice(0, narrow ? 4 : 5);
        const across = width >= 620;
        const at = Math.min(ribbon, Math.max(0, stopList.length - 1));
        const open = stopList[at];
        return (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3.5 }}>
            {H1(headline, false, 48)}{Sub()}{Ctas()}
            <Box sx={{ ...card, p: narrow ? 2.25 : 3, position: 'relative', overflow: 'hidden' }}>
              <Box aria-hidden sx={{ position: 'absolute', width: 280, height: 280, borderRadius: '50%', left: -120, bottom: -160, background: `radial-gradient(closest-side, ${glows[1]}, transparent)` }} />
              <Box role="tablist" aria-label="Journey" sx={{ position: 'relative', display: 'grid', gridTemplateColumns: across ? `repeat(${stopList.length}, minmax(0, 1fr))` : 'minmax(0, 1fr)', gap: across ? 1 : 0.5 }}>
                {across && (
                  <Box aria-hidden sx={{ position: 'absolute', left: `${50 / stopList.length}%`, right: `${50 / stopList.length}%`, top: 21, height: 4, borderRadius: '4px', backgroundColor: soft }}>
                    <Box sx={{ height: '100%', width: `${stopList.length > 1 ? (at / (stopList.length - 1)) * 100 : 0}%`, borderRadius: '4px', background: `linear-gradient(90deg, ${P}, ${S})`, transition: 'width .3s' }} />
                  </Box>
                )}
                {stopList.map((s, i) => {
                  const on = i === at, done = i < at;
                  return (
                    <Box key={s.title + i} component="button" type="button" role="tab" aria-selected={on} onClick={() => setRibbon(i)}
                      sx={{ ...focus, position: 'relative', border: 0, background: across ? 'none' : on ? soft : 'transparent', cursor: 'pointer', p: across ? 0 : 1, borderRadius: '12px',
                            display: 'flex', flexDirection: across ? 'column' : 'row', alignItems: 'center', gap: 1.25, textAlign: across ? 'center' : 'left', fontFamily: font }}>
                      <Box sx={{ width: 46, height: 46, flexShrink: 0, borderRadius: '50%', boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontFamily: DISPLAY,
                                 backgroundColor: on || done ? P : surface, color: on || done ? '#fff' : ink, border: on || done ? 0 : `3px solid ${P}55`,
                                 boxShadow: on ? `0 0 0 7px ${P}22` : 'none', transition: 'all .2s' }}>
                        {done ? <Icon d={CHECK} size={20} color="#fff" /> : i + 1}
                      </Box>
                      <Typography sx={{ fontSize: '0.84rem', fontWeight: on ? 800 : 600, color: on ? ink : muted, fontFamily: font, lineHeight: 1.3 }}>{s.title}</Typography>
                    </Box>
                  );
                })}
              </Box>
              {open && (
                <Box sx={{ position: 'relative', mt: 2.5, p: 2, borderRadius: '16px', background: `linear-gradient(135deg, ${soft}, ${surface})`, border: `1px solid ${P}1F`, display: 'flex', gap: 1.75, alignItems: 'center', flexWrap: 'wrap' }}>
                  <Box sx={{ width: 44, height: 44, flexShrink: 0, borderRadius: '14px', background: `linear-gradient(135deg, ${P}, ${S})`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 800, fontFamily: DISPLAY }}>{at + 1}</Box>
                  <Box sx={{ flex: '1 1 220px', minWidth: 0 }}>
                    <Typography sx={{ fontSize: '0.7rem', fontWeight: 700, color: P, fontFamily: font }}>Stop {at + 1} of {stopList.length}</Typography>
                    <Typography sx={{ fontWeight: 800, fontSize: '1.02rem', color: ink, fontFamily: DISPLAY }}>{open.title}</Typography>
                    {lineOf(open.text) && <Typography sx={{ ...body, mt: 0.3, fontSize: '0.86rem' }}>{lineOf(open.text)}.</Typography>}
                  </Box>
                  <Box sx={{ display: 'flex', gap: 1 }}>
                    <Box component="button" type="button" disabled={at === 0} onClick={() => setRibbon(at - 1)} sx={{ ...ghostBtn, minHeight: 38, px: 1.75, py: 0.6, borderRadius: '999px', '&:disabled': { opacity: 0.4, cursor: 'default' } }}>Back</Box>
                    <Box component="button" type="button" disabled={at === stopList.length - 1} onClick={() => setRibbon(at + 1)} sx={{ ...primaryBtn, minHeight: 38, px: 1.75, py: 0.6, borderRadius: '999px', '&:disabled': { opacity: 0.4, cursor: 'default' } }}>Next</Box>
                  </Box>
                </Box>
              )}
            </Box>
          </Box>
        );
      }
      case 'dashboard_peek': {
        // A full peek of the app: its menu, a figure per feature, the week
        // as a chart and the latest entries (owner 2026-12-10: more detail).
        const t = titles(4);
        const side = width >= 900;
        const kpiCols = width >= 700 ? 4 : 2;
        const lower = width >= 760;
        const nums = [24, 12, 8, 5];
        return (
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3, textAlign: 'center' }}>
            {H1(headline, true, 50)}{Sub(true)}{Ctas(true)}
            <Box sx={{ width: '100%', maxWidth: 1020, ...whiteBox, borderColor: '#E4E9F2', borderRadius: '20px', overflow: 'hidden', textAlign: 'left', boxShadow: `0 40px 80px ${P}24, 0 2px 6px rgba(15,23,42,0.05)` }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, px: 2, py: 1.25, borderBottom: '1px solid rgba(15,23,42,0.06)', backgroundColor: '#FBFCFE' }}>
                {['#F87171', '#FBBF24', '#34D399'].map(c => <Box key={c} sx={{ width: 9, height: 9, borderRadius: '50%', backgroundColor: c }} />)}
                <Typography sx={{ ml: 1, fontSize: '0.75rem', fontWeight: 700, color: muted, fontFamily: font }}>{appName} · Dashboard</Typography>
              </Box>
              <Box sx={{ display: 'grid', gridTemplateColumns: side ? '190px minmax(0, 1fr)' : 'minmax(0, 1fr)' }}>
                {side && (
                  <Box sx={{ borderRight: '1px solid rgba(15,23,42,0.06)', p: 1.5, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', minWidth: 0, gap: 0.5, alignContent: 'start', backgroundColor: pal.page }}>
                    {['Dashboard', ...t].slice(0, 5).map((x, k) => (
                      <Box key={k} sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 1.1, py: 0.85, borderRadius: '10px', backgroundColor: k === 0 ? P : 'transparent', color: k === 0 ? '#fff' : ink }}>
                        <Box sx={{ width: 8, height: 8, borderRadius: '3px', flexShrink: 0, backgroundColor: k === 0 ? '#fff' : tile(k) }} />
                        <Typography sx={{ minWidth: 0, fontSize: '0.74rem', fontWeight: 600, fontFamily: font, color: 'inherit', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{x}</Typography>
                      </Box>
                    ))}
                  </Box>
                )}
                <Box sx={{ p: narrow ? 1.5 : 2, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 1.5, minWidth: 0 }}>
                  <Box sx={{ display: 'grid', gridTemplateColumns: `repeat(${kpiCols}, minmax(0, 1fr))`, gap: 1.25 }}>
                    {t.map((x, i) => (
                      <Box key={i} sx={{ borderRadius: '14px', p: 1.5, background: `linear-gradient(160deg, ${tile(i)}14, ${surface} 70%)`, border: '1px solid rgba(15,23,42,0.06)', minWidth: 0 }}>
                        <Typography sx={{ fontSize: '0.72rem', fontWeight: 600, color: muted, fontFamily: font, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{x}</Typography>
                        <Typography sx={{ mt: 0.5, fontSize: '1.6rem', fontWeight: 800, color: ink, fontFamily: DISPLAY, lineHeight: 1 }}>{nums[i]}</Typography>
                        <Typography sx={{ mt: 0.5, fontSize: '0.66rem', fontWeight: 700, color: '#067647', fontFamily: font }}>+{i + 2} this week</Typography>
                      </Box>
                    ))}
                  </Box>
                  <Box sx={{ display: 'grid', gridTemplateColumns: lower ? 'minmax(0, 1.5fr) minmax(0, 1fr)' : 'minmax(0, 1fr)', gap: 1.25 }}>
                    <Box sx={{ borderRadius: '14px', border: '1px solid rgba(15,23,42,0.06)', p: 1.5 }}>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                        <Typography sx={{ fontSize: '0.78rem', fontWeight: 800, color: ink, fontFamily: font }}>{t[0] || 'Activity'} · this week</Typography>
                      </Box>
                      <Bars n={7} h={90} />
                      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', mt: 0.5 }}>
                        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => <Typography key={d} sx={{ fontSize: '0.62rem', color: muted, textAlign: 'center', fontFamily: font }}>{d}</Typography>)}
                      </Box>
                    </Box>
                    <Box sx={{ borderRadius: '14px', border: '1px solid rgba(15,23,42,0.06)', p: 1.5, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 0.75, alignContent: 'start', minWidth: 0 }}>
                      <Typography sx={{ fontSize: '0.78rem', fontWeight: 800, color: ink, fontFamily: font }}>Latest</Typography>
                      {[[t[1] || appName, 'New', A], [t[2] || appName, 'Done', '#12B76A'], [t[0] || appName, 'Waiting', P]].map(([x, st, c], k) => (
                        <Box key={k} sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
                          <Box sx={{ width: 24, height: 24, borderRadius: '50%', flexShrink: 0, backgroundColor: `${tile(k + 1)}22`, color: tile(k + 1), display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.62rem', fontWeight: 800, fontFamily: font }}>{String(x).slice(0, 1)}</Box>
                          <Typography sx={{ flex: 1, minWidth: 0, fontSize: '0.72rem', fontWeight: 600, color: ink, fontFamily: font, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{x}</Typography>
                          <Box sx={{ px: 0.9, py: 0.2, borderRadius: '999px', fontSize: '0.6rem', fontWeight: 700, fontFamily: font, color: c as string, backgroundColor: `${c}1A` }}>{st}</Box>
                        </Box>
                      ))}
                    </Box>
                  </Box>
                </Box>
              </Box>
            </Box>
          </Box>
        );
      }
      case 'trust_shield': {
        const lines = ['Audit log of every view and change', 'Role-based access per screen', 'Encryption of stored health data'];
        return (
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: narrow ? 4 : 4.5, alignItems: 'center' }}>
            <Box sx={{ flex: '1 1 420px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
              {H1(headline, false, 48)}{Sub()}
              {badges.length > 0 && (
                <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap' }}>
                  {badges.map(b => <Box key={b.name} sx={{ px: 1.25, py: 0.5, borderRadius: '999px', backgroundColor: soft, color: P, fontWeight: 700, fontSize: '0.76rem', fontFamily: font }}>{b.name}</Box>)}
                </Box>
              )}
              {Ctas()}
            </Box>
            <Box sx={{ ...whiteBox, flex: '1 1 340px', minWidth: 0, borderRadius: '22px', p: 2.75, display: 'flex', flexDirection: 'column', gap: 1.25 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                <Box component="svg" viewBox="0 0 24 24" sx={{ width: 34, height: 34 }} aria-hidden>
                  <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" fill="none" stroke={P} strokeWidth="2" />
                  <path d="M8.5 12l2.5 2.5 4.5-5" fill="none" stroke={P} strokeWidth="2" />
                </Box>
                <Typography sx={{ fontWeight: 700, fontSize: '1.1rem', color: ink, fontFamily: font }}>What protects each record</Typography>
              </Box>
              {lines.map(l => <Box key={l} sx={{ px: 1.5, py: 1.25, borderRadius: '10px', backgroundColor: soft, fontFamily: font, fontSize: '0.92rem', color: ink }}>{l}</Box>)}
            </Box>
          </Box>
        );
      }
      case 'role_switcher': {
        // Owner 12-10: the lone app-name pill and the empty colour block said
        // nothing. Role tabs show only when there are roles; the idea's own
        // features become a list that walks itself (click to hold), and the
        // window beside it opens the picked one. No new words.
        const people = roleList;
        const cur = people.length ? people[Math.min(who, people.length - 1)] : null;
        const list = feats.slice(0, 4);
        const at = list.length ? stepAt % list.length : 0;
        const picked = list[at];
        const twoCol = width >= 900;
        const pickItem = (i: number) => { setStepHold(true); setStepAt(i); };
        return (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.75 }}>
            {H1(headline, false, 48)}{Sub()}{Ctas()}
            {people.length > 1 && (
              <Box role="tablist" aria-label="Roles" sx={{ alignSelf: 'flex-start', maxWidth: '100%', display: 'flex', gap: 0.5, p: 0.5, borderRadius: '999px', backgroundColor: surface,
                                                         border: '1px solid rgba(15,23,42,0.06)', boxShadow: '0 4px 14px rgba(15,23,42,0.05)', overflowX: 'auto', scrollbarWidth: 'none', '&::-webkit-scrollbar': { display: 'none' } }}>
                {people.map((r, i) => (
                  <Box key={r.title} component="button" type="button" role="tab" aria-selected={who === i} onClick={() => { setWho(i); setStepAt(0); }}
                    sx={{ ...focus, border: 0, m: 0, cursor: 'pointer', flexShrink: 0, display: 'inline-flex', alignItems: 'center', gap: 0.75, px: 1.75, py: 0.9, borderRadius: '999px',
                          fontFamily: font, fontWeight: 700, fontSize: '0.86rem', transition: 'all .25s ease', whiteSpace: 'nowrap',
                          background: who === i ? `linear-gradient(135deg, ${P}, ${S})` : 'transparent', color: who === i ? '#fff' : muted,
                          boxShadow: who === i ? `0 8px 18px ${P}33` : 'none', '&:hover': { color: who === i ? '#fff' : ink } }}>
                    <Box sx={{ width: 22, height: 22, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.7rem', fontWeight: 800,
                               backgroundColor: who === i ? 'rgba(255,255,255,0.22)' : `${tile(i)}1F`, color: who === i ? '#fff' : tile(i) }}>{r.title.charAt(0).toUpperCase()}</Box>
                    {r.title}
                  </Box>
                ))}
              </Box>
            )}
            {picked && (
              <Box sx={{ display: 'grid', gridTemplateColumns: twoCol ? 'minmax(0, 0.95fr) minmax(0, 1.05fr)' : 'minmax(0, 1fr)', gap: 2.25, alignItems: 'stretch' }}>
                <Box role="tablist" aria-label="Features" sx={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 1, alignContent: 'start' }}>
                  {list.map((f, i) => {
                    const on = i === at;
                    return (
                      <Box key={f.title} component="button" type="button" role="tab" aria-selected={on} onClick={() => pickItem(i)}
                        sx={{ ...focus, position: 'relative', overflow: 'hidden', border: `1px solid ${on ? `${P}33` : 'rgba(15,23,42,0.06)'}`, m: 0, cursor: 'pointer', textAlign: 'left',
                              display: 'flex', alignItems: 'center', gap: 1.5, p: 1.5, borderRadius: '16px', minWidth: 0,
                              backgroundColor: surface, boxShadow: on ? `0 14px 30px ${P}1F` : '0 1px 2px rgba(15,23,42,0.04)',
                              transform: on && twoCol ? 'translateX(6px)' : 'none', transition: 'all .3s ease', '&:hover': { borderColor: `${P}33` } }}>
                        <Box sx={{ width: 38, height: 38, flexShrink: 0, borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center',
                                   fontFamily: DISPLAY, fontWeight: 800, fontSize: '0.9rem', transition: 'all .3s ease',
                                   background: on ? `linear-gradient(135deg, ${P}, ${S})` : `${tile(i)}17`, color: on ? '#fff' : tile(i) }}>{String(i + 1).padStart(2, '0')}</Box>
                        <Typography sx={{ minWidth: 0, flex: 1, fontFamily: DISPLAY, fontWeight: on ? 800 : 700, fontSize: '0.96rem', letterSpacing: '-0.01em', color: on ? ink : `${ink}CC`,
                                          overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.title}</Typography>
                        {on && !stepHold && (
                          <Box key={stepAt} aria-hidden sx={{ position: 'absolute', left: 0, bottom: 0, height: 3, background: `linear-gradient(90deg, ${P}, ${S})`,
                                                           animation: 'rsFill 3.8s linear forwards', '@keyframes rsFill': { from: { width: '0%' }, to: { width: '100%' } },
                                                           '@media (prefers-reduced-motion: reduce)': { animation: 'none', width: '100%' } }} />
                        )}
                      </Box>
                    );
                  })}
                </Box>
                <Box sx={{ position: 'relative', minWidth: 0, borderRadius: '22px', overflow: 'hidden', backgroundColor: surface, border: '1px solid rgba(15,23,42,0.06)',
                           boxShadow: `0 30px 60px ${P}1F, 0 2px 6px rgba(15,23,42,0.04)` }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, px: 2, py: 1.1, borderBottom: '1px solid rgba(15,23,42,0.06)', backgroundColor: pal.page }}>
                    {['#F87171', '#FBBF24', '#34D399'].map(c => <Box key={c} sx={{ width: 9, height: 9, borderRadius: '50%', backgroundColor: c }} />)}
                    <Typography sx={{ ml: 1, minWidth: 0, fontSize: '0.74rem', fontWeight: 700, color: muted, fontFamily: font, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {cur ? `${appName} · ${cur.title}` : appName}
                    </Typography>
                  </Box>
                  <Box sx={{ position: 'relative', p: twoCol ? 2.75 : 2 }}>
                    <Box aria-hidden sx={{ position: 'absolute', width: 220, height: 220, borderRadius: '50%', right: -80, top: -90, background: `radial-gradient(closest-side, ${glows[0]}, transparent)`, pointerEvents: 'none' }} />
                    <Box key={`${who}-${at}`} sx={{ position: 'relative', animation: 'rsIn .45s ease', '@keyframes rsIn': { from: { opacity: 0, transform: 'translateY(8px)' }, to: { opacity: 1, transform: 'none' } },
                                                    '@media (prefers-reduced-motion: reduce)': { animation: 'none' } }}>
                      <Box sx={{ width: 52, height: 52, borderRadius: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center',
                                 background: `linear-gradient(135deg, ${P}, ${S})`, boxShadow: `0 12px 26px ${P}40`, color: '#fff', fontFamily: DISPLAY, fontWeight: 800, fontSize: '1.3rem' }}>
                        {picked.title.charAt(0).toUpperCase()}
                      </Box>
                      <Typography sx={{ mt: 1.75, fontFamily: DISPLAY, fontWeight: 800, letterSpacing: '-0.02em', fontSize: twoCol ? '1.45rem' : '1.2rem', lineHeight: 1.2, color: ink }}>{picked.title}</Typography>
                      {(picked.description || cur?.desc) && (
                        <Typography sx={{ ...body, mt: 0.9, fontSize: '0.92rem', lineHeight: 1.6 }}>{lineOf(picked.description) || cur?.desc}</Typography>
                      )}
                    </Box>
                    {list.length > 1 && (
                      <Box sx={{ position: 'relative', mt: 2.25, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 1 }}>
                        {list.map((f, i) => i === at ? null : (
                          <Box key={f.title} component="button" type="button" onClick={() => pickItem(i)}
                               sx={{ ...focus, border: 0, m: 0, cursor: 'pointer', textAlign: 'left', display: 'flex', alignItems: 'center', gap: 1.25, p: 1.1, borderRadius: '12px', minWidth: 0,
                                     backgroundColor: pal.page, transition: 'background-color .2s ease', '&:hover': { backgroundColor: `${P}0F` } }}>
                            <Box sx={{ width: 8, height: 8, borderRadius: '50%', flexShrink: 0, backgroundColor: tile(i) }} />
                            <Typography sx={{ minWidth: 0, flex: 1, fontSize: '0.84rem', fontWeight: 600, color: ink, fontFamily: font, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.title}</Typography>
                            <Box aria-hidden sx={{ width: 64, height: 6, flexShrink: 0, borderRadius: 3, backgroundColor: `${tile(i)}1F`, overflow: 'hidden' }}>
                              <Box sx={{ width: `${[72, 48, 86, 60][i % 4]}%`, height: '100%', borderRadius: 3, backgroundColor: tile(i) }} />
                            </Box>
                          </Box>
                        ))}
                      </Box>
                    )}
                  </Box>
                </Box>
              </Box>
            )}
          </Box>
        );
      }
      default:
        return null;
    }
  };

  /* ── sections ───────────────────────────────────────────────── */
  const FamilySection = ({ id, i }: { id: string; i: number }): React.ReactNode => {
    const [kicker, title] = SECTION_TITLES[id] || ['', ''];
    const style = SECTION_STYLE[id];
    if (!title || !style) return null;
    const tinted = i % 2 === 1;
    const inner = (() => {
      if (style === 'features') {
        if (!feats.length) return null;
        if (id === 'bento_features' && !narrow && feats.length >= 4) {
          return (
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 2.25 }}>
              {feats.slice(0, 6).map((f, k) => (
                <Box key={k} sx={{ gridColumn: k === 0 || k === 3 ? 'span 2' : 'span 1' }}><FeatureCard f={f} i={k} big={k === 0} /></Box>
              ))}
            </Box>
          );
        }
        return <Grid>{feats.slice(0, 6).map((f, k) => <FeatureCard key={k} f={f} i={k} />)}</Grid>;
      }
      if (style === 'people') {
        if (roleList.length < 1) return null;
        return (
          <Grid n={roleList.length}>
            {roleList.map((r, k) => (
              <Box key={k} sx={{ ...card, p: 2.75 }}>
                <Box sx={{ width: 46, height: 46, borderRadius: '50%', background: `linear-gradient(135deg, ${tile(k)}33, ${tile(k + 1)}33)`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><Icon d={PERSON} color={tile(k)} /></Box>
                <Typography sx={{ mt: 1.75, fontWeight: 700, color: ink, fontFamily: font }}>{r.title}</Typography>
                {r.desc && <Typography sx={{ ...body, mt: 0.5, fontSize: '0.88rem' }}>{r.desc}</Typography>}
              </Box>
            ))}
          </Grid>
        );
      }
      if (style === 'flow') {
        if (!stepList.length) return null;
        return (
          <Grid n={stepList.length}>
            {stepList.map((s, k) => (
              <Box key={k} sx={{ ...card, p: 2.75, position: 'relative' }}>
                <Box sx={{ width: 36, height: 36, borderRadius: '11px', backgroundColor: tile(k), color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontFamily: font }}>{k + 1}</Box>
                <Typography sx={{ mt: 1.75, fontWeight: 700, color: ink, fontFamily: font }}>{s.title}</Typography>
                {s.description && <Typography sx={{ ...body, mt: 0.5, fontSize: '0.88rem' }}>{s.description}</Typography>}
              </Box>
            ))}
          </Grid>
        );
      }
      if (style === 'trust') {
        const lines = badges.length
          ? badges.map(b => [b.name, b.line])
          : [['Secure sign-in', 'Every request is checked against the signed-in account.'], ['Role-based access', 'Each person sees only what their role allows.'], ['Audit trail', 'Every access to health data is logged for review.']];
        return (
          <Grid n={lines.length}>
            {lines.map(([n, l], k) => (
              <Box key={k} sx={{ ...card, p: 2.75, display: 'flex', gap: 1.75 }}>
                <Box sx={{ width: 40, height: 40, borderRadius: '12px', backgroundColor: `${P}14`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><Icon d={k % 2 ? SHIELD : LOCK} color={P} /></Box>
                <Box>
                  <Typography sx={{ fontWeight: 700, color: ink, fontFamily: font }}>{n}</Typography>
                  <Typography sx={{ ...body, mt: 0.25, fontSize: '0.86rem' }}>{l}</Typography>
                </Box>
              </Box>
            ))}
          </Grid>
        );
      }
      // panel: a sample screen beside the idea's own features; picking a
      // feature on the right shows it in the window (owner 2026-12-10).
      const panelFeats = (feats.length ? feats : [{ title: appName, description: props.subtitle || '' }]).slice(0, 4);
      const pickedFeat = panelFeats[Math.min(panelPick, panelFeats.length - 1)];
      const firstLine = (s?: string) => (String(s || '').split(/\.\s/)[0] || '').replace(/\.$/, '').replace(/^(.{6,}?)\s+\1(?=\s|$)/i, '$1');
      const shot = id === 'photo_progress' ? (
        <Box>
          <Box sx={{ display: 'grid', gridTemplateColumns: `repeat(${width < 480 ? 2 : 4}, minmax(0, 1fr))`, gap: narrow ? 1 : 1.25 }}>
            {['Week 1', 'Week 3', 'Week 5', 'Week 8'].map((w, k) => (
              <Box key={w} sx={{ borderRadius: '14px', overflow: 'hidden', border: '1px solid rgba(15,23,42,0.06)', backgroundColor: surface }}>
                <Box sx={{ aspectRatio: narrow ? '4 / 3' : '1', position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center',
                           background: `radial-gradient(circle at 35% 30%, #FFFFFF, ${glows[k % 3]} 55%, ${tile(k)}40)` }}>
                  <Box sx={{ opacity: 0.35 + k * 0.2 }}><Icon d={SYMBOLS[fam.symbol || 'cross'] || SYMBOLS.cross} color={tile(k)} size={30} /></Box>
                  {k === 3 && <Box sx={{ position: 'absolute', top: 6, right: 6, px: 0.75, py: 0.2, borderRadius: '999px', backgroundColor: P, color: '#fff', fontSize: '0.62rem', fontWeight: 800, fontFamily: font }}>Latest</Box>}
                </Box>
                <Box sx={{ px: 1, py: 0.9 }}>
                  <Typography sx={{ fontSize: '0.74rem', fontWeight: 700, color: ink, fontFamily: font }}>{w}</Typography>
                  <Box sx={{ mt: 0.6, height: 5, borderRadius: '3px', backgroundColor: soft }}>
                    <Box sx={{ height: '100%', width: `${30 + k * 22}%`, borderRadius: '3px', background: `linear-gradient(90deg, ${P}, ${S})` }} />
                  </Box>
                </Box>
              </Box>
            ))}
          </Box>
          <Box sx={{ mt: 1.5, display: 'flex', alignItems: 'center', gap: 1, p: 1.25, borderRadius: '12px', backgroundColor: soft }}>
            <Icon d={CHECK} size={16} color={P} />
            <Typography sx={{ fontSize: '0.8rem', fontWeight: 600, color: ink, fontFamily: font, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{pickedFeat.title}</Typography>
          </Box>
        </Box>
      ) : id === 'readings' || id === 'progress' ? <Line seed={i + panelPick} /> : <Bars seed={i + panelPick} />;
      return (
        <Box sx={{ display: 'grid', gridTemplateColumns: narrow ? 'minmax(0, 1fr)' : 'minmax(0, 1.25fr) minmax(0, 1fr)', gap: narrow ? 2.5 : 4, alignItems: 'center' }}>
          <Window title={pickedFeat.title}>{shot}</Window>
          <Box role="tablist" aria-label={kicker} sx={{ display: 'grid', gap: 1.25 }}>
            {panelFeats.map((f, k) => {
              const on = k === Math.min(panelPick, panelFeats.length - 1);
              return (
                <Box key={f.title + k} component="button" type="button" role="tab" aria-selected={on} onClick={() => setPanelPick(k)}
                  sx={{ ...focus, display: 'flex', gap: 1.5, alignItems: 'flex-start', textAlign: 'left', width: '100%', cursor: 'pointer', fontFamily: font,
                        p: 1.75, borderRadius: '16px', border: `1px solid ${on ? P + '55' : 'rgba(15,23,42,0.07)'}`,
                        backgroundColor: on ? surface : 'transparent', boxShadow: on ? `0 12px 30px ${P}1F` : 'none',
                        transition: 'all .2s', '&:hover': { backgroundColor: surface } }}>
                  <Box sx={{ width: 34, height: 34, flexShrink: 0, borderRadius: '11px', display: 'flex', alignItems: 'center', justifyContent: 'center',
                             fontWeight: 800, fontSize: '0.85rem', fontFamily: DISPLAY,
                             background: on ? `linear-gradient(135deg, ${P}, ${S})` : `${tile(k)}1A`, color: on ? '#fff' : tile(k) }}>{k + 1}</Box>
                  <Box sx={{ minWidth: 0 }}>
                    <Typography sx={{ fontWeight: 700, fontSize: '0.92rem', color: ink, fontFamily: font, lineHeight: 1.3 }}>{firstLine(f.title)}</Typography>
                    {firstLine(f.description) && <Typography sx={{ ...body, mt: 0.4, fontSize: '0.8rem', lineHeight: 1.5, display: on ? 'block' : '-webkit-box', WebkitLineClamp: 1, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{firstLine(f.description)}</Typography>}
                  </Box>
                </Box>
              );
            })}
          </Box>
        </Box>
      );
    })();
    if (!inner) return null;
    return (
      <Box sx={{ backgroundColor: tinted ? surface : 'transparent', borderTop: tinted ? '1px solid rgba(15,23,42,0.05)' : 'none', borderBottom: tinted ? '1px solid rgba(15,23,42,0.05)' : 'none' }}>
        <Box sx={section}>
          <Heading id={i === 0 ? 'features' : style === 'flow' && !stepsPart ? 'how' : id} kicker={kicker} title={title} />
          {inner}
        </Box>
      </Box>
    );
  };

  const renderPart = (part: string, key: number): React.ReactNode => {
    switch (part) {
      case 'nav':
        return (
          <Box key={key} component="header" sx={{ position: 'sticky', top: 0, zIndex: 5, backgroundColor: `${pal.page}E6`, backdropFilter: 'blur(14px)', borderBottom: '1px solid rgba(15,23,42,0.06)' }}>
            <Box sx={{ ...wrap, display: 'flex', alignItems: 'center', gap: 2, py: 1.5 }}>
              <PreviewBrandMark logoUrl={props.logoUrl} logoMark={props.logoMark} alt={appName}
                sx={{ width: 38, height: 38, borderRadius: '12px', background: `linear-gradient(135deg, ${P}, ${S})`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <Icon d={SYMBOLS[fam.symbol || 'cross'] || SYMBOLS.cross} color="#fff" />
              </PreviewBrandMark>
              <Typography sx={{ fontWeight: 800, fontSize: '1.1rem', color: ink, fontFamily: DISPLAY, letterSpacing: '-0.01em', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}>{appName}</Typography>
              <Box sx={{ flex: 1 }} />
              {!menuMode && (
                <Box component="nav" aria-label="Main" sx={{ display: 'flex', gap: 0.5 }}>
                  {navLinks.map(([id, l]) => (
                    <Box key={id} component="button" type="button" onClick={() => go(id)} sx={{ ...focus, border: 0, background: 'none', cursor: 'pointer', px: 1.5, py: 1, borderRadius: '10px', color: muted, fontWeight: 600, fontSize: '0.88rem', fontFamily: font, '&:hover': { color: ink } }}>{l}</Box>
                  ))}
                </Box>
              )}
              {!narrow && <Box component="button" type="button" onClick={props.onSignIn} sx={{ ...focus, border: 0, background: 'none', cursor: 'pointer', minHeight: 40, px: 1.5, borderRadius: '10px', color: ink, fontWeight: 600, fontSize: '0.88rem', fontFamily: font, '&:hover': { color: P } }}>Sign In</Box>}
              <Box component="button" type="button" onClick={props.onSignUp} sx={{ ...primaryBtn, minHeight: 40, py: 0.9, px: narrow ? 2 : 2.5 }}>Sign Up</Box>
              {menuMode && (
                <Box component="button" type="button" aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-expanded={menuOpen} onClick={() => setMenuOpen(o => !o)}
                  sx={{ ...focus, width: 42, height: 42, flexShrink: 0, borderRadius: '12px', border: '1px solid rgba(15,23,42,0.1)', backgroundColor: surface, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Icon d={menuOpen ? 'M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z' : 'M3 18h18v-2H3v2zm0-5h18v-2H3v2zm0-7v2h18V6H3z'} color={ink} size={22} />
                </Box>
              )}
            </Box>
            {menuMode && menuOpen && (
              <Box component="nav" aria-label="Main" sx={{ ...wrap, pb: 1.75, display: 'flex', flexDirection: 'column', gap: 0.25 }}>
                {navLinks.map(([id, l]) => (
                  <Box key={id} component="button" type="button" onClick={() => go(id)} sx={{ ...focus, border: 0, background: 'none', cursor: 'pointer', textAlign: 'left', px: 1.5, py: 1.1, borderRadius: '12px', color: ink, fontWeight: 600, fontSize: '0.95rem', fontFamily: font, '&:hover': { backgroundColor: soft } }}>{l}</Box>
                ))}
                {narrow && (
                  <Box component="button" type="button" onClick={() => { setMenuOpen(false); props.onSignIn(); }} sx={{ ...focus, border: 0, background: 'none', cursor: 'pointer', textAlign: 'left', px: 1.5, py: 1.1, borderRadius: '12px', color: P, fontWeight: 700, fontSize: '0.95rem', fontFamily: font }}>Sign In</Box>
                )}
              </Box>
            )}
          </Box>
        );
      case 'hero': {
        if (lay.kind === 'new') {
          return <Box key={key} component="section" sx={{ ...wrap, pt: narrow ? 4.5 : 7, pb: narrow ? 4 : 6 }}>{NewHero()}</Box>;
        }
        const split = SPLIT_HEROES.has(lay.id) && !narrow;
        const text = (
          <Box sx={{ textAlign: split ? 'left' : 'center', maxWidth: split ? 560 : 780, mx: split ? 0 : 'auto' }}>
            <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 1, px: 1.5, py: 0.6, borderRadius: '999px', backgroundColor: surface, boxShadow: 'inset 0 0 0 1px rgba(15,23,42,0.08)' }}>
              <Box sx={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: A }} />
              <Typography sx={{ fontSize: '0.78rem', fontWeight: 700, color: ink, fontFamily: font }}>{badges.length ? `${badges.map(b => b.name).slice(0, 2).join(' · ')}` : appName}</Typography>
            </Box>
            <Typography component="h1" sx={{
              mt: 2.5, fontSize: narrow ? '2.1rem' : lay.id === 'calm_text' || lay.id === 'centered_spotlight' ? '3.6rem' : '3.1rem',
              fontWeight: lay.id === 'calm_text' ? 600 : 800, letterSpacing: '-0.035em', lineHeight: 1.06, color: ink,
              fontFamily: lay.id === 'calm_text' || lay.id === 'quote' ? 'Georgia, "Times New Roman", serif' : DISPLAY,
            }}>
              {props.headline || appName}
            </Typography>
            {props.subtitle && lay.id !== 'quote' && <Typography sx={{ ...body, mt: 2, fontSize: narrow ? '1rem' : '1.1rem' }}>{props.subtitle}</Typography>}
            <Box sx={{ display: 'flex', gap: 1.25, mt: 3.5, flexWrap: 'wrap', justifyContent: split ? 'flex-start' : 'center' }}>
              <Box component="button" type="button" onClick={props.onSignUp} sx={primaryBtn}>{props.primaryLabel || 'Get started'}</Box>
              <Box component="button" type="button" onClick={props.onSignIn} sx={ghostBtn}>{props.secondaryLabel || 'Sign in'}</Box>
            </Box>
          </Box>
        );
        const visual = SPLIT_HEROES.has(lay.id) ? HeroVisual() : null;
        const below = SPLIT_HEROES.has(lay.id) ? null : HeroBelow();
        return (
          <Box key={key} component="section" sx={{ ...wrap, pt: narrow ? 5 : 9, pb: narrow ? 4 : 7 }}>
            {split ? (
              <Box sx={{ display: 'grid', gridTemplateColumns: mid ? 'minmax(0, 1fr) minmax(0, 1fr)' : 'minmax(0, 1.05fr) minmax(0, 1fr)', gap: mid ? 4 : 7, alignItems: 'center' }}>{text}<Box sx={{ minWidth: 0 }}>{visual}</Box></Box>
            ) : (
              <Box sx={{ display: 'grid', gap: narrow ? 4 : 6 }}>{text}{visual}{below}</Box>
            )}
          </Box>
        );
      }
      case 'family_sections':
        return (
          <React.Fragment key={key}>
            {(fam.sections || []).map((id, i) => <React.Fragment key={id}>{FamilySection({ id, i })}</React.Fragment>)}
            {fam.interactive && lay.id !== 'role_switcher' && (
              <Box sx={{ ...section, pt: 0, maxWidth: 820 }}>{Interactive()}</Box>
            )}
          </React.Fragment>
        );
      case 'roles':
        if (roleList.length < 2) return null;
        return (
          <Box key={key} sx={section}>
            <Heading id="who" kicker="Who it’s for" title={`One app, ${roleList.length} views`} />
            <Grid n={roleList.length}>
              {roleList.map((r, k) => (
                <Box key={k} sx={{ ...card, p: 2.75, borderTop: `3px solid ${tile(k)}` }}>
                  <Typography sx={{ fontWeight: 700, color: ink, fontFamily: font }}>{r.title}</Typography>
                  {r.desc && <Typography sx={{ ...body, mt: 0.5, fontSize: '0.88rem' }}>{r.desc}</Typography>}
                </Box>
              ))}
            </Grid>
          </Box>
        );
      case 'steps':
        if (!stepList.length) return null;
        return (
          <Box key={key} sx={{ backgroundColor: surface, borderTop: '1px solid rgba(15,23,42,0.05)', borderBottom: '1px solid rgba(15,23,42,0.05)' }}>
            <Box sx={section}>
              <Heading id="how" kicker="How it works" title={`Up and running in ${stepList.length} steps`} />
              <Grid n={stepList.length}>
                {stepList.map((s, k) => (
                  <Box key={k} sx={{ textAlign: 'center', px: 1 }}>
                    <Box sx={{ width: 52, height: 52, mx: 'auto', borderRadius: '50%', border: `2px solid ${tile(k)}`, color: tile(k), display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: '1.1rem', fontFamily: font }}>{k + 1}</Box>
                    <Typography sx={{ mt: 1.5, fontWeight: 700, color: ink, fontFamily: font }}>{s.title}</Typography>
                    {s.description && <Typography sx={{ ...body, mt: 0.5, fontSize: '0.88rem' }}>{s.description}</Typography>}
                  </Box>
                ))}
              </Grid>
            </Box>
          </Box>
        );
      case 'features':
        if (!feats.length) return null;
        return (
          <Box key={key} sx={section}>
            <Heading id="features" kicker="Features" title={`What ${appName} does`} />
            <Grid>{feats.map((f, k) => <FeatureCard key={k} f={f} i={k} />)}</Grid>
          </Box>
        );
      case 'screens':
        return (
          <Box key={key} sx={section}>
            <Heading id="screens" kicker="Inside the app" title="Every screen has one job" />
            <Grid>
              {feats.slice(0, 3).map((f, k) => (
                <Window key={k} title={f.title}>{k === 1 ? <Line seed={k} /> : k === 2 ? <Bars seed={k} h={90} /> : <Rows items={featTitles(3)} />}</Window>
              ))}
            </Grid>
          </Box>
        );
      case 'feature_rail':
        if (!feats.length) return null;
        return (
          <Box key={key} sx={{ ...section, maxWidth: 'none', px: 0 }}>
            <Box sx={wrap}><Heading id="features" kicker="Features" title={`Everything in ${appName}`} /></Box>
            <Box sx={{ display: 'flex', gap: 2, overflowX: 'auto', px: narrow ? 2.25 : 4, pb: 1, scrollSnapType: 'x mandatory' }}>
              {feats.map((f, k) => <Box key={k} sx={{ flex: `0 0 ${narrow ? 260 : 300}px`, scrollSnapAlign: 'start' }}><FeatureCard f={f} i={k} /></Box>)}
            </Box>
          </Box>
        );
      case 'zigzag':
        if (!feats.length) return null;
        return (
          <Box key={key} sx={section}>
            <Heading id="features" kicker="Features" title={`How ${appName} helps`} />
            <Box sx={{ display: 'grid', gap: narrow ? 4 : 7 }}>
              {feats.slice(0, 4).map((f, k) => (
                <Box key={k} sx={{ display: 'grid', gridTemplateColumns: narrow ? '1fr' : '1fr 1fr', gap: narrow ? 2 : 6, alignItems: 'center' }}>
                  <Box sx={{ order: narrow ? 0 : k % 2 ? 2 : 0 }}>
                    <Typography sx={{ ...eyebrow, color: tile(k) }}>{String(k + 1).padStart(2, '0')}</Typography>
                    <Typography sx={{ ...h2, fontSize: narrow ? '1.35rem' : '1.75rem', mt: 1 }}>{f.title}</Typography>
                    {f.description && <Typography sx={{ ...body, mt: 1.25 }}>{f.description}</Typography>}
                  </Box>
                  <Box sx={{ order: 1 }}><Window title={f.title}>{k % 2 ? <Line seed={k} /> : <Bars seed={k} h={100} />}</Window></Box>
                </Box>
              ))}
            </Box>
          </Box>
        );
      case 'mosaic':
        if (!feats.length) return null;
        return (
          <Box key={key} sx={section}>
            <Heading id="features" kicker="Features" title={`Built around ${firstFeature.toLowerCase()}`} />
            <Box sx={{ display: 'grid', gridTemplateColumns: narrow ? '1fr' : 'repeat(3, minmax(0, 1fr))', gridAutoRows: narrow ? 'auto' : 'minmax(150px, auto)', gap: 2 }}>
              {feats.slice(0, 6).map((f, k) => (
                <Box key={k} sx={{ gridRow: !narrow && (k === 0 || k === 4) ? 'span 2' : 'span 1', ...(k === 0 ? { '& > div': { background: `linear-gradient(160deg, ${P}14, ${surface})` } } : {}) }}>
                  <FeatureCard f={f} i={k} big={k === 0} />
                </Box>
              ))}
            </Box>
          </Box>
        );
      case 'figures': {
        // Real counts only, each with an icon and what it holds (owner 12-10).
        const figures: [number, string, string, string][] = ([
          [feats.length, 'Features', 'built from your idea', SYMBOLS[fam.symbol || 'cross'] || SYMBOLS.cross],
          [roleList.length, 'Roles', 'each with its own view', PERSON],
          [badges.length, 'Standards', badges.map(b => b.name).slice(0, 3).join(' · ') || 'the code is scaffolded for', SHIELD],
        ] as [number, string, string, string][]).filter(([n]) => n > 0);
        if (!figures.length) return null;
        return (
          <Box key={key} sx={{ ...wrap, pb: narrow ? 4 : 6 }}>
            <Box sx={{ display: 'grid', gridTemplateColumns: `repeat(auto-fit, minmax(${narrow ? 200 : 240}px, 1fr))`, gap: 2 }}>
              {figures.map(([n, l, sub, d], k) => (
                <Box key={k} sx={{ ...card, p: 2.5, display: 'flex', alignItems: 'center', gap: 2, position: 'relative', overflow: 'hidden' }}>
                  <Box aria-hidden sx={{ position: 'absolute', width: 140, height: 140, borderRadius: '50%', right: -50, bottom: -70, backgroundColor: `${tile(k)}10` }} />
                  <Box sx={{ width: 52, height: 52, borderRadius: '16px', flexShrink: 0, background: `linear-gradient(135deg, ${tile(k)}, ${tile(k)}B3)`, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: `0 10px 24px ${tile(k)}40` }}>
                    <Icon d={d} color="#fff" />
                  </Box>
                  <Box sx={{ position: 'relative', minWidth: 0 }}>
                    <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1 }}>
                      <Typography sx={{ fontSize: '2rem', fontWeight: 800, color: ink, fontFamily: DISPLAY, lineHeight: 1 }}>{n}</Typography>
                      <Typography sx={{ fontSize: '0.95rem', fontWeight: 700, color: ink, fontFamily: font }}>{l}</Typography>
                    </Box>
                    <Typography sx={{ ...body, mt: 0.5, fontSize: '0.82rem' }}>{sub}</Typography>
                  </Box>
                </Box>
              ))}
            </Box>
          </Box>
        );
      }
      case 'controls':
        return (
          <Box key={key} sx={section}>
            <Heading id="privacy" kicker="Privacy" title="Controls built in from day one" />
            <Grid n={4}>
              {[['Secure sign-in', 'Every request is checked against the signed-in account.'], ['Role-based access', 'Each person sees only what their role allows.'], ['Your own records', 'People see only their own data.'], ['Audit trail', 'Every access to health data is logged for review.']].map(([n, l], k) => (
                <Box key={k} sx={{ ...card, p: 2.5 }}>
                  <Icon d={k % 2 ? SHIELD : LOCK} color={tile(k)} size={24} />
                  <Typography sx={{ mt: 1.5, fontWeight: 700, color: ink, fontFamily: font }}>{n}</Typography>
                  <Typography sx={{ ...body, mt: 0.5, fontSize: '0.86rem' }}>{l}</Typography>
                </Box>
              ))}
            </Grid>
          </Box>
        );
      case 'faq':
        return (
          <Box key={key} sx={{ ...section, maxWidth: 860 }}>
            <Heading id="faq" kicker="FAQ" title="Questions, answered" />
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
              {faqList.map(([q, a], k) => {
                const open = faqOpen === k;
                return (
                  <Box key={q} sx={{ ...card, borderRadius: '16px', overflow: 'hidden' }}>
                    <Box component="button" type="button" aria-expanded={open} onClick={() => setFaqOpen(open ? -1 : k)}
                      sx={{ ...focus, width: '100%', border: 0, background: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, textAlign: 'left', px: 2.5, py: 1.75, color: ink, fontWeight: 700, fontSize: '0.98rem', fontFamily: font }}>
                      <span>{q}</span>
                      <Box component="span" aria-hidden sx={{ display: 'inline-flex', transition: 'transform .2s', transform: open ? 'rotate(45deg)' : 'none', '@media (prefers-reduced-motion: reduce)': { transition: 'none' } }}>
                        <Icon d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z" color={P} size={22} />
                      </Box>
                    </Box>
                    {open && <Typography sx={{ ...body, px: 2.5, pb: 2 }}>{a}</Typography>}
                  </Box>
                );
              })}
            </Box>
          </Box>
        );
      case 'cta':
        return (
          <Box key={key} data-lk="cta" sx={{ ...wrap, py: narrow ? 4 : 6 }}>
            <Box sx={{ borderRadius: '22px', p: narrow ? 3 : 3.5, color: '#fff', background: `linear-gradient(120deg, ${P}, ${S})`, display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'center', justifyContent: 'space-between', boxShadow: `0 24px 60px ${P}33` }}>
              <Box sx={{ minWidth: 0 }}>
                <Typography component="h2" sx={{ fontFamily: DISPLAY, fontWeight: 800, fontSize: narrow ? '1.4rem' : '1.65rem', letterSpacing: '-0.02em', lineHeight: 1.2 }}>{props.ctaHeading || `Open ${appName}`}</Typography>
                {props.ctaSubtitle && <Typography sx={{ mt: 0.75, opacity: 0.92, fontFamily: font, fontSize: '0.95rem' }}>{props.ctaSubtitle}</Typography>}
              </Box>
              <Box sx={{ display: 'flex', gap: 1.25, flexWrap: 'wrap' }}>
                <Box component="button" type="button" onClick={props.onSignUp} sx={{ ...btn, backgroundColor: '#fff', color: P, fontWeight: 800, px: 2.75, py: 1.6 }}>{props.primaryLabel || 'Get started'}</Box>
                <Box component="button" type="button" onClick={props.onSignIn} sx={{ ...btn, backgroundColor: 'rgba(255,255,255,0.16)', color: '#fff', border: '1px solid rgba(255,255,255,0.45)', px: 2.75, py: 1.6 }}>{props.secondaryLabel || 'Sign in'}</Box>
              </Box>
            </Box>
          </Box>
        );
      default:
        return null;
    }
  };

  return (
    <Box ref={rootRef} data-landing-look={`${fam.id}/${lay.id}/${pal.id}`} sx={{
      minHeight: '100%', fontFamily: font, color: ink, backgroundColor: pal.page, position: 'relative', overflowX: 'hidden',
      backgroundImage: `radial-gradient(700px 380px at 90% -10%, ${glows[0]} 0%, transparent 70%), radial-gradient(600px 360px at -5% 40%, ${glows[1]} 0%, transparent 70%), radial-gradient(700px 500px at 50% 100%, ${glows[2]}, transparent 65%)`,
    }}>
      {order.map((part, i) => renderPart(part, i))}
      <Box component="footer" sx={{ ...wrap, pb: 4 }}>
        <Box sx={{ borderTop: '1px solid rgba(15,23,42,0.08)', pt: 2.5, display: 'flex', justifyContent: 'space-between', gap: 1.5, flexWrap: 'wrap' }}>
          <Typography sx={{ fontSize: '0.78rem', color: muted, fontFamily: font }}>{props.copyright || `© ${new Date().getFullYear()} ${appName}`}</Typography>
          <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
            {['Privacy', 'Terms', ...badges.map(b => b.name)].map(l => <Typography key={l} sx={{ fontSize: '0.78rem', color: muted, fontFamily: font }}>{l}</Typography>)}
          </Box>
        </Box>
      </Box>
    </Box>
  );
};

export default LandingLook;
