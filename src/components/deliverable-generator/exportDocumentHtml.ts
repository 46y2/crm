import { formatKeyLabel } from '../../data/deliverables/labels';
import type {
  CapabilityDomain,
  DeliverablePayload,
  DeliverableSpec,
  LaunchTimelineData,
  LegacyMilestone,
  OutsideStage,
  PositioningMapData,
} from '../../types/outsideDeliverable';

function escapeHtml(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatScalar(val: unknown): string {
  if (val === null || val === undefined || val === '') return '—';
  if (typeof val === 'boolean') return val ? 'Sí' : 'No';
  if (typeof val === 'number') return escapeHtml(val.toLocaleString('es-CL'));
  return escapeHtml(String(val));
}

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function renderPositioningMapSvg(data: PositioningMapData): string {
  const nodes = Array.isArray(data.nodes) ? data.nodes : [];
  const xToPx = (x: number) => 56 + (Math.max(5, Math.min(95, Number(x) || 50)) / 100) * 448;
  const yToPx = (y: number) => 36 + (Math.max(5, Math.min(95, Number(y) || 50)) / 100) * 238;

  const circles = nodes
    .map((n) => {
      const cx = xToPx(n.x);
      const cy = yToPx(n.y);
      const isOurs = Boolean(n.isClient);
      const fill = isOurs ? '#E4F497' : '#FFFFFF';
      const stroke = isOurs ? '#201C2D' : '#5A546E';
      const r = isOurs ? 10 : 7;
      return `
        <g>
          <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${isOurs ? 2.5 : 1.5}" />
          <text x="${cx.toFixed(1)}" y="${(cy - (isOurs ? 15 : 11)).toFixed(1)}" text-anchor="middle" font-size="10" font-weight="${isOurs ? '700' : '600'}" fill="#201C2D">${escapeHtml(n.name)}</text>
        </g>`;
    })
    .join('');

  return `
    <div class="card">
      <div class="section-eyebrow">Mapa de Posicionamiento Estratégico</div>
      <h3 class="card-title">${escapeHtml(data.title || 'Matriz Perceptual')}</h3>
      <svg viewBox="0 0 560 310" width="100%" style="max-height:310px;background:#FAF9F5;border:1px solid #D8D4DE;border-radius:12px;">
        <line x1="280" y1="30" x2="280" y2="280" stroke="#D8D4DE" stroke-width="1.2" stroke-dasharray="4 4"/>
        <line x1="40" y1="155" x2="520" y2="155" stroke="#D8D4DE" stroke-width="1.2" stroke-dasharray="4 4"/>
        <text x="280" y="18" text-anchor="middle" font-size="10" font-weight="700" fill="#5A546E">${escapeHtml(data.yAxis?.top || 'Superior')}</text>
        <text x="280" y="298" text-anchor="middle" font-size="10" font-weight="700" fill="#5A546E">${escapeHtml(data.yAxis?.bottom || 'Inferior')}</text>
        <text x="46" y="148" text-anchor="start" font-size="10" font-weight="700" fill="#5A546E">${escapeHtml(data.xAxis?.left || 'Izquierda')}</text>
        <text x="514" y="148" text-anchor="end" font-size="10" font-weight="700" fill="#5A546E">${escapeHtml(data.xAxis?.right || 'Derecha')}</text>
        ${circles}
      </svg>
    </div>`;
}

function renderCapabilityRadarSvg(domains: CapabilityDomain[]): string {
  const valid = domains.filter((d) => typeof d.readinessScore === 'number');
  if (valid.length < 3) return '';
  const cx = 190;
  const cy = 150;
  const maxR = 100;
  const angleAt = (i: number) => (Math.PI * 2 * i) / valid.length - Math.PI / 2;
  const pointAt = (i: number, pct: number) => {
    const r = (Math.max(0, Math.min(100, pct)) / 100) * maxR;
    const a = angleAt(i);
    return `${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`;
  };
  const currentPts = valid.map((d, i) => pointAt(i, Number(d.readinessScore || 0))).join(' ');
  const rings = [25, 50, 75, 100]
    .map((lvl) => {
      const pts = valid.map((_, i) => pointAt(i, lvl)).join(' ');
      return `<polygon points="${pts}" fill="none" stroke="#D8D4DE" stroke-width="1"/>`;
    })
    .join('');
  const labels = valid
    .map((d, i) => {
      const a = angleAt(i);
      const lx = cx + Math.cos(a) * (maxR + 18);
      const ly = cy + Math.sin(a) * (maxR + 18);
      const anchor = Math.cos(a) > 0.25 ? 'start' : Math.cos(a) < -0.25 ? 'end' : 'middle';
      return `<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="${anchor}" font-size="9.5" font-weight="600" fill="#201C2D">${escapeHtml(d.domainName)} (${Math.round(Number(d.readinessScore || 0))}%)</text>`;
    })
    .join('');

  return `
    <div class="card">
      <div class="section-eyebrow">Radar de Madurez de Capacidades (0–100%)</div>
      <svg viewBox="0 0 380 300" width="100%" style="max-height:280px;">
        ${rings}
        <polygon points="${currentPts}" fill="rgba(191,178,234,0.45)" stroke="#201C2D" stroke-width="2"/>
        ${labels}
      </svg>
    </div>`;
}

function renderTimelineHtml(raw: LaunchTimelineData | LegacyMilestone[]): string {
  if (Array.isArray(raw)) {
    const items = raw
      .map(
        (m) => `
        <tr>
          <td><strong>${escapeHtml(m.title || 'Hito')}</strong></td>
          <td>${escapeHtml(m.timing || m.phaseTag || '—')}</td>
          <td>${escapeHtml(m.owner || '—')}</td>
          <td>${escapeHtml(m.deliverable || '—')}</td>
        </tr>`
      )
      .join('');
    return `
      <table class="data-table">
        <thead><tr><th>Hito</th><th>Timing / Fase</th><th>Responsable</th><th>Entregable</th></tr></thead>
        <tbody>${items}</tbody>
      </table>`;
  }

  const periods =
    Array.isArray(raw.periods) && raw.periods.length > 0
      ? raw.periods
      : Array.from({ length: Number(raw.totalPeriods) || 8 }, (_, i) => `S${i + 1}`);
  const tracks = Array.isArray(raw.tracks) ? raw.tracks : [];
  const rows = tracks
    .map((t) => {
      const cells = periods
        .map((_, idx) => {
          const w = idx + 1;
          const active = w >= (t.startPeriod || 1) && w <= (t.endPeriod || 1);
          return `<td style="text-align:center;background:${active ? '#BFB2EA' : '#FAF9F5'};color:#201C2D;font-weight:${active ? '700' : '400'};">${active ? '●' : ''}</td>`;
        })
        .join('');
      const milestoneNote =
        Array.isArray(t.milestones) && t.milestones.length > 0 ? t.milestones.join(' · ') : '';
      return `
        <tr>
          <td><strong>${escapeHtml(t.stageName)}</strong>${milestoneNote ? `<br><span class="muted">${escapeHtml(milestoneNote)}</span>` : ''}</td>
          <td>${escapeHtml(t.owner || '—')}</td>
          ${cells}
        </tr>`;
    })
    .join('');

  return `
    <table class="data-table">
      <thead>
        <tr>
          <th>Frente / Iniciativa</th>
          <th>Responsable</th>
          ${periods.map((w) => `<th style="text-align:center;">${escapeHtml(w)}</th>`).join('')}
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>`;
}

function renderValueHtml(value: unknown, depth = 0): string {
  if (value === null || value === undefined) return '<span class="muted">—</span>';
  if (typeof value !== 'object') return `<span>${formatScalar(value)}</span>`;

  if (Array.isArray(value)) {
    if (value.length === 0) return '<span class="muted">Sin registros</span>';
    if (value.every((item) => typeof item !== 'object' || item === null)) {
      return `<ul class="pill-list">${value.map((item) => `<li>${formatScalar(item)}</li>`).join('')}</ul>`;
    }
    if (value.every(isObjectRecord) && depth === 0) {
      const keys = Array.from(
        new Set(value.flatMap((row) => Object.keys(row).filter((k) => row[k] !== undefined)))
      );
      if (keys.length <= 7 && value.every((row) => keys.every((k) => typeof row[k] !== 'object' || row[k] === null))) {
        return `
          <table class="data-table">
            <thead><tr>${keys.map((k) => `<th>${escapeHtml(formatKeyLabel(k))}</th>`).join('')}</tr></thead>
            <tbody>
              ${value
                .map(
                  (row) =>
                    `<tr>${keys.map((k) => `<td>${formatScalar(row[k])}</td>`).join('')}</tr>`
                )
                .join('')}
            </tbody>
          </table>`;
      }
      return `<div class="grid-cards">${value
        .map((row) => `<div class="card">${renderObjectHtml(row, depth + 1)}</div>`)
        .join('')}</div>`;
    }
    return `<div class="stack">${value.map((item) => renderValueHtml(item, depth + 1)).join('')}</div>`;
  }

  return renderObjectHtml(value as Record<string, unknown>, depth);
}

function renderObjectHtml(obj: Record<string, unknown>, depth = 0): string {
  const entries = Object.entries(obj).filter(([, v]) => v !== undefined && v !== null && v !== '');
  if (entries.length === 0) return '<span class="muted">—</span>';
  return `
    <dl class="kv-grid ${depth > 0 ? 'kv-nested' : ''}">
      ${entries
        .map(
          ([k, v]) => `
          <div class="kv-item ${typeof v === 'object' ? 'kv-full' : ''}">
            <dt>${escapeHtml(formatKeyLabel(k))}</dt>
            <dd>${renderValueHtml(v, depth + 1)}</dd>
          </div>`
        )
        .join('')}
    </dl>`;
}

export interface BuildOutsideHtmlParams {
  spec: DeliverableSpec;
  stage: OutsideStage;
  payload: DeliverablePayload;
  frameworkStageLabel?: string;
  crmMeta?: {
    cliente?: string;
    proyecto?: string;
    estadoDoc?: string;
    version?: string;
    responsable?: string;
    carpetaDrive?: string;
  };
}

export function buildOutsideDeliverableHtml({
  spec,
  stage,
  payload,
  frameworkStageLabel,
  crmMeta,
}: BuildOutsideHtmlParams): string {
  const meta = payload.metadata || {};
  const title = meta.title || spec.title;
  const subtitle = meta.subtitle || spec.purpose;
  const stageBadge = meta.frameworkStage || `${stage.code} · ${stage.name}`;
  const cliente = crmMeta?.cliente || meta.client || '';
  const owner = crmMeta?.responsable || meta.owner || 'OUTSIDE CO.';
  const dateStr = meta.date || new Date().toISOString().slice(0, 10);

  const sectionsHtml = Object.entries(payload)
    .filter(([key]) => key !== 'metadata' && key !== 'deliverableType')
    .map(([key, value]) => {
      if (key === 'positioningMap' && isObjectRecord(value)) {
        return `<section class="doc-section">${renderPositioningMapSvg(value as unknown as PositioningMapData)}</section>`;
      }
      if (key === 'launchTimeline' && value) {
        return `
          <section class="doc-section">
            <div class="section-eyebrow">${escapeHtml(stage.code)} · ${escapeHtml(spec.title)}</div>
            <h2 class="section-title">${escapeHtml(formatKeyLabel(key))}</h2>
            ${renderTimelineHtml(value as LaunchTimelineData | LegacyMilestone[])}
          </section>`;
      }
      if (key === 'capabilityDomains' && Array.isArray(value)) {
        return `
          <section class="doc-section">
            <div class="section-eyebrow">${escapeHtml(stage.code)} · ${escapeHtml(spec.title)}</div>
            <h2 class="section-title">${escapeHtml(formatKeyLabel(key))}</h2>
            ${renderValueHtml(value, 0)}
            <div style="margin-top:16px;">${renderCapabilityRadarSvg(value as CapabilityDomain[])}</div>
          </section>`;
      }
      return `
        <section class="doc-section">
          <div class="section-eyebrow">${escapeHtml(stage.code)} · ${escapeHtml(spec.title)}</div>
          <h2 class="section-title">${escapeHtml(formatKeyLabel(key))}</h2>
          ${renderValueHtml(value, 0)}
        </section>`;
    })
    .join('\n');

  const qualityHtml = `
    <section class="doc-section quality-box">
      <div class="section-eyebrow">Quality Gate · Framework Outside V2.2</div>
      <h2 class="section-title">Criterios de Validación de Entregable</h2>
      <ul class="check-list">
        ${spec.qualityCriteria.map((c) => `<li><span class="check-dot">✓</span> ${escapeHtml(c)}</li>`).join('')}
      </ul>
      <div class="validation-note">
        <strong>Validación ${escapeHtml(stage.code)}:</strong> ${escapeHtml(stage.validationQuestion)}
      </div>
    </section>`;

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)} · Outside Co.</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 32px 20px 56px;
      background: #FAF9F5;
      color: #201C2D;
      font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      line-height: 1.55;
      font-size: 14px;
    }
    .doc-container {
      max-width: 980px;
      margin: 0 auto;
    }
    .hero {
      background: #201C2D;
      color: #FAF9F5;
      border-radius: 18px;
      padding: 32px;
      margin-bottom: 28px;
      border: 1px solid #201C2D;
    }
    .hero-eyebrow {
      color: #BFB2EA;
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 0.04em;
      margin-bottom: 12px;
    }
    .hero-eyebrow .lime { color: #E4F497; }
    .hero h1 {
      margin: 0 0 10px;
      font-size: 28px;
      line-height: 1.18;
      font-weight: 800;
      color: #FFFFFF;
    }
    .hero-sub {
      margin: 0;
      color: rgba(255,255,255,0.82);
      font-size: 14px;
      max-width: 760px;
    }
    .hero-meta {
      margin-top: 20px;
      padding-top: 16px;
      border-top: 1px solid rgba(255,255,255,0.14);
      display: flex;
      flex-wrap: wrap;
      gap: 18px;
      font-size: 12px;
      color: rgba(255,255,255,0.82);
    }
    .hero-meta strong { color: #BFB2EA; }
    .crm-bar {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      margin-bottom: 24px;
      padding: 12px 16px;
      border-radius: 12px;
      background: #F0EFEB;
      border: 1px solid #D8D4DE;
      font-size: 12px;
    }
    .crm-chip {
      background: #FFFFFF;
      border: 1px solid #D8D4DE;
      border-radius: 8px;
      padding: 4px 10px;
    }
    .doc-section {
      margin-bottom: 28px;
      page-break-inside: avoid;
    }
    .section-eyebrow {
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #5A546E;
      margin-bottom: 4px;
    }
    .section-title {
      margin: 0 0 14px;
      font-size: 20px;
      font-weight: 800;
      color: #201C2D;
    }
    .card {
      background: #FFFFFF;
      border: 1px solid #D8D4DE;
      border-radius: 14px;
      padding: 16px 18px;
    }
    .card-title {
      margin: 0 0 12px;
      font-size: 15px;
      font-weight: 700;
      color: #201C2D;
    }
    .grid-cards {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
      gap: 14px;
    }
    .kv-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
      gap: 12px 18px;
      margin: 0;
    }
    .kv-item { min-width: 0; }
    .kv-full { grid-column: 1 / -1; }
    .kv-item dt {
      font-size: 11px;
      font-weight: 700;
      color: #5A546E;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      margin-bottom: 3px;
    }
    .kv-item dd {
      margin: 0;
      color: #201C2D;
      font-size: 13px;
    }
    .data-table {
      width: 100%;
      border-collapse: collapse;
      background: #FFFFFF;
      border: 1px solid #D8D4DE;
      border-radius: 12px;
      overflow: hidden;
      font-size: 12.5px;
    }
    .data-table th {
      background: #EFEDF2;
      color: #201C2D;
      text-align: left;
      font-weight: 700;
      padding: 10px 12px;
      border-bottom: 1px solid #D8D4DE;
    }
    .data-table td {
      padding: 9px 12px;
      border-bottom: 1px solid #ECE9F1;
      vertical-align: top;
    }
    .pill-list {
      margin: 0;
      padding-left: 18px;
    }
    .pill-list li { margin-bottom: 4px; }
    .muted { color: #5A546E; }
    .quality-box {
      background: #F0EFEB;
      border: 1px solid #D8D4DE;
      border-radius: 16px;
      padding: 20px 22px;
    }
    .check-list {
      list-style: none;
      margin: 0 0 12px;
      padding: 0;
      display: grid;
      gap: 6px;
    }
    .check-dot {
      display: inline-block;
      width: 18px;
      height: 18px;
      line-height: 18px;
      text-align: center;
      border-radius: 5px;
      background: #E4F497;
      color: #201C2D;
      font-weight: 800;
      font-size: 11px;
      margin-right: 6px;
    }
    .validation-note {
      font-size: 12.5px;
      padding-top: 10px;
      border-top: 1px solid #D8D4DE;
      color: #201C2D;
    }
    .doc-footer {
      margin-top: 36px;
      padding-top: 14px;
      border-top: 1px solid #D8D4DE;
      font-size: 11px;
      color: #5A546E;
      display: flex;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 10px;
    }
    @media print {
      body { background: #FFFFFF; padding: 0; }
      .hero { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    }
  </style>
</head>
<body>
  <main class="doc-container">
    <header class="hero">
      <div class="hero-eyebrow">
        ${escapeHtml(stageBadge)} · ${escapeHtml(meta.deliverable || `${spec.title} ${spec.version}`)}
        ${meta.horizon ? ` · <span class="lime">${escapeHtml(meta.horizon)}</span>` : ''}
      </div>
      <h1>${escapeHtml(title)}</h1>
      ${subtitle ? `<p class="hero-sub">${escapeHtml(subtitle)}</p>` : ''}
      <div class="hero-meta">
        ${cliente ? `<div><strong>Cliente:</strong> ${escapeHtml(cliente)}</div>` : ''}
        <div><strong>Fecha:</strong> ${escapeHtml(dateStr)}</div>
        <div><strong>Responsable / Firma:</strong> ${escapeHtml(owner)}</div>
        ${frameworkStageLabel ? `<div><strong>Etapa CRM:</strong> ${escapeHtml(frameworkStageLabel)}</div>` : ''}
      </div>
    </header>

    ${
      crmMeta && (crmMeta.proyecto || crmMeta.estadoDoc || crmMeta.version || crmMeta.carpetaDrive)
        ? `<div class="crm-bar">
            ${crmMeta.proyecto ? `<span class="crm-chip"><strong>Proyecto:</strong> ${escapeHtml(crmMeta.proyecto)}</span>` : ''}
            ${crmMeta.version ? `<span class="crm-chip"><strong>Versión:</strong> ${escapeHtml(crmMeta.version)}</span>` : ''}
            ${crmMeta.estadoDoc ? `<span class="crm-chip"><strong>Estado:</strong> ${escapeHtml(crmMeta.estadoDoc)}</span>` : ''}
            ${crmMeta.carpetaDrive ? `<span class="crm-chip"><strong>Carpeta Drive:</strong> ${escapeHtml(crmMeta.carpetaDrive)}</span>` : ''}
          </div>`
        : ''
    }

    ${sectionsHtml}
    ${qualityHtml}

    <footer class="doc-footer">
      <span>Generado con Outside Co. Framework V2.2 · ${escapeHtml(spec.code)} (${escapeHtml(spec.title)})</span>
      <span>${escapeHtml(dateStr)}</span>
    </footer>
  </main>
</body>
</html>`;
}
