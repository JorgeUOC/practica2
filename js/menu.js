/**
 * menu.js — Menú de navegación y control de la sesión
 *
 * Se incluye en todas las páginas que requieren haber iniciado sesión
 * (series, mis series y detalle).
 */

/**
 * Comprueba si hay una sesión iniciada (STORAGE_KEYS.session).
 * Si no la hay, redirige a la página de login (index.html).
 */
function requireLogin() {
    const username = localStorage.getItem(STORAGE_KEYS.session);
    if (!isNonEmptyString(username)) {
        window.location.href = 'index.html';
        return null;
    }
    return username;
}

/**
 * Muestra el menú (quitando el atributo hidden de #mainMenu) y lo actualiza
 * con los datos del usuario: su nombre (#userName) y el número de series
 * que sigue (#followingCount).
 *
 * Hay que llamarla también cada vez que el usuario sigue o deja de seguir
 * una serie, para que el contador se actualice.
 */
function updateMenu() {
    const username = localStorage.getItem(STORAGE_KEYS.session);
    if (!isNonEmptyString(username)) return;

    const mainMenu = document.getElementById('mainMenu');
    const userNameEl = document.getElementById('userName');
    const followingCountEl = document.getElementById('followingCount');

    const users = getStoredUsers();
    const userData = users.find((u) => u.username === username);

    if (mainMenu) {
        mainMenu.hidden = false;
    }
    if (userNameEl) {
        // Muestra el nombre real si existe, o el username como respaldo
        userNameEl.textContent = userData?.name || username;
    }
    if (followingCountEl) {
        const count = Array.isArray(userData?.following) ? userData.following.length : 0;
        followingCountEl.textContent = count;
    }
}

/**
 * Cierra la sesión y redirige a la página de login.
 * La lista y el progreso del usuario deben mantenerse.
 */
function logout() {
    localStorage.removeItem(STORAGE_KEYS.session);
    sessionStorage.clear();
    window.location.href = 'index.html';
}

/* Añadid las funciones que consideréis necesarias */

/* =====================================================
   FUNCIONES AUXILIARES DE USUARIO COMPARTIDAS
===================================================== */

/**
 * Lee todos los usuarios registrados de localStorage (STORAGE_KEYS.users).
 *
 * @returns {Object[]}
 */
function getStoredUsers() {
    const rawUsers = localStorage.getItem(STORAGE_KEYS.users);
    if (!rawUsers) return [];

    try {
        const parsed = JSON.parse(rawUsers);
        return Array.isArray(parsed) ? parsed : Object.values(parsed);
    } catch (error) {
        console.warn('Error al leer usuarios de localStorage:', error);
        return [];
    }
}

/**
 * Reconstruye la instancia User correspondiente al usuario con sesión iniciada.
 *
 * @param {Function} getShowById - Función (id) => Show | undefined.
 * @returns {User|null}
 */
function loadCurrentUser(getShowById) {
    const username = localStorage.getItem(STORAGE_KEYS.session);
    if (!isNonEmptyString(username)) return null;

    const userData = getStoredUsers().find((u) => u.username === username);
    return userData ? User.fromJSON(userData, getShowById) : null;
}

/**
 * Guarda los cambios de una instancia User en STORAGE_KEYS.users sin alterar
 * al resto de usuarios registrados.
 *
 * @param {User} updatedUser
 */
function saveCurrentUser(updatedUser) {
    if (!(updatedUser instanceof User)) {
        console.warn('saveCurrentUser: se esperaba una instancia de User.');
        return;
    }

    const userList = getStoredUsers();
    const index = userList.findIndex((u) => u.username === updatedUser.username);

    if (index !== -1) {
        userList[index] = updatedUser.toJSON();
    } else {
        userList.push(updatedUser.toJSON());
    }

    localStorage.setItem(STORAGE_KEYS.users, JSON.stringify(userList));
}


/* =====================================================
   DESPLEGABLE DEL USUARIO (facilitado)
   Se abre y se cierra con un clic, en lugar de al pasar el ratón,
   para que funcione también en pantallas táctiles.
===================================================== */
document.addEventListener('DOMContentLoaded', () => {
    const userMenuButton = document.getElementById('userMenuButton');
    const userMenu = document.getElementById('userMenu');

    userMenuButton.addEventListener('click', (event) => {
        event.preventDefault();
        // Evitamos que el clic llegue al document y cierre el menú enseguida.
        event.stopPropagation();
        userMenu.classList.toggle('open');
    });

    // Un clic en cualquier otro punto de la página cierra el desplegable.
    document.addEventListener('click', () => userMenu.classList.remove('open'));

    document.getElementById('logoutButton').addEventListener('click', (event) => {
        event.preventDefault();
        logout();
    });
});
