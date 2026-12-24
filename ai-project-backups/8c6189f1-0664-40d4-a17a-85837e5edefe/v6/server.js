const express = require('express');
const cors = require('cors');
require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const supabase = createClient(supabaseUrl, supabaseServiceKey);

// Middleware to verify Supabase JWT and attach user profile
async function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader) return res.status(401).json({ error: 'No authorization header' });
  
  const token = authHeader.split(' ')[1];
  const { data: { user }, error } = await supabase.auth.getUser(token);
  
  if (error || !user) return res.status(401).json({ error: 'Invalid token' });
  
  const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single();
  req.user = { ...user, profile };
  next();
}

// API: Get Leads based on Role
app.get('/api/leads', requireAuth, async (req, res) => {
  const { role, id } = req.user.profile;
  let query = supabase.from('leads').select('*');
  
  if (role === 'Sales Agent') {
    query = query.eq('assigned_agent_id', id);
  }
  
  const { data, error } = await query;
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

// API: Create Lead (Chatbot submission)
app.post('/api/leads', async (req, res) => {
  const { full_name, email, phone, budget, location } = req.body;
  if (!full_name || !email || !phone) {
    return res.status(400).json({ error: 'Missing required contact details' });
  }
  
  const { data, error } = await supabase
    .from('leads')
    .insert([{ full_name, email, phone, budget, location, status: 'New' }])
    .select();
    
  if (error) return res.status(500).json({ error: error.message });
  res.status(201).json({ message: 'Lead captured successfully', lead: data[0] });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`PHOONEX Server running on port ${PORT}`));