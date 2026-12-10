# ALSTORE CEO notifications setup

The office integrations are isolated from the customer Telegram bot.

## 1. Telegram CEO bot

1. In Telegram, open **@BotFather** and run `/newbot`.
2. Name it **AL-STORE Office CEO** and choose a unique username.
3. Copy the new bot token. Do not reuse the customer-store bot token.
4. In Supabase Dashboard → Project Settings → Edge Functions → Secrets, add:
   - `OFFICE_TELEGRAM_BOT_TOKEN`: the new bot token.
   - `OFFICE_TELEGRAM_WEBHOOK_SECRET`: a random secret containing only letters, digits, underscores, or hyphens.
   - `OFFICE_TELEGRAM_ENROLLMENT_CODE`: a temporary one-time code you create.
5. Log in to ALSTORE with the CEO account and open `/office.html`.
6. Click **Hubungkan Telegram**. The page registers the webhook using the CEO's authenticated Supabase session.
7. Open the new bot and send `/claim YOUR-ONE-TIME-CODE`.
8. After the bot confirms enrollment, remove `OFFICE_TELEGRAM_ENROLLMENT_CODE` from Edge Function Secrets. The CEO chat ID is saved in the private server-side config table.

Available commands: `/status`, `/tasks`, `/report`, `/help`.

The bot ignores messages from every Telegram chat except the enrolled CEO chat. The old ALSTORE customer bot is not modified.

## 2. CEO email reports

Cloudflare Email Sending subdomain `office-mail.al-store.biz.id` has been created and its DNS status reports `ready`.

Create a Cloudflare API token with **Account → Email Sending → Write** permission, then add these Supabase Edge Function Secrets:

- `CF_EMAIL_API_TOKEN`: the Cloudflare API token.
- `OFFICE_EMAIL_TO`: the CEO email address that should receive reports.
- `OFFICE_EMAIL_FROM` (optional): defaults to `office@office-mail.al-store.biz.id`.

The account ID and Cloudflare sending endpoint are configured server-side. Email sending is transactional only; no marketing emails are sent.

## 3. Delivery behavior

- Stuck-task alerts are sent to the enrolled CEO Telegram chat.
- The daily report is saved to office messages and delivered through Telegram and email when those channels are configured.
- Failed external delivery does not stop the office monitor.
- Never put bot tokens or Cloudflare API tokens in frontend code, Git, or the `ai_config` table.
