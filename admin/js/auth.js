// ============================================
// SZCUTZ Admin — Auth guard
// Runs first thing on any protected page. No saved username → bounce to login.
// This is a UX convenience only — the REAL gate is the backend
// rejecting any /api/admin/* call that doesn't carry a valid token.
// ============================================

(function () {
  const username = localStorage.getItem('szcutz_admin_username');
  if (!username) {
    window.location.href = 'login.html';
  }
})();

async function logout() {
  try {
      await fetch(window.apiUrl('/api/v1/admin/logout'), {
          method: 'POST',
          credentials: "include",
          headers: { 'Content-Type': 'application/json' }
      });

  } catch (error) {
      console.log(error);
  } finally {
      localStorage.removeItem('szcutz_admin_token');
      localStorage.removeItem('szcutz_admin_username');
      window.location.href = '../html/login.html';
  }
}
