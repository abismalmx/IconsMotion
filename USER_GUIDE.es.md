# Guía de usuario de IconsMotion

## Qué hace IconsMotion

IconsMotion asocia una imagen de su biblioteca con una carpeta o nota Markdown de la bóveda de Obsidian. Muestra una imagen pequeña en la fila de ese elemento en el Explorador de archivos. Las imágenes de carpeta no se heredan en las notas que contiene. IconsMotion no modifica el contenido de las notas.

## Instalación e inicio

Usa Obsidian 1.5.0 o posterior. Copia una carpeta compilada que contenga `main.js`, `manifest.json` y `styles.css` a `<bóveda>/.obsidian/plugins/iconsmotion/`; después activa IconsMotion en **Ajustes → Complementos de la comunidad**. Para compilar desde el código fuente, sigue los comandos de [README.es.md](README.es.md#desarrollo).

Para empezar, abre el menú contextual de una nota o carpeta en el Explorador y elige **Asignar imagen**. Selecciona una imagen del dispositivo o una que ya esté en la biblioteca. El archivo importado se valida y se copia a la carpeta de imágenes del plugin antes de guardar la asignación.

## Asignaciones y biblioteca

- Cada carpeta y nota tiene su propia asignación. La imagen de una carpeta no se hereda por sus elementos internos.
- En un elemento asignado, el menú ofrece **Cambiar imagen** y **Quitar imagen**. Quitar la asignación conserva la imagen en la biblioteca.
- En **Ajustes → IconsMotion → Biblioteca de imágenes**, cada imagen muestra una miniatura y la cantidad de asignaciones. Selecciona una y pulsa **Asignar al elemento seleccionado** para aplicarla a la selección actual del Explorador.
- Al eliminar una imagen asignada, aparece una confirmación. Si confirmas, se quitan sus asignaciones y la imagen de la biblioteca. Conserva una copia de seguridad de la bóveda si necesitas recuperar archivos borrados.

## Tamaño e idioma

Todos los tamaños son números enteros de 12 a 24 px; el valor inicial es 16 px.

- **Tamaño de los logos** en ajustes controla los elementos sin tamaño individual y las asignaciones nuevas. Los tamaños individuales existentes se conservan.
- **Tamaño de este logo** en la ventana de asignación o cambio afecta solo al elemento. **Usar tamaño predeterminado** elimina su ajuste individual. El tamaño sigue al elemento al renombrarlo o moverlo.
- **Aplicar un tamaño a todos los iconos** cambia el valor predeterminado y elimina los ajustes individuales.

El ajuste **Idioma** ofrece **Automático**, **Inglés** y **Español**. Automático usa el idioma de Obsidian: los códigos que empiezan por `es` usan español; los demás, inglés.

## Formatos y almacenamiento

Se admiten PNG, JPG/JPEG, WebP, GIF y SVG de hasta 10 MiB (10 × 1024 × 1024 bytes). El importador revisa la extensión y el MIME disponible, y después verifica la firma binaria de PNG/JPEG/GIF/WebP. El SVG debe tener una raíz `<svg>` y se rechaza si contiene patrones como scripts, atributos de eventos, URL externas, `foreignObject` o `javascript:`. Este filtro no permite garantizar que todo SVG posible sea inocuo.

Las imágenes se guardan en el directorio de configuración de Obsidian, en `plugins/iconsmotion/images/` (normalmente `.obsidian/plugins/iconsmotion/images/`). `data.json` guarda la biblioteca, asignaciones con rutas relativas a la bóveda, tamaños, idioma y versión del esquema. No guarda contenido de notas ni rutas absolutas del dispositivo. Al importar, IconsMotion elimina metadatos descriptivos comunes como GPS, autor, comentarios y fechas, sin recomprimir las imágenes rasterizadas ni aplanar animaciones GIF/WebP. Conserva los perfiles de color y la orientación necesarios para mantener la apariencia. El proceso es local y la imagen limpia es la que se sincroniza con la bóveda. Esto quita campos de metadatos comunes, no información visible en los píxeles ni datos propietarios desconocidos incrustados por extensiones de formato.

La primera vez que inicies la nueva versión, IconsMotion copiará los ajustes y archivos de imagen guardados por el ID anterior a su nueva carpeta. Conserva la carpeta anterior como respaldo; después de confirmar que la biblioteca se migró correctamente, puedes desactivar y quitar la instalación antigua del plugin.

## Renombrar, eliminar y sincronizar

IconsMotion sigue los eventos de renombrado de Obsidian y actualiza las asignaciones y tamaños individuales de elementos movidos o renombrados, incluidos los descendientes de carpetas. Al borrar una nota o carpeta, quita sus asignaciones y tamaños; los archivos de imagen permanecen en la biblioteca. Al iniciar, limpia referencias inválidas y archivos faltantes de los datos del plugin y puede mostrar un aviso.

La sincronización depende de qué carpetas y archivos de configuración incluya tu sistema de Obsidian Sync. Confirma que se sincronicen `.obsidian/plugins/iconsmotion/` y su carpeta `images/` si quieres los mismos ajustes e imágenes en otros dispositivos. El plugin no tiene un servicio de sincronización propio.

## Solución de problemas

| Síntoma | Revisión |
| --- | --- |
| IconsMotion no aparece | Confirma Obsidian 1.5.0+, que la carpeta se llame `iconsmotion`, que estén los tres archivos de ejecución y que el plugin esté activado. |
| Se rechaza una imagen | Usa una extensión admitida y contenido compatible; el archivo debe medir 10 MiB o menos. En SVG, quita scripts, atributos de eventos, referencias externas u otro contenido bloqueado. |
| La imagen falta al reiniciar | Comprueba que el archivo siga en `plugins/iconsmotion/images/` y revisa si la sincronización o una herramienta de limpieza lo quitó. |
| El elemento no muestra imagen después de moverlo | Espera a que se actualice el Explorador; confirma que el elemento exista y que la asignación aparezca en ajustes. |
| Falla el guardado | Comprueba el espacio disponible y los permisos de la bóveda. Si no se puede guardar un reemplazo, se conserva la asignación anterior. |
| Al borrar una imagen desaparecen varios iconos | Esos elementos compartían la imagen borrada. Impórtala de nuevo y vuelve a asignarla. |

Al informar un problema, incluye la versión de Obsidian, plataforma, pasos para reproducirlo y el mensaje de error sin datos privados. No adjuntes contenido de la bóveda ni imágenes originales sin revisar sus metadatos y confirmar que puedes compartirlas.

## Soporte y seguridad

Cuando el repositorio esté publicado, usa GitHub Issues para errores comunes. Para una posible vulnerabilidad, usa la divulgación privada de GitHub si está activada; no publiques detalles de explotación. Consulta [SECURITY.es.md](SECURITY.es.md) para ver el estado y alcance actuales.

## Licencia y atribución

La licencia personalizada no comercial exige que las copias y forks distribuidos conserven en los ajustes del plugin o pantalla equivalente el crédito visible con solo el usuario: **Creado por abismalmx** en español o **Created by abismalmx** en inglés, enlazado al perfil de GitHub del autor. Las imágenes de muestra tienen términos independientes; consulta los [avisos de terceros](THIRD_PARTY_NOTICES.md).

