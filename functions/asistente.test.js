import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { crearIndice, recortar } from './buscar.js';
import { comprobar, responder, validarPregunta } from './responder.js';
const buscar = crearIndice(JSON.parse(readFileSync(new URL('./leyes.json', import.meta.url), 'utf8')));
const ids = q => buscar(q).map(a => a.id);

test('encuentra los artículos esperados', () => {
  assert.ok(ids('¿Puedo abrir una soda sin uso de suelo?').includes('4240-29'));
  assert.ok(ids('¿Necesito permiso para construir una casa?').includes('833-74'));
  for (const q of ['¿Qué pasa si la municipalidad no resuelve mi permiso a tiempo?', 'la muni no me responde']) assert.ok(ids(q).includes('8220-7'), q);
  assert.ok(ids('¿Qué pasa si la municipalidad tarda en resolver?').includes('8220-7'));
  assert.ok(ids('¿Puedo pagar en tractos una deuda con la municipalidad?').includes('92195-27'));
  assert.ok(ids('¿Qué ancho debe tener la acera frente a mi casa?').includes('53160-125'));
  assert.ok(ids('distancia a una naciente').includes('7575-33'));
});
test('rechaza citas inventadas', () => {
  const arts = buscar('certificado de uso de suelo');
  const ok = { hay_base: true, respuesta: 'Se ocupa certificado [4240-28].', citas: ['4240-28'] };
  assert.equal(comprobar(ok, arts).fuentes[0].id, '4240-28');
  for (const malo of [
    { ...ok, respuesta: 'Dice algo [9999-1].' }, { ...ok, respuesta: 'Mezcla [4240-28, 9999-1].' }, { ...ok, respuesta: 'Sin cita.', citas: [] }, { ...ok, respuesta: 'Sin cita.', citas: ['4240-28', '9999-1'] },
    { ...ok, respuesta: 'Según el artículo 777 [4240-28].' }, { ...ok, hay_base: false }, null, {},
  ]) assert.equal(comprobar(malo, arts).hay_base, false);
});
test('arma la llamada y tolera JSON roto', async () => {
  let req; const ai = t => ({ models: { generateContent: async r => { req = r; return { text: t }; } } });
  const r = await responder({ ai: ai('{"hay_base":true,"respuesta":"Sí [833-74].","citas":["833-74"]}'), buscar, pregunta: 'permiso para construir' });
  assert.equal(r.hay_base, true); assert.match(req.contents, /\[833-74\]/); assert.equal(req.config.responseMimeType, 'application/json');
  assert.equal((await responder({ ai: ai('{"hay'), buscar, pregunta: 'permiso para construir' })).hay_base, false);
});
test('valida la pregunta', () => { assert.ok(validarPregunta('a').error); assert.ok(validarPregunta('x'.repeat(501)).error); assert.ok(validarPregunta({}).error); });
test('acepta variantes de formato en las citas', () => {
  const arts = buscar('¿Puedo abrir una soda sin certificado de uso de suelo?');
  for (const respuesta of ['No [4240-29, 7794-88].', 'No [Ley 4240-29].', 'No [4240-29][7794-88].', 'No [4240-29 y 7794-88].'])
    assert.equal(comprobar({ hay_base: true, respuesta, citas: ['[4240-29]'] }, arts).hay_base, true, respuesta);
  const r = comprobar({ hay_base: false, respuesta: 'Falta el reglamento.' }, arts);
  assert.equal(r.motivo, 'sin_base'); assert.match(r.respuesta, /Falta el reglamento/);
});
test('acepta incisos y rechaza artículos no enviados', () => {
  const arts = buscar('¿A qué distancia de una escuela puede estar un bar?');
  for (const c of ['9047-9 inciso a)', '9047-9, inciso a', '9047-9.a', '9047-9 a)'])
    assert.equal(comprobar({ hay_base: true, respuesta: `Son 400 metros [${c}].` }, arts).fuentes[0]?.id, '9047-9', c);
  for (const c of ['9047-99 inciso a)', '9047-999', '9999-9 a)'])
    assert.equal(comprobar({ hay_base: true, respuesta: `Son 400 metros [${c}].` }, arts).hay_base, false, c);
});
test('reintenta cuando Gemini está saturado', async () => {
  let n = 0; const ai = { models: { generateContent: async () => { if (++n < 2) throw Object.assign(new Error('x'), { status: 503 }); return { text: '{"hay_base":true,"respuesta":"Sí [833-74].","citas":[]}' }; } } };
  assert.equal((await responder({ ai, buscar, pregunta: 'licencia de construcción' })).hay_base, true); assert.equal(n, 2);
});
test('usa la lista de citas cuando el texto no las trae', () => {
  const r = comprobar({ hay_base: true, respuesta: 'Se ocupa certificado.', citas: ['[4240-28]'] }, buscar('certificado de uso de suelo'));
  assert.equal(r.respuesta, 'Se ocupa certificado. [4240-28]'); assert.equal(r.fuentes.length, 1);
});
test('separa las normas de Poás y del INVU sin perder la ley nacional', () => {
  const r = buscar('¿Necesito permiso para construir una casa?');
  assert.ok(r.some(a => a.grupo === 'Poás') && r.some(a => a.grupo === 'REG') && r.some(a => a.id === '833-74'));
  assert.equal(r.find(a => a.id.startsWith('86209-')).ref, 'Reglamento del INVU');
  assert.ok(ids('¿Se puede construir cerca de una naciente en Poás?').some(i => i.startsWith('71269-')));
});
test('si el modelo elegido falla, responde el rápido', async () => {
  const usados = []; const ai = { models: { generateContent: async r => { usados.push(r.model); if (r.model !== 'gemini-3.5-flash-lite') throw Object.assign(new Error('x'), { status: 503 }); return { text: '{"hay_base":true,"respuesta":"Sí [833-74].","citas":[]}' }; } } };
  process.env.GEMINI_MODELO = 'gemini-3.8-flash'; const m = await import('./responder.js?otro');
  const r = await m.responder({ ai, buscar, pregunta: 'licencia de construcción' });
  assert.equal(r.hay_base, true); assert.deepEqual(usados, ['gemini-3.8-flash', 'gemini-3.5-flash-lite']); assert.equal(r.modelo, 'gemini-3.5-flash-lite');
});
test('la propuesta de plan regulador va al final, rotulada y sin quitar espacio a lo vigente', () => {
  const r = buscar('¿Cuál es el área mínima de lote en zona residencial de media densidad en Poás?');
  const p = r.findIndex(a => a.grupo === 'PROP');
  assert.ok(p > 0 && r.slice(p).every(a => a.grupo === 'PROP' && /sin vigencia confirmada/.test(a.ref) && a.url === ''));
  assert.ok(r.some(a => a.id === '900003-61'));
  assert.equal(buscar('naciente').filter(a => a.grupo !== 'PROP').length, 40);
});
test('de un artículo largo envía la parte que toca la pregunta', () => {
  const largo = ['Definiciones.', ...Array.from({ length: 200 }, (_, i) => `Término ${i}: texto de relleno sobre asuntos generales varios.`), 'Mezanine: piso intermedio.'].join('\n');
  const r = recortar(largo, '¿Qué es un mezanine?', 3000);
  assert.ok(r.length <= 3300 && r.startsWith('Definiciones.') && r.includes('Mezanine: piso'));
});
test('la propuesta solo entra en preguntas de zonificación, construcción o plan regulador', () => {
  const hay = q => buscar(q).some(a => a.grupo === 'PROP');
  for (const q of ['¿Qué lote mínimo pide la zona agropecuaria?', '¿Necesito permiso para construir una casa?', '¿Qué dice el plan regulador sobre calles?']) assert.ok(hay(q), q);
  for (const q of ['¿Cómo se distribuye el impuesto a los combustibles entre las municipalidades?', '¿Quién nombra al auditor interno?', '¿Puedo pagar en tractos una deuda?']) assert.ok(!hay(q), q);
});

test('los deberes del propietario incluyen siempre la multa del Código Municipal', () => {
  for (const q of ['¿Qué multa me ponen si no limpio un lote en Poás?', '¿Cuánto es la multa por no hacer la acera?'])
    assert.ok(ids(q).includes('7794-84') && ids(q).includes('7794-85'), q);
});
