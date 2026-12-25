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

// JWT Authentication Middleware
async function authenticateUser(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing or malformed authorization header' });
  }

  const token = authHeader.split(' ')[1];
  const { data: { user }, error } = await supabase.auth.getUser(token);

  if (error || !user) return res.status(401).json({ error: 'Invalid or expired token' });

  const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single();
  req.user = { ...user, profile: profile || {} };
  next();
}

// AI Chatbot & Lead Collection Endpoint
app.post('/api/chat', async (req, res) => {
  const { full_name, email, phone, budget, location, requirement } = req.body;

  if (!full_name || !email || !phone || !budget || !location) {
    return res.status(400).json({ error: 'Missing required lead details' });
  }

  // Save qualified lead to Supabase
  const { data: lead, error: leadError } = await supabase
    .from('leads')
    .insert([{ full_name, email, phone, budget, location, requirement, status: 'New' }])
    .select()
    .single();

  if (leadError) return res.status(500).json({ error: leadError.message });

  // Query actual matching properties
  const { data: properties } = await supabase
    .from('properties')
    .ilike('location', `%${location}%`)
    .lte('price', budget);

  res.json({
    message: 'Lead captured successfully and verified against available property inventory.',
    lead,
    matched_properties: properties || []
  });
});

// Protected Leads Endpoint with RBAC
app.get('/api/leads', authenticateUser, async (req, res) => {
  const role = req.user.profile?.role;
  const id = req.user.id;

  let query = supabase.from('leads').select('*');
  if (role === 'Sales Agent') {
    query = query.eq('assigned_agent_id', id);
  }

  const { data, error } = await query;
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

// Properties Endpoint
app.get('/api/properties', async (req, res) => {
  const { data, error } = await supabase.from('properties').select('*');
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`PHOONEX Server running on port ${PORT}`));
