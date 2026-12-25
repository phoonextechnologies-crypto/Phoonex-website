const { useState, useEffect } = React;

// Initialise Supabase client (public anon key only)
const supabase = supabase.createClient(
  window._env_.SUPABASE_URL,
  window._env_.SUPABASE_ANON_KEY
);

function App() {
  const [session, setSession] = useState(null);
  const [leads, setLeads] = useState([]);
  const [form, setForm] = useState({ name: '', email: '', phone: '', budget: '', location: '' });
  const [message, setMessage] = useState({ type: '', text: '' });

  // Listen to auth state changes
  useEffect(() => {
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });
    // Check existing session
    supabase.auth.getSession().then(({ data: { session } }) => setSession(session));
    return () => listener?.unsubscribe();
  }, []);

  // Fetch leads when authenticated
  useEffect(() => {
    if (!session) return;
    fetchLeads();
  }, [session]);

  async function fetchLeads() {
    try {
      const res = await fetch('/api/leads', {
        headers: { Authorization: `Bearer ${session.access_token}` }
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load leads');
      setLeads(data);
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    }
  }

  async function handleLogin(e) {
    e.preventDefault();
    const email = e.target.email.value;
    const password = e.target.password.value;
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) setMessage({ type: 'error', text: error.message });
  }

  async function handleLogout() {
    await supabase.auth.signOut();
    setSession(null);
    setLeads([]);
  }

  async function handleCreateLead(e) {
    e.preventDefault();
    setMessage({});
    try {
      const res = await fetch('/api/leads', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`
        },
        body: JSON.stringify(form)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create lead');
      setMessage({ type: 'success', text: 'Lead created successfully' });
      setForm({ name: '', email: '', phone: '', budget: '', location: '' });
      fetchLeads();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    }
  }

  function whatsappLink(lead) {
    const text = encodeURIComponent(`Hello ${lead.name}, I would like to discuss the property you are interested in.`);
    return `https://wa.me/${window._env_.WHATSAPP_NUMBER.replace('+', '')}?text=${text}`;
  }

  if (!session) {
    return (
      <div>
        <h2>PHOONEX Real Estate Chatbot – Login</h2>
        {message.type === 'error' && <p className="error">{message.text}</p>}
        <form onSubmit={handleLogin}>
          <div><input type="email" name="email" placeholder="Email" required /></div>
          <div><input type="password" name="password" placeholder="Password" required /></div>
          <button type="submit">Login</button>
        </form>
      </div>
    );
  }

  return (
    <div>
      <h2>Welcome, {session.user.email}</h2>
      <button onClick={handleLogout}>Logout</button>
      <hr />
      <h3>Create New Lead</h3>
      {message.type && <p className={message.type}>{message.text}</p>}
      <form onSubmit={handleCreateLead}>
        <input placeholder="Name" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} required />
        <input placeholder="Email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} required />
        <input placeholder="Phone" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} />
        <input placeholder="Budget" type="number" value={form.budget} onChange={e => setForm({ ...form, budget: e.target.value })} />
        <input placeholder="Location" value={form.location} onChange={e => setForm({ ...form, location: e.target.value })} />
        <button type="submit">Add Lead</button>
      </form>
      <hr />
      <h3>My Leads</h3>
      {leads.length === 0 ? (
        <p>No leads found.</p>
      ) : (
        leads.map(lead => (
          <div key={lead.id} className="lead">
            <strong>{lead.name}</strong> – {lead.email} – {lead.phone}<br />
            Budget: {lead.budget || 'N/A'} | Location: {lead.location || 'N/A'} | Status: {lead.status}
            <br />
            <a href={whatsappLink(lead)} target="_blank" rel="noopener noreferrer">WhatsApp</a>
          </div>
        ))
      )}
    </div>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<App />);