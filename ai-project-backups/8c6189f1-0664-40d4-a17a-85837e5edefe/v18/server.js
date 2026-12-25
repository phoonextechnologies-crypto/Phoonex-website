const express = require('express');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
require('dotenv').config();
const { createClient } = require('@supabase/supabase-js');

const app = express();

// Configure explicit production origin allowlist
const allowedOrigins = process.env.ALLOWED_ORIGINS ? process.env.ALLOWED_ORIGINS.split(',') : ['http://localhost:3000', 'http://localhost:5173'];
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
app.use(express.static('public'));

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

// Rate limiter for public lead intake and bot abuse mitigation
const leadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: { error: 'Too many lead submissions from this IP, please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// Middleware to verify Supabase JWT
async function verifyAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing or invalid authorization token' });
  }
  const token = authHeader.split(' ')[1];
  try {
    const { data: { user }, error } = await supabaseAdmin.auth.getUser(token);
    if (error || !user) throw error;
    
    // Fetch profile role
    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single();

    req.user = { ...user, ...profile };
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Unauthorized token verification failed' });
  }
}

// Role check middleware
function requireRole(roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Forbidden: Insufficient permissions' });
    }
    next();
  };
}

// Properties API
app.get('/api/properties', async (req, res) => {
  const { data, error } = await supabaseAdmin.from('properties').select('*');
  if (error) return res.status(400).json({ error: error.message });
  res.json(data);
});

app.post('/api/properties', verifyAuth, requireRole(['admin', 'manager']), async (req, res) => {
  const { title, location, price, bedrooms, size_sqft, status } = req.body;
  const { data, error } = await supabaseAdmin
    .from('properties')
    .insert([{ title, location, price, bedrooms, size_sqft, status }])
    .select();
  if (error) return res.status(400).json({ error: error.message });
  res.json(data[0]);
});

// Leads API
app.get('/api/leads', verifyAuth, async (req, res) => {
  let query = supabaseAdmin.from('leads').select('*');
  if (req.user.role === 'sales_agent') {
    query = query.eq('assigned_agent_id', req.user.id);
  }
  const { data, error } = await query;
  if (error) return res.status(400).json({ error: error.message });
  res.json(data);
});

app.post('/api/leads', leadLimiter, async (req, res) => {
  const { full_name, email, phone, budget, location, property_size, website } = req.body;
  
  // Honeypot check for bot abuse mitigation
  if (website) {
    return res.status(400).json({ error: 'Invalid submission.' });
  }

  if (!full_name || typeof full_name !== 'string' || full_name.trim() === '' ||
      !email || typeof email !== 'string' || !email.includes('@') ||
      !phone || typeof phone !== 'string' || phone.trim() === '') {
    return res.status(400).json({ error: 'Valid full name, email and phone are required.' });
  }
  
  // Assign lead to a default sales agent if available
  const { data: agents } = await supabaseAdmin
    .from('profiles')
    .select('id')
    .eq('role', 'sales_agent')
    .limit(1);

  const assigned_agent_id = agents && agents.length > 0 ? agents[0].id : null;

  const { data, error } = await supabaseAdmin
    .from('leads')
    .insert([{
      full_name: full_name.trim(),
      email: email.trim(),
      phone: phone.trim(),
      budget: budget ? Number(budget) : null,
      location: location ? String(location).trim() : null,
      property_size: property_size ? String(property_size).trim() : null,
      assigned_agent_id,
      status: 'new'
    }])
    .select();

  if (error) return res.status(400).json({ error: error.message });

  // Return matching real properties
  let propQuery = supabaseAdmin.from('properties').select('*');
  if (location) propQuery = propQuery.ilike('location', `%${location}%`);
  if (budget) propQuery = propQuery.lte('price', budget);
  const { data: matchedProps } = await propQuery.limit(3);

  res.json({
    lead: data[0],
    matched_properties: matchedProps || [],
    whatsapp_number: process.env.WHATSAPP_BUSINESS_NUMBER || '910000000000'
  });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`PHOONEX server running on port ${PORT}`);
});
