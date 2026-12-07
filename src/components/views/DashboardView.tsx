import React, { useEffect, useMemo, useState } from 'react';
import {
  Briefcase,
  Stars as Sparkles,
  GraphUpArrow as TrendingUp,
  ListUl as List,
  Calendar3 as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  Envelope as Mail,
  Whatsapp as MessageCircle,
  Telephone as Phone,
  CameraVideo,
  Globe,
  Instagram,
  Tiktok,
  Facebook,
  Linkedin,
  People as Users,
  Send,
  Flag,
  ArrowRight,
  CheckLg as Check,
  Plus,
  Pencil,
  ArrowsAngleExpand as Maximize2,
  ArrowsAngleContract as Minimize2,
  XLg as X,
  ArrowLeftRight,
} from 'react-bootstrap-icons';
import { AppData, Comunicacion, GlobalFilters, Hito, Proyecto } from '../../types';
import {
  deriveProjectTemperature,
  extractProjectKey,
  formatCLP,
  formatDateDisplay,
  formatShortCLP,
  isApprovedComunicacion,
  matchesCommonFilters,
  normalizeRespName,
  parseLocalDate,
} from '../../services/api';
import { IconActionBtn, ModalShell, SemanticCard, StatusDotBadge } from '../ui/CardPrimitives';
import { ModalAuditMenuButton } from '../ui/AuditPopover';

interface DashboardViewProps {
  data: AppData;
  filters: GlobalFilters;
  canViewFinanzas?: boolean;
  onEditProyecto: (proyectoId: string) => void;
  onEditHito: (hito: Hito) => void;
  onCreateHito: () => void;
  onEditComunicacion: (com: Comunicacion) => void;
  onOpenEmail: (cliente?: string, proyectoId?: string) => void;
  onOpenWhatsApp: (cliente?: string, proyectoId?: string) => void;
}

const OUTSIDE_STAGES = [
  { num: 1, short: 'Know', full: 'Conocer' },
  { num: 2, short: 'Design', full: 'Diseñar' },
  { num: 3, short: 'Activate', full: 'Activar' },
  { num: 4, short: 'Operate', full: 'Operar' },
  { num: 5, short: 'Measure', full: 'Medir' },
];

type EngagementViewMode = 'generados' | 'recibidos' | 'totales';
type EngagementGroup = 'social' | 'tradicional';

const ENGAGEMENT_CHANNELS: Array<{
  key: string;
  name: string;
  shortName: string;
  group: EngagementGroup;
  angleDeg: number;
  icon: React.ComponentType<{ className?: string; x?: number; y?: number; width?: number; height?: number }>;
  matcher: (c: Comunicacion) => boolean;
}> = [
  // Redes Sociales (Left hemisphere: 90° to 270°, 5 segments of 36°)
  {
    key: 'web',
    name: 'Web',
    shortName: 'Web',
    group: 'social',
    angleDeg: 252,
    icon: Globe,
    matcher: (c) => c.canal.toLowerCase().includes('web'),
  },
  {
    key: 'instagram',
    name: 'Instagram',
    shortName: 'Instagram',
    group: 'social',
    angleDeg: 216,
    icon: Instagram,
    matcher: (c) => c.canal.toLowerCase().includes('instagram'),
  },
  {
    key: 'tiktok',
    name: 'TikTok',
    shortName: 'TikTok',
    group: 'social',
    angleDeg: 180,
    icon: Tiktok,
    matcher: (c) => {
      const low = c.canal.toLowerCase();
      return low.includes('tiktok') || low.includes('tik tok');
    },
  },
  {
    key: 'facebook',
    name: 'Facebook',
    shortName: 'Facebook',
    group: 'social',
    angleDeg: 144,
    icon: Facebook,
    matcher: (c) => c.canal.toLowerCase().includes('facebook'),
  },
  {
    key: 'linkedin',
    name: 'LinkedIn',
    shortName: 'LinkedIn',
    group: 'social',
    angleDeg: 108,
    icon: Linkedin,
    matcher: (c) => c.canal.toLowerCase().includes('linkedin'),
  },
  // Canales Tradicionales (Right hemisphere: -90° to 90°, 5 segments of 36°)
  {
    key: 'whatsapp',
    name: 'WhatsApp',
    shortName: 'WhatsApp',
    group: 'tradicional',
    angleDeg: -72,
    icon: MessageCircle,
    matcher: (c) => c.canal.toLowerCase().includes('whatsapp'),
  },
  {
    key: 'telefono',
    name: 'Teléfono',
    shortName: 'Teléfono',
    group: 'tradicional',
    angleDeg: -36,
    icon: Phone,
    matcher: (c) => c.canal.toLowerCase().includes('tel'),
  },
  {
    key: 'mail',
    name: 'Mail',
    shortName: 'Mail',
    group: 'tradicional',
    angleDeg: 0,
    icon: Mail,
    matcher: (c) => {
      const low = c.canal.toLowerCase();
      return low.includes('mail') || low.includes('correo');
    },
  },
  {
    key: 'videollamada',
    name: 'Videollamada',
    shortName: 'Video',
    group: 'tradicional',
    angleDeg: 36,
    icon: CameraVideo,
    matcher: (c) => c.canal.toLowerCase().includes('video'),
  },
  {
    key: 'reunion',
    name: 'Reunión Presencial',
    shortName: 'Reunión',
    group: 'tradicional',
    angleDeg: 72,
    icon: Users,
    matcher: (c) => {
      const low = c.canal.toLowerCase();
      return low.includes('reuni') || low.includes('workshop');
    },
  },
];

function resolveComSentido(c: Comunicacion): 'generado' | 'recibido' {
  if (c.sentido === 'recibido' || c.sentido === 'generado') return c.sentido;
  const canalLow = (c.canal || '').toLowerCase();
  const resLow = (c.resumen || '').toLowerCase();
  if (
    canalLow.includes('web') ||
    canalLow.includes('instagram') ||
    canalLow.includes('tiktok') ||
    canalLow.includes('tik tok') ||
    canalLow.includes('facebook') ||
    resLow.includes('recib') ||
    resLow.includes('entrante') ||
    resLow.includes('consulta')
  ) {
    return 'recibido';
  }
  return 'generado';
}

function describeSvgArc(cx: number, cy: number, r: number, startDeg: number, endDeg: number): string {
  const rad1 = (startDeg * Math.PI) / 180;
  const rad2 = (endDeg * Math.PI) / 180;
  const x1 = cx + r * Math.cos(rad1);
  const y1 = cy + r * Math.sin(rad1);
  const x2 = cx + r * Math.cos(rad2);
  const y2 = cy + r * Math.sin(rad2);
  const largeArc = Math.abs(endDeg - startDeg) > 180 ? 1 : 0;
  return `M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${r} ${r} 0 ${largeArc} 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}

function describePolarRingSegment(
  cx: number,
  cy: number,
  rInner: number,
  rOuter: number,
  startDeg: number,
  endDeg: number
): string {
  const rad1 = (startDeg * Math.PI) / 180;
  const rad2 = (endDeg * Math.PI) / 180;
  const x1Out = cx + rOuter * Math.cos(rad1);
  const y1Out = cy + rOuter * Math.sin(rad1);
  const x2Out = cx + rOuter * Math.cos(rad2);
  const y2Out = cy + rOuter * Math.sin(rad2);
  const x2In = cx + rInner * Math.cos(rad2);
  const y2In = cy + rInner * Math.sin(rad2);
  const x1In = cx + rInner * Math.cos(rad1);
  const y1In = cy + rInner * Math.sin(rad1);
  const largeArc = Math.abs(endDeg - startDeg) > 180 ? 1 : 0;
  return [
    `M ${x1Out.toFixed(2)} ${y1Out.toFixed(2)}`,
    `A ${rOuter} ${rOuter} 0 ${largeArc} 1 ${x2Out.toFixed(2)} ${y2Out.toFixed(2)}`,
    `L ${x2In.toFixed(2)} ${y2In.toFixed(2)}`,
    `A ${rInner} ${rInner} 0 ${largeArc} 0 ${x1In.toFixed(2)} ${y1In.toFixed(2)}`,
    'Z',
  ].join(' ');
}

const DONUT_COLORS = [
  '#4f46e5', // Indigo
  '#7e6bc4', // Lila
  '#0284c7', // Sky
  '#059669', // Esmeralda
  '#d97706', // Ámbar
  '#64748b', // Pizarra
];

function getStageNum(etapa: string): number {
  const s = String(etapa || '').toLowerCase();
  if (s.includes('5') || s.includes('medir') || s.includes('measure')) return 5;
  if (s.includes('4') || s.includes('operat')) return 4;
  if (s.includes('3') || s.includes('activ')) return 3;
  if (s.includes('2') || s.includes('diseñ') || s.includes('design')) return 2;
  return 1;
}

function getPipelineBucket(p: Proyecto): 'lead' | 'open_deal' | 'won' {
  const s = String(p.estado || '').toLowerCase();
  if (s.includes('cerr') || s.includes('ganad')) return 'won';
  if (s.includes('lead') || s.includes('descubr')) return 'lead';
  return 'open_deal';
}

function getTemperature(p: Proyecto): 'hot' | 'warm' | 'cold' {
  return deriveProjectTemperature(p.estado, p.prioridad, p.temperatura);
}

function buildRibbonPath(
  yaTop: number,
  yaBot: number,
  ybTop: number,
  ybBot: number,
  ycTop: number,
  ycBot: number
): string {
  const x0 = 0;
  const x1 = 270;
  const x2 = 540;
  const x3 = 800;
  const c1 = (x0 + x1) / 2;
  const c2 = (x1 + x2) / 2;
  return `
    M ${x0} ${yaTop}
    C ${c1} ${yaTop}, ${c1} ${ybTop}, ${x1} ${ybTop}
    C ${c2} ${ybTop}, ${c2} ${ycTop}, ${x2} ${ycTop}
    L ${x3} ${ycTop}
    L ${x3} ${ycBot}
    L ${x2} ${ycBot}
    C ${c2} ${ycBot}, ${c2} ${ybBot}, ${x1} ${ybBot}
    C ${c1} ${ybBot}, ${c1} ${yaBot}, ${x0} ${yaBot}
    Z
  `;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  data,
  filters,
  canViewFinanzas = true,
  onEditProyecto,
  onEditHito,
  onCreateHito,
  onEditComunicacion,
  onOpenEmail,
  onOpenWhatsApp,
}) => {
  const [followUpView, setFollowUpView] = useState<'list' | 'calendar'>('list');
  const [followUpHorizon, setFollowUpHorizon] = useState<7 | 15>(15);
  const [calYear, setCalYear] = useState(2026);
  const [calMonth, setCalMonth] = useState(11); // Dec 2026 (0-indexed)
  const [selectedCalDate, setSelectedCalDate] = useState('2026-12-04');

  const [salesDimension, setSalesDimension] = useState<'servicio' | 'etapa' | 'responsable'>('servicio');
  const [selectedDonutIdx, setSelectedDonutIdx] = useState<number | null>(null);
  const [engagementView, setEngagementView] = useState<EngagementViewMode>('totales');
  const [activeEngChannelKey, setActiveEngChannelKey] = useState<string | null>(null);
  const [activeSectionIdx, setActiveSectionIdx] = useState(0);

  const [detailFollowUp, setDetailFollowUp] = useState<{
    id: string;
    cliente: string;
    proyecto: string;
    date: string;
    dayLabel?: string;
    motivo: string;
    channel: 'mail' | 'whatsapp' | 'telefono' | 'reunion';
    sourceType: 'hito' | 'comunicacion';
    rawHito?: Hito;
    rawCom?: Comunicacion;
  } | null>(null);

  const [detailActivity, setDetailActivity] = useState<Comunicacion | null>(null);
  const [expandedPanel, setExpandedPanel] = useState<'followup' | 'activity' | 'engagement' | 'pipeline' | null>(null);
  const [pipelineFlipped, setPipelineFlipped] = useState(false);
  const [pipelineStageFilter, setPipelineStageFilter] = useState<'all' | 'lead' | 'open_deal' | 'won'>('all');
  const expandBackdropDownRef = React.useRef(false);

  useEffect(() => {
    if (!expandedPanel) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !detailFollowUp && !detailActivity) {
        setExpandedPanel(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [expandedPanel, detailFollowUp, detailActivity]);

  const filteredProyectos = useMemo(
    () =>
      data.proyectos.filter((p) =>
        matchesCommonFilters(
          p as unknown as Record<string, unknown>,
          filters,
          data.proyectos,
          `${p.id} ${p.cliente} ${p.iniciativa} ${p.linea} ${p.responsable} ${p.proximoPaso}`
        )
      ),
    [data.proyectos, filters]
  );

  const filteredComs = useMemo(
    () =>
      data.comunicaciones.filter(
        (m) =>
          isApprovedComunicacion(m) &&
          matchesCommonFilters(
            m as unknown as Record<string, unknown>,
            filters,
            data.proyectos,
            `${m.id} ${m.cliente} ${m.proyecto} ${m.canal} ${m.resumen} ${m.proximaAccion}`
          )
      ),
    [data.comunicaciones, data.proyectos, filters]
  );

  const filteredHitos = useMemo(
    () =>
      data.calendario.filter((h) =>
        matchesCommonFilters(
          h as unknown as Record<string, unknown>,
          filters,
          data.proyectos,
          `${h.id} ${h.cliente} ${h.proyecto} ${h.titulo} ${h.tipoEvento} ${h.notas}`
        )
      ),
    [data.calendario, data.proyectos, filters]
  );

  // 1. KPIs + Pipeline Calculations
  const pipelineMetrics = useMemo(() => {
    const projectWeight = (p: Proyecto) => (canViewFinanzas ? p.honorarios : 1);
    const openDeals = filteredProyectos.filter((p) => getPipelineBucket(p) === 'open_deal');
    const leads = filteredProyectos.filter((p) => getPipelineBucket(p) === 'lead');
    const wonDeals = filteredProyectos.filter((p) => getPipelineBucket(p) === 'won');

    const openVal = openDeals.reduce((a, b) => a + projectWeight(b), 0);
    const leadVal = leads.reduce((a, b) => a + projectWeight(b), 0);
    const wonVal = wonDeals.reduce((a, b) => a + projectWeight(b), 0);

    const stage1Total = leadVal + openVal + wonVal;
    const stage2Total = openVal + wonVal;
    const stage3Total = wonVal;

    const hotVal = filteredProyectos
      .filter((p) => getTemperature(p) === 'hot')
      .reduce((a, b) => a + projectWeight(b), 0);
    const warmVal = filteredProyectos
      .filter((p) => getTemperature(p) === 'warm')
      .reduce((a, b) => a + projectWeight(b), 0);
    const coldVal = filteredProyectos
      .filter((p) => getTemperature(p) === 'cold')
      .reduce((a, b) => a + projectWeight(b), 0);

    const safeTotal = Math.max(stage1Total, 1);
    const pctHot = Math.round((hotVal / safeTotal) * 100);
    const pctWarm = Math.round((warmVal / safeTotal) * 100);
    const pctCold = Math.max(0, 100 - pctHot - pctWarm);

    const maxH = 186;
    const startY = 17;
    const totalH1 = stage1Total > 0 ? maxH : 36;

    const h1Hot = Math.max(stage1Total > 0 ? (pctHot / 100) * totalH1 : 12, hotVal > 0 ? 34 : 12);
    const h1Warm = Math.max(stage1Total > 0 ? (pctWarm / 100) * totalH1 : 12, warmVal > 0 ? 34 : 12);
    const h1Cold = Math.max(stage1Total > 0 ? (pctCold / 100) * totalH1 : 12, coldVal > 0 ? 34 : 12);

    const s2HotVal =
      openDeals.filter((d) => getTemperature(d) === 'hot').reduce((a, b) => a + projectWeight(b), 0) +
      wonDeals.filter((d) => getTemperature(d) === 'hot').reduce((a, b) => a + projectWeight(b), 0);
    const s2WarmVal =
      openDeals.filter((d) => getTemperature(d) === 'warm').reduce((a, b) => a + projectWeight(b), 0) +
      wonDeals.filter((d) => getTemperature(d) === 'warm').reduce((a, b) => a + projectWeight(b), 0);
    const s2ColdVal = Math.max(0, stage2Total - s2HotVal - s2WarmVal);

    const s2HotPct = stage2Total > 0 ? Math.round((s2HotVal / stage2Total) * 100) : 0;
    const s2WarmPct = stage2Total > 0 ? Math.round((s2WarmVal / stage2Total) * 100) : 0;
    const s2ColdPct = stage2Total > 0 ? Math.max(0, 100 - s2HotPct - s2WarmPct) : 0;

    const ratio2 = stage1Total > 0 ? Math.max(0.36, stage2Total / stage1Total) : 0.36;
    const s2Height = totalH1 * ratio2;
    const h2Hot = Math.max(s2HotVal > 0 ? 24 : 8, (s2HotPct / 100) * s2Height);
    const h2Warm = Math.max(s2WarmVal > 0 ? 22 : 8, (s2WarmPct / 100) * s2Height);
    const h2Cold = Math.max(s2ColdVal > 0 ? 18 : 8, (s2ColdPct / 100) * s2Height);

    const ratio3 = stage1Total > 0 ? Math.max(0.18, stage3Total / stage1Total) : 0.18;
    const h3Hot = Math.max(22, totalH1 * ratio3 * 0.82);
    const h3Warm = Math.max(8, totalH1 * ratio3 * 0.18);
    const h3Cold = 2;

    const y0HotTop = startY;
    const y0HotBot = y0HotTop + h1Hot;
    const y0WarmTop = y0HotBot;
    const y0WarmBot = y0WarmTop + h1Warm;
    const y0ColdTop = y0WarmBot;
    const y0ColdBot = y0ColdTop + h1Cold;

    const sumH2 = h2Hot + h2Warm + h2Cold;
    const y1HotTop = 110 - sumH2 / 2;
    const y1HotBot = y1HotTop + h2Hot;
    const y1WarmTop = y1HotBot;
    const y1WarmBot = y1WarmTop + h2Warm;
    const y1ColdTop = y1WarmBot;
    const y1ColdBot = y1ColdTop + h2Cold;

    const sumH3 = h3Hot + h3Warm + h3Cold;
    const y2HotTop = 110 - sumH3 / 2;
    const y2HotBot = y2HotTop + h3Hot;
    const y2WarmTop = y2HotBot;
    const y2WarmBot = y2WarmTop + h3Warm;
    const y2ColdTop = y2WarmBot;
    const y2ColdBot = y2ColdTop + h3Cold;

    const toPctTop = (mid: number) => `${Math.min(88, Math.max(10, (mid / 220) * 100))}%`;

    return {
      openDeals,
      leads,
      wonDeals,
      openVal,
      leadVal,
      wonVal,
      avgOpen: openDeals.length ? openVal / openDeals.length : 0,
      convEst: filteredProyectos.length
        ? Math.round(((openDeals.length + wonDeals.length) / filteredProyectos.length) * 100)
        : 0,
      stage1Total,
      stage2Total,
      stage3Total,
      conv1to2: stage1Total > 0 ? Math.round((stage2Total / stage1Total) * 100) : 0,
      conv2to3: stage2Total > 0 ? Math.round((stage3Total / stage2Total) * 100) : 0,
      hotVal,
      warmVal,
      coldVal,
      pctHot,
      pctWarm,
      pctCold,
      s2HotPct,
      s2WarmPct,
      s2ColdPct,
      pathHot: buildRibbonPath(y0HotTop, y0HotBot, y1HotTop, y1HotBot, y2HotTop, y2HotBot),
      pathWarm: buildRibbonPath(y0WarmTop, y0WarmBot, y1WarmTop, y1WarmBot, y2WarmTop, y2WarmBot),
      pathCold: buildRibbonPath(y0ColdTop, y0ColdBot, y1ColdTop, y1ColdBot, y2ColdTop, y2ColdBot),
      topB1Hot: toPctTop((y0HotTop + y0HotBot) / 2),
      topB1Warm: toPctTop((y0WarmTop + y0WarmBot) / 2),
      topB1Cold: toPctTop((y0ColdTop + y0ColdBot) / 2),
      topB2Hot: toPctTop((y1HotTop + y1HotBot) / 2),
      topB2Warm: toPctTop((y1WarmTop + y1WarmBot) / 2),
      topB2Cold: toPctTop((y1ColdTop + y1ColdBot) / 2),
      topB3Win: toPctTop((y2HotTop + y2ColdBot) / 2),
    };
  }, [filteredProyectos, canViewFinanzas]);

  const pipelineRows = useMemo(() => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    return filteredProyectos
      .map((p) => {
        const bucket = getPipelineBucket(p);
        const stageLabel =
          bucket === 'lead'
            ? 'Leads Calificados'
            : bucket === 'open_deal'
            ? 'Propuesta'
            : 'Cierre';
        const stageOrder = bucket === 'lead' ? 1 : bucket === 'open_deal' ? 2 : 3;
        const temp = getTemperature(p);
        const tempLabel = temp === 'hot' ? 'Hot' : temp === 'warm' ? 'Warm' : 'Exploración';

        const pIdLow = p.id.trim().toLowerCase();
        const pIniLow = p.iniciativa.trim().toLowerCase();
        const pCliLow = p.cliente.trim().toLowerCase();

        const approvedComs = data.comunicaciones.filter(isApprovedComunicacion);
        const directComs = approvedComs.filter((c) => {
          const comProjKey = extractProjectKey(c.proyecto).toLowerCase();
          const comProjLow = String(c.proyecto || '').trim().toLowerCase();
          return (
            (pIdLow && (comProjKey === pIdLow || comProjLow.includes(pIdLow))) ||
            (pIniLow.length > 2 && comProjLow.includes(pIniLow))
          );
        });

        const matchingComs =
          directComs.length > 0
            ? directComs
            : approvedComs.filter(
                (c) => c.cliente.trim().toLowerCase() === pCliLow && !String(c.proyecto || '').trim()
              );

        let daysSinceCom: number | null = null;
        let lastComDate = '';
        if (matchingComs.length > 0) {
          let bestDays = Infinity;
          let bestDate = '';
          matchingComs.forEach((c) => {
            const d = parseLocalDate(c.fecha);
            if (!d) return;
            const diff = Math.max(0, Math.round((today.getTime() - d.getTime()) / 86400000));
            if (diff < bestDays) {
              bestDays = diff;
              bestDate = c.fecha;
            }
          });
          if (Number.isFinite(bestDays)) {
            daysSinceCom = bestDays;
            lastComDate = bestDate;
          }
        }

        return {
          proyecto: p,
          bucket,
          stageLabel,
          stageOrder,
          temp,
          tempLabel,
          daysSinceCom,
          lastComDate,
        };
      })
      .sort((a, b) => a.stageOrder - b.stageOrder || b.proyecto.honorarios - a.proyecto.honorarios);
  }, [filteredProyectos, data.comunicaciones]);

  const visiblePipelineRows = useMemo(
    () =>
      pipelineStageFilter === 'all'
        ? pipelineRows
        : pipelineRows.filter((row) => row.bucket === pipelineStageFilter),
    [pipelineRows, pipelineStageFilter]
  );

  // 2. Follow Ups from Hitos + Comunicaciones Próxima Acción (upcoming only)
  const followUpItems = useMemo(() => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const list: Array<{
      id: string;
      cliente: string;
      proyecto: string;
      date: string;
      dayLabel: string;
      daysOut: number;
      urgent: boolean;
      motivo: string;
      channel: 'mail' | 'whatsapp' | 'telefono' | 'reunion';
      sourceType: 'hito' | 'comunicacion';
      rawHito?: Hito;
      rawCom?: Comunicacion;
    }> = [];

    const seenIds = new Map<string, number>();
    const makeUniqueId = (rawId: string) => {
      const base = rawId || 'FU-ITEM';
      const count = seenIds.get(base) ?? 0;
      seenIds.set(base, count + 1);
      return count === 0 ? base : `${base}#${count}`;
    };

    filteredHitos
      .filter((h) => !['realizado', 'rechazado'].includes(h.estado.toLowerCase()))
      .forEach((h, idx) => {
        const d = parseLocalDate(h.fecha);
        if (!d) return;
        const diff = Math.round((d.getTime() - today.getTime()) / 86400000);
        const ch = h.channel === 'mail' ? 'mail' : h.channel === 'whatsapp' ? 'whatsapp' : 'reunion';
        list.push({
          id: makeUniqueId(h.id || `HITO-${idx}`),
          cliente: h.cliente,
          proyecto: h.proyecto,
          date: h.fecha,
          dayLabel: `${formatDateDisplay(h.fecha)} · ${h.bloque || '10:00'}`,
          daysOut: diff,
          urgent: diff >= 0 && diff <= 4,
          motivo: h.titulo,
          channel: ch,
          sourceType: 'hito',
          rawHito: h,
        });
      });

    filteredComs
      .filter((c) => c.proximaAccion && c.fechaLimite)
      .forEach((c, idx) => {
        const d = parseLocalDate(c.fechaLimite);
        if (!d) return;
        const diff = Math.round((d.getTime() - today.getTime()) / 86400000);
        const low = c.canal.toLowerCase();
        const ch = low.includes('whatsapp')
          ? 'whatsapp'
          : low.includes('tel')
          ? 'telefono'
          : low.includes('reuni') || low.includes('workshop')
          ? 'reunion'
          : 'mail';
        list.push({
          id: makeUniqueId(`FU-${c.id || `COM-${idx}`}`),
          cliente: c.cliente,
          proyecto: c.proyecto,
          date: c.fechaLimite,
          dayLabel: `${formatDateDisplay(c.fechaLimite)} · Compromiso`,
          daysOut: diff,
          urgent: diff >= 0 && diff <= 3,
          motivo: c.proximaAccion,
          channel: ch,
          sourceType: 'comunicacion',
          rawCom: c,
        });
      });

    return list
      .filter((item) => item.daysOut >= 0 && item.daysOut <= followUpHorizon)
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [filteredHitos, filteredComs, followUpHorizon]);

  // 3. Activity Feed (Strictly last 7 days)
  const activityStats = useMemo(() => {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const recentComs = filteredComs.filter((c) => {
      const d = parseLocalDate(c.fecha);
      if (!d) return false;
      const diffDays = Math.round((today.getTime() - d.getTime()) / 86400000);
      return diffDays >= -1 && diffDays <= 7;
    });
    const sorted = [...recentComs].sort((a, b) => b.fecha.localeCompare(a.fecha));
    let reunions = 0;
    let emails = 0;
    let comms = 0;
    sorted.forEach((c) => {
      const low = c.canal.toLowerCase();
      if (low.includes('reuni') || low.includes('workshop') || low.includes('video')) reunions++;
      else if (low.includes('mail')) emails++;
      else comms++;
    });
    return { items: sorted, reunions, emails, comms };
  }, [filteredComs]);

  // 4. Sales Donut Breakdown
  const salesBreakdown = useMemo(() => {
    const projectWeight = (p: Proyecto) => (canViewFinanzas ? p.honorarios : 1);
    const totalAll = filteredProyectos.reduce((a, b) => a + projectWeight(b), 0);
    const groups: Record<string, { label: string; amount: number; count: number }> = {};

    filteredProyectos.forEach((p) => {
      let key = p.linea || 'Sin servicio';
      if (salesDimension === 'etapa') key = p.etapa || 'Sin etapa';
      if (salesDimension === 'responsable') key = normalizeRespName(p.responsable) || 'Sin asignar';
      if (!groups[key]) groups[key] = { label: key, amount: 0, count: 0 };
      groups[key].amount += projectWeight(p);
      groups[key].count += 1;
    });

    const sorted = Object.values(groups).sort((a, b) => b.amount - a.amount);
    let accPct = 0;
    const rows = sorted.map((item, idx) => {
      const pct =
        idx === sorted.length - 1
          ? Math.max(0, 100 - accPct)
          : totalAll > 0
          ? Math.round((item.amount / totalAll) * 100)
          : 0;
      if (idx < sorted.length - 1) accPct += pct;
      return {
        ...item,
        pct,
        color: DONUT_COLORS[idx % DONUT_COLORS.length],
      };
    });

    return { totalAll, rows };
  }, [filteredProyectos, salesDimension, canViewFinanzas]);

  // 5. Engagement & Contact Health (Unified 10-channel radial graph)
  const engagementStats = useMemo(() => {
    const now = new Date();
    const refDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    const viewComs =
      engagementView === 'totales'
        ? filteredComs
        : filteredComs.filter((c) =>
            engagementView === 'generados'
              ? resolveComSentido(c) === 'generado'
              : resolveComSentido(c) === 'recibido'
          );

    const channels = ENGAGEMENT_CHANNELS.map((def) => {
      const allMatched = filteredComs.filter(def.matcher);
      const generadosCount = allMatched.filter((c) => resolveComSentido(c) === 'generado').length;
      const recibidosCount = allMatched.filter((c) => resolveComSentido(c) === 'recibido').length;
      const matched = viewComs.filter(def.matcher);

      let daysSince: number | null = null;
      let lastDate = '';
      if (matched.length > 0) {
        let bestDays = Infinity;
        let bestDate = '';
        matched.forEach((m) => {
          const d = parseLocalDate(m.fecha);
          const diff = d ? Math.max(0, Math.round((refDate.getTime() - d.getTime()) / 86400000)) : 3;
          if (diff < bestDays) {
            bestDays = diff;
            bestDate = m.fecha;
          }
        });
        daysSince = Number.isFinite(bestDays) ? bestDays : 3;
        lastDate = bestDate;
      }

      return {
        ...def,
        count: matched.length,
        generadosCount,
        recibidosCount,
        totalesCount: allMatched.length,
        daysSince,
        lastDate,
      };
    });

    const total = channels.reduce((acc, ch) => acc + ch.count, 0);
    const socialTotal = channels
      .filter((ch) => ch.group === 'social')
      .reduce((acc, ch) => acc + ch.count, 0);
    const tradicionalTotal = channels
      .filter((ch) => ch.group === 'tradicional')
      .reduce((acc, ch) => acc + ch.count, 0);

    const maxCount = Math.max(...channels.map((ch) => ch.count), 1);
    const activeDays = channels
      .map((ch) => ch.daysSince)
      .filter((d): d is number => d !== null);
    const maxDays = activeDays.length > 0 ? Math.max(...activeDays) : 0;
    const minDays = activeDays.length > 0 ? Math.min(...activeDays) : 0;
    const scaleMaxDays = Math.max(12, maxDays);
    const alertChannelsCount = activeDays.filter((d) => d > 6).length;
    const topCh = channels.reduce(
      (prev, curr) => (curr.count > prev.count ? curr : prev),
      channels[0]
    );

    return {
      channels,
      total,
      socialTotal,
      tradicionalTotal,
      maxCount,
      maxDays,
      minDays,
      scaleMaxDays,
      alertChannelsCount,
      topCh,
    };
  }, [filteredComs, engagementView]);

  // 6. Framework Progress
  const frameworkProgress = useMemo(() => {
    if (filteredProyectos.length === 0) {
      return {
        avgPercent: 0,
        activeStageNum: 1,
        focusProyecto: null as Proyecto | null,
      };
    }
    const avgStage =
      filteredProyectos.reduce((acc, p) => acc + getStageNum(p.etapa), 0) / filteredProyectos.length;
    const activeStageNum = Math.min(5, Math.max(1, Math.round(avgStage)));
    const avgPercent = Math.min(
      100,
      Math.max(
        0,
        Math.round(filteredProyectos.reduce((acc, p) => acc + p.avance, 0) / filteredProyectos.length)
      )
    );
    const focusProyecto = [...filteredProyectos].sort((a, b) => b.honorarios - a.honorarios)[0] || null;
    return {
      avgPercent,
      activeStageNum,
      focusProyecto,
    };
  }, [filteredProyectos]);

  // Section Navigator Scroll Sync
  const sectionIds = [
    'dash-sec-pipeline',
    'dash-sec-followup',
    'dash-sec-activity',
    'dash-sec-sales',
    'dash-sec-engagement',
    'dash-sec-progress',
  ];

  useEffect(() => {
    const onScroll = () => {
      const viewMid = window.innerHeight * 0.35;
      let bestIdx = 0;
      let bestDist = Infinity;
      sectionIds.forEach((id, idx) => {
        const el = document.getElementById(id);
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const dist = Math.abs(rect.top - viewMid);
        if (dist < bestDist) {
          bestDist = dist;
          bestIdx = idx;
        }
      });
      setActiveSectionIdx(bestIdx);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const navigateSection = (delta: number) => {
    const nextIdx = Math.max(0, Math.min(sectionIds.length - 1, activeSectionIdx + delta));
    setActiveSectionIdx(nextIdx);
    const el = document.getElementById(sectionIds[nextIdx]);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  // Calendar grid helper
  const monthNames = [
    'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
    'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
  ];
  const firstDayOfMonth = new Date(calYear, calMonth, 1);
  let startWeekday = firstDayOfMonth.getDay() - 1;
  if (startWeekday < 0) startWeekday = 6;
  const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
  const followUpDateSet = new Set(followUpItems.map((f) => f.date));
  const selectedDayEvents = followUpItems.filter((f) => f.date === selectedCalDate);

  const changeCalMonth = (delta: number) => {
    let m = calMonth + delta;
    let y = calYear;
    if (m > 11) {
      m = 0;
      y++;
    } else if (m < 0) {
      m = 11;
      y--;
    }
    setCalMonth(m);
    setCalYear(y);
  };

  const selectedDonutRow =
    selectedDonutIdx !== null && salesBreakdown.rows[selectedDonutIdx]
      ? salesBreakdown.rows[selectedDonutIdx]
      : null;

  const radius = 60;
  const circumference = 2 * Math.PI * radius;
  const nonZeroDonutSegments = salesBreakdown.rows.filter((r) => r.amount > 0).length;
  let cumulativeFraction = 0;

  return (
    <div className="space-y-4 sm:space-y-5 pb-8">
      {/* SECTION 1 & 2: TOP GRID (KPIs + PIPELINE | FOLLOW UP) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5 items-stretch">
        {/* LEFT 8/12: 3 KPIs + PIPELINE SANKEY */}
        <section id="dash-sec-pipeline" className="lg:col-span-8 flex flex-col gap-4 scroll-mt-28">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            {/* KPI 1: Open Deals */}
            <SemanticCard accent="indigo" className="p-4 flex flex-col justify-between">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-secondary)] truncate">
                    Open Deals
                  </span>
                  <div className="mt-1 text-xl sm:text-2xl font-extrabold tracking-tight text-[var(--ink-primary)] tabular-nums truncate">
                    {canViewFinanzas
                      ? formatShortCLP(pipelineMetrics.openVal)
                      : `${pipelineMetrics.openDeals.length} prop.`}
                  </div>
                </div>
                <div className="w-9 h-9 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-indigo-600 dark:text-[#BFB2EA] flex items-center justify-center shrink-0">
                  <Briefcase className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-3 pt-2.5 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2 text-[11px]">
                <span className="font-semibold text-indigo-600 dark:text-[#BFB2EA] tabular-nums">
                  {pipelineMetrics.openDeals.length} deal{pipelineMetrics.openDeals.length === 1 ? '' : 's'}
                </span>
                <span className="text-[var(--ink-muted)] font-medium truncate tabular-nums">
                  {canViewFinanzas
                    ? `Prom. ${formatShortCLP(pipelineMetrics.avgOpen)}`
                    : `Avance ${pipelineMetrics.convEst}%`}
                </span>
              </div>
            </SemanticCard>

            {/* KPI 2: Leads Activos */}
            <SemanticCard accent="sky" className="p-4 flex flex-col justify-between">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-secondary)] truncate">
                    Leads Activos
                  </span>
                  <div className="mt-1 text-xl sm:text-2xl font-extrabold tracking-tight text-[var(--ink-primary)] tabular-nums truncate">
                    {canViewFinanzas
                      ? formatShortCLP(pipelineMetrics.leadVal)
                      : `${pipelineMetrics.leads.length} lead${pipelineMetrics.leads.length === 1 ? '' : 's'}`}
                  </div>
                </div>
                <div className="w-9 h-9 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                  <Sparkles className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-3 pt-2.5 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2 text-[11px]">
                <span className="font-semibold text-sky-600 dark:text-sky-400 tabular-nums">
                  {pipelineMetrics.leads.length} lead{pipelineMetrics.leads.length === 1 ? '' : 's'}
                </span>
                <span className="text-[var(--ink-muted)] font-medium truncate tabular-nums">
                  Avance {pipelineMetrics.convEst}%
                </span>
              </div>
            </SemanticCard>

            {/* KPI 3: Revenue */}
            <SemanticCard accent="emerald" className="p-4 flex flex-col justify-between">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-secondary)] truncate">
                    {canViewFinanzas ? 'Revenue Cerrado' : 'Proyectos Cerrados'}
                  </span>
                  <div className="mt-1 text-xl sm:text-2xl font-extrabold tracking-tight text-[var(--ink-primary)] tabular-nums truncate">
                    {canViewFinanzas
                      ? formatShortCLP(pipelineMetrics.wonVal)
                      : `${pipelineMetrics.wonDeals.length} cerrado${pipelineMetrics.wonDeals.length === 1 ? '' : 's'}`}
                  </div>
                </div>
                <div className="w-9 h-9 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <TrendingUp className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-3 pt-2.5 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2 text-[11px]">
                <span className="font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                  {pipelineMetrics.conv2to3}% conv.
                </span>
                <span className="text-[var(--ink-muted)] font-medium truncate tabular-nums">
                  {pipelineMetrics.wonDeals.length} cerrado{pipelineMetrics.wonDeals.length === 1 ? '' : 's'}
                </span>
              </div>
            </SemanticCard>
          </div>

          {/* Pipeline Comercial Flip Card (Front: Sankey | Back: Listado Proyectos) */}
          <div className="flex-1 flex flex-col" style={{ perspective: '1400px' }}>
            <div
              className="relative flex-1 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{
                transformStyle: 'preserve-3d',
                transform: pipelineFlipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
              }}
            >
              {/* FRONT FACE: SANKEY FLOW */}
              <div
                aria-hidden={pipelineFlipped}
                className={`relative h-full flex flex-col ${
                  pipelineFlipped ? 'pointer-events-none' : 'pointer-events-auto'
                }`}
                style={{ backfaceVisibility: 'hidden' }}
              >
                <SemanticCard accent="indigo" className="p-4 sm:p-5 flex-1 flex flex-col relative overflow-hidden">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-sm sm:text-base font-bold text-[var(--ink-primary)] tracking-tight">
                          Pipeline Comercial &amp; Conversión
                        </h2>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[var(--bg-well)] border border-[var(--border-subtle)] text-indigo-600 dark:text-[#BFB2EA]">
                          Flujo Activo
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--ink-secondary)] mt-0.5">
                        {canViewFinanzas
                          ? 'Conversión de valor ($) desde Leads hasta Cierre Ganado'
                          : 'Conversión de proyectos desde Leads hasta Cierre Ganado'}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 text-[10px] sm:text-xs shrink-0">
                      <div className="flex items-center gap-2.5 mr-1">
                        <span className="inline-flex items-center gap-1 text-[var(--ink-secondary)]">
                          <span className="w-2 h-2 rounded-full bg-[#4f46e5]" /> Hot
                        </span>
                        <span className="inline-flex items-center gap-1 text-[var(--ink-secondary)]">
                          <span className="w-2 h-2 rounded-full bg-[#7e6bc4]" /> Warm
                        </span>
                        <span className="inline-flex items-center gap-1 text-[var(--ink-secondary)]">
                          <span className="w-2 h-2 rounded-full bg-slate-500" /> Exploración
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPipelineFlipped(true)}
                        title="Voltear tarjeta para ver listado de proyectos"
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--bg-well)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[11px] font-bold text-[var(--ink-primary)] transition cursor-pointer whitespace-nowrap"
                      >
                        <ArrowLeftRight className="w-3 h-3 text-indigo-600 dark:text-[#BFB2EA]" />
                        <span>Listado</span>
                      </button>
                      <IconActionBtn
                        icon={Maximize2}
                        title="Expandir al 50% de pantalla"
                        onClick={() => setExpandedPanel('pipeline')}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 sm:gap-3 mt-4 mb-3">
                    <button
                      type="button"
                      onClick={() => {
                        setPipelineStageFilter('lead');
                        setPipelineFlipped(true);
                      }}
                      title="Ver proyectos en Leads Calificados"
                      className="text-left bg-[var(--bg-well)] hover:border-[var(--border-strong)] rounded-xl p-2.5 sm:p-3 border border-[var(--border-subtle)] min-w-0 transition cursor-pointer"
                    >
                      <div className="text-[9px] sm:text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)] truncate">
                        1. Leads Calificados
                      </div>
                      <div className="text-sm sm:text-lg font-extrabold text-[var(--ink-primary)] mt-0.5 truncate tabular-nums">
                        {canViewFinanzas
                          ? formatShortCLP(pipelineMetrics.stage1Total)
                          : `${pipelineMetrics.stage1Total} proy.`}
                      </div>
                      <div className="text-[9px] sm:text-[11px] text-indigo-600 dark:text-[#BFB2EA] font-semibold mt-0.5 truncate">
                        {pipelineMetrics.leads.length} lead{pipelineMetrics.leads.length === 1 ? '' : 's'} · {filteredProyectos.length} total
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setPipelineStageFilter('open_deal');
                        setPipelineFlipped(true);
                      }}
                      title="Ver proyectos en Propuesta"
                      className="text-left bg-[var(--bg-well)] hover:border-[var(--border-strong)] rounded-xl p-2.5 sm:p-3 border border-[var(--border-subtle)] min-w-0 transition cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[9px] sm:text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)] truncate">
                          2. Propuesta
                        </span>
                        <span className="text-[9px] sm:text-[10px] font-bold text-indigo-600 dark:text-[#BFB2EA] bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-1.5 py-0.5 rounded tabular-nums">
                          {pipelineMetrics.conv1to2}%
                        </span>
                      </div>
                      <div className="text-sm sm:text-lg font-extrabold text-[var(--ink-primary)] mt-0.5 truncate tabular-nums">
                        {canViewFinanzas
                          ? formatShortCLP(pipelineMetrics.stage2Total)
                          : `${pipelineMetrics.stage2Total} proy.`}
                      </div>
                      <div className="text-[9px] sm:text-[11px] text-[var(--ink-secondary)] font-medium mt-0.5 truncate">
                        {pipelineMetrics.openDeals.length} en negociación/ejec.
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setPipelineStageFilter('won');
                        setPipelineFlipped(true);
                      }}
                      title="Ver proyectos en Cierre"
                      className="text-left bg-[var(--bg-well)] hover:border-[var(--border-strong)] rounded-xl p-2.5 sm:p-3 border border-[var(--border-subtle)] min-w-0 transition cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[9px] sm:text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-muted)] truncate">
                          3. Cierre
                        </span>
                        <span className="text-[9px] sm:text-[10px] font-bold text-emerald-600 dark:text-emerald-400 bg-[var(--bg-surface)] border border-[var(--border-subtle)] px-1.5 py-0.5 rounded tabular-nums">
                          {pipelineMetrics.conv2to3}%
                        </span>
                      </div>
                      <div className="text-sm sm:text-lg font-extrabold text-indigo-600 dark:text-[#BFB2EA] mt-0.5 truncate tabular-nums">
                        {canViewFinanzas
                          ? formatShortCLP(pipelineMetrics.stage3Total)
                          : `${pipelineMetrics.stage3Total} proy.`}
                      </div>
                      <div className="text-[9px] sm:text-[11px] text-[var(--ink-secondary)] font-medium mt-0.5 truncate">
                        {pipelineMetrics.wonDeals.length} ganado{pipelineMetrics.wonDeals.length === 1 ? '' : 's'}
                      </div>
                    </button>
                  </div>

                  <div className="relative w-full h-[180px] sm:h-[215px] mt-1 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] overflow-hidden select-none">
                    <svg viewBox="0 0 800 220" preserveAspectRatio="none" className="w-full h-full block">
                      <line x1="270" y1="6" x2="270" y2="214" stroke="currentColor" className="text-[var(--border-strong)]" strokeDasharray="4 4" strokeWidth="1" />
                      <line x1="540" y1="6" x2="540" y2="214" stroke="currentColor" className="text-[var(--border-strong)]" strokeDasharray="4 4" strokeWidth="1" />
                      <path className="ribbon-path" fill="#64748b" fillOpacity="0.38" d={pipelineMetrics.pathCold} />
                      <path className="ribbon-path" fill="#7e6bc4" fillOpacity="0.68" d={pipelineMetrics.pathWarm} />
                      <path className="ribbon-path" fill="#4f46e5" fillOpacity="0.88" d={pipelineMetrics.pathHot} />
                    </svg>

                    <div className="absolute inset-0 pointer-events-none">
                      <div
                        style={{ top: pipelineMetrics.topB1Hot, transform: 'translateY(-50%)' }}
                        className="absolute left-2 sm:left-3 px-2 py-0.5 rounded-full bg-[var(--bg-surface)]/95 text-indigo-600 dark:text-[#BFB2EA] text-[9px] sm:text-[10px] font-bold border border-[var(--border-strong)] shadow-xs whitespace-nowrap tabular-nums"
                      >
                        {pipelineMetrics.pctHot}% · {canViewFinanzas ? formatShortCLP(pipelineMetrics.hotVal) : `${pipelineMetrics.hotVal} proy.`}
                      </div>
                      <div
                        style={{ top: pipelineMetrics.topB1Warm, transform: 'translateY(-50%)' }}
                        className="absolute left-2 sm:left-3 px-2 py-0.5 rounded-full bg-[var(--bg-surface)]/95 text-[var(--ink-primary)] text-[9px] sm:text-[10px] font-bold border border-[var(--border-subtle)] shadow-xs whitespace-nowrap tabular-nums"
                      >
                        {pipelineMetrics.pctWarm}% · {canViewFinanzas ? formatShortCLP(pipelineMetrics.warmVal) : `${pipelineMetrics.warmVal} proy.`}
                      </div>
                      <div
                        style={{ top: pipelineMetrics.topB1Cold, transform: 'translateY(-50%)' }}
                        className="absolute left-2 sm:left-3 px-2 py-0.5 rounded-full bg-[var(--bg-surface)]/95 text-[var(--ink-secondary)] text-[9px] sm:text-[10px] font-bold border border-[var(--border-subtle)] shadow-xs whitespace-nowrap tabular-nums"
                      >
                        {pipelineMetrics.pctCold}% · {canViewFinanzas ? formatShortCLP(pipelineMetrics.coldVal) : `${pipelineMetrics.coldVal} proy.`}
                      </div>

                      <div
                        style={{ top: pipelineMetrics.topB2Hot, transform: 'translateY(-50%)' }}
                        className="absolute left-[36%] px-2 py-0.5 rounded-full bg-[var(--bg-surface)]/95 text-indigo-600 dark:text-[#BFB2EA] text-[9px] sm:text-[10px] font-bold border border-[var(--border-strong)] shadow-xs whitespace-nowrap tabular-nums"
                      >
                        {pipelineMetrics.s2HotPct}% Hot
                      </div>
                      <div
                        style={{ top: pipelineMetrics.topB2Warm, transform: 'translateY(-50%)' }}
                        className="absolute left-[36%] px-2 py-0.5 rounded-full bg-[var(--bg-surface)]/95 text-[var(--ink-primary)] text-[9px] sm:text-[10px] font-bold border border-[var(--border-subtle)] shadow-xs whitespace-nowrap tabular-nums"
                      >
                        {pipelineMetrics.s2WarmPct}% Warm
                      </div>
                      {pipelineMetrics.s2ColdPct > 0 && (
                        <div
                          style={{ top: pipelineMetrics.topB2Cold, transform: 'translateY(-50%)' }}
                          className="absolute left-[36%] px-2 py-0.5 rounded-full bg-[var(--bg-surface)]/95 text-[var(--ink-secondary)] text-[9px] sm:text-[10px] font-bold border border-[var(--border-subtle)] shadow-xs whitespace-nowrap tabular-nums"
                        >
                          {pipelineMetrics.s2ColdPct}% Exploración
                        </div>
                      )}

                      <div
                        style={{ top: pipelineMetrics.topB3Win, transform: 'translateY(-50%)' }}
                        className="absolute right-2 sm:right-3 px-2.5 py-0.5 sm:py-1 rounded-full bg-indigo-600 text-white text-[9px] sm:text-[10px] font-extrabold shadow-sm whitespace-nowrap tabular-nums"
                      >
                        {canViewFinanzas ? formatShortCLP(pipelineMetrics.stage3Total) : `${pipelineMetrics.stage3Total} cerrados`}
                      </div>
                    </div>
                  </div>
                </SemanticCard>
              </div>

              {/* BACK FACE: LISTADO DE PROYECTOS DEL PIPELINE */}
              <div
                aria-hidden={!pipelineFlipped}
                className={`absolute inset-0 flex flex-col ${
                  pipelineFlipped ? 'pointer-events-auto' : 'pointer-events-none'
                }`}
                style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}
              >
                <SemanticCard accent="indigo" className="p-4 sm:p-5 h-full flex flex-col overflow-hidden">
                  {/* Header */}
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 shrink-0">
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-sm sm:text-base font-bold text-[var(--ink-primary)] tracking-tight">
                          Listado de Pipeline
                        </h2>
                        <span className="text-[10px] font-bold text-indigo-600 dark:text-[#BFB2EA] tabular-nums">
                          {visiblePipelineRows.length} proy.
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--ink-secondary)] mt-0.5">
                        {canViewFinanzas
                          ? 'Etapa · Cliente · Proyecto · Monto · Días últ. comunicación · Clasificación'
                          : 'Etapa · Cliente · Proyecto · Días últ. comunicación · Clasificación'}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setPipelineFlipped(false)}
                        title="Volver al gráfico de flujo"
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[var(--bg-well)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[11px] font-bold text-[var(--ink-primary)] transition cursor-pointer whitespace-nowrap"
                      >
                        <ArrowLeftRight className="w-3 h-3 text-indigo-600 dark:text-[#BFB2EA]" />
                        <span>Gráfico</span>
                      </button>
                      <IconActionBtn
                        icon={Maximize2}
                        title="Expandir al 50% de pantalla"
                        onClick={() => setExpandedPanel('pipeline')}
                      />
                    </div>
                  </div>

                  {/* Stage Filter Switcher */}
                  <div className="mt-3 mb-2.5 flex items-center gap-1 bg-[var(--bg-well)] p-1 rounded-xl border border-[var(--border-subtle)] overflow-x-auto shrink-0">
                    {(
                      [
                        ['all', 'Todos', pipelineRows.length],
                        ['lead', 'Leads Calificados', pipelineMetrics.leads.length],
                        ['open_deal', 'Propuesta', pipelineMetrics.openDeals.length],
                        ['won', 'Cierre', pipelineMetrics.wonDeals.length],
                      ] as const
                    ).map(([key, label, count]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setPipelineStageFilter(key)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                          pipelineStageFilter === key
                            ? 'bg-indigo-600 text-white shadow-xs'
                            : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                        }`}
                      >
                        {label} ({count})
                      </button>
                    ))}
                  </div>

                  {/* Scrollable Table */}
                  <div className="flex-1 min-h-0 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] overflow-hidden flex flex-col">
                    <div className="flex-1 overflow-auto custom-scrollbar">
                      <table className="w-full text-left border-collapse min-w-[540px]">
                        <thead className="sticky top-0 z-10 bg-[var(--bg-surface)] border-b border-[var(--border-subtle)] text-[10px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                          <tr>
                            <th className="py-2 px-2.5">Pipeline</th>
                            <th className="py-2 px-2">Cliente</th>
                            <th className="py-2 px-2">Proyecto</th>
                            {canViewFinanzas && <th className="py-2 px-2 text-right">Monto</th>}
                            <th className="py-2 px-2 text-right">Últ. Com.</th>
                            <th className="py-2 px-2.5 text-right">Clasif.</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--border-subtle)] text-[11px]">
                          {visiblePipelineRows.length === 0 ? (
                            <tr>
                              <td colSpan={canViewFinanzas ? 6 : 5} className="py-8 text-center text-[var(--ink-muted)]">
                                No hay proyectos en esta etapa para el filtro activo.
                              </td>
                            </tr>
                          ) : (
                            visiblePipelineRows.map((row) => {
                              const daysAlert = row.daysSinceCom !== null && row.daysSinceCom > 6;
                              const tempColor =
                                row.temp === 'hot'
                                  ? 'text-indigo-600 dark:text-[#BFB2EA]'
                                  : row.temp === 'warm'
                                  ? 'text-violet-600 dark:text-violet-300'
                                  : 'text-[var(--ink-secondary)]';
                              const dotBg =
                                row.temp === 'hot'
                                  ? 'bg-[#4f46e5]'
                                  : row.temp === 'warm'
                                  ? 'bg-[#7e6bc4]'
                                  : 'bg-slate-500';
                              const stageColor =
                                row.bucket === 'won'
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : row.bucket === 'open_deal'
                                  ? 'text-indigo-600 dark:text-[#BFB2EA]'
                                  : 'text-sky-600 dark:text-sky-400';

                              return (
                                <tr
                                  key={row.proyecto.id}
                                  onClick={() => onEditProyecto(row.proyecto.id)}
                                  className="hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer"
                                  title="Clic para abrir/editar proyecto"
                                >
                                  <td className={`py-2 px-2.5 font-bold whitespace-nowrap ${stageColor}`}>
                                    {row.stageLabel}
                                  </td>
                                  <td className="py-2 px-2 font-semibold text-[var(--ink-primary)] max-w-[110px] truncate">
                                    {row.proyecto.cliente}
                                  </td>
                                  <td className="py-2 px-2 text-[var(--ink-secondary)] max-w-[155px] truncate">
                                    {row.proyecto.iniciativa}
                                  </td>
                                  {canViewFinanzas && (
                                    <td className="py-2 px-2 text-right font-bold text-[var(--ink-primary)] whitespace-nowrap tabular-nums">
                                      {formatShortCLP(row.proyecto.honorarios)}
                                    </td>
                                  )}
                                  <td
                                    className={`py-2 px-2 text-right whitespace-nowrap tabular-nums ${
                                      daysAlert
                                        ? 'font-extrabold text-amber-600 dark:text-amber-400'
                                        : 'font-semibold text-[var(--ink-secondary)]'
                                    }`}
                                    title={row.lastComDate ? `Última com: ${formatDateDisplay(row.lastComDate)}` : 'Sin comunicaciones'}
                                  >
                                    {row.daysSinceCom !== null ? `${row.daysSinceCom}d` : '—'}
                                  </td>
                                  <td className="py-2 px-2.5 text-right whitespace-nowrap">
                                    <span className={`inline-flex items-center gap-1.5 font-bold ${tempColor}`}>
                                      <span className={`w-1.5 h-1.5 rounded-full ${dotBg}`} />
                                      <span>{row.tempLabel}</span>
                                    </span>
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Back Footer */}
                  <div className="mt-2.5 pt-2.5 border-t border-[var(--border-subtle)] flex items-center justify-between text-[11px] shrink-0">
                    <span className="text-[var(--ink-secondary)]">
                      Toca una fila para editar proyecto
                    </span>
                    <span className="font-extrabold text-[var(--ink-primary)] tabular-nums">
                      {canViewFinanzas
                        ? formatCLP(visiblePipelineRows.reduce((acc, r) => acc + r.proyecto.honorarios, 0))
                        : `${visiblePipelineRows.length} proyecto(s)`}
                    </span>
                  </div>
                </SemanticCard>
              </div>
            </div>
          </div>
        </section>

        {/* RIGHT 4/12: FOLLOW UP */}
        <aside id="dash-sec-followup" className="lg:col-span-4 scroll-mt-28 flex lg:relative">
          <div className="w-full flex lg:absolute lg:inset-0">
            <SemanticCard accent="amber" className="p-4 sm:p-5 w-full h-full flex flex-col overflow-hidden">
              <div className="shrink-0">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-sm sm:text-base font-bold text-[var(--ink-primary)] tracking-tight">
                        Follow Up
                      </h2>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-600 text-white tabular-nums">
                        {followUpItems.length}
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--ink-secondary)] mt-0.5">
                      Próximos compromisos y contactos clave
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <div className="inline-flex p-1 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)]">
                      <button
                        type="button"
                        onClick={() => setFollowUpView('list')}
                        title="Vista Lista"
                        aria-label="Vista Lista"
                        className={`p-1.5 rounded-lg transition cursor-pointer ${
                          followUpView === 'list'
                            ? 'bg-indigo-600 text-white shadow-xs'
                            : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                        }`}
                      >
                        <List className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setFollowUpView('calendar')}
                        title="Vista Calendario"
                        aria-label="Vista Calendario"
                        className={`p-1.5 rounded-lg transition cursor-pointer ${
                          followUpView === 'calendar'
                            ? 'bg-indigo-600 text-white shadow-xs'
                            : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                        }`}
                      >
                        <CalendarIcon className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <IconActionBtn
                      icon={Maximize2}
                      title="Expandir al 50% de pantalla"
                      onClick={() => setExpandedPanel('followup')}
                    />
                  </div>
                </div>

                <div className="mt-3 flex items-center gap-1.5 bg-[var(--bg-well)] p-1 rounded-xl border border-[var(--border-subtle)]">
                  <button
                    type="button"
                    onClick={() => setFollowUpHorizon(7)}
                    className={`flex-1 py-1.5 px-2 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                      followUpHorizon === 7
                        ? 'bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-xs border border-[var(--border-subtle)]'
                        : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    Esta semana (7d)
                  </button>
                  <button
                    type="button"
                    onClick={() => setFollowUpHorizon(15)}
                    className={`flex-1 py-1.5 px-2 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                      followUpHorizon === 15
                        ? 'bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-xs border border-[var(--border-subtle)]'
                        : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    Próximos 15 días
                  </button>
                </div>
              </div>

              <div className="flex-1 min-h-0 flex flex-col mt-3">
                {followUpView === 'list' ? (
                  <div
                    key="followup-minimized-list"
                    className="flex-1 min-h-0 space-y-2 max-h-[380px] lg:max-h-none overflow-y-auto custom-scrollbar pr-1"
                  >
                    {followUpItems.length === 0 ? (
                      <div className="p-5 text-center rounded-xl bg-[var(--bg-well)] border border-dashed border-[var(--border-subtle)] text-xs text-[var(--ink-secondary)]">
                        Sin seguimientos programados en este rango.
                      </div>
                    ) : (
                      followUpItems.map((item, idx) => {
                        const ChannelIcon =
                          item.channel === 'whatsapp'
                            ? MessageCircle
                            : item.channel === 'telefono'
                            ? Phone
                            : item.channel === 'reunion'
                            ? Users
                            : Mail;
                        const iconTone =
                          item.channel === 'whatsapp'
                            ? 'emerald'
                            : item.channel === 'telefono'
                            ? 'sky'
                            : item.channel === 'reunion'
                            ? 'violet'
                            : 'indigo';

                        return (
                          <div
                            key={`${item.id}-${idx}`}
                            onClick={() => setDetailFollowUp(item)}
                            className="p-3 rounded-xl bg-[var(--bg-well)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] transition flex items-start justify-between gap-2.5 cursor-pointer"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span
                                  className={`text-[10px] font-bold tabular-nums ${
                                    item.urgent
                                      ? 'bg-indigo-600 text-white px-2 py-0.5 rounded-md'
                                      : 'text-[var(--ink-secondary)]'
                                  }`}
                                >
                                  {item.dayLabel}
                                </span>
                                {item.urgent && (
                                  <span className="text-[9px] font-bold uppercase tracking-wider text-indigo-600 dark:text-[#BFB2EA]">
                                    Prioritario
                                  </span>
                                )}
                              </div>
                              <div className="text-xs font-bold text-[var(--ink-primary)] mt-1 truncate">
                                {item.cliente}
                              </div>
                              <p className="text-[11px] text-[var(--ink-secondary)] leading-snug mt-0.5 line-clamp-2">
                                {item.motivo}
                              </p>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              <IconActionBtn
                                icon={ChannelIcon}
                                tone={iconTone}
                                title={
                                  item.channel === 'whatsapp'
                                    ? 'Enviar WhatsApp'
                                    : item.channel === 'mail'
                                    ? 'Enviar Correo'
                                    : 'Ver compromiso'
                                }
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (item.channel === 'whatsapp') onOpenWhatsApp(item.cliente, item.proyecto);
                                  else if (item.channel === 'mail') onOpenEmail(item.cliente, item.proyecto);
                                  else setDetailFollowUp(item);
                                }}
                              />
                              <IconActionBtn
                                icon={Pencil}
                                title="Editar seguimiento"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (item.rawHito) onEditHito(item.rawHito);
                                  else if (item.rawCom) onEditComunicacion(item.rawCom);
                                }}
                              />
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                ) : (
                  <div key="followup-minimized-calendar" className="flex-1 min-h-0 flex flex-col gap-2.5">
                    <div className="shrink-0 bg-[var(--bg-well)] rounded-xl p-2.5 border border-[var(--border-subtle)]">
                      <div className="flex items-center justify-between mb-1.5">
                        <button
                          type="button"
                          onClick={() => changeCalMonth(-1)}
                          className="p-1 rounded-lg hover:bg-[var(--bg-elevated)] text-[var(--ink-primary)] cursor-pointer"
                          aria-label="Mes anterior"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <span className="text-xs font-bold uppercase tracking-wider text-[var(--ink-primary)]">
                          {monthNames[calMonth]} {calYear}
                        </span>
                        <button
                          type="button"
                          onClick={() => changeCalMonth(1)}
                          className="p-1 rounded-lg hover:bg-[var(--bg-elevated)] text-[var(--ink-primary)] cursor-pointer"
                          aria-label="Mes siguiente"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-7 text-center text-[10px] font-bold text-[var(--ink-muted)] mb-1">
                        <span>LUN</span><span>MAR</span><span>MIÉ</span><span>JUE</span><span>VIE</span><span>SÁB</span><span>DOM</span>
                      </div>

                      <div className="grid grid-cols-7 gap-1 text-center">
                        {Array.from({ length: startWeekday }).map((_, i) => (
                          <div key={`empty-${i}`} className="h-6" />
                        ))}
                        {Array.from({ length: daysInMonth }).map((_, idx) => {
                          const day = idx + 1;
                          const mm = String(calMonth + 1).padStart(2, '0');
                          const dd = String(day).padStart(2, '0');
                          const dateStr = `${calYear}-${mm}-${dd}`;
                          const isSelected = selectedCalDate === dateStr;
                          const hasEvent = followUpDateSet.has(dateStr);
                          return (
                            <button
                              key={dateStr}
                              type="button"
                              onClick={() => setSelectedCalDate(dateStr)}
                              className={`relative h-6 rounded-lg text-[11px] font-semibold flex flex-col items-center justify-center transition cursor-pointer ${
                                isSelected
                                  ? 'bg-indigo-600 text-white font-bold shadow-xs'
                                  : 'text-[var(--ink-primary)] hover:bg-[var(--bg-elevated)]'
                              }`}
                            >
                              <span className="leading-none">{day}</span>
                              {hasEvent && (
                                <span
                                  className={`w-1 h-1 rounded-full mt-0.5 ${
                                    isSelected ? 'bg-emerald-400' : 'bg-indigo-500 dark:bg-[#BFB2EA]'
                                  }`}
                                />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex-1 min-h-0 flex flex-col">
                      <div className="shrink-0 flex items-center justify-between mb-1.5 text-xs">
                        <span className="font-bold text-[var(--ink-primary)]">
                          Agenda {formatDateDisplay(selectedCalDate)}
                        </span>
                        <span className="text-[11px] text-[var(--ink-secondary)] tabular-nums">
                          {selectedDayEvents.length} eventos
                        </span>
                      </div>
                      <div className="flex-1 min-h-0 space-y-1.5 max-h-[155px] lg:max-h-none overflow-y-auto custom-scrollbar pr-1">
                        {selectedDayEvents.length === 0 ? (
                          <div className="p-3 rounded-xl bg-[var(--bg-well)] text-[11px] text-[var(--ink-muted)] text-center border border-[var(--border-subtle)]">
                            Sin seguimientos este día.
                          </div>
                        ) : (
                          selectedDayEvents.map((ev, idx) => (
                            <div
                              key={`${ev.id}-${idx}`}
                              onClick={() => setDetailFollowUp(ev)}
                              className="p-2.5 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] flex items-center justify-between gap-2 cursor-pointer hover:bg-[var(--bg-elevated)]"
                            >
                              <div className="min-w-0">
                                <div className="text-[11px] font-bold text-[var(--ink-primary)] truncate">
                                  {ev.cliente}
                                </div>
                                <div className="text-[11px] text-[var(--ink-secondary)] truncate">{ev.motivo}</div>
                              </div>
                              <IconActionBtn
                                icon={Pencil}
                                title="Editar"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (ev.rawHito) onEditHito(ev.rawHito);
                                  else if (ev.rawCom) onEditComunicacion(ev.rawCom);
                                }}
                              />
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="shrink-0 mt-3 pt-2.5 border-t border-[var(--border-subtle)] flex items-center justify-between text-[11px] text-[var(--ink-secondary)]">
                <span>Agenda comercial sincronizada</span>
                <IconActionBtn icon={Plus} tone="indigo" title="Agendar nuevo hito" onClick={onCreateHito} />
              </div>
            </SemanticCard>
          </div>
        </aside>
      </div>

      {/* SECTION 3 & 4: MIDDLE GRID (ACTIVITY + DETALLE DE VENTAS DONUT) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
        {/* SECTION 3: ACTIVITY */}
        <section id="dash-sec-activity" className="lg:col-span-6 scroll-mt-28 flex">
          <SemanticCard accent="sky" className="p-4 sm:p-5 w-full flex flex-col">
            <div className="mb-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3.5">
                <div>
                  <h2 className="text-sm sm:text-base font-bold text-[var(--ink-primary)] tracking-tight">
                    Activity · Última Semana
                  </h2>
                  <p className="text-[11px] text-[var(--ink-secondary)] mt-0.5">
                    Reuniones, envíos de propuestas y comunicaciones
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-semibold">
                  <span className="px-2 py-0.5 rounded-full bg-[var(--bg-well)] border border-[var(--border-subtle)] text-indigo-600 dark:text-[#BFB2EA]">
                    {activityStats.reunions} Reuniones
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-[var(--bg-well)] border border-[var(--border-subtle)] text-sky-600 dark:text-sky-400">
                    {activityStats.emails} Emails
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-[var(--bg-well)] border border-[var(--border-subtle)] text-emerald-600 dark:text-emerald-400">
                    {activityStats.comms} Comms
                  </span>
                  <IconActionBtn
                    icon={Maximize2}
                    title="Expandir al 50% de pantalla"
                    onClick={() => setExpandedPanel('activity')}
                  />
                </div>
              </div>

              <div className="space-y-2 max-h-[340px] overflow-y-auto custom-scrollbar pr-1">
                {activityStats.items.length === 0 ? (
                  <div className="p-5 text-center rounded-xl bg-[var(--bg-well)] border border-dashed border-[var(--border-subtle)] text-xs text-[var(--ink-secondary)]">
                    No hay actividad en los últimos 7 días para este filtro.
                  </div>
                ) : (
                  activityStats.items.map((act, idx) => {
                    const low = act.canal.toLowerCase();
                    const Icon = low.includes('whatsapp')
                      ? MessageCircle
                      : low.includes('reuni') || low.includes('workshop')
                      ? Users
                      : low.includes('tel')
                      ? Phone
                      : String(act.resumen).startsWith('[Enviado]')
                      ? Send
                      : Mail;
                    const iconCls = low.includes('whatsapp')
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : low.includes('reuni') || low.includes('workshop') || low.includes('video')
                      ? 'text-violet-600 dark:text-violet-400'
                      : low.includes('tel')
                      ? 'text-sky-600 dark:text-sky-400'
                      : 'text-indigo-600 dark:text-[#BFB2EA]';

                    return (
                      <div
                        key={`${act.id || 'act'}-${idx}`}
                        onClick={() => setDetailActivity(act)}
                        className="p-3 rounded-xl bg-[var(--bg-well)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] transition flex items-start gap-2.5 cursor-pointer"
                      >
                        <div className={`w-8 h-8 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex items-center justify-center shrink-0 mt-0.5 ${iconCls}`}>
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[var(--ink-primary)] truncate">
                              {act.cliente}
                            </span>
                            <span className="text-[10px] font-mono text-[var(--ink-muted)] shrink-0">
                              {formatDateDisplay(act.fecha)}
                            </span>
                          </div>
                          <div className="text-[11px] font-semibold text-[var(--ink-primary)]/90 mt-0.5 line-clamp-1">
                            {act.resumen}
                          </div>
                          {act.proximaAccion && (
                            <p className="text-[11px] text-[var(--ink-secondary)] mt-0.5 line-clamp-1">
                              Próx: {act.proximaAccion}
                            </p>
                          )}
                        </div>
                        <IconActionBtn
                          icon={Pencil}
                          title="Editar registro"
                          onClick={(e) => {
                            e.stopPropagation();
                            onEditComunicacion(act);
                          }}
                        />
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            <div className="mt-auto pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between text-[11px] text-[var(--ink-secondary)]">
              <span>Mostrando {activityStats.items.length} interacciones recientes</span>
              <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--ink-primary)]">
                <span className={`w-2 h-2 rounded-full ${activityStats.items.length > 0 ? 'bg-emerald-500' : 'bg-stone-400 dark:bg-slate-500'}`} />
                {activityStats.items.length > 0 ? 'Bitácora al día' : 'Sin actividad últimos 7d'}
              </span>
            </div>
          </SemanticCard>
        </section>

        {/* SECTION 4: DETALLE DE VENTAS (DONUT + TABLA) */}
        <section id="dash-sec-sales" className="lg:col-span-6 scroll-mt-28 flex">
          <SemanticCard accent="indigo" className="p-4 sm:p-5 w-full flex flex-col">
            <div className="mb-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mb-4">
                <div>
                  <h2 className="text-sm sm:text-base font-bold text-[var(--ink-primary)] tracking-tight">
                    {canViewFinanzas ? 'Detalle de Ventas & Pipeline' : 'Distribución de Cartera'}
                  </h2>
                  <p className="text-[11px] text-[var(--ink-secondary)] mt-0.5">
                    {canViewFinanzas
                      ? 'Participación porcentual (%) y monto ($) del total'
                      : 'Participación porcentual (%) por cantidad de proyectos'}
                  </p>
                </div>

                <div className="inline-flex p-1 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] self-start sm:self-auto">
                  {(
                    [
                      ['servicio', 'Por Servicio'],
                      ['etapa', 'Por Etapa'],
                      ['responsable', 'Por Responsable'],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        setSalesDimension(key);
                        setSelectedDonutIdx(null);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                        salesDimension === key
                          ? 'bg-indigo-600 text-white shadow-xs'
                          : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-stretch">
                {/* Donut SVG */}
                <div className="sm:col-span-5 flex flex-col items-center justify-center bg-[var(--bg-well)] rounded-xl p-4 border border-[var(--border-subtle)]">
                  <div className="relative w-40 h-40 sm:w-44 sm:h-44 flex items-center justify-center">
                    <svg viewBox="0 0 160 160" className="w-full h-full -rotate-90 overflow-visible">
                      <circle
                        cx="80"
                        cy="80"
                        r={radius}
                        fill="none"
                        stroke="currentColor"
                        className="text-stone-300/50 dark:text-white/10"
                        strokeWidth="15"
                      />
                      {salesBreakdown.rows.map((item, idx) => {
                        if (salesBreakdown.totalAll <= 0 || item.amount <= 0) return null;
                        const fraction = item.amount / salesBreakdown.totalAll;
                        const gap = nonZeroDonutSegments > 1 ? 3 : 0;
                        const dashLength = Math.max(1.5, fraction * circumference - gap);
                        const dashOffset = -cumulativeFraction * circumference;
                        cumulativeFraction += fraction;
                        const isSelected = selectedDonutIdx === idx;
                        const isDimmed = selectedDonutIdx !== null && !isSelected;

                        return (
                          <circle
                            key={item.label}
                            cx="80"
                            cy="80"
                            r={radius}
                            fill="none"
                            stroke={item.color}
                            strokeWidth={isSelected ? 19 : 15}
                            strokeLinecap="butt"
                            strokeDasharray={`${dashLength} ${circumference}`}
                            strokeDashoffset={dashOffset}
                            opacity={isDimmed ? 0.28 : 1}
                            className="donut-segment"
                            onClick={() => setSelectedDonutIdx(isSelected ? null : idx)}
                          >
                            <title>
                              {canViewFinanzas
                                ? `${item.label}: ${formatCLP(item.amount)} (${item.pct}%)`
                                : `${item.label}: ${item.count} proy. (${item.pct}%)`}
                            </title>
                          </circle>
                        );
                      })}
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3 pointer-events-none">
                      <span className="text-[9px] font-semibold uppercase tracking-wider text-[var(--ink-muted)] truncate max-w-[96px]">
                        {selectedDonutRow ? selectedDonutRow.label : 'Total Cartera'}
                      </span>
                      <span className="text-base sm:text-lg font-extrabold text-[var(--ink-primary)] leading-tight mt-0.5 tabular-nums">
                        {canViewFinanzas
                          ? formatShortCLP(selectedDonutRow ? selectedDonutRow.amount : salesBreakdown.totalAll)
                          : `${selectedDonutRow ? selectedDonutRow.count : salesBreakdown.totalAll} proy.`}
                      </span>
                      <span className="text-[11px] font-bold text-indigo-600 dark:text-[#BFB2EA] mt-0.5 tabular-nums">
                        {selectedDonutRow ? `${selectedDonutRow.pct}% del total` : '100%'}
                      </span>
                    </div>
                  </div>
                  <span className="text-[10px] text-[var(--ink-muted)] mt-2.5 text-center">
                    Toca un segmento o fila para filtrar
                  </span>
                </div>

                {/* Table */}
                <div className="sm:col-span-7 bg-[var(--bg-well)] rounded-xl border border-[var(--border-subtle)] overflow-hidden flex flex-col justify-between">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[var(--border-subtle)] text-[10px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                          <th className="py-2.5 px-3">
                            {salesDimension === 'servicio'
                              ? 'Servicio'
                              : salesDimension === 'etapa'
                              ? 'Etapa'
                              : 'Responsable'}
                          </th>
                          <th className="py-2.5 px-2 text-center">Proy.</th>
                          {canViewFinanzas && <th className="py-2.5 px-2 text-right">Monto</th>}
                          <th className="py-2.5 px-3 text-right">%</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-subtle)] text-xs">
                        {salesBreakdown.rows.map((item, idx) => {
                          const isSelected = selectedDonutIdx === idx;
                          const isDimmed = selectedDonutIdx !== null && !isSelected;
                          return (
                            <tr
                              key={item.label}
                              onClick={() => setSelectedDonutIdx(isSelected ? null : idx)}
                              className={`cursor-pointer transition-colors ${
                                isSelected
                                  ? 'bg-indigo-600/10 dark:bg-indigo-500/15'
                                  : isDimmed
                                  ? 'opacity-55 hover:opacity-100 hover:bg-[var(--bg-elevated)]'
                                  : 'hover:bg-[var(--bg-elevated)]'
                              }`}
                            >
                              <td className="py-2.5 px-3">
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <span
                                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                                    style={{ backgroundColor: item.color }}
                                  />
                                  <span
                                    className={`text-[11px] truncate max-w-[136px] ${
                                      isSelected
                                        ? 'font-bold text-indigo-700 dark:text-[#BFB2EA]'
                                        : 'font-semibold text-[var(--ink-primary)]'
                                    }`}
                                    title={item.label}
                                  >
                                    {item.label}
                                  </span>
                                </div>
                              </td>
                              <td className="py-2.5 px-2 text-center text-[11px] text-[var(--ink-secondary)] tabular-nums">
                                {item.count}
                              </td>
                              {canViewFinanzas && (
                                <td className="py-2.5 px-2 text-right text-[11px] font-bold text-[var(--ink-primary)] whitespace-nowrap tabular-nums">
                                  {formatShortCLP(item.amount)}
                                </td>
                              )}
                              <td className="py-2.5 px-3 text-right text-[11px] font-extrabold text-[var(--ink-primary)] tabular-nums">
                                {item.pct}%
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-auto pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs">
              <span className="text-[var(--ink-secondary)] text-[11px]">
                {canViewFinanzas
                  ? 'Total cartera filtrada (Deals + Cerrado):'
                  : 'Total proyectos filtrados:'}
              </span>
              <span className="font-extrabold text-[var(--ink-primary)] tabular-nums">
                {canViewFinanzas ? formatCLP(salesBreakdown.totalAll) : `${filteredProyectos.length} proyecto(s)`}
              </span>
            </div>
          </SemanticCard>
        </section>
      </div>

      {/* SECTION 5 & 6: BOTTOM GRID (ENGAGEMENT + AVANCE DE PROYECTOS) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
        {/* SECTION 5: ENGAGEMENT (POLAR SEGMENTED WEDGE CHART) */}
        <section id="dash-sec-engagement" className="lg:col-span-6 scroll-mt-28 flex">
          <SemanticCard
            accent={engagementStats.alertChannelsCount > 0 ? 'amber' : 'indigo'}
            className="p-4 sm:p-5 w-full flex flex-col"
          >
            {(() => {
              const renderPolarChart = (isExpanded = false) => {
                const cx = 290;
                const cy = 218;
                const rHub = 36;
                const rGroupArc = 41;
                const rGridStart = 46;
                const numRings = 7;
                const ringStep = 13.5; // 46 + 7*13.5 = 140.5
                const rOuter = 204;
                const rLabel = 173;

                return (
                  <svg
                    viewBox="0 0 580 436"
                    className={`w-full h-auto select-none overflow-visible ${
                      isExpanded ? 'max-h-[430px]' : 'max-h-[340px]'
                    }`}
                    role="img"
                    aria-label="Gráfico polar segmentado de Engagement por canal"
                  >
                    {/* Corner group annotations */}
                    <text
                      x="10"
                      y="18"
                      className="fill-[#7e6bc4] dark:fill-[#BFB2EA] text-[9.5px] font-bold uppercase tracking-wider"
                    >
                      Redes Sociales
                    </text>
                    <text
                      x="570"
                      y="18"
                      textAnchor="end"
                      className="fill-[#0284c7] dark:fill-sky-400 text-[9.5px] font-bold uppercase tracking-wider"
                    >
                      Canales Tradicionales
                    </text>
                    <text
                      x="10"
                      y="428"
                      className="fill-[var(--ink-muted)] text-[8.5px] font-medium"
                    >
                      Ícono · N° contactos · Días s/contacto
                    </text>
                    <text
                      x="570"
                      y="428"
                      textAnchor="end"
                      className="fill-[var(--ink-muted)] text-[8.5px] font-medium"
                    >
                      Anillos = volumen relativo
                    </text>

                    {/* 10 Channel Wedges */}
                    {engagementStats.channels.map((ch) => {
                      const startDeg = ch.angleDeg - 18;
                      const endDeg = ch.angleDeg + 18;
                      const blockStartDeg = ch.angleDeg - 16.3;
                      const blockEndDeg = ch.angleDeg + 16.3;
                      const rad = (ch.angleDeg * Math.PI) / 180;
                      const lx = cx + rLabel * Math.cos(rad);
                      const ly = cy + rLabel * Math.sin(rad);

                      const baseColor = ch.group === 'social' ? '#7e6bc4' : '#0284c7';
                      const isSelected = activeEngChannelKey === ch.key;
                      const isDimmed = activeEngChannelKey !== null && !isSelected;
                      const isAlert = ch.daysSince !== null && ch.daysSince > 6;

                      const filledRings =
                        ch.count > 0
                          ? Math.min(
                              numRings,
                              Math.max(1, Math.round((ch.count / engagementStats.maxCount) * numRings))
                            )
                          : 0;

                      const Icon = ch.icon;

                      return (
                        <g
                          key={ch.key}
                          onMouseEnter={() => setActiveEngChannelKey(ch.key)}
                          onMouseLeave={() => setActiveEngChannelKey(null)}
                          onClick={() =>
                            setActiveEngChannelKey((prev) => (prev === ch.key ? null : ch.key))
                          }
                          opacity={isDimmed ? 0.34 : 1}
                          className="cursor-pointer transition-opacity duration-150"
                        >
                          {/* Full wedge background sector */}
                          <path
                            d={describePolarRingSegment(cx, cy, rGridStart, rOuter, startDeg, endDeg)}
                            fill={isSelected ? baseColor : 'var(--bg-surface)'}
                            fillOpacity={isSelected ? 0.1 : 0.86}
                            stroke={isSelected ? baseColor : 'var(--border-subtle)'}
                            strokeWidth={isSelected ? 1.5 : 0.9}
                          />

                          {/* Discrete concentric segmented blocks (like radar tiles) */}
                          {Array.from({ length: numRings }).map((_, ringIdx) => {
                            const rIn = rGridStart + ringIdx * ringStep + 1.5;
                            const rOut = rGridStart + (ringIdx + 1) * ringStep - 1.5;
                            const isFilled = ringIdx < filledRings;
                            const ringRatio = (ringIdx + 1) / numRings;

                            return (
                              <path
                                key={ringIdx}
                                d={describePolarRingSegment(
                                  cx,
                                  cy,
                                  rIn,
                                  rOut,
                                  blockStartDeg,
                                  blockEndDeg
                                )}
                                fill={isFilled ? baseColor : 'var(--bg-well)'}
                                fillOpacity={
                                  isFilled
                                    ? isSelected
                                      ? 0.72 + ringRatio * 0.28
                                      : 0.65 + ringRatio * 0.3
                                    : 0.65
                                }
                              />
                            );
                          })}

                          {/* Subtle outer rim highlight if channel > 6 days without contact */}
                          {isAlert && (
                            <path
                              d={describeSvgArc(cx, cy, rOuter - 1, blockStartDeg, blockEndDeg)}
                              fill="none"
                              stroke="#d97706"
                              strokeWidth="2.75"
                              strokeLinecap="round"
                            />
                          )}

                          {/* Outer wedge readout: Icon ONLY (no channel name) + Contact Count + Days without contact */}
                          <g transform={`translate(${lx.toFixed(1)}, ${ly.toFixed(1)})`}>
                            <Icon
                              x={-7.5}
                              y={-19}
                              width={15}
                              height={15}
                              className={
                                ch.count > 0
                                  ? ch.group === 'social'
                                    ? 'text-[#7e6bc4] dark:text-[#BFB2EA]'
                                    : 'text-[#0284c7] dark:text-sky-400'
                                  : 'text-[var(--ink-muted)]'
                              }
                            />
                            <text
                              x={0}
                              y={5.5}
                              textAnchor="middle"
                              className={`text-[11.5px] font-extrabold tabular-nums ${
                                ch.count > 0
                                  ? 'fill-[var(--ink-primary)]'
                                  : 'fill-[var(--ink-muted)]'
                              }`}
                            >
                              {ch.count}
                            </text>
                            <text
                              x={0}
                              y={17.5}
                              textAnchor="middle"
                              className={`text-[9.5px] tabular-nums ${
                                isAlert
                                  ? 'fill-amber-600 dark:fill-amber-400 font-extrabold'
                                  : 'fill-[var(--ink-muted)] font-semibold'
                              }`}
                            >
                              {ch.daysSince !== null ? `${ch.daysSince}d` : '—'}
                            </text>
                          </g>

                          <title>
                            {ch.name} ({ch.group === 'social' ? 'Red Social' : 'Canal Tradicional'}):{' '}
                            {ch.count} contacto(s) ·{' '}
                            {ch.daysSince !== null
                              ? `${ch.daysSince} día(s) sin contacto`
                              : 'Sin registros en esta vista'}
                          </title>
                        </g>
                      );
                    })}

                    {/* Group divider vertical axis (12 o'clock to 6 o'clock separating Redes Sociales vs Canales Tradicionales) */}
                    <line
                      x1={cx}
                      y1={cy - rOuter - 2}
                      x2={cx}
                      y2={cy - rHub}
                      stroke="var(--border-strong)"
                      strokeWidth="1.75"
                    />
                    <line
                      x1={cx}
                      y1={cy + rHub}
                      x2={cx}
                      y2={cy + rOuter + 2}
                      stroke="var(--border-strong)"
                      strokeWidth="1.75"
                    />

                    {/* Inner group color arcs */}
                    <path
                      d={describeSvgArc(cx, cy, rGroupArc, 93, 267)}
                      fill="none"
                      stroke="#7e6bc4"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                    />
                    <path
                      d={describeSvgArc(cx, cy, rGroupArc, -87, 87)}
                      fill="none"
                      stroke="#0284c7"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                    />

                    {/* Central Hub */}
                    <circle
                      cx={cx}
                      cy={cy}
                      r={rHub}
                      fill="var(--bg-surface)"
                      stroke="var(--border-strong)"
                      strokeWidth="1.25"
                    />
                    <text
                      x={cx}
                      y={cy + 3}
                      textAnchor="middle"
                      className="fill-[var(--ink-primary)] text-[18px] font-extrabold tabular-nums"
                    >
                      {engagementStats.total}
                    </text>
                    <text
                      x={cx}
                      y={cy + 15}
                      textAnchor="middle"
                      className="fill-[var(--ink-muted)] text-[8px] font-bold uppercase tracking-wider"
                    >
                      {engagementView === 'generados'
                        ? 'Generados'
                        : engagementView === 'recibidos'
                        ? 'Recibidos'
                        : 'Totales'}
                    </text>
                  </svg>
                );
              };

              const renderEngagementFooter = () => {
                const focused = activeEngChannelKey
                  ? engagementStats.channels.find((c) => c.key === activeEngChannelKey) || null
                  : null;
                if (focused) {
                  const Icon = focused.icon;
                  return (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] w-full">
                      <div className="flex items-center gap-2 font-bold text-[var(--ink-primary)]">
                        <Icon
                          className={`w-3.5 h-3.5 ${
                            focused.group === 'social'
                              ? 'text-[#7e6bc4] dark:text-[#BFB2EA]'
                              : 'text-[#0284c7] dark:text-sky-400'
                          }`}
                        />
                        <span>{focused.name}</span>
                        <span className="text-[var(--ink-muted)] font-medium">
                          · {focused.group === 'social' ? 'Red Social' : 'Canal Tradicional'}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 tabular-nums text-[var(--ink-secondary)]">
                        <span>
                          Gen: <strong className="text-[var(--ink-primary)]">{focused.generadosCount}</strong>
                        </span>
                        <span>
                          Rec: <strong className="text-[var(--ink-primary)]">{focused.recibidosCount}</strong>
                        </span>
                        <span>
                          Sin contacto:{' '}
                          <strong
                            className={
                              focused.daysSince !== null && focused.daysSince > 6
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-[var(--ink-primary)]'
                            }
                          >
                            {focused.daysSince !== null ? `${focused.daysSince}d` : 'Sin registros'}
                          </strong>
                        </span>
                      </div>
                    </div>
                  );
                }
                return (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--ink-secondary)] w-full">
                    <span>
                      Canal líder:{' '}
                      <strong className="text-[var(--ink-primary)]">
                        {engagementStats.topCh.name} ({engagementStats.topCh.count})
                      </strong>
                    </span>
                    <span className="font-semibold text-[var(--ink-primary)] tabular-nums">
                      Último contacto hace {engagementStats.minDays}{' '}
                      {engagementStats.minDays === 1 ? 'día' : 'días'}
                    </span>
                  </div>
                );
              };

              return (
                <>
                  <div className="mb-3.5">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5 mb-3">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h2 className="text-sm sm:text-base font-bold text-[var(--ink-primary)] tracking-tight">
                            Engagement &amp; Origen de Contactos
                          </h2>
                          <StatusDotBadge
                            label={
                              engagementStats.alertChannelsCount > 0
                                ? `${engagementStats.alertChannelsCount} canal${engagementStats.alertChannelsCount > 1 ? 'es' : ''} > 6d`
                                : 'Salud Óptima'
                            }
                            tone={engagementStats.alertChannelsCount > 0 ? 'amber' : 'emerald'}
                          />
                        </div>
                        <p className="text-[11px] text-[var(--ink-secondary)] mt-0.5">
                          Cada segmento = medio · N° contactos · Días sin contacto
                        </p>
                      </div>

                      {/* 3 View Switcher Buttons + Expand Button */}
                      <div className="flex items-center gap-1.5 self-start shrink-0">
                        <div className="inline-flex p-1 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)]">
                          {(
                            [
                              ['generados', 'Generados'],
                              ['recibidos', 'Recibidos'],
                              ['totales', 'Totales'],
                            ] as const
                          ).map(([key, label]) => (
                            <button
                              key={key}
                              type="button"
                              onClick={() => setEngagementView(key)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer whitespace-nowrap ${
                                engagementView === key
                                  ? 'bg-indigo-600 text-white shadow-xs'
                                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                              }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                        <IconActionBtn
                          icon={Maximize2}
                          title="Expandir al 50% de pantalla"
                          onClick={() => setExpandedPanel('engagement')}
                        />
                      </div>
                    </div>

                    {/* Group Color Legend */}
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5 text-[11px]">
                      <div className="flex flex-wrap items-center gap-4">
                        <span className="inline-flex items-center gap-1.5 text-[var(--ink-secondary)] font-semibold">
                          <span className="w-2.5 h-2.5 rounded-sm bg-[#7e6bc4]" />
                          <span>Redes Sociales</span>
                          <span className="font-bold text-[var(--ink-primary)] tabular-nums">
                            ({engagementStats.socialTotal})
                          </span>
                        </span>
                        <span className="inline-flex items-center gap-1.5 text-[var(--ink-secondary)] font-semibold">
                          <span className="w-2.5 h-2.5 rounded-sm bg-[#0284c7]" />
                          <span>Canales Tradicionales</span>
                          <span className="font-bold text-[var(--ink-primary)] tabular-nums">
                            ({engagementStats.tradicionalTotal})
                          </span>
                        </span>
                      </div>
                      <span className="inline-flex items-center gap-1.5 text-[10px] text-[var(--ink-muted)] font-medium">
                        <span className="w-2 h-2 rounded-full border-2 border-amber-500" />
                        <span>&gt; 6d sin contacto</span>
                      </span>
                    </div>

                    {/* Polar Segmented Chart */}
                    <div className="bg-[var(--bg-well)] rounded-xl border border-[var(--border-subtle)] p-2 sm:p-3">
                      {renderPolarChart(false)}
                    </div>
                  </div>

                  {/* Dynamic Footer: Active Channel Breakdown OR Global Summary */}
                  <div className="mt-auto pt-3 border-t border-[var(--border-subtle)]">
                    {renderEngagementFooter()}
                  </div>
                </>
              );
            })()}
          </SemanticCard>
        </section>

        {/* SECTION 6: AVANCE DE PROYECTOS & FRAMEWORK OUTSIDE CO. */}
        <section id="dash-sec-progress" className="lg:col-span-6 scroll-mt-28 flex">
          <SemanticCard accent="indigo" className="p-4 sm:p-5 w-full flex flex-col">
            <div className="mb-4">
              <div className="flex items-start justify-between gap-2 mb-3.5">
                <div className="min-w-0">
                  <h2 className="text-sm sm:text-base font-bold text-[var(--ink-primary)] tracking-tight">
                    Avance de Proyectos & Framework
                  </h2>
                  <p className="text-[11px] text-[var(--ink-secondary)] mt-0.5 truncate">
                    {filteredProyectos.length === 1 && frameworkProgress.focusProyecto
                      ? `${frameworkProgress.focusProyecto.cliente} — ${frameworkProgress.focusProyecto.iniciativa}`
                      : `Promedio ponderado de ${filteredProyectos.length} iniciativas en cartera`}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <span className="text-xl sm:text-2xl font-extrabold text-[var(--ink-primary)] tabular-nums">
                    {frameworkProgress.avgPercent}%
                  </span>
                  <span className="block text-[9px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                    Avance Global
                  </span>
                </div>
              </div>

              {frameworkProgress.focusProyecto && (
                <div className="bg-[var(--bg-well)] rounded-xl p-3 border border-[var(--border-subtle)] mb-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-8 h-8 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-indigo-600 dark:text-[#BFB2EA] flex items-center justify-center shrink-0">
                        <Flag className="w-3.5 h-3.5" />
                      </span>
                      <div className="min-w-0">
                        <span className="text-[9px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                          Iniciativa foco · {frameworkProgress.focusProyecto.cliente}
                        </span>
                        <div className="text-xs sm:text-sm font-bold text-[var(--ink-primary)] truncate">
                          {frameworkProgress.focusProyecto.hitoFacturacion ||
                            frameworkProgress.focusProyecto.iniciativa}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[11px] font-semibold text-[var(--ink-secondary)] tabular-nums">
                        {frameworkProgress.focusProyecto.fechaEntrega
                          ? formatDateDisplay(frameworkProgress.focusProyecto.fechaEntrega)
                          : 'Sin fecha'}
                      </span>
                      <IconActionBtn
                        icon={Pencil}
                        title="Editar proyecto foco"
                        onClick={() => onEditProyecto(frameworkProgress.focusProyecto!.id)}
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Unified 5-stage Outside Framework Tracker (single real-progress bar passing beneath nodes) */}
              <div className="bg-[var(--bg-well)] rounded-xl p-3.5 sm:p-4 border border-[var(--border-subtle)]">
                <div className="flex items-center justify-between gap-2 mb-4 text-[11px]">
                  <span className="font-semibold text-[var(--ink-secondary)]">
                    Progreso Framework Outside
                  </span>
                  <span className="font-bold text-indigo-600 dark:text-[#BFB2EA] tabular-nums">
                    Etapa {frameworkProgress.activeStageNum} · {OUTSIDE_STAGES[frameworkProgress.activeStageNum - 1]?.short} · {frameworkProgress.avgPercent}%
                  </span>
                </div>

                {/* Node row with unified real-progress rail passing underneath (z-0 under z-10 nodes) */}
                <div className="relative grid grid-cols-5 items-center mb-2.5">
                  <div
                    role="progressbar"
                    aria-valuenow={frameworkProgress.avgPercent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={`Progreso Framework Outside: ${frameworkProgress.avgPercent}%`}
                    title={`Avance real: ${frameworkProgress.avgPercent}%`}
                    className="absolute left-[10%] right-[10%] top-1/2 -translate-y-1/2 h-2 rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-hidden z-0"
                  >
                    <div
                      className="h-full rounded-full bg-indigo-600 dark:bg-[#7e6bc4] transition-all duration-500"
                      style={{ width: `${Math.min(100, Math.max(0, frameworkProgress.avgPercent))}%` }}
                    />
                  </div>

                  {OUTSIDE_STAGES.map((st) => {
                    const isDone = st.num < frameworkProgress.activeStageNum;
                    const isCurrent = st.num === frameworkProgress.activeStageNum;

                    return (
                      <div key={st.num} className="relative z-10 flex justify-center">
                        {isDone ? (
                          <div
                            title={`${st.short} (${st.full})`}
                            className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-indigo-600 dark:bg-[#7e6bc4] text-white flex items-center justify-center font-bold text-xs shadow-xs"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </div>
                        ) : isCurrent ? (
                          <div
                            title={`Etapa actual: ${st.short}`}
                            className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[var(--bg-surface)] text-indigo-600 dark:text-[#BFB2EA] border-2 border-indigo-600 dark:border-[#BFB2EA] flex items-center justify-center font-extrabold text-xs tabular-nums shadow-xs"
                          >
                            {st.num}
                          </div>
                        ) : (
                          <div
                            title={`${st.short} (${st.full})`}
                            className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-[var(--bg-surface)] text-[var(--ink-muted)] border border-[var(--border-subtle)] flex items-center justify-center font-semibold text-xs tabular-nums"
                          >
                            {st.num}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Aligned stage labels */}
                <div className="grid grid-cols-5">
                  {OUTSIDE_STAGES.map((st) => {
                    const isDone = st.num < frameworkProgress.activeStageNum;
                    const isCurrent = st.num === frameworkProgress.activeStageNum;

                    return (
                      <div key={st.num} className="text-center px-0.5">
                        <span
                          className={`block text-[10px] sm:text-[11px] leading-tight ${
                            isCurrent
                              ? 'font-extrabold text-indigo-600 dark:text-[#BFB2EA]'
                              : isDone
                              ? 'font-bold text-[var(--ink-primary)]'
                              : 'font-medium text-[var(--ink-muted)]'
                          }`}
                        >
                          {st.num}. {st.short}
                        </span>
                        <span className="text-[9px] text-[var(--ink-muted)] hidden sm:block mt-0.5">
                          {st.full}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="mt-auto pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2 text-[11px]">
              <div className="flex items-center gap-2 text-[var(--ink-primary)] min-w-0">
                <span className="w-6 h-6 rounded-lg bg-[var(--bg-well)] border border-[var(--border-subtle)] flex items-center justify-center shrink-0 text-indigo-600 dark:text-[#BFB2EA]">
                  <ArrowRight className="w-3 h-3" />
                </span>
                <span className="font-medium truncate">
                  {frameworkProgress.focusProyecto?.proximoPaso || 'Sin próximo paso registrado'}
                </span>
              </div>
              <span className="font-bold text-[var(--ink-secondary)] shrink-0 tabular-nums">
                {frameworkProgress.activeStageNum} / 5 etapas
              </span>
            </div>
          </SemanticCard>
        </section>
      </div>

      {/* FLOATING SECTION NAVIGATOR (MOBILE/TABLET ONLY — HIDDEN ON DESKTOP) */}
      <div
        aria-label="Navegación rápida entre secciones"
        className="md:hidden fixed bottom-4 right-3 z-40 flex flex-col items-center gap-1.5 bg-[var(--bg-surface)]/95 backdrop-blur-md text-[var(--ink-primary)] p-1.5 rounded-2xl shadow-lg border border-[var(--border-strong)]"
      >
        <button
          type="button"
          onClick={() => navigateSection(-1)}
          disabled={activeSectionIdx <= 0}
          className="w-8 h-8 rounded-xl bg-[var(--bg-well)] hover:bg-indigo-600 hover:text-white disabled:opacity-35 disabled:pointer-events-none flex items-center justify-center transition cursor-pointer"
          title="Subir a la sección anterior"
          aria-label="Sección anterior"
        >
          <ChevronUp className="w-4 h-4" />
        </button>
        <div className="px-1 py-0.5 text-center leading-none">
          <span className="text-[10px] font-extrabold tracking-tight text-indigo-600 dark:text-[#BFB2EA] tabular-nums">
            {activeSectionIdx + 1}/{sectionIds.length}
          </span>
        </div>
        <button
          type="button"
          onClick={() => navigateSection(1)}
          disabled={activeSectionIdx >= sectionIds.length - 1}
          className="w-8 h-8 rounded-xl bg-[var(--bg-well)] hover:bg-indigo-600 hover:text-white disabled:opacity-35 disabled:pointer-events-none flex items-center justify-center transition cursor-pointer"
          title="Avanzar a la siguiente sección"
          aria-label="Siguiente sección"
        >
          <ChevronDown className="w-4 h-4" />
        </button>
      </div>

      {/* EXPANDED 50% SCREEN PANEL FOR FOLLOW UP, ACTIVITY, ENGAGEMENT OR PIPELINE */}
      {expandedPanel && (
        <div
          className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex justify-end"
          onMouseDown={(e) => {
            expandBackdropDownRef.current = e.target === e.currentTarget;
          }}
          onClick={(e) => {
            if (expandBackdropDownRef.current && e.target === e.currentTarget) {
              setExpandedPanel(null);
            }
            expandBackdropDownRef.current = false;
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={
              expandedPanel === 'followup'
                ? 'Follow Up Expandido'
                : expandedPanel === 'activity'
                ? 'Activity Expandido'
                : expandedPanel === 'engagement'
                ? 'Engagement Expandido'
                : 'Pipeline Comercial Expandido'
            }
            className="w-full md:w-[50vw] h-full bg-[var(--bg-surface)] border-l border-[var(--border-strong)] p-5 sm:p-6 flex flex-col justify-between shadow-2xl overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3 border-b border-[var(--border-subtle)] pb-4 shrink-0">
              <div className="min-w-0">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-[#BFB2EA]">
                  {expandedPanel === 'followup'
                    ? `Agenda Comercial · ${followUpItems.length} seguimientos`
                    : expandedPanel === 'activity'
                    ? `Bitácora Reciente · ${activityStats.items.length} registros`
                    : expandedPanel === 'engagement'
                    ? `Interacción Multicanal · ${engagementStats.total} comunicaciones`
                    : `Pipeline Comercial · ${filteredProyectos.length} proyectos · ${formatShortCLP(pipelineMetrics.stage1Total)}`}
                </span>
                <h3 className="text-base sm:text-lg font-extrabold text-[var(--ink-primary)] tracking-tight mt-0.5">
                  {expandedPanel === 'followup'
                    ? 'Follow Up'
                    : expandedPanel === 'activity'
                    ? 'Activity · Última Semana'
                    : expandedPanel === 'engagement'
                    ? 'Engagement & Origen de Contactos'
                    : 'Pipeline Comercial & Conversión'}
                </h3>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {expandedPanel === 'followup' && (
                  <div className="inline-flex p-1 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] mr-1">
                    <button
                      type="button"
                      onClick={() => setFollowUpView('list')}
                      title="Vista Lista"
                      className={`p-1.5 rounded-lg transition cursor-pointer ${
                        followUpView === 'list'
                          ? 'bg-indigo-600 text-white shadow-xs'
                          : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                      }`}
                    >
                      <List className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setFollowUpView('calendar')}
                      title="Vista Calendario"
                      className={`p-1.5 rounded-lg transition cursor-pointer ${
                        followUpView === 'calendar'
                          ? 'bg-indigo-600 text-white shadow-xs'
                          : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                      }`}
                    >
                      <CalendarIcon className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
                {expandedPanel === 'engagement' && (
                  <div className="inline-flex p-1 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] mr-1">
                    {(
                      [
                        ['generados', 'Generados'],
                        ['recibidos', 'Recibidos'],
                        ['totales', 'Totales'],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setEngagementView(key)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer whitespace-nowrap ${
                          engagementView === key
                            ? 'bg-indigo-600 text-white shadow-xs'
                            : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                )}
                {expandedPanel === 'pipeline' && (
                  <button
                    type="button"
                    onClick={() => setPipelineFlipped((f) => !f)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[var(--bg-well)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] text-[11px] font-bold text-[var(--ink-primary)] mr-1 cursor-pointer whitespace-nowrap"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5 text-indigo-600 dark:text-[#BFB2EA]" />
                    <span>{pipelineFlipped ? 'Ver Flujo' : 'Ver Listado'}</span>
                  </button>
                )}
                <IconActionBtn
                  icon={Minimize2}
                  size="md"
                  title="Contraer panel"
                  onClick={() => setExpandedPanel(null)}
                />
                <IconActionBtn
                  icon={X}
                  size="md"
                  title="Cerrar (Esc)"
                  onClick={() => setExpandedPanel(null)}
                />
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto custom-scrollbar py-4 pr-1 space-y-3">
              {expandedPanel === 'followup' ? (
                <>
                  <div className="flex items-center gap-1.5 bg-[var(--bg-well)] p-1 rounded-xl border border-[var(--border-subtle)]">
                    <button
                      type="button"
                      onClick={() => setFollowUpHorizon(7)}
                      className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                        followUpHorizon === 7
                          ? 'bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-xs border border-[var(--border-subtle)]'
                          : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                      }`}
                    >
                      Esta semana (7d)
                    </button>
                    <button
                      type="button"
                      onClick={() => setFollowUpHorizon(15)}
                      className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                        followUpHorizon === 15
                          ? 'bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-xs border border-[var(--border-subtle)]'
                          : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                      }`}
                    >
                      Próximos 15 días
                    </button>
                  </div>

                  {followUpView === 'list' ? (
                    <div key="followup-expanded-list" className="space-y-2.5">
                      {followUpItems.length === 0 ? (
                        <div className="p-8 text-center rounded-xl bg-[var(--bg-well)] border border-dashed border-[var(--border-subtle)] text-xs text-[var(--ink-secondary)]">
                          Sin seguimientos programados en este rango.
                        </div>
                      ) : (
                        followUpItems.map((item, idx) => {
                          const ChannelIcon =
                            item.channel === 'whatsapp'
                              ? MessageCircle
                              : item.channel === 'telefono'
                              ? Phone
                              : item.channel === 'reunion'
                              ? Users
                              : Mail;
                          const iconTone =
                            item.channel === 'whatsapp'
                              ? 'emerald'
                              : item.channel === 'telefono'
                              ? 'sky'
                              : item.channel === 'reunion'
                              ? 'violet'
                              : 'indigo';

                          return (
                            <div
                              key={`${item.id}-${idx}`}
                              onClick={() => setDetailFollowUp(item)}
                              className="p-3.5 rounded-xl bg-[var(--bg-well)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] transition flex items-start justify-between gap-3 cursor-pointer"
                            >
                              <div className="min-w-0 flex-1 space-y-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span
                                    className={`text-[10px] font-bold tabular-nums ${
                                      item.urgent
                                        ? 'bg-indigo-600 text-white px-2 py-0.5 rounded-md'
                                        : 'text-[var(--ink-secondary)]'
                                    }`}
                                  >
                                    {item.dayLabel}
                                  </span>
                                  {item.urgent && (
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-[#BFB2EA]">
                                      Prioritario
                                    </span>
                                  )}
                                  <span className="text-[11px] font-mono text-[var(--ink-muted)]">
                                    {formatDateDisplay(item.date)}
                                  </span>
                                </div>
                                <div className="text-sm font-bold text-[var(--ink-primary)]">{item.cliente}</div>
                                <p className="text-xs text-[var(--ink-secondary)] leading-relaxed">{item.motivo}</p>
                              </div>

                              <div className="flex items-center gap-1.5 shrink-0">
                                <IconActionBtn
                                  icon={ChannelIcon}
                                  tone={iconTone}
                                  title={
                                    item.channel === 'whatsapp'
                                      ? 'Enviar WhatsApp'
                                      : item.channel === 'mail'
                                      ? 'Enviar Correo'
                                      : 'Ver compromiso'
                                  }
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (item.channel === 'whatsapp') onOpenWhatsApp(item.cliente, item.proyecto);
                                    else if (item.channel === 'mail') onOpenEmail(item.cliente, item.proyecto);
                                    else setDetailFollowUp(item);
                                  }}
                                />
                                <IconActionBtn
                                  icon={Pencil}
                                  title="Editar seguimiento"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (item.rawHito) onEditHito(item.rawHito);
                                    else if (item.rawCom) onEditComunicacion(item.rawCom);
                                  }}
                                />
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  ) : (
                    <div key="followup-expanded-calendar" className="space-y-4">
                      <div className="bg-[var(--bg-well)] rounded-xl p-4 border border-[var(--border-subtle)]">
                        <div className="flex items-center justify-between mb-3">
                          <button
                            type="button"
                            onClick={() => changeCalMonth(-1)}
                            className="p-1.5 rounded-lg hover:bg-[var(--bg-elevated)] text-[var(--ink-primary)] cursor-pointer"
                            aria-label="Mes anterior"
                          >
                            <ChevronLeft className="w-4 h-4" />
                          </button>
                          <span className="text-xs font-bold uppercase tracking-wider text-[var(--ink-primary)]">
                            {monthNames[calMonth]} {calYear}
                          </span>
                          <button
                            type="button"
                            onClick={() => changeCalMonth(1)}
                            className="p-1.5 rounded-lg hover:bg-[var(--bg-elevated)] text-[var(--ink-primary)] cursor-pointer"
                            aria-label="Mes siguiente"
                          >
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="grid grid-cols-7 text-center text-[10px] font-bold text-[var(--ink-muted)] mb-1.5">
                          <span>LUN</span><span>MAR</span><span>MIÉ</span><span>JUE</span><span>VIE</span><span>SÁB</span><span>DOM</span>
                        </div>

                        <div className="grid grid-cols-7 gap-1.5 text-center">
                          {Array.from({ length: startWeekday }).map((_, i) => (
                            <div key={`exp-empty-${i}`} className="h-9" />
                          ))}
                          {Array.from({ length: daysInMonth }).map((_, idx) => {
                            const day = idx + 1;
                            const mm = String(calMonth + 1).padStart(2, '0');
                            const dd = String(day).padStart(2, '0');
                            const dateStr = `${calYear}-${mm}-${dd}`;
                            const isSelected = selectedCalDate === dateStr;
                            const hasEvent = followUpDateSet.has(dateStr);
                            return (
                              <button
                                key={dateStr}
                                type="button"
                                onClick={() => setSelectedCalDate(dateStr)}
                                className={`relative h-9 rounded-lg text-xs font-semibold flex flex-col items-center justify-center transition cursor-pointer ${
                                  isSelected
                                    ? 'bg-indigo-600 text-white font-bold shadow-xs'
                                    : 'text-[var(--ink-primary)] hover:bg-[var(--bg-elevated)]'
                                }`}
                              >
                                <span>{day}</span>
                                {hasEvent && (
                                  <span
                                    className={`w-1.5 h-1.5 rounded-full ${
                                      isSelected ? 'bg-emerald-400' : 'bg-indigo-500 dark:bg-[#BFB2EA]'
                                    }`}
                                  />
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-2 text-xs">
                          <span className="font-bold text-[var(--ink-primary)]">
                            Agenda {formatDateDisplay(selectedCalDate)}
                          </span>
                          <span className="text-[11px] text-[var(--ink-secondary)]">
                            {selectedDayEvents.length} eventos
                          </span>
                        </div>
                        <div className="space-y-2">
                          {selectedDayEvents.length === 0 ? (
                            <div className="p-4 rounded-xl bg-[var(--bg-well)] text-xs text-[var(--ink-muted)] text-center border border-[var(--border-subtle)]">
                              Sin seguimientos este día.
                            </div>
                          ) : (
                            selectedDayEvents.map((ev, idx) => (
                              <div
                                key={`${ev.id}-${idx}`}
                                onClick={() => setDetailFollowUp(ev)}
                                className="p-3 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] flex items-center justify-between gap-2 cursor-pointer hover:bg-[var(--bg-elevated)]"
                              >
                                <div className="min-w-0">
                                  <div className="text-xs font-bold text-[var(--ink-primary)]">{ev.cliente}</div>
                                  <div className="text-xs text-[var(--ink-secondary)] mt-0.5">{ev.motivo}</div>
                                </div>
                                <IconActionBtn
                                  icon={Pencil}
                                  title="Editar"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (ev.rawHito) onEditHito(ev.rawHito);
                                    else if (ev.rawCom) onEditComunicacion(ev.rawCom);
                                  }}
                                />
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </>
              ) : expandedPanel === 'activity' ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                    <span className="px-2.5 py-1 rounded-full bg-[var(--bg-well)] border border-[var(--border-subtle)] text-indigo-600 dark:text-[#BFB2EA]">
                      {activityStats.reunions} Reuniones
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-[var(--bg-well)] border border-[var(--border-subtle)] text-sky-600 dark:text-sky-400">
                      {activityStats.emails} Emails
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-[var(--bg-well)] border border-[var(--border-subtle)] text-emerald-600 dark:text-emerald-400">
                      {activityStats.comms} Comms
                    </span>
                  </div>

                  {activityStats.items.length === 0 ? (
                    <div className="p-8 text-center rounded-xl bg-[var(--bg-well)] border border-dashed border-[var(--border-subtle)] text-xs text-[var(--ink-secondary)]">
                      No hay actividad registrada para este filtro.
                    </div>
                  ) : (
                    activityStats.items.map((act, idx) => {
                      const low = act.canal.toLowerCase();
                      const Icon = low.includes('whatsapp')
                        ? MessageCircle
                        : low.includes('reuni') || low.includes('workshop')
                        ? Users
                        : low.includes('tel')
                        ? Phone
                        : String(act.resumen).startsWith('[Enviado]')
                        ? Send
                        : Mail;
                      const iconCls = low.includes('whatsapp')
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : low.includes('reuni') || low.includes('workshop') || low.includes('video')
                        ? 'text-violet-600 dark:text-violet-400'
                        : low.includes('tel')
                        ? 'text-sky-600 dark:text-sky-400'
                        : 'text-indigo-600 dark:text-[#BFB2EA]';

                      return (
                        <div
                          key={`${act.id || 'act'}-${idx}`}
                          onClick={() => setDetailActivity(act)}
                          className="p-3.5 rounded-xl bg-[var(--bg-well)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] transition flex items-start gap-3 cursor-pointer"
                        >
                          <div className={`w-9 h-9 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] flex items-center justify-center shrink-0 mt-0.5 ${iconCls}`}>
                            <Icon className="w-4 h-4" />
                          </div>
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="text-xs sm:text-sm font-bold text-[var(--ink-primary)] truncate">
                                  {act.cliente}
                                </span>
                                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--ink-secondary)] shrink-0">
                                  {act.canal}
                                </span>
                              </div>
                              <span className="text-[11px] font-mono text-[var(--ink-muted)] shrink-0">
                                {formatDateDisplay(act.fecha)}
                              </span>
                            </div>
                            <p className="text-xs text-[var(--ink-primary)]/90 leading-relaxed">{act.resumen}</p>
                            {act.acuerdos && (
                              <p className="text-[11px] text-[var(--ink-secondary)] leading-relaxed">
                                Acuerdos: {act.acuerdos}
                              </p>
                            )}
                            {act.proximaAccion && (
                              <p className="text-[11px] font-semibold text-indigo-600 dark:text-[#BFB2EA]">
                                Próx: {act.proximaAccion}
                              </p>
                            )}
                          </div>
                          <IconActionBtn
                            icon={Pencil}
                            title="Editar registro"
                            onClick={(e) => {
                              e.stopPropagation();
                              onEditComunicacion(act);
                            }}
                          />
                        </div>
                      );
                    })
                  )}
                </div>
              ) : expandedPanel === 'engagement' ? (
                <div className="space-y-4">
                  {/* Legend row */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-4">
                      <span className="inline-flex items-center gap-1.5 text-[var(--ink-secondary)] font-semibold">
                        <span className="w-2.5 h-2.5 rounded-sm bg-[#7e6bc4]" />
                        <span>Redes Sociales</span>
                        <span className="font-bold text-[var(--ink-primary)] tabular-nums">
                          ({engagementStats.socialTotal})
                        </span>
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-[var(--ink-secondary)] font-semibold">
                        <span className="w-2.5 h-2.5 rounded-sm bg-[#0284c7]" />
                        <span>Canales Tradicionales</span>
                        <span className="font-bold text-[var(--ink-primary)] tabular-nums">
                          ({engagementStats.tradicionalTotal})
                        </span>
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1.5 text-[11px] text-[var(--ink-muted)] font-medium">
                      <span className="w-2 h-2 rounded-full border-2 border-amber-500" />
                      <span>&gt; 6d sin contacto</span>
                    </span>
                  </div>

                  {/* Large Polar Chart in Expanded Viewer */}
                  {(() => {
                    const cx = 290;
                    const cy = 218;
                    const rHub = 36;
                    const rGroupArc = 41;
                    const rGridStart = 46;
                    const numRings = 7;
                    const ringStep = 13.5;
                    const rOuter = 204;
                    const rLabel = 173;

                    return (
                      <div className="bg-[var(--bg-well)] rounded-xl border border-[var(--border-subtle)] p-3 sm:p-4">
                        <svg
                          viewBox="0 0 580 436"
                          className="w-full h-auto max-h-[420px] select-none overflow-visible"
                          role="img"
                          aria-label="Gráfico polar expandido de Engagement"
                        >
                          <text
                            x="10"
                            y="18"
                            className="fill-[#7e6bc4] dark:fill-[#BFB2EA] text-[9.5px] font-bold uppercase tracking-wider"
                          >
                            Redes Sociales
                          </text>
                          <text
                            x="570"
                            y="18"
                            textAnchor="end"
                            className="fill-[#0284c7] dark:fill-sky-400 text-[9.5px] font-bold uppercase tracking-wider"
                          >
                            Canales Tradicionales
                          </text>
                          <text x="10" y="428" className="fill-[var(--ink-muted)] text-[8.5px] font-medium">
                            Ícono · N° contactos · Días s/contacto
                          </text>
                          <text
                            x="570"
                            y="428"
                            textAnchor="end"
                            className="fill-[var(--ink-muted)] text-[8.5px] font-medium"
                          >
                            Toca un segmento para filtrar detalle
                          </text>

                          {engagementStats.channels.map((ch) => {
                            const startDeg = ch.angleDeg - 18;
                            const endDeg = ch.angleDeg + 18;
                            const blockStartDeg = ch.angleDeg - 16.3;
                            const blockEndDeg = ch.angleDeg + 16.3;
                            const rad = (ch.angleDeg * Math.PI) / 180;
                            const lx = cx + rLabel * Math.cos(rad);
                            const ly = cy + rLabel * Math.sin(rad);

                            const baseColor = ch.group === 'social' ? '#7e6bc4' : '#0284c7';
                            const isSelected = activeEngChannelKey === ch.key;
                            const isDimmed = activeEngChannelKey !== null && !isSelected;
                            const isAlert = ch.daysSince !== null && ch.daysSince > 6;

                            const filledRings =
                              ch.count > 0
                                ? Math.min(
                                    numRings,
                                    Math.max(1, Math.round((ch.count / engagementStats.maxCount) * numRings))
                                  )
                                : 0;

                            const Icon = ch.icon;

                            return (
                              <g
                                key={`exp-${ch.key}`}
                                onClick={() =>
                                  setActiveEngChannelKey((prev) => (prev === ch.key ? null : ch.key))
                                }
                                opacity={isDimmed ? 0.34 : 1}
                                className="cursor-pointer transition-opacity duration-150"
                              >
                                <path
                                  d={describePolarRingSegment(cx, cy, rGridStart, rOuter, startDeg, endDeg)}
                                  fill={isSelected ? baseColor : 'var(--bg-surface)'}
                                  fillOpacity={isSelected ? 0.1 : 0.86}
                                  stroke={isSelected ? baseColor : 'var(--border-subtle)'}
                                  strokeWidth={isSelected ? 1.5 : 0.9}
                                />

                                {Array.from({ length: numRings }).map((_, ringIdx) => {
                                  const rIn = rGridStart + ringIdx * ringStep + 1.5;
                                  const rOut = rGridStart + (ringIdx + 1) * ringStep - 1.5;
                                  const isFilled = ringIdx < filledRings;
                                  const ringRatio = (ringIdx + 1) / numRings;

                                  return (
                                    <path
                                      key={ringIdx}
                                      d={describePolarRingSegment(
                                        cx,
                                        cy,
                                        rIn,
                                        rOut,
                                        blockStartDeg,
                                        blockEndDeg
                                      )}
                                      fill={isFilled ? baseColor : 'var(--bg-well)'}
                                      fillOpacity={
                                        isFilled
                                          ? isSelected
                                            ? 0.72 + ringRatio * 0.28
                                            : 0.65 + ringRatio * 0.3
                                          : 0.65
                                      }
                                    />
                                  );
                                })}

                                {isAlert && (
                                  <path
                                    d={describeSvgArc(cx, cy, rOuter - 1, blockStartDeg, blockEndDeg)}
                                    fill="none"
                                    stroke="#d97706"
                                    strokeWidth="2.75"
                                    strokeLinecap="round"
                                  />
                                )}

                                <g transform={`translate(${lx.toFixed(1)}, ${ly.toFixed(1)})`}>
                                  <Icon
                                    x={-7.5}
                                    y={-19}
                                    width={15}
                                    height={15}
                                    className={
                                      ch.count > 0
                                        ? ch.group === 'social'
                                          ? 'text-[#7e6bc4] dark:text-[#BFB2EA]'
                                          : 'text-[#0284c7] dark:text-sky-400'
                                        : 'text-[var(--ink-muted)]'
                                    }
                                  />
                                  <text
                                    x={0}
                                    y={5.5}
                                    textAnchor="middle"
                                    className={`text-[11.5px] font-extrabold tabular-nums ${
                                      ch.count > 0
                                        ? 'fill-[var(--ink-primary)]'
                                        : 'fill-[var(--ink-muted)]'
                                    }`}
                                  >
                                    {ch.count}
                                  </text>
                                  <text
                                    x={0}
                                    y={17.5}
                                    textAnchor="middle"
                                    className={`text-[9.5px] tabular-nums ${
                                      isAlert
                                        ? 'fill-amber-600 dark:fill-amber-400 font-extrabold'
                                        : 'fill-[var(--ink-muted)] font-semibold'
                                    }`}
                                  >
                                    {ch.daysSince !== null ? `${ch.daysSince}d` : '—'}
                                  </text>
                                </g>
                              </g>
                            );
                          })}

                          <line
                            x1={cx}
                            y1={cy - rOuter - 2}
                            x2={cx}
                            y2={cy - rHub}
                            stroke="var(--border-strong)"
                            strokeWidth="1.75"
                          />
                          <line
                            x1={cx}
                            y1={cy + rHub}
                            x2={cx}
                            y2={cy + rOuter + 2}
                            stroke="var(--border-strong)"
                            strokeWidth="1.75"
                          />
                          <path
                            d={describeSvgArc(cx, cy, rGroupArc, 93, 267)}
                            fill="none"
                            stroke="#7e6bc4"
                            strokeWidth="3.5"
                            strokeLinecap="round"
                          />
                          <path
                            d={describeSvgArc(cx, cy, rGroupArc, -87, 87)}
                            fill="none"
                            stroke="#0284c7"
                            strokeWidth="3.5"
                            strokeLinecap="round"
                          />

                          <circle
                            cx={cx}
                            cy={cy}
                            r={rHub}
                            fill="var(--bg-surface)"
                            stroke="var(--border-strong)"
                            strokeWidth="1.25"
                          />
                          <text
                            x={cx}
                            y={cy + 3}
                            textAnchor="middle"
                            className="fill-[var(--ink-primary)] text-[18px] font-extrabold tabular-nums"
                          >
                            {engagementStats.total}
                          </text>
                          <text
                            x={cx}
                            y={cy + 15}
                            textAnchor="middle"
                            className="fill-[var(--ink-muted)] text-[8px] font-bold uppercase tracking-wider"
                          >
                            {engagementView === 'generados'
                              ? 'Generados'
                              : engagementView === 'recibidos'
                              ? 'Recibidos'
                              : 'Totales'}
                          </text>
                        </svg>
                      </div>
                    );
                  })()}

                  {/* Two-column group breakdown table in Expanded Viewer */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {(
                      [
                        ['social', 'Redes Sociales', '#7e6bc4'],
                        ['tradicional', 'Canales Tradicionales', '#0284c7'],
                      ] as const
                    ).map(([groupKey, groupTitle, groupColor]) => {
                      const groupChannels = engagementStats.channels.filter((c) => c.group === groupKey);
                      return (
                        <div
                          key={groupKey}
                          className="rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] overflow-hidden"
                        >
                          <div className="px-3.5 py-2 border-b border-[var(--border-subtle)] flex items-center justify-between text-xs font-bold">
                            <span className="inline-flex items-center gap-2 text-[var(--ink-primary)]">
                              <span
                                className="w-2.5 h-2.5 rounded-sm shrink-0"
                                style={{ backgroundColor: groupColor }}
                              />
                              <span>{groupTitle}</span>
                            </span>
                            <span className="text-[var(--ink-muted)] tabular-nums">
                              {groupKey === 'social'
                                ? engagementStats.socialTotal
                                : engagementStats.tradicionalTotal}
                            </span>
                          </div>
                          <div className="divide-y divide-[var(--border-subtle)]">
                            {groupChannels.map((ch) => {
                              const Icon = ch.icon;
                              const isSelected = activeEngChannelKey === ch.key;
                              const isAlert = ch.daysSince !== null && ch.daysSince > 6;
                              return (
                                <button
                                  key={ch.key}
                                  type="button"
                                  onClick={() =>
                                    setActiveEngChannelKey((prev) => (prev === ch.key ? null : ch.key))
                                  }
                                  className={`w-full px-3.5 py-2 flex items-center justify-between gap-2 text-left text-xs transition cursor-pointer ${
                                    isSelected
                                      ? 'bg-indigo-600/10 dark:bg-indigo-500/15'
                                      : 'hover:bg-[var(--bg-elevated)]'
                                  }`}
                                >
                                  <div className="flex items-center gap-2 min-w-0">
                                    <Icon
                                      className={`w-3.5 h-3.5 shrink-0 ${
                                        ch.group === 'social'
                                          ? 'text-[#7e6bc4] dark:text-[#BFB2EA]'
                                          : 'text-[#0284c7] dark:text-sky-400'
                                      }`}
                                    />
                                    <span className="font-semibold text-[var(--ink-primary)] truncate">
                                      {ch.name}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-3 text-[11px] tabular-nums shrink-0">
                                    <span className="text-[var(--ink-muted)]">
                                      G:{ch.generadosCount} / R:{ch.recibidosCount}
                                    </span>
                                    <span className="font-extrabold text-[var(--ink-primary)] w-6 text-right">
                                      {ch.count}
                                    </span>
                                    <span
                                      className={`w-8 text-right font-bold ${
                                        isAlert
                                          ? 'text-amber-600 dark:text-amber-400'
                                          : 'text-[var(--ink-muted)]'
                                      }`}
                                    >
                                      {ch.daysSince !== null ? `${ch.daysSince}d` : '—'}
                                    </span>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* 3 Stage Summary Boxes */}
                  <div className="grid grid-cols-3 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setPipelineStageFilter((f) => (f === 'lead' ? 'all' : 'lead'))}
                      className={`text-left rounded-xl p-3 border transition cursor-pointer ${
                        pipelineStageFilter === 'lead'
                          ? 'bg-indigo-600/10 border-indigo-500'
                          : 'bg-[var(--bg-well)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                        1. Leads Calificados
                      </div>
                      <div className="text-base sm:text-lg font-extrabold text-[var(--ink-primary)] mt-0.5 tabular-nums">
                        {formatShortCLP(pipelineMetrics.stage1Total)}
                      </div>
                      <div className="text-[11px] text-indigo-600 dark:text-[#BFB2EA] font-semibold mt-0.5">
                        {pipelineMetrics.leads.length} lead{pipelineMetrics.leads.length === 1 ? '' : 's'}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPipelineStageFilter((f) => (f === 'open_deal' ? 'all' : 'open_deal'))}
                      className={`text-left rounded-xl p-3 border transition cursor-pointer ${
                        pipelineStageFilter === 'open_deal'
                          ? 'bg-indigo-600/10 border-indigo-500'
                          : 'bg-[var(--bg-well)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                          2. Propuesta
                        </span>
                        <span className="text-[10px] font-bold text-indigo-600 dark:text-[#BFB2EA] tabular-nums">
                          {pipelineMetrics.conv1to2}%
                        </span>
                      </div>
                      <div className="text-base sm:text-lg font-extrabold text-[var(--ink-primary)] mt-0.5 tabular-nums">
                        {formatShortCLP(pipelineMetrics.stage2Total)}
                      </div>
                      <div className="text-[11px] text-[var(--ink-secondary)] font-medium mt-0.5">
                        {pipelineMetrics.openDeals.length} activas
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPipelineStageFilter((f) => (f === 'won' ? 'all' : 'won'))}
                      className={`text-left rounded-xl p-3 border transition cursor-pointer ${
                        pipelineStageFilter === 'won'
                          ? 'bg-indigo-600/10 border-indigo-500'
                          : 'bg-[var(--bg-well)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--ink-muted)]">
                          3. Cierre
                        </span>
                        <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                          {pipelineMetrics.conv2to3}%
                        </span>
                      </div>
                      <div className="text-base sm:text-lg font-extrabold text-indigo-600 dark:text-[#BFB2EA] mt-0.5 tabular-nums">
                        {formatShortCLP(pipelineMetrics.stage3Total)}
                      </div>
                      <div className="text-[11px] text-[var(--ink-secondary)] font-medium mt-0.5">
                        {pipelineMetrics.wonDeals.length} ganado{pipelineMetrics.wonDeals.length === 1 ? '' : 's'}
                      </div>
                    </button>
                  </div>

                  {/* Sankey Visual */}
                  {!pipelineFlipped && (
                    <div className="relative w-full h-[185px] rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] overflow-hidden select-none">
                      <svg viewBox="0 0 800 220" preserveAspectRatio="none" className="w-full h-full block">
                        <line x1="270" y1="6" x2="270" y2="214" stroke="currentColor" className="text-[var(--border-strong)]" strokeDasharray="4 4" strokeWidth="1" />
                        <line x1="540" y1="6" x2="540" y2="214" stroke="currentColor" className="text-[var(--border-strong)]" strokeDasharray="4 4" strokeWidth="1" />
                        <path className="ribbon-path" fill="#64748b" fillOpacity="0.38" d={pipelineMetrics.pathCold} />
                        <path className="ribbon-path" fill="#7e6bc4" fillOpacity="0.68" d={pipelineMetrics.pathWarm} />
                        <path className="ribbon-path" fill="#4f46e5" fillOpacity="0.88" d={pipelineMetrics.pathHot} />
                      </svg>
                      <div className="absolute inset-0 pointer-events-none">
                        <div
                          style={{ top: pipelineMetrics.topB1Hot, transform: 'translateY(-50%)' }}
                          className="absolute left-3 px-2 py-0.5 rounded-full bg-[var(--bg-surface)]/95 text-indigo-600 dark:text-[#BFB2EA] text-[10px] font-bold border border-[var(--border-strong)] shadow-xs whitespace-nowrap tabular-nums"
                        >
                          {pipelineMetrics.pctHot}% Hot · {formatShortCLP(pipelineMetrics.hotVal)}
                        </div>
                        <div
                          style={{ top: pipelineMetrics.topB1Warm, transform: 'translateY(-50%)' }}
                          className="absolute left-3 px-2 py-0.5 rounded-full bg-[var(--bg-surface)]/95 text-[var(--ink-primary)] text-[10px] font-bold border border-[var(--border-subtle)] shadow-xs whitespace-nowrap tabular-nums"
                        >
                          {pipelineMetrics.pctWarm}% Warm · {formatShortCLP(pipelineMetrics.warmVal)}
                        </div>
                        <div
                          style={{ top: pipelineMetrics.topB1Cold, transform: 'translateY(-50%)' }}
                          className="absolute left-3 px-2 py-0.5 rounded-full bg-[var(--bg-surface)]/95 text-[var(--ink-secondary)] text-[10px] font-bold border border-[var(--border-subtle)] shadow-xs whitespace-nowrap tabular-nums"
                        >
                          {pipelineMetrics.pctCold}% Exploración · {formatShortCLP(pipelineMetrics.coldVal)}
                        </div>
                        <div
                          style={{ top: pipelineMetrics.topB3Win, transform: 'translateY(-50%)' }}
                          className="absolute right-3 px-2.5 py-1 rounded-full bg-indigo-600 text-white text-[10px] font-extrabold shadow-sm whitespace-nowrap tabular-nums"
                        >
                          {formatShortCLP(pipelineMetrics.stage3Total)}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Stage Filter Tabs */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="inline-flex p-1 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)]">
                      {(
                        [
                          ['all', 'Todos', pipelineRows.length],
                          ['lead', 'Leads Calificados', pipelineMetrics.leads.length],
                          ['open_deal', 'Propuesta', pipelineMetrics.openDeals.length],
                          ['won', 'Cierre', pipelineMetrics.wonDeals.length],
                        ] as const
                      ).map(([key, label, count]) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setPipelineStageFilter(key)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer whitespace-nowrap tabular-nums ${
                            pipelineStageFilter === key
                              ? 'bg-indigo-600 text-white shadow-xs'
                              : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                          }`}
                        >
                          {label} ({count})
                        </button>
                      ))}
                    </div>
                    <span className="text-[11px] text-[var(--ink-muted)] font-medium">
                      {visiblePipelineRows.length} proyectos listados
                    </span>
                  </div>

                  {/* Full Pipeline Project Table */}
                  <div className="rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[10px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                            <th className="py-2.5 px-3">Pipeline</th>
                            <th className="py-2.5 px-2.5">Cliente</th>
                            <th className="py-2.5 px-2.5">Proyecto</th>
                            {canViewFinanzas && <th className="py-2.5 px-2.5 text-right">Monto</th>}
                            <th className="py-2.5 px-2.5 text-right">Días últ. com.</th>
                            <th className="py-2.5 px-2.5 text-right">Estado Temp.</th>
                            <th className="py-2.5 px-2.5 text-right" aria-label="Editar" />
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--border-subtle)] text-xs">
                          {visiblePipelineRows.length === 0 ? (
                            <tr>
                              <td colSpan={canViewFinanzas ? 7 : 6} className="py-8 text-center text-[var(--ink-muted)]">
                                No hay proyectos en esta etapa del Pipeline.
                              </td>
                            </tr>
                          ) : (
                            visiblePipelineRows.map((row) => {
                              const daysAlert = row.daysSinceCom !== null && row.daysSinceCom > 6;
                              const tempColor =
                                row.temp === 'hot'
                                  ? 'text-indigo-600 dark:text-[#BFB2EA]'
                                  : row.temp === 'warm'
                                  ? 'text-violet-600 dark:text-violet-300'
                                  : 'text-[var(--ink-secondary)]';
                              const dotBg =
                                row.temp === 'hot'
                                  ? 'bg-[#4f46e5]'
                                  : row.temp === 'warm'
                                  ? 'bg-[#7e6bc4]'
                                  : 'bg-slate-500';
                              const stageColor =
                                row.bucket === 'won'
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : row.bucket === 'open_deal'
                                  ? 'text-indigo-600 dark:text-[#BFB2EA]'
                                  : 'text-sky-600 dark:text-sky-400';

                              return (
                                <tr
                                  key={`exp-pipe-${row.proyecto.id}`}
                                  onClick={() => {
                                    setExpandedPanel(null);
                                    onEditProyecto(row.proyecto.id);
                                  }}
                                  className="hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer"
                                >
                                  <td className={`py-2.5 px-3 font-bold whitespace-nowrap text-[11px] ${stageColor}`}>
                                    {row.stageLabel}
                                  </td>
                                  <td className="py-2.5 px-2.5 font-semibold text-[var(--ink-primary)] whitespace-nowrap">
                                    {row.proyecto.cliente}
                                  </td>
                                  <td className="py-2.5 px-2.5 min-w-[160px] max-w-[220px]">
                                    <div className="font-semibold text-[var(--ink-primary)] truncate">
                                      {row.proyecto.iniciativa}
                                    </div>
                                    <div className="text-[10px] font-mono text-[var(--ink-muted)]">
                                      {row.proyecto.id} · {row.proyecto.estado}
                                    </div>
                                  </td>
                                  {canViewFinanzas && (
                                    <td className="py-2.5 px-2.5 text-right font-bold text-[var(--ink-primary)] whitespace-nowrap tabular-nums">
                                      {formatCLP(row.proyecto.honorarios)}
                                    </td>
                                  )}
                                  <td className="py-2.5 px-2.5 text-right whitespace-nowrap tabular-nums">
                                    <span
                                      className={`font-bold ${
                                        daysAlert
                                          ? 'text-amber-600 dark:text-amber-400'
                                          : 'text-[var(--ink-primary)]'
                                      }`}
                                    >
                                      {row.daysSinceCom !== null ? `${row.daysSinceCom}d` : 'Sin reg.'}
                                    </span>
                                    {row.lastComDate && (
                                      <span className="block text-[10px] font-mono text-[var(--ink-muted)]">
                                        {formatDateDisplay(row.lastComDate)}
                                      </span>
                                    )}
                                  </td>
                                  <td className="py-2.5 px-2.5 text-right whitespace-nowrap">
                                    <span className={`inline-flex items-center gap-1.5 font-bold text-[11px] ${tempColor}`}>
                                      <span className={`w-2 h-2 rounded-full ${dotBg}`} />
                                      <span>{row.tempLabel}</span>
                                    </span>
                                  </td>
                                  <td className="py-2.5 px-2.5 text-right">
                                    <IconActionBtn
                                      icon={Pencil}
                                      title="Editar proyecto"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setExpandedPanel(null);
                                        onEditProyecto(row.proyecto.id);
                                      }}
                                    />
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2 text-xs shrink-0">
              {expandedPanel === 'followup' ? (
                <button
                  type="button"
                  onClick={onCreateHito}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Agendar nuevo hito</span>
                </button>
              ) : expandedPanel === 'activity' ? (
                <span className="text-[11px] text-[var(--ink-secondary)]">
                  Mostrando {activityStats.items.length} interacciones recientes
                </span>
              ) : expandedPanel === 'engagement' ? (
                <span className="text-[11px] text-[var(--ink-secondary)]">
                  Canal líder:{' '}
                  <strong className="text-[var(--ink-primary)]">
                    {engagementStats.topCh.name} ({engagementStats.topCh.count})
                  </strong>
                  {' · '}Último contacto hace {engagementStats.minDays}{' '}
                  {engagementStats.minDays === 1 ? 'día' : 'días'}
                </span>
              ) : (
                <span className="text-[11px] text-[var(--ink-secondary)] tabular-nums">
                  {canViewFinanzas ? (
                    <>
                      Total filtrado:{' '}
                      <strong className="text-[var(--ink-primary)]">
                        {formatCLP(visiblePipelineRows.reduce((acc, r) => acc + r.proyecto.honorarios, 0))}
                      </strong>
                    </>
                  ) : (
                    <>
                      Mostrando{' '}
                      <strong className="text-[var(--ink-primary)]">
                        {visiblePipelineRows.length} proyecto(s)
                      </strong>
                    </>
                  )}
                </span>
              )}
              <button
                type="button"
                onClick={() => setExpandedPanel(null)}
                className="px-4 py-2 rounded-xl bg-[var(--bg-elevated)] text-[var(--ink-primary)] font-semibold cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FOLLOW UP DETAIL MODAL (STACKED ABOVE EXPANDED PANEL & DOCKED LEFT WHEN EXPANDED) */}
      <ModalShell
        open={Boolean(detailFollowUp)}
        onClose={() => setDetailFollowUp(null)}
        title={detailFollowUp?.motivo || 'Detalle Seguimiento'}
        subtitle={detailFollowUp ? `${detailFollowUp.cliente} · ${detailFollowUp.dayLabel || detailFollowUp.date}` : ''}
        zIndexClass="z-[60]"
        dockSide={expandedPanel ? 'left-half' : 'center'}
        headerActions={
          detailFollowUp?.rawHito ? (
            <ModalAuditMenuButton entityType="hito" entityId={detailFollowUp.rawHito.id} />
          ) : detailFollowUp?.rawCom ? (
            <ModalAuditMenuButton entityType="comunicacion" entityId={detailFollowUp.rawCom.id} />
          ) : undefined
        }
      >
        {detailFollowUp && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)]">
              <div>
                <span className="text-[var(--ink-muted)] block">Cliente</span>
                <span className="font-bold text-[var(--ink-primary)]">{detailFollowUp.cliente}</span>
              </div>
              <div>
                <span className="text-[var(--ink-muted)] block">Fecha Compromiso</span>
                <span className="font-mono font-bold text-[var(--ink-primary)]">
                  {formatDateDisplay(detailFollowUp.date)}
                </span>
              </div>
            </div>
            <div className="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)]">
              <div className="flex items-center gap-2">
                <IconActionBtn
                  icon={Mail}
                  tone="indigo"
                  title="Enviar Correo"
                  onClick={() => {
                    onOpenEmail(detailFollowUp.cliente, detailFollowUp.proyecto);
                    setDetailFollowUp(null);
                  }}
                />
                <IconActionBtn
                  icon={MessageCircle}
                  tone="emerald"
                  title="Enviar WhatsApp"
                  onClick={() => {
                    onOpenWhatsApp(detailFollowUp.cliente, detailFollowUp.proyecto);
                    setDetailFollowUp(null);
                  }}
                />
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const fu = detailFollowUp;
                    setDetailFollowUp(null);
                    if (fu.rawHito) onEditHito(fu.rawHito);
                    else if (fu.rawCom) onEditComunicacion(fu.rawCom);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Editar</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDetailFollowUp(null)}
                  className="px-3.5 py-2 rounded-xl bg-[var(--bg-elevated)] font-semibold cursor-pointer"
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        )}
      </ModalShell>

      {/* ACTIVITY DETAIL MODAL (STACKED ABOVE EXPANDED PANEL & DOCKED LEFT WHEN EXPANDED) */}
      <ModalShell
        open={Boolean(detailActivity)}
        onClose={() => setDetailActivity(null)}
        title={detailActivity ? `${detailActivity.cliente} · ${detailActivity.canal}` : ''}
        subtitle={detailActivity ? `${detailActivity.id} · ${formatDateDisplay(detailActivity.fecha)}` : ''}
        zIndexClass="z-[60]"
        dockSide={expandedPanel ? 'left-half' : 'center'}
        headerActions={
          detailActivity ? (
            <ModalAuditMenuButton entityType="comunicacion" entityId={detailActivity.id} />
          ) : undefined
        }
      >
        {detailActivity && (
          <div className="space-y-4 text-xs">
            <div className="p-3.5 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] space-y-2">
              <div className="text-[11px] font-bold uppercase text-[var(--ink-muted)]">Resumen Ejecutivo</div>
              <p className="text-[var(--ink-primary)] leading-relaxed">{detailActivity.resumen}</p>
            </div>
            {detailActivity.acuerdos && (
              <div className="p-3.5 rounded-xl bg-[var(--bg-well)] border border-[var(--border-subtle)] space-y-1">
                <div className="text-[11px] font-bold uppercase text-[var(--ink-muted)]">Acuerdos / Compromisos</div>
                <p className="text-[var(--ink-secondary)]">{detailActivity.acuerdos}</p>
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
              <button
                type="button"
                onClick={() => {
                  const act = detailActivity;
                  setDetailActivity(null);
                  onEditComunicacion(act);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Editar</span>
              </button>
              <button
                type="button"
                onClick={() => setDetailActivity(null)}
                className="px-3.5 py-2 rounded-xl bg-[var(--bg-elevated)] font-semibold cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        )}
      </ModalShell>
    </div>
  );
};
