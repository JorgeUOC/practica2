/**
 * series.js — Índice de series
 * Carga del catálogo, filtros, ordenación, paginación y seguimiento.
 */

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

/* =====================================================
   Tarjetas y paginación
===================================================== */

/* Añadid las funciones que consideréis necesarias */

/* =====================================================
   Seguimiento (seguir / dejar de seguir)
===================================================== */

/* Añadid las funciones que consideréis necesarias */

/* =====================================================
   Indicador de carga (facilitado)
===================================================== */
function showLoader(visible) {
    document.getElementById('loader').hidden = !visible;
}
