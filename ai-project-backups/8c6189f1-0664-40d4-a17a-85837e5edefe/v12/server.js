const express = require('express');
const cors = require('cors');
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY environment variables.');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey);

// Auth middleware verifying JWT and fetching user role
async function verifyAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader) return res.status(401).json({ error: 'No token provided' });
  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer') {
    return res.status(401).json({ error: 'Malformed authorization header' });
  }
  const token = parts[1];
  
  const { data: { user }, error } = await supabase.auth.getUser(token);
  if (error || !user) return res.status(401).json({ error: 'Invalid token' });

  const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single();
  req.user = { ...user, ...(profile || {}) };
  next();
}

// Chatbot lead qualification & property matching endpoint
app.post('/api/chatbot', async (req, res) => {
  const { name, email, phone, budget, location } = req.body;
  if (!name || !email || !phone) {
    return res.status(400).json({ error: 'Missing required contact details' });
  }

  // Save lead to Supabase
  const { data: lead, error: leadError } = await supabase
    .from('leads')
    .insert([{ name, email, phone, budget, location, status: 'qualified' }])
    .select()
    .single();

  if (leadError) return res.status(500).json({ error: leadError.message });

  // Query matching properties
  let query = supabase.from('properties').select('*');
  if (location) query = query.ilike('location', `%${location}%`);
  if (budget) query = query.lte('budget', budget);
  
  const { data: properties } = await query;

  res.json({
    message: 'Lead captured successfully',
    lead,
    matches: properties || []
  });
});

// Get leads based on role permissions
app.get('/api/leads', verifyAuth, async (req, res) => {
  let query = supabase.from('leads').select('*');
  if (req.user.role === 'sales_agent') {
    query = query.eq('assigned_agent_id', req.user.id);
  }
  const { data, error } = await query;
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`PHOONEX Server running on port ${PORT}`));
