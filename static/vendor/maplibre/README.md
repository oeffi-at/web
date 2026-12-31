# Vendored MapLibre GL worker

`maplibre-gl-worker.mjs` and `maplibre-gl-shared.mjs` are unmodified copies
of the files MapLibre GL JS ships in its own `dist/` folder. They're vendored
here, committed, and referenced by an explicit `maplibregl.setWorkerUrl(...)`
call in `src/lib/components/RouteMap.svelte`, because MapLibre resolves
its worker at runtime via a path relative to its own bundled chunk
(`import.meta.url` + `./maplibre-gl-worker.mjs`) — a pattern Vite can't
statically analyze through a dynamic `import('maplibre-gl')`. In production
that chunk lives under a hashed `_app/immutable/...` path with no such
sibling file, so the worker fetch 404s and MapLibre silently stops
processing tiles/geometry (see `docs/BASEMAP.md`, section "Zweite Ursache
für dieselbe graue Karte").

Both files must be copied together — `maplibre-gl-worker.mjs` loads
`maplibre-gl-shared.mjs` via its own relative import, so a partial copy
(e.g. via a Vite `?url` import of only the worker file) 404s the same way.

## Updating on a maplibre-gl version bump

```bash
cp node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs \
   node_modules/maplibre-gl/dist/maplibre-gl-shared.mjs \
   static/vendor/maplibre/
```

Current version: maplibre-gl 6.19.0.
