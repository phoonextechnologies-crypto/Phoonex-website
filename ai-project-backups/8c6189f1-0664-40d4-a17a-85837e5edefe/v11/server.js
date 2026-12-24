require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { createClient } = require('@supabase/supabase-js');
const jwt = require('jsonwebtoken');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY environment variables.');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey);

// JWT Authentication Middleware
async function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Access token required' });

  try {
    const { data: { user }, error } = await supabase.auth.getUser(token);
    if (error || !user) return res.status(403).json({ error: 'Invalid or expired token' });
    
    const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single();
    req.user = { ...user, profile: profile || {} };
    next();
  } catch (err) {
    return res.status(403).json({ error: 'Authentication failed' });
  }
}

// Lead Creation API (used by Chatbot)
app.post('/api/leads', async (req, res) => {
  try {
    const { name, email, phone, budget, location } = req.body;
    if (!name || !phone) {
      return res.status(400).json({ error: 'Name and phone are required' });
    }

    const { data, error } = await supabase
      .from('leads')
      .insert([{ name, email, phone, budget: budget ? parseFloat(budget) : null, location, status: 'new' }])
      .select();

    if (error) throw error;
    res.status(201).json({ success: true, lead: data[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get Leads API (Role-secured)
app.get('/api/leads', authenticateToken, async (req, res) => {
  try {
    let query = supabase.from('leads').select('*');
    if (req.user.profile && req.user.profile.role === 'sales_agent') {
      query = query.eq('assigned_agent_id', req.user.id);
    }
    const { data, error } = await query;
    if (error) throw error;
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Properties API
app.get('/api/properties', async (req, res, next) => {
  try {
    const { data, error } = await supabase.from('properties').select('*').eq('status', 'available');
    if (error) throw error;
    res.json(data);
  } catch (err) {
    next(err);
  }
});

// Global error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Internal Server Error' });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`PHOONEX backend running on port ${PORT}`);
});
