# MapLibre worker

`maplibre-gl-worker.mjs` is the MapLibre GL JS web worker, copied from the
installed `maplibre-gl` package. Next/Turbopack does not resolve MapLibre's
built-in worker URL reliably under `next dev`, so the map points at this public
copy with the `workerUrl` prop.

Refresh it after upgrading `maplibre-gl`:

```bash
bash scripts/sync-maplibre-worker.sh
```

MapLibre is BSD-3-Clause licensed; the upstream license is in
[`LICENSE.txt`](./LICENSE.txt).
