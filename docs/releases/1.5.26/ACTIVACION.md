# Activación de usuarios en UNARA

El usuario es el correo invitado. El registro público permanece deshabilitado.

1. En Settings > Equipo, el Admin prepara el correo y el permiso previsto (Overview o Admin). Guardar el permiso no envía un correo ni activa acceso.
2. Desde Agregar al equipo, consulta el correo e invita mediante la acción explícita. Se conserva el registro de envío con una única solicitud.
3. La persona abre su enlace individual, acepta, define y confirma su contraseña y configura su propio autenticador.
4. Después de confirmar el código MFA, pulsa Finalizar alta. El servidor comprueba identidad, contraseña, MFA y sesión antes de registrar el alta.
5. En Equipo, el Admin actualiza y pulsa Habilitar acceso. La persona puede Comprobar acceso y Entrar al portal.
6. Los cambios o revocaciones de permisos activos se realizan en Cuentas del equipo.

Estados: Pendiente, Invitado, Activo, Error y Caducado. Confirmar el correo por sí solo no significa Activo. La caducidad del panel requiere metadatos oficiales; no se deduce de un lease ni de que alguien no responda.

Las solicitudes de permisos con resultado incierto conservan su UUID y contenido. Actualizar consulta el recibo y el estado actual. Confirmar el mismo cambio retoma esa decisión exacta, sin enviar correos.

Los permisos actuales son Admin global y Overview de sólo lectura. La asignación operativa de staff por empresa/proyecto requiere su integración de autorización; esta versión no ofrece un selector sin efecto.

Las invitaciones ya enviadas con el parámetro legacy invite siguen entrando al flujo de configuración gracias a1.5.25. Una invitación caducada no se renueva por publicar el portal. No se debe reenviar sin autorización explícita ni usar enlaces personales del destinatario para probar.

Validación: sintaxis y revisión independiente del código; comprobaciones reales de la publicación y del panel Admin. La aceptación completa de una invitación válida, contraseña y MFA necesita la acción de su destinatario autorizado. No hay pruebas privadas ni cuentas ficticias.
