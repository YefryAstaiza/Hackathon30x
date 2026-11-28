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
2. Elegir factura, contrato y comprobante de Payoneer → **Leer documentos**.
3. En la factura, la fecha se leyó mal a propósito (2026-03-08). Corregirla a 2026-03-03 comparando con el fragmento resaltado.
4. En el mapa, el contrato dice "STUDIOS": es un error del documento, así que se sugiere pedir una versión corregida al emisor. El monto muestra USD 35,00 de diferencia (comisión) y la fecha, 2 días (acreditación).
5. Elegir las explicaciones y copiar el caso para soporte.

Variante: usar el comprobante sin cliente para ver la sugerencia "Pagó a través de una plataforma".
