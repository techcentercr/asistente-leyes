// Función para Vercel. La clave GEMINI_API_KEY se guarda en Settings > Environment Variables.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { GoogleGenAI } from '@google/genai';
import { crearIndice } from '../functions/buscar.js';
import { responder, validarPregunta } from '../functions/responder.js';

const POR_PERSONA = 20, HORA = 36e5;
const usos = new Map(); // Freno básico: vive en memoria y se reinicia con la función
let buscar;

function hayCupo(ip) {
  const ahora = Date.now(), previos = (usos.get(ip) || []).filter(t => ahora - t < HORA);
  if (previos.length >= POR_PERSONA) return false;
  if (usos.size > 5000) usos.clear();
  usos.set(ip, [...previos, ahora]);
  return true;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Usá POST.' });
  let cuerpo;
  try { cuerpo = req.body; } catch { return res.status(400).json({ error: 'JSON inválido.' }); }
  const v = validarPregunta(cuerpo?.pregunta);
  if (v.error) return res.status(400).json(v);
  if (!process.env.GEMINI_API_KEY) return res.status(500).json({ error: 'Falta configurar GEMINI_API_KEY en Vercel y volver a publicar.' });
  if (!hayCupo(String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'desconocida'))
    return res.status(429).json({ error: 'Hiciste muchas preguntas seguidas. Probá más tarde.' });
  try {
    buscar ??= crearIndice(JSON.parse(readFileSync(join(process.cwd(), 'functions', 'leyes.json'), 'utf8')));
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY.trim() });
    return res.status(200).json(await responder({ ai, buscar, pregunta: v.pregunta }));
  } catch (e) {
    console.error('Fallo al responder', e?.status, e?.message);
    const error = e?.status === 429 ? 'Se alcanzó el límite de Gemini. Probá más tarde.'
      : [400, 401, 403].includes(e?.status) ? 'Gemini rechazó la solicitud. Revisá que la clave sea válida.'
      : e?.status >= 500 ? 'Gemini está saturado en este momento. Intentá de nuevo en un minuto.'
      : 'El asistente no está disponible en este momento. El buscador sigue funcionando.';
    return res.status(502).json({ error });
  }
}
