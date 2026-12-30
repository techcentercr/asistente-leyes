// node actualizar-leyes.mjs ruta/leyes.json   -> copia las leyes completas a la página y al servidor
import { readFileSync, writeFileSync } from 'node:fs';
const ruta = process.argv[2]; if (!ruta) { console.error('Uso: node actualizar-leyes.mjs ruta/leyes.json'); process.exit(1); }
const t = readFileSync(ruta, 'utf8'), d = JSON.parse(t), n = d.reduce((s, l) => s + l.art.length, 0);
if (!n) throw new Error('El archivo no tiene artículos.');
for (const f of ['public/leyes.json', 'functions/leyes.json']) writeFileSync(new URL(f, import.meta.url), t);
console.log(`Listo: ${n} artículos de ${d.length} leyes.`);
