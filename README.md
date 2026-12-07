# MatchPoint

MatchPoint is a futsal venue booking platform built with Next.js, Clerk, Prisma, and PostgreSQL.

## Local setup

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env` and configure the database, Clerk, eSewa, and application URL values.
3. Generate the Prisma client and apply database migrations:

   ```bash
   npx prisma generate
   npx prisma migrate deploy
   ```

4. Start the development server with `npm run dev`.

The Prisma CLI uses `DIRECT_URL` for migrations; the application uses `DATABASE_URL`.
Set `APP_URL` to the canonical URL of the application. eSewa must be able to reach
the success and failure return URLs, so local testing requires a public HTTPS tunnel
and `APP_URL` set to that tunnel URL.

## eSewa sandbox payments

Set `ESEWA_PRODUCT_CODE` and `ESEWA_SECRET_KEY` to the UAT credentials from the
[eSewa ePay documentation](https://developer.esewa.com.np/pages/Epay). The app
posts a signed checkout request to eSewa's sandbox. A redirect back to MatchPoint
does not confirm a booking by itself: the backend queries eSewa's transaction
status API and confirms the booking only when the verified amount, product code,
and transaction UUID match the saved payment attempt.

Payments are sandbox-only and do not transfer real money. Khalti, venue payout
accounts, automated payouts, and walk-in payment collection tracking are not
implemented. Owner payment analytics include only confirmed eSewa sandbox
transactions; reservation amounts and walk-in bookings are not proof of money
collected. MatchPoint currently does not process refunds; paid bookings cannot
be cancelled or deleted through the player/owner booking controls.
Players may cancel a booking while an eSewa payment is still processing, but the
payment could complete afterward. Such payments do not confirm the cancelled
booking and require manual support to resolve.
Cancelled bookings can be deleted after all eSewa attempts are confirmed failed;
successful or unresolved payment attempts remain protected.
