require('dotenv').config();
const express = require('express');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const { createClient } = require('@supabase/supabase-js');

const app = express();

// Explicit production origin allowlist for CORS
const allowedOrigins = process.env.ALLOWED_ORIGINS ? process.env.ALLOWED_ORIGINS.split(',') : ['http://localhost:3000'];
app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  }
}));

app.use(express.json());

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!supabaseUrl || !supabaseServiceKey) {
  console.error('Missing Supabase environment variables.');
  process.exit(1);
}
const supabase = createClient(supabaseUrl, supabaseServiceKey);

// Rate limiter for public lead intake endpoint to prevent abuse
const leadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // Limit each IP to 10 requests per window
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many lead submissions from this IP, please try again later.' }
});

// Auth middleware to verify JWT and attach user
const requireAuth = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader) return res.status(401).json({ error: 'Missing Authorization header' });
  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer') {
    return res.status(401).json({ error: 'Invalid authorization format. Use Bearer token.' });
  }
  const token = parts[1];
  
  const { data: { user }, error } = await supabase.auth.getUser(token);
  if (error || !user) return res.status(401).json({ error: 'Invalid or expired token' });

  const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single();
  req.user = { ...user, ...profile };
  next();
};

// Get Leads endpoint with role enforcement and authentication
app.get('/api/leads', requireAuth, async (req, res) => {
  let query = supabase.from('leads').select('*');
  if (req.user.role === 'sales_agent') {
    query = query.eq('assigned_agent_id', req.user.id);
  }
  const { data, error } = await query;
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

// Create Lead (Public for AI Chatbot submission / Lead form with rate limiting & strict validation & explicit allowlist)
app.post('/api/leads', leadLimiter, async (req, res) => {
  const { name, email, phone, budget, location, property_size } = req.body;
  
  if (!name || typeof name !== 'string' || name.trim() === '' || name.length > 100) {
    return res.status(400).json({ error: 'Valid name is required.' });
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!email || typeof email !== 'string' || !emailRegex.test(email.trim()) || email.length > 255) {
    return res.status(400).json({ error: 'Valid email is required.' });
  }
  const phoneRegex = /^[+]?[(]?[0-9]{3}[)]?[-\s.]?[0-9]{3}[-\s.]?[0-9]{4,6}$/;
  if (!phone || typeof phone !== 'string' || !phoneRegex.test(phone.trim()) || phone.length > 30) {
    return res.status(400).json({ error: 'Valid phone number is required.' });
  }

  // Explicit allowlisted insert fields to prevent over-posting
  const leadData = {
    name: name.trim(),
    email: email.trim(),
    phone: phone.trim(),
    budget: budget !== undefined && budget !== null ? Number(budget) : null,
    location: location ? String(location).trim().slice(0, 200) : null,
    property_size: property_size ? String(property_size).trim().slice(0, 100) : null,
    status: 'new'
  };

  const { data, error } = await supabase.from('leads').insert([leadData]).select();

  if (error) return res.status(500).json({ error: error.message });
  res.status(201).json(data[0]);
});

// Get Properties matching criteria
app.get('/api/properties', async (req, res) => {
  const { location, max_budget } = req.query;
  let query = supabase.from('properties').select('*').eq('status', 'available');
  
  if (location) query = query.ilike('location', `%${location}%`);
  if (max_budget) query = query.lte('price', max_budget);

  const { data, error } = await query;
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`PHOONEX Server running on port ${PORT}`));
