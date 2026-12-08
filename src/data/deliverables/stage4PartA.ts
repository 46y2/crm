import type { DeliverableSpec } from '../../types/outsideDeliverable';

export const STAGE_4_PART_A_DELIVERABLES: DeliverableSpec[] = [
  {
    id: 'benchmark-report',
    stageId: 'stage-4',
    code: '4.0A',
    title: 'Benchmark Report',
    version: 'v1.0',
    purpose:
      'Identificar patrones transferibles, mecanismos probados, riesgos conocidos y oportunidades de diferenciación a partir de referentes directos y análogos antes de iniciar el diseño detallado.',
    questionAnswered:
      '¿Qué podemos aprender de otros que enfrentaron problemas similares y cómo se posicionan frente a nuestro cliente?',
    guidingPrinciple: 'El benchmark existe para aprender y reinterpretar, nunca para copiar.',
    processSteps: [
      'Definir la pregunta central del benchmark',
      'Definir universo de referencia (directos y análogos)',
      'Construir perfiles de caso comparables',
      'Mapear posicionamiento competitivo en 4 cuadrantes',
      'Identificar patrones recurrentes y anti-patrones',
      'Extraer aprendizajes transferibles e implicancias de diseño',
    ],
    redFlags: [
      'Muchos casos descriptivos y pocos patrones reutilizables.',
      'Referentes exclusivamente de la misma industria sin analogías.',
      'Ausencia de anti-patrones o de mapa de posicionamiento con nota contextual.',
      'Confundir herramientas tecnológicas con mecanismos de valor.',
      'No generar Design Inputs accionables.',
    ],
    qualityCriteria: [
      'Síntesis crítica enfocada en comportamientos y mecanismos.',
      'Reinterpretación adaptada a los activos y restricciones del cliente.',
      'Insumos directos para Pattern Library y Design Principles.',
    ],
    outputNext: 'Alimenta Pattern Library y Design Principles en Etapa 4.',
    defaultPayload: {
      deliverableType: 'benchmark-report',
      metadata: {
        title: 'Benchmark Report: Programa de Lealtad MetroMUV',
        subtitle:
          'Referentes prepago Chile (Mercado Pago, Tenpo, MACH) y transporte + retail global (Octopus Card, Suica + JRE POINT).',
        frameworkStage: 'ETAPA 4 · DISEÑO DE SOLUCIONES · PASO 0A',
        deliverable: 'Benchmark Report v1.0',
        client: 'MetroMUV',
        horizon: 'Ola 1 (Estaciones) → Ola 2 (Urbano)',
        date: 'Diciembre 2026',
        owner: 'OUTSIDE CO. · Non-linear thinkers',
      },
      benchmarkQuestion:
        '¿Qué mecanismos de fidelización, beneficios contextuales, experiencia digital y arquitectura de expansión utilizan las billeteras prepago líderes en Chile y los referentes globales de pago en transporte + retail cotidiano, y qué patrones puede reinterpretar MetroMUV?',
      guidingPrinciple:
        'El benchmark existe para aprender y reinterpretar, nunca para copiar. La ventaja estructural de MetroMUV es la proximidad física y el hábito diario del trayecto en Metro.',
      caseProfiles: [
        {
          reference: 'Mercado Pago',
          segment: 'Prepago / Fintech Chile',
          mechanismAndBenefits: 'Cashback instantáneo QR, descuentos por rubro y saldo remunerado.',
          appAndDigital: 'Mapa de ofertas cercanas y pago QR en 1 paso.',
          behaviorTarget: 'Concentrar gasto diario de baja fricción.',
        },
        {
          reference: 'Tenpo',
          segment: 'Prepago / Neobank Chile',
          mechanismAndBenefits: 'Devoluciones en Tenpesos y promociones ancladas a días específicos.',
          appAndDigital: 'App orientada a misiones y cashback visible en pesos.',
          behaviorTarget: 'Activar hábito semanal y retener saldo.',
        },
        {
          reference: 'Octopus Card',
          segment: 'Transporte + Retail Global',
          mechanismAndBenefits: 'Saldo único válido para metro y miles de comercios de paso (café, conveniencia).',
          appAndDigital: 'Express Transit sin desbloquear teléfono y recarga móvil.',
          behaviorTarget: 'Convertir cada viaje en micro-transacciones cotidianas.',
        },
        {
          reference: 'Suica + JRE POINT',
          segment: 'Transporte + Retail Global',
          mechanismAndBenefits:
            'Acumulación automática en comercios dentro de estaciones JR East canjeable en saldo de viaje.',
          appAndDigital: 'Vinculación de tarjeta y carga inmediata de puntos como pasaje.',
          behaviorTarget: 'Transformar la estación en destino de compra habitual.',
        },
      ],
      positioningMap: {
        title: 'Mapa de Posicionamiento Competitivo',
        subtitle: 'Anclaje en Territorio Físico / Tránsito vs. Amplitud de Ecosistema Comercial y Beneficios.',
        xAxis: { left: 'FOCO NICHO / TRANSACCIONAL', right: 'ECOSISTEMA AMPLIO DE BENEFICIOS Y COMERCIO' },
        yAxis: { top: 'ALTO ANCLAJE EN TRÁNSITO Y ESTACIONES', bottom: 'SIN ANCLAJE FÍSICO EN TRANSPORTE' },
        nodes: [
          {
            name: 'MetroMUV (Hoy / Meta Ola 1-2)',
            x: 24,
            y: 20,
            isClient: true,
            clientBadge: 'CLIENTE · FOCO OLA 1→2',
            statusNote: 'Alto anclaje en tránsito, expandiendo hacia ecosistema comercial en estaciones.',
          },
          {
            name: 'Suica + JRE POINT',
            x: 76,
            y: 18,
            isClient: false,
            statusNote: 'Estaciones + ecosistema comercial maduro.',
          },
          {
            name: 'Octopus Card',
            x: 82,
            y: 30,
            isClient: false,
            statusNote: 'Transporte + ubicuidad comercial cotidiana.',
          },
          {
            name: 'Mercado Pago',
            x: 80,
            y: 78,
            isClient: false,
            statusNote: 'Ecosistema amplio QR sin anclaje en transporte.',
          },
          {
            name: 'Tenpo',
            x: 66,
            y: 72,
            isClient: false,
            statusNote: 'Cashback y beneficios sin anclaje físico.',
          },
          {
            name: 'MACH',
            x: 58,
            y: 84,
            isClient: false,
            statusNote: 'Billetera digital sin anclaje en transporte.',
          },
        ],
        footerNote:
          'MetroMUV compite actualmente en pagos prepago y validación de transporte, pero su Programa de Lealtad estructurado en la red de estaciones (Ola 1) y comercio urbano (Ola 2) se encuentra en diseño.',
      },
      antiPatterns: [
        {
          title: 'Competir con un catálogo genérico de descuentos tipo banca',
          whyItFails: 'Diluye presupuesto y pierde frente a fintechs con mayor escala.',
        },
        {
          title: 'Agregar fricción o cupones en caja durante el trayecto',
          whyItFails: 'En el Metro el tiempo es crítico; cualquier paso extra frena la conversión.',
        },
      ],
      designInputs: [
        {
          number: '01',
          title: 'Anclar Ola 1 en comercios dentro de estaciones',
          detail: 'Priorizar café, alimentación al paso, conveniencia y farmacia.',
          targetArtifact: 'Arquitectura de Valor',
        },
        {
          number: '02',
          title: 'Recompensa directa en saldo MetroMUV o pasajes',
          detail: 'Evitar tablas de puntos opacas.',
          targetArtifact: 'Design Principles',
        },
      ],
    },
  },
  {
    id: 'pattern-library',
    stageId: 'stage-4',
    code: '4.0B',
    title: 'Pattern Library',
    version: 'v1.0',
    purpose:
      'Capturar, clasificar y organizar mecanismos probados observados repetidamente en distintas industrias y benchmarks para acelerar el diseño y consolidar conocimiento reutilizable.',
    questionAnswered:
      '¿Qué mecanismos parecen funcionar consistentemente cuando aparece un problema similar, por qué funcionan y qué riesgos conllevan?',
    guidingPrinciple: 'Outside no acumula casos; Outside acumula patrones.',
    processSteps: [
      'Revisar Benchmark Reports y proyectos previos',
      'Separar patrones reutilizables de observaciones puntuales',
      'Clasificar en las 10 categorías estándar Outside',
      'Asignar nivel de evidencia empírica',
      'Documentar descripción, casos, causalidad, riesgos e implicancias',
      'Registrar anti-patrones y conectar con Design Principles',
    ],
    redFlags: [
      'Confundir observaciones aisladas con patrones.',
      "Registrar funcionalidades ('tener una app') en vez de mecanismos.",
      'Patrones sin evidencia observable.',
      'Patrones irreutilizables fuera de un caso único.',
      'Biblioteca desconectada de implicancias de diseño.',
    ],
    qualityCriteria: [
      'Explica qué mecanismo funciona repetidamente y por qué.',
      'Incluye los 8 campos obligatorios por patrón.',
      'Puente directo hacia Design Principles.',
    ],
    outputNext: 'Alimenta directamente los Design Principles de Etapa 4.',
    defaultPayload: {
      deliverableType: 'pattern-library',
      metadata: {
        title: 'Pattern Library: Lealtad Contextual & Medios de Pago',
        subtitle: 'Mecanismos recurrentes validados para activar hábito comercial desde transacciones de alta frecuencia.',
        frameworkStage: 'ETAPA 4 · DISEÑO DE SOLUCIONES · PASO 0B',
        deliverable: 'Pattern Library v1.0',
        client: 'MetroMUV / Outside Knowledge Base',
        horizon: 'Reutilizable',
        date: 'Diciembre 2026',
        owner: 'OUTSIDE CO. · Non-linear thinkers',
      },
      libraryOverview: {
        purposeStatement:
          'Sistematizar los mecanismos probados que permiten convertir un medio de pago de transporte en hábito de compra cotidiana.',
        activeCategories: ['Activación', 'Retención', 'Engagement', 'Monetización', 'Partnerships'],
      },
      patterns: [
        {
          patternId: 'PAT-01',
          name: 'Territorio Cautivo de Alta Frecuencia (Estación Primero)',
          category: 'Activación',
          evidenceLevel: 'Alta',
          cases: ['Suica + JRE POINT', 'Octopus Card'],
          description:
            'Concentrar los primeros beneficios en el entorno físico de tránsito diario donde el usuario ya tiene su medio de pago activo.',
          whyItWorks: 'Elimina el costo de recordar ofertas externas aprovechando la proximidad física inmediata.',
          risks: 'Fricción en POS de locatarios poco digitalizados.',
          designImplications: 'Focalizar Ola 1 en locales dentro de estaciones con cashback automático por comercio.',
        },
        {
          patternId: 'PAT-02',
          name: 'Moneda Simple en Pesos Reales o Pasajes',
          category: 'Retención',
          evidenceLevel: 'Alta',
          cases: ['Tenpo (Tenpesos)', 'MACH', 'Suica + JRE POINT'],
          description: 'Traducir el incentivo directamente a saldo usable en la billetera o viajes bonificados.',
          whyItWorks: 'Comprensión instantánea del valor ahorrado sin tablas de conversión opacas.',
          risks: 'Subsidiar compras sin incrementar frecuencia mensual.',
          designImplications: 'Vincular abono de saldo a metas simples de repetición (ej. cada 4 compras en estación).',
        },
        {
          patternId: 'PAT-03',
          name: 'Anclaje en Rutina Diaria (3–4 Categorías Ancla)',
          category: 'Engagement',
          evidenceLevel: 'Media-Alta',
          cases: ['Octopus Card', 'Suica + JRE POINT'],
          description:
            'Asociar la tarjeta con momentos repetitivos del trayecto (café mañana, colación, conveniencia, farmacia).',
          whyItWorks: 'Instala el hábito reflejo de pagar con MetroMUV antes que con otra tarjeta.',
          risks: 'Dispersar presupuesto en rubros de compra esporádica.',
          designImplications: 'Concentrar alianzas en 4 categorías de alta frecuencia diaria.',
        },
      ],
    },
  },
  {
    id: 'design-principles',
    stageId: 'stage-4',
    code: '4.0C',
    title: 'Design Principles',
    version: 'v1.0',
    purpose:
      'Transformar patrones observados, aprendizajes y objetivos del mandato en reglas de diseño explícitas, accionables y respaldadas por evidencia (máximo 10) que gobiernen las decisiones de la solución.',
    questionAnswered: '¿Qué reglas explícitas e innegociables deben guiar el diseño de esta solución?',
    guidingPrinciple:
      'Outside no diseña desde ocurrencias. Si eliminamos el principio y la solución no cambia, el principio es inútil.',
    processSteps: [
      'Revisar mandato, problema real y comportamientos objetivo',
      'Revisar Pattern Library y evidencia acumulada',
      'Formular cada principio con Regla, Justificación, Riesgo e Implicancia',
      'Aplicar prueba de eliminación y verificar coherencia',
      'Priorizar y acotar a un máximo de 10 principios',
    ],
    redFlags: [
      "Principios obvios o vacíos ('poner al cliente al centro').",
      'Principios sin evidencia o respaldo en patrones.',
      'Superar el límite máximo de 10 principios.',
      'Principios contradictorios sin resolución de trade-off.',
    ],
    qualityCriteria: [
      'Supera la prueba de eliminación modificando decisiones concretas.',
      'Respaldado por evidencia y comprensible en segundos.',
      'Máximo 10 principios priorizados.',
    ],
    outputNext: 'Gobierna Solution Thesis, Arquitectura de Valor, Experience Blueprint y Pilot Plan.',
    defaultPayload: {
      deliverableType: 'design-principles',
      metadata: {
        title: 'Design Principles: Programa de Lealtad MetroMUV',
        subtitle: 'Reglas explícitas y respaldadas por evidencia que gobiernan el diseño del sistema de lealtad.',
        frameworkStage: 'ETAPA 4 · DISEÑO DE SOLUCIONES · PASO 0C',
        deliverable: 'Design Principles v1.0',
        client: 'MetroMUV',
        horizon: 'Etapa 4 · Diseño',
        date: 'Diciembre 2026',
        owner: 'OUTSIDE CO. · Non-linear thinkers',
      },
      principlesOverview: {
        mandateAnchor: 'Convertir validación de transporte en preferencia de pago en comercios de estación y luego urbanos.',
        eliminationTestRule: 'Si eliminamos el principio y la solución no cambia, el principio es inútil.',
        totalPrinciplesCount: 6,
      },
      principles: [
        {
          principleId: 'DP-01',
          name: 'Estación Primero, Ciudad Después',
          originType: 'Derivado de Pattern Library (PAT-01)',
          rule: 'Ninguna alianza externa (Ola 2) se activa antes de consolidar densidad de uso y oferta en las estaciones ancla de Metro (Ola 1).',
          justification: 'La estación es el único espacio físico cautivo donde MetroMUV tiene ventaja estructural frente a fintechs masivas.',
          riskOfIgnoring: 'Quemar presupuesto comercial compitiendo en desventaja fuera de la red.',
          designImplication: 'Estructurar hoja de ruta en dos olas con criterios explícitos de graduación.',
        },
        {
          principleId: 'DP-02',
          name: 'Fricción Cero en Caja',
          originType: 'Principio Base Outside',
          rule: 'El beneficio debe activarse automáticamente al pagar con MetroMUV, sin exigir cupones, códigos QR secundarios ni validación manual del cajero.',
          justification: 'En el flujo del Metro cada segundo importa; pasos adicionales destruyen la adopción.',
          riskOfIgnoring: 'Abandono inmediato tras una mala experiencia en fila.',
          designImplication: 'Identificación automática por comercio/POS afiliado y abono directo en billetera.',
        },
        {
          principleId: 'DP-03',
          name: 'Valor en Moneda Conocida (Pesos o Pasajes)',
          originType: 'Derivado de Pattern Library (PAT-02)',
          rule: 'Toda recompensa debe expresarse y abonarse en pesos en saldo MetroMUV o en pasajes bonificados, prohibiendo tablas de puntos opacas.',
          justification: 'La claridad inmediata acelera la comprensión y el hábito.',
          riskOfIgnoring: 'Baja percepción de valor y confusión del usuario.',
          designImplication: "Mensaje único: 'Compra en estación y recibe saldo directo para viajar o comprar'.",
        },
        {
          principleId: 'DP-04',
          name: 'Recompensar la Repetición, No el Golpe Único',
          originType: 'Principio Base Outside',
          rule: 'Los incentivos principales deben premiar la recurrencia semanal/mensual y la recarga, evitando subsidios a compras aisladas de una sola vez.',
          justification: 'El valor económico surge del hábito recurrente y el aumento de float.',
          riskOfIgnoring: 'Atraer cazadores de ofertas sin retención.',
          designImplication: 'Mecánica de retos simples (ej. 3 compras en ruta = abono inmediato).',
        },
        {
          principleId: 'DP-05',
          name: 'Beneficio Mutuo y Co-Financiamiento',
          originType: 'Principio Base Outside',
          rule: 'Todo comercio aliado debe co-financiar parte del incentivo a cambio de tráfico calificado y visibilidad en ruta.',
          justification: 'Un programa financiado 100% por el emisor no es escalable.',
          riskOfIgnoring: 'Deterioro de margen unitario por transacción.',
          designImplication: 'Modelo comercial compartido (ej. 70% comercio / 30% MetroMUV en piloto).',
        },
        {
          principleId: 'DP-06',
          name: 'Aprender de Cada Interacción de Ruta',
          originType: 'Principio Base Outside',
          rule: 'Cada transacción comercial debe vincularse con la estación y franja horaria de viaje para personalizar recomendaciones.',
          justification: 'La data transaccional convierte el uso en inteligencia para expandir la Ola 2.',
          riskOfIgnoring: 'Comunicaciones genéricas irrelevantes.',
          designImplication: 'Instrumentar eventos de viaje + compra desde el primer día del piloto.',
        },
      ],
    },
  },
  {
    id: 'solution-thesis',
    stageId: 'stage-4',
    code: '4.1–4.2',
    title: 'Solution Thesis & Mecanismo Principal',
    version: 'v1.0',
    purpose:
      'Establecer con claridad qué solución vamos a diseñar, qué problema resuelve, qué valor captura, qué comportamiento modifica y cuál es el mecanismo central que articula la intervención.',
    questionAnswered: '¿Qué vamos a diseñar, qué problema resuelve, qué valor captura y cuál es el mecanismo central?',
    guidingPrinciple: 'El valor existe antes que la solución; los comportamientos explican los resultados.',
    processSteps: [
      'Sintetizar problema y oportunidad priorizada',
      'Formular Solution Thesis (qué diseña, problema, valor, comportamiento, resultado)',
      'Definir Mecanismo Principal y lógica operativa',
      'Estructurar olas progresivas de despliegue',
      'Definir guardrails estratégicos (qué sí / qué no)',
    ],
    redFlags: [
      'Definir la tesis como lista de funcionalidades o plataformas.',
      'Solución más compleja que el problema original.',
      'No explicitar el comportamiento observable que cambia.',
      'Captura de valor unilateral sin equilibrio económico.',
    ],
    qualityCriteria: ['Explicable en menos de 2 minutos con total claridad.', 'Conecta Propósito → Comportamiento → Valor → Mecanismo.'],
    outputNext: 'Alimenta Paso 3: Arquitectura de Valor.',
    defaultPayload: {
      deliverableType: 'solution-thesis',
      metadata: {
        title: 'Solution Thesis & Mecanismo Principal: MetroMUV Ruta Rewards',
        subtitle: 'Definición conceptual del sistema de recompensa contextual en estaciones y expansión urbana.',
        frameworkStage: 'ETAPA 4 · DISEÑO DE SOLUCIONES · PASOS 1 Y 2',
        deliverable: 'Solution Thesis & Mecanismo Principal v1.0',
        client: 'MetroMUV',
        horizon: 'Ola 1 → Ola 2',
        date: 'Diciembre 2026',
        owner: 'OUTSIDE CO. · Non-linear thinkers',
      },
      solutionThesis: {
        whatWeDesign:
          "Un sistema de lealtad contextual de dos olas ('MetroMUV Ruta') integrado nativamente en la cuenta prepago, que convierte la validación diaria del pasaje en el disparador automático de recompensas en comercios de estaciones (Ola 1) y comercios urbanos cercanos (Ola 2).",
        problemSolved:
          'Supera la percepción de MetroMUV como herramienta exclusiva de transporte y evita quemar presupuesto compitiendo con catálogos genéricos de descuentos frente a fintechs masivas.',
        valueCaptured: {
          usuario:
            'Ahorro inmediato en pesos reales (cashback directo a billetera o pasajes bonificados) en compras cotidianas de su trayecto, sin fricción en caja.',
          negocio:
            'Mayor saldo cargado (float), crecimiento en transacciones Visa POS, ingresos por co-financiamiento comercial y retención activa.',
          aliados:
            'Tráfico incremental calificado en horas de flujo real y trazabilidad de conversión sin descuentos masivos indiscriminados.',
        },
        targetBehavior:
          'Pasar de usar MetroMUV solo en el torniquete a pagar con MetroMUV las compras cotidianas del trayecto (café, colación, conveniencia, farmacia) y recargar saldo unificado.',
        expectedOutcome:
          'Aumentar la penetración de uso comercial en base activa de transporte, frecuencia mensual POS y ticket de recarga.',
      },
      coreMechanism: {
        mechanismType: 'Loyalty Contextual por Proximidad y Frecuencia',
        mechanismName: 'Viaja + Compra en Ruta = Saldo Directo',
        howItWorks: [
          '1. El pasajero viaja y valida su pasaje con MetroMUV en estaciones de la red.',
          '2. Al pagar con su tarjeta/app MetroMUV en comercios adheridos de la estación (categorías ancla), el sistema reconoce la transacción automáticamente sin cupones.',
          '3. Al completar compras cotidianas o en horarios/locales destacados, recibe abono directo en pesos en su billetera MetroMUV (usable en pasajes o nuevas compras).',
        ],
        whyThisMechanism:
          'Combina simpleza absoluta en caja, moneda conocida (pesos/pasajes) y la ventaja física inimitable de las estaciones de Metro.',
      },
      deploymentWaves: [
        {
          wave: 'Ola 1 · Territorio Cautivo Metro',
          focus: 'Locatarios dentro de estaciones ancla en 4 categorías cotidianas (café, comida al paso, conveniencia, farmacia).',
        },
        {
          wave: 'Ola 2 · Expansión Urbana Inteligente',
          focus: 'Comercios externos cercanos a estaciones y rubros recurrentes de barrio, activados según inteligencia de ruta y co-aporte.',
        },
      ],
    },
  },
  {
    id: 'arquitectura-valor',
    stageId: 'stage-4',
    code: '4.3',
    title: 'Arquitectura de Valor',
    version: 'v1.0',
    purpose:
      'Modelar de forma explícita y equilibrada quién entrega valor, quién lo recibe y cómo circula entre todos los actores del sistema en los planos de experiencia, económico y de datos.',
    questionAnswered:
      '¿Quién entrega valor, quién lo recibe y cómo circula entre los actores para asegurar sostenibilidad económica?',
    guidingPrinciple:
      'Las relaciones unilaterales se deterioran; organización, audiencia y aliados deben capturar valor simultáneamente.',
    processSteps: [
      'Mapear todos los actores indispensables del ecosistema',
      'Identificar activos y aportes de cada actor',
      'Definir matriz Entrega ↔ Recepción por actor',
      'Trazar flujos de Experiencia, Económicos y de Datos',
      'Verificar sostenibilidad financiera y mitigación de asimetrías',
    ],
    redFlags: [
      'Subsidio puro que destruye margen sin retorno conductual.',
      'Exigir aporte a aliados sin entregarles tráfico o ventas medibles.',
      'Ignorar el flujo de datos e inteligencia entre interacciones.',
      'Confundir Arquitectura de Valor con diagrama técnico de APIs.',
    ],
    qualityCriteria: ['Equilibrio verificable de Entrega ↔ Recepción para todos los actores.', 'Sostenibilidad financiera explícita.'],
    outputNext: 'Alimenta Paso 4: Experience Blueprint y Paso 5: Capability Map.',
    defaultPayload: {
      deliverableType: 'arquitectura-valor',
      metadata: {
        title: 'Arquitectura de Valor: Ecosistema MetroMUV Ruta',
        subtitle:
          'Modelo de intercambio mutuo entre Pasajero/Usuario, MetroMUV, Locatarios de Estación y Comercios Urbanos.',
        frameworkStage: 'ETAPA 4 · DISEÑO DE SOLUCIONES · PASO 3',
        deliverable: 'Arquitectura de Valor v1.0',
        client: 'MetroMUV',
        horizon: 'Ola 1 → Ola 2',
        date: 'Diciembre 2026',
        owner: 'OUTSIDE CO. · Non-linear thinkers',
      },
      architectureThesis: {
        coreLogic:
          'MetroMUV articula el flujo diario de pasajeros con la oferta comercial de estaciones y entorno urbano, transformando atención y tránsito cautivo en transacciones co-financiadas.',
        sustainabilityModel:
          'El incentivo al usuario se financia mediante co-aporte comercial del locatario/marca aliada (70%–80%) más inversión táctica de activación de MetroMUV (20%–30%), compensada por intercambio Visa y mayor float.',
      },
      actors: [
        {
          name: 'Usuario / Pasajero MetroMUV',
          role: 'Consumidor en tránsito y tarjetahabiente',
          delivers: ['Recarga de saldo en billetera', 'Preferencia de pago en POS comerciales', 'Señales de ruta y frecuencia de compra'],
          receives: [
            'Cashback directo en pesos / pasajes bonificados',
            'Rapidez de pago único viaje + comercio',
            'Ofertas relevantes en su estación habitual',
          ],
          keyBehaviorRequired: 'Pagar con MetroMUV sus compras cotidianas en estación y mantener saldo cargado.',
        },
        {
          name: 'MetroMUV (Emisor & Orquestador)',
          role: 'Plataforma de pago, datos e incentivos',
          delivers: [
            'Tráfico calificado de pasajeros hacia comercios',
            'Acreditación automática sin fricción en caja',
            'Comunicación segmentada por estación/horario',
          ],
          receives: [
            'Comisiones de intercambio Visa POS',
            'Mayor saldo promedio cargado (float)',
            'Co-financiamiento comercial y retención',
          ],
          keyBehaviorRequired: 'Operar reglas simples, abonar beneficios al instante y compartir reportería de impacto.',
        },
        {
          name: 'Locatarios Estaciones (Ola 1) & Comercios Urbanos (Ola 2)',
          role: 'Red de aceptación y co-financiamiento',
          delivers: ['Co-aporte económico sobre ventas generadas', 'Señalética visible en punto de venta', 'Ofertas ancla de alta rotación'],
          receives: [
            'Incremento de tráfico y ticket en horas valle/punta',
            'Recurrencia de clientes de trayecto',
            'Medición real de ventas atribuidas',
          ],
          keyBehaviorRequired: 'Aceptar pago sin fricción y co-financiar descuentos por conversión real.',
        },
      ],
      valueFlows: [
        {
          from: 'Comercios Aliados',
          to: 'Usuario MetroMUV',
          flowType: 'Económico / Experiencia',
          mechanism: 'Cashback automático en saldo MetroMUV al pagar en local adherido.',
        },
        {
          from: 'Usuario MetroMUV',
          to: 'MetroMUV & Comercios',
          flowType: 'Económico / Datos',
          mechanism: 'Transacción POS Visa + señal de estación y frecuencia horaria.',
        },
        {
          from: 'MetroMUV',
          to: 'Comercios Aliados',
          flowType: 'Datos / Experiencia',
          mechanism: 'Visibilidad en app contextual por estación + dashboard de ventas incrementales.',
        },
      ],
    },
  },
];
