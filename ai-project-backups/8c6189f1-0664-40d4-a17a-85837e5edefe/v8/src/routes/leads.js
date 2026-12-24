const express = require('express');
const router = express.Router();
const { createClient } = require('@supabase/supabase-js');
const auth = require('../authMiddleware');

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

// Helper validation
function validateLead(body) {
  const { name, email, phone } = body;
  if (!name || !email || !phone) {
    return 'Name, email and phone are required.';
  }
  // Very basic email/phone checks – extend as needed
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return 'Invalid email format.';
  }
  if (!/^[0-9]{7,15}$/.test(phone.replace(/\D/g, ''))) {
    return 'Invalid phone number.';
  }
  return null;
}

// GET /api/leads – list leads visible to the caller
router.get('/', auth, async (req, res) => {
  const { data, error } = await supabase
    .from('leads')
    .select('*'); // RLS will filter rows
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

// POST /api/leads – create a new lead (admin/manager only)
router.post('/', auth, async (req, res) => {
  if (!['admin', 'manager'].includes(req.user.role)) {
    return res.status(403).json({ error: 'Insufficient permissions' });
  }
  const validationError = validateLead(req.body);
  if (validationError) return res.status(400).json({ error: validationError });

  const lead = {
    name: req.body.name,
    email: req.body.email,
    phone: req.body.phone,
    budget: req.body.budget || null,
    location: req.body.location || null,
    status: 'new',
    assigned_agent: req.body.assigned_agent || null
  };

  const { data, error } = await supabase.from('leads').insert([lead]);
  if (error) return res.status(500).json({ error: error.message });
  res.status(201).json(data[0]);
});

// PUT /api/leads/:id – update a lead (allowed per RLS)
router.put('/:id', auth, async (req, res) => {
  const { id } = req.params;
  const updates = {};
  const allowedFields = ['budget', 'location', 'status', 'assigned_agent'];
  allowedFields.forEach(f => {
    if (req.body[f] !== undefined) updates[f] = req.body[f];
  });
  if (Object.keys(updates).length === 0) {
    return res.status(400).json({ error: 'No updatable fields provided' });
  }
  const { data, error } = await supabase
    .from('leads')
    .update(updates)
    .eq('id', id);
  if (error) return res.status(500).json({ error: error.message });
  res.json(data[0]);
});

module.exports = router;