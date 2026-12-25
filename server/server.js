require('dotenv').config();
const express = require('express');
const cors = require('cors');
const rateLimit = require('express-rate-limit');

const E = process.env;
const PORT = E.PORT || 3000;
const MPESA_BASE = E.MPESA_ENV === 'live' ? 'https://api.safaricom.co.ke' : 'https://sandbox.safaricom.co.ke';

const app = express();
app.disable('x-powered-by');
const allowedOrigins = (E.FRONTEND_URL || '').split(',').map(x => x.trim()).filter(Boolean);
app.use(cors({
  origin: function (origin, callback) {
    if (!origin || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin) || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  }
}));
app.use(express.json({ limit: '20kb' }));
app.use('/api/', rateLimit({ windowMs: 60 * 1000, max: 30 }));

// In memory only. Use a real database (PostgreSQL, MongoDB) before going live.
const payments = new Map();      // CheckoutRequestID -> invoice number
const invoiceStatus = new Map(); // invoice number -> 'pending' | 'paid' | 'failed'
const appointments = [];
const enquiries = [];
// Portal data stored on the server
let clients = [
  ['Mwangi Traders', 'Standard', '20 Dec (PAYE)', 0],
  ['Kilimo Fresh Ltd', 'Premium', '20 Dec (VAT)', 48720],
  ['Zawadi Boutique', 'Basic', '30 Jun (Income tax)', 0],
  ['Safari Logistics', 'Premium', '20 Dec (PAYE)', 92800]
];
let nextInvNum = 4;
let invoices = [
  { n: 'INV-0001', c: 'Mwangi Traders', t: 29000, p: true },
  { n: 'INV-0002', c: 'Kilimo Fresh Ltd', t: 48720, p: false },
  { n: 'INV-0003', c: 'Safari Logistics', t: 92800, p: false }
];

let reminderRules = [
  ['Invoice due in 3 days', true, true],
  ['Invoice overdue', true, true],
  ['Tax deadline in 7 days', true, false],
  ['Appointment tomorrow', true, true]
];

// 1. Send all portal data when a user signs in
app.get('/api/data', (req, res) => {
  res.json({ clients, invoices, reminderRules, appointments });
});

// 2. Save a newly created invoice
app.post('/api/invoices', (req, res) => {
  const client = clean(req.body.c, 80);
  const total = Math.round(Number(req.body.t));
  if (!client || !(total > 0)) {
    return res.status(400).json({ error: 'Enter a valid client and amount.' });
  }
  const newInv = {
    n: 'INV-' + ('000' + (nextInvNum++)).slice(-4),
    c: client,
    t: total,
    p: false
  };
  invoices.push(newInv);
  res.json(newInv);
});
// Delete a specific invoice
app.post('/api/invoices/delete', (req, res) => {
  const invNum = clean(req.body.invoice, 20);
  const index = invoices.findIndex(i => i.n === invNum);
  if (index === -1) return res.status(404).json({ error: 'Invoice not found.' });
  invoices.splice(index, 1);
  res.json({ ok: true });
});
// Edit an unpaid invoice
app.post('/api/invoices/edit', (req, res) => {
  const invNum = clean(req.body.invoice, 20);
  const client = clean(req.body.c, 80);
  const total = Math.round(Number(req.body.t));

  const found = invoices.find(i => i.n === invNum);
  if (!found) return res.status(404).json({ error: 'Invoice not found.' });
  if (found.p) return res.status(400).json({ error: 'Paid invoices cannot be edited.' });
  if (!client || !(total > 0)) return res.status(400).json({ error: 'Invalid client or amount.' });

  found.c = client;
  found.t = total;
  res.json(found);
});
// 3. Mark an invoice as paid on the server
app.post('/api/invoices/pay', (req, res) => {
  const invNum = clean(req.body.invoice, 20);
  const found = invoices.find(i => i.n === invNum);
  if (found) found.p = true;
  res.json({ ok: true });
});

// 4. Save updated reminder checkboxes
app.post('/api/reminders', (req, res) => {
  if (Array.isArray(req.body.rules)) {
    reminderRules = req.body.rules;
  }
  res.json({ ok: true });
});

const clean = (v, n = 100) => String(v || '').replace(/[<>]/g, '').trim().slice(0, n);

function msisdn(p) {
  p = String(p || '').replace(/\D/g, '');
  if (p.startsWith('0')) p = '254' + p.slice(1);
  if (/^[17]\d{8}$/.test(p)) p = '254' + p;
  return /^254[17]\d{8}$/.test(p) ? p : null;
}

async function sendSms(to, message) {
  if (!E.AT_API_KEY || !E.AT_USERNAME || !to) return console.log('[sms skipped]', message);
  const host = E.AT_USERNAME === 'sandbox' ? 'api.sandbox.africastalking.com' : 'api.africastalking.com';
  const r = await fetch(`https://${host}/version1/messaging`, {
    method: 'POST',
    headers: { apiKey: E.AT_API_KEY, 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body: new URLSearchParams({ username: E.AT_USERNAME, to: '+' + to, message })
  });
  if (!r.ok) console.error('SMS failed with status', r.status);
}

async function mpesaToken() {
  const auth = Buffer.from(`${E.MPESA_KEY}:${E.MPESA_SECRET}`).toString('base64');
  const r = await fetch(`${MPESA_BASE}/oauth/v1/generate?grant_type=client_credentials`, { headers: { Authorization: `Basic ${auth}` } });
  if (!r.ok) throw new Error('M-Pesa login failed');
  return (await r.json()).access_token;
}

app.get('/', (req, res) => res.send('AQUAHUB API is running'));

// Public settings for the website (the WhatsApp number comes from .env)
app.get('/api/config', (req, res) => {
  res.json({
    whatsapp: (E.WHATSAPP_NUMBER || '254700701937').replace(/\D/g, ''),
    message: E.WHATSAPP_MESSAGE || 'Hello AQUAHUB, I need help with my accounts.'
  });
});

app.post('/api/consult', (req, res) => {
  const name = clean(req.body.name, 80), phone = msisdn(req.body.phone);
  if (!name || !phone) return res.status(400).json({ error: 'Please enter your name and a valid Kenyan phone number.' });
  const item = { name, phone, business: clean(req.body.business), service: clean(req.body.service), town: clean(req.body.town), time: clean(req.body.time), at: new Date().toISOString() };
  enquiries.push(item);
  sendSms(E.ACCOUNTANT_PHONE, `New consultation: ${name}, ${phone}, ${item.service}. Preferred time: ${item.time || 'any'}`).catch(console.error);
  res.json({ ok: true });
});

app.post('/api/appointments', (req, res) => {
  const a = { service: clean(req.body.service), date: clean(req.body.date, 20), time: clean(req.body.time, 10), at: new Date().toISOString() };
  if (!a.date || !a.time) return res.status(400).json({ error: 'Pick a date and a time.' });
  appointments.push(a);
  res.json({ ok: true });
});

app.post('/api/mpesa/stkpush', async (req, res) => {
  const phone = msisdn(req.body.phone), amount = Math.round(Number(req.body.amount)), invoice = clean(req.body.invoice, 20);
  if (!phone || !(amount > 0) || !invoice) return res.status(400).json({ error: 'Check the phone number and amount.' });
  if (!E.MPESA_KEY || !E.MPESA_SECRET || !E.MPESA_PASSKEY || !E.MPESA_CALLBACK_URL) {
    return res.status(503).json({ error: 'M-Pesa is not configured on the server.' });
  }
  try {
    const token = await mpesaToken();
    const timestamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
    const password = Buffer.from(E.MPESA_SHORTCODE + E.MPESA_PASSKEY + timestamp).toString('base64');
    const r = await fetch(`${MPESA_BASE}/mpesa/stkpush/v1/processrequest`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        BusinessShortCode: E.MPESA_SHORTCODE, Password: password, Timestamp: timestamp,
        TransactionType: 'CustomerPayBillOnline', Amount: amount, PartyA: phone, PartyB: E.MPESA_SHORTCODE,
        PhoneNumber: phone, CallBackURL: E.MPESA_CALLBACK_URL, AccountReference: invoice, TransactionDesc: `Payment ${invoice}`
      })
    });
    const d = await r.json();
    if (d.ResponseCode !== '0') return res.status(502).json({ error: d.errorMessage || d.ResponseDescription || 'M-Pesa refused the request.' });
    payments.set(d.CheckoutRequestID, invoice);
    invoiceStatus.set(invoice, 'pending');
    res.json({ ok: true });
  } catch (e) {
    console.error(e);
    res.status(502).json({ error: 'Could not reach M-Pesa. Try again.' });
  }
});

// Safaricom calls this after the customer enters (or cancels) their PIN
app.post('/api/mpesa/callback', (req, res) => {
  const cb = req.body && req.body.Body && req.body.Body.stkCallback;
  const invoice = cb && payments.get(cb.CheckoutRequestID);
  if (invoice) invoiceStatus.set(invoice, cb.ResultCode === 0 ? 'paid' : 'failed');
  res.json({ ResultCode: 0, ResultDesc: 'Accepted' });
});

app.get('/api/mpesa/status/:invoice', (req, res) => {
  res.json({ status: invoiceStatus.get(clean(req.params.invoice, 20)) || 'unknown' });
});

app.listen(PORT, () => console.log(`AQUAHUB API running at http://localhost:${PORT}`));