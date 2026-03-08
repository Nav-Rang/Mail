import 'dotenv/config';
import express from 'express';
import nodemailer from 'nodemailer';

const app = express();
const port = process.env.PORT || 3000;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const OTP_RATE_LIMIT_MAX_REQUESTS = 250;
const OTP_RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000; // 1 hour

// Global in-memory counter for OTP requests
let otpGlobalWindowStart = Date.now();
let otpGlobalCount = 0;

function otpRateLimiter(req, res, next) {
  const now = Date.now();

  // Reset window if expired
  if (now - otpGlobalWindowStart >= OTP_RATE_LIMIT_WINDOW_MS) {
    otpGlobalWindowStart = now;
    otpGlobalCount = 0;
  }

  if (otpGlobalCount >= OTP_RATE_LIMIT_MAX_REQUESTS) {
    const retryAfterSeconds = Math.ceil((OTP_RATE_LIMIT_WINDOW_MS - (now - otpGlobalWindowStart)) / 1000);
    res.set('Retry-After', String(retryAfterSeconds));
    return res.status(429).json({
      error: `Too many OTP requests`,
      retryAfterSeconds,
    });
  }

  otpGlobalCount += 1;
  return next();
}

const {
  SMTP_HOST,
  SMTP_PORT,
  SMTP_SECURE,
  SMTP_USER,
  SMTP_PASS,
} = process.env;

let transporter;

async function createTransporter() {
  if (SMTP_HOST && SMTP_USER && SMTP_PASS) {
    return nodemailer.createTransport({
      host: SMTP_HOST,
      port: Number(SMTP_PORT) || 587,
      secure: SMTP_SECURE === 'true',
      auth: {
        user: SMTP_USER,
        pass: SMTP_PASS,
      },
    });
  }

  // Fallback to Ethereal test account when no SMTP config is provided
  const testAccount = await nodemailer.createTestAccount();
  console.log('Using Ethereal test account:', testAccount.user);
  return nodemailer.createTransport({
    host: 'smtp.ethereal.email',
    port: 587,
    secure: false,
    auth: {
      user: testAccount.user,
      pass: testAccount.pass,
    },
  });
}

// Initialize transporter on start
(async () => {
  try {
    transporter = await createTransporter();
    
    app.listen(port, () => {
      console.log(`Server listening on http://localhost:${port}`);
    });
  } catch (err) {
    console.error('Failed to start server:', err);
  }
})();

app.post('/mail/send', otpRateLimiter, async (req, res) => {
  // Support both body (POST) and query (GET/POST)
  // Accept multiple field name variations: recieverEmail, recipientEmail, or "reciever email" (with space)
  const recipientEmail = req.body.recieverEmail || req.body.recipientEmail || req.body['reciever email'];
  const subject = req.body.subject;
  const body = req.body.body;

  if (!recipientEmail || !subject || !body) {
    return res.status(400).json({ 
      error: 'Missing required fields: recipientEmail, subject, body' 
    });
  }

  try {
    if (!transporter) {
      transporter = await createTransporter();
    }

    // Use configured SMTP_USER as the sender; fall back to transporter auth user if not set
    const sender = SMTP_USER || (transporter.options && transporter.options.auth && transporter.options.auth.user);

    const mailOptions = {
      from: sender,
      to: recipientEmail,
      subject,
      html: body
    };

    const info = await transporter.sendMail(mailOptions);
    const previewUrl = nodemailer.getTestMessageUrl(info) || null;

    console.log('Message sent: %s', info.messageId);

    res.json({ 
      success: true, 
      messageId: info.messageId, 
      previewUrl 
    });

  } catch (err) {
    console.error('Error sending email:', err);
    res.status(500).json({ error: 'Failed to send email', details: err.message });
  }
});
