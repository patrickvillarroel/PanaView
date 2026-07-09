# Análisis de Riesgos — Metodología OWASP

## Sistema Analizado: PanaView / PanaRoute

**Tipo de sistema:** Aplicación móvil (React Native/Expo) + API REST (Node.js/Express) + Base de datos (MySQL 8.0)  
**Fecha:** Julio 2026  
**Metodología:** OWASP Risk Rating Methodology v2  

---

## 1. Descripción del Sistema

PanaView es una aplicación móvil de turismo para Panamá que permite a los usuarios:
- Explorar lugares de interés turístico en un mapa interactivo
- Ver negocios cercanos (restaurantes, hoteles, tiendas)
- Canjear promociones mediante códigos QR
- Escribir reseñas y calificar lugares/negocios
- Guardar favoritos

**Arquitectura:**
- **Frontend móvil:** React Native con Expo (SDK 56)
- **Backend:** Node.js con Express.js
- **Base de datos:** MySQL 8.0 con Sequelize ORM
- **Autenticación:** JWT (JSON Web Tokens)
- **Pagos:** Stripe (integración para facturación)
- **Mapas:** Leaflet + OpenStreetMap (renderizado en WebView)

**Roles de usuario:**
- `turista` (rol_id=1): Explorar, reseñar, favoritos, canjear promociones
- `negocio` (rol_id=2): Gestionar negocio, crear promociones
- `admin` (rol_id=3): Administrar lugares, verificar negocios

---

## 2. Identificación de Riesgos

Se identificaron **7 riesgos principales** basados en el análisis de seguridad de la aplicación:

| ID | Riesgo | Categoría OWASP |
|----|--------|-----------------|
| R1 | Secreto JWT débil y predecible | A07:2021 – Identification and Authentication Failures |
| R2 | CORS permite cualquier origen (`origin: '*'`) | A05:2021 – Security Misconfiguration |
| R3 | Contraseña de base de datos trivial (`1234`) | A07:2021 – Identification and Authentication Failures |
| R4 | Ausencia de Security Headers (Helmet) | A05:2021 – Security Misconfiguration |
| R5 | Comunicación HTTP sin cifrar | A02:2021 – Cryptographic Failures |
| R6 | Rutas sin middleware de autorización | A01:2021 – Broken Access Control |
| R7 | Token JWT almacenado en AsyncStorage (no cifrado) | A04:2021 – Insecure Design |

---

## 3. Metodología de Calificación de Riesgo OWASP

La metodología OWASP evalúa el riesgo usando dos dimensiones:
- **Probabilidad (Likelihood):** Factores del agente amenazante + Factores de vulnerabilidad
- **Impacto (Impacto):** Impacto técnico + Impacto de negocio

### Escalas de calificación (0-9)

#### Factores de Probabilidad

| Factor | 0-2 (Bajo) | 3-5 (Medio) | 6-9 (Alto) |
|--------|------------|-------------|------------|
| **Nivel de habilidad del agente** | No técnico (0) | Nivel medio (3) | Nivel avanzado (7) |
| **Motivo del agente** | Oportunista (2) | Ideológico (4) | Beneficio financiero (9) |
| **Oportunidad del agente** | No accede (0) | Alguno acceso (4) | Acceso completo (9) |
| **Tamaño del grupo de agentes** | Individuos (2) | Grupos (5) | Organización (9) |
| **Facilidad de descubrimiento** | Difícil (1) | Fácil (4) | Automático (7) |
| **Facilidad de explotación** | Difícil (1) | Medio (4) | Trivial (9) |
| **Conocimiento de la vulnerabilidad** | Oculto (1) | Conocimiento público (6) | Información amplia (9) |
| **Detección de intrusión** | Difícil (1) | Fácil (5) | Imposible (8) |

#### Factores de Impacto

| Factor | 0-2 (Bajo) | 3-5 (Medio) | 6-9 (Alto) |
|--------|------------|-------------|------------|
| **Pérdida de confidencialidad** | Pocos datos (1) | Datos sensibles (5) | Todos los datos (9) |
| **Pérdida de integridad** | Pocos datos no críticos (2) | Datos modificados (5) | Datos no confiables (7) |
| **Pérdida de disponibilidad** | Desconocido (1) | Servicio degradado (5) | Servicio no disponible (9) |
| **Responsabilidad (accountability)** | No rastreable (1) | Rastreable (4) | Prueba completa (9) |
| **Daño financiero** | Menor (2) | Moderado (5) | Catastrófico (9) |
| **Daño a reputación** | Sin efecto (1) | Medio efecto (4) | Altamente público (9) |
| **Violación de normativas** | Sin violación (1) | Violación menor (5) | Violación mayor (9) |
| **Violación de privacidad** | Sin datos personales (2) | Datos personales (5) | Datos sensibles (9) |

---

## 4. Análisis Detallado de Cada Riesgo

---

### R1: Secreto JWT débil y predecible

**Descripción:** El secreto JWT utilizado para firmar los tokens es `panaroute_secret_key_2026`, un valor predecible que puede ser adivinado por un atacante.

**Evidencia:**
- Archivo: `backend/.env`, línea 11
- Código: `JWT_SECRET=panaroute_secret_key_2026`
- Uso: `backend/src/controllers/authController.js`, líneas 99, 153
- Uso: `backend/src/middlewares/authMiddleware.js`, línea 12

#### Factores de Probabilidad

| Factor | Valor | Justificación |
|--------|-------|---------------|
| Nivel de habilidad del agente | 3 | Conocimiento intermedio para interceptar tokens y probar secretos |
| Motivo del agente | 9 | Beneficio financiero directo (acceso a cuentas, datos de pago) |
| Oportunidad del agente | 4 | Necesita interceptar un token JWT (via red o almacén del dispositivo) |
| Tamaño del grupo de agentes | 2 | Individuos o grupos pequeños |
| Facilidad de descubrimiento | 4 | El secreto está en `.env`, accesible si se tiene acceso al servidor |
| Facilidad de explotación | 4 | Herramientas como `jwt_tool` permiten probar secretos comunes |
| Conocimiento de la vulnerabilidad | 6 | El secreto es un patrón conocido (nombre_proyecto + año) |
| Detección de intrusión | 5 | Un token firmado con secreto comprometido no genera errores |

**Probabilidad promedio: (3+9+4+2+4+4+6+5) / 8 = 4.6 ≈ 5 (Media)**

#### Factores de Impacto

| Factor | Valor | Justificación |
|--------|-------|---------------|
| Pérdida de confidencialidad | 9 | Acceso completo a datos de usuario, negocios, pagos |
| Pérdida de integridad | 7 | Puede modificar datos de cualquier usuario/negocio |
| Pérdida de disponibilidad | 5 | Puede suplantar identidad y causar acciones no autorizadas |
| Responsabilidad | 4 | Las acciones se registran con el ID del usuario suplantado |
| Daño financiero | 9 | Acceso a datos de pago Stripe, fraudes |
| Daño a reputación | 9 | Noticia pública de compromiso de datos de turistas |
| Violación de normativas | 5 | Ley 81 de Protección de Datos Personales de Panamá |
| Violación de privacidad | 9 | Datos personales, ubicación, historial de compras |

**Impacto promedio: (9+7+5+4+9+9+5+9) / 8 = 7.1 ≈ 7 (Alto)**

#### Calificación de Riesgo

| Probabilidad | Impacto | **Riesgo** |
|:---:|:---:|:---:|
| 5 (Media) | 7 (Alto) | **ALTO (35)** |

**Tratamiento:** Mitigar — Generar un secreto JWT de 256 bits aleatorio y almacenarlo exclusivamente en variables de entorno.

---

### R2: CORS permite cualquier origen (`origin: '*'`)

**Descripción:** La configuración CORS del backend permite solicitudes desde cualquier dominio, lo que podría permitir ataques CSRF o robo de datos desde sitios maliciosos.

**Evidencia:**
- Archivo: `backend/app.js`, líneas 35-38
- Código:
```javascript
app.use(cors({
  origin: '*',  // Permite cualquier origen
  credentials: true,
}));
```

#### Factores de Probabilidad

| Factor | Valor | Justificación |
|--------|-------|---------------|
| Nivel de habilidad del agente | 2 | Conocimiento básico de JavaScript y CORS |
| Motivo del agente | 9 | Beneficio financiero (robo de tokens, datos) |
| Oportunidad del agente | 4 | Necesita que el usuario visite un sitio malicioso |
| Tamaño del grupo de agentes | 2 | Individuos o grupos pequeños |
| Facilidad de descubrimiento | 7 | Cualquier herramienta de desarrollo lo muestra |
| Facilidad de explotación | 4 | Requiere sitio malicioso + interceptar token |
| Conocimiento de la vulnerabilidad | 6 | CORS bien documentado, ataques conocidos |
| Detección de intrusión | 5 | Difícil distinguir de tráfico legítimo |

**Probabilidad promedio: (2+9+4+2+7+4+6+5) / 8 = 4.9 ≈ 5 (Media)**

#### Factores de Impacto

| Factor | Valor | Justificación |
|--------|-------|---------------|
| Pérdida de confidencialidad | 5 | Acceso a datos del usuario autenticado |
| Pérdida de integridad | 5 | Modificación de datos del usuario |
| Pérdida de disponibilidad | 1 | No afecta disponibilidad directamente |
| Responsabilidad | 4 | Difícil distinguir origen legítimo vs malicioso |
| Daño financiero | 5 | Robo de credenciales, fraude menor |
| Daño a reputación | 4 | Confianza del usuario afectada |
| Violación de normativas | 5 | Ley 81 de Protección de Datos Personales |
| Violación de privacidad | 5 | Datos personales expuestos |

**Impacto promedio: (5+5+1+4+5+4+5+5) / 8 = 4.3 ≈ 4 (Medio)**

#### Calificación de Riesgo

| Probabilidad | Impacto | **Riesgo** |
|:---:|:---:|:---:|
| 5 (Media) | 4 (Medio) | **MEDIO (20)** |

**Tratamiento:** Mitigar — Configurar CORS con orígenes específicos permitidos en producción.

---

### R3: Contraseña de base de datos trivial (`1234`)

**Descripción:** La contraseña de la base de datos MySQL es `1234`, un valor extremadamente fácil de adivinar que podría permitir acceso directo a todos los datos del sistema.

**Evidencia:**
- Archivo: `backend/.env`, línea 8
- Código: `DB_PASSWORD=1234`
- Uso: `backend/src/config/db.js`, línea 8

#### Factores de Probabilidad

| Factor | Valor | Justificación |
|--------|-------|---------------|
| Nivel de habilidad del agente | 2 | Conocimiento básico de bases de datos |
| Motivo del agente | 9 | Acceso directo a toda la información |
| Oportunidad del agente | 4 | Necesita acceso a la red del servidor (3306) |
| Tamaño del grupo de agentes | 2 | Individuos o grupos pequeños |
| Facilidad de descubrimiento | 4 | El archivo `.env` está en el servidor |
| Facilidad de explotación | 9 | Contraseña trivial, acceso directo con cualquier cliente MySQL |
| Conocimiento de la vulnerabilidad | 6 | Contraseñas débiles son el vector #1 de ataques |
| Detección de intrusión | 1 | Acceso directo a BD sin pasar por la API, difícil de detectar |

**Probabilidad promedio: (2+9+4+2+4+9+6+1) / 8 = 4.6 ≈ 5 (Media)**

#### Factores de Impacto

| Factor | Valor | Justificación |
|--------|-------|---------------|
| Pérdida de confidencialidad | 9 | Acceso a TODOS los datos: usuarios, pagos, ubicaciones |
| Pérdida de integridad | 9 | Modificación directa de cualquier registro |
| Pérdida de disponibilidad | 9 | Puede borrar tablas, corromper datos |
| Responsabilidad | 1 | Acceso directo a BD, sin logs de la aplicación |
| Daño financiero | 9 | Robo de datos de pago, fraude masivo |
| Daño a reputación | 9 | Pérdida total de confianza |
| Violación de normativas | 9 | Violación mayor de Ley 81 |
| Violación de privacidad | 9 | Todos los datos personales expuestos |

**Impacto promedio: (9+9+9+1+9+9+9+9) / 8 = 8.0 ≈ 8 (Muy Alto)**

#### Calificación de Riesgo

| Probabilidad | Impacto | **Riesgo** |
|:---:|:---:|:---:|
| 5 (Media) | 8 (Muy Alto) | **CRÍTICO (40)** |

**Tratamiento:** Mitigar — Cambiar a una contraseña fuerte de 16+ caracteres con caracteres especiales.

---

### R4: Ausencia de Security Headers (Helmet)

**Descripción:** No se implementan cabeceras de seguridad HTTP, lo que deja la aplicación vulnerable a ataques de clickjacking, MIME sniffing, y otros vectores de ataque.

**Evidencia:**
- Archivo: `backend/app.js` — No se encuentra `helmet` ni configuración manual de headers
- Archivo: `backend/package.json` — `helmet` no está en dependencias

#### Factores de Probabilidad

| Factor | Valor | Justificación |
|--------|-------|---------------|
| Nivel de habilidad del agente | 2 | Conocimiento básico de seguridad web |
| Motivo del agente | 4 | Oportunista, robo de sesión |
| Oportunidad del agente | 4 | Requiere que el usuario visite sitio malicioso |
| Tamaño del grupo de agentes | 5 | Cualquier script kiddie puede explotar |
| Facilidad de descubrimiento | 7 | Herramientas automáticas detectan headers faltantes |
| Facilidad de explotación | 4 | Requiere configuración del sitio atacante |
| Conocimiento de la vulnerabilidad | 9 | OWASP Top 10, ampliamente documentado |
| Detección de intrusión | 5 | Difícil distinguir de tráfico normal |

**Probabilidad promedio: (2+4+4+5+7+4+9+5) / 8 = 5.0 ≈ 5 (Media)**

#### Factores de Impacto

| Factor | Valor | Justificación |
|--------|-------|---------------|
| Pérdida de confidencialidad | 5 | Clickjacking puede exponer datos |
| Pérdida de integridad | 5 | Acciones no autorizadas vía clickjacking |
| Pérdida de disponibilidad | 1 | No afecta directamente |
| Responsabilidad | 2 | Difícil rastrear origen del ataque |
| Daño financiero | 5 | Fraude menor vía clickjacking |
| Daño a reputación | 4 | Confianza del usuario afectada |
| Violación de normativas | 1 | No es violación directa |
| Violación de privacidad | 5 | Datos expuestos vía clickjacking |

**Impacto promedio: (5+5+1+2+5+4+1+5) / 8 = 3.5 ≈ 4 (Medio)**

#### Calificación de Riesgo

| Probabilidad | Impacto | **Riesgo** |
|:---:|:---:|:---:|
| 5 (Media) | 4 (Medio) | **MEDIO (20)** |

**Tratamiento:** Mitigar — Instalar `helmet` y configurar cabeceras de seguridad.

---

### R5: Comunicación HTTP sin cifrar

**Descripción:** Toda la comunicación entre la aplicación móvil y el backend se realiza por HTTP sin cifrar, lo que permite ataques de intermediario (MITM) para interceptar tokens y datos sensibles.

**Evidencia:**
- Archivo: `mobile/constants/config.ts`, líneas 5-9
- Código: `return 'http://192.168.1.109:3000'`
- Todos los endpoints de la API usan HTTP

#### Factores de Probabilidad

| Factor | Valor | Justificación |
|--------|-------|---------------|
| Nivel de habilidad del agente | 3 | Conocimiento intermedio de redes |
| Motivo del agente | 9 | Beneficio financiero directo |
| Oportunidad del agente | 9 | Cualquier red WiFi pública permite MITM |
| Tamaño del grupo de agentes | 5 | Atacantes en redes públicas |
| Facilidad de descubrimiento | 7 | Tráfico sin cifrar visible con Wireshark |
| Facilidad de explotación | 4 | Requiere posición en la red (ARP spoofing, etc.) |
| Conocimiento de la vulnerabilidad | 6 | MITM es un ataque conocido |
| Detección de intrusión | 1 | Tráfico sniffed no genera logs |

**Probabilidad promedio: (3+9+9+5+7+4+6+1) / 8 = 5.5 ≈ 6 (Media-Alta)**

#### Factores de Impacto

| Factor | Valor | Justificación |
|--------|-------|---------------|
| Pérdida de confidencialidad | 9 | Tokens JWT, credenciales, datos personales |
| Pérdida de integridad | 5 | Posible manipulación de requests |
| Pérdida de disponibilidad | 1 | No afecta disponibilidad |
| Responsabilidad | 1 | Sin logs del ataque MITM |
| Daño financiero | 9 | Robo de tokens, acceso a cuentas |
| Daño a reputación | 9 | Pérdida de confianza por interceptación |
| Violación de normativas | 5 | Ley 81 requiere protección de datos |
| Violación de privacidad | 9 | Datos personales interceptados |

**Impacto promedio: (9+5+1+1+9+9+5+9) / 8 = 6.0 ≈ 6 (Medio-Alto)**

#### Calificación de Riesgo

| Probabilidad | Impacto | **Riesgo** |
|:---:|:---:|:---:|
| 6 (Media-Alta) | 6 (Medio-Alto) | **ALTO (36)** |

**Tratamiento:** Mitigar — Implementar HTTPS con certificado TLS/SSL en producción.

---

### R6: Rutas sin middleware de autorización

**Descripción:** Varios endpoints críticos no implementan `authMiddleware`, permitiendo que usuarios no autenticados o con roles incorrectos accedan o modifiquen datos.

**Evidencia:**
- `PUT /api/negocios/:id` — Sin authMiddleware (negociosRoutes.js:133)
- `POST/DELETE /api/imagenes-negocio/:negocioId` — Sin authMiddleware (imagenesNegocioRoutes.js)
- `POST/DELETE /api/imagenes-promocion/:promoId` — Sin authMiddleware (imagenesPromocionRoutes.js)
- `POST/GET /api/favoritos-negocios/:negocioId` — Sin authMiddleware (favoritosNegociosRoutes.js)

#### Factores de Probabilidad

| Factor | Valor | Justificación |
|--------|-------|---------------|
| Nivel de habilidad del agente | 2 | Conocimiento básico de APIs REST |
| Motivo del agente | 5 | Oportunista, vandalismo o robo |
| Oportunidad del agente | 9 | Acceso directo sin autenticación |
| Tamaño del grupo de agentes | 5 | Cualquier persona puede probar |
| Facilidad de descubrimiento | 7 | Prueba básica de endpoints sin token |
| Facilidad de explotación | 9 | Sin autenticación requerida |
| Conocimiento de la vulnerabilidad | 6 | Broken Access Control es OWASP #1 |
| Detección de intrusión | 1 | Sin autenticación, sin logs de usuario |

**Probabilidad promedio: (2+5+9+5+7+9+6+1) / 8 = 5.5 ≈ 6 (Media-Alta)**

#### Factores de Impacto

| Factor | Valor | Justificación |
|--------|-------|---------------|
| Pérdida de confidencialidad | 5 | Acceso a datos de negocios |
| Pérdida de integridad | 9 | Modificación/borrado de imágenes y negocios |
| Pérdida de disponibilidad | 7 | Borrado masivo de contenido |
| Responsabilidad | 1 | Sin autenticación, no hay rastreabilidad |
| Daño financiero | 5 | Destrucción de contenido de negocios |
| Daño a reputación | 9 | Contenido ofensivo o eliminado |
| Violación de normativas | 5 | Acceso no autorizado a datos |
| Violación de privacidad | 5 | Datos de negocios expuestos |

**Impacto promedio: (5+9+7+1+5+9+5+5) / 8 = 5.75 ≈ 6 (Medio-Alto)**

#### Calificación de Riesgo

| Probabilidad | Impacto | **Riesgo** |
|:---:|:---:|:---:|
| 6 (Media-Alta) | 6 (Medio-Alto) | **ALTO (36)** |

**Tratamiento:** Mitigar — Agregar `authMiddleware` y `roleMiddleware` a todas las rutas protegidas.

---

### R7: Token JWT almacenado en AsyncStorage (no cifrado)

**Descripción:** El token JWT y datos del usuario se almacenan en `AsyncStorage` de React Native, que no está cifrado. Aunque `expo-secure-store` está importado, no se utiliza.

**Evidencia:**
- Archivo: `mobile/context/AuthContext.tsx`, línea 4: `import * as SecureStore from 'expo-secure-store'` (importado pero no usado)
- Líneas 31, 45, 65-66: Uso de `AsyncStorage.getItem`/`setItem`/`removeItem`

#### Factores de Probabilidad

| Factor | Valor | Justificación |
|--------|-------|---------------|
| Nivel de habilidad del agente | 4 | Nivel medio: acceso físico o malware en dispositivo |
| Motivo del agente | 9 | Beneficio financiero directo |
| Oportunidad del agente | 4 | Necesita acceso al dispositivo (robado, malware, root) |
| Tamaño del grupo de agentes | 2 | Individuos o grupos pequeños |
| Facilidad de descubrimiento | 4 | Requiere análisis del almacén de la app |
| Facilidad de explotación | 4 | Requiere dispositivo rooteado/jailbreak o malware |
| Conocimiento de la vulnerabilidad | 6 | AsyncStorage inseguro es conocido |
| Detección de intrusión | 1 | Acceso local al dispositivo, sin logs |

**Probabilidad promedio: (4+9+4+2+4+4+6+1) / 8 = 4.3 ≈ 4 (Media)**

#### Factores de Impacto

| Factor | Valor | Justificación |
|--------|-------|---------------|
| Pérdida de confidencialidad | 9 | Token JWT completo, datos de sesión |
| Pérdida de integridad | 5 | Puede realizar acciones como el usuario |
| Pérdida de disponibilidad | 1 | No afecta disponibilidad |
| Responsabilidad | 4 | Acciones registradas con el usuario legítimo |
| Daño financiero | 9 | Acceso a cuenta, fraude |
| Daño a reputación | 5 | Suplantación de identidad |
| Violación de normativas | 5 | Datos personales sin protección adecuada |
| Violación de privacidad | 9 | Token contiene email, nombre, rol |

**Impacto promedio: (9+5+1+4+9+5+5+9) / 8 = 5.9 ≈ 6 (Medio-Alto)**

#### Calificación de Riesgo

| Probabilidad | Impacto | **Riesgo** |
|:---:|:---:|:---:|
| 4 (Media) | 6 (Medio-Alto) | **MEDIO (24)** |

**Tratamiento:** Mitigar — Migrar de `AsyncStorage` a `expo-secure-store` para almacenamiento cifrado.

---

## 5. Resumen de Calificación de Riesgos

| ID | Riesgo | Probabilidad | Impacto | **Riesgo** | Nivel |
|----|--------|:---:|:---:|:---:|:---:|
| R3 | Contraseña BD trivial (`1234`) | 5 (Media) | 8 (Muy Alto) | **40** | **CRÍTICO** |
| R1 | Secreto JWT débil | 5 (Media) | 7 (Alto) | **35** | **ALTO** |
| R5 | HTTP sin cifrar | 6 (Media-Alta) | 6 (Medio-Alto) | **36** | **ALTO** |
| R6 | Rutas sin autorización | 6 (Media-Alta) | 6 (Medio-Alto) | **36** | **ALTO** |
| R7 | Token en AsyncStorage | 4 (Media) | 6 (Medio-Alto) | **24** | **MEDIO** |
| R2 | CORS `origin: '*'` | 5 (Media) | 4 (Medio) | **20** | **MEDIO** |
| R4 | Sin Security Headers | 5 (Media) | 4 (Medio) | **20** | **MEDIO** |

### Matriz de Riesgo (Probabilidad × Impacto)

```
Impacto
  9 │         │    R3    │         │
  8 │         │          │    R3   │
  7 │         │    R1    │         │
  6 │   R7    │ R5  R6   │         │
  5 │         │          │         │
  4 │         │ R2  R4   │         │
  3 │         │          │         │
  2 │         │          │         │
  1 │         │          │         │
    └─────────┴──────────┴─────────┘
         1-3       4-6       7-9
              Probabilidad
```

---

## 6. Tratamiento de Riesgos

### Matriz de Tratamiento

| ID | Riesgo | Nivel | Tratamiento | Acción |
|----|--------|:---:|-------------|--------|
| R3 | Contraseña BD trivial | CRÍTICO | **Mitigar** | Cambiar a contraseña fuerte (16+ caracteres, especiales) inmediatamente |
| R1 | Secreto JWT débil | ALTO | **Mitigar** | Generar secreto aleatorio de 256 bits, usar solo en `.env` |
| R5 | HTTP sin cifrar | ALTO | **Mitigar** | Implementar HTTPS con certificado Let's Encrypt en producción |
| R6 | Rutas sin autorización | ALTO | **Mitigar** | Agregar `authMiddleware` y `roleMiddleware` a todas las rutas |
| R7 | Token en AsyncStorage | MEDIO | **Mitigar** | Migrar a `expo-secure-store` para cifrado en dispositivo |
| R2 | CORS `origin: '*'` | MEDIO | **Mitigar** | Configurar orígenes específicos en producción |
| R4 | Sin Security Headers | MEDIO | **Mitigar** | Instalar `helmet` y configurar cabeceras |

### Plan de Acción Priorizado

1. **Inmediato (Hoy):** Cambiar contraseña de BD y secreto JWT
2. **Corto plazo (1 semana):** Agregar middleware de autorización a rutas faltantes
3. **Mediano plazo (2 semanas):** Migrar a HTTPS, instalar helmet, configurar CORS
4. **Largo plazo (1 mes):** Migrar a `expo-secure-store`, revisión completa de seguridad

---

## 7. Conclusiones

La aplicación PanaView presenta **1 riesgo crítico**, **3 riesgos altos** y **3 riesgos medios**. Los riesgos más importantes están relacionados con:

1. **Gestión de credenciales débiles** (contraseña BD, secreto JWT)
2. **Falta de controles de acceso** en rutas críticas
3. **Comunicación sin cifrar** (HTTP vs HTTPS)

El tratamiento prioritario debe enfocarse en:
- Cambio inmediato de credenciales débiles
- Implementación de HTTPS
- Completar la autorización en todas las rutas

Estas acciones reducirían significativamente la superficie de ataque y mejorarían la postura de seguridad de la aplicación.

---

**Referencias:**
- OWASP Risk Rating Methodology: https://owasp.org/www-community/OWASP_Risk_Rating_Methodology
- OWASP Top 10 2021: https://owasp.org/Top10/
- Ley 81 de 2019 de Protección de Datos Personales de Panamá
