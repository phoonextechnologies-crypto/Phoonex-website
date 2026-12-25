const express = require('express');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const app = express();

const allowedOrigins = process.env.ALLOWED_ORIGINS ? process.env.ALLOWED_ORIGINS.split(',') : ['http://localhost:3000'];
app.use(cors({
  origin: function (origin, callback) {
    if (!origin || allowedOrigins.indexOf(origin) !== -1) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  }
}));

app.use(express.json());

const leadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { error: 'Too many lead submissions from this IP, please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
});

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in environment variables.');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey);

async function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader) return res.status(401).json({ error: 'Missing authorization header' });
  
  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer') {
    return res.status(401).json({ error: 'Invalid authorization header format. Expected: Bearer <token>' });
  }

  const token = parts[1];
  const { data: { user }, error } = await supabase.auth.getUser(token);
  if (error || !user) return res.status(401).json({ error: 'Invalid or expired token' });
  
  const { data: profile, error: profileError } = await supabase.from('profiles').select('*').eq('id', user.id).single();
  if (profileError || !profile) return res.status(403).json({ error: 'User profile not found' });

  req.user = profile;
  next();
}

app.get('/api/properties', async (req, res) => {
  const { data, error } = await supabase.from('properties').select('*');
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

app.get('/api/leads', requireAuth, async (req, res) => {
  let query = supabase.from('leads').select('*');
  if (req.user.role === 'Sales Agent') {
    query = query.eq('assigned_agent_id', req.user.id);
  }
  const { data, error } = await query;
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

app.post('/api/leads', leadLimiter, async (req, res) => {
  const { name, email, phone, budget, location, property_size } = req.body;
  
  if (!name || typeof name !== 'string' || name.trim() === '' || name.length > 100) {
    return res.status(400).json({ error: 'Valid name is required (max 100 characters)' });
  }
  
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!email || typeof email !== 'string' || !emailRegex.test(email) || email.length > 255) {
    return res.status(400).json({ error: 'Valid email address is required' });
  }
  
  const phoneRegex = /^[+]?[0-9\s\-\(\)]{7,20}$/;
  if (!phone || typeof phone !== 'string' || !phoneRegex.test(phone)) {
    return res.status(400).json({ error: 'Valid phone number is required' });
  }

  const sanitizedBudget = budget ? parseFloat(budget) : null;
  const sanitizedLocation = location && typeof location === 'string' ? location.trim().substring(0, 150) : null;
  const sanitizedPropertySize = property_size && typeof property_size === 'string' ? property_size.trim().substring(0, 50) : null;

  const { data, error } = await supabase.from('leads').insert([
    {
      name: name.trim(),
      email: email.trim().toLowerCase(),
      phone: phone.trim(),
      budget: isNaN(sanitizedBudget) ? null : sanitizedBudget,
      location: sanitizedLocation,
      property_size: sanitizedPropertySize,
      status: 'New'
    }
  ]).select();

  if (error) return res.status(500).json({ error: 'Failed to save lead information' });
  res.status(201).json({ message: 'Lead captured successfully', lead: data ? data[0] : null });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`PHOONEX Server running on port ${PORT}`);
});
