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
status API and creates a confirmed booking only when the verified amount, product
code, and transaction UUID match the temporary checkout. Players can choose “Pay
with eSewa” to pay the full amount immediately, or pay a 50% eSewa advance and
settle the remaining balance in cash at the venue. Players can also choose “Pay
cash at venue” to reserve without an online payment; the full amount remains due
until the venue records collection. Advance payments leave a cash balance due;
full eSewa payments do not. While paying, the selected slot is held for the eSewa
session; no booking is created until verification succeeds. Existing pending and
walk-in cash bookings remain supported.

## Venue loyalty rewards

Players earn one free one-hour booking after every five paid bookings at the same
venue. eSewa bookings count after verification and collection of any remaining cash
balance; cash bookings count after the owner records collection. Walk-ins,
unpaid/cancelled bookings, reward redemptions, and bookings made before the loyalty
program migration are not counted. A cancelled free-hour booking returns its reward
to the player.

## Venue reviews

Verified players can leave one 1-to-5-star review for each confirmed booking after its
scheduled end time. Reviews appear on the venue page and the landing page, and venue
ratings are recalculated from submitted reviews.

eSewa payments are sandbox-only and do not transfer real money. The admin Payments
and Analytics pages report verified eSewa advances separately from cash balances
recorded by venue owners, including cash still due and collection references/times.
Walk-in bookings are also recorded as cash due until the owner records collection.
Khalti, venue payout accounts, automated payouts, and refunds are not implemented.
MatchPoint does not process refunds; bookings with recorded payments cannot be
cancelled or hidden through the owner booking controls. If an eSewa payment completes
after its slot is no longer available, MatchPoint does not create an overlapping
booking and flags the payment for manual support.
Owners can hide eligible booking history from their dashboard; the booking and its
payment attempts remain visible to admins and players. Successful or unresolved
payment attempts remain protected from hiding.
