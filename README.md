# Kinora para Kino

Plugin de [Kino](https://github.com/kinotvapp/kino-light) para [Kinora](https://kinora.com.co/): películas, series, anime y TV en vivo, con subtítulos en línea, descargas y pantalla propia.

**No necesita servidor externo.** Usa la API pública de Kinora y el proxy HLS del propio sitio. La cookie `kinora_media` que entrega `/api/stream` se guarda en el jar de Kino y se envía como cabecera `Cookie` en el master, las variantes y los segmentos.

## Instalación

En Kino (teléfono: ☰ → Plugins → +; TV: Ajustes → Plugins → Agregar), escribe:

```
JuanDEVYT/kino-plugin-kinora
```

Requiere Kino 0.9.81 o superior (`apiVersion 19`).

## Qué incluye

- **Catálogo**: `search`, `home` (Destacados + 4 filas), `browse` con paginación, `episodes` por temporada y `resolve`.
- **Servidores con calidad y doblaje**: el menú *Servidor* muestra `🇲🇽 Latino · 720p`, `🇪🇸 Castellano · 720p`, `🇺🇸 Inglés · 720p`, etc. La calidad se lee del máster HLS; los otros idiomas son copias diferidas (`alternatives` con `label` + `ref`), así que solo se piden cuando se eligen. El doblaje inicial se toma del ajuste *Doblaje preferido*.
- **TV en vivo**: `liveCategories` y `liveChannels` desde `/api/tv/catalog`; cada canal se reproduce con `/api/tv/play` y su cookie.
- **Subtítulos en línea**: `subtitles` desde `/api/subs` y `/api/subs/download`, ordenados por el idioma de la persona.
- **Descargas**: HLS VOD (los canales en vivo nunca se descargan).
- **Pantalla propia**: barra compacta fusionada con la de Kino, logo de Kinora, `TabBar` con Inicio / Películas / Series / TV / Novedades, búsqueda, tarjetas de Kino (`titleRail`, `titleGrid`, `heroCard`) y menú «más».
- **Novedades**: aviso `MaterialBanner` al abrir tras una actualización, detalle en `ExpansionTile`, «Entendido» guarda la versión en `kino.storage`, y el menú «más» vuelve a mostrar el changelog cuando se quiere.

## Pruebas

```bash
node sdk/validate.mjs . --run resolve movie:438631
node --test test/plugin.test.mjs        # sin red, con test/fixtures.json
node test/online-check.mjs              # 13 comprobaciones contra la web real
```

`test/online-check.mjs` verifica búsqueda, Inicio, paginación, episodios, stream con cookie, alternativas con bandera y calidad, canal en vivo, subtítulos, pantalla en teléfono y TV, y todo el flujo del changelog.

## Registro de diagnóstico

La v0.1.9 corrige el `403` del reproductor: el Worker reescribe las rutas relativas `/api/hls?…` del máster a `/hls?…&ck=…`, de modo que el máster, las variantes y los segmentos pasan todos por el Worker con la cookie.

Al reproducir, el plugin escribe en el Registro del plugin lines como:

```
[kinora] resolve ref=movie:438631 worker=yes cookie=yes
[kinora] master http 200 quality 720p
[kinora] stream mode=worker host=juan-kinora.juandiscordrpc.workers.dev dubs=4 signing=no
```

No se registran valores de cookie ni tokens. Si algo falla, también aparece `api … -> http …` o `master http …`.

## Activación (vault)

El Worker ya no responde sin token: al instalar el plugin **no se puede reproducir** hasta activarlo.

1. En <https://secrets.kinoverse.app> guarda este JSON para el repo `JuanDEVYT/kino-plugin-kinora`:

```json
{"token":"3805e96b87212bbd097978b9510e97b1e72d78243ae6af603720b3085ec6da97"}
```

2. Abre la pantalla del plugin en Kino y pulsa **Autenticar y activar** (muestra «Activando...» 3 segundos). El plugin lee el secreto con `kino.vault.get()` y lo guarda en `kino.storage`.

El token también está como secreto `KINORA_TOKEN` en el Worker (`wrangler secret put KINORA_TOKEN`). El plugin lo envía en la URL del HLS; el Worker lo valida y nunca lo reenvía a Kinora ni lo escribe en logs.

El repo tiene el topic `kino-plugin` y el manifiesto firmado, requisitos del vault.

## Proxy HLS (Cloudflare Worker)

Ya está desplegado en **`https://juan-kinora.juandiscordrpc.workers.dev`** y es el valor por defecto: no hay que pegar nada en Ajustes. Si quieres usar tu propio Worker, pega su URL; si quieres volver a la firma por petición, escribe `off`.

Verificado en vivo: máster, variante y segmento devueltos por el Worker con `200` (`video/mp2t`).

Si tu Kino no envía la cabecera `Cookie` al reproductor, despliega el Worker del repo `JuanDEVYT/kinora-worker`:

```bash
npm install -g wrangler
wrangler login
git clone https://github.com/JuanDEVYT/kinora-worker.git && cd kinora-worker
wrangler deploy
```

Copia la URL que imprime Wrangler (`https://kinora-hls-proxy.<tu-cuenta>.workers.dev`) y pégala en **Ajustes ▸ Kinora ▸ URL del proxy HLS**. El plugin enviará el máster por ahí con la cookie ya puesta en el servidor; Kino no necesita añadir ninguna cabecera. Con el proxy configurado vuelven los doblajes del menú *Servidor* y las descargas. Sin URL, el plugin usa la firma por petición como respaldo.

## Novedades de la 0.1.6

- Añadido el ajuste **URL del proxy HLS** y el Worker listo para desplegar en el repo `kinora-worker`. Con él, la cookie va pegada en el propio Worker y se recuperan doblajes y descargas.

## Novedades de la 0.1.5

- **Arreglo definitivo del 403**: todas las streams usan `signing: "request"`. `sign()` recibe la cookie en `signContext` y Kino la inyecta en el máster, las variantes y los segmentos mediante su proxy local, aunque el reproductor no respete las cabeceras del Stream (era lo que pasaba en el dispositivo).
- Los doblajes siguen disponibles como botones bajo el héroe de la pantalla (🇲🇽 / 🇪🇸 / 🇺🇸…), porque Kino descarta `alternatives` cuando el stream es firmado.
- Nota: Kino no permite descargar streams firmados; el botón de descarga puede aparecer pero no completarse. Para recuperar descargas y el menú *Servidor* con doblajes hace falta un proxy propio.

## Novedades de la 0.1.4

- Si el reproductor recibe un `403`, Kino vuelve a llamar a `resolve` con `retry` y el plugin devuelve un stream firmado: `sign()` inyecta la cookie `kinora_media` en cada petición mediante el proxy local de Kino. El primer intento mantiene los doblajes del menú *Servidor* y las descargas.
- Al iniciar, el plugin escribe en el Registro: `v0.1.4 - Creado por JuandreXter`. Así puedes confirmar que Kino cargó esta versión.

## Novedades de la 0.1.3

- El `icon.png` tiene fondo blanco en lugar de transparente, para que no se vea azul sobre el tema del plugin.

## Novedades de la 0.1.2

- Los títulos con fecha de estreno futura (por ejemplo *Avengers: Doomsday*) ya no aparecen en Inicio, búsqueda ni «Ver más». El filtro usa solo `date`/`public_release_date`; los títulos sin fecha se conservan. Las fichas y la reproducción de títulos guardados no se tocan.

## Novedades de la 0.1.1

- Corregido el `403` al cargar el máster HLS: Kinora liga el token a la cookie que ya estaba en el jar cuando se pide `/api/stream`, no a la nueva de `Set-Cookie`. El plugin ahora guarda la cookie correcta **antes** de la petición, así que funciona también en reproducciones seguidas.

## Novedades de la 0.1.0

- Primera versión: películas, series, anime y TV en vivo de Kinora, con subtítulos en línea, descargas y pantalla propia.
- El menú *Servidor* muestra la calidad y cada doblaje con la bandera de su país.
- Pantalla con barra compacta, logo de Kinora y navegación por Inicio, Películas, Series, TV y Novedades; aviso de changelog que se puede descartar y reabrir desde el menú «más».

## Créditos

Los datos de títulos vienen de TMDB a través de Kinora. Este producto no está avalado ni certificado por TMDB. Creado por JuanDEVYT.
