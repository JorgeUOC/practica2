/**
 * utils.js — Funciones de utilidad
 *
 * Incluye las funciones de la PRA1 que se reutilizan (podéis copiar las
 * vuestras y adaptarlas) y las funciones nuevas de la PRA2.
 */
const MS_PER_DAY = 24 * 60 * 60 * 1000;

// Number.isInteger ya devuelve false para cualquier valor que no sea un número,
// así que no hace falta comprobar el tipo por separado.
const isPositiveInteger = (value) => Number.isInteger(value) && value > 0;

const isValidRating = (value) =>
  value === null || (typeof value === 'number' && value >= 0 && value <= 10);

const isNonEmptyString = (value) => typeof value === 'string' && value.trim() !== '';

/* =====================================================
   FUNCIONES DE LA PRA1
===================================================== */

/**
 * Busca recursivamente un episodio por temporada y número.
 *
 * @param {Object[]} episodes
 * @param {number}   season
 * @param {number}   number
 * @returns {Object|null}
 */
function findEpisodeByNumber(episodes, season, number, index = 0) {
  // Solo validamos en la llamada inicial: en las recursivas los parámetros
  // son los mismos y repetir la comprobación sería trabajo inútil.
  if (index === 0
    && (!Array.isArray(episodes) || !isPositiveInteger(season) || !isPositiveInteger(number))) {
    console.warn('findEpisodeByNumber: se esperaba un array de episodios y temporada/número enteros positivos.');
    return null;
  }

  if (index >= episodes.length) return null;

  const episode = episodes[index];
  if (episode.season === season && episode.number === number) return episode;

  // Como los episodios están ordenados, si ya hemos pasado a una temporada
  // posterior el episodio no existe y no hace falta seguir recorriendo.
  if (episode.season > season) return null;

  return findEpisodeByNumber(episodes, season, number, index + 1);
}

/**
 * Días naturales que faltan desde `today` hasta `isoDate` (aaaa-mm-dd).
 * Negativo si la fecha ya ha pasado; null si la fecha no es válida.
 *
 * @param {string} isoDate
 * @param {Date}   [today=new Date()]
 * @returns {number|null}
 */
function daysUntil(isoDate, today = new Date()) {
  const match = typeof isoDate === 'string' ? isoDate.match(ISO_DATE_PATTERN) : null;
  if (match === null) {
    return null;
  }
  if (!(today instanceof Date) || Number.isNaN(today.getTime())) {
    console.warn('daysUntil: la fecha de referencia no es un Date válido.');
    return null;
  }

  const [, year, month, day] = match.map(Number);
  const targetTime = Date.UTC(year, month - 1, day);

  const target = new Date(targetTime);
  if (
    target.getUTCFullYear() !== year ||
    target.getUTCMonth() !== month - 1 ||
    target.getUTCDate() !== day
  ) {
    console.warn(`daysUntil: "${isoDate}" no es una fecha real.`);
    return null;
  }

  const todayTime = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  return (targetTime - todayTime) / MS_PER_DAY;
}

/**
 * Siguiente episodio pendiente de una serie según el progreso del usuario,
 * o null si no quedan episodios pendientes.
 *
 * @param {Show}     show
 * @param {Progress} progress
 * @returns {Object|null}
 */
function getNextPendingEpisode(show, progress) {
  if (!(show instanceof Show) || !(progress instanceof Progress)) {
    console.warn('getNextPendingEpisode: se esperaba un Show y un Progress.');
    return null;
  }
  if (progress.showId !== show.id) {
    console.warn(`getNextPendingEpisode: el progreso no pertenece a "${show.name}".`);
    return null;
  }
  if (!Array.isArray(show.episodes) || show.episodes.length === 0) {
    return null;
  }

  return (
    show.episodes.find(
      (ep) =>
        ep.season > progress.currentSeason ||
        (ep.season === progress.currentSeason && ep.number > progress.currentEpisode)
    ) ?? null
  );
}


/* =====================================================
   FUNCIONES NUEVAS DE LA PRA2
===================================================== */

/**
 * true si el episodio ya se ha emitido (hoy o antes). Un episodio sin fecha
 * se considera no emitido.
 *
 * @param {Object} episode
 * @param {Date}   [today=new Date()]
 * @returns {boolean}
 */
function isEpisodeAired(episode, today = new Date()) {
    //...
}

/**
 * Convierte un texto HTML (como el summary de la API) en texto plano.
 * Pista: DOMParser y textContent.
 *
 * @param {string|null} html
 * @returns {string}
 */
function stripHtml(html) {
    //...
}

/**
 * Texto de la cuenta atrás a partir de los días que devuelve daysUntil:
 * "Hoy", "Mañana", "En X días", "Ya emitido" o "Fecha por confirmar" (null).
 *
 * @param {number|null} days
 * @returns {string}
 */
function formatRelative(days) {
    //...
}

/**
 * Devuelve un array nuevo con los pares { show, progress } de la lista,
 * ordenados por la fecha de emisión de su próximo episodio pendiente
 * (de la más antigua a la más reciente). Las series sin episodio pendiente,
 * o cuyo próximo episodio no tiene fecha, van al final.
 *
 * @param {ShowList} showList
 * @param {Date}     [today=new Date()]
 * @returns {Object[]}
 */
function sortByNextAiring(showList, today = new Date()) {
    //...
}

/* Añadid las funciones que consideréis necesarias */
