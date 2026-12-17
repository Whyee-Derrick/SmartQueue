// Authentication, registration, and silent role routing (Member 3)
(function () {
  "use strict";

  const STUDENT_HOME = "student.html";
  const ADMIN_HOME = "admin-dashboard.html";

  document.addEventListener("DOMContentLoaded", initAuthPage);

  /**
   * Initializes SmartQueueDB, redirects signed-in users on auth pages,
   * and wires up password toggles and form handlers.
   */
  async function initAuthPage() {
    const loginForm = document.getElementById("loginForm");
    const signupForm = document.getElementById("signupForm");

    // Do nothing on non-auth pages (e.g., student.html) to avoid redirect loops
    if (!loginForm && !signupForm) return;

    if (typeof SmartQueueDB === "undefined") {
      showFormError("Unable to load app storage. Please refresh the page.");
      return;
    }

    await SmartQueueDB.init();
    redirectIfAuthenticated();

    initPasswordToggles();

    if (loginForm) {
      loginForm.addEventListener("submit", handleLoginSubmit);
    }

    if (signupForm) {
      signupForm.addEventListener("submit", handleRegisterSubmit);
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
      window.location.href = ADMIN_HOME;
    } else if (session.role === "student") {
      window.location.href = STUDENT_HOME;
    }
  }

  /**
   * Enables show/hide password toggle buttons on both index.html and signup.html.
   */
  function initPasswordToggles() {
    const toggleButtons = document.querySelectorAll(".password-toggle");

    toggleButtons.forEach((button) => {
      button.addEventListener("click", () => {
        const targetId =
          button.getAttribute("data-target") ||
          (button.id === "togglePasswordBtn" ? "passwordInput" : null);

        if (!targetId) return;
        const input = document.getElementById(targetId);
        if (!input) return;

        const eyeOpen = button.querySelector("#eyeOpenIcon, .eye-open");
        const eyeClosed = button.querySelector("#eyeClosedIcon, .eye-closed");
        const isHidden = input.type === "password";

        input.type = isHidden ? "text" : "password";

        const labelTarget =
          targetId === "confirmPasswordInput" ? "confirm password" : "password";
        button.setAttribute(
          "aria-label",
          isHidden ? `Hide ${labelTarget}` : `Show ${labelTarget}`
        );

        if (eyeOpen) eyeOpen.style.display = isHidden ? "none" : "";
        if (eyeClosed) eyeClosed.style.display = isHidden ? "" : "none";
      });
    });
  }

  /**
   * Returns the active alert banner element for either index.html or signup.html.
   */
  function getAlertElement() {
    return (
      document.getElementById("loginError") ||
      document.getElementById("signupAlert")
    );
  }

  /**
   * Displays a validation or authentication error message in the form alert box.
   */
  function showFormError(message) {
    const alertBox = getAlertElement();
    if (!alertBox) return;

    alertBox.textContent = message;
    if (alertBox.id === "loginError") {
      alertBox.classList.add("is-visible");
    } else {
      alertBox.classList.remove("is-success");
      alertBox.classList.add("is-error");
    }
  }

  /**
   * Clears and hides the form alert box before re-validating.
   */
  function clearFormError() {
    const alertBox = getAlertElement();
    if (!alertBox) return;

    alertBox.textContent = "";
    alertBox.classList.remove("is-visible", "is-error", "is-success");
  }

  /**
   * Handles Sign In form submission and performs silent role routing
   * for both student index numbers and admin IDs.
   */
  function handleLoginSubmit(event) {
    event.preventDefault();
    clearFormError();

    const idEl = document.getElementById("idInput");
    const passwordEl = document.getElementById("passwordInput");
    const idInput = idEl ? idEl.value.trim() : "";
    const password = passwordEl ? passwordEl.value : "";

    if (!idInput || !password) {
      showFormError("Please enter both your Index Number / ID and password.");
      return;
    }

    const result = SmartQueueDB.login(idInput, password);
    if (!result.ok) {
      showFormError(result.error);
      return;
    }

    if (result.role === "admin") {
      window.location.href = ADMIN_HOME;
    } else {
      window.location.href = STUDENT_HOME;
    }
  }

  /**
   * Validates registration fields and creates a new student account
   * using SmartQueueDB.registerStudent().
   */
  function handleRegisterSubmit(event) {
    event.preventDefault();
    clearFormError();

    const fullNameEl = document.getElementById("fullNameInput");
    const indexEl = document.getElementById("indexNumberInput");
    const emailEl = document.getElementById("emailInput");
    const passwordEl = document.getElementById("passwordInput");
    const confirmEl = document.getElementById("confirmPasswordInput");

    const fullName = fullNameEl ? fullNameEl.value.trim() : "";
    const indexNumber = indexEl ? indexEl.value.trim() : "";
    const email = emailEl ? emailEl.value.trim() : "";
    const password = passwordEl ? passwordEl.value : "";
    const confirmPassword = confirmEl ? confirmEl.value : "";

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
    window.location.href = STUDENT_HOME;
  }
})();