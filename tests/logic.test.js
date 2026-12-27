"use strict";
/* Run with: node tests/logic.test.js   (no dependencies, only Node's assert) */
const assert = require("assert");
const { calculateInvoice, amountInWords, formatINR } = require("../js/logic.js");

let passed = 0;
function check(name, fn) {
  fn();
  passed += 1;
  console.log("ok - " + name);
}

// 1. CGST + SGST split (intra-state): 1000 at 18% -> tax 180, split 90 + 90
check("CGST/SGST split", () => {
  const r = calculateInvoice([{ name: "Service", qty: 1, rate: 1000, gstPercent: 18 }], { taxMode: "intra" });
  assert.strictEqual(r.subtotal, 1000);
  assert.strictEqual(r.totalTax, 180);
  assert.strictEqual(r.cgst, 90);
  assert.strictEqual(r.sgst, 90);
  assert.strictEqual(r.igst, 0);
  assert.strictEqual(r.grandTotal, 1180);
});

// 2. IGST (inter-state): full tax in IGST, CGST/SGST zero
check("IGST mode", () => {
  const r = calculateInvoice([{ name: "Service", qty: 2, rate: 500, gstPercent: 18 }], { taxMode: "inter" });
  assert.strictEqual(r.igst, 180);
  assert.strictEqual(r.cgst, 0);
  assert.strictEqual(r.sgst, 0);
  assert.strictEqual(r.grandTotal, 1180);
});

// 3. Discount before tax: 2000 - 10% = 1800 taxable, 18% tax = 324
check("discount applied before tax", () => {
  const r = calculateInvoice([{ name: "Item", qty: 1, rate: 2000, gstPercent: 18 }],
    { taxMode: "intra", discountPercent: 10 });
  assert.strictEqual(r.discountAmount, 200);
  assert.strictEqual(r.taxableAmount, 1800);
  assert.strictEqual(r.totalTax, 324);
  assert.strictEqual(r.grandTotal, 2124);
});

// 4. Mixed GST rates per item
check("mixed GST rates", () => {
  const r = calculateInvoice([
    { name: "A", qty: 1, rate: 1000, gstPercent: 5 },
    { name: "B", qty: 1, rate: 1000, gstPercent: 18 }
  ], { taxMode: "inter" });
  assert.strictEqual(r.totalTax, 230); // 50 + 180
  assert.strictEqual(r.grandTotal, 2230);
});

// 5. Round-off on: 999 at 18% = 1178.82 -> 1179, round-off +0.18
check("round-off on", () => {
  const r = calculateInvoice([{ name: "Item", qty: 1, rate: 999, gstPercent: 18 }],
    { taxMode: "intra", roundOff: true });
  assert.strictEqual(r.grandTotal, 1179);
  assert.strictEqual(r.roundOffAmount, 0.18);
});

// 6. Round-off off keeps paise
check("round-off off", () => {
  const r = calculateInvoice([{ name: "Item", qty: 1, rate: 999, gstPercent: 18 }],
    { taxMode: "intra", roundOff: false });
  assert.strictEqual(r.grandTotal, 1178.82);
  assert.strictEqual(r.roundOffAmount, 0);
});

// 7. Odd paisa: CGST + SGST must still equal total tax
check("odd paisa split adds up", () => {
  const r = calculateInvoice([{ name: "Item", qty: 1, rate: 101, gstPercent: 5 }], { taxMode: "intra" });
  assert.strictEqual(r.totalTax, 5.05);
  assert.strictEqual(Math.round((r.cgst + r.sgst) * 100) / 100, r.totalTax);
});

// 8. Empty / invalid input is safe
check("empty and invalid input", () => {
  const r = calculateInvoice([{ name: "X", qty: "abc", rate: -5, gstPercent: NaN }], {});
  assert.strictEqual(r.grandTotal, 0);
  assert.strictEqual(calculateInvoice([], {}).grandTotal, 0);
  assert.strictEqual(calculateInvoice(null, null).grandTotal, 0);
});

// 9. Amount in words — Indian system
check("amount in words (Indian system)", () => {
  assert.strictEqual(amountInWords(0), "Zero Rupees Only");
  assert.strictEqual(amountInWords(1), "One Rupee Only");
  assert.strictEqual(amountInWords(100), "One Hundred Rupees Only");
  assert.strictEqual(amountInWords(1000), "One Thousand Rupees Only");
  assert.strictEqual(amountInWords(100000), "One Lakh Rupees Only");
  assert.strictEqual(amountInWords(10000000), "One Crore Rupees Only");
  assert.strictEqual(
    amountInWords(123456),
    "One Lakh Twenty Three Thousand Four Hundred Fifty Six Rupees Only"
  );
  assert.strictEqual(amountInWords(10.5), "Ten Rupees and Fifty Paise Only");
  assert.strictEqual(amountInWords(2.01), "Two Rupees and One Paisa Only");
});

// 10. Indian number formatting
check("formatINR", () => {
  assert.strictEqual(formatINR(1000), "1,000.00");
  assert.strictEqual(formatINR(123456.7), "1,23,456.70");
  assert.strictEqual(formatINR(10000000), "1,00,00,000.00");
});

console.log("\nAll " + passed + " tests passed.");
