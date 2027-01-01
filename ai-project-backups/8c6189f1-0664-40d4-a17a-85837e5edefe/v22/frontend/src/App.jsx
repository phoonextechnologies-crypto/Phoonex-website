import React, { useState, useEffect } from 'react';
import LeadForm from './LeadForm';

function App() {
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const fetchLeads = async () => {
    setLoading(true);
    try {
      const resp = await fetch('/api/leads', {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      });
      if (!resp.ok) throw new Error('Failed to load leads');
      const data = await resp.json();
      setLeads(data);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (token) fetchLeads();
  }, []);

  const rawWhatsapp = typeof process !== 'undefined' && process.env && process.env.REACT_APP_WHATSAPP_NUMBER ? process.env.REACT_APP_WHATSAPP_NUMBER : '';
  const whatsappNumber = rawWhatsapp.replace ? rawWhatsapp.replace('+', '') : rawWhatsapp;

  return (
    <div style={{ maxWidth: '800px', margin: '0 auto', padding: '1rem' }}>
      <h1>PHOONEX Real Estate Leads</h1>
      <LeadForm onSuccess={fetchLeads} />
      {loading && <p>Loading leads…</p>}
      {error && <p style={{ color: 'red' }}>{error}</p>}
      {!loading && !error && (
        <table border="1" cellPadding="8" style={{ width: '100%', marginTop: '1rem' }}>
          <thead>
            <tr>
              <th>Name</th><th>Email</th><th>Phone</th><th>Budget</th><th>Location</th><th>Status</th>
            </tr>
          </thead>
          <tbody>
            {leads.length === 0 ? (
              <tr><td colSpan="6" style={{ textAlign: 'center' }}>No leads available.</td></tr>
            ) : (
              leads.map(l => (
                <tr key={l.id}>
                  <td>{l.name}</td>
                  <td>{l.email}</td>
                  <td>{l.phone}</td>
                  <td>{l.budget}</td>
                  <td>{l.location}</td>
                  <td>{l.status}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      )}
      {whatsappNumber && (
        <p style={{ marginTop: '2rem' }}>
          <a href={`https://wa.me/${whatsappNumber}?text=I%20am%20interested%20in%20real%20estate%20offers`}
             target="_blank" rel="noopener noreferrer">
            Contact us on WhatsApp
          </a>
        </p>
      )}
    </div>
  );
}

App.displayName = 'App';
export default App;
