<div align="center">

<img src="assets/iconsmotion-logo.webp" alt="Logotipo de IconsMotion" width="150" />

# IconsMotion

[English README](README.md)

</div>

IconsMotion es un plugin de Obsidian que muestra una imagen personalizada junto a cada carpeta o nota Markdown seleccionada en el Explorador de archivos. Guarda imágenes y asignaciones en la bóveda local y funciona en escritorio y móvil.

## Funciones

- Asigna, cambia y quita imágenes desde el menú contextual de una nota o carpeta.
- Reutiliza imágenes de una biblioteca sin crear copias duplicadas.
- Define un tamaño predeterminado, uno individual o aplica un tamaño a todos los iconos (12–24 px; valor inicial: 16 px).
- Elige idioma automático, inglés o español.
- Importa PNG, JPG/JPEG, WebP, GIF y SVG de hasta 10 MB.

## Requisitos e instalación

- Obsidian 1.5.0 o posterior en escritorio, Android o iOS.
- Para instalar manualmente, copia la carpeta del plugin a `<bóveda>/.obsidian/plugins/iconsmotion/`. Debe contener `main.js`, `manifest.json` y `styles.css`. Activa IconsMotion en **Ajustes → Complementos de la comunidad**.
- Para compilar desde el código fuente, instala Node.js y npm, ejecuta `npm ci` y después `npm run build`. El punto de entrada generado es `main.js` en la raíz del proyecto.

## Guías

- [Guía de usuario](USER_GUIDE.es.md) · [User guide](USER_GUIDE.md)
- [Guía para desarrolladores](DEVELOPER_GUIDE.es.md) · [Developer guide](DEVELOPER_GUIDE.md)
- [Seguridad](SECURITY.es.md) · [Security](SECURITY.md)
- [Avisos de terceros](THIRD_PARTY_NOTICES.md)

## Privacidad y límites

El código del plugin no realiza solicitudes de red ni usa cuentas o telemetría. Al importar, IconsMotion elimina metadatos identificables comunes de los formatos admitidos sin recomprimir los píxeles ni aplanar las animaciones. Conserva los perfiles de color y la orientación para mantener la apariencia. Todo se procesa localmente. Los filtros SVG rechazan varios patrones de contenido activo o remoto, pero no constituyen una garantía general de seguridad XML. Consulta la [guía de seguridad](SECURITY.es.md).

El manifiesto declara soporte móvil. La comprobación de interfaz documentada usó emulación móvil de Obsidian 1.16.2; no se probaron dispositivos Android o iOS físicos. El código y los recursos propios usan los términos personalizados no comerciales de [`LICENSE`](LICENSE), que exigen conservar un crédito visible del autor en las copias distribuidas. Solicitudes de permiso comercial: `abismalmx.splurge748@8shield.net`. Los gráficos de muestra derivados de Twemoji tienen términos CC BY 4.0 y atribución en `imagenes-de-prueba/LEEME.md`. Consulta [`LICENSING.md`](LICENSING.md) para conocer alcance y detalles.

## Desarrollo

```sh
npm ci
npm run dev       # observa cambios y vuelve a generar main.js
npm run typecheck
npm test
npm run build     # verifica tipos y crea main.js de producción
```

Consulta la [guía para desarrolladores](DEVELOPER_GUIDE.es.md) para conocer los módulos y el flujo de trabajo. Informa problemas en [GitHub Issues](https://github.com/abismalmx/IconsMotion/issues).

