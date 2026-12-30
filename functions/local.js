// Prueba en tu computadora, sin Firebase: npm run local
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { GoogleGenAI } from '@google/genai';
import { crearIndice } from './buscar.js';
import { responder, validarPregunta } from './responder.js';

if (!process.env.GEMINI_API_KEY) { console.error('Falta GEMINI_API_KEY en functions/.env.local'); process.exit(1); }
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const leyes = new URL('./leyes.json', import.meta.url);
const buscar = crearIndice(JSON.parse(await readFile(leyes, 'utf8')));
const archivos = { '/': ['index.html', 'text/html'], '/index.html': ['index.html', 'text/html'], '/leyes.json': ['leyes.json', 'application/json'] };

createServer(async (req, res) => {
  const enviar = (c, o) => { res.writeHead(c, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(o)); };
  try {
    if (req.url === '/api/preguntar' && req.method === 'POST') {
      let t = ''; for await (const c of req) { t += c; if (t.length > 5000) return enviar(413, { error: 'Pregunta muy larga.' }); }
      let cuerpo; try { cuerpo = JSON.parse(t); } catch { return enviar(400, { error: 'JSON inválido.' }); }
      const v = validarPregunta(cuerpo?.pregunta);
      return v.error ? enviar(400, v) : enviar(200, await responder({ ai, buscar, pregunta: v.pregunta }));
    }
    const a = archivos[req.url.split('?')[0]];
    if (!a) return enviar(404, { error: 'No existe.' });
    const datos = await readFile(new URL(`../public/${a[0]}`, import.meta.url));
    res.writeHead(200, { 'Content-Type': `${a[1]}; charset=utf-8` }); res.end(datos);
  } catch (e) { console.error(e?.status || '', e?.message); enviar(502, { error: 'Gemini no respondió. Revisá la consola.' }); }
}).listen(5000, '127.0.0.1', () => console.log('Abrí http://localhost:5000'));
