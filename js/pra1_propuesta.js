/**
 * =============================================================================
 * PROGRAMACIÓN WEB - PRÁCTICA 1
 * Seguimiento de series de TV con JavaScript (datos de TVmaze)
 * =============================================================================
 *
 * Este archivo implementa las 9 etapas de la práctica utilizando:
 *   - Clases con campos privados, getters y setters
 *   - Métodos de clase y funciones flecha
 *   - Recursividad, reduce, map, filter
 *   - Destructuring y spread operator
 *   - Manejo de fechas con el objeto Date
 *
 * Convenciones seguidas:
 *   - Se usa `const` para valores que no cambian y `let` para los que sí.
 *   - Las funciones anónimas se escriben como arrow functions.
 *   - Los nombres siguen camelCase (variables/funciones) y PascalCase (clases).
 *   - Todos los identificadores están en inglés.
 *   - Las comparaciones son siempre estrictas (=== / !==).
 *   - Se usan métodos de Array en lugar de bucles for/while
 *     (excepto en la función recursiva de la etapa 5.1).
 *   - Los datos no válidos se gestionan siempre igual: aviso con console.warn,
 *     sin modificar ningún dato, y devolviendo false / null / [].
 *   - Los comentarios siguen las 9 reglas de Ellen Spertus:
 *     explicar el "por qué", no el "qué" evidente en el código.
 * =============================================================================
 */

/* =============================================================================
   UTILIDADES COMPARTIDAS
   ============================================================================= */

// Milisegundos de un día UTC. En UTC todos los días duran exactamente 24 h,
// cosa que no ocurre en hora local los días de cambio de hora.
const MS_PER_DAY = 24 * 60 * 60 * 1000;

// Number.isInteger ya devuelve false para cualquier valor que no sea un número,
// así que no hace falta comprobar el tipo por separado.
const isPositiveInteger = (value) => Number.isInteger(value) && value > 0;

const isValidRating = (value) =>
  value === null || (typeof value === 'number' && value >= 0 && value <= 10);

const isNonEmptyString = (value) => typeof value === 'string' && value.trim() !== '';


/* =============================================================================
   ETAPA 1 — Clase Show (3 puntos)
   Representa una serie con sus datos de catálogo (los que vendrán de la API).
   ============================================================================= */

class Show {
  // El valor real de la valoración vive en un campo privado: si el setter
  // escribiera en this.rating se llamaría a sí mismo indefinidamente.
  // Se inicializa a null para que, si el constructor recibe un valor no válido,
  // la serie quede "sin valorar" en lugar de undefined.
  #rating = null;

  /**
   * Recibe un único objeto con los datos de la serie. Así, en la PRA2 bastará
   * con adaptar la respuesta de la API a este formato para crear instancias.
   *
   * @param {Object}      data
   * @param {number}      data.id          - Identificador único (entero positivo).
   * @param {string}      data.name        - Título de la serie.
   * @param {string}      data.summary     - Sinopsis en texto plano.
   * @param {string}      data.premiered   - Fecha de estreno (aaaa-mm-dd).
   * @param {string}      data.status      - Running, Ended o To Be Determined.
   * @param {number|null} data.rating      - Valoración 0-10 o null.
   * @param {string}      data.type        - Scripted, Reality, Documentary…
   * @param {string[]}    data.genres      - Géneros.
   * @param {Object|null} data.network     - Cadena { name, country } o null.
   * @param {Object|null} data.webChannel  - Plataforma { name, country } o null.
   * @param {string}      data.imageUrl    - URL de la imagen principal.
   * @param {number}      data.weight      - Popularidad (mayor = más popular).
   * @param {Object[]}    data.episodes    - Episodios ordenados por temporada y número.
   */
  constructor({
    id,
    name,
    summary = '',
    premiered = null,
    status = 'To Be Determined',
    rating = null,
    type = '',
    genres = [],
    network = null,
    webChannel = null,
    imageUrl = '',
    weight = 0,
    episodes = [],
  }) {
    // Un constructor no puede "devolver null", así que ante datos básicos
    // incorrectos avisamos y seguimos: el objeto se crea igualmente.
    if (!isPositiveInteger(id)) {
      console.warn(`Show: el id debe ser un número entero positivo. Recibido: ${JSON.stringify(id)}`);
    }
    if (!isNonEmptyString(name)) {
      console.warn('Show: el nombre debe ser un texto no vacío.');
    }
    if (!Array.isArray(genres)) {
      console.warn(`Show "${name}": genres no es un array; se inicializa vacío.`);
    }
    if (!Array.isArray(episodes)) {
      console.warn(`Show "${name}": episodes no es un array; se inicializa vacío.`);
    }

    this.id = id;
    this.name = name;
    this.summary = summary;
    this.premiered = premiered;
    this.status = status;
    this.rating = rating; // Pasa por el setter, así que también se valida aquí.
    this.type = type;
    this.genres = Array.isArray(genres) ? genres : [];
    this.network = network;
    this.webChannel = webChannel;
    this.imageUrl = imageUrl;
    this.weight = weight;
    this.episodes = Array.isArray(episodes) ? episodes : [];
  }

  // ── Getters y setters ────────────────────────────────────────────────────

  get rating() {
    return this.#rating;
  }

  /** Solo se aceptan null (sin valorar) o números entre 0 y 10. */
  set rating(newRating) {
    if (!isValidRating(newRating)) {
      console.warn(`Show "${this.name}": valoración no válida (${JSON.stringify(newRating)}); se mantiene ${this.#rating}.`);
      return;
    }
    this.#rating = newRating;
  }

  /**
   * Nombre de la cadena o plataforma de emisión. TVmaze usa network para la
   * televisión tradicional y webChannel para las plataformas online; así el
   * resto del código no tiene que distinguir entre ambos casos.
   */
  get platform() {
    return this.network?.name ?? this.webChannel?.name ?? null;
  }
}


/* =============================================================================
   ETAPA 2 — Clase Progress (2 puntos)
   Progreso de visionado de un usuario en una serie concreta.
   Se separa de Show porque el catálogo es común y el progreso es personal:
   en la PRA2 se guardará por separado de los datos que llegan de la API.
   ============================================================================= */

class Progress {
  /**
   * @param {number} showId - id de la serie a la que pertenece el progreso.
   */
  constructor(showId) {
    this.showId = showId;
    // 0 / 0 significa "sin empezar": ningún episodio real tiene temporada 0.
    this.currentSeason = 0;
    this.currentEpisode = 0;
  }

  /**
   * Marca como último visto el episodio indicado.
   *
   * @param {number} season - Temporada (entero positivo).
   * @param {number} number - Episodio dentro de la temporada (entero positivo).
   * @returns {boolean} true si se ha actualizado el progreso.
   */
  advance(season, number) {
    if (!isPositiveInteger(season) || !isPositiveInteger(number)) {
      console.warn(`Progress.advance: temporada y episodio deben ser enteros positivos. Recibido: ${JSON.stringify(season)}, ${JSON.stringify(number)}`);
      return false;
    }
    this.currentSeason = season;
    this.currentEpisode = number;
    return true;
  }

  reset() {
    this.currentSeason = 0;
    this.currentEpisode = 0;
  }

  get hasStarted() {
    return this.currentSeason > 0;
  }
}


/* =============================================================================
   ETAPA 3 — Clase ShowList (3 puntos)
   Lista de series que sigue el usuario, cada una con su progreso.
   ============================================================================= */

class ShowList {
  // Array de pares { show, progress }. Es privado para que nadie pueda
  // añadir elementos sin pasar por addShow y sus validaciones.
  #entries = [];

  /** Copia del array de pares: modificarla no altera la lista. */
  get entries() {
    return [...this.#entries];
  }

  /** Solo los objetos Show, para las funciones que trabajan con series. */
  get shows() {
    return this.#entries.map(({ show }) => show);
  }

  /**
   * Busca el par { show, progress } de una serie.
   * Lo usan varios métodos, así que evitamos repetir la búsqueda.
   *
   * @param {number} showId
   * @returns {Object|undefined}
   */
  findEntry(showId) {
    return this.#entries.find(({ show }) => show.id === showId);
  }

  /**
   * Añade una serie creando su progreso inicial.
   *
   * @param {Show} show
   * @returns {boolean} true si se ha añadido.
   */
  addShow(show) {
    if (!(show instanceof Show)) {
      console.warn('addShow: solo se pueden añadir objetos de la clase Show.');
      return false;
    }
    if (this.findEntry(show.id) !== undefined) {
      console.warn(`addShow: "${show.name}" ya está en la lista.`);
      return false;
    }
    this.#entries.push({ show, progress: new Progress(show.id) });
    return true;
  }

  /**
   * @param {number} showId
   * @returns {boolean} true si se ha eliminado.
   */
  removeShow(showId) {
    const previousLength = this.#entries.length;
    this.#entries = this.#entries.filter(({ show }) => show.id !== showId);

    // Si la longitud no cambia es que no había ninguna serie con ese id.
    if (this.#entries.length === previousLength) {
      console.warn(`removeShow: no hay ninguna serie con id ${showId}.`);
      return false;
    }
    return true;
  }

  /**
   * @param {number} showId
   * @returns {boolean} true si se ha reiniciado.
   */
  resetProgress(showId) {
    const entry = this.findEntry(showId);
    if (entry === undefined) {
      console.warn(`resetProgress: no hay ninguna serie con id ${showId}.`);
      return false;
    }
    entry.progress.reset();
    return true;
  }

  showList() {
    if (this.#entries.length === 0) {
      console.log('  La lista está vacía.');
      return;
    }
    this.#entries.forEach(({ show, progress }, index) => {
      const rating = show.rating ?? 'Sin valorar';
      const status = progress.hasStarted
        ? `T${progress.currentSeason}E${progress.currentEpisode}`
        : 'Sin empezar';
      console.log(`  ${index + 1}. ${show.name} | ${show.type} | ${rating} | ${status}`);
    });
  }

  /* ===========================================================================
     ETAPA 4 — Funciones flecha dentro de ShowList (2 puntos)
     Al ser arrow functions, `this` queda ligado a la instancia aunque el
     método se pase como callback (por ejemplo, a un evento en la PRA2).
     =========================================================================== */

  /**
   * @param {...Show} shows
   * @returns {number} Número de series añadidas realmente.
   */
  addMultipleShows = (...shows) =>
    // Reutilizamos addShow para no duplicar las validaciones.
    shows.reduce((added, show) => (this.addShow(show) ? added + 1 : added), 0);

  /**
   * @param {number} minRating - Mínimo (incluido), entre 0 y 10.
   * @param {number} maxRating - Máximo (incluido), entre 0 y 10.
   * @returns {Object[]} Pares { show, progress } dentro del rango.
   */
  getShowsByRatingRange = (minRating, maxRating) => {
    // isValidRating acepta null, pero aquí un límite null no tiene sentido.
    if (minRating === null || maxRating === null
      || !isValidRating(minRating) || !isValidRating(maxRating)) {
      console.warn('getShowsByRatingRange: los límites deben ser números entre 0 y 10.');
      return [];
    }
    if (minRating > maxRating) {
      console.warn(`getShowsByRatingRange: el mínimo (${minRating}) es mayor que el máximo (${maxRating}).`);
      return [];
    }
    return this.#entries.filter(({ show: { rating } }) =>
      rating !== null && rating >= minRating && rating <= maxRating);
  };

  /**
   * @returns {Object[]} Copia de los pares ordenada por weight descendente.
   */
  sortShowsByPopularity = () =>
    // sort modifica el array sobre el que se llama; ordenamos una copia
    // para no alterar el orden de la lista original.
    [...this.#entries].sort((a, b) => b.show.weight - a.show.weight);

  /* ===========================================================================
     ETAPA 5.2 — markEpisodeWatched (forma parte de la etapa 5)
     =========================================================================== */

  /**
   * Avanza el progreso de una serie hasta su siguiente episodio.
   *
   * @param {number} showId
   * @returns {Object|null} El episodio marcado como visto, o null.
   */
  markEpisodeWatched(showId) {
    const entry = this.findEntry(showId);
    if (entry === undefined) {
      console.warn(`markEpisodeWatched: no hay ninguna serie con id ${showId}.`);
      return null;
    }

    const nextEpisode = findNextEpisode(entry.show, entry.progress);
    if (nextEpisode === null) {
      console.warn(`markEpisodeWatched: ya has visto todos los episodios de "${entry.show.name}".`);
      return null;
    }

    entry.progress.advance(nextEpisode.season, nextEpisode.number);
    return nextEpisode;
  }
}


/* =============================================================================
   ETAPA 5 — Función recursiva (4 puntos)
   ============================================================================= */

/**
 * 5.1 — Busca recursivamente un episodio por temporada y número.
 *
 * Caso base: se ha llegado al final del array, o el episodio actual es el
 * buscado. Caso recursivo: se comprueba el siguiente índice.
 *
 * @param {Object[]} episodes - Episodios ordenados por temporada y número.
 * @param {number}   season
 * @param {number}   number
 * @param {number}   [index=0] - Posición que se está comprobando.
 * @returns {Object|null} El episodio o null si no existe.
 */
const findEpisodeByNumber = (episodes, season, number, index = 0) => {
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
};

/**
 * Regla del "siguiente episodio" que comparten markEpisodeWatched (5.2)
 * y getNextPendingEpisode (8). Se escribe una sola vez para que ambas
 * funciones den siempre el mismo resultado.
 *
 * @param {Show}     show
 * @param {Progress} progress
 * @returns {Object|null}
 */
const findNextEpisode = ({ episodes }, { currentSeason, currentEpisode }) => {
  if (currentSeason === 0) return findEpisodeByNumber(episodes, 1, 1);

  // Si no hay más episodios en la temporada actual, probamos con el
  // primero de la siguiente.
  return findEpisodeByNumber(episodes, currentSeason, currentEpisode + 1)
    ?? findEpisodeByNumber(episodes, currentSeason + 1, 1);
};


/* =============================================================================
   ETAPA 6 — Uso de reduce (4 puntos)
   ============================================================================= */

/**
 * @param {Show[]} shows
 * @returns {{genre: string, count: number}|null} Género más frecuente;
 *          en caso de empate, el primero en orden alfabético.
 */
const getMostCommonGenre = (shows) => {
  if (!Array.isArray(shows) || shows.length === 0) {
    console.warn('getMostCommonGenre: se esperaba un array de series no vacío.');
    return null;
  }

  // Primero contamos cuántas veces aparece cada género: { Drama: 5, ... }.
  // flatMap junta los géneros de todas las series en un único array.
  const genreCounts = shows
    .flatMap(({ genres }) => genres)
    .reduce((counts, genre) => {
      counts[genre] = (counts[genre] ?? 0) + 1;
      return counts;
    }, {});

  const countEntries = Object.entries(genreCounts);
  if (countEntries.length === 0) {
    console.warn('getMostCommonGenre: ninguna serie tiene géneros.');
    return null;
  }

  // Después nos quedamos con el máximo, deshaciendo empates por orden alfabético.
  return countEntries.reduce((best, [genre, count]) =>
    (count > best.count || (count === best.count && genre.localeCompare(best.genre) < 0)
      ? { genre, count }
      : best),
  { genre: null, count: 0 });
};


/* =============================================================================
   ETAPA 7 — Destructuring y spread (3 puntos)
   ============================================================================= */

/**
 * Muestra la información principal de una serie y devuelve una copia
 * con el campo following: true.
 *
 * @param {Show} show
 * @returns {Object|null}
 */
const getShowInfo = (show) => {
  if (!(show instanceof Show)) {
    console.warn('getShowInfo: se esperaba un objeto de la clase Show.');
    return null;
  }

  const {
    name,
    type,
    rating,
    genres: [firstGenre = 'Sin género'] = [],
    network,
    webChannel,
  } = show;

  // Los valores por defecto del destructuring solo se aplican con undefined,
  // no con null. Por eso sustituimos null por {} antes de desestructurar:
  // si no, `const { name } = null` lanzaría un error.
  const { name: platformName = 'Desconocida' } = network ?? webChannel ?? {};

  console.log(`  Título:     ${name}`);
  console.log(`  Tipo:       ${type}`);
  console.log(`  Valoración: ${rating ?? 'Sin valorar'}`);
  console.log(`  Género:     ${firstGenre}`);
  console.log(`  Plataforma: ${platformName}`);

  // El spread solo copia las propiedades propias y públicas: el campo privado
  // #rating y los getters de la clase no se copian. Añadimos rating a mano
  // para que la copia conserve la valoración.
  // Es una copia superficial: los arrays (genres, episodes) se comparten con
  // el original, cosa aceptable porque aquí no los modificamos.
  return { ...show, rating, following: true };
};


/* =============================================================================
   ETAPA 8 — Manejo de fechas (4 puntos)
   ============================================================================= */

// Cuatro dígitos, guion, dos dígitos, guion, dos dígitos. Los paréntesis
// capturan año, mes y día para no tener que volver a partir el texto.
const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Días naturales que faltan desde `today` hasta `isoDate`.
 *
 * Decisión de diseño: comparamos los dos días como medianoches UTC creadas
 * con Date.UTC. Así:
 *   - La fecha de la API ("2026-11-20") representa el mismo día para todos,
 *     sin depender de la zona horaria de quien ejecuta el código.
 *   - La resta no se ve afectada por el cambio de hora, porque en UTC todos
 *     los días duran 24 h exactas.
 * `today` sí se lee en hora local (getFullYear, getMonth, getDate), porque lo
 * que importa es qué día es para el usuario.
 *
 * @param {string} isoDate    - Fecha aaaa-mm-dd.
 * @param {Date}   [today]    - Fecha de referencia (por defecto, ahora).
 * @returns {number|null} Días (negativo si ya ha pasado) o null si no es válida.
 */
const daysUntil = (isoDate, today = new Date()) => {
  const match = typeof isoDate === 'string' ? isoDate.match(ISO_DATE_PATTERN) : null;
  if (match === null) {
    console.warn(`daysUntil: "${isoDate}" no tiene el formato aaaa-mm-dd.`);
    return null;
  }
  if (!(today instanceof Date) || Number.isNaN(today.getTime())) {
    console.warn('daysUntil: la fecha de referencia no es un Date válido.');
    return null;
  }

  const [, year, month, day] = match.map(Number);
  const targetTime = Date.UTC(year, month - 1, day);

  // Date "corrige" las fechas imposibles (30 de febrero pasa a 2 de marzo).
  // Si al leerla de nuevo no coincide con lo pedido, la fecha no existía.
  const target = new Date(targetTime);
  if (target.getUTCFullYear() !== year
    || target.getUTCMonth() !== month - 1
    || target.getUTCDate() !== day) {
    console.warn(`daysUntil: "${isoDate}" no es una fecha real.`);
    return null;
  }

  const todayTime = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  return (targetTime - todayTime) / MS_PER_DAY;
};

/**
 * @param {Show}     show
 * @param {Progress} progress - Progreso de esa misma serie.
 * @returns {Object|null} Siguiente episodio pendiente, o null.
 */
const getNextPendingEpisode = (show, progress) => {
  if (!(show instanceof Show) || !(progress instanceof Progress)) {
    console.warn('getNextPendingEpisode: se esperaba un Show y un Progress.');
    return null;
  }
  if (progress.showId !== show.id) {
    console.warn(`getNextPendingEpisode: el progreso no pertenece a "${show.name}".`);
    return null;
  }
  return findNextEpisode(show, progress);
};

/* =============================================================================
   ETAPA 9 — Función avanzada con múltiples operadores (5 puntos)
   ============================================================================= */

/**
 * Resumen de las series de una cadena o plataforma.
 *
 * Flujo:
 *   1. filter → series de la plataforma (usando el getter platform).
 *   2. map    → títulos.
 *   3. reduce → valoración media, ignorando las series sin valorar.
 *
 * @param {Show[]} shows
 * @param {string} platformName
 * @returns {{platform: string, count: number, shows: string[], averageRating: number|null}|null}
 */
const getShowsByPlatform = (shows, platformName) => {
  if (!Array.isArray(shows) || !isNonEmptyString(platformName)) {
    console.warn('getShowsByPlatform: se esperaba un array de series y un nombre de plataforma.');
    return null;
  }

  // Comparamos sin distinguir mayúsculas para que "hbo" encuentre "HBO".
  const searchedName = platformName.toLowerCase();
  const platformShows = shows.filter(({ platform }) => platform?.toLowerCase() === searchedName);

  const ratings = platformShows
    .map(({ rating }) => rating)
    .filter((rating) => rating !== null);

  // Si ninguna serie tiene valoración, la media no existe (y dividiríamos entre 0).
  const averageRating = ratings.length > 0
    ? ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length
    : null;

  return {
    platform: platformName,
    count: platformShows.length,
    shows: platformShows.map(({ name }) => name),
    // Redondeamos a 2 decimales para evitar resultados como 8.799999999.
    averageRating: averageRating === null ? null : Math.round(averageRating * 100) / 100,
  };
};


/* =============================================================================
   DATOS DE PRUEBA
   Datos reales de la API de TVmaze (consultados en septiembre de 2026),
   simplificados para la práctica: cada serie incluye solo algunos episodios
   por temporada y el resumen está en castellano y en texto plano.
   Hay tres excepciones, pensadas para poder probar todos los casos:
     - weight: en la API vale 100 en todas estas series. Aquí usamos valores
       distintos para que ordenar por popularidad dé un resultado visible.
     - El episodio T3E1 de The Last of Us, anunciado pero sin fecha.
     - La serie "Proyecto Aurora", sin valoración, sin géneros, sin cadena
       ni plataforma y con estrenos futuros.
   ============================================================================= */

const breakingBad = new Show({
  id: 169,
  name: 'Breaking Bad',
  summary: 'Un profesor de química con cáncer terminal empieza a fabricar metanfetamina para asegurar el futuro de su familia.',
  premiered: '2008-01-20',
  status: 'Ended',
  rating: 9.2,
  type: 'Scripted',
  genres: ['Drama', 'Crime', 'Thriller'],
  network: { name: 'AMC', country: { name: 'United States', code: 'US', timezone: 'America/New_York' } },
  webChannel: null,
  imageUrl: 'https://static.tvmaze.com/uploads/images/medium_portrait/501/1253519.jpg',
  weight: 98,
  episodes: [
    { season: 1, number: 1, name: 'Pilot', airdate: '2008-01-20', summary: '', runtime: 60 },
    { season: 1, number: 2, name: "Cat's in the Bag...", airdate: '2008-01-27', summary: '', runtime: 60 },
    { season: 1, number: 3, name: "...and the Bag's in the River", airdate: '2008-02-10', summary: '', runtime: 60 },
    { season: 2, number: 1, name: 'Seven Thirty-Seven', airdate: '2009-03-08', summary: '', runtime: 60 },
    { season: 2, number: 2, name: 'Grilled', airdate: '2009-03-15', summary: '', runtime: 60 },
  ],
});

const gameOfThrones = new Show({
  id: 82,
  name: 'Game of Thrones',
  summary: 'Varias familias nobles luchan por el control del Trono de Hierro de los Siete Reinos.',
  premiered: '2011-04-17',
  status: 'Ended',
  rating: 8.9,
  type: 'Scripted',
  genres: ['Drama', 'Adventure', 'Fantasy'],
  network: { name: 'HBO', country: { name: 'United States', code: 'US', timezone: 'America/New_York' } },
  webChannel: null,
  imageUrl: 'https://static.tvmaze.com/uploads/images/medium_portrait/498/1245274.jpg',
  weight: 99,
  episodes: [
    { season: 1, number: 1, name: 'Winter is Coming', airdate: '2011-04-17', summary: '', runtime: 60 },
    { season: 1, number: 2, name: 'The Kingsroad', airdate: '2011-04-24', summary: '', runtime: 60 },
    { season: 2, number: 1, name: 'The North Remembers', airdate: '2012-04-01', summary: '', runtime: 60 },
  ],
});

const strangerThings = new Show({
  id: 2993,
  name: 'Stranger Things',
  summary: 'Tras la desaparición de un niño, un pueblo descubre experimentos secretos y fuerzas sobrenaturales.',
  premiered: '2016-07-15',
  status: 'Ended',
  rating: 8.4,
  type: 'Scripted',
  genres: ['Drama', 'Horror', 'Science-Fiction'],
  network: null,
  webChannel: { name: 'Netflix', country: null },
  imageUrl: 'https://static.tvmaze.com/uploads/images/medium_portrait/595/1489169.jpg',
  weight: 99,
  episodes: [
    { season: 1, number: 1, name: 'Chapter One: The Vanishing of Will Byers', airdate: '2016-07-15', summary: '', runtime: 49 },
    { season: 1, number: 2, name: 'Chapter Two: The Weirdo on Maple Street', airdate: '2016-07-15', summary: '', runtime: 56 },
    { season: 2, number: 1, name: 'Chapter One: MADMAX', airdate: '2017-10-27', summary: '', runtime: 48 },
  ],
});

const theLastOfUs = new Show({
  id: 46562,
  name: 'The Last of Us',
  summary: 'Veinte años después de una pandemia, un superviviente escolta a una adolescente a través de un país devastado.',
  premiered: '2023-01-15',
  status: 'Running',
  rating: 7.9,
  type: 'Scripted',
  genres: ['Drama', 'Action', 'Horror'],
  network: { name: 'HBO', country: { name: 'United States', code: 'US', timezone: 'America/New_York' } },
  webChannel: null,
  imageUrl: 'https://static.tvmaze.com/uploads/images/medium_portrait/563/1409008.jpg',
  weight: 97,
  episodes: [
    { season: 1, number: 1, name: 'When You\'re Lost in the Darkness', airdate: '2023-01-15', summary: '', runtime: 85 },
    { season: 1, number: 2, name: 'Infected', airdate: '2023-01-22', summary: '', runtime: 56 },
    { season: 2, number: 1, name: 'Future Days', airdate: '2025-04-13', summary: '', runtime: 62 },
    // Ficticio: episodio anunciado pero sin fecha de emisión conocida.
    // (En la API, un episodio sin fecha llega con airdate ""; aquí usamos null.)
    { season: 3, number: 1, name: 'TBA', airdate: null, summary: '', runtime: null },
  ],
});

const severance = new Show({
  id: 44933,
  name: 'Severance',
  summary: 'Los empleados de una empresa se someten a un procedimiento que separa sus recuerdos del trabajo y de su vida personal.',
  premiered: '2022-02-18',
  status: 'Running',
  rating: 7.7,
  type: 'Scripted',
  genres: ['Drama', 'Science-Fiction', 'Mystery'],
  network: null,
  webChannel: { name: 'Apple TV', country: null },
  imageUrl: 'https://static.tvmaze.com/uploads/images/medium_portrait/548/1371406.jpg',
  weight: 96,
  episodes: [
    { season: 1, number: 1, name: 'Good News About Hell', airdate: '2022-02-18', summary: '', runtime: 57 },
    { season: 1, number: 2, name: 'Half Loop', airdate: '2022-02-18', summary: '', runtime: 53 },
    { season: 2, number: 1, name: 'Hello, Ms. Cobel', airdate: '2025-01-17', summary: '', runtime: 48 },
  ],
});

// Serie ficticia pensada para los casos límite: sin valoración, sin géneros,
// sin cadena ni plataforma y con episodios que se emitirán en el futuro.
const proyectoAurora = new Show({
  id: 90001,
  name: 'Proyecto Aurora',
  summary: 'Serie ficticia para las pruebas de la práctica.',
  premiered: '2026-11-20',
  status: 'To Be Determined',
  rating: null,
  type: 'Documentary',
  genres: [],
  network: null,
  webChannel: null,
  imageUrl: '',
  weight: 40,
  episodes: [
    { season: 1, number: 1, name: 'Episodio 1', airdate: '2026-11-20', summary: '', runtime: 45 },
    { season: 1, number: 2, name: 'Episodio 2', airdate: '2026-11-27', summary: '', runtime: 45 },
  ],
});

// Fecha fija para que los resultados de las pruebas de fechas no dependan del
// día en que se ejecuten: 13 de noviembre de 2026 en hora local.
const TODAY = new Date(2026, 10, 13);


/* =============================================================================
   PRUEBAS DE TODAS LAS ETAPAS
   ✅ = caso válido   ⚠️ = caso no válido (debe mostrar un aviso)
   ============================================================================= */

const printTitle = (title) => console.log(`\n▶ ${title}`);

console.log('='.repeat(64));
console.log('  PRUEBAS DE LA PRÁCTICA 1 — SEGUIMIENTO DE SERIES (TVmaze)');
console.log('='.repeat(64));

// ── Etapa 1: Show ───────────────────────────────────────────────────────────
printTitle('ETAPA 1 — Clase Show');
console.log('  Plataforma de Breaking Bad (network):', breakingBad.platform);
console.log('  Plataforma de Stranger Things (webChannel):', strangerThings.platform);
console.log('  Plataforma de Proyecto Aurora (ninguna):', proyectoAurora.platform);

breakingBad.rating = 9.5; // ✅
console.log('  Rating de Breaking Bad tras el setter:', breakingBad.rating);
breakingBad.rating = 15; // ⚠️ fuera de rango: se mantiene 9.5
breakingBad.rating = '9'; // ⚠️ no es un número
console.log('  Rating tras dos asignaciones no válidas:', breakingBad.rating);
breakingBad.rating = 9.2; // Recuperamos el valor original para el resto de pruebas.

// ⚠️ Datos no válidos en el constructor: avisos, rating null y arrays vacíos.
const brokenShow = new Show({ id: -3, name: '', rating: 42, genres: 'Drama', episodes: null });
console.log('  Show con datos no válidos → rating:', brokenShow.rating,
  '| genres:', brokenShow.genres, '| episodes:', brokenShow.episodes);

// ── Etapa 2: Progress ───────────────────────────────────────────────────────
printTitle('ETAPA 2 — Clase Progress');
const testProgress = new Progress(169);
console.log('  hasStarted al crearlo:', testProgress.hasStarted);
console.log('  advance(2, 3):', testProgress.advance(2, 3), '→', `T${testProgress.currentSeason}E${testProgress.currentEpisode}`);
console.log('  hasStarted tras avanzar:', testProgress.hasStarted);
console.log('  advance(0, 1):', testProgress.advance(0, 1)); // ⚠️
console.log('  advance(1.5, 2):', testProgress.advance(1.5, 2)); // ⚠️
console.log('  advance("2", 1):', testProgress.advance('2', 1)); // ⚠️
console.log('  El progreso no ha cambiado:', `T${testProgress.currentSeason}E${testProgress.currentEpisode}`);
testProgress.reset();
console.log('  Tras reset():', `T${testProgress.currentSeason}E${testProgress.currentEpisode}`, '| hasStarted:', testProgress.hasStarted);

// ── Etapa 3: ShowList ───────────────────────────────────────────────────────
printTitle('ETAPA 3 — Clase ShowList');
const myShows = new ShowList();
console.log('  Lista recién creada:');
myShows.showList();

console.log('  addShow(breakingBad):', myShows.addShow(breakingBad)); // ✅
console.log('  addShow(breakingBad) otra vez:', myShows.addShow(breakingBad)); // ⚠️ duplicada
console.log('  addShow({ id: 1 }):', myShows.addShow({ id: 1, name: 'Falsa' })); // ⚠️ no es Show
console.log('  addShow(gameOfThrones):', myShows.addShow(gameOfThrones)); // ✅

console.log('  removeShow(82):', myShows.removeShow(82)); // ✅
console.log('  removeShow(12345):', myShows.removeShow(12345)); // ⚠️ no existe
console.log('  resetProgress(12345):', myShows.resetProgress(12345)); // ⚠️ no existe

const copy = myShows.entries;
copy.push('intruso');
console.log('  Modificar la copia de entries no altera la lista:', myShows.entries.length === 1);
myShows.showList();

// ── Etapa 4: funciones flecha ───────────────────────────────────────────────
printTitle('ETAPA 4 — addMultipleShows, getShowsByRatingRange, sortShowsByPopularity');
const added = myShows.addMultipleShows(gameOfThrones, strangerThings, theLastOfUs, severance, proyectoAurora, breakingBad);
console.log('  Series añadidas (Breaking Bad ya estaba):', added); // 5, con un aviso
myShows.showList();

const between75and90 = myShows.getShowsByRatingRange(7.5, 9.0);
console.log('  Rating entre 7.5 y 9.0:', between75and90.map(({ show }) => `${show.name} (${show.rating})`));
console.log('  Rango 9 → 7:', myShows.getShowsByRatingRange(9, 7)); // ⚠️ mínimo > máximo
console.log('  Rango -1 → 10:', myShows.getShowsByRatingRange(-1, 10)); // ⚠️ fuera de 0-10
console.log('  Rango "8" → 10:', myShows.getShowsByRatingRange('8', 10)); // ⚠️ no es número

const byPopularity = myShows.sortShowsByPopularity();
console.log('  Por popularidad:', byPopularity.map(({ show }) => `${show.name} (${show.weight})`));
console.log('  La lista original mantiene su orden:', myShows.shows.map(({ name }) => name));

// ── Etapa 5: recursividad y markEpisodeWatched ──────────────────────────────
printTitle('ETAPA 5.1 — findEpisodeByNumber (recursiva)');
console.log('  Breaking Bad T2E1:', findEpisodeByNumber(breakingBad.episodes, 2, 1)?.name);
console.log('  Breaking Bad T1E9 (no existe):', findEpisodeByNumber(breakingBad.episodes, 1, 9));
console.log('  Breaking Bad T7E1 (no existe):', findEpisodeByNumber(breakingBad.episodes, 7, 1));
console.log('  Array vacío:', findEpisodeByNumber([], 1, 1));
console.log('  episodes no es un array:', findEpisodeByNumber('episodios', 1, 1)); // ⚠️
console.log('  Temporada 0:', findEpisodeByNumber(breakingBad.episodes, 0, 1)); // ⚠️

printTitle('ETAPA 5.2 — markEpisodeWatched');
// Breaking Bad: T1E1 → T1E2 → T1E3 → cambio de temporada a T2E1.
const watched = [1, 2, 3, 4].map(() => myShows.markEpisodeWatched(169));
console.log('  Breaking Bad, cuatro episodios seguidos:',
  watched.map(({ season, number }) => `T${season}E${number}`));
myShows.markEpisodeWatched(169); // T2E2, último episodio disponible
console.log('  Serie terminada:', myShows.markEpisodeWatched(169)); // ⚠️ null
console.log('  id inexistente:', myShows.markEpisodeWatched(12345)); // ⚠️ null
console.log('  resetProgress(169):', myShows.resetProgress(169));

// Dejamos cada serie en un punto distinto para las pruebas de la etapa 8.
myShows.findEntry(169).progress.advance(1, 3); // Breaking Bad: pendiente T2E1 (2009)
myShows.findEntry(82).progress.advance(2, 1); // Game of Thrones: terminada
myShows.findEntry(46562).progress.advance(2, 1); // The Last of Us: pendiente T3E1, sin fecha
myShows.findEntry(44933).progress.advance(1, 2); // Severance: pendiente T2E1 (2025)
// Stranger Things y Proyecto Aurora se quedan sin empezar.
myShows.showList();

// ── Etapa 6: reduce ─────────────────────────────────────────────────────────
printTitle('ETAPA 6 — getMostCommonGenre (reduce)');
console.log('  Género más común:', getMostCommonGenre(myShows.shows));
console.log('  Empate Drama/Crime/Thriller con una sola serie:', getMostCommonGenre([breakingBad]));
console.log('  Solo series sin géneros:', getMostCommonGenre([proyectoAurora])); // ⚠️
console.log('  Array vacío:', getMostCommonGenre([])); // ⚠️
console.log('  No es un array:', getMostCommonGenre(myShows)); // ⚠️

// ── Etapa 7: destructuring y spread ─────────────────────────────────────────
printTitle('ETAPA 7 — getShowInfo (destructuring + spread)');
const followedStrangerThings = getShowInfo(strangerThings);
console.log('  Copia → following:', followedStrangerThings.following,
  '| rating:', followedStrangerThings.rating,
  '| ¿el original tiene following?', 'following' in strangerThings);
console.log('');
getShowInfo(proyectoAurora); // Valores por defecto: Sin valorar, Sin género, Desconocida
console.log('  Objeto que no es Show:', getShowInfo({ name: 'Falsa' })); // ⚠️

// ── Etapa 8: fechas ─────────────────────────────────────────────────────────
printTitle('ETAPA 8 — daysUntil, getNextPendingEpisode');
console.log(`  Hoy (fijo): ${TODAY.toDateString()}`);
console.log('  daysUntil("2026-11-20"):', daysUntil('2026-11-20', TODAY)); // 7
console.log('  daysUntil("2026-11-13"):', daysUntil('2026-11-13', TODAY)); // 0
console.log('  daysUntil("2026-11-14"):', daysUntil('2026-11-14', TODAY)); // 1
console.log('  daysUntil("2026-11-01"):', daysUntil('2026-11-01', TODAY)); // -12
// Entre estas fechas hay un cambio de hora (último domingo de marzo en
// Europa). En España, restar new Date(2027, 3, 12) - new Date(2027, 2, 14)
// y dividir entre MS_PER_DAY da 28,96 días, porque ese día dura 23 horas.
console.log('  Cruzando el cambio de hora:', daysUntil('2027-04-12', new Date(2027, 2, 14))); // 29
console.log('  daysUntil("2026-13-45"):', daysUntil('2026-13-45', TODAY)); // ⚠️
console.log('  daysUntil("2026-02-30"):', daysUntil('2026-02-30', TODAY)); // ⚠️
console.log('  daysUntil("20/11/2026"):', daysUntil('20/11/2026', TODAY)); // ⚠️
console.log('  daysUntil(null):', daysUntil(null, TODAY)); // ⚠️

const { show: bbShow, progress: bbProgress } = myShows.findEntry(169);
console.log('  Próximo de Breaking Bad:', getNextPendingEpisode(bbShow, bbProgress));
const { show: gotShow, progress: gotProgress } = myShows.findEntry(82);
console.log('  Próximo de Game of Thrones (terminada):', getNextPendingEpisode(gotShow, gotProgress));
console.log('  Progreso de otra serie:', getNextPendingEpisode(bbShow, gotProgress)); // ⚠️
console.log('  Parámetros no válidos:', getNextPendingEpisode({}, {})); // ⚠️

console.log('  Próximo episodio pendiente de cada serie:');
myShows.entries.forEach(({ show, progress }) => {
  const nextEpisode = getNextPendingEpisode(show, progress);
  let when = 'no quedan episodios pendientes';
  if (nextEpisode !== null) {
    when = nextEpisode.airdate === null
      ? `T${nextEpisode.season}E${nextEpisode.number}, sin fecha de emisión`
      : `T${nextEpisode.season}E${nextEpisode.number}, ${nextEpisode.airdate} (${daysUntil(nextEpisode.airdate, TODAY)} días)`;
  }
  console.log(`    ${show.name} → ${when}`);
});

// ── Etapa 9: función avanzada ───────────────────────────────────────────────
printTitle('ETAPA 9 — getShowsByPlatform (filter + map + reduce)');
console.log('  HBO:', getShowsByPlatform(myShows.shows, 'HBO'));
console.log('  netflix (minúsculas):', getShowsByPlatform(myShows.shows, 'netflix'));
console.log('  Plataforma sin series:', getShowsByPlatform(myShows.shows, 'Disney+'));
console.log('  Nombre vacío:', getShowsByPlatform(myShows.shows, '   ')); // ⚠️
console.log('  No es un array:', getShowsByPlatform(null, 'HBO')); // ⚠️

console.log('\n' + '='.repeat(64));
console.log('  FIN DE LAS PRUEBAS');
console.log('='.repeat(64));
