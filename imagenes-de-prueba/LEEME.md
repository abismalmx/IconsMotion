# Imágenes de prueba para IconsMotion

Carpeta con imágenes seguras para probar el plugin **IconsMotion**. **Todas tienen fondo transparente** (sin fondo) y están pensadas para asignarlas a carpetas y notas desde el menú contextual.

## Contenido

Hay 8 iconos disponibles en cuatro formatos (PNG, WebP, GIF y SVG), más un **GIF animado** de prueba (`gif/estrella-animada.gif`) que pulsa en bucle y conserva el fondo transparente:

| Icono | Archivo base | Formato original | Código |
|---|---|---|---|
| 🌟 Estrella | `estrella` | SVG | `1f31f` |
| 🪐 Planeta | `planeta` | SVG | `1fa90` |
| 🦊 Zorro | `zorro` | SVG | `1f98a` |
| 🐙 Pulpo | `pulpo` | SVG | `1f419` |
| 📁 Carpeta | `carpeta` | SVG | `1f4c1` |
| 📝 Nota | `nota` | SVG | `1f4dd` |
| 🔒 Candado | `candado` | SVG | `1f512` |
| 🎨 Paleta | `paleta` | SVG | `1f3a8` |

Estructura:

```text
imagenes-de-prueba/
├── png/
│   ├── estrella.png
│   ├── planeta.png
│   ├── zorro.png
│   ├── pulpo.png
│   ├── carpeta.png
│   ├── nota.png
│   ├── candado.png
│   ├── paleta.png
│   └── transparencia-parcial.png   (creación propia; incluye zonas semitransparentes)
├── webp/   (los 8 iconos, con canal alfa sin pérdida)
├── gif/    (los 8 iconos con transparencia + estrella-animada.gif animado)
├── svg/    (los 8 iconos originales)
├── Twemoji-LICENSE-GRAPHICS.txt
└── LEEME.md
```

Todas las imágenes rasterizadas miden **256 × 256 px** y pesan pocos kilobytes (el archivo más grande es el GIF animado, de unos 53 KB, muy por debajo del límite de 10 MB del plugin).

**No se incluyen archivos JPG** porque ese formato no admite transparencia: cualquier JPG tendría un fondo sólido. El plugin sigue aceptando JPG si quieres probar ese formato con una imagen tuya.

## Origen y licencia

Los 8 iconos provienen de **Twemoji**, un conjunto de emojis de código abierto:

- Repositorio oficial: <https://github.com/jdecked/twemoji>
- Ruta de los gráficos: `assets/svg/` del repositorio
- Licencia de los gráficos: **CC BY 4.0** (texto completo en `Twemoji-LICENSE-GRAPHICS.txt`)
- Atribución requerida: *Gráficos de Twemoji (<https://github.com/jdecked/twemoji>), licencia CC BY 4.0. Modificados por IconsMotion: rasterizados a PNG y convertidos a WebP y GIF.*

Los SVG son los archivos oficiales descargados sin modificar; los PNG, WebP y GIF se generaron localmente a partir de esos SVG (ver más abajo). `transparencia-parcial.png` es una creación original generada localmente para este proyecto y se dedica al dominio público (CC0).

### URLs de origen y SHA-256 de cada SVG original

| Archivo | URL de origen | SHA-256 |
|---|---|---|
| `estrella` | <https://raw.githubusercontent.com/jdecked/twemoji/main/assets/svg/1f31f.svg> | `417f2724229cce0e9f529aab4634f23e7d2a2fc517ac7c2dd63962f529759d2d` |
| `planeta` | <https://raw.githubusercontent.com/jdecked/twemoji/main/assets/svg/1fa90.svg> | `a99d79f9e992ee50787ec16a3d7834943b1fb67f6c511979792f47326c4d0a37` |
| `zorro` | <https://raw.githubusercontent.com/jdecked/twemoji/main/assets/svg/1f98a.svg> | `5b5b42dd21db3a10ad01b079ccd22da94aa5a00a216fcef3052020354f6a5580` |
| `pulpo` | <https://raw.githubusercontent.com/jdecked/twemoji/main/assets/svg/1f419.svg> | `92d125d9c4c2d7e7d8ff450d0fb1cd80c089804fa06663cf1e12ac29ed173c54` |
| `carpeta` | <https://raw.githubusercontent.com/jdecked/twemoji/main/assets/svg/1f4c1.svg> | `4d977313207cee7e754588aed5aac8d718f6dcd85c749e9ba7ba833abe9efd2e` |
| `nota` | <https://raw.githubusercontent.com/jdecked/twemoji/main/assets/svg/1f4dd.svg> | `2da171deb90da583dc32b200cffee0535c00362dfe45fb3bc8df7e8f58e982e6` |
| `candado` | <https://raw.githubusercontent.com/jdecked/twemoji/main/assets/svg/1f512.svg> | `da529c0b4b9c509eda412f434fae8c4a950cd11c0da7906b4e0bfaabb6d9d869` |
| `paleta` | <https://raw.githubusercontent.com/jdecked/twemoji/main/assets/svg/1f3a8.svg> | `236f87cf38405432478a58b369400f8d7ce55ffd2c248a4721d1fccb53f8b347` |

Los hashes permiten comprobar que los SVG incluidos son idénticos a los publicados por Twemoji.

## Cómo se generaron y por qué son seguras

- **Origen confiable:** descargados directamente del repositorio oficial de Twemoji en GitHub por HTTPS; no se usaron sitios de terceros ni descargadores.
- **SVG limpios:** los 8 SVG contienen solo elementos vectoriales (`<svg>`, `<path>`, `<circle>`, etc.), sin `<script>`, sin atributos `on*`, sin `foreignObject`, sin HTML incrustado, sin `javascript:`, sin entidades y sin referencias externas. No tienen ningún rectángulo de fondo.
- **Rasterizados localmente:** los PNG se obtuvieron con el rasterizador SVG de ImageMagick (librsvg) a partir de los SVG oficiales, con fondo transparente. Los WebP (sin pérdida, con alfa) y los GIF (con transparencia) se generaron localmente desde esos PNG. Al ser archivos nuevos generados localmente, no arrastran datos ocultos del archivo original.
- **GIF animado:** `gif/estrella-animada.gif` se creó localmente a partir de `png/estrella.png` con 12 fotogramas de pulso (90 ms por fotograma, bucle infinito) usando una paleta compartida y transparencia en todos los fotogramas. No contiene scripts ni contenido ejecutable; es un GIF estándar.
- **Fondo transparente comprobado:** en todos los PNG y WebP las cuatro esquinas tienen alfa 0 y hay píxeles totalmente transparentes y totalmente opacos; en los GIF el índice transparente está configurado y las esquinas son transparentes. `transparencia-parcial.png` incluye además zonas con alfa intermedio para comprobar que la transparencia parcial se ve bien en temas claros y oscuros.
- **Validadas por el propio plugin:** los 34 archivos (8 PNG + 1 PNG extra + 8 WebP + 9 GIF, incluido el animado + 8 SVG) pasan `validateImageMeta` y `validateImageContent` de IconsMotion, las mismas comprobaciones que aplica el plugin antes de copiar una imagen a la bóveda.
- **Sin contenido ejecutable:** no hay binarios ejecutables, scripts, macros ni enlaces; son únicamente imágenes estáticas pequeñas. Los SVG están en español-neutral y se muestran en el plugin mediante `<img>`, nunca como HTML.

## Cómo usarlas en IconsMotion

1. En el Explorador de archivos de Obsidian, haz clic derecho sobre una nota o carpeta.
2. Elige **Asignar imagen** → **Elegir archivo**.
3. Navega hasta esta carpeta (`imagenes-de-prueba/`) y selecciona cualquier archivo de `png/`, `webp/`, `gif/` o `svg/`.
4. También puedes importar una imagen y luego reutilizarla desde **Ajustes → IconsMotion → Biblioteca de imágenes**.

Sugerencia para probar la transparencia: asigna el mismo icono a una nota y a una carpeta y cambia entre tema claro y oscuro; el fondo de la fila debe verse a través de las zonas transparentes del icono.

Para probar la animación, asigna `gif/estrella-animada.gif`: el icono se verá pulsar en bucle en el Explorador y en la miniatura de la biblioteca.
