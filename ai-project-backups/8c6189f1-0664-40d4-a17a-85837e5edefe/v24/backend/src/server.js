require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { createClient } = require('@supabase/supabase-js');
const Joi = require('joi');
const jwt = require('jsonwebtoken');

const app = express();

const allowedOrigins = (process.env.ALLOWED_ORIGINS || 'http://localhost:3000').split(',');
app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true
}));

app.use(express.json());

// Initialise Supabase client with service role (server‑side only)
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { persistSession: false } }
);

// ---------- Validation Schema ----------
const leadSchema = Joi.object({
  name: Joi.string().min(2).max(100).required(),
  email: Joi.string().email().required(),
  phone: Joi.string().pattern(/^\+?[0-9]{7,15}$/).required(),
  budget: Joi.number().positive().required(),
  location: Joi.string().min(2).max(100).required(),
  status: Joi.string().valid('new', 'contacted', 'qualified', 'lost').default('new'),
  assigned_agent: Joi.string().uuid().allow(null)
});

// ---------- Auth Middleware ----------
async function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing Authorization header' });
  }
  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const { sub: userId } = decoded;
    const { data: profile, error } = await supabase
      .from('profiles')
      .select('id, email, role')
      .eq('id', userId)
      .single();
    if (error || !profile) {
      return res.status(403).json({ error: 'Profile not found or inaccessible' });
    }
    req.user = profile;
    next();
  } catch (err) {
    console.error('Auth error:', err);
    return res.status(401).json({ error: 'Invalid token' });
  }
}

// ---------- Helper: Role Check ----------
function requireRole(allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }
    next();
  };
}

// ---------- Routes ----------
app.get('/api/leads', authMiddleware, async (req, res) => {
  let query = supabase.from('leads').select('*');
  if (req.user.role === 'sales_agent') {
    query = query.eq('assigned_agent', req.user.id);
  }
  const { data, error } = await query;
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

app.post('/api/leads', authMiddleware, requireRole(['admin', 'manager', 'sales_agent']), async (req, res) => {
  const { error, value } = leadSchema.validate(req.body);
  if (error) return res.status(400).json({ error: error.details[0].message });

  if (req.user.role === 'sales_agent') {
    value.assigned_agent = req.user.id;
  }

  const { data, error: dbError } = await supabase.from('leads').insert([value]).select().single();
  if (dbError) return res.status(500).json({ error: dbError.message });
  res.status(201).json(data);
});

app.get('/api/leads/:id', authMiddleware, async (req, res) => {
  const leadId = req.params.id;
  const { data, error } = await supabase
    .from('leads')
    .select('*')
    .eq('id', leadId)
    .single();
  if (error) return res.status(404).json({ error: 'Lead not found' });

  if (req.user.role === 'sales_agent' && data.assigned_agent !== req.user.id) {
    return res.status(403).json({ error: 'Access denied' });
  }
  res.json(data);
});

app.put('/api/leads/:id', authMiddleware, requireRole(['admin', 'manager', 'sales_agent']), async (req, res) => {
  const leadId = req.params.id;
  const { error, value } = leadSchema.validate(req.body, { presence: 'optional' });
  if (error) return res.status(400).json({ error: error.details[0].message });

  const { data: existing, error: fetchErr } = await supabase.from('leads').select('assigned_agent').eq('id', leadId).single();
  if (fetchErr) return res.status(404).json({ error: 'Lead not found' });
  if (req.user.role === 'sales_agent' && existing.assigned_agent !== req.user.id) {
    return res.status(403).json({ error: 'Cannot modify leads not assigned to you' });
  }

  const { data, error: updateErr } = await supabase.from('leads').update(value).eq('id', leadId).select().single();
  if (updateErr) return res.status(500).json({ error: updateErr.message });
  res.json(data);
});

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server listening on port ${PORT}`));

module.exports = { leadSchema };
