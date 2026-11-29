<div align="center">

<img src="docs/banner.svg" alt="Belo Claro: mapa de respaldo para quienes cobran del exterior" width="100%">

<br>

**Prototipo móvil que muestra, antes de enviar soportes, qué dato declarado está respaldado por evidencia y cuál no.**

[Ver demo](https://beloclaro.netlify.app) · [Repositorio](https://github.com/YefryAstaiza/Hackathon30x) · [Pitch](https://github.com/YefryAstaiza/Hackathon30x/issues)

![Estado](https://img.shields.io/badge/estado-prototipo-orange)
![React](https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178c6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-6-646cff?logo=vite&logoColor=white)

</div>

> **Aviso:** este proyecto usa únicamente datos y documentos sintéticos. No subas archivos reales, credenciales ni datos bancarios.

<div align="center">
  <img src="docs/screenshots/inicio.png" alt="Pantalla de inicio" width="23%">
  <img src="docs/screenshots/mis-soportes.png" alt="Mis soportes" width="23%">
  <img src="docs/screenshots/mapa-de-respaldo.png" alt="Mapa de respaldo" width="23%">
  <img src="docs/screenshots/alerta-de-fraude.png" alt="Alerta de fraude" width="23%">
<p><sub>Inicio · Mis soportes · Mapa de respaldo · Alertas. Todas las capturas usan datos sintéticos.</sub></p>
</div>

## Tabla de contenido

- [Sobre el proyecto](#sobre-el-proyecto)
- [Construido con](#construido-con)
- [Cómo empezar](#cómo-empezar)
- [Estructura](#estructura)
- [Guion de demo](#guion-de-demo)
- [Estado y límites](#estado-y-límites)
- [Hoja de ruta](#hoja-de-ruta)
- [Licencia](#licencia)
- [Contacto](#contacto)
- [Agradecimientos](#agradecimientos)

## Sobre el proyecto

Belo Claro nace del reto **"Plata sin fronteras"** de Belo. Quien recibe pagos del exterior puede recibir pedidos de verificación sin saber qué respalda cada dato de su cobro ni qué falta aclarar.

La propuesta es un **mapa de respaldo**: una tabla que relaciona cada dato declarado con su evidencia y un estado.

| Dato declarado | Evidencia | Estado |
|---|---|---|
| Pagador | Cuenta de cobro, contrato y comprobante | Coincide |
| Monto: USD 1.800 | La cuenta de cobro dice USD 1.600 | Revisar diferencia |
| Servicio prestado | No se adjuntó soporte | Sin respaldo en estos archivos |

**Qué hace**

- Compara montos y fechas de forma exacta, con reglas deterministas probadas con tests.
- Reconoce diferencias legítimas, como comisiones por riel de pago, conversión, anticipos y pagos parciales.
- Muestra siempre el fragmento original del documento para que la persona corrija la lectura.
- Genera una nota estructurada para soporte, copiable o exportable en PDF.
- Emite alertas contextuales, por ejemplo ante un remitente desconocido o un sobrepago.

**Qué no hace**

- No verifica la autenticidad de los documentos.
- No aprueba ni valida soportes, ni muestra probabilidades de desbloqueo.
- No decide bloqueos ni mueve dinero.

## Construido con

- [React 19](https://react.dev/)
- [TypeScript](https://www.typescriptlang.org/)
- [Vite](https://vite.dev/) con [vite-plugin-pwa](https://vite-pwa-org.netlify.app/)
- [Vitest](https://vitest.dev/)
- [ESLint](https://eslint.org/)

## Cómo empezar

### Requisitos previos

- [Node.js](https://nodejs.org/) 18 o superior
- npm (incluido con Node.js)

### Instalación

1. Clona el repositorio.

   ```bash
   git clone https://github.com/YefryAstaiza/Hackathon30x.git
   cd Hackathon30x/app
   ```

2. Instala las dependencias.

   ```bash
   npm install
   ```

3. Inicia el servidor de desarrollo en <http://localhost:5173>.

   ```bash
   npm run dev
   ```

### Scripts disponibles

| Comando | Descripción |
|---|---|
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Verificación de tipos y build de producción |
| `npm run preview` | Vista previa del build |
| `npm test` | Tests del dominio, de los casos sintéticos y de la edición |
| `npm run lint` | Análisis estático con ESLint |

## Estructura

El código separa las reglas de negocio de la interfaz y de los proveedores externos.

| Carpeta | Contenido |
|---|---|
| `src/domain` | Reglas puras: mapa de respaldo, comparación exacta, secuencia de fechas, comisiones por riel, alertas contextuales y nota para soporte |
| `src/application` | Puerto `DocumentExtractor` y edición de documentos ("Editar / Simular otro") |
| `src/adapters` | Casos sintéticos, lector simulado y relacionador de conceptos simulado; un modelo de IA puede implementar el mismo puerto |
| `src/ui` | Pantallas: inicio, centro de ayuda, cuenta pausada y módulo del expediente |
| `documenta` | Propuesta, material de contexto y reseñas usadas como evidencia |

## Guion de demo

1. En **Inicio**, abre el atajo **Expediente de cobro**.
2. **1. Mis Soportes** (caso *Pago parcial*): tres tarjetas en lenguaje cotidiano. *Ver fragmento original* resalta los cuatro datos leídos.
3. **2. Mapa de Respaldo**:
   - **Monto:** el contrato dice USD 1.800 y la cuenta de cobro USD 1.600 (pago parcial). El comprobante llega con USD 3 menos, lo que coincide con la comisión publicada de ACH.
   - **Servicio prestado:** el comprobante no trae memo, por lo que queda como *Sin respaldo en estos archivos*.
   - Aclara en un clic y copia la **nota estructurada para soporte**, o expórtala en PDF.
4. **Alerta de fraude:** un tercero desconocido envía USD 2.400 y aparecen dos alertas de posible triangulación (remitente desconocido y sobrepago).
5. **Simular llamada activa:** recuerda que Belo no llama ni escribe por WhatsApp.
6. **Editar / Simular otro** en el comprobante: con monto 1536 y riel Payoneer se reconoce la comisión del 4% y se muestra la cadena *Northwind → Payoneer → Belo*.

> Las reglas de los rieles están en `src/domain/rails.ts`, con fuente y fecha de consulta. Revísalas antes de cada demo: las tarifas cambian.

## Estado y límites

| Categoría | Detalle |
|---|---|
| **Existente** | Reglas de dominio con tests, casos sintéticos, interfaz del prototipo |
| **Simulado** | Lectura de documentos y relación de conceptos; no usan un modelo de IA real |
| **Hipótesis** | Que ver el mapa antes de enviar soportes reduce la fricción; aún no se midió |
| **Pendiente con Belo** | Qué documentos acepta por país (incluida Colombia) y si le serviría un mapa de respaldo |

Los personajes del prototipo (Camila Andrade, freelancer en Popayán, y su cliente Northwind Digital LLC) son inventados. Cualquier piloto real requiere una revisión separada de consentimiento, retención, borrado y proveedor de IA.

## Hoja de ruta

- [x] Mapa de respaldo con comparación exacta de montos y fechas
- [x] Casos sintéticos y edición de documentos
- [x] Alertas contextuales y nota para soporte
- [ ] Extracción asistida por IA con corrección humana
- [ ] Evaluación con conteos: aciertos, diferencias detectadas, falsos avisos y diferencias no detectadas
- [ ] Comparación contra una lista de verificación manual
- [ ] Validación con Belo y revisión de privacidad antes de cualquier piloto

## Licencia

Aún no se ha definido una licencia para este repositorio. Hasta entonces, todos los derechos están reservados por sus autores.

## Contacto

<div align="center">
  <img src="docs/equipo.jpeg" alt="Equipo INNOVATECH Colombia: Ana Tulande, Laura Cuellar y Yefry Astaiza" width="100%">
</div>

**Equipo INNOVATECH Colombia**, desarrollado en el 30X Hackathon para el reto "Plata sin fronteras".

| Integrante | GitHub |
|---|---|
| Ana Tulande | [@Anamatu11](https://github.com/Anamatu11) |
| Laura Cuellar | [@Laucue](https://github.com/Laucue) |
| Yefry Astaiza | [@YefryAstaiza](https://github.com/YefryAstaiza) |

Repositorio del proyecto: <https://github.com/YefryAstaiza/Hackathon30x>

## Agradecimientos

- [Belo](https://belo.app/) por el reto "Plata sin fronteras" y el material público usado como contexto.
- Quienes comparten reseñas públicas en Google Play, que sirvieron como evidencia exploratoria.
- [Best-README-Template](https://github.com/othneildrew/Best-README-Template) por la estructura de referencia.
