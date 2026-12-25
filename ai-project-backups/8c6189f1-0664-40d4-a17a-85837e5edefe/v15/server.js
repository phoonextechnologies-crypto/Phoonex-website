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

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  console.error('Missing Supabase environment variables!');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceKey);

// Rate limiter for public lead intake / chatbot endpoint to prevent spam/abuse
const chatbotLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // Limit each IP to 10 requests per windowMs
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests from this IP, please try again after 15 minutes.' }
});

// Middleware to verify Supabase JWT and attach user profile
async function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader) return res.status(401).json({ error: 'Missing authorization header' });
  
  const token = authHeader.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Malformed authorization token' });

  const { data: { user }, error } = await supabase.auth.getUser(token);
  
  if (error || !user) return res.status(401).json({ error: 'Invalid or expired token' });

  const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).single();
  if (!profile) return res.status(403).json({ error: 'User profile not found' });

  req.user = profile;
  next();
}

// Public endpoint: AI Chatbot Lead Qualification & Property Matcher
app.post('/api/chatbot', chatbotLimiter, async (req, res) => {
  try {
    const { name, phone, email, budget, location, bedrooms } = req.body;
    
    // Strict validation
    if (!name || typeof name !== 'string' || name.trim() === '') {
      return res.status(400).json({ error: 'Valid name is required.' });
    }
    if (!phone || typeof phone !== 'string' || phone.trim() === '') {
      return res.status(400).json({ error: 'Valid phone number is required.' });
    }
    if (email && (typeof email !== 'string' || !email.includes('@'))) {
      return res.status(400).json({ error: 'Invalid email address format.' });
    }

    const sanitizedName = name.trim();
    const sanitizedPhone = phone.trim();
    const sanitizedEmail = email ? email.trim() : null;
    const sanitizedLocation = location ? String(location).trim() : null;
    const parsedBudget = budget ? Number(budget) : null;

    // Save qualified lead to Supabase using explicit allowlisted fields
    const { data: lead, error: leadError } = await supabase
      .from('leads')
      .insert([{
        name: sanitizedName,
        phone: sanitizedPhone,
        email: sanitizedEmail,
        budget: parsedBudget,
        location: sanitizedLocation,
        status: 'Qualified by AI'
      }])
      .select()
      .single();

    if (leadError) throw leadError;

    // Search matching properties
    let query = supabase.from('properties').select('*');
    if (sanitizedLocation) query = query.ilike('location', `%${sanitizedLocation}%`);
    if (parsedBudget && !isNaN(parsedBudget)) query = query.lte('budget', parsedBudget);

    const { data: properties } = await query;

    res.json({
      message: 'Lead qualified successfully and property matches fetched.',
      lead,
      matches: properties || []
    });
  } catch (err) {
    res.status(500).json({ error: 'An internal server error occurred.' });
  }
});

// Protected endpoint: Get Leads (Role-filtered)
app.get('/api/leads', requireAuth, async (req, res) => {
  try {
    let query = supabase.from('leads').select('*');
    if (req.user.role === 'Sales Agent') {
      query = query.eq('assigned_agent_id', req.user.id);
    }
    const { data, error } = await query;
    if (error) throw error;
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: 'An internal server error occurred.' });
  }
});

// Protected endpoint: Get Properties
app.get('/api/properties', requireAuth, async (req, res) => {
  try {
    const { data, error } = await supabase.from('properties').select('*');
    if (error) throw error;
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: 'An internal server error occurred.' });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`PHOONEX backend running on port ${PORT}`));
