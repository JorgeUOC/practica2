/**
 * series.js — Índice de series
 * Carga del catálogo, filtros, ordenación, paginación y seguimiento.
 */

const SESSION_FILTERS_KEY = 'tvtrack_series_filters';

/* =====================================================
   Estado de la página
===================================================== */
let catalog = [];         // Todas las series del catálogo (objetos Show)
let filteredShows = [];   // Series que cumplen los filtros, ya ordenadas
let displayedCount = 0;   // Cuántas se muestran actualmente
let currentUser;          // Objeto User con la sesión iniciada

/* =====================================================
   Inicialización
===================================================== */
document.addEventListener('DOMContentLoaded', async () => {

    // Comprobamos la sesión y cargamos el usuario
   if (!requireLogin()) return;
   updateMenu();

   showLoader(true);
   try {
        // Cargamos el catálogo (desde localStorage o desde la API)
      catalog = await loadCatalog();
    } catch (error) {
        console.error('Error al cargar el catálogo:', error);
        // Informamos al usuario del error
      document.getElementById('showsContainer').innerHTML =
      '<p class="error-message">No se pudieron cargar las series. Inténtalo de nuevo más tarde.</p>';
      showLoader(false);
      return;
    }
    showLoader(false);

   // 3. Reconstruimos el usuario actual vinculando sus series con el catálogo
   const getShowById = (id) => catalog.find((show) => show.id === id);
   currentUser = loadCurrentUser(getShowById);

   if (!currentUser) {
      logout();
      return;
   }

    // Generamos las opciones de los filtros a partir del catálogo
   populateFilterOptions(catalog);

    // Si venimos del detalle, restauramos los filtros y la ordenación
   restoreFiltersFromSession();
    // Aplicamos filtros y ordenación, y mostramos la primera página
   applyFiltersAndSort();

    // Eventos de los filtros (#searchFilter, #genreFilter, #statusFilter,
    // #platformFilter, #clearFiltersBtn), de la ordenación (#sortSelect) y
    // del botón "Cargar más" (#loadMoreBtn). La búsqueda por título se
    // aplica mientras se escribe (evento 'input').
   const searchFilter = document.getElementById('searchFilter');
   const genreFilter = document.getElementById('genreFilter');
   const statusFilter = document.getElementById('statusFilter');
   const platformFilter = document.getElementById('platformFilter');
   const sortSelect = document.getElementById('sortSelect');
   const clearFiltersBtn = document.getElementById('clearFiltersBtn');
   const loadMoreBtn = document.getElementById('loadMoreBtn');

   searchFilter.addEventListener('input', () => {
      saveFiltersToSession();
      applyFiltersAndSort();
   });

   genreFilter.addEventListener('change', () => {
      saveFiltersToSession();
      applyFiltersAndSort();
   });

   statusFilter.addEventListener('change', () => {
      saveFiltersToSession();
      applyFiltersAndSort();
   });

   platformFilter.addEventListener('change', () => {
      saveFiltersToSession();
      applyFiltersAndSort();
   });

   sortSelect.addEventListener('change', () => {
      saveFiltersToSession();
      applyFiltersAndSort();
   });

   clearFiltersBtn.addEventListener('click', () => {
      searchFilter.value = '';
      genreFilter.value = '';
      statusFilter.value = '';
      platformFilter.value = '';
      sortSelect.value = 'nameAsc';
      sessionStorage.removeItem(SESSION_FILTERS_KEY);
      applyFiltersAndSort();
   });

   loadMoreBtn.addEventListener('click', () => {
      renderNextPage();
   });
});

/* =====================================================
   Filtros y ordenación
===================================================== */

/* Añadid las funciones que consideréis necesarias */

/**
 * Rellena dinámicamente los desplegables de género, estado y plataforma
 * solo con valores que existan en el catálogo.
 *
 * @param {Show[]} shows
 */
function populateFilterOptions(shows) {
  const genresSet = new Set();
  const statusesSet = new Set();
  const platformsSet = new Set();

  shows.forEach((show) => {
    show.genres.forEach((genre) => {
      if (isNonEmptyString(genre)) genresSet.add(genre);
    });
    if (isNonEmptyString(show.status)) {
      statusesSet.add(show.status);
    }
    if (isNonEmptyString(show.platform)) {
      platformsSet.add(show.platform);
    }
  });

  appendOptionsToSelect('genreFilter', [...genresSet].sort((a, b) => a.localeCompare(b)));
  appendOptionsToSelect('statusFilter', [...statusesSet].sort((a, b) => a.localeCompare(b)));
  appendOptionsToSelect('platformFilter', [...platformsSet].sort((a, b) => a.localeCompare(b)));
}

/**
 * Añade un array de cadenas como <option> a un <select>.
 *
 * @param {string}   selectId
 * @param {string[]} values
 */
function appendOptionsToSelect(selectId, values) {
  const selectEl = document.getElementById(selectId);
  if (!selectEl) return;

  values.forEach((val) => {
    const option = document.createElement('option');
    option.value = val;
    option.textContent = val;
    selectEl.appendChild(option);
  });
}

/**
 * Guarda el estado actual de los filtros y la ordenación en sessionStorage.
 */
function saveFiltersToSession() {
  const state = {
    search: document.getElementById('searchFilter').value,
    genre: document.getElementById('genreFilter').value,
    status: document.getElementById('statusFilter').value,
    platform: document.getElementById('platformFilter').value,
    sort: document.getElementById('sortSelect').value,
  };
  sessionStorage.setItem(SESSION_FILTERS_KEY, JSON.stringify(state));
}

/**
 * Restaura los filtros y ordenación guardados en sessionStorage si existen.
 */
function restoreFiltersFromSession() {
  const raw = sessionStorage.getItem(SESSION_FILTERS_KEY);
  if (!raw) return;

  try {
    const state = JSON.parse(raw);
    if (typeof state.search === 'string') document.getElementById('searchFilter').value = state.search;
    if (typeof state.genre === 'string') document.getElementById('genreFilter').value = state.genre;
    if (typeof state.status === 'string') document.getElementById('statusFilter').value = state.status;
    if (typeof state.platform === 'string') document.getElementById('platformFilter').value = state.platform;
    if (typeof state.sort === 'string') document.getElementById('sortSelect').value = state.sort;
  } catch (error) {
    console.warn('Error al restaurar filtros desde sessionStorage:', error);
  }
}

/**
 * Filtra y ordena el catálogo, reinicia la paginación y renderiza la primera página.
 */
function applyFiltersAndSort() {
  const searchTerm = document.getElementById('searchFilter').value.trim().toLowerCase();
  const selectedGenre = document.getElementById('genreFilter').value;
  const selectedStatus = document.getElementById('statusFilter').value;
  const selectedPlatform = document.getElementById('platformFilter').value;
  const sortCriteria = document.getElementById('sortSelect').value;

  const matching = catalog.filter((show) => {
    const matchesTitle =
      searchTerm === '' || show.name.toLowerCase().includes(searchTerm);
    const matchesGenre =
      selectedGenre === '' || show.genres.includes(selectedGenre);
    const matchesStatus =
      selectedStatus === '' || show.status === selectedStatus;
    const matchesPlatform =
      selectedPlatform === '' || show.platform === selectedPlatform;

    return matchesTitle && matchesGenre && matchesStatus && matchesPlatform;
  });

  filteredShows = sortShows(matching, sortCriteria);

  const resultCountEl = document.getElementById('resultCount');
  if (resultCountEl) {
    resultCountEl.textContent = `${filteredShows.length} ${
      filteredShows.length === 1 ? 'serie encontrada' : 'series encontradas'
    }`;
  }

  displayedCount = 0;
  document.getElementById('showsContainer').innerHTML = '';
  renderNextPage();
}

/**
 * Ordena una copia del array de series según el criterio elegido.
 * Las series sin valoración o sin fecha de estreno van siempre al final.
 *
 * @param {Show[]} shows
 * @param {string} criteria
 * @returns {Show[]}
 */
function sortShows(shows, criteria) {
  return [...shows].sort((a, b) => {
    switch (criteria) {
      case 'nameAsc':
        return a.name.localeCompare(b.name);
      case 'nameDesc':
        return b.name.localeCompare(a.name);

      case 'ratingDesc':
        if (a.rating === null && b.rating === null) return 0;
        if (a.rating === null) return 1;
        if (b.rating === null) return -1;
        return b.rating - a.rating;

      case 'ratingAsc':
        if (a.rating === null && b.rating === null) return 0;
        if (a.rating === null) return 1;
        if (b.rating === null) return -1;
        return a.rating - b.rating;

      case 'premieredDesc':
        if (!a.premiered && !b.premiered) return 0;
        if (!a.premiered) return 1;
        if (!b.premiered) return -1;
        return b.premiered.localeCompare(a.premiered);

      case 'premieredAsc':
        if (!a.premiered && !b.premiered) return 0;
        if (!a.premiered) return 1;
        if (!b.premiered) return -1;
        return a.premiered.localeCompare(b.premiered);

      default:
        return 0;
    }
  });
}

/* =====================================================
   Tarjetas y paginación
===================================================== */

/* Añadid las funciones que consideréis necesarias */

/**
 * Añade al DOM el siguiente bloque de PAGE_SIZE series y actualiza
 * el estado del botón "Cargar más".
 */
function renderNextPage() {
  const container = document.getElementById('showsContainer');
  const loadMoreBtn = document.getElementById('loadMoreBtn');

  if (filteredShows.length === 0) {
    container.innerHTML =
      '<p class="empty-message">No hay series que coincidan con los filtros seleccionados.</p>';
    loadMoreBtn.disabled = true;
    return;
  }

  const nextSlice = filteredShows.slice(displayedCount, displayedCount + PAGE_SIZE);
  nextSlice.forEach((show) => {
    const card = createShowCard(show);
    container.appendChild(card);
  });

  displayedCount += nextSlice.length;
  loadMoreBtn.disabled = displayedCount >= filteredShows.length;
}

/**
 * Construye el elemento DOM de la tarjeta de una serie.
 *
 * @param {Show} show
 * @returns {HTMLElement}
 */
function createShowCard(show) {
   const isFollowed = currentUser.following.findEntry(show.id) !== undefined;
  const detailUrl = `detalle.html?id=${show.id}`;

  const card = document.createElement('article');
  card.className = 'show-card';

  const ratingText = show.rating !== null ? show.rating.toFixed(1) : 'Sin valorar';
  const genresText = show.genres.length > 0 ? show.genres.join(', ') : 'Sin género';

  card.innerHTML = `
    <a href="${detailUrl}" class="show-card-poster-link">
      <img src="${show.imageUrl}" alt="${show.name}" class="show-card-poster" loading="lazy">
    </a>
    <div class="show-card-body">
      <h3 class="show-card-title">
        <a href="${detailUrl}">${show.name}</a>
      </h3>
      <p class="show-card-genres">${genresText}</p>
      <div class="show-card-meta">
        <span class="show-card-rating"><i class="fa-solid fa-star"></i> ${ratingText}</span>
        <span class="show-card-status">${show.status}</span>
      </div>
      <button type="button" class="btn-follow ${isFollowed ? 'is-following' : ''}">
        <i class="fa-solid ${isFollowed ? 'fa-bookmark' : 'fa-plus'}"></i>
        ${isFollowed ? 'Dejar de seguir' : 'Seguir'}
      </button>
    </div>
  `;

  // Si falla la carga de una imagen remota, usamos DEFAULT_IMAGE
  const imgEl = card.querySelector('img');
  imgEl.addEventListener('error', () => {
    if (imgEl.src !== DEFAULT_IMAGE) {
      imgEl.src = DEFAULT_IMAGE;
    }
  });

  const followBtn = card.querySelector('.btn-follow');
  followBtn.addEventListener('click', () => handleToggleFollow(show, followBtn));

  return card;
}


/* =====================================================
   Seguimiento (seguir / dejar de seguir)
===================================================== */

/* Añadid las funciones que consideréis necesarias */

/**
• Alterna el seguimiento de una serie, actualiza localStorage y la caché
• de episodios, actualiza el menú y avisa al usuario con un alert.
• @param {Show}        show
• @param {HTMLElement} buttonEl
*/
async function handleToggleFollow(show, buttonEl) {
   const alreadyFollowed = currentUser.following.findEntry(show.id) !== undefined;

  if (alreadyFollowed) {
      currentUser.following.removeShow(show.id);
      saveCurrentUser(currentUser);
      cleanOrphanedEpisodes();
      updateMenu();

      buttonEl.classList.remove('is-following');
      buttonEl.innerHTML = '<i class="fa-solid fa-plus"></i> Seguir';
      alert(`Has dejado de seguir "${show.name}".`);
   } else {
      const added = currentUser.following.addShow(show);
      if (!added) return;

      saveCurrentUser(currentUser);
      updateMenu();

      buttonEl.classList.add('is-following');
      buttonEl.innerHTML = '<i class="fa-solid fa-bookmark"></i> Dejar de seguir';

      try {
         show.episodes = await loadEpisodes(show);
      } catch (error) {
         console.warn(`No se pudieron descargar los episodios de "${show.name}" al seguirla:`, error);
      }

      alert(`Ahora sigues "${show.name}".`);
   }
}
/* =====================================================
   Indicador de carga (facilitado)
===================================================== */
function showLoader(visible) {
    document.getElementById('loader').hidden = !visible;
}
