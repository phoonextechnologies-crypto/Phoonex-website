const express = require('express');
const cors = require('cors');
require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');
const jwt = require('jsonwebtoken');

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

const authenticateJWT = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) return res.status(401).json({ error: 'No token provided' });
  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer') {
    return res.status(401).json({ error: 'Malformed authorization token' });
  }
  const token = parts[1];
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const { data: profile } = await supabase.from('profiles').select('*').eq('id', decoded.sub).single();
    if (!profile) return res.status(403).json({ error: 'User profile not found' });
    req.user = profile;
    next();
  } catch (err) {
    return res.status(403).json({ error: 'Invalid token' });
  }
};

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', brand: 'PHOONEX Technologies', timestamp: new Date() });
});

app.get('/api/leads', authenticateJWT, async (req, res) => {
  let query = supabase.from('leads').select('*');
  if (req.user.role === 'sales_agent') {
    query = query.eq('assigned_agent', req.user.id);
  }
  const { data, error } = await query;
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

app.post('/api/leads', async (req, res) => {
  const { name, email, phone, budget, location } = req.body;
  if (!name || !email || !phone) {
    return res.status(400).json({ error: 'Name, email, and phone are required' });
  }
  const { data, error } = await supabase.from('leads').insert([
    { name, email, phone, budget: budget || null, location: location || null, status: 'new' }
  ]).select();
  if (error) return res.status(500).json({ error: error.message });
  res.status(201).json(data[0]);
});

app.get('/api/properties/match', async (req, res) => {
  const { location, budget } = req.query;
  let query = supabase.from('properties').select('*');
  if (location) query = query.ilike('location', `%${location}%`);
  if (budget) {
    const parsedBudget = parseFloat(budget);
    if (isNaN(parsedBudget)) {
      return res.status(400).json({ error: 'Invalid budget parameter' });
    }
    query = query.lte('price', parsedBudget);
  }
  const { data, error } = await query;
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`PHOONEX Backend running on port ${PORT}`);
});
