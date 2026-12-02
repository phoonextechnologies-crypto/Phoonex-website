(() => {
  const form = document.getElementById('login-form');
  const status = document.getElementById('login-status');

  if (!form || !status) return;

  if (!window.supabase?.createClient) {
    status.textContent = 'Supabase library load nahi hui. Internet check karke refresh karein.';
    return;
  }
  if (!window.PHOONEX_CONFIG?.supabaseUrl || !window.PHOONEX_CONFIG?.supabasePublishableKey) {
    status.textContent = 'Supabase config load nahi hui. config.js check karein.';
    return;
  }

  const client = window.supabase.createClient(
    window.PHOONEX_CONFIG.supabaseUrl,
    window.PHOONEX_CONFIG.supabasePublishableKey
  );

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;
    status.textContent = 'Signing in…';
    const fd = new FormData(form);

    try {
      const { data, error } = await client.auth.signInWithPassword({
        email: String(fd.get('email') || '').trim(),
        password: String(fd.get('password') || '')
      });
      if (error) throw error;

      const { data: profile, error: profileError } = await client
        .from('profiles')
        .select('role')
        .eq('id', data.user.id)
        .single();

      if (profileError) throw profileError;
      if (profile?.role !== 'admin') {
        await client.auth.signOut();
        throw new Error('This account does not have admin access.');
      }
      location.href = 'dashboard.html';
    } catch (error) {
      status.textContent = error.message || 'Login failed.';
    } finally {
      button.disabled = false;
    }
  });
})();
