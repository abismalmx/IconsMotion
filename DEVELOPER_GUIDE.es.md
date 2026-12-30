# Guía para desarrolladores de IconsMotion

## Estructura del proyecto

La raíz del proyecto es el árbol activo del código fuente. `github/` es la copia autocontenida de publicación que se prepara para revisión; los cambios normalmente se hacen en la raíz activa y después se actualiza esa carpeta.

| Ruta | Función |
| --- | --- |
| `src/main.ts` | Ciclo de vida del plugin, registro de ajustes, eventos de la bóveda, acciones de menús contextuales y conexión entre interfaz y servicio. |
| `src/service.ts` | Operaciones serializadas de datos y biblioteca, escritura/borrado de imágenes, caché de URL, asignaciones y limpieza inicial. |
| `src/model.ts` | Tipos, valores iniciales, esquema 2, saneamiento, actualización de rutas y planificación de limpieza. |
| `src/validation.ts` | Validación de metadatos, tamaño, firmas binarias y SVG. |
| `src/metadata.ts` | Eliminación sin pérdida y específica por formato de metadatos descriptivos comunes; conserva animación y datos necesarios para la apariencia. |
| `src/explorer.ts` | Añade y quita imágenes decorativas de filas del Explorador y administra observadores/caché. |
| `src/modals.ts`, `src/settings.ts` | Ventana de asignación e interfaz de ajustes/biblioteca. |
| `src/texts.ts` | Textos de interfaz en español e inglés. |
| `src/targets.ts`, `src/file-picker.ts` | Elementos admitidos de la bóveda y selector de archivos del navegador. |
| `tests/` | Pruebas de modelo, servicio, traducciones y validación ejecutadas con Node. |
| `assets/iconsmotion-logo.webp` | Imagen de marca propia incrustada en el bundle como data URI. |
| `imagenes-de-prueba/` | Ejemplos de formatos y gráficos derivados de Twemoji. La atribución y aviso CC BY 4.0 están junto a ellos. |
| `main.js` | Bundle de ejecución generado y requerido por Obsidian; no editarlo manualmente. |

## Arquitectura y flujo de datos

```mermaid
flowchart LR
  User --> UI[Menú contextual, ventana y ajustes]
  UI --> Validation[Validación de metadatos y contenido]
  Validation --> Service[Servicio serializado de imágenes y datos]
  Service --> Files[Adaptador de bóveda: plugin images/]
  Service --> Json[Datos del plugin en Obsidian: data.json]
  Json --> Explorer[Renderizado del Explorador]
  Files --> Explorer
  VaultEvents[Eventos de renombrado/borrado] --> Service
```

`src/main.ts` carga los datos, migra los ajustes e imágenes del ID anterior si hace falta, construye el servicio con el adaptador de la bóveda de Obsidian, registra la pestaña de ajustes y eventos del Explorador, y valida las referencias guardadas al iniciar. Una imagen elegida del dispositivo se valida antes de que `service.ts` la escriba en `vault.configDir/plugins/iconsmotion/images/`. La biblioteca usa un identificador estable y una ruta relativa; las asignaciones relacionan rutas de la bóveda con esos identificadores. Los datos se guardan mediante la API de Obsidian. `service.ts` encola mutaciones para evitar que acciones concurrentes mezclen escrituras.

Al renombrar, `src/model.ts` actualiza claves de asignaciones y tamaños del elemento y sus descendientes. Al borrar, elimina esas claves. El renderizador del Explorador observa los cambios en el DOM de Obsidian y añade imágenes decorativas sin interferir con la interacción nativa. `onunload` desconecta observadores y quita elementos/estilos propios.

## Datos y límites de seguridad

El plugin no guarda contenido de notas, rutas absolutas del dispositivo, cuentas ni telemetría. El código inspeccionado no realiza solicitudes de red. Durante la importación, `src/metadata.ts` elimina metadatos identificables comunes de PNG, JPEG, WebP, GIF y SVG sin decodificar ni recomprimir píxeles rasterizados. Conserva perfiles de color, orientación y datos de animación necesarios para mantener la apariencia. `src/validation.ts` comprueba firmas de PNG/JPEG/GIF/WebP y filtra patrones SVG; la interfaz usa elementos de imagen y no inserta el marcado SVG en el DOM. Esto no es un saneador SVG completo ni garantiza la eliminación de metadatos propietarios desconocidos.

Invariantes importantes al contribuir:

- Valida importaciones antes de escribir y conserva la asignación anterior si falla el almacenamiento.
- Mantén las rutas de biblioteca dentro de la carpeta propia de imágenes y las rutas de elementos relativas a la bóveda.
- No insertes SVG o nombres del usuario como HTML.
- Mantén cubiertos con pruebas los cambios de esquema, servicio y limpieza.
- Revoca object URLs y desconecta observadores al desmontar el plugin.

Consulta [SECURITY.es.md](SECURITY.es.md) para el alcance de los análisis y los límites restantes.

## Compilar y probar

Requisitos: Node.js compatible con `--experimental-strip-types` (lo usa el comando de pruebas), npm y las definiciones de Obsidian instaladas mediante el lockfile.

```sh
npm ci
npm run dev
npm run typecheck
npm test
npm run build
```

`npm run dev` inicia esbuild en modo observación y escribe `main.js` con mapas de fuente inline. Se detiene con Ctrl+C. `npm run typecheck` ejecuta `tsc --noEmit` en `src/` y `tests/`. `npm test` usa el ejecutor integrado de Node sobre `tests/*.test.ts`. `npm run build` verifica tipos y genera `main.js` de producción desde `src/main.ts` (minificado y sin mapa de fuente). No genera `manifest.json` ni `styles.css`; esos archivos se copian junto al bundle.

Las pruebas cubren comportamiento de modelo, servicio, traducciones y validación con objetos de prueba. No ejecutan Obsidian ni demuestran compatibilidad con todos los dispositivos móviles, escritorios o temas. El README registra emulación móvil en Obsidian 1.16.2, no pruebas en dispositivos físicos.

GitHub Actions ejecuta la comprobación de tipos, las pruebas y la compilación de producción en cada push a `main` y en solicitudes de cambios. CodeQL analiza el código y OSV-Scanner revisa las dependencias en pushes, solicitudes de cambios, etiquetas y cada semana. La comprobación de OSV exclusiva para solicitudes de cambios aparece como omitida en los pushes; es lo esperado.

## Dependencias y publicación

El único manifiesto de dependencias es `package.json`, con `package-lock.json`; todos los paquetes listados se usan para desarrollo/compilación. Las API de Obsidian son externas al bundle. La configuración Renovate está en `renovate.json`; podrá proponer actualizaciones npm cuando la app tenga acceso al repositorio y complete la incorporación.

Para publicar, genera `main.js` de producción, inclúyelo con `manifest.json` y `styles.css`, y mantén sincronizadas las versiones de `manifest.json` y `versions.json`. Revisa la carpeta de publicación y los documentos de seguridad/licencia. No incluyas `node_modules/`, datos locales de bóvedas ni credenciales privadas.

## Contribuciones

Los cambios de comportamiento en modelo/servicio/validación deben incluir pruebas específicas, los textos visibles deben actualizarse en ambos idiomas y deben conservarse los invariantes de seguridad anteriores. Mantén `main.js` generado sincronizado con el código fuente al preparar el plugin. La licencia personalizada no comercial exige a los forks distribuidos conservar el crédito visible; consulta [LICENSING.md](LICENSING.md).

