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
    static fromApi(data, episodes = []) {
        //...
    }

    /** Objeto plano con todos los datos que hay que guardar. */
    toJSON() {
        //...
    }

    /** Crea un Show a partir del objeto que devuelve toJSON(). */
    static fromJSON(data) {
        //...
    }

    /* Añadid las funciones que consideréis necesarias */
}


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
        //...
    }

    static fromJSON(data) {
        //...
    }

    /* Añadid las funciones que consideréis necesarias */
}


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
    markWatchedUpTo(showId, season, number, today = new Date()) {
        //...
    }


    /**
     * Objeto plano para guardar la lista. No incluye los datos de las series:
     * solo, para cada serie seguida, su id y su progreso.
     */
    toJSON() {
        //...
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
        //...
    }

    /* Añadid las funciones que consideréis necesarias */
}


/* =====================================================
   CLASE USER
   Usuario registrado, con sus datos y su lista de seguimiento.
===================================================== */
class User {
    // Datos del formulario de registro: name, surname, address, city,
    // postalCode, email, username y password.
    // Lista de seguimiento: following (objeto ShowList).

    /* Constructor */


    toJSON() {
        //...
    }

    /**
     * @param {Object}   data
     * @param {Function} getShowById - Se pasa a ShowList.fromJSON.
     * @returns {User}
     */
    static fromJSON(data, getShowById) {
        //...
    }

    /* Añadid las funciones que consideréis necesarias
       (por ejemplo, para guardar el usuario en localStorage o recuperarlo) */
}
