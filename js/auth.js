// Authentication, registration, and silent role routing (Member 3)

document.addEventListener("DOMContentLoaded", initAuthPage);

/**
 * Initializes SmartQueueDB, redirects signed-in users,
 * and wires up UI controls and form handlers.
 */
async function initAuthPage() {
  await SmartQueueDB.init();
  redirectIfAuthenticated();

  initThemeToggle();
  initPasswordToggles();

  const loginForm = document.getElementById("login-form");
  if (loginForm) {
    loginForm.addEventListener("submit", handleLoginSubmit);
  }

  const registerForm = document.getElementById("register-form");
  if (registerForm) {
    registerForm.addEventListener("submit", handleRegisterSubmit);
  }
}

/**
 * Checks if a user already has an active session and routes
 * them to the matching dashboard based on their role.
 */
function redirectIfAuthenticated() {
  const session = SmartQueueDB.getSession();
  if (!session) return;

  if (session.role === "admin") {
    window.location.href = "admin-dashboard.html";
  } else if (session.role === "student") {
    window.location.href = "student-dashboard.html";
  }
}

/**
 * Toggles light and dark mode using the data-theme attribute
 * defined in css/theme.css without touching storage directly.
 */
function initThemeToggle() {
  const toggleBtn = document.getElementById("theme-toggle");
  const moonIcon = document.getElementById("theme-icon-moon");
  const sunIcon = document.getElementById("theme-icon-sun");
  if (!toggleBtn) return;

  toggleBtn.addEventListener("click", () => {
    const isDark = document.documentElement.getAttribute("data-theme") === "dark";
    if (isDark) {
      document.documentElement.removeAttribute("data-theme");
      if (moonIcon) moonIcon.hidden = false;
      if (sunIcon) sunIcon.hidden = true;
    } else {
      document.documentElement.setAttribute("data-theme", "dark");
      if (moonIcon) moonIcon.hidden = true;
      if (sunIcon) sunIcon.hidden = false;
    }
  });
}

/**
 * Enables show/hide password toggle buttons on password inputs.
 */
function initPasswordToggles() {
  const toggleButtons = document.querySelectorAll(".password-toggle");

  toggleButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const targetId = button.getAttribute("data-target");
      const input = document.getElementById(targetId);
      if (!input) return;

      const eyeIcon = button.querySelector(".icon-eye");
      const eyeOffIcon = button.querySelector(".icon-eye-off");
      const isHidden = input.type === "password";

      input.type = isHidden ? "text" : "password";
      button.setAttribute("aria-label", isHidden ? "Hide password" : "Show password");

      if (eyeIcon) eyeIcon.hidden = isHidden;
      if (eyeOffIcon) eyeOffIcon.hidden = !isHidden;
    });
  });
}

/**
 * Displays a validation or authentication error message in the form alert box.
 */
function showFormError(message) {
  const errorBox = document.getElementById("auth-error");
  if (!errorBox) return;

  errorBox.textContent = message;
  errorBox.hidden = false;
}

/**
 * Clears and hides the form error alert box before re-validating.
 */
function clearFormError() {
  const errorBox = document.getElementById("auth-error");
  if (!errorBox) return;

  errorBox.textContent = "";
  errorBox.hidden = true;
}

/**
 * Handles Sign In form submission and performs silent role routing
 * for both student index numbers and admin IDs.
 */
function handleLoginSubmit(event) {
  event.preventDefault();
  clearFormError();

  const idInput = document.getElementById("login-id").value.trim();
  const password = document.getElementById("login-password").value;

  if (!idInput || !password) {
    showFormError("Please enter both your Index Number / ID and password.");
    return;
  }

  const result = SmartQueueDB.login(idInput, password);
  if (!result.ok) {
    showFormError(result.error);
    return;
  }

  // Silent role routing based on returned user role
  if (result.role === "admin") {
    window.location.href = "admin-dashboard.html";
  } else {
    window.location.href = "student-dashboard.html";
  }
}

/**
 * Validates registration fields and creates a new student account
 * using SmartQueueDB.registerStudent().
 */
function handleRegisterSubmit(event) {
  event.preventDefault();
  clearFormError();

  const fullName = document.getElementById("reg-fullname").value.trim();
  const indexNumber = document.getElementById("reg-index").value.trim();
  const email = document.getElementById("reg-email").value.trim();
  const password = document.getElementById("reg-password").value;
  const confirmPassword = document.getElementById("reg-confirm-password").value;

  if (!fullName) {
    showFormError("Please enter your full name.");
    return;
  }

  if (!/^\d{10}$/.test(indexNumber)) {
    showFormError("Index number must be exactly 10 digits, including leading zeros.");
    return;
  }

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    showFormError("Please enter a valid student email address.");
    return;
  }

  if (password.length < 8) {
    showFormError("Password must be at least 8 characters long.");
    return;
  }

  if (password !== confirmPassword) {
    showFormError("Passwords do not match. Please re-enter your password.");
    return;
  }

  const result = SmartQueueDB.registerStudent({
    fullName,
    indexNumber,
    email,
    password
  });

  if (!result.ok) {
    showFormError(result.error);
    return;
  }

  // Registration automatically creates a student session in SmartQueueDB
  window.location.href = "student-dashboard.html";
}
