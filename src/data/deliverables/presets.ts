import type { ClientContext } from '../../types/outsideDeliverable';

export const CLIENT_CONTEXT_PRESETS: Record<string, ClientContext> = {
  metromuv: {
    id: 'metromuv',
    client: 'MetroMUV (Metro Emisora de Medios de Pago S.A.)',
    industry: 'Medios de Pago Prepago & Movilidad Urbana (Chile)',
    horizon: 'Ola 1 (Red Estaciones Metro) → Ola 2 (Comercio Urbano)',
    sponsor: 'Gerencia Comercial & Producto MetroMUV',
    challenge:
      'MetroMUV permite validar el pasaje de Metro/Red y pagar en cualquier comercio Visa/QR (similar a Mercado Pago, Tenpo, MACH). Busca crear un programa de lealtad en los comercios de las estaciones de Metro para generar tráfico y uso de la tarjeta, y luego expandirse a comercios fuera de la red.',
    environment:
      'Activos: millones de validaciones diarias de transporte, app MetroMUV, red de locatarios en estaciones. Competidores: Mercado Pago, Tenpo, MACH (Chile) y referentes globales Octopus Card y Suica + JRE POINT. Restricción: fricción cero en caja y co-financiamiento comercial.',
  },
  cduc: {
    id: 'cduc',
    client: 'Club Deportivo Universidad Católica (CDUC)',
    industry: 'Clubes Deportivos, Sociales y Bienestar Familiar',
    horizon: 'Estrategia 2035',
    sponsor: 'Directorio y Gerencia General CDUC',
    challenge:
      'Evolucionar desde un club deportivo de liderazgo consolidado hacia una comunidad familiar activa con mayor sentido de pertenencia, recurrencia y LTV familiar.',
    environment:
      'Activos: fuerte identidad UC, ramas deportivas, infraestructura y familias socias. Competencia: tiempo libre familiar, clubes de colonia (CUBA, Regatas Lima, Pinheiros) y clubes de bienestar (David Lloyd, Life Time).',
  },
};

export function createBlankClientContext(): ClientContext {
  return {
    id: `custom-${Date.now()}`,
    crmCliente: '',
    crmProyectoId: '',
    client: '',
    industry: '',
    horizon: '',
    sponsor: '',
    challenge: '',
    environment: '',
  };
}
