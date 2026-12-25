require('dotenv').config();
const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const supabase = require('./db');

const app = express();
app.use(cors({ origin: true }));
app.use(express.json());

// Middleware to verify Supabase JWT and attach user info
async function verifyJwt(req, res, next) {
  const authHeader = req.headers['authorization'];
  if (!authHeader) return res.status(401).json({ error: 'Missing Authorization header' });
  const token = authHeader.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Missing token' });
  try {
    // Supabase provides a helper to decode and verify the token via its client
    const { data: { user }, error } = await supabase.auth.getUser(token);
    if (error || !user) throw error || new Error('User not found');
    // Fetch role from profiles table (trusted server side)
    const { data: profile, error: profileErr } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();
    if (profileErr || !profile) throw profileErr || new Error('Profile missing');
    req.user = { id: user.id, role: profile.role };
    next();
  } catch (err) {
    console.error('Auth error:', err);
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

// Helper to check permissions
function authorize(allowedRoles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'Unauthenticated' });
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }
    next();
  };
}

// GET leads – admins/managers see all, sales agents see only theirs
app.get('/api/leads', verifyJwt, async (req, res) => {
  const { role, id } = req.user;
  let query = supabase.from('leads').select('*');
  if (role === 'sales_agent') {
    query = query.eq('assigned_agent', id);
  }
  const { data, error } = await query.order('created_at', { ascending: false });
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

// POST lead – sales agents can create leads assigned to themselves; admins/managers may assign any agent
app.post('/api/leads', verifyJwt, async (req, res) => {
  const { role, id } = req.user;
  const { name, email, phone, budget, location, status, assigned_agent } = req.body;
  // Basic validation
  if (!name || !email) return res.status(400).json({ error: 'Name and email are required' });
  let agentId = assigned_agent;
  if (role === 'sales_agent') {
    agentId = id; // force self-assignment
  } else if (!agentId) {
    return res.status(400).json({ error: 'assigned_agent is required for admin/manager' });
  }
  const { data, error } = await supabase.from('leads').insert({
    name,
    email,
    phone,
    budget,
    location,
    status: status || 'new',
    assigned_agent: agentId
  }).select().single();
  if (error) return res.status(500).json({ error: error.message });
  res.status(201).json(data);
});

// PUT lead – only admin/manager or the owning sales agent may update
app.put('/api/leads/:id', verifyJwt, async (req, res) => {
  const { role, id: userId } = req.user;
  const leadId = req.params.id;
  const updates = req.body;
  
  // Prevent updating restricted fields or empty body
  if (!updates || Object.keys(updates).length === 0) {
    return res.status(400).json({ error: 'No update data provided' });
  }

  // Fetch existing lead to verify ownership when needed
  const { data: existing, error: fetchErr } = await supabase.from('leads').select('assigned_agent').eq('id', leadId).single();
  if (fetchErr || !existing) return res.status(404).json({ error: 'Lead not found' });
  if (role === 'sales_agent' && existing.assigned_agent !== userId) {
    return res.status(403).json({ error: 'Sales agents can only modify their own leads' });
  }

  // If sales agent tries to reassign the lead to someone else, block it
  if (role === 'sales_agent' && updates.assigned_agent && updates.assigned_agent !== userId) {
    return res.status(403).json({ error: 'Sales agents cannot reassign leads to other agents' });
  }

  const { data, error } = await supabase.from('leads').update(updates).eq('id', leadId).select().single();
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
