# Política de seguridad

## Informar una vulnerabilidad

No publiques detalles de explotación en un issue público. Informa vulnerabilidades mediante la función de divulgación privada de GitHub. Si deja de estar disponible, contacta al responsable en `abismalmx.splurge748@8shield.net` con una descripción breve, versión afectada, impacto y pasos para reproducir. No incluyas contenido de la bóveda, imágenes originales ni credenciales. El responsable debería confirmar recepción, evaluar el impacto, preparar una corrección y coordinar la divulgación cuando exista una vía práctica de actualización.

## Alcance y modelo de seguridad

IconsMotion es un plugin local de Obsidian. El código inspeccionado usa las API de la bóveda y del plugin de Obsidian, y API del navegador para leer una imagen elegida por el usuario, validarla, escribirla en el directorio de configuración del plugin y mostrarla en el Explorador de archivos. El código no incluye cuentas, telemetría ni solicitudes de red. Obsidian y el sistema operativo forman parte de la base de confianza.

El plugin guarda bytes de imágenes bajo `vault.configDir/plugins/iconsmotion/images/` y ajustes/asignaciones en los datos del plugin de Obsidian (`data.json`). Guarda rutas relativas de elementos, identificadores de imagen, nombres visibles, formatos, tamaños e idioma. No guarda intencionalmente el contenido de notas ni rutas absolutas del dispositivo. Al importar, `src/metadata.ts` elimina metadatos identificables comunes como GPS, autor, comentarios y fechas de PNG, JPEG, WebP, GIF y SVG, sin recomprimir píxeles rasterizados ni aplanar animaciones. Conserva perfiles de color y orientación cuando hacen falta para mantener la apariencia. El procesamiento es local. Pueden permanecer metadatos propietarios desconocidos y la información visible en los píxeles no cambia.

## Controles implementados y límites

| Área | Evidencia en el código | Límite |
| --- | --- | --- |
| Límites de importación | `src/validation.ts` limita cada archivo a 10 MiB y comprueba coherencia de extensión/MIME. Verifica firmas PNG, JPEG, GIF y WebP. | Esto no protege frente a toda entrada malformada del decodificador ni frente a todos los casos de agotamiento de recursos. |
| Eliminación de metadatos | `src/metadata.ts` elimina segmentos/chunks descriptivos comunes y metadatos SVG mientras conserva animación, color y orientación. | Pueden permanecer metadatos propietarios desconocidos. El contenido de los píxeles no cambia, por lo que siguen visibles texto, rostros o pistas de ubicación que aparezcan en la imagen. |
| Entrada SVG | Exige raíz `<svg>`; un filtro de patrones rechaza scripts, atributos de eventos, `foreignObject`, patrones HTML incrustado, `javascript:`, declaraciones de entidades, `@import`, algunas URL externas y `data:text/html`. | La búsqueda de patrones no es un saneador XML completo según estándares. Se muestra SVG con `<img>`, no se inserta como marcado. |
| Datos/rutas guardados | `src/model.ts` valida identificadores, rutas de biblioteca y de bóveda, tamaños y ajustes; la limpieza inicial elimina referencias inválidas o faltantes. | El plugin no protege la bóveda frente a otros programas locales ni frente a un proceso de Obsidian comprometido. |
| Escrituras y errores | `src/service.ts` serializa mutaciones y conserva la asignación anterior si falla un reemplazo antes de confirmarse. | Fallos de disco, corrupción de la bóveda o cambios externos aún pueden causar pérdidas; conserva las copias de seguridad habituales. |
| Integración de interfaz | `src/explorer.ts` usa imágenes decorativas, almacena en caché URL y limpia observadores y elementos al descargar. | El DOM puede cambiar entre versiones/temas de Obsidian; la emulación móvil no cubre dispositivos físicos. |
| Red | No se encontró código de solicitudes de red en el código inspeccionado del plugin. | Obsidian, otros plugins, el sistema operativo y servicios de sincronización elegidos por el usuario pueden comunicarse por separado. |

## Verificación y evidencia de auditoría

El 2026-12-29 se ejecutaron análisis locales del sistema de archivos. En el directorio de trabajo, Gitleaks 8.30.1 analizó archivos, incluido `node_modules/`, y no informó hallazgos. TruffleHog 3.101.0 analizó ese directorio sin verificar credenciales: informó cero resultados verificados y seis coincidencias URI sin verificar en ejemplos de declaraciones de `node_modules/@types/node`; son ejemplos de dependencias de desarrollo, no credenciales del proyecto. OSV-Scanner 2.8.1 analizó el `package-lock.json` reconocido y no encontró problemas conocidos entre los 41 paquetes detectados. Un análisis separado de la raíz de publicación `github/` no encontró coincidencias de Gitleaks, no informó resultados verificados ni sin verificar de TruffleHog y no detectó problemas OSV en su lockfile de 41 paquetes.

El directorio de trabajo original no tiene metadatos `.git`, así que no se pudo analizar su estado previo staged/untracked ni ningún historial anterior a la publicación. El historial del repositorio publicado se analizó por separado con Gitleaks y TruffleHog. Estos análisis locales no demuestran el estado de las alertas de GitHub.

El repositorio público es [abismalmx/IconsMotion](https://github.com/abismalmx/IconsMotion). El `SECURITY.md` de su raíz es la política de seguridad. Están activadas la divulgación privada de vulnerabilidades, las alertas y actualizaciones de seguridad de Dependabot, secret scanning y push protection. `.github/workflows/codeql.yml` configura CodeQL avanzado; su última ejecución terminó correctamente y no hay alertas abiertas. La configuración de Renovate está presente, pero no se han confirmado el acceso/incorporación de la app ni la actividad del bot.

## Proceso de respuesta

El responsable debería confirmar recepción de un informe privado, verificar versión e impacto, reproducirlo sin pedir datos sensibles de la bóveda, preparar y revisar una corrección, y publicar un aviso o nota de versión cuando haya una solución disponible. Debe coordinar el momento de divulgación con quien informó el problema. Si se expone una credencial, debe revocarse o rotarse pronto y evaluarse si hace falta limpiar el historial Git. No se ha verificado un canal automatizado ni un compromiso de tiempo de respuesta.

