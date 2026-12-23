# Librerías incluidas (versiones fijas)

| Librería | Versión | Licencia |
|---|---|---|
| Three.js | 0.160.0 | MIT |
| MindAR (`mind-ar`) | 1.2.5 | MIT |
| qrcode-generator | 1.4.4 | MIT |

MindAR 1.2.5 importa `sRGBEncoding`, que Three.js eliminó en la 0.162. **No actualices Three.js por separado.**

Cambios respecto a los originales:

- Las importaciones `three` y `three/addons/...` son rutas relativas, así no hace falta *import map*.
- En `mindar-image-three.prod.js`, `outputEncoding = sRGBEncoding` pasa a ser `outputColorSpace = "srgb"`.
