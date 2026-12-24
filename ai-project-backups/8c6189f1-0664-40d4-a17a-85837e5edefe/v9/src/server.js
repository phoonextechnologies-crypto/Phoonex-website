require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { verifyJwt } = require('./authMiddleware');
const leadsRouter = require('./routes/leads');

const app = express();
app.use(cors());
app.use(express.json());

// Public health check
app.get('/health', (req, res) => res.json({ status: 'ok' }));

// Protect all /api routes
app.use('/api', verifyJwt);
app.use('/api/leads', leadsRouter);

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log(`Server listening on port ${PORT}`));