import { formatKeyLabel, SECTION_DESCRIPTIONS } from '../../data/deliverables/labels';
import type {
  CapabilityDomain,
  DeliverablePayload,
  DeliverableSpec,
  LaunchTimelineData,
  LegacyMilestone,
  OutsideStage,
  PositioningMapData,
  PreDesignedKpiCategory,
} from '../../types/outsideDeliverable';

const TITLE_KEYS = [
  'name',
  'title',
  'stageName',
  'hypothesisId',
  'principleId',
  'patternId',
  'artifactId',
  'reference',
  'kpiName',
  'decision',
  'wave',
  'momentName',
  'domainName',
  'category',
  'categoryName',
  'learningId',
];

const SECONDARY_META_KEYS = [
  'kpiCategory',
  'causalRole',
  'status',
  'priority',
  'phase',
  'evidenceLevel',
  'segment',
  'artifactType',
  'originType',
  'severity',
  'valueType',
];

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
      const fill = isOurs ? '#4F46E5' : '#FFFFFF';
      const stroke = isOurs ? '#312E81' : '#5A546E';
      const r = isOurs ? 10 : 7;
      const badge = isOurs && n.clientBadge ? ` · ${n.clientBadge}` : '';
      return `
        <g>
          <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${isOurs ? 2.5 : 1.5}" />
          <text x="${cx.toFixed(1)}" y="${(cy - (isOurs ? 15 : 11)).toFixed(1)}" text-anchor="middle" font-size="10" font-weight="${isOurs ? '700' : '600'}" fill="#201C2D">${escapeHtml(`${n.name}${badge}`)}</text>
        </g>`;
    })
    .join('');

  return `
    <div class="card">
      <div class="section-eyebrow">Matriz Perceptual</div>
      <h3 class="card-title">${escapeHtml(data.title || 'Mapa de Posicionamiento Competitivo')}</h3>
      ${data.subtitle ? `<p class="muted" style="margin:0 0 12px;font-size:12.5px;">${escapeHtml(data.subtitle)}</p>` : ''}
      <svg viewBox="0 0 560 310" width="100%" style="max-height:310px;background:#FAF9F5;border:1px solid #D8D4DE;border-radius:12px;">
        <line x1="280" y1="30" x2="280" y2="280" stroke="#D8D4DE" stroke-width="1.2" stroke-dasharray="4 4"/>
        <line x1="40" y1="155" x2="520" y2="155" stroke="#D8D4DE" stroke-width="1.2" stroke-dasharray="4 4"/>
        <text x="280" y="18" text-anchor="middle" font-size="10" font-weight="700" fill="#5A546E">↑ ${escapeHtml(data.yAxis?.top || 'Superior')}</text>
        <text x="280" y="298" text-anchor="middle" font-size="10" font-weight="700" fill="#5A546E">↓ ${escapeHtml(data.yAxis?.bottom || 'Inferior')}</text>
        <text x="46" y="148" text-anchor="start" font-size="10" font-weight="700" fill="#5A546E">← ${escapeHtml(data.xAxis?.left || 'Izquierda')}</text>
        <text x="514" y="148" text-anchor="end" font-size="10" font-weight="700" fill="#5A546E">${escapeHtml(data.xAxis?.right || 'Derecha')} →</text>
        ${circles}
      </svg>
      ${
        data.footerNote
          ? `<p style="margin:12px 0 0;padding-top:10px;border-top:1px solid #ECE9F1;font-size:12px;color:#5A546E;"><strong style="color:#201C2D;">Nota contextual:</strong> ${escapeHtml(data.footerNote)}</p>`
          : ''
      }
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
        <polygon points="${currentPts}" fill="rgba(126,107,196,0.28)" stroke="#4F46E5" stroke-width="2"/>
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
          return `<td style="text-align:center;background:${active ? '#E0E7FF' : '#FAF9F5'};color:#3730A3;font-weight:${active ? '700' : '400'};">${active ? '●' : ''}</td>`;
        })
        .join('');
      const milestoneNote =
        Array.isArray(t.milestones) && t.milestones.length > 0 ? t.milestones.join(' · ') : '';
      return `
        <tr>
          <td><strong>${escapeHtml(t.stageName)}</strong>${milestoneNote ? `<br><span class="muted" style="font-size:11.5px;">${escapeHtml(milestoneNote)}</span>` : ''}</td>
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

function renderBehavioralMapHtml(value: Record<string, unknown>): string {
  const driving = Array.isArray(value.valueDrivingBehaviors)
    ? (value.valueDrivingBehaviors as Array<Record<string, unknown>>)
    : [];
  const limiting = Array.isArray(value.valueLimitingBehaviors)
    ? (value.valueLimitingBehaviors as Array<Record<string, unknown>>)
    : [];

  const renderList = (rows: Array<Record<string, unknown>>) => {
    if (rows.length === 0) return '<p class="muted" style="margin:0;font-size:12.5px;">Sin registros.</p>';
    return `<div class="sub-list">${rows
      .map(
        (item) => `
        <div class="sub-list-item">
          <div style="font-weight:700;color:#201C2D;margin-bottom:3px;">${escapeHtml(item.behavior || '')}</div>
          <div style="font-size:12px;color:#5A546E;"><strong>Segmento:</strong> ${escapeHtml(item.segment || '—')}</div>
          <div style="font-size:12px;color:#3F3A52;"><strong>Señal observable:</strong> ${escapeHtml(item.signal || '—')}</div>
        </div>`
      )
      .join('')}</div>`;
  };

  return `
    <div class="grid-cards">
      <div class="card card-accent-emerald">
        <div class="card-header">
          <h3 class="card-title" style="margin:0;">Comportamientos Impulsores de Valor</h3>
          <span class="status-badge badge-emerald">Impulsa</span>
        </div>
        ${renderList(driving)}
      </div>
      <div class="card card-accent-amber">
        <div class="card-header">
          <h3 class="card-title" style="margin:0;">Comportamientos Limitantes</h3>
          <span class="status-badge badge-rose">Limita</span>
        </div>
        ${renderList(limiting)}
      </div>
    </div>`;
}

function renderActorsHtml(items: Array<Record<string, unknown>>): string {
  return `<div class="stack">${items
    .map((actor, idx) => {
      const delivers = Array.isArray(actor.delivers) ? actor.delivers.map(String) : [];
      const receives = Array.isArray(actor.receives) ? actor.receives.map(String) : [];
      return `
        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title" style="margin:0;">${escapeHtml(actor.name || `Actor ${idx + 1}`)}</h3>
              ${actor.role ? `<p class="muted" style="margin:2px 0 0;font-size:12px;">${escapeHtml(actor.role)}</p>` : ''}
            </div>
            ${
              actor.keyBehaviorRequired
                ? `<div class="sub-pill"><strong>Comportamiento clave:</strong> ${escapeHtml(actor.keyBehaviorRequired)}</div>`
                : ''
            }
          </div>
          <div class="grid-cards" style="margin-top:10px;">
            <div>
              <div class="card-eyebrow" style="color:#4F46E5;">Entrega al sistema →</div>
              ${
                delivers.length > 0
                  ? `<ul class="pill-list">${delivers.map((d) => `<li>${escapeHtml(d)}</li>`).join('')}</ul>`
                  : '<span class="muted">Pendiente</span>'
              }
            </div>
            <div>
              <div class="card-eyebrow" style="color:#047857;">← Recibe del sistema</div>
              ${
                receives.length > 0
                  ? `<ul class="pill-list">${receives.map((r) => `<li>${escapeHtml(r)}</li>`).join('')}</ul>`
                  : '<span class="muted">Pendiente</span>'
              }
            </div>
          </div>
        </div>`;
    })
    .join('')}</div>`;
}

function renderKpiLibraryHtml(catalog: PreDesignedKpiCategory[]): string {
  return `<div class="grid-cards">${catalog
    .map(
      (cat) => `
      <div class="card">
        <div class="card-header" style="display:block;">
          <h3 class="card-title" style="margin:0;">${escapeHtml(cat.category)}</h3>
          ${cat.description ? `<p class="muted" style="margin:4px 0 0;font-size:12px;">${escapeHtml(cat.description)}</p>` : ''}
        </div>
        <div class="sub-list">
          ${(cat.kpis || [])
            .map(
              (kpi) => `
              <div class="sub-list-item">
                <div style="font-weight:700;font-size:12.5px;color:#201C2D;">
                  <span style="color:#4F46E5;font-family:monospace;margin-right:6px;">${escapeHtml(kpi.id)}</span>
                  ${escapeHtml(kpi.name)}
                </div>
                <div style="font-size:12px;color:#5A546E;margin-top:2px;"><strong>Fórmula:</strong> ${escapeHtml(kpi.formula)}</div>
                ${
                  kpi.stage5Candidate
                    ? '<div style="font-size:11px;font-weight:600;color:#047857;margin-top:2px;">Candidato Biblioteca Etapa 5</div>'
                    : ''
                }
              </div>`
            )
            .join('')}
        </div>
      </div>`
    )
    .join('')}</div>`;
}

function renderArrayOfObjectsHtml(rows: Array<Record<string, unknown>>, depth: number): string {
  if (rows.length === 0) return '<span class="muted">Sin registros</span>';

  const keys = Array.from(
    new Set(rows.flatMap((row) => Object.keys(row).filter((k) => row[k] !== undefined && row[k] !== null && row[k] !== '')))
  );

  const allFlat =
    keys.length > 0 &&
    keys.length <= 6 &&
    rows.every((row) =>
      keys.every((k) => {
        const v = row[k];
        return typeof v !== 'object' || v === null;
      })
    );

  // Render clean bordered table for flat tabular arrays (e.g. assets, capabilities, risks)
  if (allFlat) {
    return `
      <table class="data-table">
        <thead>
          <tr>${keys.map((k) => `<th>${escapeHtml(formatKeyLabel(k))}</th>`).join('')}</tr>
        </thead>
        <tbody>
          ${rows
            .map(
              (row) =>
                `<tr>${keys.map((k) => `<td>${formatScalar(row[k])}</td>`).join('')}</tr>`
            )
            .join('')}
        </tbody>
      </table>`;
  }

  // Otherwise render structured cards matching GenericSectionRenderer
  return `
    <div class="grid-cards">
      ${rows
        .map((row, idx) => {
          const entries = Object.entries(row).filter(([, v]) => v !== undefined && v !== null && v !== '');
          const idEntry = entries.find(([k]) => k === 'id');
          const titleEntry = entries.find(([k]) => TITLE_KEYS.includes(k)) || entries[0];
          const metaEntry = entries.find(([k]) => SECONDARY_META_KEYS.includes(k));
          const restEntries = entries.filter(
            ([k]) => k !== titleEntry?.[0] && k !== metaEntry?.[0] && k !== idEntry?.[0]
          );

          return `
            <div class="${depth === 0 ? 'card' : 'sub-card'}">
              <div class="card-header">
                <div style="min-width:0;">
                  ${
                    metaEntry || idEntry
                      ? `<div style="display:flex;justify-content:space-between;gap:8px;font-size:11px;margin-bottom:3px;">
                          <span style="font-weight:700;color:#4F46E5;">${metaEntry ? escapeHtml(metaEntry[1]) : ''}</span>
                          ${idEntry ? `<span style="font-family:monospace;font-weight:700;color:#5A546E;">${escapeHtml(idEntry[1])}</span>` : ''}
                        </div>`
                      : ''
                  }
                  <h3 class="card-title" style="margin:0;">${escapeHtml(titleEntry ? titleEntry[1] : `Elemento ${idx + 1}`)}</h3>
                </div>
              </div>
              <div class="kv-stack">
                ${restEntries
                  .map(([k, v]) => {
                    if (Array.isArray(v) && v.every((x) => typeof x !== 'object' || x === null)) {
                      return `<div class="kv-inline"><strong>${escapeHtml(formatKeyLabel(k))}:</strong> ${
                        v.length > 0 ? v.map((x) => formatScalar(x)).join(' · ') : 'Pendiente'
                      }</div>`;
                    }
                    if (typeof v === 'object' && v !== null) {
                      return `
                        <div class="kv-block">
                          <div class="card-eyebrow" style="margin-top:6px;">${escapeHtml(formatKeyLabel(k))}</div>
                          ${renderValueHtml(v, depth + 1)}
                        </div>`;
                    }
                    return `<div class="kv-inline"><strong>${escapeHtml(formatKeyLabel(k))}:</strong> ${formatScalar(v)}</div>`;
                  })
                  .join('')}
              </div>
            </div>`;
        })
        .join('')}
    </div>`;
}

function renderValueHtml(value: unknown, depth = 0): string {
  if (value === null || value === undefined || value === '') return '<span class="muted">—</span>';
  if (typeof value !== 'object') return `<p class="scalar-p">${formatScalar(value)}</p>`;

  if (Array.isArray(value)) {
    if (value.length === 0) {
      return '<div class="empty-box">Sin registros todavía para esta sección.</div>';
    }
    if (value.every((item) => typeof item !== 'object' || item === null)) {
      return `<ul class="pill-list">${value.map((item) => `<li>${formatScalar(item)}</li>`).join('')}</ul>`;
    }
    if (value.every(isObjectRecord)) {
      return renderArrayOfObjectsHtml(value, depth);
    }
    return `<div class="stack">${value.map((item) => renderValueHtml(item, depth + 1)).join('')}</div>`;
  }

  return renderObjectHtml(value as Record<string, unknown>, depth);
}

function renderObjectHtml(obj: Record<string, unknown>, depth = 0): string {
  const entries = Object.entries(obj).filter(([, v]) => v !== undefined && v !== null && v !== '');
  if (entries.length === 0) return '<span class="muted">—</span>';

  // Top-level section objects get framed cards per field/group (mirroring GenericSectionRenderer)
  if (depth === 0) {
    return `
      <div class="grid-cards">
        ${entries
          .map(([k, v]) => {
            const isComplex = Array.isArray(v) || (typeof v === 'object' && v !== null);
            return `
              <div class="card ${isComplex ? 'card-full' : ''}">
                <div class="card-eyebrow">${escapeHtml(formatKeyLabel(k))}</div>
                ${renderValueHtml(v, 1)}
              </div>`;
          })
          .join('')}
      </div>`;
  }

  return `
    <dl class="kv-grid">
      ${entries
        .map(
          ([k, v]) => `
          <div class="kv-item ${typeof v === 'object' && v !== null ? 'kv-full' : ''}">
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

function buildDeliverableFragment({
  spec,
  stage,
  payload,
  frameworkStageLabel,
  crmMeta,
}: BuildOutsideHtmlParams): {
  title: string;
  dateStr: string;
  cliente: string;
  owner: string;
  fragmentHtml: string;
} {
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
      const desc = SECTION_DESCRIPTIONS[key];
      const headerHtml = `
        <div class="section-eyebrow">${escapeHtml(stage.code)} · ${escapeHtml(spec.title)}</div>
        <h2 class="section-title">${escapeHtml(formatKeyLabel(key))}</h2>
        ${desc ? `<p class="section-desc">${escapeHtml(desc)}</p>` : ''}
      `;

      if (key === 'positioningMap' && isObjectRecord(value)) {
        return `<section class="doc-section">${renderPositioningMapSvg(value as unknown as PositioningMapData)}</section>`;
      }
      if (key === 'launchTimeline' && value) {
        return `<section class="doc-section">${headerHtml}${renderTimelineHtml(value as LaunchTimelineData | LegacyMilestone[])}</section>`;
      }
      if (key === 'capabilityDomains' && Array.isArray(value)) {
        return `
          <section class="doc-section">
            ${headerHtml}
            ${renderCapabilityRadarSvg(value as CapabilityDomain[])}
            <div style="margin-top:16px;">${renderValueHtml(value, 0)}</div>
          </section>`;
      }
      if (key === 'behavioralMap' && isObjectRecord(value)) {
        return `<section class="doc-section">${headerHtml}${renderBehavioralMapHtml(value)}</section>`;
      }
      if (key === 'actors' && Array.isArray(value)) {
        return `<section class="doc-section">${headerHtml}${renderActorsHtml(value as Array<Record<string, unknown>>)}</section>`;
      }
      if (key === 'preDesignedKpiLibrary' && Array.isArray(value)) {
        return `<section class="doc-section">${headerHtml}${renderKpiLibraryHtml(value as PreDesignedKpiCategory[])}</section>`;
      }
      return `<section class="doc-section">${headerHtml}${renderValueHtml(value, 0)}</section>`;
    })
    .join('\n');

  const qualityHtml = `
    <section class="doc-section quality-box">
      <div class="section-eyebrow" style="color:#047857;">Control de Calidad Framework Outside V2.2</div>
      <div class="quality-head">
        <h2 class="section-title" style="margin:0;">Criterios de Calidad, Red Flags y Validación de Salida</h2>
        <span class="quality-next">${escapeHtml(spec.outputNext)}</span>
      </div>
      <div class="grid-cards">
        <div class="sub-card">
          <div class="card-eyebrow" style="color:#047857;margin-bottom:8px;">Criterios de Calidad del Entregable</div>
          <ul class="check-list">
            ${spec.qualityCriteria
              .map((c) => `<li><span class="check-dot">✓</span><span>${escapeHtml(c)}</span></li>`)
              .join('')}
          </ul>
        </div>
        <div class="sub-card">
          <div class="card-eyebrow" style="color:#BE123C;margin-bottom:8px;">Red Flags a Auditar Antes de Cerrar</div>
          <ul class="check-list">
            ${spec.redFlags
              .map((rf) => `<li><span class="flag-dot">!</span><span>${escapeHtml(rf)}</span></li>`)
              .join('')}
          </ul>
        </div>
      </div>
      <div class="validation-note">
        <strong>Pregunta de Validación (${escapeHtml(stage.code)}):</strong> ${escapeHtml(stage.validationQuestion)}
      </div>
    </section>`;

  const crmBarHtml =
    crmMeta && (crmMeta.proyecto || crmMeta.estadoDoc || crmMeta.version || crmMeta.carpetaDrive)
      ? `<div class="crm-bar">
          ${crmMeta.proyecto ? `<span class="crm-chip"><strong>Proyecto:</strong> ${escapeHtml(crmMeta.proyecto)}</span>` : ''}
          ${crmMeta.version ? `<span class="crm-chip"><strong>Versión:</strong> ${escapeHtml(crmMeta.version)}</span>` : ''}
          ${crmMeta.estadoDoc ? `<span class="crm-chip"><strong>Estado:</strong> ${escapeHtml(crmMeta.estadoDoc)}</span>` : ''}
          ${crmMeta.carpetaDrive ? `<span class="crm-chip"><strong>Carpeta Drive:</strong> ${escapeHtml(crmMeta.carpetaDrive)}</span>` : ''}
        </div>`
      : '';

  const fragmentHtml = `
    <header class="hero">
      <div class="hero-eyebrow">
        ${escapeHtml(stageBadge)} · ${escapeHtml(meta.deliverable || `${spec.title} ${spec.version}`)}
        ${meta.horizon ? ` · <span class="lime">${escapeHtml(meta.horizon)}</span>` : ''}
      </div>
      <h1>${escapeHtml(title)}</h1>
      ${subtitle ? `<p class="hero-sub">${escapeHtml(subtitle)}</p>` : ''}
      <div class="hero-meta">
        <div class="hero-meta-items">
          ${cliente ? `<div><strong>Cliente:</strong> ${escapeHtml(cliente)}</div>` : ''}
          <div><strong>Fecha:</strong> ${escapeHtml(dateStr)}</div>
          <div><strong>Responsable:</strong> ${escapeHtml(owner)}</div>
          ${frameworkStageLabel ? `<div><strong>Etapa CRM:</strong> ${escapeHtml(frameworkStageLabel)}</div>` : ''}
        </div>
        <div class="hero-principle">${escapeHtml(spec.guidingPrinciple)}</div>
      </div>
    </header>
    ${crmBarHtml}
    ${sectionsHtml}
    ${qualityHtml}
    <footer class="doc-footer">
      <span>Generado con Outside Co. Framework V2.2 · ${escapeHtml(spec.code)} (${escapeHtml(spec.title)})</span>
      <span>${escapeHtml(dateStr)}</span>
    </footer>`;

  return { title, dateStr, cliente, owner, fragmentHtml };
}

function wrapEditorialHtmlShell(
  pageTitle: string,
  toolbarLabel: string,
  contentHtml: string
): string {
  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(pageTitle)} · Outside Co.</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 32px 20px 56px;
      background: #FAF9F5;
      color: #201C2D;
      font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      line-height: 1.55;
      font-size: 13.5px;
    }
    .doc-container {
      max-width: 980px;
      margin: 0 auto;
    }
    .hero {
      background: #201C2D;
      color: #FAF9F5;
      border-radius: 18px;
      padding: 28px 30px;
      margin-bottom: 26px;
      border: 1px solid #201C2D;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .hero-eyebrow {
      color: #BFB2EA;
      font-size: 11.5px;
      font-weight: 700;
      letter-spacing: 0.04em;
      margin-bottom: 10px;
    }
    .hero-eyebrow .lime { color: #E4F497; }
    .hero h1 {
      margin: 0 0 8px;
      font-size: 26px;
      line-height: 1.18;
      font-weight: 800;
      color: #FFFFFF;
    }
    .hero-sub {
      margin: 0;
      color: rgba(255,255,255,0.84);
      font-size: 13.5px;
      max-width: 780px;
    }
    .hero-meta {
      margin-top: 18px;
      padding-top: 14px;
      border-top: 1px solid rgba(255,255,255,0.16);
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 14px;
      font-size: 12px;
      color: rgba(255,255,255,0.86);
    }
    .hero-meta-items {
      display: flex;
      flex-wrap: wrap;
      gap: 16px;
    }
    .hero-meta strong { color: #BFB2EA; }
    .hero-principle {
      color: #E4F497;
      font-weight: 600;
      max-width: 400px;
    }
    .crm-bar {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      margin-bottom: 22px;
      padding: 12px 16px;
      border-radius: 12px;
      background: #F0EFEB;
      border: 1px solid #D8D4DE;
      font-size: 12px;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .crm-chip {
      background: #FFFFFF;
      border: 1px solid #D8D4DE;
      border-radius: 8px;
      padding: 4px 10px;
    }
    .doc-section {
      margin-bottom: 26px;
    }
    .section-eyebrow {
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #5A546E;
      margin-bottom: 3px;
    }
    .section-title {
      margin: 0 0 6px;
      font-size: 19px;
      font-weight: 800;
      color: #201C2D;
    }
    .section-desc {
      margin: 0 0 14px;
      font-size: 12.5px;
      color: #5A546E;
      max-width: 780px;
    }
    .card {
      background: #FFFFFF;
      border: 1px solid #D8D4DE;
      border-radius: 14px;
      padding: 16px 18px;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .card-full {
      grid-column: 1 / -1;
    }
    .card-accent-emerald {
      border-top: 3px solid #10B981;
    }
    .card-accent-amber {
      border-top: 3px solid #F59E0B;
    }
    .card-header {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 10px;
      padding-bottom: 10px;
      margin-bottom: 10px;
      border-bottom: 1px solid #ECE9F1;
    }
    .card-eyebrow {
      font-size: 10.5px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #5A546E;
      margin-bottom: 6px;
    }
    .card-title {
      margin: 0 0 10px;
      font-size: 14.5px;
      font-weight: 700;
      color: #201C2D;
    }
    .sub-card {
      background: #FAF9F5;
      border: 1px solid #D8D4DE;
      border-radius: 12px;
      padding: 14px 16px;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .grid-cards {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 14px;
    }
    @media (max-width: 680px) {
      .grid-cards { grid-template-columns: 1fr; }
    }
    .stack {
      display: grid;
      gap: 14px;
    }
    .kv-stack {
      display: grid;
      gap: 6px;
      font-size: 12.5px;
      color: #3F3A52;
    }
    .kv-inline strong {
      color: #201C2D;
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
    .scalar-p {
      margin: 0;
      color: #3F3A52;
      font-size: 13px;
    }
    .sub-list {
      display: grid;
      gap: 8px;
    }
    .sub-list-item {
      padding-bottom: 8px;
      border-bottom: 1px solid #ECE9F1;
    }
    .sub-list-item:last-child {
      padding-bottom: 0;
      border-bottom: none;
    }
    .sub-pill {
      background: #F0EFEB;
      border: 1px solid #D8D4DE;
      border-radius: 8px;
      padding: 6px 10px;
      font-size: 11.5px;
      max-width: 340px;
    }
    .status-badge {
      display: inline-block;
      padding: 2px 8px;
      border-radius: 6px;
      font-size: 11px;
      font-weight: 700;
      white-space: nowrap;
    }
    .badge-emerald {
      background: #D1FAE5;
      color: #065F46;
      border: 1px solid #6EE7B7;
    }
    .badge-rose {
      background: #FFE4E6;
      color: #9F1239;
      border: 1px solid #FDA4AF;
    }
    .empty-box {
      border: 1px dashed #D8D4DE;
      border-radius: 10px;
      background: #FAF9F5;
      padding: 10px 12px;
      font-size: 12px;
      color: #5A546E;
    }
    .data-table {
      width: 100%;
      border-collapse: collapse;
      background: #FFFFFF;
      border: 1px solid #D8D4DE;
      border-radius: 10px;
      overflow: hidden;
      font-size: 12.5px;
    }
    .data-table tr {
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .data-table th {
      background: #EFEDF2;
      color: #201C2D;
      text-align: left;
      font-weight: 700;
      font-size: 11.5px;
      padding: 9px 11px;
      border-bottom: 1px solid #D8D4DE;
    }
    .data-table td {
      padding: 8px 11px;
      border-bottom: 1px solid #ECE9F1;
      vertical-align: top;
      color: #201C2D;
    }
    .data-table tbody tr:last-child td {
      border-bottom: none;
    }
    .pill-list {
      margin: 0;
      padding-left: 18px;
      color: #3F3A52;
    }
    .pill-list li { margin-bottom: 4px; }
    .muted { color: #5A546E; }
    .quality-box {
      background: #F0EFEB;
      border: 1px solid #D8D4DE;
      border-radius: 16px;
      padding: 20px 22px;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .quality-head {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      margin-bottom: 14px;
    }
    .quality-next {
      font-size: 12px;
      font-weight: 700;
      color: #4F46E5;
    }
    .check-list {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: 8px;
      font-size: 12.5px;
      color: #3F3A52;
    }
    .check-list li {
      display: flex;
      align-items: flex-start;
      gap: 8px;
    }
    .check-dot {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 18px;
      height: 18px;
      flex-shrink: 0;
      border-radius: 5px;
      background: #D1FAE5;
      color: #065F46;
      font-weight: 800;
      font-size: 11px;
      margin-top: 1px;
    }
    .flag-dot {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 18px;
      height: 18px;
      flex-shrink: 0;
      border-radius: 5px;
      background: #FFE4E6;
      color: #9F1239;
      font-weight: 800;
      font-size: 11px;
      margin-top: 1px;
    }
    .validation-note {
      margin-top: 14px;
      font-size: 12.5px;
      padding-top: 12px;
      border-top: 1px solid #D8D4DE;
      color: #201C2D;
    }
    .doc-footer {
      margin-top: 32px;
      padding-top: 14px;
      border-top: 1px solid #D8D4DE;
      font-size: 11px;
      color: #5A546E;
      display: flex;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 10px;
    }
    .print-toolbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 18px;
      padding: 10px 14px;
      border-radius: 10px;
      background: #F0EFEB;
      border: 1px solid #D8D4DE;
      font-size: 12px;
      color: #201C2D;
    }
    .print-toolbar button {
      background: #4F46E5;
      color: #FFFFFF;
      border: none;
      border-radius: 8px;
      padding: 7px 14px;
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
      font-family: inherit;
    }
    .print-page-break {
      break-before: page;
      page-break-before: always;
    }
    .toc-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px;
      margin-top: 14px;
    }
    @media (max-width: 680px) {
      .toc-grid { grid-template-columns: 1fr; }
    }
    .toc-item {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 10px 12px;
      border-radius: 10px;
      background: #FFFFFF;
      border: 1px solid #D8D4DE;
      text-decoration: none;
      color: #201C2D;
      font-size: 12.5px;
    }
    .toc-item:hover { border-color: #4F46E5; }
    .toc-code {
      font-weight: 800;
      color: #4F46E5;
      font-size: 11px;
    }
    @page {
      size: A4 portrait;
      margin: 14mm 14mm 16mm 14mm;
    }
    @media print {
      body {
        background: #FFFFFF;
        padding: 0;
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }
      .print-toolbar { display: none !important; }
      .grid-cards, .toc-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }
  </style>
</head>
<body>
  <main class="doc-container">
    <div class="print-toolbar">
      <span><strong>${escapeHtml(toolbarLabel)}</strong> — Listo para imprimir o guardar como PDF</span>
      <button type="button" onclick="window.print()">Imprimir / Guardar PDF</button>
    </div>
    ${contentHtml}
  </main>
</body>
</html>`;
}

export function buildOutsideDeliverableHtml(params: BuildOutsideHtmlParams): string {
  const { title, fragmentHtml } = buildDeliverableFragment(params);
  return wrapEditorialHtmlShell(
    title,
    `${params.spec.code} · ${params.spec.title}`,
    fragmentHtml
  );
}

export function buildAllOutsideDeliverablesHtml(params: {
  items: BuildOutsideHtmlParams[];
  clientName?: string;
  horizon?: string;
  sponsor?: string;
  owner?: string;
}): string {
  const cliente = params.clientName || 'Proyecto Outside Co.';
  const dateStr = new Date().toISOString().slice(0, 10);
  const tocHtml = `
    <header class="hero">
      <div class="hero-eyebrow">
        DOSSIER CONSOLIDADO · FRAMEWORK OUTSIDE V2.2
        ${params.horizon ? ` · <span class="lime">${escapeHtml(params.horizon)}</span>` : ''}
      </div>
      <h1>Compendio de Entregables: ${escapeHtml(cliente)}</h1>
      <p class="hero-sub">Documento maestro consolidado con los ${params.items.length} entregables estratégicos del proyecto ordenados por etapa metodológica.</p>
      <div class="hero-meta">
        <div class="hero-meta-items">
          <div><strong>Cliente:</strong> ${escapeHtml(cliente)}</div>
          ${params.sponsor ? `<div><strong>Mandante:</strong> ${escapeHtml(params.sponsor)}</div>` : ''}
          <div><strong>Fecha:</strong> ${escapeHtml(dateStr)}</div>
          <div><strong>Responsable:</strong> ${escapeHtml(params.owner || 'OUTSIDE CO.')}</div>
        </div>
        <div class="hero-principle">${params.items.length} entregables listos para impresión continua</div>
      </div>
    </header>
    <section class="card" style="margin-bottom:26px;">
      <div class="section-eyebrow">Índice del Dossier</div>
      <h2 class="section-title" style="margin-bottom:4px;">Entregables Incluidos (${params.items.length})</h2>
      <div class="toc-grid">
        ${params.items
          .map(
            (item) => `
          <a href="#doc-${escapeHtml(item.spec.id)}" class="toc-item">
            <div>
              <div class="toc-code">${escapeHtml(item.stage.code)} · ${escapeHtml(item.spec.code)}</div>
              <div style="font-weight:700;">${escapeHtml(item.spec.title)}</div>
            </div>
            <span style="font-size:11px;color:#5A546E;">${escapeHtml(item.spec.version)}</span>
          </a>`
          )
          .join('')}
      </div>
    </section>
  `;

  const docsHtml = params.items
    .map((item) => {
      const { fragmentHtml } = buildDeliverableFragment(item);
      return `<article id="doc-${escapeHtml(item.spec.id)}" class="print-page-break">${fragmentHtml}</article>`;
    })
    .join('\n');

  return wrapEditorialHtmlShell(
    `Dossier Completo · ${cliente}`,
    `Dossier Completo · ${cliente} (${params.items.length} entregables)`,
    `${tocHtml}\n${docsHtml}`
  );
}

function renderGdocValueHtml(value: unknown, depth = 0): string {
  if (value === null || value === undefined || value === '') {
    return '<span style="color:#5A546E;">—</span>';
  }
  if (typeof value !== 'object') {
    return `<p style="margin:4px 0 8px;color:#201C2D;font-size:10.5pt;line-height:1.45;">${formatScalar(value)}</p>`;
  }

  if (Array.isArray(value)) {
    if (value.length === 0) {
      return '<p style="margin:4px 0 8px;color:#5A546E;font-style:italic;">Sin registros todavía para esta sección.</p>';
    }
    if (value.every((item) => typeof item !== 'object' || item === null)) {
      return `<ul style="margin:4px 0 10px;padding-left:20px;color:#201C2D;">${value
        .map((item) => `<li style="margin-bottom:4px;">${formatScalar(item)}</li>`)
        .join('')}</ul>`;
    }
    if (value.every(isObjectRecord)) {
      return value
        .map((obj, idx) => {
          const entries = Object.entries(obj).filter(
            ([, v]) => v !== undefined && v !== null && v !== ''
          );
          const idEntry = entries.find(([k]) => k === 'id');
          const titleEntry = entries.find(([k]) => TITLE_KEYS.includes(k)) || entries[0];
          const metaEntry = entries.find(([k]) => SECONDARY_META_KEYS.includes(k));
          const titleStr = String(titleEntry ? titleEntry[1] : `Elemento ${idx + 1}`);
          const headerParts = [
            metaEntry ? String(metaEntry[1]) : '',
            idEntry ? String(idEntry[1]) : '',
          ]
            .filter(Boolean)
            .join(' · ');
          const rest = entries.filter(
            ([k]) => k !== titleEntry?.[0] && k !== metaEntry?.[0] && k !== idEntry?.[0]
          );

          return `
            <table style="width:100%;border-collapse:collapse;margin:8px 0 12px;">
              <thead>
                <tr>
                  <th colspan="2" style="background:#EFEDF2;border:1px solid #D8D4DE;padding:8px 10px;text-align:left;color:#201C2D;font-size:10.5pt;">
                    ${headerParts ? `<div style="font-size:8.5pt;color:#4F46E5;font-weight:bold;margin-bottom:2px;">${escapeHtml(headerParts)}</div>` : ''}
                    <strong>${escapeHtml(titleStr)}</strong>
                  </th>
                </tr>
              </thead>
              <tbody>
                ${rest
                  .map(([k, v]) => {
                    const renderedVal =
                      Array.isArray(v) && v.every((x) => typeof x !== 'object' || x === null)
                        ? v.length > 0
                          ? v.map((x) => formatScalar(x)).join(' · ')
                          : 'Pendiente'
                        : typeof v === 'object' && v !== null
                        ? renderGdocValueHtml(v, depth + 1)
                        : formatScalar(v);
                    return `
                      <tr>
                        <td style="width:28%;border:1px solid #D8D4DE;padding:6px 10px;background:#FAF9F5;font-weight:bold;color:#201C2D;vertical-align:top;font-size:9.5pt;">
                          ${escapeHtml(formatKeyLabel(k))}
                        </td>
                        <td style="width:72%;border:1px solid #D8D4DE;padding:6px 10px;color:#3F3A52;vertical-align:top;font-size:9.5pt;">
                          ${renderedVal}
                        </td>
                      </tr>`;
                  })
                  .join('')}
              </tbody>
            </table>`;
        })
        .join('');
    }
    return value.map((item) => renderGdocValueHtml(item, depth + 1)).join('');
  }

  const obj = value as Record<string, unknown>;
  const entries = Object.entries(obj).filter(([, v]) => v !== undefined && v !== null && v !== '');
  if (entries.length === 0) return '<p style="color:#5A546E;">—</p>';

  return `
    <table style="width:100%;border-collapse:collapse;margin:8px 0 12px;">
      <tbody>
        ${entries
          .map(
            ([k, v]) => `
            <tr>
              <td style="width:30%;border:1px solid #D8D4DE;padding:7px 10px;background:#FAF9F5;font-weight:bold;color:#201C2D;vertical-align:top;font-size:9.5pt;">
                ${escapeHtml(formatKeyLabel(k))}
              </td>
              <td style="width:70%;border:1px solid #D8D4DE;padding:7px 10px;color:#3F3A52;vertical-align:top;font-size:9.5pt;">
                ${renderGdocValueHtml(v, depth + 1)}
              </td>
            </tr>`
          )
          .join('')}
      </tbody>
    </table>`;
}

export function buildOutsideDeliverableGoogleDocHtml({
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

  const metaRows: Array<[string, string]> = [
    ['Etapa Framework', stageBadge],
    ['Entregable', `${spec.code} · ${spec.title} (${spec.version})`],
    ...(cliente ? [['Cliente', cliente] as [string, string]] : []),
    ...(crmMeta?.proyecto ? [['Proyecto', crmMeta.proyecto] as [string, string]] : []),
    ...(meta.horizon ? [['Horizonte', meta.horizon] as [string, string]] : []),
    ['Fecha', dateStr],
    ['Responsable', owner],
    ...(frameworkStageLabel ? [['Etapa CRM', frameworkStageLabel] as [string, string]] : []),
    ...(crmMeta?.estadoDoc ? [['Estado', crmMeta.estadoDoc] as [string, string]] : []),
    ...(crmMeta?.version ? [['Versión', crmMeta.version] as [string, string]] : []),
    ['Principio Rector', spec.guidingPrinciple],
  ];

  const sectionsHtml = Object.entries(payload)
    .filter(([key]) => key !== 'metadata' && key !== 'deliverableType')
    .map(([key, value]) => {
      const desc = SECTION_DESCRIPTIONS[key];
      const sectionHeading = `
        <h2 style="margin:22px 0 4px;padding-bottom:4px;border-bottom:2px solid #201C2D;color:#201C2D;font-size:14pt;">
          ${escapeHtml(formatKeyLabel(key))}
        </h2>
        ${desc ? `<p style="margin:4px 0 10px;color:#5A546E;font-size:9.5pt;">${escapeHtml(desc)}</p>` : ''}
      `;

      if (key === 'positioningMap' && isObjectRecord(value)) {
        const map = value as unknown as PositioningMapData;
        const nodes = Array.isArray(map.nodes) ? map.nodes : [];
        return `
          ${sectionHeading}
          ${map.subtitle ? `<p style="margin:4px 0 8px;color:#5A546E;">${escapeHtml(map.subtitle)}</p>` : ''}
          <p style="margin:4px 0 8px;font-size:9.5pt;color:#5A546E;">
            <strong>Eje X:</strong> ${escapeHtml(map.xAxis?.left || 'Izquierda')} → ${escapeHtml(map.xAxis?.right || 'Derecha')} ·
            <strong>Eje Y:</strong> ${escapeHtml(map.yAxis?.bottom || 'Inferior')} → ${escapeHtml(map.yAxis?.top || 'Superior')}
          </p>
          <table style="width:100%;border-collapse:collapse;margin:8px 0 12px;">
            <thead>
              <tr style="background:#201C2D;color:#FFFFFF;">
                <th style="border:1px solid #201C2D;padding:7px 10px;text-align:left;">Actor / Competidor</th>
                <th style="border:1px solid #201C2D;padding:7px 10px;text-align:left;">Eje X</th>
                <th style="border:1px solid #201C2D;padding:7px 10px;text-align:left;">Eje Y</th>
                <th style="border:1px solid #201C2D;padding:7px 10px;text-align:left;">Observación</th>
              </tr>
            </thead>
            <tbody>
              ${nodes
                .map(
                  (n) => `
                  <tr style="${n.isClient ? 'background:#EFEDF2;font-weight:bold;' : ''}">
                    <td style="border:1px solid #D8D4DE;padding:6px 10px;">${escapeHtml(n.name)}${n.clientBadge ? ` (${escapeHtml(n.clientBadge)})` : ''}</td>
                    <td style="border:1px solid #D8D4DE;padding:6px 10px;">${escapeHtml(n.x)}</td>
                    <td style="border:1px solid #D8D4DE;padding:6px 10px;">${escapeHtml(n.y)}</td>
                    <td style="border:1px solid #D8D4DE;padding:6px 10px;">${escapeHtml(n.statusNote || '—')}</td>
                  </tr>`
                )
                .join('')}
            </tbody>
          </table>
          ${map.footerNote ? `<p style="margin:6px 0 10px;font-size:9.5pt;color:#5A546E;"><strong>Nota:</strong> ${escapeHtml(map.footerNote)}</p>` : ''}`;
      }

      if (key === 'launchTimeline' && value) {
        if (Array.isArray(value)) {
          return `${sectionHeading}${renderGdocValueHtml(value, 0)}`;
        }
        const tl = value as LaunchTimelineData;
        const periods = tl.periods || [];
        const tracks = tl.tracks || [];
        return `
          ${sectionHeading}
          <table style="width:100%;border-collapse:collapse;margin:8px 0 12px;">
            <thead>
              <tr style="background:#201C2D;color:#FFFFFF;">
                <th style="border:1px solid #201C2D;padding:7px 10px;text-align:left;">Frente / Etapa</th>
                <th style="border:1px solid #201C2D;padding:7px 10px;text-align:left;">Responsable</th>
                <th style="border:1px solid #201C2D;padding:7px 10px;text-align:left;">Ventana (${escapeHtml(tl.timeUnitLabel || 'Períodos')})</th>
                <th style="border:1px solid #201C2D;padding:7px 10px;text-align:left;">Hitos</th>
              </tr>
            </thead>
            <tbody>
              ${tracks
                .map((tr) => {
                  const startLabel = periods[Math.max(0, tr.startPeriod - 1)] || `P${tr.startPeriod}`;
                  const endLabel = periods[Math.max(0, tr.endPeriod - 1)] || `P${tr.endPeriod}`;
                  return `
                    <tr>
                      <td style="border:1px solid #D8D4DE;padding:6px 10px;font-weight:bold;">${escapeHtml(tr.stageName)}</td>
                      <td style="border:1px solid #D8D4DE;padding:6px 10px;">${escapeHtml(tr.owner || 'Por definir')}</td>
                      <td style="border:1px solid #D8D4DE;padding:6px 10px;">${escapeHtml(`${startLabel} → ${endLabel}`)}</td>
                      <td style="border:1px solid #D8D4DE;padding:6px 10px;">${escapeHtml((tr.milestones || []).join(' · ') || '—')}</td>
                    </tr>`;
                })
                .join('')}
            </tbody>
          </table>`;
      }

      if (key === 'preDesignedKpiLibrary' && Array.isArray(value)) {
        const cats = value as PreDesignedKpiCategory[];
        return `
          ${sectionHeading}
          <table style="width:100%;border-collapse:collapse;margin:8px 0 12px;">
            <thead>
              <tr style="background:#201C2D;color:#FFFFFF;">
                <th style="border:1px solid #201C2D;padding:7px 10px;text-align:left;">Categoría</th>
                <th style="border:1px solid #201C2D;padding:7px 10px;text-align:left;">KPI</th>
                <th style="border:1px solid #201C2D;padding:7px 10px;text-align:left;">Fórmula / Definición</th>
              </tr>
            </thead>
            <tbody>
              ${cats
                .flatMap((c) =>
                  (c.kpis || []).map(
                    (k) => `
                    <tr>
                      <td style="border:1px solid #D8D4DE;padding:6px 10px;font-weight:bold;">${escapeHtml(c.category)}</td>
                      <td style="border:1px solid #D8D4DE;padding:6px 10px;">${escapeHtml(k.name)}</td>
                      <td style="border:1px solid #D8D4DE;padding:6px 10px;">${escapeHtml(k.formula)}</td>
                    </tr>`
                  )
                )
                .join('')}
            </tbody>
          </table>`;
      }

      return `${sectionHeading}${renderGdocValueHtml(value, 0)}`;
    })
    .join('\n');

  const qualityHtml = `
    <h2 style="margin:24px 0 8px;padding-bottom:4px;border-bottom:2px solid #047857;color:#201C2D;font-size:14pt;">
      Control de Calidad Framework Outside V2.2
    </h2>
    <table style="width:100%;border-collapse:collapse;margin:8px 0 12px;">
      <thead>
        <tr>
          <th style="width:50%;background:#D1FAE5;border:1px solid #D8D4DE;padding:8px 10px;text-align:left;color:#065F46;">
            Criterios de Calidad del Entregable
          </th>
          <th style="width:50%;background:#FFE4E6;border:1px solid #D8D4DE;padding:8px 10px;text-align:left;color:#9F1239;">
            Red Flags a Auditar Antes de Cerrar
          </th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td style="width:50%;border:1px solid #D8D4DE;padding:8px 10px;vertical-align:top;">
            <ul style="margin:0;padding-left:18px;">
              ${spec.qualityCriteria.map((c) => `<li style="margin-bottom:4px;">${escapeHtml(c)}</li>`).join('')}
            </ul>
          </td>
          <td style="width:50%;border:1px solid #D8D4DE;padding:8px 10px;vertical-align:top;">
            <ul style="margin:0;padding-left:18px;">
              ${spec.redFlags.map((rf) => `<li style="margin-bottom:4px;">${escapeHtml(rf)}</li>`).join('')}
            </ul>
          </td>
        </tr>
      </tbody>
    </table>
    <p style="margin:8px 0;font-size:9.5pt;color:#201C2D;">
      <strong>Siguiente Salida:</strong> ${escapeHtml(spec.outputNext)} ·
      <strong>Pregunta de Validación (${escapeHtml(stage.code)}):</strong> ${escapeHtml(stage.validationQuestion)}
    </p>`;

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(title)}</title>
</head>
<body style="font-family:Arial,Helvetica,sans-serif;color:#201C2D;line-height:1.5;font-size:10.5pt;margin:0;padding:0;">
  <table style="width:100%;border-collapse:collapse;margin-bottom:16px;">
    <tr>
      <td style="background:#201C2D;color:#FFFFFF;padding:18px 20px;">
        <div style="color:#BFB2EA;font-size:9pt;font-weight:bold;margin-bottom:6px;">
          ${escapeHtml(stageBadge)} · OUTSIDE CO. FRAMEWORK V2.2
        </div>
        <h1 style="margin:0 0 6px;color:#FFFFFF;font-size:20pt;line-height:1.2;">${escapeHtml(title)}</h1>
        ${subtitle ? `<p style="margin:0;color:#EFEDF2;font-size:10.5pt;">${escapeHtml(subtitle)}</p>` : ''}
      </td>
    </tr>
  </table>

  <table style="width:100%;border-collapse:collapse;margin-bottom:18px;">
    <tbody>
      ${metaRows
        .map(
          ([k, v]) => `
          <tr>
            <td style="width:26%;border:1px solid #D8D4DE;padding:6px 10px;background:#F0EFEB;font-weight:bold;font-size:9.5pt;">${escapeHtml(k)}</td>
            <td style="width:74%;border:1px solid #D8D4DE;padding:6px 10px;font-size:9.5pt;">${escapeHtml(v)}</td>
          </tr>`
        )
        .join('')}
    </tbody>
  </table>

  ${sectionsHtml}
  ${qualityHtml}

  <p style="margin-top:24px;padding-top:8px;border-top:1px solid #D8D4DE;color:#5A546E;font-size:8.5pt;">
    Generado con Outside Co. Framework V2.2 · ${escapeHtml(spec.code)} (${escapeHtml(spec.title)}) · ${escapeHtml(dateStr)}
  </p>
</body>
</html>`;
}

