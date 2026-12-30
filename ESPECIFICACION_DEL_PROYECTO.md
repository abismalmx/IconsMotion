# Especificación del proyecto: IconsMotion

## Estado del documento

- **Objetivo:** definir un plugin de Obsidian que muestre imágenes personalizadas junto a carpetas y notas en el Explorador de archivos.
- **Estado:** especificación para implementación; el plugin todavía no está implementado.
- **Idioma de la interfaz:** español.
- **Plataformas:** computadora y celular.
- **Fecha de revisión técnica:** 28 de diciembre de 2026.

## Resumen

IconsMotion permite asignar una imagen a cada carpeta y a cada nota de una bóveda de Obsidian. La imagen se muestra pequeña junto al nombre del elemento en el panel izquierdo, como aparece en la captura proporcionada. No se muestra en pestañas, dentro de la nota ni en otras vistas.

El usuario puede elegir un archivo de imagen desde el dispositivo, reutilizar una imagen de la biblioteca del plugin, cambiar la imagen y quitarla. Las imágenes se copian y organizan en una ubicación oculta dentro de la configuración de Obsidian de la bóveda. El tamaño visible se ajusta mediante una preferencia general.

## Decisiones confirmadas

1. El plugin afecta solo al Explorador de archivos de la izquierda.
2. Se pueden personalizar tanto carpetas como notas.
3. Cada carpeta y nota tiene una asignación independiente. La imagen de una carpeta no se hereda por sus notas.
4. Los elementos se administran mediante una opción de menú contextual para asignar, cambiar o quitar imagen.
5. Al elegir una imagen del dispositivo, el plugin la copia a la bóveda, en una ubicación oculta y organizada.
6. El plugin tendrá una biblioteca o sección para seleccionar imágenes que ya se hayan usado.
7. Debe funcionar en Obsidian de escritorio y móvil.
8. El usuario podrá ajustar el tamaño de visualización del logo.

## Objetivos del MVP

- Hacer reconocibles las carpetas y notas mediante imágenes personalizadas.
- Permitir asignar imágenes con pocos pasos, tanto en computadora como en celular.
- Reutilizar imágenes ya importadas sin crear copias adicionales innecesarias.
- Mantener los archivos visuales fuera de la lista normal de notas y carpetas.
- Conservar asignaciones después de cerrar Obsidian y al sincronizar la bóveda, siempre que el método de sincronización incluya la carpeta de configuración del plugin.

## Fuera del MVP

- Mostrar imágenes en pestañas, títulos de nota, backlinks, búsqueda, grafo u otras vistas.
- Aplicar automáticamente la imagen de una carpeta a sus notas.
- Editar, recortar o convertir las imágenes desde el plugin.
- Descargar imágenes desde internet o enviar contenido a servicios externos.
- Sincronización propia: el plugin guarda sus archivos en la bóveda y deja que el sistema de sincronización configurado por la persona los transporte.

## Requisitos funcionales

### RF-01. Asignar una imagen a una carpeta

En el menú contextual de una carpeta del Explorador, ofrecer **Asignar imagen**. Al seleccionarlo, permitir elegir una imagen nueva del dispositivo o una imagen de la biblioteca de IconsMotion.

**Aceptación:** al terminar, la imagen aparece al lado del nombre de esa carpeta; no cambia las imágenes de sus notas o subcarpetas.

### RF-02. Asignar una imagen a una nota

En el menú contextual de una nota del Explorador, ofrecer **Asignar imagen** con las mismas opciones de importación y biblioteca.

**Aceptación:** solo la nota elegida recibe la imagen.

### RF-03. Cambiar o quitar una imagen

Cuando un elemento ya tenga imagen, el menú debe permitir **Cambiar imagen** y **Quitar imagen**.

**Aceptación:** cambiar actualiza la imagen visible. Quitar elimina la asignación del elemento y restaura su aspecto normal.

### RF-04. Biblioteca de imágenes

Agregar una sección de **Biblioteca de imágenes** en los ajustes del plugin. Mostrar las imágenes importadas en una cuadrícula con miniatura y nombre de archivo. Desde cada elemento de la biblioteca se debe poder asignar la imagen a una carpeta o nota seleccionada en el Explorador, o elegirla desde el menú contextual de ese elemento.

La biblioteca debe permitir eliminar una imagen que ya no esté asignada. Si está en uso, informar al usuario antes de eliminarla y explicar que las asignaciones afectadas quedarán sin imagen.

**Aceptación:** se puede elegir una imagen previamente importada sin volver a seleccionarla ni duplicarla. Una imagen puede reutilizarse en varias carpetas y notas.

### RF-05. Importación y formatos

Permitir elegir archivos de imagen desde el selector de archivos del sistema en escritorio y móvil. El MVP debe aceptar PNG, JPG/JPEG, WebP, GIF y SVG. Mostrar transparencias correctamente cuando el archivo las incluya; los JPG no admiten transparencia.

Validar el tipo y el tamaño de archivo antes de copiarlo. Ante archivo no compatible o error de lectura/escritura, mostrar un aviso en español y no guardar una asignación rota. No interpretar SVG como HTML ni insertarlo como código en el documento.

### RF-06. Tamaño visible

En los ajustes, proporcionar un control general de tamaño para todas las imágenes mostradas en el Explorador.

**Propuesta técnica:** control deslizante de 12 a 40 px, valor inicial de 20 px. Respetar el tamaño de fila que usa el tema de Obsidian y evitar que el logo cambie la altura de la fila o recorte el nombre.

### RF-07. Mantener asignaciones al renombrar o mover elementos

Las asignaciones deben asociarse a la ruta actual del archivo o carpeta y actualizarse cuando Obsidian informa un cambio de ruta. Si se elimina definitivamente un elemento, retirar su asignación. Si se mueve a la papelera de Obsidian, conservar datos solo si el evento de Obsidian permite restaurarlos de forma segura; de lo contrario, limpiar la asignación huérfana al confirmar que ya no existe.

### RF-08. Panel de archivo

Renderizar la imagen como elemento decorativo pequeño junto al nombre en el Explorador. Mantener el nombre, el estado expandido/contraído de carpetas, los indicadores nativos y la navegación existentes.

**Aceptación:** no aparecen imágenes dentro del editor, en pestañas ni en vistas distintas del Explorador.

## Flujos de usuario

### Asignar desde el menú contextual

1. La persona abre el menú contextual de una carpeta o nota.
2. Elige **Asignar imagen**.
3. Selecciona **Elegir archivo** o una imagen existente de la biblioteca.
4. Si seleccionó archivo, el plugin valida y copia la imagen a su biblioteca oculta.
5. El plugin guarda la asignación y actualiza el Explorador.
6. Si la operación falla, la asignación anterior permanece intacta y se muestra un aviso claro.

### Reutilizar una imagen

1. La persona abre el menú contextual del elemento.
2. Elige **Asignar imagen** y luego una imagen de la biblioteca.
3. El plugin guarda la referencia a la imagen existente, sin duplicar el archivo.

### Cambiar o quitar

1. La persona abre el menú contextual del elemento personalizado.
2. Elige **Cambiar imagen** o **Quitar imagen**.
3. El Explorador actualiza la fila inmediatamente.

## Interfaz y textos

- **Asignar imagen**
- **Cambiar imagen**
- **Quitar imagen**
- **Elegir archivo**
- **Biblioteca de imágenes**
- **Tamaño de los logos**
- Estado vacío: **Todavía no hay imágenes. Asigna una imagen a una carpeta o nota para agregarla.**
- Error de formato: **Este archivo no parece ser una imagen compatible.**
- Error de almacenamiento: **No se pudo guardar la imagen en la bóveda. Comprueba el espacio disponible e inténtalo de nuevo.**
- Eliminación en uso: **Esta imagen está asignada a {cantidad} elementos. Si la eliminas, esos elementos dejarán de mostrarla.**

## Datos y almacenamiento

### Ubicación propuesta

Guardar los archivos importados en:

```text
.obsidian/plugins/iconsmotion/images/
```

La carpeta `.obsidian` contiene la configuración de Obsidian y normalmente no se muestra como carpeta corriente en el Explorador. Mantener las imágenes bajo el directorio propio de IconsMotion permite identificar su propietario, reducir el desorden de adjuntos y evitar mezclarlas con las notas.

### Registro de datos

Guardar mediante la API de datos del plugin un JSON con:

- Versión del esquema para futuras migraciones.
- Tamaño visible general en píxeles.
- Biblioteca de imágenes: identificador estable, nombre original, ruta relativa en la biblioteca y formato.
- Asignaciones: ruta de carpeta o nota → identificador de imagen.

No guardar rutas absolutas de la computadora. No guardar contenido de notas. Para nombres de archivo generados, usar identificadores estables y evitar colisiones; conservar el nombre original solo como etiqueta visible.

### Borrado y mantenimiento

- Al quitar una asignación, no borrar automáticamente el archivo de la biblioteca: puede usarse en otro elemento.
- Ofrecer eliminar de biblioteca solo si ya no está asignada o tras mostrar confirmación sobre las asignaciones existentes.
- Al iniciar, validar que las referencias apunten a archivos existentes; informar y limpiar referencias inválidas sin bloquear el Explorador.

## Compatibilidad, rendimiento y accesibilidad

- Soportar escritorio, Android e iOS.
- Usar APIs de Obsidian y del navegador disponibles en móvil; no depender de APIs de Node.js o Electron.
- Usar API de menús de archivo para añadir acciones al menú contextual.
- La imagen debe ajustarse con CSS al tamaño configurado, usar `object-fit: contain` y no distorsionar el logo.
- Mantener contraste y legibilidad del nombre en temas claros y oscuros.
- Proporcionar texto alternativo o etiqueta accesible al logo si no es puramente decorativo; si es decoración, marcarlo como tal para tecnologías de asistencia.
- No bloquear la carga del Explorador mientras se leen imágenes. Las miniaturas no deben escalarse repetidamente en cada actualización de interfaz.
- Mantener el funcionamiento normal aunque falte una imagen, una carpeta se renombre o el archivo de configuración esté incompleto.

## Privacidad y seguridad

- Todo se procesa localmente en la bóveda; no hay cuentas, telemetría ni servicios remotos.
- Al importar imágenes, eliminar metadatos identificables comunes de PNG, JPEG, WebP, GIF y SVG sin recomprimir píxeles rasterizados ni perder fotogramas o controles de animación. Conservar perfiles de color y la orientación necesaria para mantener la apariencia. Todo el saneamiento se ejecuta localmente; documentar que no elimina información visible en los píxeles ni extensiones propietarias desconocidas.
- Validar extensión y tipo de imagen, manejar nombres de forma segura y almacenar dentro de la carpeta propia del plugin usando la API de archivos de Obsidian.
- No confiar únicamente en el atributo `accept` del selector: validar de nuevo tras elegir el archivo.
- No reutilizar código de OmniSync sin una decisión explícita. Su repositorio declara licencia PolyForm Noncommercial 1.0.0, que restringe el uso comercial; aquí se usa únicamente como referencia del enfoque de guardar datos bajo `.obsidian/plugins/`.

## Arquitectura recomendada

Plugin TypeScript pequeño con responsabilidades separadas:

- **Plugin principal:** cargar ajustes, registrar eventos, inicializar los módulos y limpiar recursos al desactivar.
- **Gestor de asignaciones:** leer/escribir el mapa de rutas y responder a renombrados, movimientos y borrados.
- **Biblioteca de imágenes:** importar, validar, listar y borrar imágenes mediante la API de bóveda.
- **Integración con Explorador:** añadir acciones de menú contextual y aplicar/quitar los elementos visuales en las filas de archivo.
- **Ajustes:** controlar el tamaño y mostrar la biblioteca reutilizable.
- **Estilos:** usar variables de Obsidian y clases propias con prefijo `iconsmotion-`, sin depender de selectores frágiles de temas.

No se proponen dependencias externas para el MVP. La API de Obsidian y las APIs estándar del navegador cubren el alcance.

## Investigación técnica y referencias

Verificado el 28 de diciembre de 2026.

| Fuente | Hallazgo | Decisión para IconsMotion |
|---|---|---|
| [Documentación oficial: menús contextuales](https://docs.obsidian.md/plugins/ui/context-menus) | La API de Obsidian permite añadir acciones a menús de archivo mediante el evento `file-menu`. | Usar el menú contextual del archivo/carpeta para asignar, cambiar y quitar imágenes. |
| [Documentación oficial: desarrollo móvil](https://docs.obsidian.md/plugins/mobile) y [guía móvil](https://docs.obsidian.md/Plugins/Getting%20started/Mobile%20development) | La compatibilidad móvil requiere evitar APIs de Node/Electron no disponibles y considerar diferencias de Android/iOS. | Usar API de bóveda/archivos de Obsidian y selector de archivos web; declarar soporte móvil. |
| [Documentación oficial: ajustes](https://docs.obsidian.md/plugins/ui/settings) | La API de configuración permite guardar preferencias del plugin; la API declarativa documentada requiere Obsidian 1.13.0. | Para un plugin pequeño, usar controles compatibles con la versión mínima elegida o documentar claramente el mínimo. No exigir 1.13.0 sin necesidad. |
| [Repositorio OmniSync de abismalmx](https://github.com/abismalmx/omnisync) | README consultado: instala el plugin bajo `.obsidian/plugins/omnisync/`; declara PolyForm Noncommercial 1.0.0. | Referencia conceptual para organización oculta dentro de `.obsidian`; no reutilizar código ni dependencias del repositorio. |

## Dependencias

No hacen falta dependencias de terceros para el MVP. El proyecto debe usar la biblioteca oficial de tipos/API de Obsidian para compilar el plugin. La licencia y versiones exactas de desarrollo se deben verificar al iniciar la implementación, antes de fijarlas en el proyecto.

## Plan de implementación

1. Crear el esqueleto del plugin y fijar identificador, versión mínima de Obsidian y metadatos.
2. Implementar carga/guardado de datos, biblioteca oculta e importación validada desde selector web.
3. Implementar acciones de menú contextual para carpetas y notas.
4. Renderizar imágenes en filas del Explorador y asegurar actualización tras asignar, cambiar, quitar, mover o renombrar.
5. Crear ajustes de tamaño y sección visual de biblioteca reutilizable.
6. Revisar temas claro/oscuro, comportamiento móvil, errores y compatibilidad con bóvedas existentes.

## Definición de terminado

- Se puede asignar, cambiar y quitar una imagen a cualquier carpeta y nota desde el Explorador.
- Se pueden importar imágenes desde computadora y celular.
- Los archivos quedan dentro de `.obsidian/plugins/iconsmotion/images/` y no aparecen como notas o adjuntos corrientes en el Explorador.
- La biblioteca permite reutilizar imágenes sin duplicar el archivo.
- El tamaño se ajusta en ajustes y el valor persiste al reiniciar Obsidian.
- La UI solo modifica la lista del Explorador y no rompe sus nombres, acciones ni temas.
- Los errores de formato, lectura, escritura y referencias ausentes se informan en español sin dejar asignaciones rotas.

## Supuestos pendientes de validación durante implementación

- El identificador final será `iconsmotion`, coherente con el nombre de la carpeta de trabajo.
- El control general de tamaño tendrá rango 12–40 px y valor inicial de 20 px; el desarrollador puede ajustar estos valores tras comprobar la fila nativa de Obsidian en escritorio y móvil.
- No se establece límite máximo de archivo en producto hasta medir un umbral que funcione bien en teléfonos; la implementación debe prevenir cargas claramente excesivas y mostrar el límite elegido.
- La carpeta de configuración del plugin debe formar parte del alcance de la sincronización que use la persona para conservar biblioteca y asignaciones entre dispositivos. IconsMotion no puede garantizarlo si otro sistema excluye `.obsidian`.
