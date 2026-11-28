# Belo Claro — Expediente de cobro (prototipo)

Prototipo del módulo "Expediente de cobro". Solo usa datos sintéticos (Camila Andrade, freelancer en Popayán, y su cliente Northwind Digital LLC son inventados).

## Ejecutar

```bash
npm install
npm run dev     # http://localhost:5173
npm test        # tests del dominio, de los casos sintéticos y de la edición
```

## Estructura

| Carpeta | Contenido |
|---|---|
| `src/domain` | Reglas puras: mapa de respaldo de 3 documentos (la cuenta de cobro es el dato declarado), comparación exacta, secuencia de fechas, comisiones por riel, alertas contextuales y nota para soporte |
| `src/application` | Puerto `DocumentExtractor` y la edición de documentos ("Editar / Simular otro") |
| `src/adapters` | Los 4 casos sintéticos, el lector simulado y el relacionador de conceptos simulado; un modelo de IA puede implementar el mismo puerto |
| `src/ui` | Inicio, centro de ayuda, cuenta pausada y el módulo del expediente (`ui/expediente`) |

## Guion de demo

1. Inicio → atajo **Expediente de cobro**.
2. **1. Mis Soportes** (caso *Pago parcial*): 3 tarjetas en lenguaje cotidiano. *Ver fragmento original* resalta en amarillo los 4 datos leídos.
3. **2. Mapa de Respaldo**:
   - Monto: el contrato dice USD 1.800 y la cuenta de cobro USD 1.600 (pago parcial). El comprobante llega con USD 3 menos, lo que **coincide con la comisión publicada de ACH**.
   - Servicio prestado: el voucher no trae memo → *Sin respaldo en estos archivos*.
   - Aclarar en 1 clic y copiar la **nota estructurada para soporte** (o exportarla en PDF).
4. **Alerta de fraude**: un tercero desconocido envía USD 2.400 → dos alertas de posible triangulación (remitente desconocido y sobrepago).
5. **📞 Simular llamada activa**: belo jamás llama ni escribe por WhatsApp.
6. **Editar / Simular otro** en el comprobante: monto 1536 y riel Payoneer → reconoce la comisión del 4% y muestra la cadena *Northwind → Payoneer → belo*.

Las reglas de los rieles están en `src/domain/rails.ts`, con fuente y fecha de consulta. Revísalas antes de cada demo: las tarifas cambian.

**Sobre la IA:** en este prototipo la lectura y la relación de conceptos están simuladas. Las comparaciones y las alertas son reglas deterministas probadas con tests.
