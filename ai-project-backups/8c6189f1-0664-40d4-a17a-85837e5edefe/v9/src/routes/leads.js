const express = require('express');
const { body, validationResult } = require('express-validator');
const { createClient } = require('@supabase/supabase-js');
const router = express.Router();

// Supabase client using service‑role key (server side only)
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

// Helper to enforce role based logic
function authorize(allowedRoles) {
  return (req, res, next) => {
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }
    next();
  };
}

// CREATE lead – Admin & Manager only
router.post(
  '/',
  authorize(['admin', 'manager']),
  [
    body('name').isString().trim().notEmpty(),
    body('email').isEmail().normalizeEmail(),
    body('phone').isString().trim().notEmpty(),
    body('budget').optional().isNumeric(),
    body('location').optional().isString().trim(),
    body('assigned_agent').optional().isUUID()
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const { name, email, phone, budget, location, assigned_agent } = req.body;
    const { data, error } = await supabase.from('leads').insert([
      { name, email, phone, budget, location, assigned_agent }
    ]);
    if (error) return res.status(500).json({ error: error.message });
    res.status(201).json(data[0]);
  }
);

// READ all leads – Admin sees everything, Manager sees all, Agent sees own
router.get('/', async (req, res) => {
  let query = supabase.from('leads').select('*');
  if (req.user.role === 'sales_agent') {
    query = query.eq('assigned_agent', req.user.uid);
  }
  const { data, error } = await query;
  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

// UPDATE lead – Admin/Manager any, Agent only own
router.patch(
  '/:id',
  [
    body('status').optional().isString(),
    body('assigned_agent').optional().isUUID(),
    body('budget').optional().isNumeric(),
    body('location').optional().isString()
  ],
  async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    const { id } = req.params;
    const updates = req.body;

    // If sales_agent, ensure they own the lead
    if (req.user.role === 'sales_agent') {
      const { data: lead, error: fetchErr } = await supabase
        .from('leads')
        .select('assigned_agent')
        .eq('id', id)
        .single();
      if (fetchErr) return res.status(404).json({ error: 'Lead not found' });
      if (lead.assigned_agent !== req.user.uid) {
        return res.status(403).json({ error: 'Cannot modify leads not assigned to you' });
      }
    }

    const { data, error } = await supabase.from('leads').update(updates).eq('id', id);
    if (error) return res.status(500).json({ error: error.message });
    res.json(data[0]);
  }
);

module.exports = router;