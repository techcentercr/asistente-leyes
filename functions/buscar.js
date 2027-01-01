// Búsqueda BM25 en memoria: elige los artículos que se envían a Gemini.
const STOP = new Set('a al ante antes como con cual cuales cuando de del desde donde el ella en entre es esa ese esta este esto hay la las le lo los me mi mis necesito no o para pero por porque puede pueden puedo que quien se si sin sobre son su sus tengo tiene un una uno y ya hacer debo quiero'.split(' '));
const SIN = {
  soda: ['actividad', 'lucrativa', 'patente', 'licencia', 'comercial', 'establecimiento'],
  negocio: ['actividad', 'lucrativa', 'patente', 'licencia', 'comercial', 'establecimiento'], suelo: ['certificado', 'zonificacion'],
  local: ['comercial', 'patente'], comercio: ['lucrativa', 'patente', 'comercial'], patente: ['lucrativa', 'licencia'],
  permiso: ['licencia'], basura: ['residuo'], casa: ['construccion', 'obra'], construir: ['construccion', 'licencia', 'obra'],
  construccion: ['obra', 'licencia'], multa: ['sancion', 'infraccion'], rio: ['ribera', 'quebrada', 'proteccion'],
  quebrada: ['ribera', 'rio', 'proteccion'], naciente: ['proteccion', 'manantial'], distancia: ['metro', 'horizontal', 'radio'],
  retiro: ['metro', 'horizontal', 'franja'], lote: ['fraccionamiento'], alcaldesa: ['alcalde'], cobrar: ['impuesto', 'tasa'], tractos: ['arreglo', 'pago', 'plazo'], cuotas: ['arreglo', 'pago', 'plazo'], abonos: ['arreglo', 'pago', 'plazo'], deuda: ['arreglo', 'moroso', 'cobro'],
  cuanto: ['porcentaje', 'monto'], paga: ['porcentaje', 'pago'], demora: ['plazo', 'silencio', 'positivo'],
  tardar: ['plazo', 'silencio', 'positivo'], tarda: ['plazo', 'silencio', 'positivo'], resolver: ['resolucion'], resuelve: ['silencio', 'positivo', 'plazo', 'resolucion'], responde: ['silencio', 'positivo', 'plazo'], contesta: ['silencio', 'positivo', 'plazo'],
  aprueba: ['aprobacion', 'adopcion', 'acordar'], recurso: ['revocatoria', 'apelacion'],
  bar: ['alcoholico', 'licencia'], licor: ['alcoholico', 'licencia'], cerveza: ['alcoholico'], guaro: ['alcoholico'], cantina: ['alcoholico'],
  pozo: ['agua', 'concesion', 'subterranea'], calle: ['camino', 'via', 'publica'], cerrar: ['cierre'], rampa: ['accesibilidad', 'discapacidad'],
  acera: ['via', 'publica', 'accesibilidad', 'metro'], ancho: ['metro', 'minimo'], parque: ['verde', 'area'], deslizamiento: ['riesgo', 'emergencia'], inundacion: ['riesgo', 'emergencia'], setena: ['viabilidad', 'ambiental', 'evaluacion'], discapacidad: ['accesibilidad'], auditor: ['auditoria'], auditoria: ['auditor'], licitacion: ['reducida', 'menor', 'mayor'],
  expropiar: ['expropiacion', 'justiprecio'], expropian: ['expropiacion', 'justiprecio'], jurada: ['situacion', 'patrimonial', 'obligado', 'funcionario', 'declarar'],
  arbol: ['arbolado', 'tala', 'corta'], cortar: ['corta', 'tala', 'poda'], podar: ['poda'],
  informacion: ['peticion'], solicitud: ['peticion'], combustible: ['destino', 'recaudacion', 'vial', 'recurso'], gasolina: ['combustible', 'vial'],
  autonomia: ['autonoma', 'corporacion', 'gobierno', 'local'], demandar: ['incoar', 'contencioso', 'administrativo', 'maximo'], demanda: ['incoar', 'contencioso'],
  distribuye: ['destino', 'girar', 'recaudacion'], silvestre: ['fauna', 'vida'], cementerio: ['fosa', 'boveda', 'nicho'], soborno: ['corrupcion', 'cohecho'],
};
export const normalizar = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
// Quita plural y vocal final: naciente/nacientes, licencia/licencias
const raiz = w => w.length > 4 ? w.replace(/s$/, '').replace(/[aeo]$/, '') : w;
const palabras = s => (normalizar(s).match(/[a-z0-9]+/g) || []).filter(w => !STOP.has(w) && (w.length > 2 || /\d/.test(w)));

const sinonimos = new Map(Object.entries(SIN).map(([k, v]) => [raiz(k), v]));

// De un artículo muy largo se envía el inicio y los párrafos que tocan la pregunta
export function recortar(texto, pregunta, max = 6000) {
  if (texto.length <= max) return texto;
  const ps = texto.split('\n'), base = palabras(pregunta).map(raiz);
  const extra = base.flatMap(w => (sinonimos.get(w) || []).map(raiz));
  const cada = ps.map(p => new Set(palabras(p).map(raiz)));
  const peso = w => 1 / (1 + cada.filter(c => c.has(w)).length);
  const orden = cada.map((c, i) => ({ i, p: base.filter(w => c.has(w)).reduce((n, w) => n + peso(w), 0) + extra.filter(w => c.has(w)).reduce((n, w) => n + peso(w) / 2, 0) }))
    .sort((a, b) => b.p - a.p || a.i - b.i);
  const van = new Set([0]); let largo = Math.min(ps[0].length, max / 3);
  for (const { i } of orden) if (!van.has(i) && largo + ps[i].length < max) { van.add(i); largo += ps[i].length + 1; }
  const salida = [...van].sort((a, b) => a - b), corto = i => i === 0 && ps[0].length > max / 3 ? ps[0].slice(0, max / 3) + ' …' : ps[i];
  return van.size > 1 ? salida.map((i, n) => (n && i !== salida[n - 1] + 1 ? '…\n' : '') + corto(i)).join('\n') : texto.slice(0, max);
}

// La propuesta de plan regulador solo entra si la pregunta trata de zonificación, construcción o el plan mismo
const URBANO = /plan(es)? regulador|propuesta|zonific|\bzona (de |para |mixta|comercial|industrial|agr|resid|turis|public)|us[oa]s? (de|del) suelo|constru|edific|\bobras?\b|\blotes?\b|fraccion|segreg|urbaniza|condomini|\bretiros?\b|cobertura|\bpisos?\b|densidad|demol|remodel|ampliar (mi|la|una) casa|derecho de via|calles? nuevas?|vialidad|mapa oficial|renovacion urbana/;

export function crearIndice(leyes) {
  const docs = leyes.flatMap(l => l.art.map(a => ({
    id: `${l.clave || l.num}-${a[0]}`.replace(/\s+/g, '_'), ley: l.nombre, num: l.num,
    ref: l.ref || `Ley ${l.num}`, grupo: l.grupo || '', version: l.version || '',
    articulo: a[0], texto: a[2], extracto: Boolean(a[3]),
    url: l.url ?? `https://sinalevi.go.cr/ResultadosNormativa/Informacion?param1=${l.id}&param3=1`, norma: l.id,
  })));
  const df = new Map();
  for (const d of docs) {
    d.tf = new Map(); const ps = palabras(`${d.ley} ${d.texto}`).map(raiz); d.largo = ps.length;
    // El encabezado dice de qué trata el artículo; pesa más
    d.titulo = new Set(palabras(d.ley).map(raiz));
    d.inicio = new Set(palabras(d.texto.slice(0, 160) + (d.grupo === 'PROP' && d.texto.match(/\nZONA .+/)?.[0] || '')).map(raiz));
    for (const p of ps) d.tf.set(p, (d.tf.get(p) || 0) + 1);
    // La propuesta no cuenta en las frecuencias: así no cambia el orden de lo vigente
    if (d.grupo !== 'PROP') for (const p of d.tf.keys()) df.set(p, (df.get(p) || 0) + 1);
  }
  const base0 = docs.filter(d => d.grupo !== 'PROP'), total = base0.length;
  const medio = base0.reduce((n, d) => n + d.largo, 0) / total;

  // Deberes del propietario y sus multas: el Código Municipal siempre acompaña a los reglamentos sobre lo mismo
  const DEBERES = t => /\b(lotes?|predios?|propiedad(es)?|terrenos?|aceras?|fincas?|solar(es)?)\b/.test(t)
    && /\b(limpi|malez|monte|montazal|charral|cercar|cercad|cercas|sin cerca|chape|escombro|vegetacion|podar|poda\b|mult|sancion|debo hacer|construir la acera|hacer la acera|arregl|mantenimiento|quien (hace|paga|construye))/.test(t);

  return function buscar(pregunta, k = 40, todo = false) {
    const pesos = new Map(), base = palabras(pregunta);
    for (const w of base) pesos.set(raiz(w), 1);
    for (const w of base) for (const s of sinonimos.get(raiz(w)) || []) if (!pesos.has(raiz(s))) pesos.set(raiz(s), 0.5);
    const deberes = DEBERES(normalizar(pregunta));
    const pedido = normalizar(pregunta).match(/art(?:iculo|\.)?\s*(\d+)/)?.[1];
    const orden = docs.map(d => {
      let p = 0;
      for (const [t, w] of pesos) {
        const f = d.tf.get(t); if (!f) continue;
        const idf = Math.log(1 + (total - (df.get(t) || 0) + 0.5) / ((df.get(t) || 0) + 0.5));
        p += w * idf * f * 2.2 / (f + 1.2 * (0.55 + 0.45 * d.largo / medio)) * (d.inicio.has(t) ? 1.5 : 1);
      }
      // La ley que trata del tema por su nombre pesa más: Construcciones para una obra
      if ([...pesos.keys()].some(t => d.titulo.has(t) && !['ley', 'general', 'reglamento', 'municipal', 'municipalidad', 'poa', 'canton'].includes(t))) p *= 1.3;
      if (pedido && d.articulo.split(' ')[0] === pedido) p += 6;
      if (d.ref.startsWith('Ley') && base.includes(d.num)) p += 4;
      if (deberes && (d.id === '7794-84' || d.id === '7794-85')) p += 1000;
      // Lo que rige en el cantón pesa un poco más; mucho más si la pregunta lo nombra
      if (d.grupo === 'Poás') p *= base.includes('poas') ? 1.4 : 1.1;
      // Las medidas por zona están en las tablas de parámetros urbanísticos
      if (d.grupo === 'PROP' && /\nZONA /.test(d.texto) && /lote|cobertura|altura|pisos?\b|retiro|densidad|frente|minim|maxim/.test(normalizar(pregunta))) p *= 2.2;
      if (/transitorio/i.test(d.articulo) && !/transitorio/i.test(pregunta)) p *= 0.5;
      return { d, p };
    }).filter(x => x.p > 0).sort((a, b) => b.p - a.p);
    // Cada grupo tiene su espacio, para que un reglamento largo no desplace a la ley que lo respalda
    const cupo = { 'Poás': Math.round(k * 0.3), REG: Math.round(k * 0.26) }, usados = {};
    cupo[''] = k - cupo['Poás'] - cupo.REG;
    // La propuesta de plan regulador va aparte y al final: no le quita espacio a lo vigente
    cupo.PROP = !todo && !URBANO.test(normalizar(pregunta)) ? 0 : Math.round(k * (base.includes('regulador') || base.includes('propuesta') ? 0.33 : 0.16));
    // Dentro de los reglamentos, ninguno acapara el espacio de su grupo
    const elegidos = orden.filter(({ d }) => {
      const g = d.grupo in cupo ? d.grupo : '', norma = `n${d.norma}`;
      if ((usados[g] || 0) >= cupo[g] || (g && (usados[norma] || 0) >= Math.ceil(cupo[g] * (g === 'REG' ? 0.35 : 0.5)))) return false;
      usados[g] = (usados[g] || 0) + 1; usados[norma] = (usados[norma] || 0) + 1;
      return true;
    });
    return [...elegidos.filter(x => x.d.grupo !== 'PROP'), ...elegidos.filter(x => x.d.grupo === 'PROP')]
      .map(({ d: { tf, largo, inicio, titulo, norma, ...d } }) => d);
  };
}
