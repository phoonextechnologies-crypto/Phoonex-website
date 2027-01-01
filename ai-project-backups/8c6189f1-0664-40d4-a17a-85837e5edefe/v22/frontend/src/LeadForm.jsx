import React, { useState } from 'react';

function LeadForm({ onSuccess }) {
  const [form, setForm] = useState({
    name: '', email: '', phone: '', budget: '', location: ''
  });
  const [status, setStatus] = useState({ loading: false, error: null, success: null });

  const handleChange = e => {
    const { name, value } = e.target;
    setForm(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async e => {
    e.preventDefault();
    setStatus({ loading: true, error: null, success: null });
    try {
      const resp = await fetch('/api/leads', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({ ...form, budget: Number(form.budget) })
      });
      if (!resp.ok) {
        const err = await resp.json();
        throw new Error(err.error || 'Submission failed');
      }
      const data = await resp.json();
      setStatus({ loading: false, error: null, success: 'Lead created successfully' });
      setForm({ name: '', email: '', phone: '', budget: '', location: '' });
      if (onSuccess) onSuccess(data);
    } catch (err) {
      setStatus({ loading: false, error: err.message, success: null });
    }
  };

  return (
    <form onSubmit={handleSubmit} style={{ marginBottom: '2rem' }}>
      <h2>Create New Lead</h2>
      <div>
        <label>Name: </label>
        <input name="name" value={form.name} onChange={handleChange} required />
      </div>
      <div>
        <label>Email: </label>
        <input type="email" name="email" value={form.email} onChange={handleChange} required />
      </div>
      <div>
        <label>Phone: </label>
        <input name="phone" value={form.phone} onChange={handleChange} required placeholder="+1234567890" />
      </div>
      <div>
        <label>Budget: </label>
        <input type="number" name="budget" value={form.budget} onChange={handleChange} required min="0" />
      </div>
      <div>
        <label>Location: </label>
        <input name="location" value={form.location} onChange={handleChange} required />
      </div>
      <button type="submit" disabled={status.loading}>Submit</button>
      {status.loading && <p>Submitting…</p>}
      {status.error && <p style={{ color: 'red' }}>{status.error}</p>}
      {status.success && <p style={{ color: 'green' }}>{status.success}</p>}
    </form>
  );
}

export default LeadForm;
