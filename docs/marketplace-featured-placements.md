# Hoziana Marketplace featured placements

Hoziana currently supports editorially curated featured sellers and listings without changing the Neon schema.

## Vercel environment variables

Set these on the `hozianaai` Vercel project for the environments where Marketplace is deployed:

- `HOZIANA_MARKETPLACE_FEATURED_LISTING_IDS`: comma-separated `listing_id` values.
- `HOZIANA_MARKETPLACE_FEATURED_SELLER_IDS`: comma-separated `profile_id` values.

Example format (replace with real IDs; do not use these placeholders as values):

```text
HOZIANA_MARKETPLACE_FEATURED_LISTING_IDS=<listing-id-1>,<listing-id-2>
HOZIANA_MARKETPLACE_FEATURED_SELLER_IDS=<profile-id-1>,<profile-id-2>
```

Leave either variable empty to disable that type of placement. Changes take effect after the Vercel deployment uses the updated environment.

## Safety

- The API applies featured flags only to rows returned by the existing Marketplace search query, which already requires `marketplace_listings.status='published'` and `marketplace_profiles.status='approved'`.
- These are curated/editorial placements, not paid advertising or an automatic auction.
- Do not feature a seller or listing that is pending, rejected, suspended, archived, or otherwise not approved for public display.
- No database migration is required for this implementation.

## Future paid promotion

Paid boosts require a separate promotion order, payment confirmation, start/end dates, moderation and audit trail. Those should be implemented only after agreeing on the payment provider and data model; this branch does not charge sellers or claim a placement is paid.
