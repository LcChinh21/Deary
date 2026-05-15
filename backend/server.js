const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') }); // Load .env from parent directory

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// Phục vụ cấu hình Supabase Client linh động từ .env
app.get('/supabase-client.js', (req, res) => {
    res.setHeader('Content-Type', 'application/javascript');
    res.send(`
// Cấu hình được nhúng tự động từ Backend (tệp .env)
const SUPABASE_URL = '${process.env.SUPABASE_URL || ""}';
const SUPABASE_ANON_KEY = '${process.env.SUPABASE_ANON_KEY || ""}';

// Khởi tạo Supabase Client
const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    `);
});

// Serve static compiled/frontend files
app.use(express.static(path.join(__dirname, '../frontend')));

// API Routes
// Note: Since Supabase acts as your primary database backend directly connected to the client, 
// this Node.js backend can be used for custom logic, scheduled tasks, secret operations (like admin functions), 
// or webhooks that should not be exposed on the frontend.

app.get('/api/health', (req, res) => {
    res.json({ status: 'OK', message: 'Backend is running' });
});

// Fallback to index.html for SPA (though this is a static site)
app.use((req, res) => {
    res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

app.listen(PORT, () => {
    console.log(`🚀 Server is running on http://localhost:${PORT}`);
});
