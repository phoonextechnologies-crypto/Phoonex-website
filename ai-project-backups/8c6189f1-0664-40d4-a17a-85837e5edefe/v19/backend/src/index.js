require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { createClient } = require('@supabase/supabase-js');
const { verifyJwt, getUserRole } = require('./authMiddleware');

const app = express();
app.use(cors());
app.use(express.json());

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

// Helper to map role strings to enum
const ROLE = {
  ADMIN: 'admin',
  MANAGER: 'manager',
  AGENT: 'sales_agent'
};

// CREATE lead
app.post('/api/leads', verifyJwt, async (req, res) => {
  const { role, uid } = req.user;
  const { name, email, phone, budget, location, status, assigned_agent } = req.body;

  // Basic validation
  if (!name || !email || !phone) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  // Sales agents can only assign leads to themselves
  if (role === ROLE.AGENT && assigned_agent && assigned_agent !== uid) {
    return res.status(403).json({ error: 'Agents cannot assign leads to others' });
  }

  const { data, error } = await supabase.from('leads').insert([
    {
      name,
      email,
      phone,
      budget,
      location,
      status: status || 'new',
      assigned_agent: assigned_agent || uid
    }
  ]).select();

  if (error) return res.status(500).json({ error: error.message });
  if (!data || data.length === 0) return res.status(500).json({ error: 'Failed to create lead' });
  res.status(201).json(data[0]);
});

// READ all leads (list)
app.get('/api/leads', verifyJwt, async (req, res) => {
  const { role, uid } = req.user;
  let query = supabase.from('leads').select('*');

  if (role === ROLE.AGENT) {
    query = query.eq('assigned_agent', uid);
  }

  const { data, error } = await query;
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

// READ single lead
app.get('/api/leads/:id', verifyJwt, async (req, res) => {
  const { role, uid } = req.user;
  const { id } = req.params;
  let query = supabase.from('leads').select('*').eq('id', id).maybeSingle();

  if (role === ROLE.AGENT) {
    query = query.eq('assigned_agent', uid);
  }

  const { data, error } = await query;
  if (error) return res.status(500).json({ error: error.message });
  if (!data) return res.status(404).json({ error: 'Lead not found or access denied' });
  res.json(data);
});

// UPDATE lead
app.put('/api/leads/:id', verifyJwt, async (req, res) => {
  const { role, uid } = req.user;
  const { id } = req.params;
  const updates = req.body;

  // Prevent agents from re‑assigning leads to others
  if (role === ROLE.AGENT && updates.assigned_agent && updates.assigned_agent !== uid) {
    return res.status(403).json({ error: 'Agents cannot change assignment' });
  }

  // Build query with RLS check
  let query = supabase.from('leads').update(updates).eq('id', id);
  if (role === ROLE.AGENT) {
    query = query.eq('assigned_agent', uid);
  }

  const { data, error } = await query.select('*').maybeSingle();
  if (error) return res.status(400).json({ error: error.message });
  if (!data) return res.status(404).json({ error: 'Lead not found or access denied' });
  res.json(data);
});

// DELETE lead (admin only)
app.delete('/api/leads/:id', verifyJwt, async (req, res) => {
  const { role } = req.user;
  if (role !== ROLE.ADMIN) {
    return res.status(403).json({ error: 'Only admins can delete leads' });
  }
  const { id } = req.params;
  const { error } = await supabase.from('leads').delete().eq('id', id);
  if (error) return res.status(400).json({ error: error.message });
  res.status(204).send();
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log(`Backend listening on port ${PORT}`));
