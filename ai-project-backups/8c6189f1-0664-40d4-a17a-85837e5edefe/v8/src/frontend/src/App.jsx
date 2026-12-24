import React, { useEffect, useState } from 'react';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY);

function App() {
  const [user, setUser] = useState(null);
  const [leads, setLeads] = useState([]);
  const [form, setForm] = useState({ name: '', email: '', phone: '' });
  const [status, setStatus] = useState('');

  // Auth state listener
  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });
    return () => subscription.unsubscribe();
  }, []);

  // Load leads after login
  useEffect(() => {
    if (!user) return;
    fetchLeads();
  }, [user]);

  async function fetchLeads() {
    const token = await supabase.auth.getSession();
    const res = await fetch(`${import.meta.env.VITE_API_URL}/api/leads`, {
      headers: { Authorization: `Bearer ${token.session?.access_token}` }
    });
    const data = await res.json();
    setLeads(data);
  }

  async function handleCreate(e) {
    e.preventDefault();
    setStatus('');
    const token = await supabase.auth.getSession();
    const res = await fetch(`${import.meta.env.VITE_API_URL}/api/leads`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token.session?.access_token}`
      },
      body: JSON.stringify(form)
    });
    if (res.ok) {
      setStatus('Lead created successfully');
      setForm({ name: '', email: '', phone: '' });
      fetchLeads();
    } else {
      const err = await res.json();
      setStatus(`Error: ${err.error}`);
    }
  }

  const whatsappLink = `https://wa.me/${import.meta.env.VITE_WHATSAPP_NUMBER.replace('+', '')}?text=` + encodeURIComponent('Hello, I would like more information about properties.');

  return (
    <div style={{ padding: '1rem', fontFamily: 'Arial, sans-serif' }}>
      <h1>PHOONEX Real Estate Dashboard</h1>
      {!user ? (
        <button onClick={() => supabase.auth.signInWithOtp({ email: 'demo@example.com' })}>Login (Demo OTP)</button>
      ) : (
        <>
          <p>Logged in as {user.email}</p>
          <button onClick={() => supabase.auth.signOut()}>Logout</button>
          <h2>Create Lead</h2>
          <form onSubmit={handleCreate} style={{ marginBottom: '1rem' }}>
            <input placeholder="Name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required />
            <input placeholder="Email" type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} required />
            <input placeholder="Phone" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} required />
            <button type="submit">Add Lead</button>
          </form>
          {status && <p>{status}</p>}
          <h2>Leads</h2>
          {leads.length === 0 ? (
            <p>No leads available.</p>
          ) : (
            <table border="1" cellPadding="5"><thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Status</th></tr></thead><tbody>{leads.map(l => (
              <tr key={l.id}><td>{l.name}</td><td>{l.email}</td><td>{l.phone}</td><td>{l.status}</td></tr>
            ))}</tbody></table>
          )}
          <h2>WhatsApp Contact</h2>
          <a href={whatsappLink} target="_blank" rel="noopener noreferrer">Chat on WhatsApp</a>
        </>
      )}
    </div>
  );
}

export default App;