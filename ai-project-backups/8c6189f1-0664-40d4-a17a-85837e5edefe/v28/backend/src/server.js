require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { createClient } = require('@supabase/supabase-js');
const { leadSchema, leadUpdateSchema } = require('./leadSchema');
const { createAiProvider } = require('./aiProvider');

function createApp({ authClient, createUserClient, aiProvider = createAiProvider() }) {
  if (!authClient || typeof createUserClient !== 'function') throw new Error('Auth client and user-scoped database client factory are required');
  const app = express();
  const allowedOrigins = (process.env.ALLOWED_ORIGINS || 'http://localhost:3000').split(',').map(v => v.trim()).filter(Boolean);
  app.use(cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
      return callback(new Error('Origin is not allowed'));
    },
    credentials: true
  }));
  app.use(express.json({ limit: '32kb' }));

  async function authMiddleware(req, res, next) {
    const match = /^Bearer\s+(.+)$/i.exec(req.headers.authorization || '');
    if (!match) return res.status(401).json({ error: 'A valid bearer token is required' });
    try {
      const accessToken = match[1];
      const { data, error } = await authClient.auth.getUser(accessToken);
      if (error || !data?.user) return res.status(401).json({ error: 'Invalid or expired session' });

      // Caller token is attached to every database request: RLS is enforced end-to-end.
      const userDb = createUserClient(accessToken);
      const { data: profile, error: profileError } = await userDb.from('profiles')
        .select('id,email,role').eq('id', data.user.id).single();
      if (profileError || !profile || !['admin', 'manager', 'sales_agent'].includes(profile.role)) {
        return res.status(403).json({ error: 'An authorized staff profile is required' });
      }
      req.user = profile;
      req.db = userDb;
      return next();
    } catch (error) {
      console.error('Authentication lookup failed:', error.message);
      return res.status(503).json({ error: 'Authentication service temporarily unavailable' });
    }
  }

  const requireRole = roles => (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) return res.status(403).json({ error: 'Insufficient permissions' });
    return next();
  };

  async function validateAssignee(db, agentId) {
    if (agentId == null) return true;
    const { data, error } = await db.from('profiles').select('id,role').eq('id', agentId).single();
    return !error && data?.role === 'sales_agent';
  }

  app.get('/api/profile', authMiddleware, (req, res) => res.json(req.user));

  app.get('/api/agents', authMiddleware, requireRole(['admin', 'manager']), async (req, res) => {
    try {
      const { data, error } = await req.db.from('profiles')
        .select('id,email,role').eq('role', 'sales_agent');
      if (error) return res.status(500).json({ error: 'Unable to load sales agents' });
      return res.json(data || []);
    } catch (error) {
      console.error('Agent list failed:', error.message);
      return res.status(500).json({ error: 'Unable to load sales agents' });
    }
  });

  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));

  const chatRate = new Map();
  app.post('/api/public/chat', async (req, res) => {
    const ip = String(req.socket.remoteAddress || 'unknown');
    const now = Date.now();
    const recent = (chatRate.get(ip) || []).filter(time => now - time < 60000);
    if (recent.length >= 10) return res.status(429).json({ error: 'Too many messages. Please wait a minute.' });
    recent.push(now); chatRate.set(ip, recent);
    const messages = req.body?.messages;
    if (!Array.isArray(messages) || messages.length < 1 || messages.length > 8 ||
        messages.some(item => !item || !['user','assistant'].includes(item.role) ||
          typeof item.content !== 'string' || !item.content.trim() || item.content.length > 1200) ||
        messages[messages.length - 1]?.role !== 'user') {
      return res.status(400).json({ error: 'Invalid conversation. Send 1–8 user/assistant messages; latest must be from visitor.' });
    }
    try {
      return res.json({ reply: await aiProvider.reply(messages) });
    } catch (error) {
      if (error.code === 'AI_NOT_CONFIGURED') return res.status(503).json({ error: 'The property assistant is not configured yet. Please request a callback.' });
      console.error('Public AI chat failed:', error.code || 'provider_error');
      return res.status(502).json({ error: 'The assistant is temporarily unavailable. Please try again later.' });
    }
  });
  app.get('/api/public/chat-status', (_req, res) => res.json({ available: Boolean(aiProvider.configured) }));


  app.get('/api/leads', authMiddleware, async (req, res) => {
    try {
      let query = req.db.from('leads').select('*');
      if (req.user.role === 'sales_agent') query = query.eq('assigned_agent', req.user.id);
      const { data, error } = await query;
      if (error) return res.status(500).json({ error: 'Unable to load leads' });
      return res.json(data || []);
    } catch (error) {
      console.error('Lead list failed:', error.message);
      return res.status(500).json({ error: 'Unable to load leads' });
    }
  });

  app.post('/api/leads', authMiddleware, requireRole(['admin', 'manager', 'sales_agent']), async (req, res) => {
    const { error, value } = leadSchema.validate(req.body, { abortEarly: false });
    if (error) return res.status(400).json({ error: 'Invalid lead data', details: error.details.map(x => x.message) });
    if (req.user.role === 'sales_agent') value.assigned_agent = req.user.id;
    else if (value.assigned_agent && !(await validateAssignee(req.db, value.assigned_agent))) {
      return res.status(400).json({ error: 'assigned_agent must reference an existing sales agent' });
    }
    try {
      const { data, error: dbError } = await req.db.from('leads').insert([value]).select().single();
      if (dbError) return res.status(500).json({ error: 'Unable to create lead' });
      return res.status(201).json(data);
    } catch (error) {
      console.error('Lead creation failed:', error.message);
      return res.status(500).json({ error: 'Unable to create lead' });
    }
  });

  app.get('/api/leads/:id', authMiddleware, async (req, res) => {
    try {
      const { data, error } = await req.db.from('leads').select('*').eq('id', req.params.id).single();
      if (error || !data) return res.status(404).json({ error: 'Lead not found' });
      if (req.user.role === 'sales_agent' && data.assigned_agent !== req.user.id) return res.status(403).json({ error: 'Access denied' });
      return res.json(data);
    } catch (error) {
      console.error('Lead lookup failed:', error.message);
      return res.status(500).json({ error: 'Unable to load lead' });
    }
  });

  app.put('/api/leads/:id', authMiddleware, requireRole(['admin', 'manager', 'sales_agent']), async (req, res) => {
    const { error, value } = leadUpdateSchema.validate(req.body, { abortEarly: false });
    if (error) return res.status(400).json({ error: 'Invalid lead update', details: error.details.map(x => x.message) });
    if (req.user.role === 'sales_agent' && Object.prototype.hasOwnProperty.call(value, 'assigned_agent')) {
      return res.status(403).json({ error: 'Sales agents cannot change lead ownership' });
    }
    try {
      const { data: existing, error: fetchError } = await req.db.from('leads').select('id,assigned_agent').eq('id', req.params.id).single();
      if (fetchError || !existing) return res.status(404).json({ error: 'Lead not found' });
      if (req.user.role === 'sales_agent' && existing.assigned_agent !== req.user.id) return res.status(403).json({ error: 'Cannot modify a lead assigned to another agent' });
      if (Object.prototype.hasOwnProperty.call(value, 'assigned_agent') && value.assigned_agent !== null && !(await validateAssignee(req.db, value.assigned_agent))) {
        return res.status(400).json({ error: 'assigned_agent must reference an existing sales agent' });
      }
      const { data, error: updateError } = await req.db.from('leads').update(value).eq('id', req.params.id).select().single();
      if (updateError) return res.status(500).json({ error: 'Unable to update lead' });
      return res.json(data);
    } catch (error) {
      console.error('Lead update failed:', error.message);
      return res.status(500).json({ error: 'Unable to update lead' });
    }
  });
  return app;
}

function createProductionApp() {
  const url = process.env.SUPABASE_URL;
  const anonKey = process.env.SUPABASE_ANON_KEY;
  if (!url || !anonKey) throw new Error('SUPABASE_URL and SUPABASE_ANON_KEY are required');
  const authClient = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const createUserClient = accessToken => createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: 'Bearer ' + accessToken } }
  });
  return createApp({ authClient, createUserClient });
}

if (require.main === module) {
  const app = createProductionApp();
  const port = Number(process.env.PORT || 3000);
  app.listen(port, () => console.log('Server listening on port ' + port));
}
module.exports = { createApp, createProductionApp };