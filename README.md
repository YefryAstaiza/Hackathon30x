# Belo Claro — Expediente de cobro

> Prototipo para el reto **Plata sin fronteras** (Belo). Datos 100% sintéticos.

**Belo mueve la plata entre fronteras. Belo Claro hace que ese cobro se pueda explicar.**

## El problema

Camila es diseñadora en Popayán y factura USD 1.800 a un cliente en EE. UU. Le llegan 1.728 USDC, y a veces quien figura como pagador es una plataforma (Payoneer), no su cliente. Si Belo le pide respaldar el origen de esos fondos, tiene que reconstruir sola la historia del cobro.

Lo que dicen los usuarios, según una clasificación exploratoria de 3.569 reseñas negativas de Google Play:

- El dolor más frecuente que un complemento puede atacar es **soporte** (25% de las reseñas negativas).
- Le siguen las **demoras** (11%) y las **comisiones** (4%).

Las fallas técnicas, el login y la verificación de identidad quedan fuera de nuestro alcance.

## La solución: un caso claro en tres momentos

| Momento | Qué hace | Por qué importa |
|---|---|---|
| **1. Antes de cobrar** — *Planea tu cobro* | Compara la comisión publicada y lo que llega por ACH, FedNow, Wire o Payoneer. Avisa si el pago sería devuelto (por ejemplo, pagos de personas mayores a 4.000 USD) | Más barato y con menos rechazos |
| **2. Cuando llega** — *Expediente de cobro* | Lee la cuenta de cobro, el contrato y el comprobante. Arma un **mapa de respaldo**: cada dato declarado, qué documento lo respalda y su estado (Coincide, Revisar diferencia o Sin respaldo) | El usuario sabe qué falta antes de que se lo pidan |
| **3. Cuando algo no cuadra** — *Caso para soporte* | Explica la diferencia (*"USD 72 menos: coincide con la comisión publicada del 4% de Payoneer"*), alerta posibles estafas por triangulación y genera un mensaje listo para pegar en soporte | Menos idas y vueltas (hipótesis) |

### Qué la hace distinta

- **Cadena del cobro:** muestra *Cliente → Payoneer → belo*, en lugar de marcar como error que el ordenante sea la plataforma.
- **Reglas publicadas de cada riel:** comisiones y topes reales de Belo, cada uno con su fuente y fecha.
- **Seguridad sin fricción:** la alerta de triangulación aparece dentro del mapa, solo cuando paga un tercero desconocido o llega más de lo facturado.
- **IA con límites claros:** la IA lee y relaciona conceptos ("branding" con "diseño de marca"). El código compara montos y fechas de forma exacta. La persona corrige y decide.

### Lo que no hace

No aprueba documentos, no verifica autenticidad, no predice desbloqueos, no mueve dinero y nunca sugiere cómo evitar un control (por ejemplo, dividir pagos). Un test lo verifica.

## Probarlo

```bash
npm install
npm run dev     # http://localhost:5173
npm test        # 52 tests del dominio y de los lectores
```

### Guion de demo (3 minutos)

1. **Inicio → "¿Vas a cobrar del exterior?"**: USD 4.500 pagados por *una persona*. Los rieles en dólares muestran "No se acredita", y Payoneer sí se acredita.
2. **Armar expediente**: elegir la cuenta de cobro, el contrato y la acreditación desde Payoneer, y leerlos.
3. **Revisar lo que leímos**: la fecha de la cuenta de cobro se leyó mal (2026-03-08). Se corrige a 2026-03-03 mirando el fragmento resaltado.
4. **Mapa de respaldo**:
   - El contrato dice "STUDIOS": es un error del documento, así que se sugiere pedirle al emisor una versión corregida.
   - Los USD 72 de diferencia coinciden con la comisión publicada de Payoneer.
5. **Caso para soporte**: copiar el mensaje.
6. **Variante en vivo**: *Pegar otro documento de ejemplo → Usar ejemplo* (un Wire). La lectura asistida lo procesa y reconoce la comisión de 20 USD.
7. **Variante de fraude**: elegir *Pago de un tercero*. Aparece la alerta de posible triangulación.

## Cómo está hecho

| Carpeta | Contenido |
|---|---|
| `src/domain` | Reglas puras y probadas: mapa de respaldo, comparación exacta, comisiones por riel (`rails.ts`), alertas (`alerts.ts`), plan de cobro (`plan.ts`), resumen para soporte |
| `src/application` | Puerto `DocumentExtractor` |
| `src/adapters` | Lectores: documentos de demo curados y un lector por reglas para cualquier texto pegado |
| `src/ui` | Pantallas: inicio, planea tu cobro, expediente en 5 pasos, centro de ayuda y cuenta pausada |

**Sobre la IA:** en este prototipo la lectura asistida está **simulada**, con un lector por reglas que señala el fragmento exacto de cada dato. En producción, un modelo de IA implementaría el mismo puerto `DocumentExtractor`, detrás de un backend que proteja la clave. El resto del sistema no cambia.

**Cómo lo puede adoptar Belo:** no requiere integración para probarlo. Las reglas vienen de la documentación pública de Belo (`src/domain/rails.ts`, consultada el 28/11/2026). Las tarifas cambian, así que hay que revisarlas antes de cada demo.

## Privacidad

Solo documentos sintéticos. No se suben archivos ni se guarda nada: todo ocurre en el navegador. Un piloto real requeriría revisar el consentimiento, la retención, el borrado y el proveedor de IA.
