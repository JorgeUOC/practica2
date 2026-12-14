/**
 * registro.js — Formulario de registro
 *
 * Todas las validaciones se hacen con JavaScript: no se admiten las
 * validaciones de HTML (required, pattern, minlength…).
 * Cada campo tiene un elemento #<campo>Error donde podéis mostrar su error.
 */

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/* Añadid las funciones que consideréis necesarias */

/**
 * Lee la lista de usuarios registrados desde localStorage (STORAGE_KEYS.users).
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
 * Muestra u oculta el mensaje de error asociado a un campo.
 *
 * @param {string} fieldId - ID del input/select (ej. 'name').
 * @param {string} message - Texto del error (vacío '' para limpiar).
 */
function setFieldError(fieldId, message) {
    const errorEl = document.getElementById(`${fieldId}Error`);
    const inputEl = document.getElementById(fieldId);

    if (errorEl) {
        errorEl.textContent = message;
    }
    if (inputEl) {
        inputEl.classList.toggle('input-error', message !== '');
    }
}

/**
 * Comprueba si la contraseña cumple:
 * - Mínimo 8 caracteres
 * - Al menos una letra
 * - Al menos un número
 * - Al menos un carácter especial (ni letra ni número)
 *
 * @param {string} password
 * @returns {boolean}
 */
function isStrongPassword(password) {
    if (typeof password !== 'string' || password.length < 8) return false;
    const hasLetter = /[a-zA-Z]/.test(password);
    const hasNumber = /\d/.test(password);
    const hasSpecial = /[^a-zA-Z0-9]/.test(password);
    return hasLetter && hasNumber && hasSpecial;
}



document.addEventListener('DOMContentLoaded', () => {
// Botón "Volver al login" (#backToLoginButton)

// Si ya hay sesión iniciada, redirigimos al índice de series
    if (isNonEmptyString(localStorage.getItem(STORAGE_KEYS.session))) {
        window.location.href = 'series.html';
        return;
    }

    const registerForm = document.getElementById('registerForm');
    const nameInput = document.getElementById('name');
    const surnameInput = document.getElementById('surname');
    const addressInput = document.getElementById('address');
    const citySelect = document.getElementById('city');
    const postalCodeInput = document.getElementById('postalCode');
    const emailInput = document.getElementById('email');
    const usernameInput = document.getElementById('username');
    const passwordInput = document.getElementById('password');
    const saveButton = document.getElementById('saveButton');
    const backToLoginButton = document.getElementById('backToLoginButton');

    // Generamos las opciones del desplegable de poblaciones (#city)
    // a partir del array `cities` de datos.js
    const defaultOption = document.createElement('option');
    defaultOption.value = '';
    defaultOption.textContent = '-- Selecciona una población --';
    citySelect.appendChild(defaultOption);

    const addedCityNames = new Set();
    cities.forEach(({ name }) => {
        if (!addedCityNames.has(name)) {
            addedCityNames.add(name);
            const option = document.createElement('option');
            option.value = name;
            option.textContent = name;
            citySelect.appendChild(option);
        }
    });

    // Al elegir una población, rellenamos su código postal (#postalCode)
    citySelect.addEventListener('change', () => {
        const selectedCity = citySelect.value;
        if (!selectedCity) {
            postalCodeInput.value = '';
            return;
        }

        const match = cities.find((item) => item.name === selectedCity);
        if (match) {
            postalCodeInput.value = match.postalCode;
            setFieldError('city', '');
            setFieldError('postalCode', '');
        }
    });

    // Al escribir un código postal, comprobamos que existe una población
    // con ese código y la seleccionamos
    postalCodeInput.addEventListener('input', () => {
        const typedCode = postalCodeInput.value.trim();
        const match = cities.find((item) => item.postalCode === typedCode);

        if (match) {
            citySelect.value = match.name;
            setFieldError('city', '');
            setFieldError('postalCode', '');
        }
    });

    // Al escribir "@" en el email, lo completamos con "@uoc.edu"
    let previousEmailValue = '';
    emailInput.addEventListener('input', () => {
        const currentValue = emailInput.value;
        const justTypedAt = currentValue.length > previousEmailValue.length &&
                            currentValue.endsWith('@') &&
                            currentValue.indexOf('@') === currentValue.length - 1;

        if (justTypedAt) {
            emailInput.value = `${currentValue}uoc.edu`;
        }

        previousEmailValue = emailInput.value;
  });

    // Botón "Guardar" (#saveButton): validamos todos los campos. Si son
    // correctos, guardamos el usuario en localStorage y volvemos al login.
    //...

    const handleRegister = () => {
        let isValid = true;

        const name = nameInput.value.trim();
        const surname = surnameInput.value.trim();
        const address = addressInput.value.trim();
        const city = citySelect.value.trim();
        const postalCode = postalCodeInput.value.trim();
        const email = emailInput.value.trim();
        const username = usernameInput.value.trim();
        const password = passwordInput.value;

    // Nombre
        if (!isNonEmptyString(name)) {
            setFieldError('name', 'El nombre no puede estar vacío.');
            isValid = false;
        } else {
            setFieldError('name', '');
        }

    // Apellidos
        if (!isNonEmptyString(surname)) {
            setFieldError('surname', 'Los apellidos no pueden estar vacíos.');
            isValid = false;
        } else {
            setFieldError('surname', '');
        }

    // Dirección
        if (!isNonEmptyString(address)) {
            setFieldError('address', 'La dirección no puede estar vacía.');
            isValid = false;
        } else {
            setFieldError('address', '');
        }

    // Población
        const cityExists = cities.some((item) => item.name === city);
        if (!cityExists) {
            setFieldError('city', 'Selecciona una población válida.');
            isValid = false;
        } else {
            setFieldError('city', '');
        }

    // Código postal (debe existir en datos.js y corresponder a la población)
        const matchingCityByCode = cities.find((item) => item.postalCode === postalCode);
        if (!isNonEmptyString(postalCode) || !matchingCityByCode) {
            setFieldError('postalCode', 'Introduce un código postal válido de la lista.');
            isValid = false;
        } else if (cityExists && !cities.some((item) => item.name === city && item.postalCode === postalCode)) {
            setFieldError('postalCode', 'El código postal no corresponde con la población seleccionada.');
            isValid = false;
        } else {
            setFieldError('postalCode', '');
        }

    // Email
        if (!EMAIL_PATTERN.test(email)) {
            setFieldError('email', 'Introduce un correo electrónico válido (ejemplo@dominio.com).');
            isValid = false;
        } else {
            setFieldError('email', '');
        }

    // Usuario (no vacío ni repetido)
        const existingUsers = getStoredUsers();
        const isUsernameTaken = existingUsers.some(
            (user) => user.username.toLowerCase() === username.toLowerCase()
        );

        if (!isNonEmptyString(username)) {
            setFieldError('username', 'El nombre de usuario no puede estar vacío.');
            isValid = false;
        } else if (isUsernameTaken) {
            setFieldError('username', 'Este nombre de usuario ya está registrado.');
            isValid = false;
        } else {
            setFieldError('username', '');
        }

    // Contraseña
        if (!isStrongPassword(password)) {
            setFieldError(
                'password',
                'Mínimo 8 caracteres, con al menos una letra, un número y un carácter especial.'
            );
            isValid = false;
        } else {
            setFieldError('password', '');
        }

        if (!isValid) return;

    // Creamos la instancia User y la guardamos en STORAGE_KEYS.users
    const newUser = new User({
        name,
        surname,
        address,
        city,
        postalCode,
        email,
        username,
        password,
    });

    const updatedUsers = [...existingUsers, newUser];
    localStorage.setItem(STORAGE_KEYS.users, JSON.stringify(updatedUsers));

    window.location.href = 'index.html';
    };

    saveButton.addEventListener('click', handleRegister);

    registerForm.addEventListener('submit', (event) => {
        event.preventDefault();
        handleRegister();
    });

  // 6. Botón "Volver al login" (#backToLoginButton)
    backToLoginButton.addEventListener('click', () => {
        window.location.href = 'index.html';
    });

});
