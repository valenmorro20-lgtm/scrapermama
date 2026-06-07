require('dotenv').config();
const express          = require('express');
const http             = require('http');
const { Server }       = require('socket.io');
const path             = require('path');
const { createClient } = require('@supabase/supabase-js');
const { Scraper }      = require('./scraper');

// ── Validar variables de entorno ──────────────────────────────────────────
const requiredEnv = ['GOOGLE_API_KEY', 'SUPABASE_URL', 'SUPABASE_ANON_KEY'];
for (const key of requiredEnv) {
  if (!process.env[key]) {
    console.error(`ERROR: Falta la variable de entorno ${key}`);
    process.exit(1);
  }
}

// ── Inicialización ────────────────────────────────────────────────────────
const app    = express();
const server = http.createServer(app);
const io     = new Server(server, { cors: { origin: '*' } });

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_ANON_KEY
);

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// ── REST API ──────────────────────────────────────────────────────────────

// GET /api/leads — todos los leads guardados
app.get('/api/leads', async (req, res) => {
  const { data, error } = await supabase
    .from('leads')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(500);

  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

// GET /api/leads/stats — estadísticas rápidas
app.get('/api/leads/stats', async (req, res) => {
  const { count, error } = await supabase
    .from('leads')
    .select('*', { count: 'exact', head: true });

  if (error) return res.status(500).json({ error: error.message });
  res.json({ total: count });
});

// DELETE /api/leads — borrar todos los leads (botón "Limpiar")
app.delete('/api/leads', async (req, res) => {
  const { error } = await supabase
    .from('leads')
    .delete()
    .gte('id', '00000000-0000-0000-0000-000000000000'); // condición siempre true

  if (error) return res.status(500).json({ error: error.message });
  res.json({ success: true });
});

// ── Socket.IO ─────────────────────────────────────────────────────────────
let scraperInstance = null;

io.on('connection', (socket) => {
  console.log(`Cliente conectado: ${socket.id}`);

  // Informar si el scraper ya está corriendo al reconectar
  if (scraperInstance?.running) {
    socket.emit('scraper-already-running', { stats: scraperInstance.stats });
  }

  socket.on('start-scraper', () => {
    if (scraperInstance?.running) {
      socket.emit('log', {
        type:    'warn',
        message: 'El scraper ya está corriendo.',
        ts:      new Date().toISOString(),
      });
      return;
    }
    scraperInstance = new Scraper(supabase, io);
    scraperInstance.start().catch(err => {
      io.emit('log', { type: 'error', message: `Error crítico: ${err.message}`, ts: new Date().toISOString() });
      io.emit('scraper-finished', { stats: scraperInstance.stats });
    });
  });

  socket.on('stop-scraper', () => {
    scraperInstance?.stop();
  });

  socket.on('disconnect', () => {
    console.log(`Cliente desconectado: ${socket.id}`);
  });
});

// ── Inicio del servidor ───────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log('');
  console.log('  ╔══════════════════════════════════════╗');
  console.log('  ║       SCRAPER MAMA — Servidor        ║');
  console.log(`  ║   http://localhost:${PORT}              ║`);
  console.log('  ╚══════════════════════════════════════╝');
  console.log('');
});
