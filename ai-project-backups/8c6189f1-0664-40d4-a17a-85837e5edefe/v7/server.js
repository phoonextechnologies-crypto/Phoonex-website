const express = require('express');
const cors = require('cors');
require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const supabase = createClient(supabaseUrl, supabaseKey);

// Middleware to verify Supabase JWT and Role
const authenticate = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) return res.status(401).json({ error: 'No token provided' });
  const token = authHeader.split(' ')[1];
  
  const { data: { user }, error } = await supabase.auth.getUser(token);
  if (error || !user) return res.status(401).json({ error: 'Invalid token' });
  
  const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single();
  if (!profile) return res.status(403).json({ error: 'User profile not found' });
  
  req.user = profile;
  next();
};

// Lead Creation API (Public for Chatbot)
app.post('/api/leads', async (req, res) => {
  const { name, email, phone, budget, location, size_sqft } = req.body;
  if (!name || !email || !phone) {
    return res.status(400).json({ error: 'Name, email, and phone are required' });
  }
  
  const { data, error } = await supabase
    .from('leads')
    .insert([{ name, email, phone, budget, location, size_sqft, status: 'New' }])
    .select();
    
  if (error) return res.status(500).json({ error: error.message });
  res.json({ success: true, lead: data[0] });
});

// Get Properties for Chatbot Matching
app.get('/api/properties', async (req, res) => {
  const { location, max_budget } = req.query;
  let query = supabase.from('properties').select('*');
  if (location) query = query.ilike('location', `%${location}%`);
  if (max_budget) query = query.lte('budget', max_budget);
  
  const { data, error } = await query;
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

// Get Leads (Role Protected)
app.get('/api/leads', authenticate, async (req, res) => {
  let query = supabase.from('leads').select('*');
  if (req.user.role === 'Sales Agent') {
    query = query.eq('assigned_agent', req.user.id);
  }
  const { data, error } = await query;
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`PHOONEX Server running on port ${PORT}`));
