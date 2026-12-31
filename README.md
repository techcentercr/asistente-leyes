# Asistente de leyes municipales

Buscador de leyes con respuestas de Gemini. Cada respuesta cita artículos comprobados y enlaza a SINALEVI.

## Probar en tu computadora

En Windows: doble clic en `probar.bat`. Pide la clave la primera vez y abre la app. A mano:

Requiere Node 22 o superior.

1. Creá una clave en https://aistudio.google.com/apikey
2. En `functions`, copiá `.env.example` como `.env.local` y pegá la clave.
3. Ejecutá:

       cd functions
       npm install
       npm run local

4. Abrí http://localhost:5000

## Actualizar las leyes

El proyecto ya trae 78 normas: la Constitución, 36 leyes nacionales, 12 reglamentos nacionales, la ley de patentes de Poás y 28 reglamentos de Poás (7.360 artículos, consultadas el 30 de diciembre de 2026). De la Ley 9635 no se incluyen los textos del IVA ni de Renta. Aparte incluye la propuesta de plan regulador de Poás: 6 reglamentos, 736 artículos, tomados de los PDF municipales de abril de 2026. **No consta que esté aprobada ni publicada en La Gaceta**; la app la rotula como propuesta. Está en `propuesta.json`, y `actualizar-leyes.mjs` la agrega siempre. Para reemplazarlas por una versión nueva, desde la carpeta principal:

    node actualizar-leyes.mjs C:\Users\TU_USUARIO\Downloads\leyes.json

Para descargar versiones nuevas desde SINALEVI: `pip install playwright`, `playwright install chromium` y `python importar.py`, que genera `leyes.json`.

## GitHub Pages

La raíz redirige a `public/`. Pages solo sirve archivos, así que ahí funciona el buscador, pero no el asistente con IA, que necesita Firebase.

## Publicar en Vercel (lo más simple)

1. En https://vercel.com/new, entrá con GitHub e importá este repositorio.
2. En Environment Variables, agregá `GEMINI_API_KEY` con tu clave.
3. Tocá Deploy.

`vercel.json` y `api/preguntar.js` ya traen la configuración. El límite por persona es básico (vive en memoria); poné un tope de gasto en la cuenta de Gemini.

## Publicar en Firebase

Requiere el plan Blaze y una base de Firestore creada.

    npm install -g firebase-tools
    firebase login
    firebase use --add
    firebase functions:secrets:set GEMINI_API_KEY
    firebase deploy

En Firestore, activá una política TTL sobre el campo `vence` de la colección `cupos` para borrar los contadores viejos.

## Ajustes

- Límites diarios: `POR_PERSONA` y `TOTAL_DIARIO` en `functions/index.js`. `npm run local` no aplica límites.
- Modelo: variable `GEMINI_MODELO` (por defecto `gemini-3.5-flash-lite`).
- Pruebas: `npm test` en `functions`.

No subás `.env.local` a GitHub. Es una herramienta informativa: no sustituye asesoría legal.

## Guías, comentarios y conexiones

`public/extras.json` trae las preguntas frecuentes, guías, glosario, comentarios del IFAM (febrero de 2024) y pronunciamientos de la Procuraduría que vienen del repositorio `cogidomunicipal`, más las menciones entre artículos de todas las normas. Es opcional: si falta, la página funciona sin esa sección. Las citas al Código Municipal hechas antes de abril de 2018 a artículos del 62 en adelante no se enlazan, porque la Ley 9542 corrió la numeración.

## Página completa del Código Municipal

`public/codigo/` es una copia del sitio `cogidomunicipal` (guías, conexiones, notas, comparar, voz). Solo se le agregó el botón "Todas las leyes". Si se cambia el original, hay que volver a copiarlo.
