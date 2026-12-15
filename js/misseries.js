/**
 * misseries.js — Página "Mis series"
 * Series que sigue el usuario, ordenadas por la fecha de su próximo
 * episodio pendiente, con cuenta atrás y actualización de los episodios
 * caducados.
 */

let currentUser;   // Objeto User con la sesión iniciada

/**
 * Formatea una fecha ISO "aaaa-mm-dd" a "dd/mm/aaaa".
 *
 * @param {string|null} isoDate
 * @returns {string}
 */
function formatDisplayDate(isoDate) {
    if (!isNonEmptyString(isoDate)) return 'Fecha por confirmar';
    const parts = isoDate.split('-');
    if (parts.length !== 3) return isoDate;
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

/**
 * Comprueba si una serie seguida necesita descargar o refrescar sus episodios
 * desde la API (porque no están en caché o porque es Running y supera
 * EPISODES_MAX_AGE_HOURS).
 *
 * @param {Show} show
 * @returns {boolean}
 */
function needsEpisodesRefresh(show) {
    const cache = getEpisodesCache();
    const cachedEntry = cache[show.id];
    if (!cachedEntry) return true;

    const maxAgeMs = EPISODES_MAX_AGE_HOURS * 60 * 60 * 1000;
    return show.status === 'Running' && Date.now() - cachedEntry.fetchedAt > maxAgeMs;
}

document.addEventListener('DOMContentLoaded', async () => {

    // Comprobamos la sesión y cargamos el usuario
    if (!requireLogin()) return;
    updateMenu();

    // Volvemos a pedir los episodios de las series seguidas en emisión cuyos
    // datos guardados tengan más de EPISODES_MAX_AGE_HOURS horas, informando
    // del avance en #updateStatus

    // 2. Cargamos el catálogo y reconstruimos el usuario actual
    let catalog = [];
    try {
        catalog = await loadCatalog();
    } catch (error) {
        console.error('Error al cargar el catálogo:', error);
        alert('Error al cargar el catálogo de series.');
        return;
    }

    const getShowById = (id) => catalog.find((show) => show.id === id);
    currentUser = loadCurrentUser(getShowById);

    if (!currentUser) {
        logout();
        return;
    }

    updateMenu();

    // Actualizamos los episodios de las series seguidas que lo necesiten,
    // informando del avance en #updateStatus
    await refreshOutdatedEpisodes();

    // Mostramos la lista ordenada con sortByNextAiring
    renderFollowingList();
});

/**
 * Crea el elemento de una serie seguida: imagen, título, próximo episodio
 * pendiente, cuenta atrás (formatRelative) y botón "Dejar de seguir".
 * Al hacer clic en la serie se accede a su detalle.
 */
//...

/* Añadid las funciones que consideréis necesarias */

/**
 * Actualiza secuencialmente los episodios de las series seguidas cuya caché
 * esté ausente o caducada (Running > EPISODES_MAX_AGE_HOURS), informando en #updateStatus.
 */
async function refreshOutdatedEpisodes() {
    const updateStatusEl = document.getElementById('updateStatus');
    const entries = currentUser.following.entries;

    const entriesToUpdate = entries.filter(({ show }) => needsEpisodesRefresh(show));

    if (entriesToUpdate.length === 0) {
// Cargamos en memoria los episodios ya cacheados para cada serie seguida
        entries.forEach(({ show }) => {
            const cache = getEpisodesCache();
            if (cache[show.id]) {
                show.episodes = cache[show.id].episodes;
            }
        });
        return;
    }

    updateStatusEl.hidden = false;

  // Procesamos las peticiones en cadena con reduce para respetar los límites de la API
    await entriesToUpdate.reduce(async (previousPromise, { show }, index) => {
        await previousPromise;
    updateStatusEl.textContent = `Actualizando episodios: ${index + 1} de ${entriesToUpdate.length}...`;

    try {
        show.episodes = await loadEpisodes(show);
    } catch (error) {
        console.warn(`No se pudieron actualizar los episodios de "${show.name}":`, error);
    // Si falla la red, intentamos usar la copia previa en caché si existe
        const cache = getEpisodesCache();
        if (cache[show.id]) {
            show.episodes = cache[show.id].episodes;
        }
    }
    }, Promise.resolve());

  // Asignamos también los episodios cacheados a las series que no necesitaron descarga
    const latestCache = getEpisodesCache();
    entries.forEach(({ show }) => {
        if ((!Array.isArray(show.episodes) || show.episodes.length === 0) && latestCache[show.id]) {
            show.episodes = latestCache[show.id].episodes;
        }
    });

    updateStatusEl.hidden = true;
}

/**
 * Renderiza la lista de series seguidas ordenadas por próxima emisión.
 */
function renderFollowingList() {
    const container = document.getElementById('followingContainer');
    const emptyMessage = document.getElementById('emptyMessage');
    container.innerHTML = '';

    const sortedEntries = sortByNextAiring(currentUser.following);

    if (sortedEntries.length === 0) {
        emptyMessage.hidden = false;
        return;
    }

    emptyMessage.hidden = true;
    const today = new Date();

    sortedEntries.forEach((entry) => {
        const itemEl = createFollowingItem(entry, today);
        container.appendChild(itemEl);
    });
}

/**
 * Crea el elemento de una serie seguida: imagen, título, próximo episodio
 * pendiente, cuenta atrás (formatRelative) y botón "Dejar de seguir".
 * Al hacer clic en la serie se accede a su detalle.
 *
 * @param {{ show: Show, progress: Progress }} entry
 * @param {Date} [today=new Date()]
 * @returns {HTMLElement}
 */
function createFollowingItem(entry, today = new Date()) {
    const { show, progress } = entry;
    const detailUrl = `detalle.html?id=${show.id}`;
    const nextEpisode = getNextPendingEpisode(show, progress);

    const article = document.createElement('article');
    article.className = 'following-item';

  // Construimos la descripción del próximo episodio y la cuenta atrás
    let nextEpisodeHtml = '';
    let countdownHtml = '';

    if (!nextEpisode) {
        nextEpisodeHtml = '<p class="following-next is-up-to-date">Serie al día · No tienes episodios pendientes</p>';
    } else {
        const epCode = `T${nextEpisode.season}E${nextEpisode.number}`;
        const days = nextEpisode.airdate ? daysUntil(nextEpisode.airdate, today) : null;
        const relativeText = formatRelative(days);
        const aired = isEpisodeAired(nextEpisode, today);

        let dateInfo = '';
        if (!nextEpisode.airdate) {
            dateInfo = `${epCode} · Fecha por confirmar`;
        } else if (aired) {
            dateInfo = `${epCode} · emitido el ${formatDisplayDate(nextEpisode.airdate)}`;
        } else {
            dateInfo = `${epCode} · se emite el ${formatDisplayDate(nextEpisode.airdate)}`;
        }

        nextEpisodeHtml = `<p class="following-next">${dateInfo}</p>`;
        countdownHtml = `<span class="following-countdown ${aired ? 'is-aired' : ''}">${relativeText}</span>`;
    }

    article.innerHTML = `
        <a href="${detailUrl}" class="following-poster-link">
            <img src="${show.imageUrl || DEFAULT_IMAGE}" alt="Póster de ${show.name}" class="following-poster" loading="lazy">
        </a>
        <div class="following-info">
            <h2 class="following-title">
                <a href="${detailUrl}">${show.name}</a>
            </h2>
            ${nextEpisodeHtml}
            ${countdownHtml}
        </div>
        <div class="following-actions">
            <button type="button" class="btn-danger btn-unfollow">
                <i class="fa-solid fa-trash-can"></i> Dejar de seguir
            </button>
        </div>
    `;

  // Respaldo de imagen si falla la descarga remota
    const imgEl = article.querySelector('img');
    imgEl.addEventListener('error', () => {
    if (imgEl.src !== DEFAULT_IMAGE) {
        imgEl.src = DEFAULT_IMAGE;
    }
    });

  // Clic en cualquier parte de la tarjeta (excepto botones/enlaces) abre el detalle
    article.addEventListener('click', (event) => {
        if (event.target.closest('button') || event.target.closest('a')) return;
            window.location.href = detailUrl;
    });

  // Botón "Dejar de seguir"
    const unfollowBtn = article.querySelector('.btn-unfollow');
    unfollowBtn.addEventListener('click', (event) => {
        event.stopPropagation();
        handleUnfollowShow(show);
    });

    return article;
}

/**
 * Elimina una serie de la lista del usuario, limpia episodios huérfanos,
 * actualiza el menú, avisa con alert y vuelve a pintar la vista.
 *
 * @param {Show} show
 */
function handleUnfollowShow(show) {
    const removed = currentUser.following.removeShow(show.id);
    if (!removed) return;

    saveCurrentUser(currentUser);
    cleanOrphanedEpisodes();
    updateMenu();
    renderFollowingList();

    alert(`Has dejado de seguir "${show.name}".`);
}
