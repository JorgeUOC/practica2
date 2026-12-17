/**
 * detalle.js — Página de detalle de una serie
 * Información de la serie, episodios, control del progreso y modo anti-spoiler.
 */

let currentUser;   // Objeto User con la sesión iniciada
let show;          // Serie que se muestra (objeto Show)

/**
 * Formatea una fecha ISO "aaaa-mm-dd" a "dd/mm/aaaa".
 * Si es null o inválida, devuelve "Fecha por confirmar".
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
 * Muestra u oculta el indicador de carga.
 *
 * @param {boolean} visible
 */
function showDetailLoader(visible) {
  const loader = document.getElementById('loader');
  if (loader) loader.hidden = !visible;
}

document.addEventListener('DOMContentLoaded', async () => {

    // Comprobamos la sesión y cargamos el usuario
    if (!requireLogin()) return;
    updateMenu();

    // Leemos el id de la serie de la URL (detalle.html?id=82)
    // Pista: URLSearchParams
    const params = new URLSearchParams(window.location.search);
    const showId = Number(params.get('id'));

    if (!isPositiveInteger(showId)) {
        alert('Identificador de serie no válido.');
        window.location.href = 'series.html';
        return;
    }

    // Buscamos la serie en el catálogo y cargamos sus episodios
    // (desde localStorage o desde la API), mostrando el indicador de carga
    showDetailLoader(true);
    let catalog = [];
    try {
        catalog = await loadCatalog();
        show = catalog.find((item) => item.id === showId);

        if (!show) {
            showDetailLoader(false);
            alert('No se ha encontrado la serie solicitada.');
            window.location.href = 'series.html';
            return;
        }
            // Reconstruimos el usuario actual vinculado al catálogo
        const getShowById = (id) => catalog.find((item) => item.id === id);
        currentUser = loadCurrentUser(getShowById);

        if (!currentUser) {
            logout();
            return;
        }

    // Descargamos o leemos de caché los episodios (si se sigue y es Running > 24h, se actualizan)
        show.episodes = await loadEpisodes(show);
    } catch (error) {
        console.error('Error al cargar el detalle de la serie:', error);
        showDetailLoader(false);
        alert('Error al cargar los datos de la serie. Inténtalo de nuevo más tarde.');
        return;
    }
    showDetailLoader(false);

    updateMenu();


    // Mostramos la información de la serie
    renderShowInfo();
    // 5. Renderizamos la barra de progreso y los episodios agrupados por temporada
    renderProgressAndEpisodes();

    // Mostramos los episodios agrupados por temporada. El modo anti-spoiler
    // se calcula a partir del progreso guardado cada vez que se abre la página.
    // Si el usuario sigue la serie, cada episodio emitido que no ha visto
    // tendrá un botón "Visto hasta aquí" (markWatchedUpTo).
    //...

    // Si el siguiente episodio todavía no se ha emitido, desactivamos
    // "Marcar como visto" y mostramos su cuenta atrás (#nextEpisodeCountdown)
    //...

    // Botones: seguir / dejar de seguir (#followButton), marcar como visto
    // (#markWatchedBtn), reiniciar el progreso (#resetProgressBtn) y
    // volver (#backButton) manteniendo los filtros del índice
    // 6. Eventos de los botones principales
    document.getElementById('followButton').addEventListener('click', handleFollowToggle);
    document.getElementById('markWatchedBtn').addEventListener('click', handleMarkNextWatched);
    document.getElementById('resetProgressBtn').addEventListener('click', handleResetProgress);
    document.getElementById('backButton').addEventListener('click', () => {
    window.location.href = 'series.html';
  });
});


/* Añadid las funciones que consideréis necesarias */

function renderShowInfo() {
    document.title = `TVTrack — ${show.name}`;

    const imgEl = document.getElementById('detailImage');
    imgEl.src = show.imageUrl || DEFAULT_IMAGE;
    imgEl.alt = `Póster de ${show.name}`;
    imgEl.addEventListener('error', () => {
    if (imgEl.src !== DEFAULT_IMAGE) {
        imgEl.src = DEFAULT_IMAGE;
    }
    });

    document.getElementById('detailTitle').textContent = show.name;
    document.getElementById('detailRating').textContent =
    show.rating !== null ? show.rating.toFixed(1) : 'Sin valorar';
    document.getElementById('detailStatus').textContent = show.status || 'Desconocido';
    document.getElementById('detailPlatform').textContent = show.platform || 'Desconocida';
    document.getElementById('detailPremiered').textContent = show.premiered
    ? formatDisplayDate(show.premiered): 'Desconocida';

  // Géneros
    const genresContainer = document.getElementById('detailGenres');
    genresContainer.innerHTML = '';
    if (show.genres.length > 0) {
        show.genres.forEach((genre) => {
            const tag = document.createElement('span');
            tag.className = 'genre-tag';
            tag.textContent = genre;
            genresContainer.appendChild(tag);
        });
    } else {
        const emptyTag = document.createElement('span');
        emptyTag.className = 'genre-tag';
        emptyTag.textContent = 'Sin género';
        genresContainer.appendChild(emptyTag);
    }

  // Sinopsis en texto plano (textContent, nunca innerHTML)
    document.getElementById('detailSummary').textContent =
    show.summary || 'Sin sinopsis disponible.';

    updateFollowButtonState();
}

function updateFollowButtonState() {
    const followBtn = document.getElementById('followButton');
    const isFollowed = currentUser.following.findEntry(show.id) !== undefined;

    if (isFollowed) {
        followBtn.classList.remove('btn-primary');
        followBtn.classList.add('btn-danger');
        followBtn.innerHTML = '<i class="fa-solid fa-bookmark"></i> Dejar de seguir';
    } else {
        followBtn.classList.remove('btn-danger');
        followBtn.classList.add('btn-primary');
        followBtn.innerHTML = '<i class="fa-solid fa-plus"></i> Seguir';
    }
}

/**
 * Actualiza la barra superior de progreso, cuenta atrás y botones de acción.
 */
function updateProgressBar(isFollowed, progress) {
    const progressBar = document.getElementById('progressBar');
    const progressInfo = document.getElementById('progressInfo');
    const countdownEl = document.getElementById('nextEpisodeCountdown');
    const markWatchedBtn = document.getElementById('markWatchedBtn');

    if (!isFollowed || !progress) {
        progressBar.hidden = true;
        return;
    }

    progressBar.hidden = false;

    const lastWatchedText = progress.hasStarted
        ? `Último visto: T${progress.currentSeason}E${progress.currentEpisode}`
        : 'Último visto: Ninguno (sin empezar)';

    const nextEpisode = getNextPendingEpisode(show, progress);

    if (!nextEpisode) {
        progressInfo.textContent = `${lastWatchedText} · ¡Has visto todos los episodios disponibles!`;
        countdownEl.hidden = true;
        markWatchedBtn.disabled = true;
        return;
    }

    const nextCode = `T${nextEpisode.season}E${nextEpisode.number}`;
    progressInfo.textContent = `${lastWatchedText} · Siguiente: ${nextCode}`;

    const today = new Date();
    if (isEpisodeAired(nextEpisode, today)) {
        countdownEl.hidden = true;
        markWatchedBtn.disabled = false;
    } else {
// Todavía no se ha emitido: desactivamos el botón y mostramos cuenta atrás
        markWatchedBtn.disabled = true;
        const days = nextEpisode.airdate ? daysUntil(nextEpisode.airdate, today) : null;
        const relativeText = formatRelative(days);
        const datePart = nextEpisode.airdate
            ? ` · se emite el ${formatDisplayDate(nextEpisode.airdate)}`
            : '';

        countdownEl.textContent = `${nextCode} · ${relativeText}${datePart}`;
        countdownEl.hidden = false;
    }
}

/* =====================================================
   Progreso y episodios (con modo anti-spoiler)
===================================================== */

function renderProgressAndEpisodes() {
    const entry = currentUser.following.findEntry(show.id);
    const isFollowed = entry !== undefined;
    const progress = entry ? entry.progress : null;

    updateProgressBar(isFollowed, progress);
    renderEpisodesBySeason(isFollowed, progress);
}


/**
 * Agrupa los episodios por temporada y los pinta aplicando el modo anti-spoiler.
 */
function renderEpisodesBySeason(isFollowed, progress) {
    const container = document.getElementById('episodesContainer');
    container.innerHTML = '';

    if (!Array.isArray(show.episodes) || show.episodes.length === 0) {
        container.innerHTML = '<p class="empty-message">No hay episodios disponibles para esta serie.</p>';
        return;
    }

  // Agrupamos episodios por temporada manteniendo el orden
    const seasonsMap = new Map();
    show.episodes.forEach((ep) => {
        if (!seasonsMap.has(ep.season)) {
            seasonsMap.set(ep.season, []);
        }
        seasonsMap.get(ep.season).push(ep);
    });

    const today = new Date();

    seasonsMap.forEach((seasonEpisodes, seasonNumber) => {
        const seasonBlock = document.createElement('div');
        seasonBlock.className = 'season-block';

        const seasonHeading = document.createElement('h3');
        seasonHeading.className = 'season-title';
        seasonHeading.textContent = `Temporada ${seasonNumber}`;
        seasonBlock.appendChild(seasonHeading);

        const listEl = document.createElement('ul');
        listEl.className = 'episodes-list';

    seasonEpisodes.forEach((ep) => {
        const isWatched = isFollowed && progress !== null &&
            (ep.season < progress.currentSeason ||
            (ep.season === progress.currentSeason && 
            ep.number <= progress.currentEpisode));

        const aired = isEpisodeAired(ep, today);

        const itemEl = document.createElement('li');
        itemEl.className = `episode-item ${isWatched ? 'is-watched' : 'is-locked'}`;

      // Cabecera visible siempre (temporada, número y fecha de emisión)
        const headerDiv = document.createElement('div');
        headerDiv.className = 'episode-header';

        const codeSpan = document.createElement('span');
        codeSpan.className = 'episode-code';
        codeSpan.textContent = `T${ep.season}E${ep.number}`;
        headerDiv.appendChild(codeSpan);

        const dateSpan = document.createElement('span');
        dateSpan.className = 'episode-date';
        dateSpan.textContent = formatDisplayDate(ep.airdate);
        headerDiv.appendChild(dateSpan);

      // Si todavía no se ha emitido, mostramos la cuenta atrás
        if (!aired) {
            const days = ep.airdate ? daysUntil(ep.airdate, today) : null;
            const badgeSpan = document.createElement('span');
            badgeSpan.className = 'episode-countdown';
            badgeSpan.textContent = formatRelative(days);
            headerDiv.appendChild(badgeSpan);
        }

        itemEl.appendChild(headerDiv);

      // Contenido sujeto al modo anti-spoiler
        const bodyDiv = document.createElement('div');
        bodyDiv.className = 'episode-body';

        if (isWatched) {
            const titleEl = document.createElement('h4');
            titleEl.className = 'episode-title';
            titleEl.textContent = ep.name || `Episodio ${ep.number}`;
            bodyDiv.appendChild(titleEl);

        if (isNonEmptyString(ep.summary)) {
            const summaryEl = document.createElement('p');
            summaryEl.className = 'episode-summary';
            summaryEl.textContent = ep.summary;
            bodyDiv.appendChild(summaryEl);
        }
        } else {
            const spoilerNotice = document.createElement('p');
            spoilerNotice.className = 'episode-spoiler-notice';
            spoilerNotice.innerHTML =
                '<i class="fa-solid fa-lock"></i> Contenido oculto (modo anti-spoiler)';
            bodyDiv.appendChild(spoilerNotice);
        }

        itemEl.appendChild(bodyDiv);

      // Botón "Visto hasta aquí": solo si sigue la serie, está emitido y aún no visto
        if (isFollowed && !isWatched && aired) {
            const upToBtn = document.createElement('button');
            upToBtn.type = 'button';
            upToBtn.className = 'btn-secondary btn-watched-upto';
            upToBtn.innerHTML = '<i class="fa-solid fa-check-double"></i> Visto hasta aquí';
            upToBtn.addEventListener('click', () => handleMarkWatchedUpTo(ep.season, ep.number));
            itemEl.appendChild(upToBtn);
        }

        listEl.appendChild(itemEl);
    });

    seasonBlock.appendChild(listEl);
    container.appendChild(seasonBlock);
    });
}

/* =====================================================
   Manejadores de acciones
===================================================== */

async function handleFollowToggle() {
    const isFollowed = currentUser.following.findEntry(show.id) !== undefined;

    if (isFollowed) {
        currentUser.following.removeShow(show.id);
        saveCurrentUser(currentUser);
        cleanOrphanedEpisodes();
        updateMenu();
        updateFollowButtonState();
        renderProgressAndEpisodes();
        alert(`Has dejado de seguir "${show.name}".`);
    } else {
        const added = currentUser.following.addShow(show);
        if (!added) return;

    saveCurrentUser(currentUser);
    updateMenu();
    updateFollowButtonState();

    // Aseguramos que los episodios queden cacheados en localStorage al seguir la serie
    try {
        show.episodes = await loadEpisodes(show);
    } catch (error) {
        console.warn(`Error al cachear episodios de "${show.name}":`, error);
    }

    renderProgressAndEpisodes();
    alert(`Ahora sigues "${show.name}".`);
  }
}

function handleMarkNextWatched() {
    const marked = currentUser.following.markEpisodeWatched(show.id);
    if (!marked) return;

    saveCurrentUser(currentUser);
    renderProgressAndEpisodes();
}

function handleMarkWatchedUpTo(season, number) {
    const marked = currentUser.following.markWatchedUpTo(show.id, season, number);
    if (!marked) return;

    saveCurrentUser(currentUser);
    renderProgressAndEpisodes();
}

function handleResetProgress() {
    const resetDone = currentUser.following.resetProgress(show.id);
    if (!resetDone) return;

    saveCurrentUser(currentUser);
    renderProgressAndEpisodes();
}