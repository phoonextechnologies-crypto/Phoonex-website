import React, { useEffect, useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import axios from 'axios';
import LeadForm from './components/LeadForm';

const supabase = createClient(
  process.env.REACT_APP_SUPABASE_URL,
  process.env.REACT_APP_SUPABASE_ANON_KEY
);

function App() {
  const [session, setSession] = useState(null);
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      setSession(session);
    });
    // Check existing session
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    return () => {
      authListener.subscription.unsubscribe();
    };
  }, []);

  const fetchLeads = async () => {
    if (!session) return;
    setLoading(true);
    try {
      const { data } = await axios.get('/api/leads', {
        headers: { Authorization: `Bearer ${session.access_token}` }
      });
      setLeads(data);
    } catch (e) {
      setError(e.response?.data?.error || 'Failed to load leads');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLeads();
  }, [session]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setSession(null);
    setLeads([]);
  };

  const handleLeadCreated = (newLead) => {
    setLeads((prev) => [...prev, newLead]);
  };

  if (!session) {
    return (
      <div className="container mx-auto p-4">
        <h2 className="text-2xl mb-4">PHOONEX Real Estate Dashboard</h2>
        <button
          className="bg-blue-600 text-white px-4 py-2 rounded"
          onClick={() => supabase.auth.signInWithPassword({ email: 'demo@example.com', password: 'demo123' })}
        >
          Demo Login (use your own credentials)
        </button>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-4">
      <header className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold">Lead Management</h1>
        <button onClick={handleLogout} className="bg-gray-500 text-white px-3 py-1 rounded">
          Logout
        </button>
      </header>

      <LeadForm token={session.access_token} onLeadCreated={handleLeadCreated} />

      {loading && <p>Loading leads…</p>}
      {error && <p className="text-red-600">{error}</p>}
      {!loading && leads.length === 0 && <p>No leads found.</p>}
      {!loading && leads.length > 0 && (
        <table className="min-w-full border mt-4">
          <thead>
            <tr className="bg-gray-200">
              <th className="p-2 border">Name</th>
              <th className="p-2 border">Email</th>
              <th className="p-2 border">Phone</th>
              <th className="p-2 border">Budget</th>
              <th className="p-2 border">Location</th>
              <th className="p-2 border">Status</th>
              <th className="p-2 border">WhatsApp</th>
            </tr>
          </thead>
          <tbody>
            {leads.map((lead) => (
              <tr key={lead.id}>
                <td className="p-2 border">{lead.name}</td>
                <td className="p-2 border">{lead.email}</td>
                <td className="p-2 border">{lead.phone}</td>
                <td className="p-2 border">{lead.budget}</td>
                <td className="p-2 border">{lead.location}</td>
                <td className="p-2 border">{lead.status}</td>
                <td className="p-2 border">
                  <a
                    href={`https://wa.me/${process.env.REACT_APP_WHATSAPP_BUSINESS_NUMBER.replace('+', '')}?text=Hello%20${encodeURIComponent(lead.name)}%2C%20I%20am%20following%20up%20on%20your%20interest%20in%20real%20estate.`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-green-600 underline"
                  >
                    Chat
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

export default App;