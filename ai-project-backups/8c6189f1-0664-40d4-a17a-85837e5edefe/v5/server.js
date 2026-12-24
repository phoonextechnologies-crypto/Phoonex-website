const express = require('express');
const path = require('path');
const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

let leads = [
  { id: 1, name: 'Rahul Sharma', email: 'rahul@example.com', phone: '9876543210', budget: '50-75 Lakhs', location: 'Downtown', status: 'New', agent: 'Agent Smith' },
  { id: 2, name: 'Priya Patel', email: 'priya@example.com', phone: '9123456789', budget: '1-1.5 Cr', location: 'Suburbs', status: 'Contacted', agent: 'Agent Johnson' }
];

app.get('/api/leads', (req, res) => {
  res.json(leads);
});

app.post('/api/leads', (req, res) => {
  const newLead = { id: leads.length + 1, ...req.body, status: 'New' };
  leads.push(newLead);
  res.status(201).json(newLead);
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});