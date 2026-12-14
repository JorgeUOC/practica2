/**
 * clases.js — Clases de la aplicación
 * Incluye: Show, Progress, ShowList y User
 *
 * Show, Progress y ShowList parten de las clases de la PRA1, con sus getters
 * y setters: podéis copiar vuestra implementación o la de la solución
 * oficial de la PRA1 y añadir lo que se pide en la PRA2.
 *
 * Recordad: al guardar un objeto en localStorage con JSON.stringify y
 * recuperarlo con JSON.parse, se obtiene un objeto plano, sin métodos ni
 * getters, y los campos privados (#) no se guardan. Por eso cada clase tiene
 * un método toJSON() y un método estático fromJSON(data).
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

/**
 * Elimina etiquetas HTML (<p>, <b>, <i>…) de un texto.
 * Si recibe null o undefined, devuelve cadena vacía ''.
 *
 * @param {string|null} html
 * @returns {string}
 */

function stripHtml(html) {
  if (!html) return '';
  return html.replace(/<[^>]*>/g, '').trim();
}

const daysUntil = (isoDate, today = new Date()) => {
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
};

/**
 * Comprueba si un episodio ya se ha emitido en la fecha `today` usando daysUntil.
 * Si `airdate` es null (fecha desconocida), se considera NO emitido.
 *
 * @param {Object} episode
 * @param {Date}   [today=new Date()]
 * @returns {boolean}
 */
function isEpisodeAired(episode, today = new Date()) {
  if (!episode || !episode.airdate) return false;
  const diff = daysUntil(episode.airdate, today);
  return diff !== null && diff <= 0;
}

/**
 * Comprueba si un episodio ya se ha emitido en la fecha `today` usando daysUntil.
 * Si `airdate` es null (fecha desconocida), se considera NO emitido.
 *
 * @param {Object} episode
 * @param {Date}   [today=new Date()]
 * @returns {boolean}
 */
function isEpisodeAired(episode, today = new Date()) {
  if (!episode || !episode.airdate) return false;
  const diff = daysUntil(episode.airdate, today);
  return diff !== null && diff <= 0;
}

/**
 * Busca el siguiente episodio cronológico tras el progreso actual.
 *
 * @param {Show}     show
 * @param {Progress} progress
 * @returns {Object|null}
 */
function findNextEpisode(show, progress) {
  if (!Array.isArray(show.episodes) || show.episodes.length === 0) {
    return null;
  }

  for (const ep of show.episodes) {
    if (
      ep.season > progress.currentSeason ||
      (ep.season === progress.currentSeason && ep.number > progress.currentEpisode)
    ) {
      return ep;
    }
  }
  return null;
}



/* =====================================================
   CLASE SHOW
   Una serie con sus datos de catálogo.
===================================================== */
class Show {

    /* Constructor, getters y setters (los de la PRA1) */


    /**
     * Crea un Show a partir de los datos de la API de TVmaze, adaptándolos
     * al formato de la clase (ver "Adaptación de los datos de la API" en
     * el enunciado).
     *
     * @param {Object}   data       - Serie tal como la devuelve la API.
     * @param {Object[]} [episodes] - Episodios tal como los devuelve la API.
     * @returns {Show}
     */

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
  
  // ── Adaptación API y serialización ───────────────────────────────────────

  /**
   * Adapta una lista de episodios crudos de la API de TVmaze al formato limpio:
   * { season, number, name, airdate, summary, runtime }.
   *
   * @param {Object[]} rawEpisodes
   * @returns {Object[]}
   */

    static adaptEpisodesFromApi(rawEpisodes = []) {
    if (!Array.isArray(rawEpisodes)) return [];

    return rawEpisodes.map((ep) => ({
      season: ep.season,
      number: ep.number,
      name: ep.name,
      airdate: ep.airdate && ep.airdate.trim() !== '' ? ep.airdate : null,
      summary: stripHtml(ep.summary),
      runtime: ep.runtime ?? null,
    }));
  } 
  
    /**
   * Crea un Show a partir de los datos de la API de TVmaze.
   *
   * @param {Object}   data       - Serie tal como la devuelve la API.
   * @param {Object[]} [episodes] - Episodios tal como los devuelve la API.
   * @returns {Show}
   */

  static fromApi(data, episodes = []) {
  // Adaptar network y webChannel manteniendo solo { name, country } o null
    const adaptChannel = (channel) => {
    if (!channel) return null;
    return {
      name: channel.name,
      country: channel.country? 
        {
          name: channel.country.name,
          code: channel.country.code,
          timezone: channel.country.timezone,
        }
      : null,
  };
};

   /* // Adaptar la lista de episodios
    const adaptedEpisodes = Array.isArray(episodes)
      ? episodes.map((ep) => ({
          ...ep,
          // Si airdate es "" o falsy, se convierte en null
          airdate: ep.airdate && ep.airdate.trim() !== '' ? ep.airdate : null,
          // Limpiar etiquetas HTML del resumen del episodio
          summary: stripHtml(ep.summary),
        }))
      : [];
*/
    // Construir el objeto limpio para pasárselo al constructor
    return new Show({
      id: data.id,
      name: data.name,
      summary: stripHtml(data.summary),
      premiered: data.premiered || null,
      status: data.status || 'To Be Determined',
      rating: data.rating?.average ?? null,
      type: data.type ?? '',
      genres: Array.isArray(data.genres) ? data.genres : [],
      network: adaptChannel(data.network),
      webChannel: adaptChannel(data.webChannel),
      imageUrl: data.image?.medium || DEFAULT_IMAGE,
      weight: data.weight ?? 0,
      episodes: Show.adaptEpisodesFromApi(episodes),
    });
  }

    /** Objeto plano con todos los datos que hay que guardar. */
    toJSON() {
      return {
        id: this.id,
        name: this.name,
        summary: this.summary,
        premiered: this.premiered,
        status: this.status,
        rating: this.#rating,
        type: this.type,
        genres: this.genres,
        network: this.network,
        webChannel: this.webChannel,
        imageUrl: this.imageUrl,
        weight: this.weight,
      };
    }

    /** Crea un Show a partir del objeto que devuelve toJSON(). */
    static fromJSON(data) {
      return new Show(data);
    }
}

    /* Añadid las funciones que consideréis necesarias */



/* =====================================================
   CLASE PROGRESS
   Progreso de visionado de un usuario en una serie.
===================================================== */
class Progress {

    /* Constructor, advance, reset y getter hasStarted (los de la PRA1) */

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

  toJSON() {
    return {
      showId: this.showId,
      currentSeason: this.currentSeason,
      currentEpisode: this.currentEpisode,
    };
  }

  static fromJSON(data) {
    const progress = new Progress(data.showId);
    if (isPositiveInteger(data.currentSeason) && isPositiveInteger(data.currentEpisode)) {
      progress.advance(data.currentSeason, data.currentEpisode);
    }
    return progress;
  }
}

    /* Añadid las funciones que consideréis necesarias */



/* =====================================================
   CLASE SHOWLIST
   Lista de series que sigue un usuario: pares { show, progress }.
===================================================== */
class ShowList {

    /* Constructor y métodos de la PRA1 (addShow, removeShow,
       resetProgress, markEpisodeWatched, getters entries y shows…).
       En la PRA2, markEpisodeWatched no debe permitir marcar como visto
       un episodio que todavía no se ha emitido. */


    /**
     * Marca como vistos todos los episodios hasta el indicado, incluido
     * (botón "Visto hasta aquí" del detalle).
     * Si la serie o el episodio no existen, si el episodio ya está visto o si
     * todavía no se ha emitido, muestra un aviso por consola y devuelve null.
     *
     * @param {number} showId
     * @param {number} season
     * @param {number} number
     * @param {Date}   [today=new Date()]
     * @returns {Object|null} El episodio marcado, o null.
     */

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
  markEpisodeWatched(showId, today=new Date()) {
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
    if (!isEpisodeAired(nextEpisode, today)) {
      console.warn(`markEpisodeWatched: el episodio T${nextEpisode.season}E${nextEpisode.number} de "${entry.show.name}" todavía no se ha emitido.`);
    return null;
    }

    entry.progress.advance(nextEpisode.season, nextEpisode.number);
    return nextEpisode;
  }
  
  /**
• Marca como vistos todos los episodios hasta el indicado, incluido
• (botón "Visto hasta aquí" del detalle).
• @param {number} showId
• @param {number} season
• @param {number} number
• @param {Date}   [today=new Date()]
• @returns {Object|null} El episodio marcado, o null.
*/
  markWatchedUpTo(showId, season, number, today = new Date()) {
    const entry = this.findEntry(showId);
    if (entry === undefined) {
      console.warn(`markWatchedUpTo: no hay ninguna serie con id ${showId}.`);
      return null;
    }
    const targetEpisode = entry.show.episodes.find(
      (ep) => ep.season === season && ep.number === number
    );
    if (!targetEpisode) {
      console.warn(`markWatchedUpTo: no existe el episodio T${season}E${number} en "${entry.show.name}".`);
      return null;
    }
    const isAlreadyWatched =
      season < entry.progress.currentSeason ||
      (season === entry.progress.currentSeason && number <= entry.progress.currentEpisode);
    if (isAlreadyWatched) {
      console.warn(`markWatchedUpTo: el episodio T${season}E${number} de "${entry.show.name}" ya está visto.`);
      return null;
    }
    if (!isEpisodeAired(targetEpisode, today)) {
      console.warn(`markWatchedUpTo: el episodio T${season}E${number} de "${entry.show.name}" todavía no se ha emitido.`);
      return null;
    }
    entry.progress.advance(season, number);
    return targetEpisode;
  }


    /**
     * Objeto plano para guardar la lista. No incluye los datos de las series:
     * solo, para cada serie seguida, su id y su progreso.
     */
  toJSON() {
    return this.#entries.map(({ progress }) => progress.toJSON());
  }

    /**
     * Reconstruye la lista a partir del objeto que devuelve toJSON().
     *
     * @param {Object}   data
     * @param {Function} getShowById - Función que recibe un id y devuelve
     *                                 el objeto Show correspondiente.
     * @returns {ShowList}
     */
  static fromJSON(data, getShowById) {
    const showList = new ShowList();
    if (!Array.isArray(data)) return showList;
    for (const item of data) {
      const show = typeof getShowById === 'function' ? getShowById(item.showId) : null;
      if (show instanceof Show) {
        const progress = Progress.fromJSON(item);
        showList.addShow(show, progress);
      } else {
        console.warn(`ShowList.fromJSON: no se encontró la serie con id ${item.showId} en el catálogo.`);
      }
    }
    return showList;
  }
}

    /* Añadid las funciones que consideréis necesarias */



/* =====================================================
   CLASE USER
   Usuario registrado, con sus datos y su lista de seguimiento.
===================================================== */
class User {
    // Datos del formulario de registro: name, surname, address, city,
    // postalCode, email, username y password.
    // Lista de seguimiento: following (objeto ShowList).
  /*
    @param {Object}   data
    @param {string}   data.name   
    @param {string}   data.surname
    @param {string}   data.address
    @param {string}   data.city
    @param {string}   data.postalCode
    @param {string}   data.email
    @param {string}   data.username
    @param {string}   data.password
    @param {ShowList} [data.following]
  */


    /* Constructor */
  constructor({
    name = '',
    surname = '',
    address = '',
    city = '',
    postalCode = '',
    email = '',
    username,
    password,
    following = null,
  }) 
  {
    this.name = name;
    this.surname = surname;
    this.address = address;this.city = city;
    this.postalCode = postalCode;this.email = email;
    this.username = username;
    this.password = password;
    this.following = following instanceof ShowList ? following : new ShowList();
  }

  /**
    Devuelve un objeto plano listo para serializar en STORAGE_KEYS.users.
  */

  toJSON() {
    return {
      name: this.name,
      surname: this.surname,
      address: this.address,
      city: this.city,
      postalCode: this.postalCode,
      email: this.email,
      username: this.username,
      password: this.password,
      following: this.following.toJSON(),
    };
  }

    /**
     * @param {Object}   data
     * @param {Function} getShowById - Se pasa a ShowList.fromJSON.
     * @returns {User}
     */
  static fromJSON(data, getShowById) {
    return new User({
      ...data,
      following: ShowList.fromJSON(data.following, getShowById),
    });
  }  
}

    /* Añadid las funciones que consideréis necesarias
       (por ejemplo, para guardar el usuario en localStorage o recuperarlo) */

