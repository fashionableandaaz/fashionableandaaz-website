# Fashionable Andaaz — Online Store

Responsive static storefront for GitHub + Cloudflare Pages.

## Before publishing
1. Edit `config.js`: replace `91XXXXXXXXXX` with your WhatsApp number (country code + number, digits only).
2. Replace sample entries and prices in `data/products.json` with your real inventory.
3. Product visuals are decorative placeholders. Replace them with actual product photos before launch.
4. Review `policies.html`, support email and social links.

## Deploy with Cloudflare Pages
1. Upload/commit all files to `fashionableandaaz/fashionableandaaz-website` on GitHub.
2. Cloudflare → Workers & Pages → Create application → Pages → Connect to Git.
3. Authorize GitHub and choose `fashionableandaaz-website`.
4. Framework preset: None. Build command: leave blank. Build output directory: `/` (root).
5. Deploy and open the generated `*.pages.dev` preview.
6. In the Pages project choose Custom domains → Set up a custom domain → `fashionableandaaz.in`, then follow Cloudflare's DNS checks.

## Payments
WhatsApp ordering works after the number is configured. The Pay online button stays inactive until a payment URL is added in `config.js`. A single Razorpay Payment Link may be fixed-amount and is not a secure dynamic cart checkout. For a true cart-based payment flow, integrate Razorpay Orders through a server-side Cloudflare Function/Worker, verify payment signatures on the server, and never expose the Key Secret in browser code. Complete KYC and test mode before going live.
