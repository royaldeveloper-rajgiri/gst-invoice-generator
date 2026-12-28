/*
 * app.js — UI wiring for the GST Invoice Generator.
 *
 * Security note: user-typed text is only ever written to the page with
 * textContent / createElement, never with innerHTML. That means a customer
 * name like "<script>...</script>" is shown as plain text and can never run.
 *
 * Privacy note: the draft is saved in localStorage on this device only.
 * There is no fetch/XHR anywhere in this project — nothing leaves the browser.
 */
(function () {
  "use strict";

  var Logic = window.GstLogic;
  var STORAGE_KEY = "gst-invoice-generator-draft-v1";

  var TEXT_FIELDS = [
    "sellerName", "sellerGstin", "sellerAddress", "sellerPhone", "sellerEmail",
    "buyerName", "buyerGstin", "buyerAddress",
    "invoiceNumber", "invoiceDate", "dueDate", "taxMode", "discountPercent", "notes"
  ];

  function el(id) { return document.getElementById(id); }

  function todayISO() {
    var d = new Date();
    var m = String(d.getMonth() + 1).padStart(2, "0");
    var day = String(d.getDate()).padStart(2, "0");
    return d.getFullYear() + "-" + m + "-" + day;
  }

  /* ---------------- Item rows (editor) ---------------- */

  var itemCounter = 0;

  function makeField(labelText, input) {
    var wrap = document.createElement("div");
    wrap.className = "field";
    var label = document.createElement("label");
    label.textContent = labelText;
    label.htmlFor = input.id;
    wrap.appendChild(label);
    wrap.appendChild(input);
    return wrap;
  }

  function makeInput(id, type, value, attrs) {
    var input = document.createElement("input");
    input.id = id;
    input.type = type;
    if (value !== undefined && value !== null) input.value = value;
    if (attrs) {
      Object.keys(attrs).forEach(function (k) { input.setAttribute(k, attrs[k]); });
    }
    input.addEventListener("input", update);
    return input;
  }

  function addItemRow(item) {
    item = item || {};
    itemCounter += 1;
    var n = itemCounter;

    var row = document.createElement("div");
    row.className = "item-row";

    var head = document.createElement("div");
    head.className = "item-row-head";
    var title = document.createElement("strong");
    title.textContent = "Item";
    var removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.className = "btn-remove";
    removeBtn.textContent = "Remove";
    removeBtn.setAttribute("aria-label", "Remove this item");
    removeBtn.addEventListener("click", function () {
      row.remove();
      renumberItems();
      update();
    });
    head.appendChild(title);
    head.appendChild(removeBtn);
    row.appendChild(head);

    var grid = document.createElement("div");
    grid.className = "item-grid";
    grid.appendChild(makeField("Item name *",
      makeInput("itemName-" + n, "text", item.name || "", { "data-field": "name" })));
    grid.appendChild(makeField("HSN / SAC",
      makeInput("itemHsn-" + n, "text", item.hsn || "", { "data-field": "hsn" })));

    var nums = document.createElement("div");
    nums.className = "nums";
    nums.appendChild(makeField("Quantity",
      makeInput("itemQty-" + n, "number", item.qty != null ? item.qty : 1,
        { "data-field": "qty", min: "0", step: "0.01" })));
    nums.appendChild(makeField("Rate (Rs.)",
      makeInput("itemRate-" + n, "number", item.rate != null ? item.rate : "",
        { "data-field": "rate", min: "0", step: "0.01" })));
    nums.appendChild(makeField("GST %",
      makeInput("itemGst-" + n, "number", item.gstPercent != null ? item.gstPercent : 18,
        { "data-field": "gstPercent", min: "0", max: "100", step: "0.01" })));
    grid.appendChild(nums);
    row.appendChild(grid);

    el("itemsContainer").appendChild(row);
    renumberItems();
  }

  function renumberItems() {
    var rows = el("itemsContainer").querySelectorAll(".item-row");
    rows.forEach(function (row, i) {
      row.querySelector(".item-row-head strong").textContent = "Item " + (i + 1);
    });
  }

  function readItems() {
    var items = [];
    el("itemsContainer").querySelectorAll(".item-row").forEach(function (row) {
      function val(field) {
        var input = row.querySelector('[data-field="' + field + '"]');
        return input ? input.value : "";
      }
      items.push({
        name: val("name").trim(),
        hsn: val("hsn").trim(),
        qty: Number(val("qty")),
        rate: Number(val("rate")),
        gstPercent: Number(val("gstPercent"))
      });
    });
    return items;
  }

  /* ---------------- State: read / write / draft ---------------- */

  function readState() {
    var state = { items: readItems(), roundOff: el("roundOff").checked };
    TEXT_FIELDS.forEach(function (id) { state[id] = el(id).value; });
    return state;
  }

  function writeState(state) {
    TEXT_FIELDS.forEach(function (id) {
      if (state[id] != null) el(id).value = state[id];
    });
    el("roundOff").checked = state.roundOff !== false;
    el("itemsContainer").replaceChildren();
    var items = Array.isArray(state.items) && state.items.length ? state.items : [{}];
    items.forEach(addItemRow);
  }

  var saveTimer = null;
  function saveDraft() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(readState()));
        el("draftStatus").textContent = "Draft saved on this device only.";
      } catch (err) {
        el("draftStatus").textContent = "Draft could not be saved (browser storage unavailable).";
      }
    }, 300);
  }

  function loadDraft() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (err) {
      return null;
    }
  }

  /* ---------------- Preview rendering (XSS-safe) ---------------- */

  function setText(id, text) { el(id).textContent = text || ""; }

  function formatDate(iso) {
    if (!iso) return "—";
    var parts = iso.split("-");
    if (parts.length !== 3) return iso;
    return parts[2] + "/" + parts[1] + "/" + parts[0];
  }

  function cell(text, className) {
    var td = document.createElement("td");
    if (className) td.className = className;
    td.textContent = text;
    return td;
  }

  function renderPreview(state, result) {
    setText("pvSellerName", state.sellerName.trim() || "Your Business");
    setText("pvSignName", state.sellerName.trim() || "Your Business");
    setText("pvSellerAddress", state.sellerAddress.trim());
    var contact = [state.sellerPhone.trim(), state.sellerEmail.trim()].filter(Boolean).join("  |  ");
    setText("pvSellerContact", contact);
    setText("pvSellerGstin", state.sellerGstin.trim() ? "GSTIN: " + state.sellerGstin.trim().toUpperCase() : "");

    setText("pvInvoiceNumber", state.invoiceNumber.trim() || "—");
    setText("pvInvoiceDate", formatDate(state.invoiceDate));
    setText("pvDueDate", formatDate(state.dueDate));
    el("pvDueRow").hidden = !state.dueDate;

    setText("pvBuyerName", state.buyerName.trim() || "Customer");
    setText("pvBuyerAddress", state.buyerAddress.trim());
    setText("pvBuyerGstin", state.buyerGstin.trim() ? "GSTIN: " + state.buyerGstin.trim().toUpperCase() : "");
    setText("pvNotes", state.notes.trim());

    var body = el("pvItemsBody");
    body.replaceChildren();
    var visible = result.lines.filter(function (l) { return l.name || l.gross > 0; });
    if (!visible.length) {
      var tr = document.createElement("tr");
      var td = cell("No items yet — add an item on the left.", "");
      td.colSpan = 7;
      tr.appendChild(td);
      body.appendChild(tr);
    }
    visible.forEach(function (line, i) {
      var tr = document.createElement("tr");
      tr.appendChild(cell(String(i + 1)));
      tr.appendChild(cell(line.name || "Item"));
      tr.appendChild(cell(line.hsn || "—"));
      tr.appendChild(cell(String(line.qty), "num"));
      tr.appendChild(cell(Logic.formatINR(line.rate), "num"));
      tr.appendChild(cell(String(line.gstPercent) + "%", "num"));
      tr.appendChild(cell(Logic.formatINR(line.gross), "num"));
      body.appendChild(tr);
    });

    var totals = el("pvTotalsBody");
    totals.replaceChildren();
    function totalRow(label, value, className) {
      var tr = document.createElement("tr");
      if (className) tr.className = className;
      tr.appendChild(cell(label));
      tr.appendChild(cell("Rs. " + Logic.formatINR(value), "num"));
      totals.appendChild(tr);
    }
    totalRow("Subtotal", result.subtotal);
    if (result.discountAmount > 0) {
      totalRow("Discount (" + result.discountPercent + "%)", -result.discountAmount);
      totalRow("Taxable Amount", result.taxableAmount);
    }
    if (result.taxMode === "inter") {
      totalRow("IGST", result.igst);
    } else {
      totalRow("CGST", result.cgst);
      totalRow("SGST", result.sgst);
    }
    if (result.roundOffAmount !== 0) totalRow("Round Off", result.roundOffAmount);
    totalRow("Grand Total", result.grandTotal, "grand");

    setText("pvAmountWords", Logic.amountInWords(result.grandTotal));
  }

  /* ---------------- Validation + update ---------------- */

  function validate(state) {
    var errors = [];
    if (!state.sellerName.trim()) errors.push("Seller business name is required.");
    if (!state.buyerName.trim()) errors.push("Customer name is required.");
    if (!state.invoiceNumber.trim()) errors.push("Invoice number is required.");
    if (!state.invoiceDate) errors.push("Invoice date is required.");
    if (state.dueDate && state.invoiceDate && state.dueDate < state.invoiceDate) {
      errors.push("Due date cannot be before the invoice date.");
    }
    var gstinPattern = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z]Z[0-9A-Z]$/i;
    if (state.sellerGstin.trim() && !gstinPattern.test(state.sellerGstin.trim())) {
      errors.push("Seller GSTIN format looks incorrect (15 characters, e.g. 09ABCDE1234F1Z5).");
    }
    if (state.buyerGstin.trim() && !gstinPattern.test(state.buyerGstin.trim())) {
      errors.push("Customer GSTIN format looks incorrect.");
    }
    var discount = Number(state.discountPercent);
    if (isNaN(discount) || discount < 0 || discount > 100) {
      errors.push("Discount must be between 0 and 100%.");
    }
    var named = state.items.filter(function (i) { return i.name; });
    if (!named.length) errors.push("Add at least one item with a name.");
    state.items.forEach(function (item, i) {
      if (!item.name) return;
      if (!(item.qty > 0)) errors.push("Item " + (i + 1) + ": quantity must be more than 0.");
      if (!(item.rate >= 0)) errors.push("Item " + (i + 1) + ": rate cannot be negative.");
      if (isNaN(item.gstPercent) || item.gstPercent < 0 || item.gstPercent > 100) {
        errors.push("Item " + (i + 1) + ": GST % must be between 0 and 100.");
      }
    });
    return errors;
  }

  function update() {
    var state = readState();
    var result = Logic.calculateInvoice(state.items, {
      discountPercent: Number(state.discountPercent) || 0,
      taxMode: state.taxMode,
      roundOff: state.roundOff
    });
    renderPreview(state, result);
    saveDraft();
    return { state: state, result: result };
  }

  /* ---------------- Buttons ---------------- */

  var SAMPLE = {
    sellerName: "Royal Web Service",
    sellerGstin: "",
    sellerAddress: "Gorakhpur, Uttar Pradesh",
    sellerPhone: "",
    sellerEmail: "",
    buyerName: "Sample Customer",
    buyerGstin: "",
    buyerAddress: "Sample address, Gorakhpur",
    invoiceNumber: "INV-001",
    invoiceDate: todayISO(),
    dueDate: "",
    taxMode: "intra",
    discountPercent: "0",
    roundOff: true,
    notes: "Payment within 7 days. Thank you for your business.",
    items: [
      { name: "Website Development", hsn: "998314", qty: 1, rate: 9999, gstPercent: 18 },
      { name: "Domain (1 year)", hsn: "998315", qty: 1, rate: 999, gstPercent: 18 }
    ]
  };

  function blankState() {
    var state = { items: [{}], roundOff: true, taxMode: "intra", discountPercent: "0",
      invoiceNumber: "INV-001", invoiceDate: todayISO() };
    TEXT_FIELDS.forEach(function (id) { if (!(id in state)) state[id] = ""; });
    return state;
  }

  el("btnAddItem").addEventListener("click", function () {
    addItemRow({});
    update();
    var inputs = el("itemsContainer").querySelectorAll('[data-field="name"]');
    if (inputs.length) inputs[inputs.length - 1].focus();
  });

  el("btnSample").addEventListener("click", function () {
    writeState(JSON.parse(JSON.stringify(SAMPLE)));
    hideError();
    update();
  });

  el("btnClear").addEventListener("click", function () {
    if (!window.confirm("Clear the whole invoice and delete the saved draft on this device?")) return;
    try { localStorage.removeItem(STORAGE_KEY); } catch (err) { /* storage unavailable */ }
    writeState(blankState());
    hideError();
    update();
  });

  function hideError() {
    el("formError").hidden = true;
    el("formError").textContent = "";
  }

  el("btnPrint").addEventListener("click", function () {
    var current = update();
    var errors = validate(current.state);
    if (errors.length) {
      var box = el("formError");
      box.textContent = errors.join(" ");
      box.hidden = false;
      box.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    hideError();
    window.print();
  });


  /* ---------------- Backup export / import (JSON, on-device) ---------------- */
  el("btnExport").addEventListener("click", function () {
    var backup = { app: "gst-invoice-generator", version: 1, exportedAt: new Date().toISOString(), draft: readState() };
    var blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "gst-invoice-backup-" + todayISO() + ".json";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    el("draftStatus").textContent = "Backup exported. Keep the JSON file safe.";
  });
  el("btnImport").addEventListener("click", function () { el("importFile").click(); });
  el("importFile").addEventListener("change", function () {
    var file = el("importFile").files[0];
    if (!file) return;
    file.text().then(function (text) {
      var data = JSON.parse(text);
      var state = data && data.draft ? data.draft : data;
      if (!state || typeof state !== "object" || !Array.isArray(state.items)) throw new Error("bad backup");
      writeState(state); hideError(); update();
      el("draftStatus").textContent = "Backup imported and saved on this device.";
    }).catch(function () {
      el("draftStatus").textContent = "That file is not a valid GST Invoice backup.";
    });
    el("importFile").value = "";
  });

  TEXT_FIELDS.forEach(function (id) {
    el(id).addEventListener("input", update);
    el(id).addEventListener("change", update);
  });
  el("roundOff").addEventListener("change", update);
  el("invoiceForm").addEventListener("submit", function (e) { e.preventDefault(); });

  /* ---------------- Start: restore draft or blank ---------------- */
  var draft = loadDraft();
  writeState(draft || blankState());
  update();
})();
