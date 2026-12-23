# NanoKid en 3D y realidad aumentada

Web estática para enseñar en clase la molécula NanoKid (C₃₉H₄₂O₂).

- `index.html`: visor 3D y modo presentación
- `ra.html`: realidad aumentada con la tarjeta
- `qr.html`: QR que lleva a la realidad aumentada
- `tarjeta/tarjeta-nanokid-a5.pdf`: tarjeta para imprimir

## Publicar en GitHub Pages

1. Crea en GitHub un repositorio **público** y vacío, por ejemplo `nanokid`.
2. En esta carpeta:
   ```
   git remote add origin https://github.com/TU-USUARIO/nanokid.git
   git push -u origin main
   ```
3. En GitHub: **Settings → Pages → Source: Deploy from a branch → main, / (root) → Save**.
4. En uno o dos minutos estará en `https://TU-USUARIO.github.io/nanokid/`.

## Preparar la clase

1. Abre `qr.html` **desde la web publicada** e imprímelo. El QR toma la dirección de la propia página.
2. Imprime la tarjeta al 100 % («Tamaño real»), mejor en color y papel mate. En A4 también vale: recorta después.
3. Pruébalo antes con un iPhone, en Safari. Debería funcionar desde iOS 15, pero no se ha comprobado en un iPhone real.

## En clase

- **Proyector:** «Modo presentación». Se avanza con ← y → o con un mando de presentaciones; Esc para salir.
- **iPhone:** escanear el QR → «Abrir cámara» → permitir → enfocar la tarjeta entera, a 30-60 cm.
- Si la tarjeta está colgada, pulsa «Tarjeta en la pared».

## Probarla en el ordenador

`python -m http.server 8000` en esta carpeta y abre `http://localhost:8000`. Abrir `index.html` con doble clic no funciona.

## Traducir

Todos los textos están en `js/textos.js`. Cambia `IDIOMA` a `'ca'` y traduce los valores. La tarjeta no lleva texto que traducir.

## Regenerar

- Molécula: `pip install rdkit numpy` y `python herramientas/generar_molecula.py`.
- Tarjeta: `python herramientas/generar_tarjeta.py`, `npm i --no-save playwright-core` y `node herramientas/exportar_tarjeta.mjs`.
- Solo el `.mind`: abre `herramientas/compilar.html` desde un servidor local y elige `tarjeta/objetivo.png`.

Si cambias el dibujo de la tarjeta hay que recompilar el `.mind` y volver a imprimirla.
