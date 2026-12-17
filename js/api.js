/**
 * api.js — Acceso a la API de TVmaze y caché
 *
 * Todas las peticiones a la API deben hacerse con fetchWithRetry.
 * Las funciones delay y fetchWithRetry se facilitan hechas.
 */

/* =====================================================
   FUNCIONES FACILITADAS
===================================================== */

/**
 * Devuelve una promesa que se resuelve pasados `ms` milisegundos.
 * Uso: await delay(1000);
 *
 * @param {number} ms
 * @returns {Promise<void>}
 */
function delay(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Hace una petición GET a la API y devuelve los datos de la respuesta.
 *
 * Si la API responde con un 429 (demasiadas peticiones), espera
 * API_RETRY_DELAY_MS y vuelve a intentarlo, hasta API_MAX_RETRIES veces.
 * Con cualquier otro error, o si se agotan los reintentos, lanza una
 * excepción que debe capturar quien la llame.
 *
 * @param {string} url - URL completa de la petición.
 * @param {number} [retriesLeft=API_MAX_RETRIES] - Reintentos que quedan.
 * @returns {Promise<any>} Datos de la respuesta (ya convertidos desde JSON).
 */
async function fetchWithRetry(url, retriesLeft = API_MAX_RETRIES) {
    const response = await fetch(url);

    if (response.ok) {
        return response.json();
    }

    if (response.status === 429 && retriesLeft > 0) {
        console.warn(`429 en ${url}. Reintento en ${API_RETRY_DELAY_MS} ms (quedan ${retriesLeft}).`);
        await delay(API_RETRY_DELAY_MS);
        return fetchWithRetry(url, retriesLeft - 1);
    }

    throw new Error(`Error HTTP ${response.status} al consultar ${url}`);
}


/* =====================================================
   CATÁLOGO (a implementar)
===================================================== */

/**
 * Devuelve el catálogo de series como un array de objetos Show.
 *
 * Si el catálogo ya está en localStorage (STORAGE_KEYS.catalog), lo lee de
 * ahí sin hacer ninguna petición. Si no, lo pide a la API
 * (/shows?page=CATALOG_PAGE), se queda con CATALOG_SIZE series, las
 * convierte con Show.fromApi y lo guarda en localStorage.
 *
 * @returns {Promise<Show[]>}
 */
async function loadCatalog() {
    const localCatalog = localStorage.getItem(STORAGE_KEYS.catalog);

    if (localCatalog) {
        try {
            const parsedCatalog = JSON.parse(localCatalog);
            if (Array.isArray(parsedCatalog)) {
                return parsedCatalog.map((item) => Show.fromJSON(item));
            }
        }catch(error){
            console.warn('Catálogo inválido, se vuelve a descargar.', error);
        }
    }

    const rawShows = await fetchWithRetry(`${API_BASE}/shows?page=${CATALOG_PAGE}`);

    const shows = rawShows.slice(0, CATALOG_SIZE).map((rawShow) => Show.fromApi(rawShow));

    localStorage.setItem(STORAGE_KEYS.catalog, JSON.stringify(shows));

    return shows;
}


/* =====================================================
   EPISODIOS (a implementar)
===================================================== */

/**
 * Devuelve los episodios de una serie, ya adaptados al formato de la clase
 * Show ({ season, number, name, airdate, summary, runtime }).
 *
 * Si están guardados en localStorage (STORAGE_KEYS.episodes) y no hay que
 * actualizarlos, los devuelve sin hacer ninguna petición. Hay que volver a
 * pedirlos a la API si la serie está en emisión (Running) y los datos
 * guardados tienen más de EPISODES_MAX_AGE_HOURS horas.
 *
 * Recordad: guardad solo los episodios de las series que sigue algún usuario.
 *
 * @param {Show} show
 * @returns {Promise<Object[]>}
 */
async function loadEpisodes(show) {
    if (!(show instanceof Show)) {
        console.warn('loadEpisodes: se esperaba un objeto de la clase Show.');
        return [];
    }

    const cache = getEpisodesCache();
    const cachedEntry = cache[show.id];
    const maxAgeMs = EPISODES_MAX_AGE_HOURS * 60 * 60 * 1000;

    if (cachedEntry) {
        const isExpired =
        show.status === 'Running' &&
        Date.now() - cachedEntry.fetchedAt > maxAgeMs;

        if (!isExpired) {
            return cachedEntry.episodes;
        }
    }

    const rawEpisodes = await fetchWithRetry(`${API_BASE}/shows/${show.id}/episodes`);
    const adaptedEpisodes = Show.adaptEpisodesFromApi(rawEpisodes);

    if (isShowFollowedByAnyUser(show.id)) {
        cache[show.id] = {
            fetchedAt: Date.now(),
            episodes: adaptedEpisodes,
        };
        saveEpisodesCache(cache);
    }

  return adaptedEpisodes;
}

/* Añadid las funciones que consideréis necesarias
   (por ejemplo, para leer y escribir la caché en localStorage) */

/* =====================================================
   FUNCIONES AUXILIARES DE CACHÉ Y SEGUIMIENTO
===================================================== */

/**
 * Comprueba si al menos un usuario registrado sigue la serie indicada.
 *
 * @param {number} showId
 * @returns {boolean}
 */

function isShowFollowedByAnyUser(showId) {
    const rawUsers = localStorage.getItem(STORAGE_KEYS.users);
    if (!rawUsers) return false;

    try {
        const parsed = JSON.parse(rawUsers);
        const userList = Array.isArray(parsed) ? parsed : Object.values(parsed);

        return userList.some((user) =>
        Array.isArray(user.following) &&
        user.following.some((entry) => entry.showId === showId)
        );
    } catch (error) {
        console.warn('Error al leer usuarios de localStorage:', error);
        return false;
    }
}

/**
 * Lee el objeto de caché de episodios de localStorage.
 * Formato: { [showId]: { fetchedAt: number, episodes: Object[] } }
 *
 * @returns {Object}
 */

function getEpisodesCache() {
    const raw = localStorage.getItem(STORAGE_KEYS.episodes);
    if (!raw) return {};

    try {
        return JSON.parse(raw);
    } catch (error) {
        console.warn('Error al parsear la caché de episodios:', error);
        return {};
    }
}

/**
 * Guarda el objeto de caché de episodios en localStorage.
 *
 * @param {Object} cache
 */
function saveEpisodesCache(cache) {
    localStorage.setItem(STORAGE_KEYS.episodes, JSON.stringify(cache));
}

/**
 * Elimina de localStorage los episodios de series que ya no sigue ningún usuario.
 * Debe llamarse cada vez que un usuario deje de seguir una serie.
 */
function cleanOrphanedEpisodes() {
    const cache = getEpisodesCache();
    let modified = false;

    Object.keys(cache).forEach((showIdStr) => {
        const showId = Number(showIdStr);
        if (!isShowFollowedByAnyUser(showId)) {
            delete cache[showIdStr];
            modified = true;
        }
    });

    if (modified) {
        saveEpisodesCache(cache);
    }
}
