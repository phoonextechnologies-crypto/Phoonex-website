const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');
const rateLimit = require('express-rate-limit');
require('dotenv').config();

const app = express();
app.use(express.json());

// Explicit production origin allowlist for CORS
const allowedOrigins = process.env.ALLOWED_ORIGINS 
  ? process.env.ALLOWED_ORIGINS.split(',') 
  : ['http://localhost:3000', 'http://localhost:5173'];

app.use(cors({
  origin: function (origin, callback) {
    if (!origin || allowedOrigins.indexOf(origin) !== -1) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true
}));

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

// Rate limiter for public lead intake / chatbot endpoint to prevent spam and bot abuse
const leadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // Limit each IP to 10 requests per windowMs
  message: { error: 'Too many requests from this IP, please try again after 15 minutes.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// Health Check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', customer: process.env.DEFAULT_CUSTOMER_NAME || 'Komal Verma', timestamp: new Date() });
});

// Get Properties (Public)
app.get('/api/properties', async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM properties WHERE status = \'Available\'');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// AI Chatbot Qualification & Lead Creation (with rate limiting and input validation)
app.post('/api/chatbot/qualify', leadLimiter, async (req, res) => {
  const { name, email, phone, budget, location, property_size } = req.body;
  if (!name || typeof name !== 'string' || name.trim() === '' ||
      !email || typeof email !== 'string' || !email.includes('@') ||
      !phone || typeof phone !== 'string') {
    return res.status(400).json({ error: 'Valid name, email, and phone are required.' });
  }

  try {
    // Insert lead into database
    const leadQuery = `
      INSERT INTO leads (name, email, phone, budget, location, property_size, status)
      VALUES ($1, $2, $3, $4, $5, $6, 'Qualified')
      RETURNING *
    `;
    const parsedBudget = budget ? parseFloat(budget) : 0;
    const parsedSize = property_size ? parseFloat(property_size) : 0;
    const leadValues = [name.trim(), email.trim(), phone.trim(), isNaN(parsedBudget) ? 0 : parsedBudget, location ? location.trim() : 'Any', isNaN(parsedSize) ? 0 : parsedSize];
    const newLead = await pool.query(leadQuery, leadValues);

    // Find matching properties
    let matchQuery = 'SELECT * FROM properties WHERE status = \'Available\'';
    let matchParams = [];
    if (location && typeof location === 'string') {
      matchQuery += ' AND location ILIKE $1';
      matchParams.push(`%${location.trim()}%`);
    }
    const matchingProperties = await pool.query(matchQuery, matchParams);

    res.json({
      message: 'Lead qualified successfully and property matches retrieved.',
      lead: newLead.rows[0],
      matches: matchingProperties.rows
    });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get Leads (Protected endpoint mockup - Note: Add proper authentication middleware in production)
app.get('/api/leads', async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM leads ORDER BY created_at DESC');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`PHOONEX Server running on port ${PORT}`);
});
