# Contrato multi-proveedor DIAN

> Estado: **Fase 0** (contrato y tipos). Los adaptadores HTTP se implementan en Fase 2.

## 1. Objetivo

Permitir que cada empresa de Joinclap seleccione y conecte distintos proveedores
tecnológicos de facturación electrónica sin depender de un único proveedor, usando
**Provider Adapter Pattern**.

## 2. Archivos del contrato

| Archivo | Contenido |
|---|---|
| `src/lib/dian/types.ts` | Interfaz `ElectronicInvoicingProvider`, capacidades, estados normalizados, resultados y esquemas Zod |
| `src/lib/dian/provider-errors.ts` | Errores normalizados (comunicación, autenticación, rechazo, no soportado) |
| `src/lib/dian/provider-registry.ts` | Catálogo de proveedores: metadata, capacidades y campos de conexión |

## 3. Interfaz común

Cada adaptador implementa solo las operaciones que soporta (declaradas en
`capabilities`). Las no soportadas lanzan `UnsupportedCapabilityError`.

```
testConnection · getTaxpayer · getResolutions · generateXml
sendInvoice · sendCreditNote · sendDebitNote · sendSupportDocument
getDocument · getEvents · getXml · getAttachedDocument · getCapabilities
```

## 4. Estados normalizados

Independientes de las respuestas de cada proveedor:

| Estado | Significado |
|---|---|
| `PENDING` | enviado, esperando respuesta DIAN |
| `ACCEPTED` | DIAN aceptó (CUFE/CUDE/CUDS emitido) |
| `REJECTED` | DIAN rechazó |
| `ERROR_COMMUNICATION` | fallo de red/timeout/5xx |

Se separa del estado de workflow existente (`DianDocumentStatus`).

## 5. ISFactura — contrato verificado

Fuentes: `https://www.isfactura.com/docs` y colección Postman del sandbox.

### 5.1 Autenticación

- **Bearer JWT** (`Authorization: Bearer <token>`).
- Un mismo token sirve para todos los servicios.
- En **producción** el JWT se genera con `POST {urlConsultas}/autorizacion`:
  - `integracion.tercero` (NIT del integrador, sin DV)
  - `integracion.usuario` / `integracion.password`
  - `origen.*` (opcional; `nitemisor` fija el emisor del token)
  - Respuesta: `respuesta.token` y `respuesta.jwt.fhvence` (default 1 h).
- En **sandbox** la ruta `/autorizacion` **no existe**: se usa el token de sesión del portal.

### 5.2 URLs base

| Servicio | Sandbox | Producción |
|---|---|---|
| Todas | `https://sandbox.isfactura.com/v1` | — |
| Consultas | (sandbox) | `https://consulta.isfactura.com/v1` |
| Facturación | (sandbox) | `https://factura.isfactura.com/v1` |
| Nómina | (sandbox) | `https://nomina.isfactura.com/v1` |
| Eventos | (sandbox) | `https://evento.isfactura.com/v1` |

La ruta no cambia entre ambientes; solo la URL base.

### 5.3 Endpoints

| Capacidad | Método | Endpoint |
|---|---|---|
| Autenticación (prod) | POST | `{consultas}/autorizacion` |
| Verificar JWT | GET | `{base}/autorizacion/:token` |
| Info de NIT (getTaxpayer) | GET | `{consultas}/nit/:nit/:tddocumento` |
| Eventos de un documento | GET | `{consultas}/documento/:uuid/eventos` |
| XML de un UUID | GET | `{consultas}/xml/DIAN/:uuid` |
| AttachedDocument | GET | `{consultas}/attacheddocument/:uuid` |
| Factura / nota débito / nota crédito / doc soporte / nota ajuste | POST | `{facturacion}/DocumentoFE` |
| Resoluciones | GET | `{facturacion}/resoluciones/:nit/:tdambiente/` |
| Habilitar ante la DIAN | OPTIONS | `{facturacion}/habilitacionFE/:tercero/:nit/:testsetid` |
| Generar XML sin reportar | PATCH | `{facturacion}/xmlFE` |
| Eventos DIAN | POST | `{eventos}/DocumentoDE` |
| XML de evento | PATCH | `{eventos}/xmlDE` |

### 5.4 Discriminador `tddocumentoelectronico` (POST /DocumentoFE)

| Tipo | Código | Id devuelto |
|---|---|---|
| Factura de venta | `01` | CUFE |
| Nota débito | `92` | CUDE |
| Nota crédito | `91` | CUDE |
| Documento soporte | `05` | CUDS |
| Nota de ajuste | (confirmar) | (confirmar) |

> Los códigos `01`, `92`, `05` y los CUFE/CUDE/CUDS están confirmados en la colección;
> nota crédito `91` y el código de nota de ajuste se confirman en la Fase 2 (subpáginas).

### 5.5 Campos de conexión

Separados por grupo (los `secret` se cifran, nunca en `config` ni en logs):

- **connection**: `environment`, URLs base (sandbox/consultas/facturacion/nomina/eventos).
- **software**: `tercero`, `softwareId`, `nitemisor`.
- **api-credentials**: `usuario` (no secreto), `password` (secreto), `token` (secreto).
- **tax-data**: `testSetId` (secreto).

ISFactura **no requiere subir certificados digitales** (el PT firma); el grupo
`digital-certificate` queda reservado para futuros proveedores.

## 6. Notas de implementación

- Los documentos mantienen `payload` (snapshot JSON) y `xml` (reservado para el XML real).
- La idempotencia se garantiza con `idempotencyKey` único por empresa.
- Las credenciales se guardan cifradas (AES-256-GCM), separadas por `empresaId`.

## 7. Seguridad

- **Cifrado en reposo**: credenciales AES-256-GCM (`DIAN_SECRET`/`NEXTAUTH_SECRET`), separadas por `empresaId` (nunca compartidas entre empresas).
- **Separación sandbox/producción**: cada conexión tiene `environment` (`SANDBOX`/`PRODUCTION`); el adaptador elige la URL base según el ambiente.
- **Multiempresa**: todas las rutas validan `empresaId`/`sedeId` vía `requireApiAccess('POS', …)`; documentos y eventos quedan ligados a la empresa.
- **Auditoría**: cambios de conexión en `DianConfigAuditEvent`; timeline por documento en `DianElectronicEvent`.
- **Protección de secretos en logs**: `sanitizeDianError()` (`src/lib/dian/logger.ts`) descarta `cause`/`raw`/`stack` y registra solo nombre+código+mensaje. Los mensajes son siempre cadenas fijas (no vuelcan cuerpos de respuesta).
- **SSRF**: las llamadas al proveedor pasan por `assertSafeOutboundUrl` (bloquea loopback/privadas/metadata).
- **Idempotencia**: `transmissionStatus=ACCEPTED` evita retransmisiones; `idempotencyKey` único por empresa.

> RBAC: el módulo DIAN usa el guard legacy `requireApiAccess(ModuleKey.POS, READ|WRITE)`, consistente con el resto del módulo. En RBAC v2 ya está cubierto por el mapeo `POS → VENTAS.POS` + `FINANZAS.INVOICING` (catálogo `rbac-v2-catalog.ts`); no se requirió un capability nuevo.

## 8. Pruebas

```
npx vitest run src/lib/dian
```

| Archivo | Tipo | Cubre |
|---|---|---|
| `document-builder.test.ts` | unitaria | transformador → DocumentoFE |
| `provider-registry.test.ts` | unitaria | catálogo y errores |
| `secrets.test.ts` | unitaria | cifrado |
| `providers/mock.test.ts` | unitaria | proveedor de prueba |
| `providers/isfactura.test.ts` | unitaria | adaptador (fetch/SSRF mockeados) |
| `connection-service.test.ts` | integración | conexión cifrada (Prisma mockeado) |
| `transmit-service.test.ts` | integración | transmisión (Prisma mockeado) |
