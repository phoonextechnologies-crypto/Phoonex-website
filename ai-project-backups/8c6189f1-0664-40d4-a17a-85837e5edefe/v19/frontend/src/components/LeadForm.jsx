import React, { useState } from 'react';
import axios from 'axios';

function LeadForm({ token, onLeadCreated }) {
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    budget: '',
    location: ''
  });
  const [status, setStatus] = useState('idle'); // idle | loading | success | error
  const [errorMsg, setErrorMsg] = useState('');

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatus('loading');
    setErrorMsg('');
    try {
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const { data } = await axios.post(
        '/api/leads',
        form,
        { headers }
      );
      if (onLeadCreated) {
        onLeadCreated(data);
      }
      setForm({ name: '', email: '', phone: '', budget: '', location: '' });
      setStatus('success');
    } catch (err) {
      setErrorMsg(err.response?.data?.error || 'Failed to create lead');
      setStatus('error');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 max-w-md">
      <h2 className="text-xl font-semibold">Add New Lead</h2>
      <input
        name="name"
        placeholder="Full Name"
        value={form.name}
        onChange={handleChange}
        required
        className="border p-2 rounded"
      />
      <input
        name="email"
        type="email"
        placeholder="Email"
        value={form.email}
        onChange={handleChange}
        required
        className="border p-2 rounded"
      />
      <input
        name="phone"
        placeholder="Phone"
        value={form.phone}
        onChange={handleChange}
        required
        className="border p-2 rounded"
      />
      <input
        name="budget"
        type="number"
        placeholder="Budget (USD)"
        value={form.budget}
        onChange={handleChange}
        className="border p-2 rounded"
      />
      <input
        name="location"
        placeholder="Preferred Location"
        value={form.location}
        onChange={handleChange}
        className="border p-2 rounded"
      />
      <button
        type="submit"
        disabled={status === 'loading'}
        className="bg-blue-600 text-white px-4 py-2 rounded"
      >
        {status === 'loading' ? 'Saving…' : 'Save Lead'}
      </button>
      {status === 'error' && <p className="text-red-600">{errorMsg}</p>}
      {status === 'success' && <p className="text-green-600">Lead saved!</p>}
    </form>
  );
}


export default LeadForm;