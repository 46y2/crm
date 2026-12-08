import type { OutsideStage } from '../../types/outsideDeliverable';

export const OUTSIDE_STAGES: OutsideStage[] = [
  {
    id: 'stage-1',
    code: 'Etapa 1',
    name: 'Comprensión del Mandato',
    crmStageMatch: 'Etapa 1: Conocer (Know / Diagnóstico)',
    principles: [
      'Propósito',
      'El Valor Existe Antes que la Solución',
      'Los Clientes Compran Soluciones, No Frameworks',
    ],
    validationQuestion: '¿Entendemos claramente qué quiere lograr el cliente y cómo definirá éxito?',
  },
  {
    id: 'stage-2',
    code: 'Etapa 2',
    name: 'Descubrimiento de Valor',
    crmStageMatch: 'Etapa 1: Conocer (Know / Diagnóstico)',
    principles: [
      'El Valor Existe Antes que la Solución',
      'El Valor No Siempre Está Completamente Visible',
      'Los Comportamientos Explican los Resultados',
    ],
    validationQuestion:
      '¿Entendemos suficientemente dónde existe el valor y qué factores influyen en él como para facilitar una decisión?',
  },
  {
    id: 'stage-3',
    code: 'Etapa 3',
    name: 'Priorización Estratégica',
    crmStageMatch: 'Etapa 2: Diseñar (Design / Solución)',
    principles: ['La Complejidad es Enemiga de la Decisión', 'El Conocimiento Perfecto No Existe'],
    validationQuestion:
      '¿Tenemos suficiente claridad para decidir qué oportunidad perseguir, cuál posponer y cuál descartar?',
  },
  {
    id: 'stage-4',
    code: 'Etapa 4',
    name: 'Diseño de Soluciones',
    crmStageMatch: 'Etapa 2: Diseñar (Design / Solución)',
    principles: ['Simpleza', 'Elegancia', 'Claridad', 'Propósito', 'El Valor Existe Antes que la Solución'],
    validationQuestion:
      '¿La solución propuesta es suficientemente clara, ejecutable y medible como para ser validada en el mundo real?',
  },
  {
    id: 'stage-5',
    code: 'Etapa 5',
    name: 'Validación y Aprendizaje',
    crmStageMatch: 'Etapa 5: Medir (Measure / Cierre)',
    principles: ['El Conocimiento Perfecto No Existe', 'Los Comportamientos Explican los Resultados', 'Propósito'],
    validationQuestion:
      '¿Tenemos suficiente evidencia para decidir si debemos escalar, ajustar, pausar o abandonar la solución?',
  },
];
