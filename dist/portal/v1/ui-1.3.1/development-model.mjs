// Baseline from Houston workbook. Document evidence and tasks have distinct lifecycles.
export const phases=["Compra del Terreno (Adquisición)","Financiación con el Banco / Lender","Pre-construcción y Servicios (Houston)","Diseño y Preparación de Planos","Trámite y Aprobación de Permisos","Ejecución de Obra e Inspecciones","Cierre de Obra y Ocupación"]
export const catalog=[
 {
  "n": 1,
  "phase": 1,
  "name": "Contrato de Compraventa (Purchase & Sale Agreement)",
  "agency": "Vendedor / Bróker / TREC",
  "role": "Comprador / Abogado",
  "scope": "Todos",
  "detail": "Acuerdo firmado con precio, plazos de inspección (option period), contingencias de financiamiento y asignaciones si existen.",
  "first": 1,
  "last": 1,
  "firm": "northreach",
  "stage": 3,
  "shared": false,
  "perHouse": false,
  "deps": []
 },
 {
  "n": 2,
  "phase": 1,
  "name": "Comprobante de Depósito Inicial (Evidence of Initial Deposit / Earnest Money)",
  "agency": "Title Company / Escrow",
  "role": "Comprador",
  "scope": "Todos",
  "detail": "Recibo del depósito en garantía (earnest money) entregado a la compañía de título; requerido también por el banco.",
  "first": 1,
  "last": 1,
  "firm": "northreach",
  "stage": 5,
  "shared": false,
  "perHouse": false,
  "deps": [
   1
  ]
 },
 {
  "n": 3,
  "phase": 1,
  "name": "Documentos de la Entidad Compradora (LLC / Corp)",
  "agency": "Secretary of State / IRS",
  "role": "Comprador / Abogado",
  "scope": "Inversión / Desarrollo",
  "detail": "Articles of Organization/Incorporation, Operating Agreement/Bylaws, Certificate of Good Standing (COGS) y documento oficial del IRS con el EIN (SS-4, Form 4168C o LTR 147C; no W-9 para trámites de agua).",
  "first": 1,
  "last": 1,
  "firm": "northreach",
  "stage": 4,
  "shared": true,
  "perHouse": false,
  "deps": []
 },
 {
  "n": 4,
  "phase": 1,
  "name": "Compromiso de Título y Seguro de Título (Title Commitment & Owner's Title Policy)",
  "agency": "Title Company",
  "role": "Title Company / Abogado",
  "scope": "Todos",
  "detail": "Verifica cadena de propiedad limpia, gravámenes (liens), servidumbres (easements) y restricciones vigentes sobre el terreno.",
  "first": 1,
  "last": 1,
  "firm": "northreach",
  "stage": 4,
  "shared": false,
  "perHouse": false,
  "deps": [
   1
  ]
 },
 {
  "n": 5,
  "phase": 1,
  "name": "Certificado de Impuestos y Cuenta HCAD (Tax Certificate & HCAD Tax ID)",
  "agency": "Harris County Appraisal District (HCAD) / Tax Office",
  "role": "Title Company / Propietario",
  "scope": "Todos",
  "detail": "Confirma que los impuestos prediales estén al corriente y obtiene el número de cuenta individual (Tax ID HCAD) de cada lote o replat.",
  "first": 1,
  "last": 1,
  "firm": "northreach",
  "stage": 4,
  "shared": false,
  "perHouse": false,
  "deps": []
 },
 {
  "n": 6,
  "phase": 1,
  "name": "Levantamiento Topográfico y de Linderos (Boundary & Topographic Survey)",
  "agency": "Agrimensor Licenciado (RPLS)",
  "role": "Comprador / Topógrafo",
  "scope": "Obra Nueva / Ampliación",
  "detail": "Plano oficial con linderos, servidumbres, elevaciones, árboles y afectaciones; requerido para el cierre de título y el diseño.",
  "first": 1,
  "last": 1,
  "firm": "northreach",
  "stage": 4,
  "shared": true,
  "perHouse": false,
  "deps": []
 },
 {
  "n": 7,
  "phase": 1,
  "name": "Verificación de Límites Municipales y Restricciones (Deed Restrictions / HOA)",
  "agency": "City of Houston Planning / Condado de Harris",
  "role": "Comprador / Arquitecto",
  "scope": "Todos",
  "detail": "Confirmar que el predio está dentro de los límites de la Ciudad de Houston y revisar restricciones privadas de escritura, estacionamiento (Cap. 26) o Common Area Agreements.",
  "first": 1,
  "last": 1,
  "firm": "northreach",
  "stage": 4,
  "shared": false,
  "perHouse": false,
  "deps": []
 },
 {
  "n": 8,
  "phase": 1,
  "name": "Determinación de Zona de Inundación (Floodplain / Elevation Certificate)",
  "agency": "Houston Public Works / FEMA / HCFCD",
  "role": "Ingeniero Civil / Topógrafo",
  "scope": "Todos",
  "detail": "Verificar si el predio está en zona inundable (SFHA) y definir requisitos de elevación mínima de piso terminado antes de cerrar compra.",
  "first": 1,
  "last": 1,
  "firm": "northreach",
  "stage": 4,
  "shared": true,
  "perHouse": false,
  "deps": []
 },
 {
  "n": 9,
  "phase": 1,
  "name": "Estudio Ambiental Fase I / Estudio de Asbesto (Phase I ESA / Asbestos Survey)",
  "agency": "Consultor Ambiental / Inspector DSHS",
  "role": "Comprador / Consultor",
  "scope": "Comercial / Demolición",
  "detail": "Evaluación de pasivos ambientales del suelo (para terrenos comerciales) o estudio estatal de asbesto si hay estructuras a demoler o remodelar.",
  "first": 1,
  "last": 1,
  "firm": "northreach",
  "stage": 4,
  "shared": false,
  "perHouse": false,
  "deps": []
 },
 {
  "n": 10,
  "phase": 1,
  "name": "Escritura Registrada y Estado de Cierre (Recorded Warranty Deed & Settlement Statement)",
  "agency": "Harris County Clerk / Title Company",
  "role": "Title Company / Comprador",
  "scope": "Todos",
  "detail": "Warranty Deed registrado a nombre del propietario actual (requisito obligatorio para servicios de la ciudad; no se acepta Deed of Trust) y cierre financiero (HUD-1 / Closing Statement).",
  "first": 2,
  "last": 2,
  "firm": "northreach",
  "stage": 6,
  "shared": true,
  "perHouse": false,
  "deps": [
   2,
   3,
   4,
   5,
   6,
   7,
   8,
   9
  ]
 },
 {
  "n": 11,
  "phase": 2,
  "name": "Solicitud de Préstamo y Autorizaciones (Loan Application)",
  "agency": "Banco / Private Lender",
  "role": "Prestatario / Garantes",
  "scope": "Todos",
  "detail": "Formulario completo con datos del proyecto, valuación estimada, cuestionario de propiedad, declaración de propósito comercial (Business Purpose Affidavit) y autorización de buró de crédito.",
  "first": 1,
  "last": 1,
  "firm": "northreach",
  "stage": 7,
  "shared": false,
  "perHouse": false,
  "deps": []
 },
 {
  "n": 12,
  "phase": 2,
  "name": "Identificación Oficial y Estatus Migratorio (ID / Visa)",
  "agency": "Banco / Private Lender",
  "role": "Garantes / Socios",
  "scope": "Todos",
  "detail": "Identificación oficial vigente (pasaporte o licencia) y copia de visa vigente en caso de ser inversionista extranjero (Foreign National).",
  "first": 2,
  "last": 2,
  "firm": "northreach",
  "stage": 7,
  "shared": false,
  "perHouse": false,
  "deps": []
 },
 {
  "n": 13,
  "phase": 2,
  "name": "Hoja de Términos Firmada (Signed Term Sheet / LOI)",
  "agency": "Banco / Private Lender",
  "role": "Prestatario",
  "scope": "Todos",
  "detail": "Carta de intención o Term Sheet aceptada con monto del préstamo, tasa, plazo, LTV/LTC y condiciones de desembolso.",
  "first": 1,
  "last": 2,
  "firm": "northreach",
  "stage": 7,
  "shared": false,
  "perHouse": false,
  "deps": [
   11
  ]
 },
 {
  "n": 14,
  "phase": 2,
  "name": "Estados de Cuenta Bancarios y Prueba de Liquidez (Latest Bank Statements)",
  "agency": "Banco / Private Lender",
  "role": "Prestatario / Garantes",
  "scope": "Todos",
  "detail": "Últimos estados de cuenta bancarios para comprobar fondos líquidos (liquid assets), reservas de intereses y origen del depósito inicial.",
  "first": 1,
  "last": 2,
  "firm": "northreach",
  "stage": 7,
  "shared": false,
  "perHouse": false,
  "deps": []
 },
 {
  "n": 15,
  "phase": 2,
  "name": "Paquete Corporativo de la Entidad Prestataria (Entity Documents)",
  "agency": "Banco / Private Lender",
  "role": "Prestatario / Abogado",
  "scope": "Inversión / Desarrollo",
  "detail": "Articles of Organization/Incorporation, carta EIN del IRS, Certificate of Good Standing (COGS) y Operating Agreement o Bylaws.",
  "first": 1,
  "last": 2,
  "firm": "northreach",
  "stage": 7,
  "shared": false,
  "perHouse": false,
  "deps": [
   3
  ]
 },
 {
  "n": 16,
  "phase": 2,
  "name": "Historial de Proyectos y Portafolio Actual (RE Track Record & REO Schedule)",
  "agency": "Banco / Private Lender",
  "role": "Garantes",
  "scope": "Construcción / Fix & Flip",
  "detail": "Listado de propiedades vendidas o construidas en los últimos 3 años (Track Record) y listado de propiedades actualmente en propiedad (REO Schedule).",
  "first": 1,
  "last": 2,
  "firm": "northreach",
  "stage": 7,
  "shared": false,
  "perHouse": false,
  "deps": []
 },
 {
  "n": 17,
  "phase": 2,
  "name": "Presupuesto de Construcción y Calendario de Ministraciones (Budget & Draw Schedule)",
  "agency": "Banco / Private Lender",
  "role": "Prestatario / Contratista General",
  "scope": "Construcción / Fix & Flip",
  "detail": "Desglose detallado de costos por partida (hard y soft costs) y calendario de desembolsos (draws) contra avance de obra.",
  "first": 2,
  "last": 3,
  "firm": "amplify",
  "stage": 2,
  "shared": true,
  "perHouse": false,
  "deps": [
   6
  ]
 },
 {
  "n": 18,
  "phase": 2,
  "name": "Contrato con Contratista General y Licencias (GC Contract, License & Info)",
  "agency": "Banco / Private Lender",
  "role": "Contratista General / Prestatario",
  "scope": "Construcción",
  "detail": "Contrato firmado entre el Contratista General (GC) y el prestatario, perfil/experiencia del GC, licencias aplicables y certificados de seguro.",
  "first": 3,
  "last": 4,
  "firm": "amplify",
  "stage": 3,
  "shared": true,
  "perHouse": false,
  "deps": [
   17
  ]
 },
 {
  "n": 19,
  "phase": 2,
  "name": "Avalúo As-Is y Valor Terminado / ARV (Appraisal Report)",
  "agency": "Valuador Certificado (ordenado por el banco)",
  "role": "Banco / Private Lender",
  "scope": "Todos",
  "detail": "Valuación independiente del terreno/propiedad actual (As-Is) y del valor proyectado al concluir la obra (As-Completed / ARV).",
  "first": 2,
  "last": 3,
  "firm": "northreach",
  "stage": 7,
  "shared": false,
  "perHouse": false,
  "deps": [
   17
  ]
 },
 {
  "n": 20,
  "phase": 2,
  "name": "Seguro con Cláusula de Acreedor Hipotecario (Insurance with Mortgagee Clause)",
  "agency": "Aseguradora",
  "role": "Prestatario / Bróker de Seguros",
  "scope": "Todos",
  "detail": "Póliza de Builder's Risk y Responsabilidad Civil (General Liability) nombrando al banco/lender en la Mortgagee Clause (ISAOA/ATIMA).",
  "first": 2,
  "last": 3,
  "firm": "northreach",
  "stage": 7,
  "shared": false,
  "perHouse": false,
  "deps": []
 },
 {
  "n": 21,
  "phase": 2,
  "name": "Planos, Permisos y Cuestionario de Condominio (Plans, Permits & Condo Questionnaire)",
  "agency": "Banco / Private Lender",
  "role": "Arquitecto / Prestatario",
  "scope": "Construcción / Condominio",
  "detail": "Juego de planos constructivos, permisos aprobados por Houston (para liberación de fondos de obra) y cuestionario de condominio solo si aplica.",
  "first": 2,
  "last": 4,
  "firm": "northreach",
  "stage": 7,
  "shared": true,
  "perHouse": false,
  "deps": [
   42
  ]
 },
 {
  "n": 22,
  "phase": 2,
  "name": "Documentos de Cierre del Crédito (Loan Closing Docs & Lender's Title Policy)",
  "agency": "Title Company / Abogado del Banco",
  "role": "Banco / Prestatario",
  "scope": "Todos",
  "detail": "Pagaré (Promissory Note), hipoteca/fideicomiso (Deed of Trust), garantía personal (Personal Guaranty) y póliza de título a favor del acreedor.",
  "first": 2,
  "last": 5,
  "firm": "northreach",
  "stage": 7,
  "shared": true,
  "perHouse": false,
  "deps": [
   10,
   11,
   12,
   13,
   14,
   15,
   16,
   17,
   18,
   19,
   20,
   21
  ]
 },
 {
  "n": 23,
  "phase": 3,
  "name": "Estudio Geotécnico / Mecánica de Suelos (Geotechnical Report)",
  "agency": "Laboratorio Geotécnico",
  "role": "Ingeniero Geotécnico",
  "scope": "Obra Nueva / Ampliación",
  "detail": "Recomendaciones de cimentación, capacidad de carga y compactación de suelo requeridas para el diseño estructural.",
  "first": 2,
  "last": 2,
  "firm": "amplify",
  "stage": 2,
  "shared": false,
  "perHouse": false,
  "deps": [
   6
  ]
 },
 {
  "n": 24,
  "phase": 3,
  "name": "Plano de Lotificación / Replat y Acuerdo de Áreas Comunes",
  "agency": "Houston Planning Commission",
  "role": "Ingeniero Civil / Propietario",
  "scope": "Obra Nueva / Subdivisión",
  "detail": "Copia del subdivision plat o replat registrado y Common Area Agreement (si hay driveways o áreas compartidas).",
  "first": 2,
  "last": 3,
  "firm": "amplify",
  "stage": 2,
  "shared": false,
  "perHouse": false,
  "deps": [
   6
  ]
 },
 {
  "n": 25,
  "phase": 3,
  "name": "Reserva de Capacidad de Agua y Drenaje (Carta WCR)",
  "agency": "Houston Public Works (iPermits)",
  "role": "Ingeniero Civil / Gestor",
  "scope": "Obra Nueva / Comercial",
  "detail": "Carta Wastewater Capacity Reservation (WCR) del desarrollo que confirma disponibilidad de servicios municipales.",
  "first": 2,
  "last": 3,
  "firm": "amplify",
  "stage": 2,
  "shared": true,
  "perHouse": false,
  "deps": [
   24
  ]
 },
 {
  "n": 26,
  "phase": 3,
  "name": "Recibo de Pago de Impact Fees (Agua y Wastewater)",
  "agency": "Houston Public Works",
  "role": "Propietario / Gestor",
  "scope": "Obra Nueva",
  "detail": "Comprobante de pago de Impact Fees de agua y wastewater previo a solicitar el medidor (distinto al cargo de drenaje del permiso de construcción).",
  "first": 4,
  "last": 5,
  "firm": "amplify",
  "stage": 2,
  "shared": false,
  "perHouse": false,
  "deps": [
   25
  ]
 },
 {
  "n": 27,
  "phase": 3,
  "name": "Solicitud de Medidor de Agua y Drenaje (Small Water Meter Application)",
  "agency": "houstonwaterbills.houstontx.gov (Taps & Meters)",
  "role": "Gestor / Propietario / Plomero",
  "scope": "Obra Nueva (por unidad)",
  "detail": "Una solicitud en línea por unidad con: número de proyecto COH, Tax ID HCAD, carta WCR, recibo de impact fees, Warranty Deed registrado, EIN oficial del IRS (SS-4, 4168C o LTR 147C) y plomero en lista aprobada de la Ciudad. Genera número WNS (vigencia 180 días) y factura del meter.",
  "first": 5,
  "last": 6,
  "firm": "amplify",
  "stage": 2,
  "shared": false,
  "perHouse": true,
  "deps": [
   26
  ]
 },
 {
  "n": 28,
  "phase": 3,
  "name": "Servidumbre de Medidor / Solicitud de Sewer Tap Nuevo (si aplica)",
  "agency": "Houston Public Works (IDSsewers@houstontx.gov)",
  "role": "Gestor / Contratista Plomería",
  "scope": "Obra Nueva (condicional)",
  "detail": "Servidumbre (easement) de 5'x5' si el medidor queda en área común o driveway compartido sin cobertura en el plat/Common Area Agreement, o solicitud de sewer tap nuevo si falta salida de servicio.",
  "first": 5,
  "last": 6,
  "firm": "amplify",
  "stage": 2,
  "shared": false,
  "perHouse": true,
  "deps": [
   25
  ]
 },
 {
  "n": 29,
  "phase": 4,
  "name": "Lista de Prerrequisitos (Prerequisites Checklist)",
  "agency": "Houston Permitting Center",
  "role": "Arquitecto / Gestor",
  "scope": "Todos",
  "detail": "Formulario oficial (Comercial o Residencial, ej. CE-1301) que valida que el paquete esté completo antes de iniciar revisión.",
  "first": 3,
  "last": 4,
  "firm": "amplify",
  "stage": 2,
  "shared": false,
  "perHouse": false,
  "deps": []
 },
 {
  "n": 30,
  "phase": 4,
  "name": "Planos Arquitectónicos Sellados (Architectural Plans)",
  "agency": "Texas Licensed Architect",
  "role": "Arquitecto",
  "scope": "Todos",
  "detail": "Plantas, elevaciones, cortes, análisis de código (IBC/IRC) y seguridad de vida. No se aceptan planos marcados como Preliminares.",
  "first": 2,
  "last": 4,
  "firm": "amplify",
  "stage": 2,
  "shared": true,
  "perHouse": false,
  "deps": [
   6
  ]
 },
 {
  "n": 31,
  "phase": 4,
  "name": "Plano de Sitio (Site Plan)",
  "agency": "Houston Permitting Center",
  "role": "Arquitecto / Ingeniero Civil",
  "scope": "Todos",
  "detail": "Ubicación en el lote, retiros (setbacks), estacionamiento, accesibilidad, carriles de bomberos y manejo de drenaje.",
  "first": 2,
  "last": 3,
  "firm": "amplify",
  "stage": 2,
  "shared": false,
  "perHouse": false,
  "deps": [
   6,
   23
  ]
 },
 {
  "n": 32,
  "phase": 4,
  "name": "Planos Estructurales y Cálculos de Viento (Structural & Windstorm)",
  "agency": "Texas Professional Engineer (PE)",
  "role": "Ingeniero Estructural",
  "scope": "Todos",
  "detail": "Detalles de cimentación, estructura y cálculos de resistencia al viento aplicables a la región del Golfo de Texas.",
  "first": 3,
  "last": 4,
  "firm": "amplify",
  "stage": 2,
  "shared": false,
  "perHouse": false,
  "deps": [
   23,
   30
  ]
 },
 {
  "n": 33,
  "phase": 4,
  "name": "Planos MEP (Mecánicos, Eléctricos y Plomería)",
  "agency": "Texas Professional Engineer (PE)",
  "role": "Ingeniero MEP",
  "scope": "Todos",
  "detail": "Cálculos de carga eléctrica, diseño de HVAC/ductos y diagramas isométricos de plomería y gas.",
  "first": 3,
  "last": 4,
  "firm": "amplify",
  "stage": 2,
  "shared": false,
  "perHouse": false,
  "deps": [
   30
  ]
 },
 {
  "n": 34,
  "phase": 4,
  "name": "Planos de Ingeniería Civil y Drenaje Pluvial (Civil & Stormwater)",
  "agency": "Houston Public Works (Infrastructure)",
  "role": "Ingeniero Civil",
  "scope": "Obra Nueva / Comercial",
  "detail": "Diseño de detención pluvial, nivelaciones, conexiones a red pública (utility taps) y cumplimiento de ordenanzas de drenaje.",
  "first": 2,
  "last": 4,
  "firm": "amplify",
  "stage": 2,
  "shared": false,
  "perHouse": false,
  "deps": [
   31
  ]
 },
 {
  "n": 35,
  "phase": 4,
  "name": "Planos de Protección contra Incendios (Fire & Life-Safety Plans)",
  "agency": "Houston Fire Department (HFD)",
  "role": "Ingeniero de Incendios",
  "scope": "Comercial / Multifamiliar",
  "detail": "Rutas de evacuación, alarmas, rociadores (NFPA 13) y accesos de emergencia revisados por el Fire Prevention Bureau.",
  "first": 3,
  "last": 4,
  "firm": "amplify",
  "stage": 2,
  "shared": false,
  "perHouse": false,
  "deps": [
   30
  ]
 },
 {
  "n": 36,
  "phase": 4,
  "name": "Registro de Accesibilidad TDLR (Architectural Barriers)",
  "agency": "TDLR (Estado de Texas)",
  "role": "Arquitecto / RAS",
  "scope": "Comercial (>= $50,000)",
  "detail": "Número de proyecto TDLR y revisión de cumplimiento ADA/TAS obligatoria para proyectos comerciales que superen el umbral estatal.",
  "first": 3,
  "last": 4,
  "firm": "amplify",
  "stage": 2,
  "shared": false,
  "perHouse": false,
  "deps": []
 },
 {
  "n": 37,
  "phase": 4,
  "name": "Cumplimiento de Código Energético (COMcheck / REScheck)",
  "agency": "Houston Permitting Center",
  "role": "Arquitecto / Ingeniero MEP",
  "scope": "Todos",
  "detail": "Reporte que certifica cumplimiento con el Código Internacional de Conservación de Energía (IECC) adoptado por Houston.",
  "first": 3,
  "last": 4,
  "firm": "amplify",
  "stage": 2,
  "shared": false,
  "perHouse": false,
  "deps": [
   30
  ]
 },
 {
  "n": 38,
  "phase": 5,
  "name": "Solicitud de Permiso de Construcción y Declaración",
  "agency": "iPermits (Houston Permitting Center)",
  "role": "Contratista / Propietario / Gestor",
  "scope": "Todos",
  "detail": "Registro en línea del proyecto, alcance de obra, valuación estimada y formulario de declaración firmado.",
  "first": 4,
  "last": 4,
  "firm": "amplify",
  "stage": 5,
  "shared": false,
  "perHouse": true,
  "deps": [
   29,
   30,
   31,
   32,
   33,
   34,
   35,
   36,
   37
  ]
 },
 {
  "n": 39,
  "phase": 5,
  "name": "Carga Electrónica de Planos (Electronic Plan Review)",
  "agency": "ProjectDox (City of Houston)",
  "role": "Arquitecto / Gestor",
  "scope": "Todos",
  "detail": "Subida de planos en PDF conforme a estándares de nomenclatura de ProjectDox tras recibir invitación.",
  "first": 4,
  "last": 4,
  "firm": "amplify",
  "stage": 5,
  "shared": false,
  "perHouse": true,
  "deps": [
   38
  ]
 },
 {
  "n": 40,
  "phase": 5,
  "name": "Permiso de Demolición (Demolition Permit)",
  "agency": "Houston Permitting Center (iPermits)",
  "role": "Contratista de Demolición",
  "scope": "Demolición",
  "detail": "Requerido antes de derribar estructuras existentes; suele exigir cartas de desconexión de servicios (utility disconnect letters).",
  "first": 4,
  "last": 5,
  "firm": "amplify",
  "stage": 5,
  "shared": false,
  "perHouse": true,
  "deps": [
   9
  ]
 },
 {
  "n": 41,
  "phase": 5,
  "name": "Pago de Tarifas de Revisión y Emisión de Permisos",
  "agency": "Houston Permitting Center (iPermits)",
  "role": "Propietario / Contratista",
  "scope": "Todos",
  "detail": "Pago del Plan Review Fee para iniciar revisión y del Building Permit Fee al obtener todas las aprobaciones.",
  "first": 4,
  "last": 5,
  "firm": "amplify",
  "stage": 5,
  "shared": false,
  "perHouse": true,
  "deps": [
   39
  ]
 },
 {
  "n": 42,
  "phase": 5,
  "name": "Resolución de Comentarios de Revisión (Comment Responses)",
  "agency": "ProjectDox (City of Houston)",
  "role": "Equipo de Diseño",
  "scope": "Todos",
  "detail": "Corrección de observaciones de todas las disciplinas (Edificación, Bomberos, Infraestructura, Inundación, Tráfico) marcadas en nubes.",
  "first": 4,
  "last": 5,
  "firm": "amplify",
  "stage": 5,
  "shared": true,
  "perHouse": true,
  "deps": [
   39
  ]
 },
 {
  "n": 43,
  "phase": 5,
  "name": "Registro y Licencias de Contratistas",
  "agency": "City of Houston / Estado de Texas",
  "role": "Contratista General y Subcontratistas",
  "scope": "Todos",
  "detail": "Licencias estatales vigentes (eléctrico, plomería, mecánico) y registro activo ante la Ciudad de Houston.",
  "first": 5,
  "last": 5,
  "firm": "amplify",
  "stage": 5,
  "shared": false,
  "perHouse": true,
  "deps": [
   18
  ]
 },
 {
  "n": 44,
  "phase": 5,
  "name": "Permisos de Oficios Especializados (Trade Permits)",
  "agency": "iPermits (Houston Permitting Center)",
  "role": "Subcontratistas Licenciados",
  "scope": "Todos",
  "detail": "Permisos independientes vinculados al permiso principal: Eléctrico, Plomería, Mecánico (HVAC), Rociadores y Alarma contra Incendios.",
  "first": 5,
  "last": 6,
  "firm": "amplify",
  "stage": 5,
  "shared": false,
  "perHouse": true,
  "deps": [
   42,
   43
  ]
 },
 {
  "n": 45,
  "phase": 5,
  "name": "Permiso de Acceso Vehicular y Banqueta (Driveway & Sidewalk Permit)",
  "agency": "Houston Public Works",
  "role": "Contratista Civil",
  "scope": "Obra Nueva / Exterior",
  "detail": "Autorización para conectar accesos vehiculares a calles municipales o intervenir banquetas en derecho de vía.",
  "first": 5,
  "last": 6,
  "firm": "amplify",
  "stage": 5,
  "shared": false,
  "perHouse": true,
  "deps": [
   31,
   42
  ]
 },
 {
  "n": 46,
  "phase": 6,
  "name": "Permiso Visible y Juego de Planos Aprobados en Obra",
  "agency": "Sitio de Obra",
  "role": "Contratista General",
  "scope": "Todos",
  "detail": "Copia impresa del permiso exhibida en lugar visible y juego completo de planos aprobados y sellados disponibles para el inspector.",
  "first": 6,
  "last": 11,
  "firm": "amplify",
  "stage": 6,
  "shared": true,
  "perHouse": true,
  "deps": [
   10,
   22,
   26,
   40,
   41,
   42,
   43
  ]
 },
 {
  "n": 47,
  "phase": 6,
  "name": "Plan de Prevención de Contaminación Pluvial (SWPPP)",
  "agency": "TCEQ / Houston Public Works",
  "role": "Contratista General",
  "scope": "Obra Nueva (según área)",
  "detail": "Controles de erosión y sedimentos en obra para evitar arrastre de materiales al drenaje pluvial municipal.",
  "first": 6,
  "last": 11,
  "firm": "amplify",
  "stage": 6,
  "shared": false,
  "perHouse": true,
  "deps": []
 },
 {
  "n": 48,
  "phase": 6,
  "name": "Inspección de Cimentación y Acero (Footing / Foundation / Rebar)",
  "agency": "Houston Permitting Center (Inspecciones)",
  "role": "Contratista General",
  "scope": "Obra Nueva / Ampliación",
  "detail": "Verificación de cimbra, barrera de vapor, pernos de anclaje, armado de acero y espesor de losa antes del colado.",
  "first": 6,
  "last": 7,
  "firm": "amplify",
  "stage": 7,
  "shared": true,
  "perHouse": true,
  "deps": [
   46,
   47
  ]
 },
 {
  "n": 49,
  "phase": 6,
  "name": "Reportes de Pruebas de Materiales e Inspecciones Especiales",
  "agency": "Laboratorio / Inspector Especial",
  "role": "Ingeniero / Contratista",
  "scope": "Comercial / Estructural",
  "detail": "Diseño de mezcla de concreto, pruebas de compactación, soldaduras y reportes requeridos por el IBC.",
  "first": 6,
  "last": 9,
  "firm": "amplify",
  "stage": 7,
  "shared": false,
  "perHouse": true,
  "deps": [
   46
  ]
 },
 {
  "n": 50,
  "phase": 6,
  "name": "Inspección de Estructura / Framing y Acero Estructural",
  "agency": "Houston Permitting Center (Inspecciones)",
  "role": "Contratista General",
  "scope": "Todos",
  "detail": "Revisión de muros, estructura de techo, conexiones contra viento (windstorm) y shop drawings aprobados.",
  "first": 7,
  "last": 8,
  "firm": "amplify",
  "stage": 8,
  "shared": true,
  "perHouse": true,
  "deps": [
   48
  ]
 },
 {
  "n": 51,
  "phase": 6,
  "name": "Inspecciones Preliminares MEP (Rough-In & Pressure Tests)",
  "agency": "Houston Permitting Center (Inspecciones)",
  "role": "Subcontratistas MEP",
  "scope": "Todos",
  "detail": "Revisión antes de cerrar muros de cableado eléctrico, tuberías sanitarias/hidráulicas, pruebas de presión de gas/agua y ductos de HVAC.",
  "first": 8,
  "last": 9,
  "firm": "amplify",
  "stage": 9,
  "shared": false,
  "perHouse": true,
  "deps": [
   44,
   50
  ]
 },
 {
  "n": 52,
  "phase": 6,
  "name": "Inspección de Aislamiento y Muros Cortafuego (Fire-Rated Assemblies)",
  "agency": "Houston Permitting Center (Inspecciones)",
  "role": "Contratista General",
  "scope": "Todos",
  "detail": "Verificación de aislamiento térmico (código energético) y ensambles resistentes al fuego (tablaroca Tipo X/C y sellos cortafuego).",
  "first": 9,
  "last": 10,
  "firm": "amplify",
  "stage": 9,
  "shared": false,
  "perHouse": true,
  "deps": [
   51
  ]
 },
 {
  "n": 53,
  "phase": 6,
  "name": "Inspección de Sistemas contra Incendios (Fire Sprinkler / Alarm)",
  "agency": "Houston Fire Department (HFD)",
  "role": "Subcontratista de Incendios",
  "scope": "Comercial / Multifamiliar",
  "detail": "Pruebas hidrostáticas, espaciado de rociadores y pruebas de funcionamiento de alarmas y salidas de emergencia.",
  "first": 9,
  "last": 10,
  "firm": "amplify",
  "stage": 9,
  "shared": false,
  "perHouse": true,
  "deps": [
   35,
   51
  ]
 },
 {
  "n": 54,
  "phase": 6,
  "name": "Solicitudes de Ministración y Liberaciones Parciales (Draw Requests & Lien Waivers)",
  "agency": "Banco / Private Lender / Inspector del Banco",
  "role": "Contratista General / Prestatario",
  "scope": "Con Financiamiento",
  "detail": "Reportes de avance físico, facturas de respaldo, inspección de avance del lender y Conditional/Unconditional Lien Waivers parciales para liberar fondos.",
  "first": 6,
  "last": 11,
  "firm": "northreach",
  "stage": 10,
  "shared": true,
  "perHouse": true,
  "deps": [
   22,
   48
  ]
 },
 {
  "n": 55,
  "phase": 7,
  "name": "Inspecciones Finales de Edificación y Oficios (Final Inspections)",
  "agency": "Houston Permitting Center (Inspecciones)",
  "role": "Contratista General y Subcontratistas",
  "scope": "Todos",
  "detail": "Aprobación final de obra civil/arquitectónica, eléctrica, plomería y mecánica tras subsanar observaciones previas.",
  "first": 11,
  "last": 11,
  "firm": "amplify",
  "stage": 11,
  "shared": true,
  "perHouse": true,
  "deps": [
   27,
   28,
   45,
   49,
   50,
   51,
   52,
   53
  ]
 },
 {
  "n": 56,
  "phase": 7,
  "name": "Inspección Final de Bomberos (HFD Final Inspection)",
  "agency": "Houston Fire Department",
  "role": "Contratista General",
  "scope": "Comercial / Multifamiliar",
  "detail": "Validación final de seguridad de vida, extintores, señalización, iluminación de emergencia y sistemas activos.",
  "first": 11,
  "last": 11,
  "firm": "amplify",
  "stage": 11,
  "shared": false,
  "perHouse": true,
  "deps": [
   53
  ]
 },
 {
  "n": 57,
  "phase": 7,
  "name": "Inspección Final de Accesibilidad (TDLR / RAS Inspection)",
  "agency": "Registered Accessibility Specialist (RAS)",
  "role": "Propietario / RAS",
  "scope": "Comercial (>= $50,000)",
  "detail": "Inspección obligatoria dentro del primer año posterior a la terminación para certificar cumplimiento de accesibilidad estatal.",
  "first": 11,
  "last": 12,
  "firm": "amplify",
  "stage": 11,
  "shared": false,
  "perHouse": true,
  "deps": [
   36
  ]
 },
 {
  "n": 58,
  "phase": 7,
  "name": "Certificado de Elevación Final (Final Elevation Certificate)",
  "agency": "Topógrafo Licenciado (RPLS)",
  "role": "Propietario / Topógrafo",
  "scope": "Zona Inundable",
  "detail": "Documento final que certifica la altura construida del piso terminado y equipos mecánicos sobre el nivel de inundación.",
  "first": 11,
  "last": 12,
  "firm": "amplify",
  "stage": 11,
  "shared": false,
  "perHouse": true,
  "deps": [
   8,
   48
  ]
 },
 {
  "n": 59,
  "phase": 7,
  "name": "Planos As-Built, Manuales O&M y Final Lien Waivers",
  "agency": "Entrega al Propietario y Banco",
  "role": "Contratista General / Arquitecto",
  "scope": "Todos",
  "detail": "Registro definitivo de obra, garantías de equipos, manuales de operación y cartas definitivas de liberación de gravamen (Final Unconditional Lien Waivers).",
  "first": 12,
  "last": 12,
  "firm": "amplify",
  "stage": 12,
  "shared": true,
  "perHouse": true,
  "deps": [
   55,
   54
  ]
 },
 {
  "n": 60,
  "phase": 7,
  "name": "Certificado de Ocupación (Certificate of Occupancy - CO / TCO)",
  "agency": "Houston Permitting Center",
  "role": "Propietario / Contratista General",
  "scope": "Todos",
  "detail": "Documento legal final que autoriza el uso, venta o refinanciamiento del inmueble tras aprobar todas las inspecciones.",
  "first": 12,
  "last": 12,
  "firm": "amplify",
  "stage": 12,
  "shared": true,
  "perHouse": true,
  "deps": [
   55,
   56,
   57,
   58,
   59
  ]
 }
]
const conditional={9:'commercial',28:'sewer',35:'fire',36:'access',40:'demolition',47:'runoff',49:'special',53:'fire',56:'fire',57:'access',58:'flood'}
export function template({route,financed,houses,flags={}}){
 if(!['from_scratch','shovel_ready'].includes(route)||typeof financed!=='boolean'||!houses.length||houses.some(h=>!/^\w{1,48}$/.test(h)||h==='common')||new Set(houses).size!==houses.length)throw Error('Configuración incompleta')
 const items={}
 for(const c of catalog)for(const house of c.perHouse?houses:['common']){
  const n=c.n, key=house+'-'+n,review=route==='shovel_ready'&&n>=23&&n<=45
  const excluded=(!financed&&((n>=11&&n<=22)||n===54))?'Recursos propios':
   conditional[n]&&!(flags[house]?.[conditional[n]]??flags[conditional[n]])?'Fuera del alcance · '+c.scope:null
  const requires=c.deps.flatMap(d=>catalog[d-1].perHouse?(c.perHouse?[house]:houses).map(id=>id+'-'+d):['common-'+d])
  // The lender packet needs each house's permits. A ready site still needs verification.
  const gates=({1:['northreach-2'],10:['northreach-5'],18:['amplify-2'],46:['northreach-9','amplify-3','amplify-4','amplify-5'],54:['amplify-7'],60:['amplify-11']})[n]||[]
  items[key]={n,house,requires,gates,review,task:c.firm+'-'+c.stage,status:excluded?'na':'pending',excluded,first:review?1:c.first,last:review?Math.min(c.last,2):c.last}
 }
 return items
}
export function blockers(plan,item){
 return [...item.requires.filter(k=>!['na','approved'].includes(plan.items[k]?.status)).map(k=>'#'+plan.items[k]?.n+(plan.items[k]?.house==='common'?'':' · '+plan.homes[plan.items[k]?.house]?.name)),
 ...item.gates.map(id=>plan.tasks.find(t=>t.id===id)).filter(t=>t?.status!=='completed').map(t=>t?.name||'Tarea sin resolver')]
}
export const pct=(n,d)=>d?Math.round(100*n/d):null
export function metrics(plan,house){
 const rows=Object.values(plan.items).filter(i=>i.house==='common'||i.house===house)
 const live=rows.filter(i=>i.status!=='na'),approved=live.filter(i=>i.status==='approved').length
 const milestones=plan.tasks.filter(t=>t.firm==='amplify'&&t.stage>=6&&t.stage<=12&&t.status!=='not_applicable')
 const h=plan.homes[house],states=plan.weekly?.[house]
 const byHouse=states&&milestones.every(t=>['pending','progress','next','na','done'].includes(states[t.id]))
 const active=byHouse?milestones.filter(t=>states[t.id]!=='na'):milestones
 const done=active.filter(t=>byHouse?states[t.id]==='done':t.status==='completed').length
 const physical=byHouse||Object.keys(plan.homes).length===1?pct(done,active.length):null
 return {rows,approved,total:live.length,delivered:live.filter(i=>i.status==='delivered').length,documents:pct(approved,live.length),physical,done,milestones:active.length,financial:pct(h.spent,h.budget),drawn:h.draws.reduce((s,d)=>s+(d.status==='paid'?d.amount:0),0)}
}
