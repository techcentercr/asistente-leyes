// node actualizar-leyes.mjs ruta/leyes.json   -> copia las leyes completas a la página y al servidor
import { readFileSync, writeFileSync } from 'node:fs';
const ruta = process.argv[2]; if (!ruta) { console.error('Uso: node actualizar-leyes.mjs ruta/leyes.json'); process.exit(1); }
// La propuesta de plan regulador no está en SINALEVI: se agrega desde propuesta.json
const d = [...JSON.parse(readFileSync(ruta, 'utf8')).filter(l => l.grupo !== 'PROP'), ...JSON.parse(readFileSync(new URL('propuesta.json', import.meta.url), 'utf8'))], t = JSON.stringify(d), n = d.reduce((s, l) => s + l.art.length, 0);
if (!n) throw new Error('El archivo no tiene artículos.');
for (const f of ['public/leyes.json', 'functions/leyes.json']) writeFileSync(new URL(f, import.meta.url), t);
console.log(`Listo: ${n} artículos de ${d.length} leyes.`);
