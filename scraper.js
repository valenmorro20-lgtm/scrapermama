require('dotenv').config();
const axios = require('axios');

const GOOGLE_API_KEY = process.env.GOOGLE_API_KEY;
const PLACES_BASE    = 'https://maps.googleapis.com/maps/api/place';
const MIN_RATING     = parseFloat(process.env.MIN_RATING  || '4.0');
const MIN_REVIEWS    = parseInt(process.env.MIN_REVIEWS   || '5', 10);

// ~50 ciudades cubriendo todas las provincias argentinas
const CITIES = [
  // CABA
  { name: 'Buenos Aires (CABA)',  query: 'Ciudad Autónoma de Buenos Aires, Argentina' },
  // Buenos Aires Provincia
  { name: 'La Plata',             query: 'La Plata, Buenos Aires, Argentina' },
  { name: 'Mar del Plata',        query: 'Mar del Plata, Buenos Aires, Argentina' },
  { name: 'Bahía Blanca',         query: 'Bahía Blanca, Buenos Aires, Argentina' },
  { name: 'Quilmes',              query: 'Quilmes, Buenos Aires, Argentina' },
  { name: 'Lanús',                query: 'Lanús, Buenos Aires, Argentina' },
  { name: 'Lomas de Zamora',      query: 'Lomas de Zamora, Buenos Aires, Argentina' },
  { name: 'Morón',                query: 'Morón, Buenos Aires, Argentina' },
  { name: 'San Isidro',           query: 'San Isidro, Buenos Aires, Argentina' },
  { name: 'Tigre',                query: 'Tigre, Buenos Aires, Argentina' },
  { name: 'Tandil',               query: 'Tandil, Buenos Aires, Argentina' },
  { name: 'Junín',                query: 'Junín, Buenos Aires, Argentina' },
  { name: 'San Nicolás',          query: 'San Nicolás, Buenos Aires, Argentina' },
  { name: 'Campana',              query: 'Campana, Buenos Aires, Argentina' },
  { name: 'Pergamino',            query: 'Pergamino, Buenos Aires, Argentina' },
  // Córdoba
  { name: 'Córdoba Capital',      query: 'Córdoba, Córdoba, Argentina' },
  { name: 'Río Cuarto',           query: 'Río Cuarto, Córdoba, Argentina' },
  { name: 'San Francisco',        query: 'San Francisco, Córdoba, Argentina' },
  { name: 'Villa María',          query: 'Villa María, Córdoba, Argentina' },
  { name: 'Villa Carlos Paz',     query: 'Villa Carlos Paz, Córdoba, Argentina' },
  // Santa Fe
  { name: 'Rosario',              query: 'Rosario, Santa Fe, Argentina' },
  { name: 'Santa Fe Capital',     query: 'Santa Fe, Santa Fe, Argentina' },
  { name: 'Rafaela',              query: 'Rafaela, Santa Fe, Argentina' },
  { name: 'Venado Tuerto',        query: 'Venado Tuerto, Santa Fe, Argentina' },
  // Mendoza
  { name: 'Mendoza Capital',      query: 'Mendoza, Mendoza, Argentina' },
  { name: 'San Rafael',           query: 'San Rafael, Mendoza, Argentina' },
  { name: 'Godoy Cruz',           query: 'Godoy Cruz, Mendoza, Argentina' },
  // Tucumán
  { name: 'San Miguel de Tucumán',query: 'San Miguel de Tucumán, Tucumán, Argentina' },
  // Salta
  { name: 'Salta Capital',        query: 'Salta, Salta, Argentina' },
  { name: 'Orán',                 query: 'Orán, Salta, Argentina' },
  // Jujuy
  { name: 'San Salvador de Jujuy',query: 'San Salvador de Jujuy, Jujuy, Argentina' },
  // Entre Ríos
  { name: 'Paraná',               query: 'Paraná, Entre Ríos, Argentina' },
  { name: 'Concordia',            query: 'Concordia, Entre Ríos, Argentina' },
  { name: 'Gualeguaychú',         query: 'Gualeguaychú, Entre Ríos, Argentina' },
  // Chaco
  { name: 'Resistencia',          query: 'Resistencia, Chaco, Argentina' },
  // Misiones
  { name: 'Posadas',              query: 'Posadas, Misiones, Argentina' },
  { name: 'Oberá',                query: 'Oberá, Misiones, Argentina' },
  // San Juan
  { name: 'San Juan Capital',     query: 'San Juan, San Juan, Argentina' },
  // San Luis
  { name: 'San Luis Capital',     query: 'San Luis, San Luis, Argentina' },
  // La Rioja
  { name: 'La Rioja Capital',     query: 'La Rioja, La Rioja, Argentina' },
  // Catamarca
  { name: 'Catamarca Capital',    query: 'San Fernando del Valle de Catamarca, Catamarca, Argentina' },
  // Santiago del Estero
  { name: 'Santiago del Estero',  query: 'Santiago del Estero, Santiago del Estero, Argentina' },
  // Formosa
  { name: 'Formosa Capital',      query: 'Formosa, Formosa, Argentina' },
  // Corrientes
  { name: 'Corrientes Capital',   query: 'Corrientes, Corrientes, Argentina' },
  { name: 'Goya',                 query: 'Goya, Corrientes, Argentina' },
  // Neuquén
  { name: 'Neuquén Capital',      query: 'Neuquén, Neuquén, Argentina' },
  // Río Negro
  { name: 'Bariloche',            query: 'San Carlos de Bariloche, Río Negro, Argentina' },
  { name: 'Viedma',               query: 'Viedma, Río Negro, Argentina' },
  { name: 'Cipolletti',           query: 'Cipolletti, Río Negro, Argentina' },
  // Chubut
  { name: 'Comodoro Rivadavia',   query: 'Comodoro Rivadavia, Chubut, Argentina' },
  { name: 'Trelew',               query: 'Trelew, Chubut, Argentina' },
  // Santa Cruz
  { name: 'Río Gallegos',         query: 'Río Gallegos, Santa Cruz, Argentina' },
  // Tierra del Fuego
  { name: 'Ushuaia',              query: 'Ushuaia, Tierra del Fuego, Argentina' },
  // La Pampa
  { name: 'Santa Rosa',           query: 'Santa Rosa, La Pampa, Argentina' },
];

class Scraper {
  constructor(supabase, io) {
    this.supabase = supabase;
    this.io       = io;
    this.running  = false;
    this.stats    = { processed: 0, saved: 0, skipped: 0, errors: 0, currentCity: '' };
  }

  // ── Punto de entrada ──────────────────────────────────────────────────────
  async start() {
    this.running = true;
    this.stats   = { processed: 0, saved: 0, skipped: 0, errors: 0, currentCity: '' };

    this.log('info', `Scraper iniciado — ${CITIES.length} ciudades en cola.`);
    this.log('info', `Filtros: rating ≥ ${MIN_RATING} · reseñas ≥ ${MIN_REVIEWS} · sin sitio web`);

    for (const city of CITIES) {
      if (!this.running) break;

      this.stats.currentCity = city.name;
      this.log('city', `Buscando en ${city.name}…`);
      this.broadcastStats();

      try {
        await this.scrapeCity(city);
      } catch (err) {
        this.log('error', `Error en ${city.name}: ${err.message}`);
        this.stats.errors++;
      }

      await this.sleep(800); // pausa entre ciudades
    }

    this.running = false;
    this.stats.currentCity = '';
    this.log('done', `Finalizado. ${this.stats.saved} leads guardados de ${this.stats.processed} procesados.`);
    this.broadcastStats();
    this.io.emit('scraper-finished', { stats: this.stats });
  }

  // ── Scraping por ciudad ───────────────────────────────────────────────────
  async scrapeCity(city) {
    let pageToken = null;
    let page      = 0;

    do {
      if (!this.running) break;

      const { results, next_page_token } = await this.textSearch(city.query, pageToken);
      pageToken = next_page_token || null;

      for (const place of results) {
        if (!this.running) break;

        this.stats.processed++;

        // Filtro rápido (sin llamada extra a la API)
        if (!place.rating || place.rating < MIN_RATING) {
          this.stats.skipped++;
          continue;
        }
        if (!place.user_ratings_total || place.user_ratings_total < MIN_REVIEWS) {
          this.stats.skipped++;
          continue;
        }

        try {
          // Obtener detalles: website + teléfono (1 llamada extra por lugar)
          const details = await this.getPlaceDetails(place.place_id);
          await this.sleep(150);

          // Filtro: NO debe tener sitio web
          if (details.website) {
            this.stats.skipped++;
            continue;
          }

          const lead = {
            place_id:      place.place_id,
            name:          place.name,
            address:       place.formatted_address || null,
            phone:         details.formatted_phone_number || null,
            rating:        place.rating,
            reviews_count: place.user_ratings_total,
            city:          city.name,
            lat:           place.geometry?.location?.lat  || null,
            lng:           place.geometry?.location?.lng  || null,
            has_website:   false,
          };

          const saved = await this.saveLead(lead);
          if (saved) {
            this.stats.saved++;
            this.log('lead', `✓ ${lead.name} (${lead.city}) — ${lead.rating}★ · ${lead.reviews_count} reseñas`);
            this.io.emit('new-lead', { lead, stats: this.stats });
          }
          this.broadcastStats();

        } catch (err) {
          this.stats.errors++;
          this.log('error', `Detalle fallido (${place.name}): ${err.message}`);
        }
      }

      page++;
      // Google exige ≥2 s antes de usar next_page_token
      if (pageToken) await this.sleep(2500);

    } while (pageToken && page < 3 && this.running);
  }

  // ── Google Places: Text Search ────────────────────────────────────────────
  async textSearch(cityQuery, pageToken = null) {
    const params = {
      query:    `estudio jurídico ${cityQuery}`,
      key:      GOOGLE_API_KEY,
      language: 'es',
      region:   'ar',
    };
    if (pageToken) params.pagetoken = pageToken;

    const { data } = await axios.get(`${PLACES_BASE}/textsearch/json`, { params, timeout: 15000 });

    if (data.status === 'REQUEST_DENIED')   throw new Error('API Key inválida o sin permisos de Places.');
    if (data.status === 'OVER_QUERY_LIMIT') throw new Error('Cuota de Google API agotada.');
    if (data.status === 'ZERO_RESULTS')     return { results: [], next_page_token: null };

    return { results: data.results || [], next_page_token: data.next_page_token };
  }

  // ── Google Places: Place Details ──────────────────────────────────────────
  async getPlaceDetails(placeId) {
    const { data } = await axios.get(`${PLACES_BASE}/details/json`, {
      params: {
        place_id: placeId,
        fields:   'website,formatted_phone_number',
        key:      GOOGLE_API_KEY,
        language: 'es',
      },
      timeout: 15000,
    });
    return data.result || {};
  }

  // ── Supabase: guardar lead ────────────────────────────────────────────────
  async saveLead(lead) {
    const { error } = await this.supabase.from('leads').insert(lead);

    if (error) {
      // 23505 = unique_violation (place_id duplicado) → silencioso
      if (error.code === '23505') return false;
      throw new Error(error.message);
    }
    return true;
  }

  // ── Control ───────────────────────────────────────────────────────────────
  stop() {
    this.running = false;
    this.log('warn', 'Scraper detenido por el usuario.');
    this.io.emit('scraper-stopped', { stats: this.stats });
  }

  // ── Helpers ───────────────────────────────────────────────────────────────
  log(type, message) {
    const entry = { type, message, ts: new Date().toISOString() };
    this.io.emit('log', entry);
    console.log(`[${type.toUpperCase()}] ${message}`);
  }

  broadcastStats() {
    this.io.emit('stats-update', { stats: this.stats });
  }

  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

module.exports = { Scraper, CITIES };
