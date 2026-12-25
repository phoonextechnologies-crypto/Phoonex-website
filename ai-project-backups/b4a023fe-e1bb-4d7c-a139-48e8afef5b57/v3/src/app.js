const express = require('express');
const cors = require('cors');
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const app = express();

const allowedOrigins = process.env.ALLOWED_ORIGINS 
    ? process.env.ALLOWED_ORIGINS.split(',') 
    : ['http://localhost:3000', 'https://babybites.example.com'];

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

const supabaseUrl = process.env.SUPABASE_URL || 'https://placeholder.supabase.co';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || 'placeholder-service-key';
const supabase = createClient(supabaseUrl, supabaseServiceKey);

const VALID_ROLES = ['admin', 'manager', 'sales_agent'];

// JWT Authentication and Role Verification Middleware
async function requireAuth(req, res, next) {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Missing or invalid authorization token' });
    }
    const token = authHeader.split(' ')[1];
    try {
        const { data: { user }, error } = await supabase.auth.getUser(token);
        if (error || !user) {
            return res.status(401).json({ error: 'Invalid or expired token' });
        }

        // Trusted server-side role lookup
        const { data: profile, error: profileError } = await supabase
            .from('profiles')
            .select('id, full_name, email, role')
            .eq('id', user.id)
            .single();

        if (profileError || !profile || !profile.role) {
            return res.status(403).json({ error: 'User profile or role not found' });
        }

        if (!VALID_ROLES.includes(profile.role)) {
            return res.status(403).json({ error: 'Access denied: unknown or unauthorized user role' });
        }

        req.user = profile;
        next();
    } catch (err) {
        return res.status(500).json({ error: 'Internal authentication error' });
    }
}

function requireRole(roles) {
    return (req, res, next) => {
        if (!req.user || !VALID_ROLES.includes(req.user.role) || !roles.includes(req.user.role)) {
            return res.status(403).json({ error: 'Access denied: insufficient permissions' });
        }
        next();
    };
}

// API Routes
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', service: 'BabyBites PHOONEX Backend', timestamp: new Date().toISOString() });
});

app.get('/api/products', async (req, res) => {
    try {
        const { data, error } = await supabase.from('products').select('*');
        if (error) throw error;
        res.json(data);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/api/orders', requireAuth, async (req, res) => {
    const { items, shipping_address } = req.body;
    if (!items || !Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ error: 'Order items are required' });
    }

    try {
        let total_amount = 0;
        for (const item of items) {
            const { data: product } = await supabase.from('products').select('price').eq('id', item.product_id).single();
            if (!product) return res.status(400).json({ error: `Product not found: ${item.product_id}` });
            total_amount += product.price * item.quantity;
        }

        const { data: order, error: orderError } = await supabase
            .from('orders')
            .insert({
                user_id: req.user.id,
                total_amount,
                status: 'processing',
                shipping_address,
                payment_id: 'pay_simulated_' + Date.now()
            })
            .select()
            .single();

        if (orderError) throw orderError;

        const orderItemsData = items.map(item => ({
            order_id: order.id,
            product_id: item.product_id,
            quantity: item.quantity,
            price: item.price
        }));

        await supabase.from('order_items').insert(orderItemsData);

        res.status(201).json({ message: 'Order created successfully', order });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/api/orders', requireAuth, async (req, res) => {
    try {
        let query = supabase.from('orders').select('*, order_items(*, products(*))');
        if (req.user.role === 'sales_agent') {
            query = query.eq('user_id', req.user.id);
        }
        const { data, error } = await query;
        if (error) throw error;
        res.json(data);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = { app, requireAuth, requireRole };
