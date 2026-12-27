/*
 * logic.js — pure calculation logic for the GST Invoice Generator.
 *
 * This file has no DOM, no network and no storage code. It only does maths
 * and number-to-words conversion, so the exact same file runs in the
 * browser (as window.GstLogic) and in Node.js (via require) for tests.
 */
(function (root, factory) {
  "use strict";
  var api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  } else {
    root.GstLogic = api;
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  /** Round to 2 decimal places (paise), avoiding float dust like 0.1 + 0.2. */
  function round2(value) {
    var n = Number(value);
    if (!isFinite(n)) return 0;
    return Math.round((n + Number.EPSILON) * 100) / 100;
  }

  /** Coerce user input to a safe, non-negative number. */
  function toNonNegative(value) {
    var n = Number(value);
    if (!isFinite(n) || n < 0) return 0;
    return n;
  }

  /**
   * Calculate an invoice.
   *
   * @param {Array<{name?:string, hsn?:string, qty:number, rate:number, gstPercent:number}>} items
   * @param {{discountPercent?:number, taxMode?:("intra"|"inter"), roundOff?:boolean}} [options]
   *   taxMode "intra" = same state  -> CGST + SGST (tax split in half)
   *   taxMode "inter" = other state -> IGST (full tax)
   * @returns {object} All money values rounded to 2 decimals.
   *
   * Discount is applied on the subtotal first; each item's taxable value is
   * reduced in the same proportion, and GST is then charged per item at that
   * item's own GST rate. This matches how mixed-rate invoices are billed.
   */
  function calculateInvoice(items, options) {
    var opts = options || {};
    var discountPercent = Math.min(100, toNonNegative(opts.discountPercent));
    var taxMode = opts.taxMode === "inter" ? "inter" : "intra";
    var useRoundOff = opts.roundOff === true;

    var list = Array.isArray(items) ? items : [];
    var lines = list.map(function (item) {
      var qty = toNonNegative(item && item.qty);
      var rate = toNonNegative(item && item.rate);
      var gstPercent = toNonNegative(item && item.gstPercent);
      var gross = round2(qty * rate);
      return {
        name: item && item.name ? String(item.name) : "",
        hsn: item && item.hsn ? String(item.hsn) : "",
        qty: qty,
        rate: rate,
        gstPercent: gstPercent,
        gross: gross,
        taxable: gross,
        tax: 0,
        total: gross
      };
    });

    var subtotal = round2(lines.reduce(function (sum, l) { return sum + l.gross; }, 0));
    var discountAmount = round2(subtotal * discountPercent / 100);
    var discountFactor = subtotal > 0 ? (subtotal - discountAmount) / subtotal : 1;

    var totalTax = 0;
    lines.forEach(function (line) {
      line.taxable = round2(line.gross * discountFactor);
      line.tax = round2(line.taxable * line.gstPercent / 100);
      line.total = round2(line.taxable + line.tax);
      totalTax = round2(totalTax + line.tax);
    });

    var taxableAmount = round2(subtotal - discountAmount);

    var cgst = 0;
    var sgst = 0;
    var igst = 0;
    if (taxMode === "inter") {
      igst = totalTax;
    } else {
      cgst = round2(totalTax / 2);
      // SGST takes any odd paisa so cgst + sgst always equals totalTax.
      sgst = round2(totalTax - cgst);
    }

    var beforeRoundOff = round2(taxableAmount + totalTax);
    var grandTotal = useRoundOff ? Math.round(beforeRoundOff) : beforeRoundOff;
    var roundOffAmount = round2(grandTotal - beforeRoundOff);

    return {
      lines: lines,
      subtotal: subtotal,
      discountPercent: discountPercent,
      discountAmount: discountAmount,
      taxableAmount: taxableAmount,
      taxMode: taxMode,
      cgst: cgst,
      sgst: sgst,
      igst: igst,
      totalTax: totalTax,
      roundOffAmount: roundOffAmount,
      grandTotal: round2(grandTotal)
    };
  }

  var ONES = [
    "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
    "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen",
    "Seventeen", "Eighteen", "Nineteen"
  ];
  var TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

  function twoDigits(n) {
    if (n < 20) return ONES[n];
    var rest = n % 10;
    return TENS[Math.floor(n / 10)] + (rest ? " " + ONES[rest] : "");
  }

  /** Indian system: crore (10^7), lakh (10^5), thousand (10^3), hundred. */
  function indianWords(n) {
    if (n === 0) return "";
    var parts = [];
    var crore = Math.floor(n / 10000000);
    if (crore > 0) {
      parts.push(indianWords(crore) + " Crore");
      n = n % 10000000;
    }
    var lakh = Math.floor(n / 100000);
    if (lakh > 0) {
      parts.push(twoDigits(lakh) + " Lakh");
      n = n % 100000;
    }
    var thousand = Math.floor(n / 1000);
    if (thousand > 0) {
      parts.push(twoDigits(thousand) + " Thousand");
      n = n % 1000;
    }
    var hundred = Math.floor(n / 100);
    if (hundred > 0) {
      parts.push(ONES[hundred] + " Hundred");
      n = n % 100;
    }
    if (n > 0) parts.push(twoDigits(n));
    return parts.join(" ");
  }

  /**
   * Convert an amount to words, Indian system.
   * amountInWords(123456)      -> "One Lakh Twenty Three Thousand Four Hundred Fifty Six Rupees Only"
   * amountInWords(1)           -> "One Rupee Only"
   * amountInWords(10.5)        -> "Ten Rupees and Fifty Paise Only"
   * amountInWords(0)           -> "Zero Rupees Only"
   */
  function amountInWords(amount) {
    var value = Number(amount);
    if (!isFinite(value)) value = 0;
    var negative = value < 0;
    value = Math.abs(round2(value));

    var rupees = Math.floor(value);
    var paise = Math.round((value - rupees) * 100);
    if (paise === 100) {
      rupees += 1;
      paise = 0;
    }

    var rupeeWords = rupees === 0 ? "Zero" : indianWords(rupees);
    var text = rupeeWords + (rupees === 1 ? " Rupee" : " Rupees");
    if (paise > 0) {
      text += " and " + indianWords(paise) + (paise === 1 ? " Paisa" : " Paise");
    }
    text += " Only";
    return negative ? "Minus " + text : text;
  }

  /** Format a number as Indian-style currency text, e.g. 1,23,456.00 */
  function formatINR(value) {
    var n = round2(value);
    var sign = n < 0 ? "-" : "";
    var abs = Math.abs(n).toFixed(2);
    var parts = abs.split(".");
    var intPart = parts[0];
    var lastThree = intPart.slice(-3);
    var rest = intPart.slice(0, -3);
    if (rest) {
      rest = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ",");
      intPart = rest + "," + lastThree;
    }
    return sign + intPart + "." + parts[1];
  }

  return {
    round2: round2,
    calculateInvoice: calculateInvoice,
    amountInWords: amountInWords,
    formatINR: formatINR
  };
});
