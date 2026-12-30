import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { onRequest } from 'firebase-functions/v2/https';
import { defineSecret } from 'firebase-functions/params';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import { GoogleGenAI } from '@google/genai';
import { crearIndice } from './buscar.js';
import { responder, validarPregunta } from './responder.js';

initializeApp();
const CLAVE = defineSecret('GEMINI_API_KEY');
const POR_PERSONA = 20;   // preguntas por día y por dirección IP
const TOTAL_DIARIO = 300; // tope de toda la app por día
const buscar = crearIndice(JSON.parse(readFileSync(new URL('./leyes.json', import.meta.url), 'utf8')));

async function hayCupo(ip) {
  const db = getFirestore(), dia = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Costa_Rica' });
  // La IP se guarda resumida con la clave secreta, no en texto legible
  const quien = createHash('sha256').update(`${dia}|${ip}|${CLAVE.value()}`).digest('hex').slice(0, 32);
  const total = db.doc(`cupos/${dia}_total`), persona = db.doc(`cupos/${dia}_${quien}`);
  const vence = Timestamp.fromMillis(Date.now() + 3 * 864e5);
  return db.runTransaction(async t => {
    const [a, b] = await t.getAll(total, persona);
    const na = a.data()?.n || 0, nb = b.data()?.n || 0;
    if (na >= TOTAL_DIARIO || nb >= POR_PERSONA) return false;
    t.set(total, { n: na + 1, vence }); t.set(persona, { n: nb + 1, vence });
    return true;
  });
}

export const preguntar = onRequest(
  { region: 'us-central1', secrets: [CLAVE], maxInstances: 2, timeoutSeconds: 60, memory: '512MiB' },
  async (req, res) => {
    res.set('Cache-Control', 'no-store');
    if (req.method !== 'POST') return void res.status(405).json({ error: 'Usá POST.' });
    const v = validarPregunta(req.body?.pregunta);
    if (v.error) return void res.status(400).json(v);
    try {
      if (!await hayCupo(req.ip)) return void res.status(429).json({ error: 'Se alcanzó el límite de preguntas de hoy. Probá mañana.' });
      const ai = new GoogleGenAI({ apiKey: CLAVE.value() });
      res.json(await responder({ ai, buscar, pregunta: v.pregunta }));
    } catch (e) {
      console.error('Fallo al responder', e?.status, e?.message);
      res.status(502).json({ error: 'El asistente no está disponible en este momento. El buscador sigue funcionando.' });
    }
  });
