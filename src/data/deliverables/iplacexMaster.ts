export const IPLACEX_MASTER_PROJECT: Record<string, unknown> = {
  "deliverableType": "master-project",
  "metadata": {
    "title": "JSON Maestro: Sistema de Beneficios Estudiantiles IPLACEX (Iniciativa I09)",
    "subtitle": "Base estructurada definitiva por etapas y entregables del Framework Outside V2.2 (Etapas 1 a 5).",
    "frameworkStage": "ETAPAS 1 A 5 · FRAMEWORK OUTSIDE V2.2",
    "deliverable": "Master Project JSON v1.0",
    "client": "IPLACEX",
    "horizon": "Dic 2026 – Mar 2027 (Diseño) · S1 2027 (Piloto 16 sem.) · PDEI 2027–2030",
    "date": "Diciembre 2026",
    "owner": "OUTSIDE CO. · Christian Díaz Cabezas & Ricardo Herrera"
  },
  "clientContext": {
    "id": "iplacex",
    "crmCliente": "IPLACEX",
    "crmProyectoId": "",
    "client": "IPLACEX",
    "industry": "Educación Superior Técnico-Profesional 100% Online",
    "horizon": "Convenio 120 días (Dic 2026 – Mar 2027) · Piloto S1 2027 (16 semanas) · PDEI 2027–2030",
    "sponsor": "Agustín de la Cuesta (Prorrector IPLACEX) · Rectoría: Roberto Barriga Tapia",
    "challenge": "Diseñar, priorizar y pilotar un Sistema de Beneficios Estudiantiles (Iniciativa I09 PDEI 2027-2030) para una comunidad >58.000 estudiantes adultos trabajadores (>95% 100% online asincrónicos), elevando sentido de pertenencia, retención 1er año (74,3% a 76,0%) y NPS (58 a >=60) sin subsidios insostenibles.",
    "environment": "52.137 matriculados SIES 2025 (64 programas, 8 escuelas, acreditación CNA y DEAC hasta 2030). >75% mayores de 25 años, >60% en regiones fuera de RM. Deserción acumulada >40% al 5° bimestre y ~3.000 retiros tempranos pre-clases. Validación financiera estricta por Vicerrectoría Económica y ejecución MVP S1 2027 vía landing SSO desacoplado hacia App Mi Iplacex."
  },
  "stage_1_mandate": {
    "deliverableType": "ficha-mandato",
    "metadata": {
      "title": "Ficha del Mandato: Sistema de Beneficios Estudiantiles IPLACEX",
      "subtitle": "Formalización de la Iniciativa I09 (PDEI 2027–2030), resultado esperado, alcance, patrocinio y supuestos críticos.",
      "frameworkStage": "ETAPA 1 · COMPRENSIÓN DEL MANDATO",
      "deliverable": "Ficha del Mandato v1.0",
      "client": "IPLACEX (Instituto Profesional IPLACEX)",
      "horizon": "Dic 2026 – Mar 2027 (120 días) · Piloto S1 2027 · PDEI 2027–2030",
      "date": "Diciembre 2026",
      "owner": "OUTSIDE CO. · Christian Díaz Cabezas & Ricardo Herrera"
    },
    "initialRequest": {
      "clientVerbatimRequest": "Diseñar y priorizar un portafolio operable de beneficios estudiantiles (internos, externos y financieros internos acotados) para la comunidad IPLACEX, aterrizando la Iniciativa I09 ('Sistema de beneficios') del PDEI 2027–2030 para fortalecer el vínculo permanente y el sentido de pertenencia en modalidad a distancia.",
      "triggerContext": "Convenio de Prestación de Servicios suscrito el 1 de diciembre de 2026 (120 días corridos, $6.000.000 CLP brutos en 2 cuotas). Alta asimetría de persistencia online (>95% asincrónico): deserción acumulada >40% al 5° bimestre, ~3.000 retiros tempranos antes de iniciar clases y necesidad de responder al Objetivo Estratégico 2 ('Vínculo permanente' / Estrategia 2.2 'Sentido de pertenencia').",
      "preconceivedSolutionAlert": "Evitar caer en un 'club transaccional de descuentos' (catálogo genérico de cupones en RM sin vínculo académico) o en rebajas universales de arancel que erosionen caja. El beneficio es el instrumento; la relación, la autoeficacia y la continuidad de la trayectoria son el objetivo."
    },
    "expectedOutcome": {
      "currentSituation": "IPLACEX atiende a 52.137 estudiantes SIES 2025 (>58.000 en comunidad proyectada) en 64 programas y 8 escuelas, con >95% cursando 100% online asincrónico sin vida de campus físico. Los apoyos internos (PAE, tutorías, apoyo psicológico/psicopedagógico, talleres, bolsa de empleo) operan dispersos en silos con baja visibilidad y sin articulación con beneficios externos de alivio cotidiano ni con el Modelo de Progresión Estudiantil.",
      "desiredSituation": "IPLACEX opera un Sistema de Beneficios Estudiantiles estructurado a lo largo de la trayectoria (Ingreso, Formación, Proceso Final y Titulado), accesible por fricción cero (SSO institucional en landing MVP S1 2027 y luego App Mi Iplacex), financiado por activos propios, alianzas B2B2C de costo $0 e incentivos normativos validados por Vicerrectoría Económica.",
      "problemGapSynthesis": "Brecha entre la escala digital de IPLACEX (>58.000 adultos trabajadores en 16 regiones) y la ausencia de una infraestructura de soporte no académico que mitigue el aislamiento, alivie choques de liquidez cotidianos ($30.000–$50.000 CLP) y refuerce la persistencia bimestral.",
      "decisionToEnable": "Aprobar la arquitectura definitiva del portafolio P1 (Escenario B), las reglas normativas de acceso, los 3 convenios ancla de costo $0 y la ejecución directa del Piloto S1 2027 sobre 10.000 estudiantes sin condicionar el avance al Focus Group del 20 de diciembre."
    },
    "successDefinition": {
      "successStatement": "Habilitar un portafolio operable en Piloto S1 2027 con adopción verificable (>40% activación SSO, >12% redención efectiva, NPS usuarios >60) y costo marginal directo de $0 en convenios externos, contribuyendo a las metas PDEI 2027–2030.",
      "keyIndicators": [
        "Retención de 1.er año: avanzar desde línea base cohorte 2025 (74,3%) hacia meta PDEI 2030 (76,0%)",
        "Permanencia acumulada al 6° bimestre: elevar desde línea base 62,0% reduciendo retiros tempranos (~3.000 en 2025)",
        "Satisfacción Neta (NPS Estudiantil): subir desde base institucional 58 puntos a meta PDEI >= 60 puntos",
        "Embudo Piloto S1 2027: >40% activación en portal, >15% redención (>12% criterio de salida) y +3 pp rematrícula en segmento riesgo"
      ],
      "timeHorizon": "120 días de consultoría (Dic 2026 – Mar 2027) · Piloto S1 2027 de 16 semanas (2 primeros bimestres) · Escalamiento S2 2027 a +58.000 alumnos · Horizonte PDEI 2027–2030.",
      "knownConstraints": "Cero subsidio directo no autorizado por Vicerrectoría Económica; cobertura 100% digital nacional (Arica a Punta Arenas, excluyendo sesgo presencial RM); cero desarrollo pesado de software para el piloto (landing web SSO desacoplado de Banner/App Mi Iplacex)."
    },
    "sponsorMap": {
      "executiveSponsor": "Prorrectoría IPLACEX · Agustín de la Cuesta (conducción política, articulación interna y presentación ante Directorio)",
      "operationalOwner": "Outside Co. (Christian Díaz Cabezas y Ricardo Herrera) junto a Asuntos Estudiantiles y equipo de Tutores Carterizados",
      "keyStakeholders": "Rectoría y Representación Legal (Roberto Barriga Tapia), Directorio IPLACEX (sesión lineamientos PDEI 16-dic-2026), Vicerrectoría Económica (validación actuarial y flexibilidad arancelaria), Dirección de TI (SSO Office 365 / Banner / App Mi Iplacex) y Dirección de Empleabilidad / Escuelas."
    },
    "assumptionsAndRisks": {
      "assumptions": [
        {
          "id": "SUP-01",
          "statement": "Los adultos trabajadores (>75% sobre 25 años) valoran el alivio en gastos cotidianos indispensables (salud, farmacia, conectividad, herramientas de estudio) por sobre descuentos recreativos presenciales.",
          "validationPath": "Línea base validada vía datos SIES + Estudio Lado Humano; calibración conductual directa en Piloto S1 2027 (uso real > opinión declarada)."
        },
        {
          "id": "SUP-02",
          "statement": "La escala de +52.000 a 58.000 estudiantes permite cerrar convenios B2B2C de alto valor en telemedicina, farmacias, telecomunicaciones y software a costo $0 CLP para IPLACEX.",
          "validationPath": "Negociación de 3 convenios marco ancla antes de lanzamiento S1 2027."
        },
        {
          "id": "SUP-03",
          "statement": "Desacoplar el Piloto S1 2027 en un landing web responsivo con SSO Office 365 evita cuellos de botella en la hoja de ruta de TI y App Mi Iplacex.",
          "validationPath": "Implementación MVP en Fase 0 antes del inicio de S1 2027."
        }
      ],
      "alignmentRisks": [
        {
          "id": "RSK-01",
          "description": "Sobreponderar los resultados del Focus Group del 20 de diciembre diseñado por el cliente (no por Outside Co.), cuya muestra o instrumento puede reflejar preferencias declaradas poco fiables.",
          "severity": "Alta",
          "mitigation": "Asumir la arquitectura actual como definitiva para avanzar; usar el comportamiento real medido en el Piloto S1 2027 como fuente de verdad."
        },
        {
          "id": "RSK-02",
          "description": "Derivar hacia un catálogo genérico de cupones comerciales desconectado de los hitos académicos y la identidad IPLACEX.",
          "severity": "Alta",
          "mitigation": "Aplicar los 5 criterios contractuales de priorización y vincular todo acceso al Modelo de Progresión y co-branding institucional."
        },
        {
          "id": "RSK-03",
          "description": "Objeción financiera de Vicerrectoría Económica ante estímulos de arancel o flexibilidad de pago no modelados.",
          "severity": "Alta",
          "mitigation": "Someter cualquier beneficio financiero interno a cálculo actuarial de costo evitado por deserción y mantener costo $0 en convenios externos."
        }
      ]
    }
  },
  "stage_2_value_discovery": {
    "deliverableType": "value-discovery",
    "metadata": {
      "title": "Value Discovery Report: Ecosistema de Estudiantes IPLACEX",
      "subtitle": "Mapeo definitivo de perfil adulto trabajador, fuentes de valor, activos subutilizados, mapa conductual y oportunidades de valor (OV-01 a OV-05).",
      "frameworkStage": "ETAPA 2 · DESCUBRIMIENTO DE VALOR",
      "deliverable": "Value Discovery Report v1.0",
      "client": "IPLACEX",
      "horizon": "Diagnóstico Estratégico Definitivo",
      "date": "Diciembre 2026",
      "owner": "OUTSIDE CO. · Christian Díaz Cabezas & Ricardo Herrera"
    },
    "discoveryAnchor": {
      "linkedExpectedOutcome": "Transformar la infraestructura de apoyo dispersa y la escala digital (+58.000 estudiantes) en un sistema articulado de valor percibido y pertenencia que reduzca fricciones cotidianas y sostenga la continuidad bimestral.",
      "valueThesisSummary": "La deserción en IPLACEX no es un evento súbito, sino un proceso progresivo (Avanza con Impulso → Desacelera → Se Detiene → Se Desconecta → Abandona). El mayor valor oculto está en usar la escala nacional para aliviar gastos reales del hogar y activar al Tutor Carterizado junto a servicios internos ya existentes."
    },
    "valueSources": [
      {
        "id": "FV-01",
        "name": "Escala nacional consolidada de adultos trabajadores online",
        "category": "Audiencia / Poder de Compra",
        "evidence": "52.137 matriculados SIES 2025 (11,6% matrícula IP Chile), >58.000 comunidad total, 64 programas en 8 escuelas, acreditación CNA y DEAC 2030.",
        "captureLevel": "Subutilizado frente a terceros"
      },
      {
        "id": "FV-02",
        "name": "Red de Tutores Carterizados y acompañamiento humano",
        "category": "Relación / Canal Humano",
        "evidence": "Estudio Lado Humano (abril 2026) identifica la llamada oportuna y empática del tutor como principal factor protector ante la deserción.",
        "captureLevel": "Activo en lo académico / Desconectado de beneficios"
      },
      {
        "id": "FV-03",
        "name": "Ecosistema de servicios internos propios (PAE, apoyo psicológico, tutorías, talleres, bolsa de empleo)",
        "category": "Servicios Internos",
        "evidence": "Oferta existente de alto valor pero fragmentada, poco visible y percibida solo como asistencialismo reactivo ante crisis.",
        "captureLevel": "Muy subutilizado"
      },
      {
        "id": "FV-04",
        "name": "Infraestructura digital autenticada (App Mi Iplacex, Portal y credenciales Office 365)",
        "category": "Canal Digital",
        "evidence": "Base activa autenticada en las 16 regiones de Chile (>60% fuera de la Región Metropolitana).",
        "captureLevel": "Usado solo para notas y cobranza"
      }
    ],
    "assetsAndCapabilities": {
      "assets": [
        {
          "name": "Escala de matrícula (+52.137 a 58.000 alumnos) con acreditación CNA y DEAC 2030",
          "type": "Audiencia / Respaldo Institucional",
          "status": "Subutilizado",
          "potential": "Poder de negociación corporativa para obtener telemedicina, farmacias, conectividad y software a costo marginal $0 para IPLACEX."
        },
        {
          "name": "Ecosistema de Apoyo Estudiantil (PAE, psicológico, psicopedagógico, tutorías, bolsa laboral)",
          "type": "Programa / Interno",
          "status": "Disperso y poco visible",
          "potential": "Empaquetamiento inmediato como catálogo unificado de derecho formativo de marca desde el Bimestre 1."
        },
        {
          "name": "App Mi Iplacex, Portal y credenciales institucionales Office 365",
          "type": "Canal Digital",
          "status": "Subutilizado",
          "potential": "Habilita acceso SSO en un clic y credencial estudiantil digital homogénea de Arica a Punta Arenas."
        },
        {
          "name": "Modelo de Progresión Estudiantil (Ingreso, Formación, Proceso Final, Titulado)",
          "type": "Marco Curricular",
          "status": "Desvinculado de estímulos",
          "potential": "Columna vertebral para desbloquear beneficios progresivos por hitos académicos y rematrícula."
        }
      ],
      "capabilities": [
        {
          "name": "Acompañamiento personalizado vía Tutores Carterizados",
          "status": "Consolidada en lo académico / Subutilizada en bienestar",
          "contribution": "Canal prescriptor humano en momentos de desaceleración o crisis financiera/familiar del alumno."
        },
        {
          "name": "Gestión académica y cobranza blanda (Banner / SGA)",
          "status": "Operativa en silos",
          "contribution": "Permite verificar calidad de alumno regular al día e integrar beneficios dentro del diálogo de retención."
        }
      ]
    },
    "behavioralMap": {
      "valueDrivingBehaviors": [
        {
          "behavior": "Micro-victorias académicas tempranas en las primeras 2 semanas de B1",
          "segment": "Estudiantes nuevos B1",
          "signal": "Ingreso al aula virtual, participación inicial y aprobación de primera evaluación calificada."
        },
        {
          "behavior": "Uso preventivo de apoyo académico/psicosocial y alivio de presupuesto familiar",
          "segment": "Adulto trabajador con dependientes (>25 años)",
          "signal": "Activación temprana en portal de beneficios, consulta de telemedicina/farmacia y rematrícula oportuna."
        },
        {
          "behavior": "Recepción de contacto oportuno del tutor carterizado en desaceleración",
          "segment": "Estudiantes en riesgo moderado",
          "signal": "Respuesta positiva a llamada del tutor y reactivación en plataforma dentro de 7 días."
        }
      ],
      "valueLimitingBehaviors": [
        {
          "behavior": "Choque de expectativa y soledad académica en inducción B1 ('nadie sabe si estoy aquí')",
          "segment": "Matriculados primer ingreso",
          "signal": "~3.000 retiros tempranos antes de iniciar clases lectivas o abandono tras reprobar 1.a evaluación."
        },
        {
          "behavior": "Suspensión del pago de arancel ante choques de liquidez doméstica menores ($30.000–$50.000 CLP)",
          "segment": "Estudiantes sin beneficios ni respaldo (66,1% retención vs. 82,6% con beneficios)",
          "signal": "Morosidad abrupta en cuotas mensuales o congelamiento al 5° bimestre (>40% deserción acumulada)."
        },
        {
          "behavior": "Desconexión por barreras técnicas, turnos rotativos o fatiga en trayectorias extendidas (7,88 semestres promedio)",
          "segment": "Estudiantes técnicos (6,29 sem.) y profesionales (9,98 sem.) en regiones",
          "signal": "Caída progresiva de sesiones en aula virtual y baja de continuidad al 6° bimestre (62,0%)."
        }
      ]
    },
    "knowledgeGaps": [
      {
        "id": "GAP-01",
        "gap": "Elasticidad real de conversión entre categorías de alivio cotidiano (Telemedicina/Farmacia vs. Conectividad/Datos) medida por uso efectivo, no por opinión declarada.",
        "validationPath": "Medición directa de embudo (Exposición → SSO → Redención → Recurrencia) en Piloto S1 2027 (10.000 estudiantes)."
      },
      {
        "id": "GAP-02",
        "gap": "Tasa óptima de intervención del tutor carterizado al prescribir beneficios sin generar percepción invasiva en cobranza blanda.",
        "validationPath": "Piloto S1 2027 con Toolkit de Tutores (ART-04) y seguimiento de CSAT en llamadas de riesgo."
      },
      {
        "id": "GAP-03",
        "gap": "Umbral actuarial exacto para beneficios financieros internos (ej. congelamiento de arancel por continuidad) aceptado por Vicerrectoría Económica.",
        "validationPath": "Modelamiento de costo evitado por deserción post-datos iniciales del piloto."
      }
    ],
    "valueOpportunities": [
      {
        "id": "OV-01",
        "title": "Reducción de Costos Operativos de Estudio a Distancia",
        "valueType": "Valor No Visible",
        "targetBehavior": "Eliminar la desconexión involuntaria por falta de internet, planes móviles, equipos o software de productividad.",
        "description": "Transferir economías de escala de +58.000 estudiantes a insumos críticos de conectividad y herramientas digitales para estudiar."
      },
      {
        "id": "OV-02",
        "title": "Blindaje de Salud Familiar y Bienestar Psicosocial",
        "valueType": "Valor No Visible",
        "targetBehavior": "Reducir interrupciones y retiros derivados de crisis médicas propias o familiares mediante telemedicina y descuentos en farmacias nacionales.",
        "description": "Generar alivio tangible en el presupuesto del hogar adulto (especialmente frente a choques de $30k–$50k CLP) en las 16 regiones."
      },
      {
        "id": "OV-03",
        "title": "Empaquetamiento y Puesta en Valor de Servicios Académicos Propios",
        "valueType": "Valor Oculto Interno",
        "targetBehavior": "Aumentar la autoeficacia temprana en B1 y disminuir reprobación en la primera evaluación.",
        "description": "Integrar PAE, tutorías, apoyo psicosocial y talleres bajo un catálogo único de derechos del estudiante IPLACEX."
      },
      {
        "id": "OV-04",
        "title": "Incentivo Progresivo a la Rematrícula Oportuna",
        "valueType": "Valor Visible",
        "targetBehavior": "Aplanar la curva de morosidad y sostener continuidad entre bimestres y renovación anual.",
        "description": "Vincular desbloqueo de estatus, privilegios académicos y reconocimientos concretos a mantener matrícula al día y avance curricular."
      },
      {
        "id": "OV-05",
        "title": "Red de Empleabilidad y Retorno Profesional Anticipado",
        "valueType": "Valor No Visible",
        "targetBehavior": "Sostener motivación en ciclos prolongados (6,29 a 9,98 semestres) tangibilizando avance laboral antes de titularse.",
        "description": "Conectar micro-credenciales bimestrales, talleres de CV y bolsas de trabajo especializadas como beneficio ancla de progresión."
      }
    ]
  },
  "stage_3_prioritization": {
    "deliverableType": "strategic-prioritization",
    "metadata": {
      "title": "Strategic Prioritization Report: Portafolio de Beneficios IPLACEX",
      "subtitle": "Evaluación multicriterio contractual (VPE, CIM, FOT, ADN, AMI), ranking P1/P2/P3 y aprobación definitiva del Escenario B.",
      "frameworkStage": "ETAPA 3 · PRIORIZACIÓN ESTRATÉGICA",
      "deliverable": "Strategic Prioritization Report v1.0",
      "client": "IPLACEX",
      "horizon": "Decisión Ejecutiva Definitiva · Piloto S1 2027",
      "date": "Diciembre 2026",
      "owner": "OUTSIDE CO. · Christian Díaz Cabezas & Ricardo Herrera"
    },
    "prioritizationAnchor": {
      "mandateObjective": "Articular un sistema de beneficios escalable a +58.000 estudiantes en modalidad 100% a distancia que fortalezca el vínculo permanente y la retención bajo costo marginal controlado.",
      "decisionToMake": "Fijar el portafolio P1 de lanzamiento para el Piloto S1 2027 y descartar iniciativas presenciales o financieramente erosivas utilizando los 5 criterios ponderados del convenio.",
      "executiveSummary": "Aplicando la fórmula contractual Score = 0.25(VPE) + 0.20(CIM) + 0.20(FOT) + 0.20(ADN) + 0.15(AMI) (1 = óptimo, 5 = desfavorable), se priorizan 5 líneas P1 (scores 1.00 a 1.65) y se adopta el Escenario B (Balanceado / Progresivo) para ejecución inmediata en S1 2027."
    },
    "opportunityEvaluations": [
      {
        "id": "P1-01",
        "title": "Visibilización y Empaquetamiento de Servicios Internos (Tutorías, PAE, Apoyo Psicológico)",
        "impact": "Muy Alto (VPE=1 · AMI=1)",
        "feasibility": "Muy Alta (CIM=1 · FOT=1)",
        "alignment": "Total Nacional (ADN=1)",
        "speed": "Inmediata · Score 1.00",
        "priority": "P1 · Perseguir Ahora",
        "rationale": "Score ponderado 1.00. Capitaliza activos ya financiados por IPLACEX con fricción operativa cero y máxima coherencia académica."
      },
      {
        "id": "P1-02",
        "title": "Convenios Digitales de Telemedicina y Descuentos en Farmacias de Cobertura Nacional",
        "impact": "Muy Alto (VPE=1 · AMI=2)",
        "feasibility": "Alta (CIM=1 · FOT=2)",
        "alignment": "Total Nacional (ADN=1)",
        "speed": "Rápida · Score 1.35",
        "priority": "P1 · Perseguir Ahora",
        "rationale": "Score ponderado 1.35. Resuelve el mayor detonante exógeno de deserción (crisis de salud y liquidez $30k–$50k CLP) a costo $0 vía B2B2C."
      },
      {
        "id": "P1-03",
        "title": "Certificaciones Intermedias Cortas y Rutas de Empleabilidad (Micro-Credenciales)",
        "impact": "Muy Alto (VPE=1 · AMI=1)",
        "feasibility": "Alta (CIM=2 · FOT=2)",
        "alignment": "Total Nacional (ADN=1)",
        "speed": "Rápida · Score 1.40",
        "priority": "P1 · Perseguir Ahora",
        "rationale": "Score ponderado 1.40. Tangibiliza retorno laboral temprano durante trayectorias promedio de 7,88 semestres."
      },
      {
        "id": "P1-04",
        "title": "Conectividad, Internet Hogar y Planes Móviles Preferenciales para Estudiantes",
        "impact": "Muy Alto (VPE=1 · AMI=2)",
        "feasibility": "Alta (CIM=2 · FOT=2)",
        "alignment": "Total Nacional (ADN=1)",
        "speed": "Rápida · Score 1.55",
        "priority": "P1 · Perseguir Ahora",
        "rationale": "Score ponderado 1.55. Habilitador directo de continuidad para alumnos 100% asincrónicos en las 16 regiones."
      },
      {
        "id": "P1-05",
        "title": "Reglas de Reconocimiento y Retención Ligadas a Matrícula al Día y Rematrícula",
        "impact": "Alto (VPE=2 · AMI=1)",
        "feasibility": "Alta (CIM=2 · FOT=2)",
        "alignment": "Total Nacional (ADN=1)",
        "speed": "Rápida · Score 1.65",
        "priority": "P1 · Perseguir Ahora",
        "rationale": "Score ponderado 1.65. Ordena el acceso como mérito y pertenencia vinculada al progreso académico y cumplimiento oportuno."
      },
      {
        "id": "P2-01",
        "title": "Sistema Formal de Niveles de Estatus (Tiers) y Acumulación de Puntos en App Mi Iplacex",
        "impact": "Alto (VPE=2 · AMI=2)",
        "feasibility": "Media-Baja (CIM=3 · FOT=4)",
        "alignment": "Total Nacional (ADN=1)",
        "speed": "Ola 2 · Score 2.45",
        "priority": "P2 · Posponer (Ola 2)",
        "rationale": "Score ponderado 2.45. Requiere integración nativa en App Mi Iplacex y motor de reglas; posponer hasta validar adopción base en piloto."
      },
      {
        "id": "P2-02",
        "title": "Fondo de Emergencia Solidario o Cashback de Arancel Acumulable para Semestre Final",
        "impact": "Muy Alto (VPE=1 · AMI=2)",
        "feasibility": "Compleja (CIM=4 · FOT=4)",
        "alignment": "Total Nacional (ADN=1)",
        "speed": "Ola 2 · Score 2.45",
        "priority": "P2 · Posponer (Ola 2)",
        "rationale": "Score ponderado 2.45. Exige modelamiento actuarial estricto y aprobación de Vicerrectoría Económica post-piloto."
      },
      {
        "id": "P3-01",
        "title": "Rebajas Universales de Arancel no Focalizadas ni Condicionadas a Hitos Académicos",
        "impact": "Alto percibido / Baja marca (VPE=1 · AMI=4)",
        "feasibility": "Inviable (CIM=5 · FOT=2)",
        "alignment": "Nacional (ADN=1)",
        "speed": "Descartada · Score 2.65",
        "priority": "P3 · Descartar",
        "rationale": "Score ponderado 2.65. Erosiona gravemente el flujo de caja sobre +52.000 estudiantes sin resolver las causas conductuales de abandono."
      },
      {
        "id": "P3-02",
        "title": "Catálogo Genérico de Descuentos Recreativos Presenciales (Cines, Restaurantes, Retail RM)",
        "impact": "Bajo (VPE=4 · AMI=5)",
        "feasibility": "Media (CIM=2 · FOT=2)",
        "alignment": "Excluyente (ADN=5)",
        "speed": "Descartada · Score 3.45",
        "priority": "P3 · Descartar",
        "rationale": "Score ponderado 3.45. Discrimina a más del 60% de estudiantes en regiones y degrada la marca institucional hacia un club de cupones."
      }
    ],
    "scenarios": [
      {
        "id": "ESC-A",
        "name": "Escenario A · Conservador / Quick-Win",
        "impact": "Bajo-Medio (visibilización básica)",
        "effort": "Lanzamiento 30 días, costo $0",
        "tradeOffs": "Se limita a ordenar servicios internos (PAE/tutorías) y convenios simples vía RUT; riesgo alto de percepción estudiantil de 'más de lo mismo'.",
        "isRecommended": false
      },
      {
        "id": "ESC-B",
        "name": "Escenario B · Balanceado / Progresivo por Olas (Recomendado)",
        "impact": "Alto y sostenible sobre pertenencia y retención",
        "effort": "Agilidad MVP en landing SSO S1 2027 · Costo marginal nulo/acotado",
        "tradeOffs": "Articula servicios internos + 3 convenios B2B2C nacionales (salud/conectividad/software) + micro-credenciales y reglas de rematrícula en landing liviano SSO antes de integrar App Mi Iplacex en Ola 2.",
        "isRecommended": true
      },
      {
        "id": "ESC-C",
        "name": "Escenario C · Ambicioso / Plataforma Propia Full desde Día 1",
        "impact": "Alto teórico / Alto riesgo de retraso",
        "effort": "Inversión y carga TI muy alta",
        "tradeOffs": "Exige billetera nativa en App Mi Iplacex, tiers complejos y becas directas de arancel desde el día 1; inviable para S1 2027 por riesgo financiero y plazos TI.",
        "isRecommended": false
      }
    ],
    "recommendationAndRisks": {
      "recommendedPath": "Adoptar de forma definitiva el Escenario B (Balanceado / Progresivo): desplegar en Piloto S1 2027 las 5 líneas P1 mediante portal MVP con SSO Office 365 y activación por Tutores Carterizados, reservando las líneas P2 (Tiers en App y Fondo/Cashback actuarial) para Ola 2 (S2 2027–2028).",
      "nextImmediateStep": "Ejecutar el diseño completo de Etapa 4 (Benchmark Digital-First Higher Ed, Patrones, Design Principles, Blueprint por Trayectoria, Capability Map, Measurement Model y Pilot Plan S1 2027) e instrumentar el embudo de validación.",
      "risks": [
        {
          "description": "Presión interna para incluir descuentos presenciales en Santiago o esperar conclusiones del Focus Group del cliente.",
          "mitigation": "Blindar el portafolio con los 5 criterios contractuales (especialmente ADN = Alcance Nacional 100% digital) y someter decisiones a evidencia real del piloto."
        },
        {
          "description": "Cuello de botella de desarrollo TI para modificar App Mi Iplacex antes de marzo 2027.",
          "mitigation": "Desacoplar Fase Piloto S1 2027 vía landing web responsiva con SSO institucional Office 365 y extracción quincenal de alumnos regulares."
        }
      ]
    }
  },
  "stage_4_solution_design": {
    "benchmarkReport": {
      "deliverableType": "benchmark-report",
      "metadata": {
        "title": "Benchmark Report: Educación Superior Digital y Membresías Masivas",
        "subtitle": "Referentes globales Digital-First Higher Ed (WGU, SNHU, UOC, UNIR) y plataformas digitales de verificación estudiantil (TOTUM, UNiDAYS).",
        "frameworkStage": "ETAPA 4 · DISEÑO DE SOLUCIONES · PASO 0A",
        "deliverable": "Benchmark Report v1.0",
        "client": "IPLACEX",
        "horizon": "Digital-First Higher Education · Escala Nacional",
        "date": "Diciembre 2026",
        "owner": "OUTSIDE CO. · Christian Díaz Cabezas & Ricardo Herrera"
      },
      "benchmarkQuestion": "¿Cómo articulan los líderes globales de educación superior 100% online y las plataformas masivas de membresía estudiantil un sistema de beneficios sin fricción, de costo marginal controlado y conectado a la persistencia académica?",
      "guidingPrinciple": "IPLACEX no se compara con universidades presenciales de campus físico (84% retención por convivencia), sino con referentes Digital-First Higher Education para aprender y reinterpretar mecanismos sin copiar.",
      "caseProfiles": [
        {
          "reference": "Western Governors University (WGU · EE.UU.)",
          "segment": "Digital-First Higher Education",
          "mechanismAndBenefits": "Progreso por competencias acoplado a beneficios de productividad profesional (software, herramientas laborales) entregados según etapa.",
          "appAndDigital": "Portal unificado centrado en avance curricular y recursos habilitadores.",
          "behaviorTarget": "Sostener autoeficacia y ritmo autónomo de adultos trabajadores.",
          "transferableLesson": "Usar al Tutor/Mentor como prescriptor humano del beneficio correcto en el momento crítico."
        },
        {
          "reference": "Southern New Hampshire University (SNHU · EE.UU.)",
          "segment": "Digital-First Higher Education Masiva",
          "mechanismAndBenefits": "Soporte digital 24/7 integrado con servicios de bienestar y eliminación radical de fricciones administrativas.",
          "appAndDigital": "Experiencia unificada sin saltos entre portales académicos y de soporte.",
          "behaviorTarget": "Reducir sensación de soledad y deserción en primeros ciclos online.",
          "transferableLesson": "Empaquetar servicios internos bajo una sola puerta de entrada intuitiva de fricción cero."
        },
        {
          "reference": "UOC & UNIR (España)",
          "segment": "Educación Online Hispanoamericana",
          "mechanismAndBenefits": "Portafolios centrados en empleabilidad continua, micro-certificaciones intermedias y comunidad alumni.",
          "appAndDigital": "Credencial digital de estudiante, bolsa laboral y acreditación de logros parciales.",
          "behaviorTarget": "Mantener percepción de retorno profesional antes de concluir carreras largas.",
          "transferableLesson": "Integrar micro-credenciales bimestrales y empleabilidad como ancla desde semestres intermedios."
        },
        {
          "reference": "TOTUM (Reino Unido) & UNiDAYS (Global)",
          "segment": "Membresía Digital Estudiantil Masiva",
          "mechanismAndBenefits": "Validación instantánea de condición de alumno regular para acceder a alianzas funcionales B2B2C con marcas masivas a costo $0 para la institución.",
          "appAndDigital": "Autenticación SSO / credencial digital móvil y códigos de canje en 1 clic.",
          "behaviorTarget": "Uso recurrente cotidiano que tangibiliza el estatus estudiantil en el presupuesto diario.",
          "transferableLesson": "Monetizar el poder de escala (+58.000 estudiantes) mediante SSO sin subsidio arancelario."
        }
      ],
      "positioningMap": {
        "title": "Mapa de Posicionamiento Estratégico en Soporte y Beneficios",
        "subtitle": "Anclaje en la Trayectoria del Adulto a Distancia vs. Amplitud de Ecosistema B2B2C sin Fricción.",
        "xAxis": {
          "left": "BENEFICIOS EN SILOS / CATÁLOGO ESTÁTICO",
          "right": "ECOSISTEMA INTEGRADO B2B2C + EMPLEABILIDAD"
        },
        "yAxis": {
          "top": "ALTO ANCLAJE EN VIDA DEL ADULTO A DISTANCIA",
          "bottom": "DISEÑADO PARA CAMPUS PRESENCIAL / GENÉRICO"
        },
        "nodes": [
          {
            "name": "IPLACEX (Línea Base Hoy)",
            "x": 25,
            "y": 38,
            "isClient": false,
            "statusNote": "Servicios internos valiosos pero dispersos; escala de +58k aún sin articular."
          },
          {
            "name": "IPLACEX (Meta Escenario B)",
            "x": 82,
            "y": 16,
            "isClient": true,
            "clientBadge": "META I09 · S1 2027",
            "statusNote": "Ecosistema trayectorial con SSO, alivio cotidiano B2B2C y tutela carterizada."
          },
          {
            "name": "WGU / SNHU",
            "x": 76,
            "y": 24,
            "isClient": false,
            "statusNote": "Referentes en mentoría humana y soporte integral online."
          },
          {
            "name": "UOC / UNIR",
            "x": 72,
            "y": 34,
            "isClient": false,
            "statusNote": "Fuerte anclaje en micro-credenciales y empleabilidad."
          },
          {
            "name": "TOTUM / UNiDAYS",
            "x": 84,
            "y": 64,
            "isClient": false,
            "statusNote": "Excelencia en SSO y convenios B2B2C costo $0, sin integración curricular."
          },
          {
            "name": "Clubes de Cupones / IP Tradicional",
            "x": 22,
            "y": 82,
            "isClient": false,
            "statusNote": "PDFs estáticos o descuentos en RM que excluyen al alumno de regiones."
          }
        ],
        "footerNote": "IPLACEX combina lo mejor de dos mundos: el acompañamiento humano y trayectorial de WGU/SNHU/UOC con la activación digital SSO de costo cero de TOTUM/UNiDAYS."
      },
      "antiPatterns": [
        {
          "title": "ANTI-01 · The Santiago Coupon Trap",
          "whyItFails": "Construir un catálogo de ocio o comercios presenciales en la Región Metropolitana excluye a >60% de los alumnos en regiones y banaliza el propósito formativo."
        },
        {
          "title": "ANTI-02 · Passive Silo Directory",
          "whyItFails": "Publicar listados estáticos de convenios en un PDF enterrado en la intranet sin autenticación SSO, tutorización ni trazabilidad de embudo."
        },
        {
          "title": "ANTI-03 · Universal Discount Dilution",
          "whyItFails": "Otorgar rebajas generalizadas de arancel sin condiciones académicas desestabiliza la caja institucional (+52.000 alumnos) sin frenar la deserción temprana."
        }
      ],
      "designInputs": [
        {
          "number": "01",
          "title": "Alivio funcional primero (Conectividad, Salud Familiar, Productividad)",
          "detail": "Atacar choques reales de $30k–$50k CLP y barreras tecnológicas en todo Chile mediante convenios B2B2C costo $0.",
          "targetArtifact": "Arquitectura de Valor & Portal MVP"
        },
        {
          "number": "02",
          "title": "Activación vía SSO institucional + Prescripción de Tutor Carterizado",
          "detail": "Combinar acceso en 1 clic (Office 365) con el principal factor protector humano del Estudio Lado Humano.",
          "targetArtifact": "Experience Blueprint & Toolkit Tutores (ART-04)"
        },
        {
          "number": "03",
          "title": "Desbloqueo por hitos del Modelo de Progresión",
          "detail": "Conectar beneficios con Ingreso, Formación, Proceso Final y Titulado para reforzar rematrícula oportuna.",
          "targetArtifact": "Matriz Normativa de Acceso (ART-02)"
        }
      ]
    },
    "patternLibrary": {
      "deliverableType": "pattern-library",
      "metadata": {
        "title": "Pattern Library: Sistemas de Beneficios en Educación Online",
        "subtitle": "5 patrones probados y 3 anti-patrones críticos destilados del benchmark global y la realidad socio-académica de IPLACEX.",
        "frameworkStage": "ETAPA 4 · DISEÑO DE SOLUCIONES · PASO 0B",
        "deliverable": "Pattern Library v1.0",
        "client": "IPLACEX / Outside Knowledge Base",
        "horizon": "Reutilizable PDEI 2027–2030",
        "date": "Diciembre 2026",
        "owner": "OUTSIDE CO. · Christian Díaz Cabezas & Ricardo Herrera"
      },
      "libraryOverview": {
        "purposeStatement": "Sistematizar los mecanismos causales transferibles que generan pertenencia real, alivio económico y continuidad en estudiantes adultos 100% a distancia.",
        "activeCategories": [
          "Activación",
          "Retención",
          "Engagement",
          "Partnerships B2B2C",
          "Gobernanza y Acceso"
        ]
      },
      "patterns": [
        {
          "patternId": "PAT-01",
          "name": "Functional Relief First (Alivio Funcional Primero)",
          "category": "Activación",
          "evidenceLevel": "Alta",
          "cases": ["WGU", "Estudio Lado Humano IPLACEX", "SIES Brecha 16,5 pp"],
          "description": "Priorizar beneficios que reduzcan gastos indispensables para estudiar y sostener el hogar (internet, salud familiar, farmacias, software) antes que ocio.",
          "whyItWorks": "Protege al adulto trabajador ante choques de liquidez de $30.000–$50.000 CLP que de otro modo detonan la suspensión del arancel.",
          "risks": "Derivar hacia ofertas de bajo uso o sesgo presencial si no se exige cobertura nacional.",
          "designImplications": "Exigir cobertura 100% nacional/digital en los 3 convenios marco del Piloto S1 2027."
        },
        {
          "patternId": "PAT-02",
          "name": "Milestone-Triggered Unlocking (Desbloqueo por Hitos)",
          "category": "Retención",
          "evidenceLevel": "Alta",
          "cases": ["UOC", "UNIR", "Modelo Progresión IPLACEX"],
          "description": "Estructurar la entrega de beneficios y micro-credenciales asociada a hitos académicos reales (Ingreso, Formación, Proceso Final, Titulado) y matrícula al día.",
          "whyItWorks": "Transforma el beneficio de un regalo pasivo en refuerzo positivo de autoeficacia y continuidad bimestral.",
          "risks": "Convertir reglas de mérito en burocracia compleja que desanime al alumno nuevo.",
          "designImplications": "Garantizar acceso base inmediato en B1 y beneficios progresivos por avance y rematrícula."
        },
        {
          "patternId": "PAT-03",
          "name": "Zero-Marginal Cost Scale (Escala B2B2C Costo Cero)",
          "category": "Partnerships B2B2C",
          "evidenceLevel": "Alta",
          "cases": ["TOTUM", "UNiDAYS"],
          "description": "Monetizar el poder de compra agregado de +58.000 estudiantes para que partners externos financien el descuento sin costo presupuestario para IPLACEX.",
          "whyItWorks": "Asegura sostenibilidad financiera ante Vicerrectoría Económica y permite escalar sin erosionar márgenes.",
          "risks": "Aliados que entreguen descuentos cosméticos indistinguibles del mercado abierto.",
          "designImplications": "Negociar tarifas corporativas exclusivas (telemedicina, telco, farmacia) auditables por uso."
        },
        {
          "patternId": "PAT-04",
          "name": "Human-Guided Delivery (Prescripción por Tutor)",
          "category": "Engagement",
          "evidenceLevel": "Alta",
          "cases": ["WGU Program Mentors", "SNHU", "Tutores Carterizados IPLACEX"],
          "description": "Integrar al Tutor Carterizado como prescriptor contextual de beneficios específicos durante los diálogos de seguimiento o contención de riesgo.",
          "whyItWorks": "Combina la calidez humana (principal factor protector) con soluciones concretas al problema que frena al estudiante.",
          "risks": "Que el estudiante perciba la llamada como cobranza disfrazada o spam comercial.",
          "designImplications": "Equipar al tutor con un Toolkit breve enfocado en contención (salud, conectividad, PAE) según diagnóstico."
        },
        {
          "patternId": "PAT-05",
          "name": "Single Sign-On Activation (Activación en 1 Clic)",
          "category": "Gobernanza y Acceso",
          "evidenceLevel": "Alta",
          "cases": ["TOTUM", "UNiDAYS", "SNHU"],
          "description": "Autenticar automáticamente la condición de alumno regular con las credenciales institucionales Office 365 / Campus Virtual sin registros paralelos.",
          "whyItWorks": "Elimina la principal causa de abandono digital (formularios y validación manual con certificados PDF).",
          "risks": "Dependencia de desarrollo pesado en App nativa antes de validar demanda.",
          "designImplications": "Desplegar landing web responsivo con SSO en S1 2027 antes de integrar en App Mi Iplacex (Ola 2)."
        }
      ]
    },
    "designPrinciples": {
      "deliverableType": "design-principles",
      "metadata": {
        "title": "Design Principles: Sistema de Beneficios IPLACEX",
        "subtitle": "5 reglas de diseño explícitas e innegociables que gobiernan el portafolio, la experiencia y el piloto I09.",
        "frameworkStage": "ETAPA 4 · DISEÑO DE SOLUCIONES · PASO 0C",
        "deliverable": "Design Principles v1.0",
        "client": "IPLACEX",
        "horizon": "Gobierno de Diseño · S1 2027 – 2030",
        "date": "Diciembre 2026",
        "owner": "OUTSIDE CO. · Christian Díaz Cabezas & Ricardo Herrera"
      },
      "principlesOverview": {
        "mandateAnchor": "Construir sentido de pertenencia y continuidad en +58.000 adultos trabajadores 100% a distancia mediante un sistema simple, sostenible y medible.",
        "eliminationTestRule": "Si eliminamos el principio y el diseño de la solución no cambia, el principio es inútil.",
        "totalPrinciplesCount": 5
      },
      "principles": [
        {
          "principleId": "DP-01",
          "name": "Fricción primero, catálogo después",
          "originType": "Derivado de PAT-01 & Etapa 2",
          "rule": "Ningún beneficio ingresa al portafolio si no resuelve una fricción documentada del adulto trabajador a distancia en todo Chile (excluido ocio presencial en RM).",
          "justification": "El valor existe antes que la solución; evitar saturación y proteger la imagen seria de un IP acreditado.",
          "riskOfIgnoring": "Caer en la trampa de cupones en Santiago con redención <2%.",
          "designImplication": "Validar cada aliado contra la Matriz Normativa (ART-02) y criterio ADN=1 (100% digital/nacional)."
        },
        {
          "principleId": "DP-02",
          "name": "Trayectoria como columna vertebral",
          "originType": "Derivado de PAT-02",
          "rule": "Todo beneficio se organiza y desbloquea según las 4 etapas del Modelo de Progresión Estudiantil (Ingreso, Formación, Proceso Final, Titulado).",
          "justification": "Conecta el beneficio cotidiano con el progreso académico y la rematrícula oportuna.",
          "riskOfIgnoring": "Desconectar los convenios de la vida académica convirtiéndolos en publicidad externa.",
          "designImplication": "Estructurar el Portal MVP (ART-03) por momentos de trayectoria y no por rubros comerciales genéricos."
        },
        {
          "principleId": "DP-03",
          "name": "Sostenibilidad y tres fuentes de valor",
          "originType": "Derivado de PAT-03 & Mandato VRE",
          "rule": "El sistema combina de forma equilibrada (1) activos internos propios, (2) alianzas B2B2C costo $0 y (3) estímulos normativos/financieros solo con cálculo actuarial aprobado.",
          "justification": "Resguarda la viabilidad económica institucional sobre +52.000 alumnos.",
          "riskOfIgnoring": "Rechazo por Vicerrectoría Económica o erosión de caja.",
          "designImplication": "Lanzar S1 2027 con presupuesto directo $0 en subsidios externos y modelar P2 tras evidencia piloto."
        },
        {
          "principleId": "DP-04",
          "name": "MVP ágil con ruta hacia App Mi Iplacex",
          "originType": "Derivado de PAT-05",
          "rule": "Validar primero en un landing web responsivo liviano con SSO Office 365 antes de comprometer desarrollo nativo en App Mi Iplacex.",
          "justification": "La complejidad es enemiga de la decisión y evita retrasos por roadmap de TI.",
          "riskOfIgnoring": "Postergar el lanzamiento S1 2027 por integraciones complejas en Banner/App.",
          "designImplication": "Desacoplar el Piloto S1 2027 de desarrollos core y migrar ganadores validados en Ola 2."
        },
        {
          "principleId": "DP-05",
          "name": "Medición por embudo de activación y comportamiento real",
          "originType": "Principio Base Outside",
          "rule": "Toda decisión de escalar, ajustar o eliminar beneficios se rige por señales observables de embudo (Exposición → SSO → Canje → Recurrencia → Retención) y nunca por opinión declarada aislada.",
          "justification": "Los comportamientos explican los resultados; previene sesgos de focus groups o encuestas mal calibradas.",
          "riskOfIgnoring": "Mantener convenios inactivos o escalar decisiones basadas en suposiciones no validadas.",
          "designImplication": "Instrumentar dashboard quincenal (ART-05) desde la Semana 1 del piloto con reglas explícitas de salida."
        }
      ]
    },
    "solutionThesis": {
      "deliverableType": "solution-thesis",
      "metadata": {
        "title": "Solution Thesis & Mecanismo Principal: Ecosistema Trayectorial IPLACEX",
        "subtitle": "Definición conceptual del sistema de beneficios integrados a la progresión estudiantil y arquitectura en 3 olas.",
        "frameworkStage": "ETAPA 4 · DISEÑO DE SOLUCIONES · PASOS 1 Y 2",
        "deliverable": "Solution Thesis & Mecanismo Principal v1.0",
        "client": "IPLACEX",
        "horizon": "Ola 1 (S1 2027) → Ola 2 (2027–2028) → Ola 3 (2028–2030)",
        "date": "Diciembre 2026",
        "owner": "OUTSIDE CO. · Christian Díaz Cabezas & Ricardo Herrera"
      },
      "solutionThesis": {
        "whatWeDesign": "Un Ecosistema Trayectorial de Beneficios Estudiantiles integrado al Modelo de Progresión de IPLACEX que articula servicios académicos/psicosociales internos, 3 alianzas B2B2C nacionales de alivio cotidiano (salud/farmacia, conectividad, software) y micro-credenciales de empleabilidad mediante acceso SSO en un clic y prescripción humana por Tutores Carterizados.",
        "problemSolved": "Supera el aislamiento de la modalidad 100% online asincrónica, neutraliza el impacto de choques de liquidez domésticos ($30.000–$50.000 CLP) sobre la permanencia y evita el fracaso de catálogos genéricos desconectados de la trayectoria académica.",
        "valueCaptured": {
          "estudiante": "Alivio económico directo en salud familiar, conectividad y herramientas de estudio en todo Chile + claridad de empleabilidad y apoyo oportuno sin burocracia.",
          "institucion": "Mayor sentido de pertenencia (NPS >= 60), impulso a la retención de 1er año (74,3% → 76,0%) y continuidad al 6° bimestre con costo marginal directo $0 en alianzas externas.",
          "aliados": "Acceso estructurado y verificado vía SSO a una comunidad nacional fidelizada de +58.000 adultos trabajadores en las 16 regiones."
        },
        "targetBehavior": "Pasar de un estudiante aislado que desconoce sus apoyos y abandona ante el primer tropiezo en B1/B5, a un estudiante conectado que activa su credencial desde Ingreso, utiliza apoyos preventivos junto a su tutor y renueva oportunamente su matrícula.",
        "expectedOutcome": "Lograr >40% activación SSO, >15% redención efectiva (>12% umbral de salida), NPS >60 en usuarios y +3 pp de rematrícula en segmento de riesgo durante Piloto S1 2027."
      },
      "coreMechanism": {
        "mechanismType": "Ecosistema Trayectorial SSO + Prescripción Humana por Hitos",
        "mechanismName": "Progreso Académico + Alivio Cotidiano = Vínculo Continuo",
        "howItWorks": [
          "1. Visibilización y Ordenamiento: Servicios propios (PAE, tutorías, psicología, bolsa laboral) y convenios B2B2C nacionales se empaquetan por etapa (Ingreso, Formación, Proceso Final, Titulado).",
          "2. Acceso Fricción Cero (SSO): El estudiante con matrícula al día ingresa con sus credenciales Office 365 al Portal MVP Beneficios (S1 2027) y activa códigos/coberturas en un clic.",
          "3. Prescripción Contextual del Tutor: Ante señales de desaceleración o crisis en llamadas de seguimiento, el tutor carterizado prescribe el beneficio específico (telemedicina, conectividad, tutoría) para destrabar la continuidad.",
          "4. Desbloqueo por Hitos y Medición: El avance bimestral y la rematrícula oportuna habilitan micro-credenciales y beneficios de empleabilidad, alimentando el tablero quincenal del embudo."
        ],
        "whyThisMechanism": "Ataca simultáneamente las dos dimensiones del abandono en IPLACEX: la soledad académica (Tutor + Servicios Propios + Micro-credenciales) y la fragilidad económica cotidiana (Telemedicina + Farmacia + Conectividad B2B2C costo $0)."
      },
      "deploymentWaves": [
        {
          "wave": "Ola 1 · Piloto MVP S1 2027 (16 semanas)",
          "focus": "Visibilización de activos propios + 3 alianzas esenciales nacionales (Salud/Farmacia, Conectividad, Software/Productividad) + hitos de rematrícula en landing SSO para muestra de 10.000 estudiantes."
        },
        {
          "wave": "Ola 2 · Escalamiento Institucional S2 2027–2028",
          "focus": "Expansión a +58.000 estudiantes, integración nativa en App Mi Iplacex con billetera virtual de beneficios, niveles de progresión (tiers P2) e incentivos financieros aprobados por VRE."
        },
        {
          "wave": "Ola 3 · Consolidación PDEI 2028–2030",
          "focus": "Ecosistema continuo Alumni, red de +30 alianzas nacionales/regionales, reconocimiento laboral y convenios directos con grandes empleadores."
        }
      ]
    },
    "arquitecturaValor": {
      "deliverableType": "arquitectura-valor",
      "metadata": {
        "title": "Arquitectura de Valor: Ecosistema de Beneficios IPLACEX",
        "subtitle": "Modelo de intercambio mutuo y sostenibilidad económica entre Estudiantes, IPLACEX (Prorrectoría/Tutores), Vicerrectoría Económica y Partners B2B2C.",
        "frameworkStage": "ETAPA 4 · DISEÑO DE SOLUCIONES · PASO 3",
        "deliverable": "Arquitectura de Valor v1.0",
        "client": "IPLACEX",
        "horizon": "Ola 1 (Piloto S1 2027) → Ola 3 (2030)",
        "date": "Diciembre 2026",
        "owner": "OUTSIDE CO. · Christian Díaz Cabezas & Ricardo Herrera"
      },
      "architectureThesis": {
        "coreLogic": "IPLACEX convierte su volumen agregado de +58.000 adultos trabajadores autenticados en poder de negociación B2B2C, conectando oferta externa costo $0 con servicios internos propios y mentoría carterizada para sostener la permanencia académica.",
        "sustainabilityModel": "Costo marginal directo de $0 CLP en subsidios de alianzas externas durante Piloto S1 2027: el partner financia el beneficio por volumen de clientes verificados vía SSO; IPLACEX aporta curatoría, visibilidad y gobernanza; VRE valida actuarialmente cualquier incentivo interno futuro según costo evitado por deserción."
      },
      "actors": [
        {
          "name": "Estudiantes IPLACEX (y sus familias)",
          "role": "Beneficiario activo y protagonista de trayectoria",
          "delivers": [
            "Esfuerzo de estudio y avance bimestral",
            "Matrícula al día y rematrícula oportuna",
            "Uso efectivo en portal SSO y feedback de satisfacción (CSAT/NPS)"
          ],
          "receives": [
            "Ahorro económico real en salud, farmacia, internet y tecnología",
            "Soporte preventivo ante crisis personales/familiares",
            "Micro-credenciales de empleabilidad y acompañamiento tutoral resolutivo"
          ],
          "keyBehaviorRequired": "Autenticarse con Office 365 en momentos clave de su trayectoria y activar beneficios frente a fricciones en vez de desconectarse."
        },
        {
          "name": "IPLACEX (Prorrectoría, Asuntos Estudiantiles & Tutores)",
          "role": "Orquestador institucional, curador y prescriptor humano",
          "delivers": [
            "Portal MVP autenticado (SSO) y futura sección App Mi Iplacex",
            "Curatoría de portafolio y validación de calidad de alumno regular",
            "Prescripción contextual vía Tutores Carterizados y gobernanza de marca"
          ],
          "receives": [
            "Aumento en retención de 1er año (hacia 76,0%) y continuidad 6° bimestre",
            "Incremento en NPS estudiantil (>= 60 puntos)",
            "Reducción de costos de recaptación y menor deserción temprana en B1"
          ],
          "keyBehaviorRequired": "Mantener reglas simples, capacitar a tutores y auditar el embudo quincenal con disciplina de decisión."
        },
        {
          "name": "Vicerrectoría Económica (VRE)",
          "role": "Garante de viabilidad financiera y reglas de flexibilidad",
          "delivers": [
            "Reglas paramétricas claras de flexibilidad arancelaria para continuidad",
            "Autorización actuarial de incentivos financieros acotados post-piloto"
          ],
          "receives": [
            "Previsibilidad de flujos de caja y protección de márgenes institucionales",
            "Disminución de incobrabilidad y morosidad en cuotas mensuales",
            "Mayor Lifetime Value (LTV) por estudiante retenido hasta titulación"
          ],
          "keyBehaviorRequired": "Evaluar estímulos P2 por costo evitado de deserción manteniendo tolerancia cero a rebajas universales."
        },
        {
          "name": "Partners Externos (Salud/Farmacia, Telco/Conectividad, TI)",
          "role": "Proveedores B2B2C de alivio cotidiano nacional",
          "delivers": [
            "Tarifas corporativas preferenciales y telemedicina de cobertura nacional",
            "Atención digital simple vía código/nómina SSO",
            "Costo directo $0 CLP para IPLACEX"
          ],
          "receives": [
            "Acceso directo y verificado a +58.000 adultos trabajadores en las 16 regiones",
            "Adquisición masiva sin inversión individual en prospección",
            "Asociación de marca con institución acreditada CNA + DEAC 2030"
          ],
          "keyBehaviorRequired": "Respetar estándares de servicio en todo Chile y proveer reportes mensuales de redención para el tablero I09."
        }
      ],
      "valueFlows": [
        {
          "from": "Partners Externos (Salud/Telco/TI)",
          "to": "Estudiantes IPLACEX",
          "flowType": "Económico / Bienestar",
          "mechanism": "Telemedicina familiar, descuentos en farmacias nacionales y planes de internet/hardware exclusivos vía validación SSO."
        },
        {
          "from": "IPLACEX (Tutores + Portal SSO)",
          "to": "Estudiantes IPLACEX",
          "flowType": "Experiencia / Soporte Humano",
          "mechanism": "Empaquetamiento de PAE/tutorías/micro-credenciales + recomendación oportuna del tutor ante señales de riesgo."
        },
        {
          "from": "Estudiantes IPLACEX",
          "to": "IPLACEX & VRE",
          "flowType": "Económico / Retención",
          "mechanism": "Continuidad bimestral, rematrícula oportuna y menor incobrabilidad protegiendo el flujo de caja."
        },
        {
          "from": "IPLACEX",
          "to": "Partners Externos",
          "flowType": "Audiencia / Datos",
          "mechanism": "Nómina quincenal o validación SSO de alumnos regulares activos en 16 regiones."
        }
      ]
    },
    "experienceBlueprint": {
      "deliverableType": "experience-blueprint",
      "metadata": {
        "title": "Experience Blueprint: Trayectoria del Estudiante Adulto IPLACEX",
        "subtitle": "Secuencia operativa Frontstage ↔ Backstage ↔ Señales a través de las 4 etapas del Modelo de Progresión Estudiantil.",
        "frameworkStage": "ETAPA 4 · DISEÑO DE SOLUCIONES · PASO 4",
        "deliverable": "Experience Blueprint v1.0",
        "client": "IPLACEX",
        "horizon": "End-to-End · Modelo de Progresión",
        "date": "Diciembre 2026",
        "owner": "OUTSIDE CO. · Christian Díaz Cabezas & Ricardo Herrera"
      },
      "experienceOverview": {
        "experiencePromise": "Desde tu primer día en IPLACEX cuentas con respaldo concreto en salud, conectividad, herramientas de estudio y acompañamiento humano en un solo clic, en todo Chile.",
        "timeToFirstValue": "Inmediato tras matrícula y activación de credenciales Office 365 (antes de iniciar semana 1 de B1).",
        "corePrinciplesApplied": [
          "DP-01 Fricción primero, catálogo después",
          "DP-02 Trayectoria como columna vertebral",
          "DP-04 MVP ágil con ruta hacia App Mi Iplacex"
        ]
      },
      "journeyStages": [
        {
          "stageId": "01",
          "stageName": "Ingreso y Adaptación (Pre-clases & B1)",
          "phase": "Antes / Inicio",
          "userGoal": "Superar la ansiedad inicial de estudiar 100% online y contar con conectividad/herramientas desde el día 1.",
          "targetBehavior": "Activar cuenta institucional, ingresar al Portal MVP Beneficios y completar primeras actividades de B1 sin retiro temprano.",
          "touchpoints": "Correo de bienvenida con acceso SSO, Portal MVP Beneficios (Kit Conectividad + Mentoría de Bienestar/PAE) y primer contacto de Tutor.",
          "valueDelivered": "Sensación inmediata de pertenencia institucional y reducción de barreras técnicas desde la matrícula.",
          "backstageTrigger": "Alta de alumno regular en Banner y habilitación automática de credencial Office 365.",
          "signalCaptured": "Apertura de correo bienvenida (>60%), primer login SSO (>40%) y activación de Kit Conectividad/Office."
        },
        {
          "stageId": "02",
          "stageName": "Formación y Avance (Bimestres 2 al 6+)",
          "phase": "Durante",
          "userGoal": "Compatibilizar trabajo, familia y estudio protegiendo el presupuesto del hogar ante imprevistos.",
          "targetBehavior": "Usar telemedicina/farmacia ante urgencias en lugar de suspender estudios y desbloquear micro-credenciales al aprobar bimestres.",
          "touchpoints": "Notificación de logro bimestral, Portal MVP (Telemedicina familiar + Micro-credenciales) y llamada preventiva del Tutor Carterizado.",
          "valueDelivered": "Blindaje económico/sanitario para el hogar y validación laboral tangible durante carreras extensas (6,29–9,98 sem.).",
          "backstageTrigger": "Registro curricular de asignaturas aprobadas + alertas tempranas de desaceleración en aula virtual.",
          "signalCaptured": "Tasa de redención (>15%), recurrencia semestral (>30%), prescripciones del tutor y rematrícula bimestral."
        },
        {
          "stageId": "03",
          "stageName": "Proceso Final y Titulación",
          "phase": "Durante / Cierre",
          "userGoal": "Cerrar práctica, examen o proceso de titulación resolviendo ansiedad de término y preparando inserción laboral.",
          "targetBehavior": "Completar malla curricular al día y participar en talleres de empleabilidad/CV antes de egresar.",
          "touchpoints": "Mensaje personalizado del Tutor con ruta de graduación, Taller de Empleabilidad y Pase de Titulación.",
          "valueDelivered": "Acompañamiento dirigido para cruzar la meta final sin desgaste administrativo ni pérdida de foco laboral.",
          "backstageTrigger": "Verificación automática de cumplimiento curricular de malla en Banner / SGA.",
          "signalCaptured": "Asistencia a talleres de empleabilidad, uso de bolsa laboral y tasa de titulación oportuna."
        },
        {
          "stageId": "04",
          "stageName": "Titulado / Alumni",
          "phase": "Después",
          "userGoal": "Mantener vínculo profesional con IPLACEX, acceder a mejores oportunidades laborales y educación continua.",
          "targetBehavior": "Mantener activa su credencial digital de egresado y recomendar la institución (NPS >= 60).",
          "touchpoints": "Credencial virtual de egresado (App Mi Iplacex en Ola 2), Bolsa de Trabajo Alumni y descuentos de continuidad de estudios.",
          "valueDelivered": "Red profesional permanente y retorno tangible de largo plazo de su título técnico o profesional.",
          "backstageTrigger": "Traspaso de estado en Banner desde alumno regular a base de datos de titulados/egresados.",
          "signalCaptured": "Uso de bolsa laboral Alumni, matrícula en articulación/continuidad y NPS de egresados."
        }
      ],
      "criticalMoments": [
        {
          "momentName": "Primeros 15 días de B1 y Primera Evaluación Calificada",
          "stageRef": "01 · Ingreso y Adaptación",
          "frictionRisk": "Soledad académica y choque de autoeficacia provocaron ~3.000 retiros tempranos en 2025.",
          "designResolution": "Activación inmediata de beneficios internos (PAE/tutoría proactiva) + Kit Conectividad al matricularse sin esperar inicio de clases."
        },
        {
          "momentName": "Choque de liquidez familiar ($30.000–$50.000 CLP) en hora crítica",
          "stageRef": "02 · Formación y Avance",
          "frictionRisk": "El estudiante sacrifica la cuota de arancel cuando enfrenta un gasto médico o de farmacia imprevisto.",
          "designResolution": "Acceso en 1 clic a telemedicina y farmacias nacionales + habilitación al Tutor para ofrecer el beneficio en diálogo de contención."
        },
        {
          "momentName": "Barrera de registro y certificados en papel",
          "stageRef": "01–04 · Transversal",
          "frictionRisk": "Exigir certificados descargables o múltiples cuentas destruye la conversión (>70% caída).",
          "designResolution": "Autenticación directa con credenciales Office 365 (SSO) en landing web responsivo."
        }
      ]
    },
    "capabilityMap": {
      "deliverableType": "capability-map",
      "metadata": {
        "title": "Capability Map: Habilitadores Piloto S1 2027 vs. Escala",
        "subtitle": "Diagnóstico y cierre de brechas en Personas, Datos, Procesos, Tecnología y Partners aprovechando activos existentes.",
        "frameworkStage": "ETAPA 4 · DISEÑO DE SOLUCIONES · PASO 5",
        "deliverable": "Capability Map v1.0",
        "client": "IPLACEX",
        "horizon": "Piloto S1 2027 (MVP) → Escala 2028–2030",
        "date": "Diciembre 2026",
        "owner": "OUTSIDE CO. · Christian Díaz Cabezas & Ricardo Herrera"
      },
      "capabilityOverview": {
        "coreReadinessSummary": "IPLACEX ya cuenta con credenciales Office 365, base Banner/SGA, Tutores Carterizados y servicios PAE/Empleabilidad activos. La puesta en marcha del Piloto S1 2027 requiere un esfuerzo liviano centrado en empaquetamiento, 3 convenios B2B2C y un landing SSO desacoplado.",
        "existingAssetsLeveraged": [
          "Credenciales institucionales Office 365 y Portal actual",
          "Registro Banner / SGA de alumnos regulares",
          "Equipo de Tutores Carterizados y Asuntos Estudiantiles",
          "Protocolos actuales de retención y cobranza blanda",
          "Servicios propios PAE, psicología, tutorías y bolsa de empleo"
        ],
        "buildVsBuyOrPartnerLogic": "No desarrollar módulos pesados en App Mi Iplacex ni integraciones API complejas para el Piloto S1 2027; operar con landing web responsiva + SSO + extracción quincenal de nómina y escalar a App nativa solo lo validado en Etapa 5."
      },
      "capabilityDomains": [
        {
          "domainName": "Personas & Gobernanza",
          "readinessScore": 75,
          "capabilities": [
            {
              "name": "Tutores Carterizados como prescriptores contextuales",
              "status": "Subutilizada",
              "pilotRequirement": "Capacitación breve (60 min) y Toolkit de Tutores (ART-04) con fichas de beneficios P1 según necesidad.",
              "scaleRequirement": "Oficial de Alianzas y Beneficios a tiempo completo + coordinación permanente con Escuelas y Prorrectoría.",
              "owner": "Prorrectoría & Asuntos Estudiantiles"
            }
          ]
        },
        {
          "domainName": "Datos & Analítica",
          "readinessScore": 65,
          "capabilities": [
            {
              "name": "Nómina de elegibilidad y analítica de embudo I09",
              "status": "Brecha Media",
              "pilotRequirement": "Extracción quincenal desde Banner/SGA de alumnos regulares (10.000 cohorte piloto) + Dashboard Looker/Power BI (ART-05).",
              "scaleRequirement": "Sincronización vía API en tiempo real entre Banner, App Mi Iplacex y CRM institucional.",
              "owner": "TI & Analítica Institucional"
            }
          ]
        },
        {
          "domainName": "Procesos & Operación",
          "readinessScore": 60,
          "capabilities": [
            {
              "name": "Articulación con cobranza blanda y Matriz Normativa de Acceso",
              "status": "Brecha Media",
              "pilotRequirement": "Aprobar Matriz Normativa (ART-02) e incorporar mención de beneficios habilitadores en guiones de contención/retención.",
              "scaleRequirement": "Flujos automatizados de desbloqueo de estatus y beneficios por hitos académicos y rematrícula.",
              "owner": "Vicerrectoría Económica & Retención"
            }
          ]
        },
        {
          "domainName": "Tecnología & Canales",
          "readinessScore": 80,
          "capabilities": [
            {
              "name": "Portal MVP Beneficios autenticado con SSO Office 365",
              "status": "Lista para MVP",
              "pilotRequirement": "Despliegue de landing web responsiva externa con SSO institucional y códigos/enlaces directos a partners.",
              "scaleRequirement": "Módulo nativo 'Beneficios' con credencial digital y billetera en App Mi Iplacex (Ola 2).",
              "owner": "Dirección de TI & Outside Co."
            }
          ]
        },
        {
          "domainName": "Partners & Ecosistema",
          "readinessScore": 45,
          "capabilities": [
            {
              "name": "Red nacional B2B2C de costo $0 CLP para IPLACEX",
              "status": "Brecha Crítica",
              "pilotRequirement": "Cierre de 3 convenios marco esenciales (Salud/Farmacia, Telco/Conectividad, Software/Productividad) con cobertura en 16 regiones.",
              "scaleRequirement": "Red consolidada de +30 alianzas nacionales, convenios regionales y empleadores masivos (Ola 3).",
              "owner": "Prorrectoría / Alianzas & Outside Co."
            }
          ]
        }
      ]
    },
    "measurementModel": {
      "deliverableType": "measurement-model",
      "metadata": {
        "title": "Measurement Model: Embudo I09 y Metas PDEI 2027–2030",
        "subtitle": "Hipótesis falsables H1–H4, embudo de conversión operativo del piloto, KPIs de resultado y umbrales explícitos de decisión.",
        "frameworkStage": "ETAPA 4 · DISEÑO DE SOLUCIONES · PASO 6",
        "deliverable": "Measurement Model v1.0",
        "client": "IPLACEX",
        "horizon": "Piloto S1 2027 (16 semanas) · PDEI 2027–2030",
        "date": "Diciembre 2026",
        "owner": "OUTSIDE CO. · Christian Díaz Cabezas & Ricardo Herrera"
      },
      "measurementOverview": {
        "northStarOutcome": "Tasa de rematrícula oportuna y retención bimestral impulsada por activación real de beneficios (meta piloto: >=12% redención efectiva, NPS >60 y +3 pp continuidad en segmento riesgo vs. control).",
        "behaviorToOutcomeChain": "Exposición clara → Autenticación SSO en Portal MVP → Canje de beneficio de alivio/aprendizaje + Contención tutoral → Mayor autoeficacia y alivio de presupuesto familiar → Rematrícula oportuna y retención hacia 76,0% PDEI.",
        "instrumentationPrinciple": "Medir señales observables reales (logs SSO, códigos redimidos, llamadas tutorales y registros Banner de rematrícula) frente a grupo de control equivalente, priorizando evidencia conductual sobre encuestas declarativas."
      },
      "hypothesesRegister": [
        {
          "hypothesisId": "H1",
          "statement": "Al menos el 40% de los estudiantes expuestos a la comunicación del sistema ingresará al Portal MVP Beneficios vía SSO durante las primeras 6 semanas del S1 2027.",
          "targetBehavior": "Autenticación inicial y exploración del catálogo trayectorial.",
          "earlySignal": "Tasa de apertura de campaña (>60%) y clics con login Office 365 exitoso en semana 1–3.",
          "validationMetric": "% de activación SSO sobre cohorte piloto expuesta (10.000 estudiantes).",
          "successThreshold": ">= 40% en primeras 6 semanas."
        },
        {
          "hypothesisId": "H2",
          "statement": "Los estudiantes que utilicen al menos un beneficio calificarán el soporte institucional con un NPS/CSAT superior en al menos +10 puntos frente a los no usuarios.",
          "targetBehavior": "Canje efectivo de al menos un beneficio interno o B2B2C y percepción de respaldo.",
          "earlySignal": "Micro-encuesta CSAT post-canje (>85% satisfacción) en portal.",
          "validationMetric": "Diferencial de NPS/CSAT entre usuarios activos y no usuarios.",
          "successThreshold": ">= +10 puntos (y NPS usuarios > 60 puntos)."
        },
        {
          "hypothesisId": "H3",
          "statement": "El segmento de estudiantes en riesgo académico o financiero moderado que active un beneficio registrará una tasa de rematrícula al bimestre subsiguiente al menos 3 puntos porcentuales superior al grupo de control no participante.",
          "targetBehavior": "Uso de alivio cotidiano o apoyo PAE/tutoría + renovación oportuna de matrícula.",
          "earlySignal": "Menor caída de ingresos al aula virtual tras 1.a evaluación y al cierre del Bimestre 1.",
          "validationMetric": "Tasa de continuidad / rematrícula al Bimestre 2–3 vs. grupo control equivalente.",
          "successThreshold": ">= +3.0 puntos porcentuales de ventaja sobre grupo control."
        },
        {
          "hypothesisId": "H4",
          "statement": "El costo institucional marginal de los convenios externos del piloto no superará $0 CLP directos de subsidio, operando estrictamente bajo valor agregado B2B2C por volumen corporativo.",
          "targetBehavior": "Cierre de convenios nacionales sin aporte monetario directo de IPLACEX.",
          "earlySignal": "Acuerdos marco firmados y validados por Vicerrectoría Económica antes del inicio S1 2027.",
          "validationMetric": "Gasto neto de subsidio directo en alianzas externas del piloto.",
          "successThreshold": "$0 CLP de subsidio directo en convenios externos."
        }
      ],
      "kpiTree": [
        {
          "kpiName": "1. Tasa de Exposición Efectiva (Apertura / Visualización)",
          "kpiCategory": "Comerciales",
          "causalRole": "Señal Temprana",
          "definition": "Estudiantes de la cohorte piloto (10.000) que abren correo o visualizan banner de bienvenida.",
          "baseline": "0% (nuevo sistema)",
          "target": "> 60%"
        },
        {
          "kpiName": "2. Tasa de Activación en Portal (Login SSO)",
          "kpiCategory": "Comerciales",
          "causalRole": "Comportamiento",
          "definition": "Estudiantes expuestos que se autentican con éxito vía Office 365 en Portal MVP (H1).",
          "baseline": "0%",
          "target": "> 40%"
        },
        {
          "kpiName": "3. Tasa de Canje / Redención Efectiva",
          "kpiCategory": "Comerciales",
          "causalRole": "Comportamiento",
          "definition": "Estudiantes activados que utilizan efectivamente al menos un beneficio o servicio (criterio de salida piloto >=12%).",
          "baseline": "Dispersa / no trazada",
          "target": "> 15% (mín. >= 12%)"
        },
        {
          "kpiName": "4. Tasa de Recurrencia Semestral",
          "kpiCategory": "Retención de Clientes",
          "causalRole": "Comportamiento",
          "definition": "Usuarios canjeadores que realizan un segundo uso de beneficio dentro del mismo semestre.",
          "baseline": "0%",
          "target": "> 30%"
        },
        {
          "kpiName": "5. Satisfacción del Beneficio (CSAT) & NPS Estudiantil",
          "kpiCategory": "Atención al Cliente",
          "causalRole": "Resultado",
          "definition": "CSAT específico del servicio usado y NPS institucional comparado contra base 58 (H2).",
          "baseline": "NPS 58",
          "target": "CSAT > 85% · NPS > 60"
        },
        {
          "kpiName": "6. Impacto en Continuidad / Rematrícula Segmento Riesgo",
          "kpiCategory": "Retención de Clientes",
          "causalRole": "Resultado",
          "definition": "Diferencial de permanencia al bimestre siguiente entre usuarios activados en riesgo y grupo control (H3 · PDEI: 74,3% → 76,0% 1er año).",
          "baseline": "74,3% (1er año) / 62,0% (6° bim.)",
          "target": ">= +3.0 pp en piloto vs. control"
        },
        {
          "kpiName": "7. Costo Marginal Directo de Convenios Externos (Guardrail)",
          "kpiCategory": "Financieros",
          "causalRole": "Guardrail",
          "definition": "Desembolso directo de IPLACEX por subsidio a partners externos (H4).",
          "baseline": "$0 CLP",
          "target": "$0 CLP estricto"
        }
      ],
      "preDesignedKpiLibrary": [
        {
          "category": "Financieros",
          "description": "Controlan sostenibilidad presupuestaria ante Vicerrectoría Económica, costo evitado por deserción y apalancamiento B2B2C.",
          "kpis": [
            {
              "id": "KPI-FIN-01",
              "name": "Costo Marginal Directo por Beneficio Externo",
              "formula": "Gasto Directo IPLACEX en Subsidio Externo / Total Redenciones B2B2C",
              "stage5Candidate": true
            },
            {
              "id": "KPI-FIN-02",
              "name": "Valor Económico Retenido (Costo Evitado de Deserción)",
              "formula": "Alumnos Retenidos Incrementales vs. Control × Arancel Promedio Remanente",
              "stage5Candidate": true
            },
            {
              "id": "KPI-FIN-03",
              "name": "Tasa de Reducción de Morosidad en Usuarios Activos",
              "formula": "% Mora >30 días Cohorte Usuaria vs. Grupo Control",
              "stage5Candidate": false
            }
          ]
        },
        {
          "category": "Comerciales",
          "description": "Miden atracción hacia el ecosistema de beneficios, uso por etapa y cobertura regional.",
          "kpis": [
            {
              "id": "KPI-COM-01",
              "name": "Tasa de Activación SSO en Portal Beneficios",
              "formula": "Estudiantes con Login SSO Único / Total Cohorte Expuesta",
              "stage5Candidate": true
            },
            {
              "id": "KPI-COM-02",
              "name": "Tasa de Redención Efectiva de Portafolio P1",
              "formula": "Estudiantes con >=1 Canje Verificado / Total Estudiantes Activados",
              "stage5Candidate": true
            },
            {
              "id": "KPI-COM-03",
              "name": "Índice de Equidad Territorial (Uso Fuera de RM)",
              "formula": "% de Redenciones Provenientes de Regiones Distintas a RM (vs. >60% matrícula regional)",
              "stage5Candidate": true
            }
          ]
        },
        {
          "category": "Gestión",
          "description": "Miden agilidad operativa de despliegue MVP, activación de tutores y cadencia de monitoreo.",
          "kpis": [
            {
              "id": "KPI-GES-01",
              "name": "Cobertura de Prescripción por Tutores Carterizados",
              "formula": "% de Llamadas de Riesgo donde el Tutor Registra Recomendación de Beneficio",
              "stage5Candidate": true
            },
            {
              "id": "KPI-GES-02",
              "name": "Cumplimiento de Actualización Quincenal de Nómina SSO",
              "formula": "% de Cierres Quincenales Sincronizados sin Errores de Elegibilidad",
              "stage5Candidate": false
            },
            {
              "id": "KPI-GES-03",
              "name": "Time-to-Live de Convenios Ancla Piloto",
              "formula": "Semanas desde Firma Convenio hasta Disponibilidad Activa en Portal MVP",
              "stage5Candidate": true
            }
          ]
        },
        {
          "category": "Atención al Cliente",
          "description": "Miden fricción percibida de acceso, claridad de la propuesta institucional y NPS.",
          "kpis": [
            {
              "id": "KPI-ATC-01",
              "name": "NPS Diferencial Usuarios vs. No Usuarios",
              "formula": "NPS Estudiantes con >=1 Canje - NPS Estudiantes No Usuarios",
              "stage5Candidate": true
            },
            {
              "id": "KPI-ATC-02",
              "name": "CSAT Específico Post-Canje de Beneficio",
              "formula": "% de Respuestas Positivas (6–7) sobre Facilidad y Utilidad del Beneficio",
              "stage5Candidate": true
            },
            {
              "id": "KPI-ATC-03",
              "name": "Tasa de Reclamos por Fricción de Acceso / Código",
              "formula": "Tickets por Fallo de Validación SSO o Partner / Total Intentos de Canje",
              "stage5Candidate": true
            }
          ]
        },
        {
          "category": "Retención de Clientes",
          "description": "Conectan la intervención I09 con las metas corporativas PDEI 2027–2030.",
          "kpis": [
            {
              "id": "KPI-RET-01",
              "name": "Tasa de Recurrencia Semestral en Beneficios",
              "formula": "Estudiantes con >=2 Usos en Semestre / Total Canjeadores",
              "stage5Candidate": true
            },
            {
              "id": "KPI-RET-02",
              "name": "Delta de Rematrícula Bimestral en Segmento Riesgo",
              "formula": "% Rematrícula Usuarios en Riesgo - % Rematrícula Grupo Control Riesgo",
              "stage5Candidate": true
            },
            {
              "id": "KPI-RET-03",
              "name": "Reducción de Retiros Tempranos Pre-Semana 4 (B1)",
              "formula": "Variación Retiros Tempranos Cohorte Piloto vs. Cohorte Histórica 2025 (~3.000)",
              "stage5Candidate": true
            }
          ]
        }
      ]
    },
    "artefactosTangibles": {
      "deliverableType": "artefactos-tangibles",
      "metadata": {
        "title": "Artefactos Tangibles: Kit Operativo MVP Piloto S1 2027",
        "subtitle": "5 piezas concretas (ART-01 a ART-05) que habilitan la operación inmediata del piloto sin desarrollos de software complejos.",
        "frameworkStage": "ETAPA 4 · DISEÑO DE SOLUCIONES · PASO 7",
        "deliverable": "Artefactos Tangibles v1.0",
        "client": "IPLACEX",
        "horizon": "Kit MVP Piloto S1 2027",
        "date": "Diciembre 2026",
        "owner": "OUTSIDE CO. · Christian Díaz Cabezas & Ricardo Herrera"
      },
      "tangibilizationOverview": {
        "tangibilizationGoal": "Hacer visible, gobernable y accionable el Sistema de Beneficios para los 10.000 estudiantes del piloto, los Tutores Carterizados y el comité Prorrectoría–Outside Co.",
        "fidelityStrategy": "Piezas normativas y digitales livianas (landing SSO responsivo, toolkit operativo y dashboard BI) listas para operar en Fase 0 antes del Piloto S1 2027.",
        "principlesApplied": [
          "DP-02 Trayectoria como columna vertebral",
          "DP-04 MVP ágil con ruta hacia App Mi Iplacex",
          "DP-05 Medición por embudo de activación"
        ]
      },
      "artifacts": [
        {
          "artifactId": "ART-01",
          "name": "Directorio Maestro de Beneficios",
          "artifactType": "Catálogo Digital Estructurado",
          "targetAudience": "Equipo Operativo IPLACEX & Partners",
          "linkedJourneyStage": "Transversal (01–04)",
          "hypothesisTested": "H1 y H4",
          "keyElements": "Especificación técnica y comercial unificada de cada beneficio interno (PAE, tutorías, psicología, empleo), externo B2B2C (salud, telco, software) y financiero."
        },
        {
          "artifactId": "ART-02",
          "name": "Matriz Normativa de Acceso",
          "artifactType": "Documento Oficial de Gobierno",
          "targetAudience": "Prorrectoría, VRE y Asuntos Estudiantiles",
          "linkedJourneyStage": "01 · Ingreso & 02 · Formación",
          "hypothesisTested": "H3 y H4",
          "keyElements": "Formaliza condiciones de elegibilidad (alumno regular, matrícula al día y hitos académicos) y exclusiones explícitas."
        },
        {
          "artifactId": "ART-03",
          "name": "Portal Web MVP Beneficios (Landing SSO)",
          "artifactType": "Interfaz Web Responsiva Autenticada",
          "targetAudience": "10.000 estudiantes cohorte Piloto S1 2027",
          "linkedJourneyStage": "01 · Ingreso, 02 · Formación & 03 · Proceso Final",
          "hypothesisTested": "H1 y H2",
          "keyElements": "Acceso en 1 clic con credenciales Office 365; tarjetas organizadas por etapa de trayectoria y redención digital inmediata sin papel."
        },
        {
          "artifactId": "ART-04",
          "name": "Guía de Acción y Toolkit para Tutores Carterizados",
          "artifactType": "Playbook Operativo / Fichas Ejecutivas",
          "targetAudience": "Equipo de Tutores Carterizados",
          "linkedJourneyStage": "02 · Formación & Contención Riesgo",
          "hypothesisTested": "H2 y H3",
          "keyElements": "Árbol breve de diagnóstico para que el tutor recomiende el beneficio preciso (telemedicina, conectividad, PAE, empleabilidad) según la crisis del alumno."
        },
        {
          "artifactId": "ART-05",
          "name": "Tablero de Control del Embudo I09",
          "artifactType": "Dashboard BI Quincenal (Looker Studio / Power BI)",
          "targetAudience": "Prorrectoría, Vicerrectoría Económica & Outside Co.",
          "linkedJourneyStage": "Measurement Model & Etapa 5",
          "hypothesisTested": "H1, H2, H3 y H4",
          "keyElements": "Seguimiento quincenal de Exposición (>60%), Activación SSO (>40%), Redención (>15%), Recurrencia (>30%), CSAT (>85%) y retención cruzada vs. control."
        }
      ]
    },
    "pilotPlan": {
      "deliverableType": "pilot-plan",
      "metadata": {
        "title": "Pilot Plan: Validación Operativa S1 2027 (16 Semanas)",
        "subtitle": "Experimento controlado sobre 10.000 estudiantes (B1 y 2.° año en Administración, Tecnología y Salud) con revisiones quincenales y gate intermedio en semana 8.",
        "frameworkStage": "ETAPA 4 · DISEÑO DE SOLUCIONES · PASO 8",
        "deliverable": "Pilot Plan v1.0",
        "client": "IPLACEX",
        "horizon": "16 Semanas · S1 2027 (2 primeros bimestres)",
        "date": "Diciembre 2026",
        "owner": "OUTSIDE CO. · Christian Díaz Cabezas & Ricardo Herrera"
      },
      "pilotOverview": {
        "pilotObjective": "Validar con evidencia conductual real en S1 2027 las hipótesis H1–H4 (activación SSO, valor percibido NPS/CSAT, impacto en rematrícula y costo marginal $0) antes de escalar a los +58.000 estudiantes e invertir en desarrollo nativo en App Mi Iplacex.",
        "controlledScope": "Muestra representativa de 10.000 estudiantes (nuevo ingreso B1 y segundo año) distribuidos en 3 escuelas con distinta propensión a la deserción (Administración, Tecnología y Salud), comparados frente a grupo de control equivalente.",
        "leanExecutionLogic": "Ejecución desacoplada vía Portal Web MVP con SSO Office 365 (ART-03), nóminas quincenales desde Banner, Toolkit de Tutores (ART-04) y 3 convenios B2B2C nacionales costo $0.",
        "durationAndPhases": [
          {
            "phaseCode": "FASE 0",
            "phaseName": "Gobernanza, Cierre de 3 Convenios B2B2C & Despliegue MVP",
            "duration": "Previo a S1 2027 (Ene – Feb 2027 · Aprobación VRE & Setup)",
            "focus": "Aprobación de Matriz Normativa (ART-02), firma de 3 convenios marco nacionales (Salud/Farmacia, Telco, Software), configuración SSO Office 365 en ART-03 y capacitación de Tutores.",
            "exitGate": "Portal MVP operativo con SSO validado, 3 partners activos y tablero ART-05 conectado."
          },
          {
            "phaseCode": "FASE 1",
            "phaseName": "Lanzamiento Bimestre 1 & Activación Temprana",
            "duration": "Semanas 1 – 8 (Primer Bimestre S1 2027)",
            "focus": "Campaña de exposición a cohorte de 10.000 alumnos, monitoreo quincenal del embudo (H1 >40% SSO antes de semana 6) y Evaluación Formal Intermedia en Semana 8.",
            "exitGate": "Checkpoint Semana 8: Activación SSO >= 35–40%, cero incidencias críticas de acceso y primera lectura de CSAT."
          },
          {
            "phaseCode": "FASE 2",
            "phaseName": "Bimestre 2, Prescripción Tutoral & Recurrencia",
            "duration": "Semanas 9 – 14 (Segundo Bimestre S1 2027)",
            "focus": "Activación intensiva del Toolkit de Tutores sobre alumnos en desaceleración, empuje de segundo uso (>30% recurrencia) y seguimiento de rematrícula interbimestral.",
            "exitGate": "Lectura comparada de rematrícula en segmento riesgo vs. grupo de control."
          },
          {
            "phaseCode": "FASE 3",
            "phaseName": "Corte de Evidencia & Comité de Decisión (Etapa 5)",
            "duration": "Semanas 15 – 16 (Cierre S1 2027)",
            "focus": "Consolidación de resultados en Validation & Learning Report, aplicación del árbol de decisión (Escalar / Ajustar / Pausar / Abandonar) por componente y hoja de ruta Ola 2.",
            "exitGate": "Veredicto ejecutivo para escalamiento a +58.000 alumnos e integración en App Mi Iplacex en S2 2027."
          }
        ]
      },
      "launchTimeline": {
        "timeUnitLabel": "Quincenas del Piloto S1 2027 (16 Semanas)",
        "totalPeriods": 8,
        "periods": ["S1–2", "S3–4", "S5–6", "S7–8", "S9–10", "S11–12", "S13–14", "S15–16"],
        "tracks": [
          {
            "stageName": "Track 1 · Lanzamiento B1 & Activación SSO",
            "owner": "Prorrectoría & TI",
            "startPeriod": 1,
            "endPeriod": 3,
            "barTone": "lavender",
            "milestones": [
              "Exposición cohorte 10.000 alumnos (Administración, Tecnología, Salud)",
              "Meta H1: >= 40% activación SSO en primeras 6 semanas"
            ]
          },
          {
            "stageName": "Track 2 · Checkpoint Intermedio Semana 8",
            "owner": "Prorrectoría & Outside Co.",
            "startPeriod": 4,
            "endPeriod": 4,
            "barTone": "lime",
            "milestones": [
              "Evaluación formal intermedia de embudo y CSAT post-canje",
              "Ajuste rápido de mensajes y fricciones operativas"
            ]
          },
          {
            "stageName": "Track 3 · Bimestre 2, Tutores & Recurrencia",
            "owner": "Tutores & Asuntos Estudiantiles",
            "startPeriod": 5,
            "endPeriod": 7,
            "barTone": "ink",
            "milestones": [
              "Prescripción activa en llamadas de contención (ART-04)",
              "Medición de recurrencia (>30%) y rematrícula vs. grupo control"
            ]
          },
          {
            "stageName": "Track 4 · Cierre Empírico & Decisión Ola 2",
            "owner": "Directorio / VRE / Outside Co.",
            "startPeriod": 8,
            "endPeriod": 8,
            "barTone": "lime",
            "milestones": [
              "Criterio salida: Redención >12% y NPS usuarios >60",
              "Aprobación de escalamiento S2 2027 a 58.000 alumnos en App Mi Iplacex"
            ]
          }
        ]
      },
      "decisionMatrix": {
        "operationalGuardrails": "Gasto neto de subsidio directo en alianzas externas igual a $0 CLP durante todo el piloto; cualquier anomalía de servicio en un partner B2B2C se suspende en <72h sin afectar el resto del portal.",
        "exitScenarios": [
          {
            "decision": "ESCALAR (Ola 2 a 58.000 estudiantes + App Mi Iplacex)",
            "condition": "Tasa de redención efectiva > 12% y NPS de usuarios > 60 puntos (idealmente con >= +3 pp continuidad en riesgo)."
          },
          {
            "decision": "AJUSTAR (Rediseñar flujo o comunicación del componente)",
            "condition": "Uso entre 5% y 12% o alto valor percibido pero con fricción operativa detectada en canje/SSO."
          },
          {
            "decision": "PAUSAR (Congelar por un semestre)",
            "condition": "Uso entre 5% y 12% sin problema operativo evidente hasta estabilizar demanda o reemplazar categoría."
          },
          {
            "decision": "ABANDONAR (Eliminar beneficio y terminar convenio)",
            "condition": "Uso efectivo < 5% o NPS del componente < 40 puntos al cierre de la semana 16."
          }
        ]
      }
    },
    "solutionDesignBlueprint": {
      "deliverableType": "solution-design-blueprint",
      "metadata": {
        "title": "Solution Design Blueprint: Sistema de Beneficios IPLACEX (I09)",
        "subtitle": "Plano maestro integrador de Etapa 4: estrategia, mecanismo, arquitectura de valor, experiencia, capacidades, medición y piloto S1 2027.",
        "frameworkStage": "ETAPA 4 · DISEÑO DE SOLUCIONES · BLUEPRINT MAESTRO",
        "deliverable": "Solution Design Blueprint v1.0",
        "client": "IPLACEX",
        "horizon": "Ola 1 (Piloto S1 2027) → Ola 3 (PDEI 2027–2030)",
        "date": "Diciembre 2026",
        "owner": "OUTSIDE CO. · Christian Díaz Cabezas & Ricardo Herrera"
      },
      "blueprintSummary": {
        "solutionThesis": "Articular activos propios dispersos (PAE, tutorías, apoyo psicosocial, empleo), 3 alianzas B2B2C nacionales costo $0 (salud/farmacia, conectividad, software) y micro-credenciales de empleabilidad sobre el Modelo de Progresión Estudiantil, con acceso SSO en 1 clic y prescripción de Tutores Carterizados.",
        "coreMechanism": "Progreso Académico + Alivio Cotidiano = Vínculo Continuo (Ecosistema Trayectorial SSO + Tutores).",
        "appliedPrinciples": [
          "DP-01 Fricción primero, catálogo después",
          "DP-02 Trayectoria como columna vertebral",
          "DP-03 Sostenibilidad y tres fuentes de valor",
          "DP-04 MVP ágil con ruta hacia App Mi Iplacex",
          "DP-05 Medición por embudo y comportamiento real"
        ],
        "valueExchangeSnapshot": "Estudiantes reciben alivio real en presupuesto familiar y soporte académico en las 16 regiones ↔ Partners acceden a +58.000 adultos verificados sin subsidio de IPLACEX ↔ IPLACEX y VRE capturan mayor retención (meta 76,0%), NPS (>=60) y menor incobrabilidad.",
        "pilotLaunchScope": "16 semanas en S1 2027 sobre 10.000 estudiantes (B1 y 2.° año en Administración, Tecnología y Salud) vía landing web SSO desacoplado, con gate intermedio en semana 8 y salida por redención >12% y NPS >60."
      }
    }
  },
  "stage_5_validation": {
    "validationLearningReport": {
      "deliverableType": "validation-learning-report",
      "metadata": {
        "title": "Validation & Learning Report: Hoja de Ruta Definitiva & Validación I09",
        "subtitle": "Veredicto de avance inmediato con línea base definitiva (sin bloqueo por Focus Group cliente), matriz de evaluación de hipótesis y reglas de decisión S1 2027.",
        "frameworkStage": "ETAPA 5 · VALIDACIÓN Y APRENDIZAJE",
        "deliverable": "Validation & Learning Report v1.0",
        "client": "IPLACEX",
        "horizon": "Línea Base Definitiva Dic 2026 → Validación En Vivo S1 2027",
        "date": "Diciembre 2026",
        "owner": "OUTSIDE CO. · Christian Díaz Cabezas & Ricardo Herrera"
      },
      "validationOverview": {
        "pilotContext": "Cierre de diseño estratégico con evidencia institucional consolidada (SIES 2024–2025, Estudio Lado Humano Abril 2026, PDEI 2027–2030, Benchmark Digital-First y marco financiero VRE) listo para ejecución directa del Piloto S1 2027 (16 semanas, 10.000 estudiantes).",
        "overallVerdict": "APROBAR Y EJECUTAR ESCENARIO B (PILOTO S1 2027) SIN ESPERAR FOCUS GROUP DEL 20-DIC",
        "executiveSynthesis": "La información cuantitativa y conductual ya disponible es suficiente y definitiva para avanzar a implementación. Dado que el Focus Group del 20 de diciembre fue diseñado por el cliente (fuera del control metodológico de Outside Co.), sus resultados presentan alto riesgo de sesgo de opinión declarada y no deben frenar el cierre de convenios ni el montaje del Portal MVP. La validación empírica real de H1–H3 ocurrirá directamente en producción controlada durante S1 2027 midiendo uso efectivo, CSAT y rematrícula."
      },
      "hypothesesResults": [
        {
          "hypothesisId": "H1",
          "statement": "Activación >= 40% en Portal MVP Beneficios vía SSO Office 365 durante las primeras 6 semanas del S1 2027.",
          "expectedThreshold": ">= 40% de cohorte expuesta (10.000 estudiantes) y > 60% apertura",
          "observedEvidence": "Validado diseño técnico sin fricción (SSO Office 365 desacoplado de App nativa); listo para medición quincenal en vivo desde Semana 1 de S1 2027.",
          "status": "Lista para Validación En Vivo (S1 2027)",
          "interpretation": "El uso efectivo en portal SSO reemplaza la necesidad de encuestas previas para medir interés real de los estudiantes."
        },
        {
          "hypothesisId": "H2",
          "statement": "Usuarios que canjean al menos un beneficio alcanzan NPS/CSAT >= +10 puntos sobre no usuarios y NPS usuarios > 60.",
          "expectedThreshold": "Delta >= +10 pts · NPS > 60 · CSAT > 85%",
          "observedEvidence": "Línea base institucional fijada en NPS 58 (PDEI 2027–2030); mecanismo de captura CSAT post-canje diseñado en Portal MVP.",
          "status": "Lista para Validación En Vivo (S1 2027)",
          "interpretation": "Se medirá sobre uso real consumado (post-canje) en lugar de intención hipotética declarada en Focus Group."
        },
        {
          "hypothesisId": "H3",
          "statement": "Segmento en riesgo que activa un beneficio mejora su rematrícula bimestral en >= +3.0 pp frente al grupo de control.",
          "expectedThreshold": ">= +3.0 pp sobre grupo de control equivalente",
          "observedEvidence": "Respaldo histórico sólido: brecha SIES de +16,5 pp entre alumnos con beneficio (82,6%) vs. sin beneficio (66,1%) y factor protector del Tutor (Estudio Lado Humano).",
          "status": "Respaldada por Línea Base · Medición En Vivo S1 2027",
          "interpretation": "Evaluación causal definitiva en Semanas 8 y 16 mediante cruce de registros Banner entre cohorte usuaria y control."
        },
        {
          "hypothesisId": "H4",
          "statement": "Costo marginal directo de alianzas externas igual a $0 CLP mediante modelo corporativo B2B2C.",
          "expectedThreshold": "$0 CLP subsidio directo en convenios externos",
          "observedEvidence": "Validado estructuralmente en diseño contractual y portafolio P1: volumen +58.000 alumnos permite acuerdos costo cero en salud, telco y software sin tocar caja.",
          "status": "Validada por Arquitectura",
          "interpretation": "Protege el visto bueno de Vicerrectoría Económica y despeja el camino para negociar los 3 partners ancla en enero–febrero 2027."
        }
      ],
      "learnings": {
        "whatWorked": [
          "Integración de evidencia dura preexistente (SIES + Estudio Lado Humano + PDEI) permitiendo cerrar diseño completo sin parálisis por análisis.",
          "Fórmula multicriterio de 5 dimensiones (score 1.00–1.65 en P1) que blindó el portafolio frente a sesgos presenciales en RM o rebajas universales.",
          "Desacoplamiento tecnológico vía Portal Web MVP con SSO Office 365 para asegurar lanzamiento puntual en S1 2027."
        ],
        "whatDidNotWork": [
          "Depender de un Focus Group diseñado externamente por el cliente (20 de diciembre) como compuerta de decisión: alto riesgo de sesgo declarativo y baja fiabilidad para priorizar beneficios.",
          "Mantener servicios internos propios (PAE, psicología, tutorías, empleo) fragmentados sin una narrativa única de derechos de trayectoria."
        ],
        "reusablePatternsForLibrary": [
          "Confirmado principio 'Los comportamientos explican los resultados': en iniciativas masivas, un piloto MVP instrumentado en 6 semanas entrega evidencia superior a cualquier focus group no controlado.",
          "Validado patrón de separación tajante entre alivio funcional nacional (Salud/Telco/Software) y trampas de descuentos locales en la capital."
        ]
      },
      "recommendationAndNextSteps": {
        "decision": "Dar por definitiva la arquitectura del Escenario B y ejecutar directamente la hoja de ruta de habilitación del Piloto S1 2027 sin esperar los resultados del Focus Group del 20 de diciembre. Utilizar el Focus únicamente como referencia secundaria no bloqueante en caso de mostrar señales operativas claras.",
        "nextStepsRoadmap": [
          "Diciembre 2026 (Inmediato): Sancionar Matriz Normativa de Acceso (ART-02) y Directorio P1 (ART-01) con Prorrectoría y Vicerrectoría Económica (hito Directorio 16-dic).",
          "Enero – Febrero 2027 (Fase 0): Cerrar 3 convenios B2B2C nacionales costo $0 (Telemedicina/Farmacia, Conectividad, Software) y desplegar Portal MVP SSO (ART-03) + Dashboard BI (ART-05).",
          "Marzo 2027 (Semanas 1–8 Piloto): Lanzar S1 2027 sobre 10.000 estudiantes (Administración, Tecnología, Salud), capacitar Tutores (ART-04) y ejecutar Checkpoint Semana 8.",
          "Junio 2027 (Semanas 15–16 Piloto): Aplicar reglas de decisión por componente (Escalar >12% uso y NPS >60; Ajustar / Pausar; Abandonar <5% uso o NPS <40) para despliegue a +58.000 alumnos en App Mi Iplacex."
        ]
      }
    },
    "learningLibrary": {
      "deliverableType": "learning-library",
      "metadata": {
        "title": "Learning Library: Aprendizajes Consolidados IPLACEX (I09)",
        "subtitle": "Sistematización de aprendizajes metodológicos, conductuales y económicos listos para nutrir la Knowledge Base de IPLACEX y Outside Co.",
        "frameworkStage": "ETAPA 5 · VALIDACIÓN Y APRENDIZAJE · KNOWLEDGE ASSET",
        "deliverable": "Learning Library v1.0",
        "client": "IPLACEX / Outside Co. Knowledge Base",
        "horizon": "Acumulativo · PDEI 2027–2030",
        "date": "Diciembre 2026",
        "owner": "OUTSIDE CO. · Christian Díaz Cabezas & Ricardo Herrera"
      },
      "libraryThesis": {
        "coreRule": "Un aprendizaje solo existe cuando una conclusión respaldada por evidencia modifica o refuerza una decisión concreta de diseño, inversión u operación. En IPLACEX, la evidencia dura institucional y los KPIs del embudo S1 2027 mandan sobre la opinión declarada.",
        "promotedToPatternLibraryCount": 5
      },
      "learningCategories": [
        {
          "categoryId": "CAT-APR-01",
          "categoryName": "01 · Comportamiento Real vs. Fuentes Declarativas (Riesgo Focus Group)",
          "experienceOrigin": "Principio Outside + Caso IPLACEX (Focus Group 20-dic diseñado por el cliente)",
          "guidingInsight": "Los instrumentos cualitativos no diseñados bajo hipótesis conductuales suelen capturar deseabilidad social o peticiones genéricas; nunca deben bloquear decisiones de diseño cuando existe evidencia cuantitativa y un piloto MVP instrumentado.",
          "candidateKpisUsed": [
            "KPI-COM-01 (Activación SSO)",
            "KPI-COM-02 (Redención Efectiva)",
            "KPI-RET-02 (Delta Rematrícula)"
          ],
          "validatedLearnings": [
            {
              "learningId": "LRN-IP-01",
              "title": "Avanzar con línea base definitiva sin esperar Focus Group externo evita parálisis y protege ventana de Piloto S1 2027",
              "evidence": "Evidencia SIES (52.137 alumnos, brecha 16,5 pp) y Estudio Lado Humano definen con claridad los dolores reales de tiempo, liquidez ($30k–$50k CLP) y aislamiento B1.",
              "decisionModified": "Considerar definitivo el portafolio P1 (Escenario B) y trasladar toda validación empírica vinculante al comportamiento medido en el Piloto S1 2027.",
              "status": "Validado y Aplicado"
            }
          ]
        },
        {
          "categoryId": "CAT-APR-02",
          "categoryName": "02 · Equidad Territorial y Contexto 100% Online",
          "experienceOrigin": "Diagnóstico SIES 2025 + Benchmark Digital-First (WGU / SNHU / TOTUM)",
          "guidingInsight": "En instituciones con >95% modalidad a distancia y >60% de estudiantes fuera de la capital, cualquier beneficio atado a presencialidad en Santiago destruye confianza y equidad.",
          "candidateKpisUsed": [
            "KPI-COM-03 (Índice Equidad Territorial)",
            "KPI-ATC-01 (NPS Diferencial)"
          ],
          "validatedLearnings": [
            {
              "learningId": "LRN-IP-02",
              "title": "El filtro ADN (Alcance a Distancia / Cobertura Nacional) elimina inmediatamente el 100% de catálogos recreativos centralizados",
              "evidence": "Puntuación de priorización 3.45 (P3 Descartar) frente a 1.35–1.55 de telemedicina, farmacias nacionales y conectividad digital.",
              "decisionModified": "Exigir cobertura verificable en las 16 regiones (incluyendo 11,3% Pueblos Originarios y 1,2% discapacidad) como condición contractual de todo partner.",
              "status": "Promovido a Design Principles (DP-01)"
            }
          ]
        },
        {
          "categoryId": "CAT-APR-03",
          "categoryName": "03 · Adopción, Fricción de Acceso y Desacoplamiento TI",
          "experienceOrigin": "Experiencia Outside en ecosistemas masivos y evaluación TI IPLACEX",
          "guidingInsight": "Esperar integraciones profundas en apps nativas o sistemas core retrasa la captura de valor; un landing responsivo con SSO institucional permite validar demanda real en semanas.",
          "candidateKpisUsed": [
            "KPI-COM-01 (Activación SSO)",
            "KPI-ATC-03 (Reclamos Fricción Acceso)",
            "KPI-GES-03 (Time-to-Live Convenios)"
          ],
          "validatedLearnings": [
            {
              "learningId": "LRN-IP-03",
              "title": "Desacoplar el Piloto S1 2027 de App Mi Iplacex vía SSO Office 365 reduce a cero el riesgo de atraso por roadmap de TI",
              "evidence": "Permite lanzar en marzo 2027 sobre 10.000 alumnos sin tocar el core Banner ni esperar sprint de desarrollo móvil.",
              "decisionModified": "Postergar integración nativa en App Mi Iplacex y tiers complejos (P2) hacia Ola 2 (S2 2027) tras superar umbral >12% redención.",
              "status": "Promovido a Pattern Library (PAT-05)"
            }
          ]
        },
        {
          "categoryId": "CAT-APR-04",
          "categoryName": "04 · Economía Unitaria y Costo Marginal Cero (B2B2C)",
          "experienceOrigin": "Gobernanza Vicerrectoría Económica & Benchmarks TOTUM/UNiDAYS",
          "guidingInsight": "En comunidades de +50.000 estudiantes, el subsidio directo erosiona la caja institucional, mientras el volumen autenticado atrae partners dispuestos a financiar beneficios a costo $0.",
          "candidateKpisUsed": [
            "KPI-FIN-01 (Costo Marginal Directo)",
            "KPI-FIN-02 (Costo Evitado Deserción)"
          ],
          "validatedLearnings": [
            {
              "learningId": "LRN-IP-04",
              "title": "Separar alianzas B2B2C ($0 subsidio) de beneficios financieros de arancel destraba aprobación de Vicerrectoría Económica",
              "evidence": "Rebajas universales obtienen score 2.65 (P3 Descartar) por CIM=5; empaquetamiento interno + B2B2C alcanzan scores 1.00–1.55.",
              "decisionModified": "Operar Piloto S1 2027 con $0 subsidio externo y condicionar futuros incentivos arancelarios P2 a cálculo actuarial de retención.",
              "status": "Promovido a Design Principles (DP-03)"
            }
          ]
        },
        {
          "categoryId": "CAT-APR-05",
          "categoryName": "05 · Factor Humano Protector y Progresión Temprana",
          "experienceOrigin": "Estudio Lado Humano (abril 2026) + Modelo de Progresión IPLACEX",
          "guidingInsight": "En entornos 100% asincrónicos donde ~3.000 alumnos desertan antes de iniciar clases y >40% al 5° bimestre, los beneficios digitales deben ir acoplados a la prescripción humana del Tutor Carterizado.",
          "candidateKpisUsed": [
            "KPI-GES-01 (Cobertura Prescripción Tutores)",
            "KPI-RET-03 (Reducción Retiros Tempranos B1)"
          ],
          "validatedLearnings": [
            {
              "learningId": "LRN-IP-05",
              "title": "Empaquetar activos propios invisibles (PAE/Tutorías) y entregarlos vía Tutor Carterizado multiplica impacto desde B1",
              "evidence": "Visibilización de servicios internos alcanzó puntuación perfecta 1.00 en la matriz multicriterio de Etapa 3.",
              "decisionModified": "Crear ART-04 (Toolkit de Tutores) como pieza obligatoria del piloto para convertir al tutor en puente hacia salud, conectividad y apoyo académico.",
              "status": "Promovido a Pattern Library (PAT-04)"
            }
          ]
        }
      ]
    }
  }
};
