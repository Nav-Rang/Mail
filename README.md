# Mail Sender (Express + Nodemailer)

Simple Node.js Express app that sends a "Hello World" email whenever a request is made to `/v1/send`.

## Setup ✅

1. Copy `.env.example` to `.env` and fill in your SMTP credentials.

   ```bash
   cp .env.example .env
   npm install
   ```

2. Install dependencies and run:

   ```bash
   npm install
   npm run dev   # requires nodemon
   npm start     # production
   ```

## Usage 💡

- Send a request (GET):

  ```bash
  curl "http://localhost:3000/v1/send"
  # or specify recipient
  curl "http://localhost:3000/v1/send?to=someone@example.com"
  ```

- If you did not configure SMTP credentials, the app will use an Ethereal test account and return a `previewUrl` in the response where you can view the message.

## Notes 🔧

- Use environment variables: `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `FROM_EMAIL`, `TO_EMAIL`.
- For real sending, provide valid SMTP credentials.
