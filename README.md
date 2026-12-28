# GST Invoice Generator

**Live demo:** https://royaldeveloper-rajgiri.github.io/gst-invoice-generator/



A free, privacy-first GST invoice generator for Indian small businesses — freelancers, shops, agencies and service providers who need a clean tax invoice without sign-up, ads or a server.

**Your data never leaves your browser.** There is no backend, no account, no tracking and no external script. The draft is saved only in your own browser's `localStorage, with **Export Backup / Import Backup** (JSON) so your draft survives clearing browser data`, on your own device.

Built with pure HTML, CSS and JavaScript. No framework, no build step, no dependencies.

## Features

- Seller and buyer details, including GSTIN, address, phone and email
- Invoice number, invoice date and due date
- Dynamic item rows — name, HSN/SAC, quantity, rate, GST % — add or remove rows freely
- Mixed GST rates per item (for example 5% on one item, 18% on another)
- Discount % applied before tax
- **CGST + SGST** mode for same-state billing and **IGST** mode for other-state billing
- Round-off to the nearest rupee (optional)
- Grand total with Indian number formatting (for example `1,23,456.00`)
- Amount in words in the Indian system (lakh / crore), including paise
- Live invoice preview while you type
- Print / Save as PDF with a clean print stylesheet — only the invoice prints, not the form
- Draft auto-saved in `localStorage` (this device only), one-click sample data, clear/reset with confirmation
- Input validation (required fields, GSTIN format, date order, GST % range) before printing
- XSS-safe rendering: user text is written with `textContent`, never `innerHTML`
- Accessible labels, visible keyboard focus states, fully mobile responsive

## Try It / Run Locally

No installation needed.

**Option 1 — just open the file**

Download or clone this repository and open `index.html` in any modern browser.

```bash
git clone <this-repository-url>
cd gst-invoice-generator
# then open index.html in your browser
```

**Option 2 — local server (optional)**

```bash
npx serve .
# or
python3 -m http.server 8000
```

Then visit the local address shown in your terminal.

Click **Load Sample** to see a filled invoice instantly, edit anything, then use **Print / Save as PDF**.

## Run the Tests

The calculation logic is dependency-free and tested with Node's built-in `assert`:

```bash
node tests/logic.test.js
```

Tests cover the CGST/SGST split, IGST mode, discount-before-tax, mixed GST rates, round-off on/off, the odd-paisa split, empty/invalid input, amount-in-words (lakh/crore, paise, singular rupee/paisa) and Indian number formatting.

## Tech Stack

- HTML5 (semantic, accessible form markup)
- CSS3 (custom properties, grid, print stylesheet) — no framework
- Vanilla JavaScript (ES5-compatible, no build step) — no libraries, no CDN

## Folder Structure

```
gst-invoice-generator/
├── index.html          # Page structure: editor form + printable invoice preview
├── css/
│   └── style.css       # Theme, responsive layout and print styles
├── js/
│   ├── logic.js        # Pure maths: GST calculation, amount in words, INR formatting
│   └── app.js          # UI wiring: rows, preview, draft saving, validation, print
├── tests/
│   └── logic.test.js   # Node assert tests for logic.js
├── LICENSE             # MIT License
└── README.md
```

## How the Source Code Works

- **`js/logic.js`** is the brain. It contains only pure functions — `calculateInvoice()`, `amountInWords()` and `formatINR()` — with no DOM, network or storage code. Because of that, the exact same file runs in the browser (as `window.GstLogic`) and in Node.js for tests (via `module.exports`). Discount is applied on the subtotal first, each item's taxable value is reduced in the same proportion, and GST is then charged per item at that item's own rate. In same-state mode the total tax is split into CGST and SGST, with SGST taking any odd paisa so the two halves always add up to the total tax.
- **`js/app.js`** is the hands. It reads the form, builds/removes item rows, renders the live preview, validates input before printing, and saves the draft. All user text is inserted with `textContent`/`createElement`, so typed HTML or script is displayed as plain text and can never execute.
- **`index.html`** is the skeleton: the editor form on one side and the printable invoice sheet on the other, with proper `<label for>` associations for accessibility.
- **`css/style.css`** is the skin: a blue/black theme, a two-column layout that stacks on mobile, visible focus states, and an `@media print` block that hides everything except the invoice sheet.

## Privacy and Security

- No backend, no database, no analytics, no cookies, no external requests of any kind.
- The only storage is a draft in your browser's `localStorage`; **Clear** deletes it.
- No `innerHTML` with user data anywhere — rendering is XSS-safe by construction.
- No secrets, keys or passwords exist in this project, because nothing needs them.

> Note: this tool helps you create an invoice document. It does not file GST returns, generate an e-invoice IRN, or replace advice from your accountant. Please verify rates and HSN/SAC codes for your business.

## Roadmap

- [ ] Multiple saved invoices with search
- [ ] Company logo upload (kept in-browser)
- [ ] UPI QR code on the invoice for payments
- [ ] Export / import invoice data as JSON
- [ ] Hindi interface option
- [ ] Quotation / estimate mode

Suggestions and pull requests are welcome.

## Suggested GitHub Settings

- **Description:** Free, privacy-first GST invoice generator for Indian small businesses — CGST/SGST, IGST, discount, round-off and amount in words. Pure HTML/CSS/JS, no backend, data never leaves your browser.
- **Topics:** `gst`, `invoice-generator`, `india`, `small-business`, `javascript`, `html`, `css`, `privacy`, `no-backend`, `billing`, `freelancer-tools`, `open-source`

## Author

**Raj Giri** — Founder & Web Developer, [Royal Web Service](https://royalwebservice.in), Gorakhpur, India.

If this tool saves you time, a star on GitHub helps other small businesses find it.

## License

Released under the [MIT License](LICENSE). Free to use, modify and distribute, including commercially, with the license notice kept.
