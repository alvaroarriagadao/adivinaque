#!/usr/bin/env node
/**
 * Publica los conceptos en Firebase (Storage + Firestore). No borra nada.
 *
 *   node tools/conceptos/publicar.mjs --simular      muestra qué haría, sin subir
 *   node tools/conceptos/publicar.mjs                publica todo
 *   node tools/conceptos/publicar.mjs --solo sofa    solo esos conceptos
 *
 * Necesita la clave de servicio del proyecto en tools/conceptos/clave-firebase.json
 */
import { createHash, createSign } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = dirname(fileURLToPath(import.meta.url));
const PROYECTO = 'adivinaque-405d6';
const BUCKET = `${PROYECTO}.firebasestorage.app`;
const PUBLICO = `https://firebasestorage.googleapis.com/v0/b/${BUCKET}/o`;
const DOCS = `https://firestore.googleapis.com/v1/projects/${PROYECTO}/databases/adivinaque/documents/concepts`;

const leer = archivo => JSON.parse(readFileSync(join(AQUI, archivo), 'utf8'));
const urlPublica = objeto => `${PUBLICO}/${encodeURIComponent(objeto)}?alt=media`;

async function pedir(url, opciones) {
  const r = await fetch(url, opciones);
  if (!r.ok) throw new Error(`${r.status} en ${url.split('?')[0]}: ${(await r.text()).slice(0, 300)}`);
  return r.json();
}

async function obtenerToken() {
  const ruta = join(AQUI, 'clave-firebase.json');
  if (!existsSync(ruta)) throw new Error(`Falta la clave de servicio en ${ruta}`);
  const clave = JSON.parse(readFileSync(ruta, 'utf8'));
  if (clave.project_id !== PROYECTO) throw new Error(`La clave es del proyecto ${clave.project_id}, no de ${PROYECTO}`);
  const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
  const ahora = Math.floor(Date.now() / 1000);
  const cuerpo = `${b64({ alg: 'RS256', typ: 'JWT' })}.${b64({
    iss: clave.client_email,
    scope: 'https://www.googleapis.com/auth/devstorage.read_write https://www.googleapis.com/auth/datastore',
    aud: 'https://oauth2.googleapis.com/token', iat: ahora, exp: ahora + 3600,
  })}`;
  const firma = createSign('RSA-SHA256').update(cuerpo).sign(clave.private_key, 'base64url');
  const r = await pedir('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${cuerpo}.${firma}` }),
  });
  return r.access_token;
}

async function listarPublicadas() {
  const nombres = [];
  let pagina = '';
  do {
    const r = await pedir(`${PUBLICO}?prefix=concepts/&maxResults=1000${pagina && `&pageToken=${encodeURIComponent(pagina)}`}`);
    nombres.push(...(r.items || []).map(i => i.name));
    pagina = r.nextPageToken || '';
  } while (pagina);
  return nombres;
}

const texto = v => ({ stringValue: v });

function documento(c, opciones) {
  return { fields: {
    nombre: texto(c.nombre), categoria: texto(c.categoria), pregunta: texto(c.pregunta),
    opciones: { arrayValue: { values: opciones.map(o => ({ mapValue: { fields: {
      url: texto(o.url), ...(o.nombre && { nombre: texto(o.nombre) }),
    } } })) } },
  } };
}

export async function main(args) {
  const simular = args.includes('--simular');
  const i = args.indexOf('--solo');
  const solo = i >= 0 ? args[i + 1].split(',') : null;
  const publicadas = await listarPublicadas();
  const nuevos = leer('catalogo.json').conceptos;
  const conceptos = [...nuevos, ...leer('existentes.json')].filter(c => !solo || solo.includes(c.id));
  if (!conceptos.length) throw new Error('Ningún concepto coincide con --solo');

  const plan = conceptos.map(c => {
    if (!c.opciones) {
      const prefijo = `concepts/${c.id}/`;
      const objetos = publicadas.filter(n => n.startsWith(prefijo) && n !== prefijo);
      return { c, subir: [], opciones: objetos.map(n => ({ url: urlPublica(n) })) };
    }
    const subir = [], opciones = [];
    c.opciones.forEach(([nombre], k) => {
      const ruta = join(AQUI, 'salida', c.id, `${String(k + 1).padStart(2, '0')}.webp`);
      if (!existsSync(ruta)) return;
      const datos = readFileSync(ruta);
      // La huella en el nombre evita que un teléfono muestre una versión antigua en caché
      const huella = createHash('sha256').update(datos).digest('hex').slice(0, 8);
      const objeto = `concepts/${c.id}/${String(k + 1).padStart(2, '0')}-${huella}.webp`;
      if (!publicadas.includes(objeto)) subir.push({ objeto, datos });
      opciones.push({ nombre, url: urlPublica(objeto) });
    });
    return { c, subir, opciones };
  });

  const incompletos = plan.filter(p => p.opciones.length < 4);
  incompletos.forEach(p => console.log(`  omitido ${p.c.id}: tiene ${p.opciones.length} imágenes y se necesitan 4`));
  const listos = plan.filter(p => p.opciones.length >= 4);
  const total = listos.reduce((n, p) => n + p.subir.length, 0);
  console.log(`${listos.length} conceptos, ${total} imágenes por subir`);
  if (simular) return listos;

  const auth = { Authorization: `Bearer ${await obtenerToken()}` };
  for (const { c, subir, opciones } of listos) {
    await Promise.all(subir.map(({ objeto, datos }) => {
      const limite = 'adivinaque-limite';
      const meta = JSON.stringify({ name: objeto, contentType: 'image/webp', cacheControl: 'public, max-age=31536000, immutable' });
      const cuerpo = Buffer.concat([
        Buffer.from(`--${limite}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${limite}\r\nContent-Type: image/webp\r\n\r\n`),
        datos, Buffer.from(`\r\n--${limite}--`),
      ]);
      return pedir(`https://storage.googleapis.com/upload/storage/v1/b/${BUCKET}/o?uploadType=multipart`, {
        method: 'POST', headers: { ...auth, 'Content-Type': `multipart/related; boundary=${limite}` }, body: cuerpo,
      });
    }));
    // El concepto se publica solo cuando todas sus imágenes ya están arriba
    const campos = ['nombre', 'categoria', 'pregunta', 'opciones'].map(f => `updateMask.fieldPaths=${f}`).join('&');
    await pedir(`${DOCS}/${encodeURIComponent(c.id)}?${campos}`, {
      method: 'PATCH', headers: { ...auth, 'Content-Type': 'application/json' }, body: JSON.stringify(documento(c, opciones)),
    });
    console.log(`  ${c.nombre}: ${opciones.length} opciones (${subir.length} subidas)`);
  }
  console.log('Publicado.');
  return listos;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch(e => { console.error(`Error: ${e.message}`); process.exit(1); });
}
