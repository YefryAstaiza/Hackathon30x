# Belo Claro — Expediente de cobro (prototipo)

Prototipo del MVP "Expediente de cobro". Solo usa documentos sintéticos.

## Ejecutar

```bash
npm install
npm run dev     # http://localhost:5173
npm test        # tests del dominio y del adaptador
```

## Estructura

| Carpeta | Contenido |
|---|---|
| `src/domain` | Reglas puras: comparación exacta de montos y fechas, cadena del pago, mapa de respaldo, resumen para soporte |
| `src/application` | Puerto `DocumentExtractor` (lectura de los 4 campos) |
| `src/adapters` | Documentos sintéticos y extractor simulado; un extractor con IA puede implementar el mismo puerto |
| `src/ui` | Pantallas: inicio, centro de ayuda, cuenta pausada y flujo del expediente en 5 pasos |

## Guion de demo

1. Inicio → **Armar expediente** sobre el cobro de Northwind Studio.
2. Elegir la cuenta de cobro, el contrato y la acreditación del retiro desde Payoneer → **Leer documentos**.
3. En la cuenta de cobro, la fecha se leyó mal a propósito (2026-03-08). Corregirla a 2026-03-03 comparando con el fragmento resaltado.
4. En el mapa:
   - El contrato dice "STUDIOS": es un error del documento, así que se sugiere pedir una versión corregida al emisor.
   - El monto muestra USD 72,00 de diferencia, que **coincide con la comisión publicada del 4%** del retiro desde Payoneer, con su fuente y fecha.
   - La fecha muestra 2 días de diferencia (acreditación).
5. Elegir las explicaciones y copiar el caso para soporte.

Variantes:

- **Transferencia ACH:** la diferencia de USD 3,00 coincide con la comisión publicada de ACH.
- **Comprobante sin cliente:** sugiere "Pagó a través de una plataforma", sin alerta.
- **Pago de un tercero:** John Miller paga de más → alerta de **posible triangulación** en la fila del pagador.

Las reglas de los rieles están en `src/domain/rails.ts`, con fuente y fecha de consulta. Revísalas antes de cada demo: las tarifas cambian.
