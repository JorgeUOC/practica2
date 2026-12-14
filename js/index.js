/**
 * index.js — Página de login
 */

/* Añadid las funciones que consideréis necesarias */

/**
 * Lee los usuarios registrados desde localStorage (STORAGE_KEYS.users).
 * Soporta tanto formato de array de objetos como diccionario indexado por username.
 *
 * @returns {Object[]} Array de objetos planos de usuario.
 */
function getStoredUsers() {
    const rawUsers = localStorage.getItem(STORAGE_KEYS.users);
    if (!rawUsers) return [];

    try {
        const parsed = JSON.parse(rawUsers);
        return Array.isArray(parsed) ? parsed : Object.values(parsed);
    } catch (error) {
        console.warn('Error al leer los usuarios de localStorage:', error);
        return [];
    }
}

/**
 * Busca un usuario cuyo username y password coincidan exactamente.
 *
 * @param {string} username
 * @param {string} password
 * @returns {Object|undefined}
 */
function authenticateUser(username, password) {
    const users = getStoredUsers();
    return users.find(
        (user) => user.username === username && user.password === password
    );
}

document.addEventListener('DOMContentLoaded', () => {

    // Si ya hay una sesión iniciada, redirigimos al índice de series (series.html)
    //...

    // Botón "Aceptar" (#loginButton): comprobamos usuario y contraseña con los
    // datos guardados en localStorage. Si son correctos, guardamos la sesión y
    // vamos al índice; si no, avisamos con un alert.
    //...

    // Botón "Nuevo usuario" (#newUserButton): vamos a la página de registro
    //...

      // 1. Si ya hay una sesión iniciada, redirigimos al índice de series (series.html)
    const currentSession = localStorage.getItem(STORAGE_KEYS.session);
    if (isNonEmptyString(currentSession)) {
        window.location.href = 'series.html';
        return;
    }

    const loginForm = document.getElementById('loginForm');
    const usernameInput = document.getElementById('username');
    const passwordInput = document.getElementById('password');
    const loginButton = document.getElementById('loginButton');
    const newUserButton = document.getElementById('newUserButton');

  // Función de inicio de sesión compartida para clic en botón o tecla Enter
    const handleLogin = () => {
        const username = usernameInput.value.trim();
        const password = passwordInput.value;

        if (!isNonEmptyString(username) || !isNonEmptyString(password)) {
            alert('Por favor, introduce tu usuario y contraseña.');
            return;
        }

        const validUser = authenticateUser(username, password);

        if (validUser) {
            localStorage.setItem(STORAGE_KEYS.session, validUser.username);
            window.location.href = 'series.html';
        } else {
            alert('Usuario o contraseña incorrectos.');
        }
    };

  // 2. Botón "Aceptar" (#loginButton)
    loginButton.addEventListener('click', handleLogin);

  // Permitir iniciar sesión pulsando Enter dentro del formulario
    loginForm.addEventListener('submit', (event) => {
        event.preventDefault();
        handleLogin();
    });

  // 3. Botón "Nuevo usuario" (#newUserButton): vamos a la página de registro
    newUserButton.addEventListener('click', () => {
        window.location.href = 'registro.html';
    });
});

