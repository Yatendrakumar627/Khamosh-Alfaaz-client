(function () {
  try {
    var loc = typeof window !== 'undefined' && window.location ? window.location : {};
    var hostname = loc.hostname || '';
    var apiUrl =
      hostname === 'localhost' || hostname === '127.0.0.1'
        ? 'http://localhost:5001'
        : 'https://khamosh-alfaaz-server.onrender.com';
    // Pre-warm backend to reduce cold start time
    fetch(apiUrl + '/api/health', { mode: 'cors', credentials: 'omit' }).catch(function () {});
  } catch (e) {}
})();
