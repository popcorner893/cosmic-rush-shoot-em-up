import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = parseInt(process.env.PORT, 10) || 3000;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.jfif': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.txt': 'text/plain; charset=utf-8'
};

// ==========================================
// SINCRONIZACIÓN AUTOMÁTICA DE CINEMÁTICAS
// ==========================================
function syncCinematicFilesFromRoot() {
  try {
    const imagesDir = path.join(__dirname, 'images');
    if (!fs.existsSync(imagesDir)) {
      fs.mkdirSync(imagesDir, { recursive: true });
    }
    const rootFiles = fs.readdirSync(__dirname);
    rootFiles.forEach(file => {
      const match = file.match(/^(?:Cinematica|cinematica)[-_]?(\d+)\.(jfif|jpg|jpeg|png|webp)$/i);
      if (match) {
        const idx = match[1];
        const ext = match[2].toLowerCase();
        const sourcePath = path.join(__dirname, file);
        const targetCap = path.join(imagesDir, `Cinematica_${idx}.${ext}`);
        const targetLow = path.join(imagesDir, `cinematica_${idx}.${ext}`);
        const targetJfif = path.join(imagesDir, `Cinematica_${idx}.jfif`);

        [targetCap, targetLow, targetJfif].forEach(targetFile => {
          if (!fs.existsSync(targetFile)) {
            try {
              fs.copyFileSync(sourcePath, targetFile);
              console.log(`Sincronizado ${file} -> ${path.basename(targetFile)} en images/`);
            } catch (_) {}
          }
        });
      }
    });
  } catch (err) {
    console.warn('Error al sincronizar imágenes de cinemática:', err);
  }
}

syncCinematicFilesFromRoot();
setInterval(syncCinematicFilesFromRoot, 2000);

// ==========================================
// SISTEMA DE PUNTAJES GLOBALES Y PILOTOS
// ==========================================
const dataDir = path.join(__dirname, 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const SCORES_FILE = path.join(dataDir, 'global_scores.json');
const PILOTS_FILE = path.join(dataDir, 'pilots.json');

const INITIAL_SCORES = [];

function readGlobalScores() {
  try {
    if (!fs.existsSync(SCORES_FILE)) {
      fs.writeFileSync(SCORES_FILE, JSON.stringify([], null, 2), 'utf-8');
      return [];
    }
    const data = fs.readFileSync(SCORES_FILE, 'utf-8');
    const parsed = JSON.parse(data);
    // Filtrar cualquier score con id que comience con 'seed-'
    const cleaned = Array.isArray(parsed) 
      ? parsed.filter(s => s && s.id && !String(s.id).startsWith('seed-'))
      : [];
    return cleaned;
  } catch (err) {
    console.warn('Error reading global scores:', err);
    return [];
  }
}

function writeGlobalScores(scores) {
  try {
    fs.writeFileSync(SCORES_FILE, JSON.stringify(scores, null, 2), 'utf-8');
  } catch (err) {
    console.error('Error writing global scores:', err);
  }
}

function readPilots() {
  try {
    if (fs.existsSync(PILOTS_FILE)) {
      return JSON.parse(fs.readFileSync(PILOTS_FILE, 'utf-8')) || {};
    }
  } catch (_) {}
  return {};
}

function writePilots(pilots) {
  try {
    fs.writeFileSync(PILOTS_FILE, JSON.stringify(pilots, null, 2), 'utf-8');
  } catch (err) {
    console.error('Error writing pilots file:', err);
  }
}

// ==========================================
// HELPERS HTTP
// ==========================================
function sendJson(res, statusCode, data) {
  const jsonStr = JSON.stringify(data);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(jsonStr),
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type'
  });
  res.end(jsonStr);
}

function readJsonBody(req, limitBytes = 35 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let body = '';
    let size = 0;
    req.on('data', chunk => {
      size += chunk.length;
      if (size > limitBytes) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      body += chunk;
    });
    req.on('end', () => {
      if (!body) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch (err) {
        reject(new Error('Invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

function serveStaticFile(req, res, filePath) {
  if (!fs.existsSync(filePath)) {
    return false;
  }
  let stat;
  try {
    stat = fs.statSync(filePath);
    if (stat.isDirectory()) return false;
  } catch (_) {
    return false;
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';

  const range = req.headers.range;
  if (range && (ext === '.mp3' || ext === '.wav' || ext === '.ogg')) {
    const parts = range.replace(/bytes=/, '').split('-');
    const start = parseInt(parts[0], 10);
    const end = parts[1] ? parseInt(parts[1], 10) : stat.size - 1;
    const chunkSize = (end - start) + 1;
    const fileStream = fs.createReadStream(filePath, { start, end });
    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${stat.size}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': chunkSize,
      'Content-Type': contentType
    });
    fileStream.pipe(res);
  } else {
    res.writeHead(200, {
      'Content-Length': stat.size,
      'Content-Type': contentType,
      'Cache-Control': 'public, max-age=0',
      'Accept-Ranges': 'bytes'
    });
    fs.createReadStream(filePath).pipe(res);
  }
  return true;
}

// ==========================================
// SERVIDOR PRINCIPAL
// ==========================================
const server = http.createServer(async (req, res) => {
  // CORS Preflight
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    });
    res.end();
    return;
  }

  const reqUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = decodeURIComponent(reqUrl.pathname);

  try {
    // 1. GET /api/scores (Almacenamiento local en JSON)
    if (req.method === 'GET' && pathname === '/api/scores') {
      const mode = reqUrl.searchParams.get('mode');
      const limitCount = parseInt(reqUrl.searchParams.get('limit'), 10) || 50;
      let scores = readGlobalScores();

      if (mode && mode !== 'all') {
        scores = scores.filter(s => (s.mode || 'story').toLowerCase() === mode.toLowerCase());
      }

      scores.sort((a, b) => b.score - a.score);
      const topScores = scores.slice(0, limitCount);

      return sendJson(res, 200, {
        success: true,
        source: 'local',
        total: scores.length,
        scores: topScores
      });
    }

    // 2. POST /api/scores (Guarda en archivo local JSON)
    if (req.method === 'POST' && pathname === '/api/scores') {
      const body = await readJsonBody(req);
      const { name, email, score, wave, mode, avatar } = body;

      if (!name || score === undefined) {
        return sendJson(res, 400, { error: 'Nombre y puntuación son requeridos' });
      }

      const cleanName = String(name).trim().slice(0, 24).toUpperCase() || 'PILOTO ANÓNIMO';
      const cleanEmail = String(email || '').trim().slice(0, 80);
      const numScore = Math.max(0, parseInt(score, 10) || 0);
      const numWave = Math.max(1, parseInt(wave, 10) || 1);
      const cleanMode = (mode === 'endless') ? 'endless' : 'story';
      const cleanAvatar = String(avatar || 'valkyrie').slice(0, 32);

      const now = new Date();
      const dateStr = 
        String(now.getDate()).padStart(2, '0') + '/' +
        String(now.getMonth() + 1).padStart(2, '0') + '/' +
        now.getFullYear() + ' ' +
        String(now.getHours()).padStart(2, '0') + ':' +
        String(now.getMinutes()).padStart(2, '0');

      const newScore = {
        id: 'score_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7),
        name: cleanName,
        email: cleanEmail,
        avatar: cleanAvatar,
        score: numScore,
        wave: numWave,
        mode: cleanMode,
        date: dateStr,
        createdAt: now.toISOString()
      };

      const scores = readGlobalScores();
      scores.push(newScore);
      scores.sort((a, b) => b.score - a.score);

      const trimmed = scores.slice(0, 200);
      writeGlobalScores(trimmed);

      const rank = trimmed.findIndex(s => s.id === newScore.id) + 1;

      return sendJson(res, 200, {
        success: true,
        source: 'local',
        rank: rank > 0 ? rank : null,
        score: newScore,
        topScores: trimmed.slice(0, 20)
      });
    }

    // 3. POST /api/auth/pilot
    if (req.method === 'POST' && pathname === '/api/auth/pilot') {
      const body = await readJsonBody(req);
      const { name, email, avatar } = body;
      if (!name) return sendJson(res, 400, { error: 'Nombre es requerido' });

      const pilots = readPilots();
      const key = name.trim().toUpperCase();
      pilots[key] = {
        name: key,
        email: email ? String(email).trim() : (pilots[key]?.email || ''),
        avatar: avatar || pilots[key]?.avatar || 'valkyrie',
        lastSeen: new Date().toISOString()
      };

      writePilots(pilots);
      return sendJson(res, 200, { success: true, pilot: pilots[key] });
    }

    // 4. POST /api/save-menu-image
    if (req.method === 'POST' && pathname === '/api/save-menu-image') {
      const body = await readJsonBody(req);
      const { base64Data } = body;
      if (!base64Data) {
        return sendJson(res, 400, { error: 'No data provided' });
      }
      const cleanBase64 = base64Data.replace(/^data:image\/\w+;base64,/, '');
      const buffer = Buffer.from(cleanBase64, 'base64');

      const targetRoot = path.join(__dirname, 'Main_Menu.jfif');
      const targetImages = path.join(__dirname, 'images', 'Main_Menu.jfif');
      fs.writeFileSync(targetRoot, buffer);
      fs.writeFileSync(targetImages, buffer);

      console.log('Main_Menu.jfif guardado correctamente en el servidor');
      return sendJson(res, 200, { success: true, path: '/Main_Menu.jfif' });
    }

    // 5. POST /api/save-map-image
    if (req.method === 'POST' && pathname === '/api/save-map-image') {
      const body = await readJsonBody(req);
      const { base64Data, filename } = body;
      if (!base64Data) {
        return sendJson(res, 400, { error: 'No data provided' });
      }
      const cleanBase64 = base64Data.replace(/^data:image\/\w+;base64,/, '');
      const buffer = Buffer.from(cleanBase64, 'base64');
      const ext = path.extname(filename || 'mapa.jfif') || '.jfif';
      const targetName = `mapa${ext}`;

      fs.writeFileSync(path.join(__dirname, targetName), buffer);
      fs.writeFileSync(path.join(__dirname, 'images', targetName), buffer);
      fs.writeFileSync(path.join(__dirname, 'mapa.jfif'), buffer);
      fs.writeFileSync(path.join(__dirname, 'images', 'mapa.jfif'), buffer);

      console.log(`Mapa 5760x3240 guardado como ${targetName} y mapa.jfif`);
      return sendJson(res, 200, { success: true, path: `/${targetName}` });
    }

    // 6. POST /api/save-cinematic-image
    if (req.method === 'POST' && pathname === '/api/save-cinematic-image') {
      const body = await readJsonBody(req);
      const { index, base64Data } = body;
      if (!index || !base64Data) {
        return sendJson(res, 400, { error: 'Missing index or base64Data' });
      }
      const cleanBase64 = base64Data.replace(/^data:image\/\w+;base64,/, '');
      const buffer = Buffer.from(cleanBase64, 'base64');

      const fileNameCap = `Cinematica_${index}.jfif`;
      const fileNameLow = `cinematica_${index}.jfif`;

      fs.writeFileSync(path.join(__dirname, 'images', fileNameCap), buffer);
      fs.writeFileSync(path.join(__dirname, 'images', fileNameLow), buffer);
      fs.writeFileSync(path.join(__dirname, fileNameCap), buffer);

      console.log(`Cinemática ${index} guardada correctamente`);
      return sendJson(res, 200, { success: true, path: `/images/${fileNameCap}` });
    }

    // 7. POST /api/save-batch-cinematics
    if (req.method === 'POST' && pathname === '/api/save-batch-cinematics') {
      const body = await readJsonBody(req);
      const { items } = body;
      if (!Array.isArray(items)) {
        return sendJson(res, 400, { error: 'items array required' });
      }
      const imagesDir = path.join(__dirname, 'images');
      items.forEach(({ index, base64Data }) => {
        if (!index || !base64Data) return;
        const cleanBase64 = base64Data.replace(/^data:image\/\w+;base64,/, '');
        const buffer = Buffer.from(cleanBase64, 'base64');
        fs.writeFileSync(path.join(imagesDir, `Cinematica_${index}.jfif`), buffer);
        fs.writeFileSync(path.join(imagesDir, `cinematica_${index}.jfif`), buffer);
        fs.writeFileSync(path.join(__dirname, `Cinematica_${index}.jfif`), buffer);
      });
      console.log(`${items.length} imágenes de cinemática guardadas en lote`);
      return sendJson(res, 200, { success: true, count: items.length });
    }

    // 8. Sincronización al vuelo para imágenes
    if (pathname.startsWith('/images/')) {
      const filename = path.basename(pathname);
      const inImages = path.join(__dirname, 'images', filename);
      if (fs.existsSync(inImages)) {
        serveStaticFile(req, res, inImages);
        return;
      }
      const inRoot = path.join(__dirname, filename);
      if (fs.existsSync(inRoot)) {
        try {
          fs.copyFileSync(inRoot, inImages);
          console.log(`Copiado ${filename} desde raíz a images/ bajo petición`);
          serveStaticFile(req, res, inImages);
          return;
        } catch (_) {}
      }
    }

    // Comprobar sincronización inversa para mapa si se solicita desde raíz
    if (/^\/mapa[-_]?.*\.(jfif|png|jpg|jpeg|webp)$/i.test(pathname)) {
      const mapName = path.basename(pathname);
      const inRoot = path.join(__dirname, mapName);
      if (fs.existsSync(inRoot)) {
        serveStaticFile(req, res, inRoot);
        return;
      }
      const inImages = path.join(__dirname, 'images', mapName);
      if (fs.existsSync(inImages)) {
        serveStaticFile(req, res, inImages);
        return;
      }
    }

    // 9. Servir archivos estáticos generales
    let safePath = pathname === '/' ? '/index.html' : pathname;
    // Prevenir directory traversal
    const normalized = path.normalize(safePath).replace(/^(\.\.[\/\\])+/, '');
    const absolutePath = path.join(__dirname, normalized);

    if (serveStaticFile(req, res, absolutePath)) {
      return;
    }

    // Fallback a index.html para rutas no encontradas
    const indexPath = path.join(__dirname, 'index.html');
    if (serveStaticFile(req, res, indexPath)) {
      return;
    }

    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not Found');
  } catch (err) {
    console.error('Server error handling request:', err);
    sendJson(res, 500, { error: err.message });
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running at http://0.0.0.0:${PORT}`);
});
