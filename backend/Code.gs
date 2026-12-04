/**
 * MOROKOT Mini POS - Google Apps Script Backend (Code.gs)
 * Database: Google Sheets (6 Tabs: Products, Sales, Sale_Items, Stock_Logs, Settings, Users)
 * Storage: Google Drive Folder (POS_Product_Images)
 */

const SHEET_NAMES = {
  PRODUCTS: 'Products',
  SALES: 'Sales',
  SALE_ITEMS: 'Sale_Items',
  STOCK_LOGS: 'Stock_Logs',
  SETTINGS: 'Settings',
  USERS: 'Users'
};

const HEADERS = {
  Products: ['id', 'barcode', 'name', 'category', 'unit', 'cost_price', 'sell_price', 'stock_qty', 'min_stock', 'image_url', 'status', 'updated_at'],
  Sales: ['id', 'client_sale_id', 'sale_date', 'cashier', 'subtotal_usd', 'discount_usd', 'total_usd', 'total_khr', 'exchange_rate', 'payment_method', 'paid_usd', 'paid_khr', 'change_usd', 'change_khr', 'total_cost_usd', 'profit_usd', 'status', 'void_reason', 'note'],
  Sale_Items: ['id', 'sale_id', 'product_id', 'product_name', 'qty', 'unit_price', 'unit_cost', 'line_total'],
  Stock_Logs: ['id', 'product_id', 'product_name', 'type', 'qty_change', 'before_qty', 'after_qty', 'ref_id', 'user', 'created_at'],
  Settings: ['key', 'value'],
  Users: ['username', 'password_hash', 'role', 'full_name']
};

const DRIVE_FOLDER_NAME = 'POS_Product_Images';
const SESSION_PREFIX = 'SESS_';
const SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

/* ============================================================================
 * HTTP ENTRY POINTS
 * ========================================================================== */

function doGet(e) {
  try {
    const params = (e && e.parameter) ? e.parameter : {};
    const action = params.action || 'ping';

    switch (action) {
      case 'ping':
        return jsonResponse({ ok: true, message: 'POS Backend Ready', timestamp: new Date().toISOString() });
      case 'setup':
        return jsonResponse(setupDatabase());
      case 'getProducts':
        return jsonResponse({ ok: true, data: getSheetObjects(SHEET_NAMES.PRODUCTS) });
      case 'getSales':
        return jsonResponse({ ok: true, data: getSalesFiltered(params) });
      case 'getSaleItems':
        return jsonResponse({ ok: true, data: getSaleItemsFiltered(params.sale_id) });
      case 'getStockLogs':
        return jsonResponse({ ok: true, data: getStockLogsFiltered(params) });
      case 'getSettings':
        return jsonResponse({ ok: true, data: getSettingsObject() });
      default:
        return jsonResponse({ ok: false, error: 'Unknown GET action: ' + action });
    }
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message || String(err) });
  }
}

function doPost(e) {
  try {
    const raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    const payload = JSON.parse(raw);
    const action = payload.action || '';

    switch (action) {
      case 'login':
        return jsonResponse(handleLogin(payload));
      case 'changePassword':
        return jsonResponse(handleChangePassword(payload));
      case 'getUsers':
        return jsonResponse(handleGetUsers(payload));
      case 'saveUser':
        return jsonResponse(handleSaveUser(payload));
      case 'createSale':
        return jsonResponse(handleCreateSale(payload));
      case 'voidSale':
        return jsonResponse(handleVoidSale(payload));
      case 'addProduct':
        return jsonResponse(handleAddProduct(payload));
      case 'updateProduct':
        return jsonResponse(handleUpdateProduct(payload));
      case 'deleteProduct':
        return jsonResponse(handleDeleteProduct(payload));
      case 'uploadProductImage':
        return jsonResponse(handleUploadProductImage(payload));
      case 'stockIn':
        return jsonResponse(handleStockIn(payload));
      case 'adjustStock':
        return jsonResponse(handleAdjustStock(payload));
      case 'saveSettings':
        return jsonResponse(handleSaveSettings(payload));
      default:
        return jsonResponse({ ok: false, error: 'Unknown POST action: ' + action });
    }
  } catch (err) {
    return jsonResponse({ ok: false, error: err.message || String(err) });
  }
}

/* ============================================================================
 * SETUP & INITIALIZATION
 * ========================================================================== */

function setupDatabase() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const created = [];

  Object.keys(HEADERS).forEach(function(sheetName) {
    let sheet = ss.getSheetByName(sheetName);
    if (!sheet) {
      sheet = ss.insertSheet(sheetName);
      sheet.appendRow(HEADERS[sheetName]);
      sheet.getRange(1, 1, 1, HEADERS[sheetName].length).setFontWeight('bold');
      sheet.setFrozenRows(1);
      created.push(sheetName);
    } else if (sheet.getLastRow() === 0) {
      sheet.appendRow(HEADERS[sheetName]);
      sheet.getRange(1, 1, 1, HEADERS[sheetName].length).setFontWeight('bold');
      sheet.setFrozenRows(1);
    }
  });

  // Seed default Settings if empty
  const settingsSheet = ss.getSheetByName(SHEET_NAMES.SETTINGS);
  if (settingsSheet.getLastRow() <= 1) {
    const defaults = [
      ['shop_name', 'ស្រី ទូច POS'],
      ['shop_phone', '012 345 678'],
      ['shop_address', 'Phnom Penh, Cambodia'],
      ['exchange_rate', '4100'],
      ['receipt_footer', 'សូមអរគុណ! Thank you for shopping!'],
      ['printer_width', '80mm']
    ];
    defaults.forEach(function(row) { settingsSheet.appendRow(row); });
  }

  // Seed default Users if empty (admin/admin123, cashier/cashier123)
  const usersSheet = ss.getSheetByName(SHEET_NAMES.USERS);
  if (usersSheet.getLastRow() <= 1) {
    usersSheet.appendRow(['admin', sha256Hex('admin123'), 'admin', 'Administrator']);
    usersSheet.appendRow(['cashier', sha256Hex('cashier123'), 'cashier', 'Cashier 1']);
  }

  // Seed sample Products if empty
  const productsSheet = ss.getSheetByName(SHEET_NAMES.PRODUCTS);
  if (productsSheet.getLastRow() <= 1) {
    const now = new Date().toISOString();
    const samples = [
      ['PRD_00000001', '8850123400001', 'កូកាកូឡា (Coca-Cola 330ml)', 'ភេសជ្ជៈ', 'កំប៉ុង', 0.45, 0.75, 48, 10, '', 'ACTIVE', now],
      ['PRD_00000002', '8850123400002', 'ស្ទីងក្រហម (Sting Red)', 'ភេសជ្ជៈ', 'ដប', 0.45, 0.75, 4, 10, '', 'ACTIVE', now],
      ['PRD_00000003', '8850123400003', 'ទឹកសុទ្ធដាសានី (Dasani 500ml)', 'ភេសជ្ជៈ', 'ដប', 0.18, 0.35, 72, 12, '', 'ACTIVE', now],
      ['PRD_00000004', '8850123400004', 'កាហ្វេដប Amazon Iced', 'ភេសជ្ជៈ', 'ដប', 1.00, 1.50, 16, 5, '', 'ACTIVE', now],
      ['PRD_00000005', '8850123400005', 'មីម៉ាម៉ា រសជាតិធម្មតា (Mama)', 'គ្រឿងទេស', 'កញ្ចប់', 0.25, 0.40, 60, 15, '', 'ACTIVE', now],
      ['PRD_00000006', '8850123400006', 'ទឹកត្រីកោះកុង 700ml', 'គ្រឿងទេស', 'ដប', 1.35, 2.00, 3, 5, '', 'ACTIVE', now],
      ['PRD_00000007', '8850123400007', 'ប្រេងឆា Simply 1L', 'គ្រឿងទេស', 'ដប', 2.10, 2.80, 14, 5, '', 'ACTIVE', now],
      ['PRD_00000008', '8850123400008', 'សាប៊ូកក់សក់ Clear Men', 'គ្រឿងសម្អាង', 'ដប', 3.40, 4.50, 9, 4, '', 'ACTIVE', now],
      ['PRD_00000009', '8850123400009', 'ថ្នាំដុសធ្មេញ Colgate 150g', 'គ្រឿងសម្អាង', 'ប្រអប់', 1.50, 2.25, 2, 5, '', 'ACTIVE', now],
      ['PRD_00000010', '8850123400010', 'ដំឡូងបំពង Lay\'s Classic', 'នំចំណី', 'កញ្ចប់', 0.85, 1.25, 22, 6, '', 'ACTIVE', now],
      ['PRD_00000011', '8850123400011', 'នំ Oreo វ៉ានីឡា', 'នំចំណី', 'កញ្ចប់', 0.65, 1.00, 18, 6, '', 'ACTIVE', now],
      ['PRD_00000012', '8850123400012', 'សូកូឡា KitKat 4F', 'នំចំណី', 'ដុំ', 0.75, 1.10, 5, 6, '', 'ACTIVE', now]
    ];
    samples.forEach(function(row) { productsSheet.appendRow(row); });
  }

  return { ok: true, message: 'Setup completed', created_sheets: created };
}

/* ============================================================================
 * AUTHENTICATION & SESSION TOKENS
 * ========================================================================== */

function handleLogin(payload) {
  const username = String(payload.username || '').trim();
  let passwordHash = String(payload.password_hash || '').trim().toLowerCase();
  if (!passwordHash && payload.password) {
    passwordHash = sha256Hex(String(payload.password));
  }

  if (!username || !passwordHash) {
    return { ok: false, error: 'Username and password are required' };
  }

  const users = getSheetObjects(SHEET_NAMES.USERS);
  const found = users.find(function(u) {
    return String(u.username).trim() === username &&
           String(u.password_hash).trim().toLowerCase() === passwordHash;
  });

  if (!found) {
    return { ok: false, error: 'Invalid username or password' };
  }

  const token = sha256Hex(Utilities.getUuid() + ':' + username + ':' + Date.now());
  const sessionData = {
    username: found.username,
    role: found.role,
    full_name: found.full_name,
    exp: Date.now() + SESSION_TTL_MS
  };

  const props = PropertiesService.getScriptProperties();
  cleanupExpiredSessions(props);
  props.setProperty(SESSION_PREFIX + token, JSON.stringify(sessionData));

  return {
    ok: true,
    session_token: token,
    user: {
      username: found.username,
      role: found.role,
      full_name: found.full_name
    }
  };
}

function validateSession(token) {
  if (!token) return null;
  const props = PropertiesService.getScriptProperties();
  const raw = props.getProperty(SESSION_PREFIX + String(token).trim());
  if (!raw) return null;
  try {
    const sess = JSON.parse(raw);
    if (!sess || !sess.exp || Date.now() > sess.exp) {
      props.deleteProperty(SESSION_PREFIX + String(token).trim());
      return null;
    }
    return sess;
  } catch (e) {
    return null;
  }
}

function requireSession(payload) {
  const sess = validateSession(payload.session_token);
  if (!sess) {
    throw new Error('Unauthorized: Invalid or expired session_token. Please login again.');
  }
  return sess;
}

function requireAdmin(payload) {
  const sess = requireSession(payload);
  if (String(sess.role || '').toLowerCase() !== 'admin') {
    throw new Error('Forbidden: Admin permission required.');
  }
  return sess;
}

function handleChangePassword(payload) {
  const sess = requireSession(payload);
  var oldHash = String(payload.old_password_hash || '').trim().toLowerCase();
  var newHash = String(payload.new_password_hash || '').trim().toLowerCase();
  if (!oldHash && payload.old_password) oldHash = sha256Hex(String(payload.old_password));
  if (!newHash && payload.new_password) newHash = sha256Hex(String(payload.new_password));

  if (!oldHash || !newHash) {
    return { ok: false, error: 'Old and new password are required' };
  }

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_NAMES.USERS);
  const data = sheet.getDataRange().getValues();
  const idx = indexMap(data[0]);

  for (var r = 1; r < data.length; r++) {
    if (String(data[r][idx.username]).trim() === String(sess.username).trim()) {
      if (String(data[r][idx.password_hash]).trim().toLowerCase() !== oldHash) {
        return { ok: false, error: 'ពាក្យសម្ងាត់ចាស់មិនត្រឹមត្រូវទេ (Incorrect old password)' };
      }
      sheet.getRange(r + 1, idx.password_hash + 1).setValue(newHash);
      return { ok: true, message: 'Password updated successfully' };
    }
  }
  return { ok: false, error: 'User not found' };
}

function handleGetUsers(payload) {
  requireAdmin(payload);
  const users = getSheetObjects(SHEET_NAMES.USERS).map(function(u) {
    return {
      username: u.username,
      role: u.role,
      full_name: u.full_name
    };
  });
  return { ok: true, data: users };
}

function handleSaveUser(payload) {
  requireAdmin(payload);
  const username = String(payload.username || '').trim();
  const fullName = String(payload.full_name || username).trim();
  const role = String(payload.role || 'cashier').toLowerCase() === 'admin' ? 'admin' : 'cashier';
  var passwordHash = String(payload.password_hash || '').trim().toLowerCase();
  if (!passwordHash && payload.password) passwordHash = sha256Hex(String(payload.password));

  if (!username) return { ok: false, error: 'Username is required' };

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_NAMES.USERS);
  const data = sheet.getDataRange().getValues();
  const idx = indexMap(data[0]);

  for (var r = 1; r < data.length; r++) {
    if (String(data[r][idx.username]).trim() === username) {
      data[r][idx.role] = role;
      data[r][idx.full_name] = fullName;
      if (passwordHash) data[r][idx.password_hash] = passwordHash;
      sheet.getRange(r + 1, 1, 1, data[0].length).setValues([data[r]]);
      return { ok: true, updated: true, username: username };
    }
  }

  if (!passwordHash) return { ok: false, error: 'Password is required for new user' };
  sheet.appendRow([username, passwordHash, role, fullName]);
  return { ok: true, created: true, username: username };
}

function cleanupExpiredSessions(props) {
  try {
    const all = props.getProperties();
    const now = Date.now();
    Object.keys(all).forEach(function(k) {
      if (k.indexOf(SESSION_PREFIX) === 0) {
        try {
          const obj = JSON.parse(all[k]);
          if (!obj.exp || now > obj.exp) props.deleteProperty(k);
        } catch (e) {
          props.deleteProperty(k);
        }
      }
    });
  } catch (e) {
    // Non-fatal cleanup error
  }
}

/* ============================================================================
 * SALES & IDEMPOTENT CHECKOUT + SAFE VOIDING
 * ========================================================================== */

function handleCreateSale(payload) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) {
    return { ok: false, error: 'Server busy. Please retry.' };
  }

  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const salesSheet = ss.getSheetByName(SHEET_NAMES.SALES);
    const itemsSheet = ss.getSheetByName(SHEET_NAMES.SALE_ITEMS);
    const productsSheet = ss.getSheetByName(SHEET_NAMES.PRODUCTS);
    const logsSheet = ss.getSheetByName(SHEET_NAMES.STOCK_LOGS);

    const clientSaleId = String(payload.client_sale_id || '').trim();
    if (!clientSaleId) {
      return { ok: false, error: 'client_sale_id (UUID) is required for idempotency' };
    }

    // 1. Idempotency check
    const existingSales = getSheetObjects(SHEET_NAMES.SALES);
    const dup = existingSales.find(function(s) {
      return String(s.client_sale_id).trim() === clientSaleId;
    });
    if (dup) {
      return {
        ok: true,
        duplicate: true,
        sale_id: dup.id,
        message: 'Duplicate sale ignored (idempotent)'
      };
    }

    const items = payload.items || [];
    if (!Array.isArray(items) || items.length === 0) {
      return { ok: false, error: 'Sale must contain at least one item' };
    }

    const now = new Date();
    const nowIso = payload.sale_date || now.toISOString();
    const saleId = payload.id || generateInvoiceId(existingSales, now);
    const cashier = String(payload.cashier || 'Cashier');
    const exchangeRate = Number(payload.exchange_rate || 4100);

    // Load products map for stock deduction & cost calculation
    const prodData = productsSheet.getDataRange().getValues();
    const prodHeaders = prodData[0];
    const colIdx = indexMap(prodHeaders);
    const prodRowMap = {};
    for (var r = 1; r < prodData.length; r++) {
      var pid = String(prodData[r][colIdx.id]);
      prodRowMap[pid] = r; // 0-based index in prodData
    }

    var totalCostUsd = 0;
    const saleItemRows = [];
    const stockLogRows = [];

    items.forEach(function(item) {
      const pid = String(item.product_id);
      const qty = Number(item.qty || 0);
      const unitPrice = Number(item.unit_price || 0);
      const rowIndex = prodRowMap[pid];

      var unitCost = Number(item.unit_cost || 0);
      var prodName = String(item.product_name || '');

      if (rowIndex !== undefined) {
        const pRow = prodData[rowIndex];
        if (!unitCost) unitCost = Number(pRow[colIdx.cost_price] || 0);
        if (!prodName) prodName = String(pRow[colIdx.name] || '');

        const beforeQty = Number(pRow[colIdx.stock_qty] || 0);
        const afterQty = beforeQty - qty;
        prodData[rowIndex][colIdx.stock_qty] = afterQty;
        prodData[rowIndex][colIdx.updated_at] = nowIso;

        stockLogRows.push([
          'LOG_' + shortUid(),
          pid,
          prodName,
          'OUT',
          -qty,
          beforeQty,
          afterQty,
          saleId,
          cashier,
          nowIso
        ]);
      }

      const lineTotal = round2(qty * unitPrice);
      totalCostUsd += round2(qty * unitCost);

      saleItemRows.push([
        'ITEM_' + shortUid(),
        saleId,
        pid,
        prodName,
        qty,
        unitPrice,
        unitCost,
        lineTotal
      ]);
    });

    const subtotalUsd = round2(Number(payload.subtotal_usd || 0));
    const discountUsd = round2(Number(payload.discount_usd || 0));
    const totalUsd = round2(Number(payload.total_usd !== undefined ? payload.total_usd : Math.max(0, subtotalUsd - discountUsd)));
    const totalKhr = roundKhr(Number(payload.total_khr !== undefined ? payload.total_khr : totalUsd * exchangeRate));
    const paymentMethod = String(payload.payment_method || 'Cash');
    const paidUsd = round2(Number(payload.paid_usd || 0));
    const paidKhr = roundKhr(Number(payload.paid_khr || 0));
    const changeUsd = round2(Number(payload.change_usd || 0));
    const changeKhr = roundKhr(Number(payload.change_khr !== undefined ? payload.change_khr : changeUsd * exchangeRate));
    const profitUsd = round2(totalUsd - totalCostUsd);
    const note = String(payload.note || '');

    // Write Sales header
    salesSheet.appendRow([
      saleId,
      clientSaleId,
      nowIso,
      cashier,
      subtotalUsd,
      discountUsd,
      totalUsd,
      totalKhr,
      exchangeRate,
      paymentMethod,
      paidUsd,
      paidKhr,
      changeUsd,
      changeKhr,
      round2(totalCostUsd),
      profitUsd,
      'COMPLETED',
      '',
      note
    ]);

    // Write Sale_Items
    if (saleItemRows.length > 0) {
      itemsSheet.getRange(itemsSheet.getLastRow() + 1, 1, saleItemRows.length, saleItemRows[0].length)
        .setValues(saleItemRows);
    }

    // Batch update Products stock
    if (prodData.length > 1) {
      productsSheet.getRange(1, 1, prodData.length, prodData[0].length).setValues(prodData);
    }

    // Write Stock_Logs
    if (stockLogRows.length > 0) {
      logsSheet.getRange(logsSheet.getLastRow() + 1, 1, stockLogRows.length, stockLogRows[0].length)
        .setValues(stockLogRows);
    }

    return {
      ok: true,
      duplicate: false,
      sale_id: saleId,
      client_sale_id: clientSaleId
    };
  } finally {
    lock.releaseLock();
  }
}

function handleVoidSale(payload) {
  const sess = requireAdmin(payload);
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) {
    return { ok: false, error: 'Server busy. Please retry.' };
  }

  try {
    const saleId = String(payload.sale_id || '').trim();
    const voidReason = String(payload.void_reason || 'Voided by ' + sess.username).trim();
    if (!saleId) return { ok: false, error: 'sale_id is required' };

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const salesSheet = ss.getSheetByName(SHEET_NAMES.SALES);
    const salesData = salesSheet.getDataRange().getValues();
    const sIdx = indexMap(salesData[0]);

    var saleRowNum = -1;
    for (var i = 1; i < salesData.length; i++) {
      if (String(salesData[i][sIdx.id]).trim() === saleId) {
        saleRowNum = i;
        break;
      }
    }
    if (saleRowNum === -1) {
      return { ok: false, error: 'Sale not found: ' + saleId };
    }
    if (String(salesData[saleRowNum][sIdx.status]).toUpperCase() === 'VOIDED') {
      return { ok: true, already_voided: true, sale_id: saleId };
    }

    // Mark VOIDED without deleting row
    salesData[saleRowNum][sIdx.status] = 'VOIDED';
    salesData[saleRowNum][sIdx.void_reason] = voidReason;
    salesSheet.getRange(saleRowNum + 1, 1, 1, salesData[0].length).setValues([salesData[saleRowNum]]);

    // Restore stock from Sale_Items
    const saleItems = getSaleItemsFiltered(saleId);
    const productsSheet = ss.getSheetByName(SHEET_NAMES.PRODUCTS);
    const logsSheet = ss.getSheetByName(SHEET_NAMES.STOCK_LOGS);
    const prodData = productsSheet.getDataRange().getValues();
    const pIdx = indexMap(prodData[0]);
    const nowIso = new Date().toISOString();
    const voidLogRows = [];

    saleItems.forEach(function(item) {
      const pid = String(item.product_id);
      const qty = Number(item.qty || 0);
      for (var r = 1; r < prodData.length; r++) {
        if (String(prodData[r][pIdx.id]) === pid) {
          const beforeQty = Number(prodData[r][pIdx.stock_qty] || 0);
          const afterQty = beforeQty + qty;
          prodData[r][pIdx.stock_qty] = afterQty;
          prodData[r][pIdx.updated_at] = nowIso;

          voidLogRows.push([
            'LOG_' + shortUid(),
            pid,
            String(prodData[r][pIdx.name] || item.product_name),
            'VOID',
            qty,
            beforeQty,
            afterQty,
            saleId,
            sess.username,
            nowIso
          ]);
          break;
        }
      }
    });

    if (prodData.length > 1) {
      productsSheet.getRange(1, 1, prodData.length, prodData[0].length).setValues(prodData);
    }
    if (voidLogRows.length > 0) {
      logsSheet.getRange(logsSheet.getLastRow() + 1, 1, voidLogRows.length, voidLogRows[0].length)
        .setValues(voidLogRows);
    }

    return { ok: true, sale_id: saleId, status: 'VOIDED' };
  } finally {
    lock.releaseLock();
  }
}

/* ============================================================================
 * PRODUCTS, STOCK-IN & DRIVE IMAGE UPLOAD
 * ========================================================================== */

function handleAddProduct(payload) {
  requireSession(payload);
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return { ok: false, error: 'Server busy' };

  try {
    const p = payload.product || payload;
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(SHEET_NAMES.PRODUCTS);
    const id = p.id || ('PRD_' + shortUid());
    const nowIso = new Date().toISOString();

    const row = [
      id,
      String(p.barcode || ''),
      String(p.name || ''),
      String(p.category || 'ទូទៅ'),
      String(p.unit || 'ឯកតា'),
      Number(p.cost_price || 0),
      Number(p.sell_price || 0),
      Number(p.stock_qty || 0),
      Number(p.min_stock || 5),
      String(p.image_url || ''),
      String(p.status || 'ACTIVE'),
      nowIso
    ];
    sheet.appendRow(row);
    return { ok: true, id: id, updated_at: nowIso };
  } finally {
    lock.releaseLock();
  }
}

function handleUpdateProduct(payload) {
  requireSession(payload);
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return { ok: false, error: 'Server busy' };

  try {
    const p = payload.product || payload;
    const id = String(p.id || '').trim();
    if (!id) return { ok: false, error: 'Product id is required' };

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(SHEET_NAMES.PRODUCTS);
    const data = sheet.getDataRange().getValues();
    const idx = indexMap(data[0]);
    const nowIso = new Date().toISOString();

    for (var r = 1; r < data.length; r++) {
      if (String(data[r][idx.id]).trim() === id) {
        if (p.barcode !== undefined) data[r][idx.barcode] = String(p.barcode);
        if (p.name !== undefined) data[r][idx.name] = String(p.name);
        if (p.category !== undefined) data[r][idx.category] = String(p.category);
        if (p.unit !== undefined) data[r][idx.unit] = String(p.unit);
        if (p.cost_price !== undefined) data[r][idx.cost_price] = Number(p.cost_price);
        if (p.sell_price !== undefined) data[r][idx.sell_price] = Number(p.sell_price);
        if (p.stock_qty !== undefined) data[r][idx.stock_qty] = Number(p.stock_qty);
        if (p.min_stock !== undefined) data[r][idx.min_stock] = Number(p.min_stock);
        if (p.image_url !== undefined) data[r][idx.image_url] = String(p.image_url);
        if (p.status !== undefined) data[r][idx.status] = String(p.status);
        data[r][idx.updated_at] = nowIso;

        sheet.getRange(r + 1, 1, 1, data[0].length).setValues([data[r]]);
        return { ok: true, id: id, updated_at: nowIso };
      }
    }
    return { ok: false, error: 'Product not found: ' + id };
  } finally {
    lock.releaseLock();
  }
}

function handleDeleteProduct(payload) {
  requireAdmin(payload);
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return { ok: false, error: 'Server busy' };

  try {
    const id = String(payload.id || '').trim();
    if (!id) return { ok: false, error: 'Product id is required' };

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(SHEET_NAMES.PRODUCTS);
    const data = sheet.getDataRange().getValues();
    const idx = indexMap(data[0]);

    for (var r = 1; r < data.length; r++) {
      if (String(data[r][idx.id]).trim() === id) {
        data[r][idx.status] = 'INACTIVE';
        data[r][idx.updated_at] = new Date().toISOString();
        sheet.getRange(r + 1, 1, 1, data[0].length).setValues([data[r]]);
        return { ok: true, id: id, status: 'INACTIVE' };
      }
    }
    return { ok: false, error: 'Product not found: ' + id };
  } finally {
    lock.releaseLock();
  }
}

function handleUploadProductImage(payload) {
  requireSession(payload);
  var base64Data = String(payload.base64 || '');
  if (!base64Data) return { ok: false, error: 'Missing image base64 data' };

  // Strip data URI prefix if present
  const commaIdx = base64Data.indexOf(',');
  if (commaIdx !== -1) {
    base64Data = base64Data.substring(commaIdx + 1);
  }

  const mimeType = String(payload.mimeType || 'image/jpeg');
  const filename = String(payload.filename || ('prd_' + Date.now() + '.jpg'));
  const decoded = Utilities.base64Decode(base64Data);
  const blob = Utilities.newBlob(decoded, mimeType, filename);

  const folder = getOrCreateDriveFolder(DRIVE_FOLDER_NAME);
  const file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

  const fileId = file.getId();
  return {
    ok: true,
    file_id: fileId,
    image_url: 'https://lh3.googleusercontent.com/d/' + fileId
  };
}

function handleStockIn(payload) {
  return updateStockInternal(payload, 'IN');
}

function handleAdjustStock(payload) {
  return updateStockInternal(payload, 'ADJUST');
}

function updateStockInternal(payload, logType) {
  const sess = requireSession(payload);
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return { ok: false, error: 'Server busy' };

  try {
    const productId = String(payload.product_id || '').trim();
    const qtyDelta = Number(payload.qty_change !== undefined ? payload.qty_change : payload.qty || 0);
    const refId = String(payload.ref_id || payload.note || logType).trim();
    const newCost = payload.cost_price !== undefined && payload.cost_price !== '' ? Number(payload.cost_price) : null;

    if (!productId) return { ok: false, error: 'product_id is required' };

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const prodSheet = ss.getSheetByName(SHEET_NAMES.PRODUCTS);
    const logSheet = ss.getSheetByName(SHEET_NAMES.STOCK_LOGS);
    const data = prodSheet.getDataRange().getValues();
    const idx = indexMap(data[0]);
    const nowIso = new Date().toISOString();

    for (var r = 1; r < data.length; r++) {
      if (String(data[r][idx.id]).trim() === productId) {
        const beforeQty = Number(data[r][idx.stock_qty] || 0);
        var afterQty = beforeQty + qtyDelta;
        var actualDelta = qtyDelta;

        if (logType === 'ADJUST' && payload.new_qty !== undefined) {
          afterQty = Number(payload.new_qty);
          actualDelta = afterQty - beforeQty;
        }

        data[r][idx.stock_qty] = afterQty;
        if (newCost !== null && !isNaN(newCost)) {
          data[r][idx.cost_price] = newCost;
        }
        data[r][idx.updated_at] = nowIso;

        prodSheet.getRange(r + 1, 1, 1, data[0].length).setValues([data[r]]);
        logSheet.appendRow([
          'LOG_' + shortUid(),
          productId,
          String(data[r][idx.name]),
          logType,
          actualDelta,
          beforeQty,
          afterQty,
          refId,
          sess.username,
          nowIso
        ]);

        return { ok: true, product_id: productId, before_qty: beforeQty, after_qty: afterQty };
      }
    }
    return { ok: false, error: 'Product not found: ' + productId };
  } finally {
    lock.releaseLock();
  }
}

/* ============================================================================
 * SETTINGS
 * ========================================================================== */

function getSettingsObject() {
  const rows = getSheetObjects(SHEET_NAMES.SETTINGS);
  const obj = {
    shop_name: 'ស្រី ទូច POS',
    shop_phone: '012 345 678',
    shop_address: 'Phnom Penh, Cambodia',
    exchange_rate: 4100,
    receipt_footer: 'សូមអរគុណ! Thank you for shopping!',
    printer_width: '80mm',
    qr_aba_url: '',
    qr_acleda_url: '',
    qr_wing_url: ''
  };
  rows.forEach(function(r) {
    if (r.key) {
      obj[r.key] = r.key === 'exchange_rate' ? Number(r.value) : r.value;
    }
  });
  return obj;
}

function handleSaveSettings(payload) {
  requireAdmin(payload);
  const settings = payload.settings || payload;
  const allowedKeys = ['shop_name', 'shop_phone', 'shop_address', 'exchange_rate', 'receipt_footer', 'printer_width', 'qr_aba_url', 'qr_acleda_url', 'qr_wing_url'];

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_NAMES.SETTINGS);
  const data = sheet.getDataRange().getValues();
  const keyRowMap = {};
  for (var r = 1; r < data.length; r++) {
    keyRowMap[String(data[r][0])] = r + 1;
  }

  allowedKeys.forEach(function(k) {
    if (settings[k] !== undefined) {
      const val = String(settings[k]);
      if (keyRowMap[k]) {
        sheet.getRange(keyRowMap[k], 2).setValue(val);
      } else {
        sheet.appendRow([k, val]);
      }
    }
  });

  return { ok: true, data: getSettingsObject() };
}

/* ============================================================================
 * QUERY HELPERS
 * ========================================================================== */

function getSalesFiltered(params) {
  var rows = getSheetObjects(SHEET_NAMES.SALES);
  if (params.date) {
    const target = String(params.date).slice(0, 10);
    rows = rows.filter(function(r) {
      return String(r.sale_date || '').slice(0, 10) === target;
    });
  }
  if (params.start_date && params.end_date) {
    const start = String(params.start_date).slice(0, 10);
    const end = String(params.end_date).slice(0, 10);
    rows = rows.filter(function(r) {
      const d = String(r.sale_date || '').slice(0, 10);
      return d >= start && d <= end;
    });
  }
  return rows.reverse(); // Newest first
}

function getSaleItemsFiltered(saleId) {
  const rows = getSheetObjects(SHEET_NAMES.SALE_ITEMS);
  if (!saleId) return rows;
  return rows.filter(function(r) {
    return String(r.sale_id).trim() === String(saleId).trim();
  });
}

function getStockLogsFiltered(params) {
  var rows = getSheetObjects(SHEET_NAMES.STOCK_LOGS).reverse();
  const limit = Number(params.limit || 200);
  if (limit > 0 && rows.length > limit) {
    rows = rows.slice(0, limit);
  }
  return rows;
}

function getSheetObjects(sheetName) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) return [];
  const data = sheet.getDataRange().getValues();
  if (data.length <= 1) return [];
  const headers = data[0];
  const list = [];
  for (var r = 1; r < data.length; r++) {
    var obj = {};
    for (var c = 0; c < headers.length; c++) {
      obj[headers[c]] = data[r][c];
    }
    list.push(obj);
  }
  return list;
}

function getOrCreateDriveFolder(name) {
  const folders = DriveApp.getFoldersByName(name);
  if (folders.hasNext()) return folders.next();
  return DriveApp.createFolder(name);
}

function generateInvoiceId(existingSales, dateObj) {
  const y = dateObj.getFullYear();
  const m = ('0' + (dateObj.getMonth() + 1)).slice(-2);
  const d = ('0' + dateObj.getDate()).slice(-2);
  const prefix = 'INV_' + y + m + d + '_';
  var count = 0;
  existingSales.forEach(function(s) {
    if (String(s.id).indexOf(prefix) === 0) count++;
  });
  const seq = ('000' + (count + 1)).slice(-3);
  return prefix + seq;
}

function indexMap(headers) {
  const map = {};
  for (var i = 0; i < headers.length; i++) {
    map[String(headers[i]).trim()] = i;
  }
  return map;
}

function sha256Hex(str) {
  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, str, Utilities.Charset.UTF_8);
  return digest.map(function(b) {
    var v = (b < 0 ? b + 256 : b).toString(16);
    return v.length === 1 ? '0' + v : v;
  }).join('');
}

function shortUid() {
  return Utilities.getUuid().replace(/-/g, '').slice(0, 8);
}

function round2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

function roundKhr(n) {
  return Math.round(Number(n) / 100) * 100;
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
