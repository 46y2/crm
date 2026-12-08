import type { DeliverableSpec } from '../../types/outsideDeliverable';

export const STAGE_4_PART_B_DELIVERABLES: DeliverableSpec[] = [
  {
    id: 'experience-blueprint',
    stageId: 'stage-4',
    code: '4.4',
    title: 'Experience Blueprint',
    version: 'v1.0',
    purpose:
      'Traducir la Arquitectura de Valor en una secuencia de interacciones reales (Antes, Durante y Después), identificando momentos críticos, fricciones, respaldo backstage y señales capturadas.',
    questionAnswered:
      '¿Cómo vive la audiencia la solución paso a paso, dónde eliminamos fricción y qué ocurre detrás de escena?',
    guidingPrinciple: 'La sofisticación aumenta hacia adentro; la simplicidad aumenta hacia afuera.',
    processSteps: [
      'Delimitar horizonte del journey (Antes → Durante → Después)',
      'Mapear etapas, comportamiento objetivo y puntos de contacto',
      'Identificar momentos críticos (Moments of Truth)',
      'Diseñar mitigación explícita de fricciones',
      'Conectar frontstage con reglas backstage y señales capturadas',
    ],
    redFlags: [
      'Aumentar pasos de registro o validación antes de entregar valor.',
      'Confundir Experience Blueprint con calendario de envíos push/email.',
      'Ignorar la experiencia física en torniquete y punto de venta.',
      'No capturar señales observables en cada etapa.',
    ],
    qualityCriteria: ['Valor visible temprano y fricción mínima en caja.', 'Conexión clara frontstage ↔ backstage ↔ señal.'],
    outputNext: 'Alimenta Paso 5: Capability Map y Paso 7: Artefactos Tangibles.',
    defaultPayload: {
      deliverableType: 'experience-blueprint',
      metadata: {
        title: 'Experience Blueprint: Journey del Pasajero-Comprador MetroMUV',
        subtitle: 'Diseño de experiencia sin fricción desde la recarga y el viaje hasta la compra y recompensa en estación.',
        frameworkStage: 'ETAPA 4 · DISEÑO DE SOLUCIONES · PASO 4',
        deliverable: 'Experience Blueprint v1.0',
        client: 'MetroMUV',
        horizon: 'End-to-End Journey',
        date: 'Diciembre 2026',
        owner: 'OUTSIDE CO. · Non-linear thinkers',
      },
      experienceOverview: {
        experiencePromise:
          'Tu misma tarjeta de viaje te devuelve saldo automático cada vez que compras en tu ruta diaria, sin cupones ni pasos extra.',
        timeToFirstValue: 'Inmediato en la primera compra elegible dentro de la estación.',
        corePrinciplesApplied: ['Fricción Cero en Caja', 'Valor en Moneda Conocida', 'Aprender de Cada Interacción'],
      },
      journeyStages: [
        {
          stageId: '01',
          stageName: 'Descubrimiento y Recarga Unificada',
          phase: 'Antes',
          userGoal: 'Cargar saldo para moverse en la semana con tranquilidad.',
          targetBehavior: 'Recargar monto mayor para cubrir pasajes + compras al paso.',
          touchpoints: 'App MetroMUV (Home / Carga de Saldo) y señalética en acceso estación.',
          valueDelivered: 'Claridad de que el mismo saldo sirve para viajar y ganar cashback en locales de estación.',
          backstageTrigger: 'Detección de usuario activo de transporte sin compras POS recientes.',
          signalCaptured: 'Monto de recarga y visualización de comercios activos en estación habitual.',
        },
        {
          stageId: '02',
          stageName: 'Validación de Viaje & Trigger Contextual',
          phase: 'Durante',
          userGoal: 'Ingresar o salir rápido de la estación en su trayecto diario.',
          targetBehavior: 'Identificar local adherido en su estación sin desviarse de su ruta.',
          touchpoints: 'Torniquete Metro + Señalética POP en local de estación + Notificación contextual ligera.',
          valueDelivered: 'Recordatorio oportuno en el momento y lugar exacto.',
          backstageTrigger: 'Evento de validación en estación con comercios ancla activos.',
          signalCaptured: 'Estación, franja horaria y apertura/interacción con aviso.',
        },
        {
          stageId: '03',
          stageName: 'Pago en Caja & Abono Automático',
          phase: 'Durante',
          userGoal: 'Pagar su café/colación en segundos sin retrasar la fila.',
          targetBehavior: 'Pagar con tarjeta física o digital MetroMUV en el POS.',
          touchpoints: 'POS del comercio en estación + Comprobante/Push instantáneo en App.',
          valueDelivered: 'Confirmación inmediata de cashback abonado directo a su billetera MetroMUV.',
          backstageTrigger: 'Matching automático de Merchant ID afiliado + regla de recompensa.',
          signalCaptured: 'Transacción POS, ticket promedio, rubro y tiempo transcurrido desde validación Metro.',
        },
        {
          stageId: '04',
          stageName: 'Progreso y Recurrencia Semanal',
          phase: 'Después',
          userGoal: 'Aprovechar su saldo acumulado en próximos viajes o compras.',
          targetBehavior: 'Repetir compra en ruta para completar meta semanal y recargar nuevamente.',
          touchpoints: 'Barra de progreso simple en App MetroMUV.',
          valueDelivered: 'Sensación tangible de ahorro mensual en transporte y compras cotidianas.',
          backstageTrigger: 'Conteo de compras recurrentes y gatillo de bono de continuidad.',
          signalCaptured: 'Frecuencia mensual, tasa de retención y crecimiento de saldo promedio.',
        },
      ],
      criticalMoments: [
        {
          momentName: 'Momento en Caja (10 segundos decisivos)',
          stageRef: '03 · Pago en Caja',
          frictionRisk: 'Si el usuario debe activar un cupón o explicar una promo al cajero, abandona.',
          designResolution: 'Regla 100% automática por pago con MetroMUV en comercio afiliado.',
        },
        {
          momentName: 'Temor a quedarse sin saldo de pasaje',
          stageRef: '01 · Recarga Unificada',
          frictionRisk: 'Usuario evita gastar en tiendas para no quedarse sin pasaje de vuelta.',
          designResolution: "Indicador visual de 'Saldo protegido para tus próximos 2 viajes' + recarga rápida en 1 toque.",
        },
      ],
    },
  },
  {
    id: 'capability-map',
    stageId: 'stage-4',
    code: '4.5',
    title: 'Capability Map',
    version: 'v1.0',
    purpose:
      'Identificar y evaluar las capacidades habilitadoras en personas, datos, procesos, tecnología y partners necesarias para operar la solución, aprovechando activos existentes antes de crear nuevos.',
    questionAnswered:
      '¿Qué habilidades organizacionales y habilitadores se requieren en personas, datos, procesos, tecnología y partners para operar en piloto y escala?',
    guidingPrinciple:
      'Aprovechar activos existentes antes de crear nuevos; una solución no debe depender completamente de tecnología.',
    processSteps: [
      'Derivar requerimientos desde Arquitectura de Valor y Experience Blueprint',
      'Clasificar en los 5 dominios (Personas, Datos, Procesos, Tecnología, Partners)',
      'Diagnosticar brechas (Lista / Subutilizada / Brecha Media / Crítica)',
      'Separar solución liviana para Piloto vs. arquitectura de Escala',
      'Asignar dueños y gobernanza operativa',
    ],
    redFlags: [
      'Reducir el mapa a una lista de compras de software.',
      'Ignorar capacidades comerciales, de punto de venta o gobernanza.',
      'Exigir arquitectura de escala masiva para ejecutar el piloto.',
      'Dejar capacidades críticas sin responsable claro.',
    ],
    qualityCriteria: [
      'Cobertura equilibrada de las 5 dimensiones Outside.',
      'Distinción clara entre operación mínima viable (piloto) y escala.',
    ],
    outputNext: 'Alimenta Paso 6: Measurement Model y Paso 8: Pilot Plan.',
    defaultPayload: {
      deliverableType: 'capability-map',
      metadata: {
        title: 'Capability Map: Habilitadores MetroMUV Ruta',
        subtitle: 'Mapeo de capacidades en Personas, Datos, Procesos, Tecnología y Partners para Ola 1 y Ola 2.',
        frameworkStage: 'ETAPA 4 · DISEÑO DE SOLUCIONES · PASO 5',
        deliverable: 'Capability Map v1.0',
        client: 'MetroMUV',
        horizon: 'Piloto → Escala',
        date: 'Diciembre 2026',
        owner: 'OUTSIDE CO. · Non-linear thinkers',
      },
      capabilityOverview: {
        coreReadinessSummary:
          'MetroMUV cuenta con rieles de pago Visa/QR y base de usuarios activa; el mayor esfuerzo inicial está en la articulación comercial con locatarios de estación y la conciliación automática de cashback.',
        existingAssetsLeveraged: [
          'App MetroMUV operativa',
          'Base activa de validadores Pasaje QR/Tarjeta',
          'Relación institucional Metro de Santiago con locatarios',
        ],
        buildVsBuyOrPartnerLogic:
          'Operar el piloto con reglas de motor de cashback livianas sobre transacciones Visa existentes antes de construir desarrollos complejos.',
      },
      capabilityDomains: [
        {
          domainName: 'Personas & Gobernanza',
          readinessScore: 60,
          capabilities: [
            {
              name: 'Célula conjunta Comercial MetroMUV + Locatarios Metro',
              status: 'Brecha Media',
              pilotRequirement: 'Equipo dedicado para cerrar 15–20 locales en 5 estaciones piloto.',
              scaleRequirement: 'Ejecutivos comerciales dedicados por línea y expansión urbana.',
              owner: 'Gerencia Comercial',
            },
          ],
        },
        {
          domainName: 'Datos & Analítica',
          readinessScore: 75,
          capabilities: [
            {
              name: 'Cruce de eventos de validación de estación con compras POS',
              status: 'Subutilizada',
              pilotRequirement: 'Tablero semanal de cohorte piloto (viaje + compra).',
              scaleRequirement: 'Motor en tiempo real de propensión y recomendación por ruta.',
              owner: 'Data & Analytics',
            },
          ],
        },
        {
          domainName: 'Procesos & Operación',
          readinessScore: 35,
          capabilities: [
            {
              name: 'Liquidación y facturación de co-aporte con comercios',
              status: 'Brecha Crítica',
              pilotRequirement: 'Liquidación quincenal semi-automatizada por Merchant ID.',
              scaleRequirement: 'Clearing automático mensual integrado a facturación.',
              owner: 'Operaciones & Finanzas',
            },
          ],
        },
        {
          domainName: 'Tecnología & Canales',
          readinessScore: 95,
          capabilities: [
            {
              name: 'Abono automático de cashback en billetera prepago',
              status: 'Lista',
              pilotRequirement: 'Reglas de abono batch diario o instantáneo por comercio afiliado.',
              scaleRequirement: 'Motor dinámico de reglas por frecuencia, horario y categoría.',
              owner: 'Producto & Tecnología',
            },
          ],
        },
        {
          domainName: 'Partners & Ecosistema',
          readinessScore: 60,
          capabilities: [
            {
              name: 'Onboarding rápido y señalética POP en locales de estación',
              status: 'Brecha Media',
              pilotRequirement: 'Kit POP estandarizado en caja + capacitación breve a locatarios.',
              scaleRequirement: 'Portal de autogestión y reportes para marcas aliadas.',
              owner: 'Alianzas & Trade',
            },
          ],
        },
      ],
    },
  },
  {
    id: 'measurement-model',
    stageId: 'stage-4',
    code: '4.6',
    title: 'Measurement Model',
    version: 'v1.0',
    purpose:
      'Definir un sistema claro y accionable de medición conectando hipótesis falsables, señales conductuales observables (causas), métricas de resultado (consecuencias) y umbrales de decisión.',
    questionAnswered:
      '¿Cómo sabremos con evidencia si la solución funciona y qué comportamientos observables explican los resultados?',
    guidingPrinciple: 'Los comportamientos explican los resultados; toda solución debe poder validarse desde el diseño.',
    processSteps: [
      'Traducir Solution Thesis en hipótesis falsables',
      'Separar Comportamientos (causas) de Resultados (consecuencias)',
      'Definir señales tempranas por etapa del journey',
      'Establecer KPIs, baselines, metas y métricas guardrail',
      'Definir umbrales explícitos de decisión para Etapa 5',
    ],
    redFlags: [
      'Medir solo vanidad o actividad (clics, descargas, puntos emitidos).',
      'Carecer de hipótesis falsables ni umbrales de éxito.',
      'Omitir métricas guardrail de margen y subsidio.',
    ],
    qualityCriteria: ['Causalidad explícita Comportamiento → Resultado.', 'Umbrales claros para Escalar, Iterar, Pausar o Abandonar.'],
    outputNext: 'Alimenta Paso 7: Artefactos Tangibles, Paso 8: Pilot Plan y Etapa 5.',
    defaultPayload: {
      deliverableType: 'measurement-model',
      metadata: {
        title: 'Measurement Model: MetroMUV Ruta Rewards',
        subtitle: 'Registro de hipótesis, cadena comportamiento-resultado, KPIs y umbrales de decisión.',
        frameworkStage: 'ETAPA 4 · DISEÑO DE SOLUCIONES · PASO 6',
        deliverable: 'Measurement Model v1.0',
        client: 'MetroMUV',
        horizon: 'Piloto & Escala',
        date: 'Diciembre 2026',
        owner: 'OUTSIDE CO. · Non-linear thinkers',
      },
      measurementOverview: {
        northStarOutcome:
          'Porcentaje de usuarios activos de transporte MetroMUV con recurrencia comercial mensual (>= 3 compras POS/mes) y margen neto positivo por usuario.',
        behaviorToOutcomeChain:
          'Incentivo simple en estación → Pago con MetroMUV en compra al paso + Mayor recarga semanal → Mayor intercambio Visa, float y retención.',
        instrumentationPrinciple:
          'Aprovechar logs de validación QR/Tarjeta y transacciones Visa POS sin requerir encuestas masivas.',
      },
      hypothesesRegister: [
        {
          hypothesisId: 'H1',
          statement:
            'Si ofrecemos cashback directo en saldo MetroMUV en cafés y locales de conveniencia dentro de estaciones ancla, al menos el 18% de los pasajeros habituales de esas estaciones realizará una compra comercial en 30 días.',
          targetBehavior: 'Primer pago POS con MetroMUV en comercio de estación.',
          earlySignal: 'Tasa de conversión en caja dentro de los 15 minutos posteriores a validar pasaje.',
          validationMetric: '% de activación comercial sobre cohorte expuesta.',
          successThreshold: '>= 18% en 30 días (vs. baseline actual ~4%).',
        },
        {
          hypothesisId: 'H2',
          statement:
            'Si vinculamos un bono adicional al completar 3 compras en ruta en el mes, los usuarios activados aumentarán su frecuencia comercial a >= 3.5 compras/mes y su recarga promedio en +25%.',
          targetBehavior: 'Repetición semanal de uso en comercios y recarga unificada.',
          earlySignal: 'Segunda compra dentro de los 10 días posteriores a la primera.',
          validationMetric: 'Frecuencia mensual de compras POS y ticket promedio de recarga.',
          successThreshold: '>= 3.5 compras/mes y +25% recarga vs. grupo control.',
        },
        {
          hypothesisId: 'H3',
          statement: 'Los locatarios de estaciones ancla aceptarán co-financiar al menos el 70% del cashback a cambio de tráfico incremental medible.',
          targetBehavior: 'Adhesión comercial y renovación tras primer mes de piloto.',
          earlySignal: 'Tasa de cierre en reuniones comerciales piloto.',
          validationMetric: '% de incentivo cubierto por co-aporte de comercios.',
          successThreshold: '>= 70% de co-financiamiento promedio.',
        },
      ],
      kpiTree: [
        {
          kpiName: 'Tasa de Activación Comercial en Estación',
          kpiCategory: 'Comerciales',
          causalRole: 'Comportamiento',
          definition: 'Usuarios con >=1 compra POS en estación / Total usuarios que validaron en estación piloto.',
          baseline: '4.2%',
          target: '>= 18.0%',
        },
        {
          kpiName: 'Frecuencia Mensual de Compra POS',
          kpiCategory: 'Retención de Clientes',
          causalRole: 'Comportamiento',
          definition: 'Promedio de transacciones comerciales por usuario activado al mes.',
          baseline: '1.3',
          target: '>= 3.5',
        },
        {
          kpiName: 'Monto Promedio de Recarga Mensual (Float)',
          kpiCategory: 'Financieros',
          causalRole: 'Resultado',
          definition: 'Pesos cargados promedio por usuario activo al mes.',
          baseline: '$18.500',
          target: '>= $23.500 (+27%)',
        },
        {
          kpiName: 'Co-Financiamiento Comercial Efectivo',
          kpiCategory: 'Financieros',
          causalRole: 'Guardrail',
          definition: '% del cashback total financiado directamente por locatarios adheridos.',
          baseline: '0%',
          target: '>= 70%',
        },
        {
          kpiName: 'Tasa de Fricción / Reclamos en Caja',
          kpiCategory: 'Atención al Cliente',
          causalRole: 'Guardrail',
          definition: '% de transacciones piloto con incidencia en abono o caja.',
          baseline: '0%',
          target: '< 2.5%',
        },
        {
          kpiName: 'Tiempo de Onboarding de Locatario Piloto',
          kpiCategory: 'Gestión',
          causalRole: 'Comportamiento',
          definition: 'Días hábiles desde firma de acuerdo hasta habilitación POP y Merchant ID.',
          baseline: '15 días',
          target: '<= 5 días',
        },
      ],
      preDesignedKpiLibrary: [
        {
          category: 'Financieros',
          description: 'Miden captura de valor económico, margen unitario, co-financiamiento y retorno de inversión.',
          kpis: [
            {
              id: 'KPI-FIN-01',
              name: 'Margen Neto por Usuario Activo (Unit Economics)',
              formula: '(Ingresos Intercambio + Float + Co-funding) - Costo Subsidio Neto',
              stage5Candidate: true,
            },
            {
              id: 'KPI-FIN-02',
              name: 'Ratio de Co-Financiamiento de Aliados (%)',
              formula: 'Aporte Económico Aliados / Total Beneficios Entregados',
              stage5Candidate: true,
            },
            {
              id: 'KPI-FIN-03',
              name: 'Payback Period de Incentivo de Activación',
              formula: 'Costo de Adquisición/Activación / Margen Mensual Incremental',
              stage5Candidate: true,
            },
            {
              id: 'KPI-FIN-04',
              name: 'Incremento en Saldo Promedio Cargado (Float)',
              formula: 'Saldo Medio Mensual Cohorte Piloto vs. Grupo Control',
              stage5Candidate: true,
            },
          ],
        },
        {
          category: 'Comerciales',
          description: 'Miden conversión transaccional, expansión de red aliada, ticket promedio y cross-sell.',
          kpis: [
            {
              id: 'KPI-COM-01',
              name: 'Tasa de Activación Comercial (Cross-Sell)',
              formula: 'Usuarios Activos Base que realizan >=1 compra en ecosistema / Total Base Expuesta',
              stage5Candidate: true,
            },
            {
              id: 'KPI-COM-02',
              name: 'Ticket Promedio Transaccional',
              formula: 'Volumen Bruto de Ventas (GMV) / Número de Transacciones',
              stage5Candidate: true,
            },
            {
              id: 'KPI-COM-03',
              name: 'Tasa de Adhesión de Comercios / Aliados Objetivo',
              formula: 'Comercios Activos Operando / Total Comercios Prospectados',
              stage5Candidate: true,
            },
            {
              id: 'KPI-COM-04',
              name: 'Participación de Gasto (Share of Wallet en Ruta)',
              formula: 'Gasto con Medio de Pago Cliente / Gasto Estimado en Categorías Ancla',
              stage5Candidate: false,
            },
          ],
        },
        {
          category: 'Gestión',
          description: 'Miden velocidad de ejecución operativa, cumplimiento de hitos, calidad de instrumentación y eficiencia interna.',
          kpis: [
            {
              id: 'KPI-GES-01',
              name: 'Tiempo de Habilitación (Time-to-Live) de Aliado',
              formula: 'Días corridos entre cierre comercial y operación en vivo con señalética',
              stage5Candidate: true,
            },
            {
              id: 'KPI-GES-02',
              name: 'Tasa de Precisión de Acreditación Automática',
              formula: 'Beneficios abonados sin intervención manual / Total transacciones elegibles',
              stage5Candidate: true,
            },
            {
              id: 'KPI-GES-03',
              name: 'Cumplimiento de SLA de Conciliación y Liquidación',
              formula: '% de cierres quincenales/mensuales liquidados en plazo con aliados',
              stage5Candidate: false,
            },
            {
              id: 'KPI-GES-04',
              name: 'Cobertura de Instrumentación de Señales',
              formula: '% de etapas del Experience Blueprint con eventos trazables activos',
              stage5Candidate: true,
            },
          ],
        },
        {
          category: 'Atención al Cliente',
          description: 'Miden fricción percibida, claridad de propuesta, resolución de incidencias y satisfacción en punto de contacto.',
          kpis: [
            {
              id: 'KPI-ATC-01',
              name: 'Tasa de Fricción / Contacto por Transacción',
              formula: 'Tickets o consultas sobre beneficios / Total transacciones con beneficio',
              stage5Candidate: true,
            },
            {
              id: 'KPI-ATC-02',
              name: 'Customer Effort Score (CES) en Canje / Uso',
              formula: 'Puntaje promedio de facilidad percibida en caja o app (escala 1–7)',
              stage5Candidate: true,
            },
            {
              id: 'KPI-ATC-03',
              name: 'Tiempo Medio de Resolución de Discrepancias (MTTR)',
              formula: 'Horas promedio desde reclamo de abono no recibido hasta resolución',
              stage5Candidate: false,
            },
            {
              id: 'KPI-ATC-04',
              name: 'Índice de Comprensión de Propuesta de Valor',
              formula: '% de usuarios piloto que explican correctamente cómo ganar/usar el beneficio',
              stage5Candidate: true,
            },
          ],
        },
        {
          category: 'Retención de Clientes',
          description: 'Miden hábito recurrente, permanencia por cohorte, frecuencia de uso y LTV de relación.',
          kpis: [
            {
              id: 'KPI-RET-01',
              name: 'Tasa de Segunda Compra (Habit Loop Trigger)',
              formula: 'Usuarios que realizan una 2da compra dentro de 14 días / Usuarios con 1ra compra',
              stage5Candidate: true,
            },
            {
              id: 'KPI-RET-02',
              name: 'Frecuencia Mensual de Uso Recurrente',
              formula: 'Promedio de transacciones activas por usuario retenido al mes',
              stage5Candidate: true,
            },
            {
              id: 'KPI-RET-03',
              name: 'Retención de Cohorte a 30 / 60 / 90 Días',
              formula: 'Usuarios activos en mes N / Usuarios activados en mes 0',
              stage5Candidate: true,
            },
            {
              id: 'KPI-RET-04',
              name: 'Tasa de Reactivación de Usuarios Dormidos',
              formula: 'Usuarios sin uso >30 días que vuelven a transaccionar tras nudge contextual',
              stage5Candidate: false,
            },
          ],
        },
      ],
    },
  },
  {
    id: 'artefactos-tangibles',
    stageId: 'stage-4',
    code: '4.7',
    title: 'Artefactos Tangibles',
    version: 'v1.0',
    purpose:
      'Traducir las decisiones de la solución en piezas concretas, visibles y manipulables (wireframes, diagramas, piezas POP en punto de venta y dashboards conceptuales) para alinear y validar antes de desarrollar a escala.',
    questionAnswered: '¿Cómo se ve, se entiende y se opera concretamente la solución en el mundo real antes de construirla a escala?',
    guidingPrinciple: 'Los clientes compran soluciones, no frameworks; la claridad es parte del trabajo.',
    processSteps: [
      'Seleccionar momentos críticos a tangibilizar',
      'Definir formato y fidelidad adecuada por artefacto',
      'Materializar piezas con foco en simpleza y claridad',
      'Conectar cada pieza con la hipótesis que valida',
      'Empaquetar kit operativo para el piloto',
    ],
    redFlags: [
      'Invertir en diseño cosmético para pantallas irrelevantes.',
      'Tangibilizar solo app olvidando punto de venta y aliados.',
      'Entregar mockups sin vínculo con hipótesis ni comportamiento.',
    ],
    qualityCriteria: [
      'Comprensión inmediata en segundos por usuario y aliado.',
      'Trazabilidad explícita Artefacto → Etapa Journey → Hipótesis.',
    ],
    outputNext: 'Alimenta Paso 8: Pilot Plan y ejecución en Etapa 5.',
    defaultPayload: {
      deliverableType: 'artefactos-tangibles',
      metadata: {
        title: 'Artefactos Tangibles: Kit Visual y Operativo MetroMUV Ruta',
        subtitle: 'Inventario de prototipos de flujo, señalética en estaciones y tablero de seguimiento para validación.',
        frameworkStage: 'ETAPA 4 · DISEÑO DE SOLUCIONES · PASO 7',
        deliverable: 'Artefactos Tangibles v1.0',
        client: 'MetroMUV',
        horizon: 'Kit Piloto Ola 1',
        date: 'Diciembre 2026',
        owner: 'OUTSIDE CO. · Non-linear thinkers',
      },
      tangibilizationOverview: {
        tangibilizationGoal:
          'Hacer visible la propuesta de valor tanto en el teléfono del pasajero como en el mostrador del locatario de estación.',
        fidelityStrategy:
          'Fidelidad media interactiva para flujos App + piezas POP impresas reales para cajas de locales piloto.',
        principlesApplied: ['Valor en Moneda Conocida', 'Fricción Cero en Caja'],
      },
      artifacts: [
        {
          artifactId: 'ART-01',
          name: "Módulo 'En Tu Estación' & Barra de Progreso en App MetroMUV",
          artifactType: 'Wireframe / Mockup Interactivo',
          targetAudience: 'Pasajero / Usuario MetroMUV',
          linkedJourneyStage: '01 · Recarga Unificada & 04 · Recurrencia',
          hypothesisTested: 'H1 y H2',
          keyElements:
            'Muestra locales adheridos en su estación habitual, cashback directo en pesos y progreso hacia bono semanal.',
        },
        {
          artifactId: 'ART-02',
          name: "Kit Señalética POP 'Paga con MetroMUV y Gana Saldo'",
          artifactType: 'Pieza Física / POP Punto de Venta',
          targetAudience: 'Pasajero en tránsito y Cajero locatario',
          linkedJourneyStage: '02 · Trigger Contextual & 03 · Pago en Caja',
          hypothesisTested: 'H1',
          keyElements: 'Hablador de caja, sticker en POS y tótem en salida de torniquete con mensaje de devolución directa.',
        },
        {
          artifactId: 'ART-03',
          name: 'One-Pager Comercial de Co-Financiamiento para Locatarios',
          artifactType: 'Diagrama Operativo / Comercial',
          targetAudience: 'Dueños y administradores de locales en estaciones',
          linkedJourneyStage: 'Arquitectura de Valor · Aliados',
          hypothesisTested: 'H3',
          keyElements: 'Explica en 1 página cómo el local atrae tráfico de pasajeros sin integración técnica compleja.',
        },
        {
          artifactId: 'ART-04',
          name: 'Dashboard Semanal de Cohorte Piloto (Viaje → Compra → Float)',
          artifactType: 'Dashboard Conceptual',
          targetAudience: 'Comité Ejecutivo MetroMUV',
          linkedJourneyStage: 'Measurement Model',
          hypothesisTested: 'H1, H2 y H3',
          keyElements: 'Visualiza activación por estación, frecuencia de compra, recarga incremental y subsidio neto.',
        },
      ],
    },
  },
  {
    id: 'pilot-plan',
    stageId: 'stage-4',
    code: '4.8',
    title: 'Pilot Plan',
    version: 'v1.0',
    purpose:
      'Diseñar una estrategia de pilotaje controlada, acotada, ejecutable y medible para validar las hipótesis críticas en el mundo real antes de comprometer inversiones de escala.',
    questionAnswered:
      '¿Qué vamos a validar, cómo lo validaremos en entorno controlado y qué criterios definirán escalar, ajustar, pausar o abandonar?',
    guidingPrinciple: 'El conocimiento perfecto no existe; reducir incertidumbre lo suficiente para tomar mejores decisiones.',
    processSteps: [
      'Priorizar hipótesis críticas a validar (H1–H3)',
      'Delimitar alcance controlado (estaciones, cohorte, duración, grupo control)',
      'Definir operación mínima viable aprovechando activos actuales',
      'Instrumentar seguimiento semanal y métricas guardrail',
      'Establecer matriz explícita de decisión de salida hacia Etapa 5',
    ],
    redFlags: [
      'Piloto tan grande que equivale a un lanzamiento masivo sin aprendizaje.',
      'Piloto sin hipótesis falsables ni umbrales previos de éxito.',
      'Terminar el piloto sin una instancia formal de decisión.',
    ],
    qualityCriteria: [
      'Austeridad operativa y velocidad de aprendizaje.',
      'Puente directo hacia el Validation & Learning Report de Etapa 5.',
    ],
    outputNext: 'Cierra Etapa 4 y habilita ejecución de Etapa 5: Validation & Learning Report.',
    defaultPayload: {
      deliverableType: 'pilot-plan',
      metadata: {
        title: 'Pilot Plan: Validación Ola 1 en Estaciones Ancla Metro',
        subtitle: 'Diseño de experimento controlado de 8 semanas para validar activación comercial, recurrencia y co-aporte.',
        frameworkStage: 'ETAPA 4 · DISEÑO DE SOLUCIONES · PASO 8',
        deliverable: 'Pilot Plan v1.0',
        client: 'MetroMUV',
        horizon: '8 Semanas (2 Prep + 6 En Vivo)',
        date: 'Diciembre 2026',
        owner: 'OUTSIDE CO. · Non-linear thinkers',
      },
      pilotOverview: {
        pilotObjective:
          'Validar con evidencia real si los usuarios de transporte MetroMUV adoptan el pago comercial en locales de estación bajo cashback automático y si el modelo es económicamente sostenible.',
        controlledScope:
          '5 estaciones de Metro de alto flujo multimodal + 15 a 20 locales ancla (café, comida al paso, conveniencia, farmacia) + grupo de control de 5 estaciones equivalentes.',
        leanExecutionLogic:
          'Sin desarrollo de integraciones en POS de terceros: identificación automática por Merchant ID Visa y abono batch diario en billetera MetroMUV.',
        durationAndPhases: [
          {
            phaseCode: 'FASE 0',
            phaseName: 'Alineación, Cierre Comercial & Setup Técnico',
            duration: 'Semanas 1 – 2 (2 semanas)',
            focus:
              'Habilitación de comercios ancla, carga de Merchant IDs Visa en motor de reglas, producción/instalación de señalética POP en cajas y QA de abono batch.',
            exitGate: '100% de locales piloto con POP instalado y prueba de transacción + abono verificada.',
          },
          {
            phaseCode: 'FASE 1',
            phaseName: 'Soft Launch & Calibración de Fricción en Caja',
            duration: 'Semana 3 (1 semana)',
            focus:
              'Activación controlada en 2 estaciones iniciales para observar tiempos en fila, comprensión del mensaje en caja y precisión de acreditación diaria.',
            exitGate: 'Tasa de reclamos < 2% y tiempos de atención sin desviación en hora punta.',
          },
          {
            phaseCode: 'FASE 2',
            phaseName: 'Operación en Vivo Completa & Seguimiento por Cohorte',
            duration: 'Semanas 4 – 7 (4 semanas)',
            focus:
              'Despliegue en las 5 estaciones piloto, activación de nudges contextuales post-validación y monitoreo semanal de 1ra compra, 2da compra y recarga.',
            exitGate: '4 semanas completas de lectura conductual comparada contra grupo de control.',
          },
          {
            phaseCode: 'FASE 3',
            phaseName: 'Corte de Evidencia, Liquidación & Comité de Decisión',
            duration: 'Semana 8 (1 semana)',
            focus:
              'Cierre de co-financiamiento con locatarios, consolidación del Validation & Learning Report (Etapa 5) y veredicto ejecutivo (Escalar / Ajustar / Pausar).',
            exitGate: 'Decisión formal aprobada para expansión Ola 1 o ajuste de mecánica.',
          },
        ],
      },
      launchTimeline: {
        timeUnitLabel: 'Semanas',
        totalPeriods: 8,
        periods: ['S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7', 'S8'],
        tracks: [
          {
            stageName: 'Fase 0 · Setup & Comercios',
            owner: 'Alianzas & Ops',
            startPeriod: 1,
            endPeriod: 2,
            barTone: 'lavender',
            milestones: ['Cierre 15–20 locales (co-aporte >= 70%)', 'Carga MIDs Visa + Kit POP + QA batch'],
          },
          {
            stageName: 'Fase 1 · Soft Launch',
            owner: 'Célula Piloto',
            startPeriod: 3,
            endPeriod: 3,
            barTone: 'lime',
            milestones: ['Marcha blanca 2 estaciones ancla', 'Validación fricción cero en caja (< 2% reclamos)'],
          },
          {
            stageName: 'Fase 2 · Operación en Vivo',
            owner: 'Growth & Data',
            startPeriod: 4,
            endPeriod: 7,
            barTone: 'ink',
            milestones: ['Despliegue total 5 estaciones + nudges ruta', 'Checkpoint S6: 2da compra & float vs. control'],
          },
          {
            stageName: 'Fase 3 · Evidencia & Decisión',
            owner: 'Sponsor & Outside',
            startPeriod: 8,
            endPeriod: 8,
            barTone: 'lime',
            milestones: ['Validation & Learning Report (Etapa 5)', 'Veredicto Comité: Escalar / Ajustar / Pausar'],
          },
        ],
      },
      decisionMatrix: {
        operationalGuardrails:
          'Tope de subsidio neto MetroMUV durante las 6 semanas en vivo; si la fricción en caja supera 3% de reclamos, se ajusta comunicación de inmediato.',
        exitScenarios: [
          {
            decision: 'ESCALAR (Ola 1 Completa + Preparar Ola 2)',
            condition: 'Activación >= 18%, frecuencia >= 3.5 compras/mes y co-financiamiento comercio >= 70%.',
          },
          {
            decision: 'ITERAR / AJUSTAR',
            condition:
              'Activación entre 10% y 17% o baja segunda compra: ajustar umbral de meta, categorías ancla o visibilidad POP antes de escalar.',
          },
          {
            decision: 'PAUSAR / REPLANTEAR MECANISMO',
            condition: 'Activación < 10% pese a alta comunicación: revisar atractivo de recompensa o fricción en recarga.',
          },
        ],
      },
    },
  },
  {
    id: 'solution-design-blueprint',
    stageId: 'stage-4',
    code: '4.MASTER',
    title: 'Solution Design Blueprint (Maestro Etapa 4)',
    version: 'v1.0',
    purpose:
      'Integrar en un único plano maestro coherente todas las piezas de la Etapa 4 (Benchmark, Patrones, Design Principles, Solution Thesis, Arquitectura de Valor, Experience Blueprint, Capability Map, Measurement Model, Artefactos y Pilot Plan).',
    questionAnswered:
      '¿Cuál es la arquitectura integral de la solución propuesta y por qué es ejecutable, medible y validable en el mundo real?',
    guidingPrinciple: 'La sofisticación aumenta hacia adentro; la simplicidad aumenta hacia afuera.',
    processSteps: [
      'Consolidar fundamentos estratégicos (Paso 0)',
      'Integrar Tesis de Solución y Mecanismo Principal (Pasos 1–2)',
      'Conectar Arquitectura de Valor y Experience Blueprint (Pasos 3–4)',
      'Alinear Capability Map y Measurement Model (Pasos 5–6)',
      'Cerrar con Artefactos Tangibles y Pilot Plan (Pasos 7–8)',
    ],
    redFlags: [
      'Incoherencia entre los incentivos de la Arquitectura de Valor y las métricas del Measurement Model.',
      'Solución más compleja que el problema original.',
    ],
    qualityCriteria: ['Coherencia end-to-end entre mandato, comportamiento, valor, experiencia y piloto.'],
    outputNext: 'Cierra Etapa 4 y habilita Etapa 5: Validation & Learning Report.',
    defaultPayload: {
      deliverableType: 'solution-design-blueprint',
      metadata: {
        title: 'Solution Design Blueprint: Ecosistema de Lealtad MetroMUV',
        subtitle:
          'Plano maestro integrador de Etapa 4: estrategia, mecanismo, intercambio de valor, experiencia, capacidades y piloto.',
        frameworkStage: 'ETAPA 4 · DISEÑO DE SOLUCIONES · BLUEPRINT MAESTRO',
        deliverable: 'Solution Design Blueprint v1.0',
        client: 'MetroMUV',
        horizon: 'Ola 1 (Estaciones) → Ola 2 (Urbano)',
        date: 'Diciembre 2026',
        owner: 'OUTSIDE CO. · Non-linear thinkers',
      },
      blueprintSummary: {
        solutionThesis:
          'Convertir la validación diaria del pasaje en el disparador automático de compras cotidianas en estaciones de Metro (Ola 1) y comercios urbanos cercanos (Ola 2) mediante cashback directo en saldo MetroMUV.',
        coreMechanism: 'Viaja + Compra en Ruta = Saldo Directo (Loyalty contextual co-financiado).',
        appliedPrinciples: [
          'Estación Primero, Ciudad Después',
          'Fricción Cero en Caja',
          'Valor en Moneda Conocida',
          'Recompensar la Repetición',
          'Beneficio Mutuo',
          'Aprender de Cada Interacción',
        ],
        valueExchangeSnapshot:
          'Pasajero obtiene ahorro real sin fricción → Comercios obtienen tráfico calificado → MetroMUV captura intercambio Visa, mayor float y retención.',
        pilotLaunchScope: '8 semanas en 5 estaciones ancla con 15–20 locales cotidianos y co-financiamiento >= 70%.',
      },
    },
  },
];
