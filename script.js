// ============================
// Data Layer
// ============================
const DB = {
    get(key, def) {
        try { const d = localStorage.getItem('gstore_' + key); return d ? JSON.parse(d) : def; }
        catch { return def; }
    },
    set(key, val) { localStorage.setItem('gstore_' + key, JSON.stringify(val)); },

    getProducts() { return this.get('products', []); },
    setProducts(p) { this.set('products', p); },

    getCategories() { return this.get('categories', []); },
    setCategories(c) { this.set('categories', c); },

    getSales() { return this.get('sales', []); },
    setSales(s) { this.set('sales', s); }
};

// ============================
// State
// ============================
let cart = [];

// ============================
// Utility
// ============================
function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

function today() {
    return new Date().toISOString().slice(0, 10);
}

function now() {
    return new Date().toLocaleString('ar-DZ');
}

function toast(msg, type = 'success') {
    const c = document.getElementById('toastContainer');
    const t = document.createElement('div');
    t.className = `toast toast-${type}`;
    t.innerHTML = `<i class="fas fa-${type === 'success' ? 'check-circle' : type === 'error' ? 'times-circle' : type === 'warning' ? 'exclamation-triangle' : 'info-circle'}"></i> ${msg}`;
    c.appendChild(t);
    setTimeout(() => { t.remove(); }, 3000);
}

// ============================
// Export / Import
// ============================
function exportData() {
    const data = {
        products: DB.getProducts(),
        categories: DB.getCategories(),
        sales: DB.getSales(),
        exportedAt: new Date().toISOString()
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'gstore-backup-' + today() + '.json';
    a.click();
    URL.revokeObjectURL(a.href);
    toast('تم تصدير البيانات بنجاح');
}

function importData(event) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function(e) {
        try {
            const data = JSON.parse(e.target.result);
            if (data.products) DB.setProducts(data.products);
            if (data.categories) DB.setCategories(data.categories);
            if (data.sales) DB.setSales(data.sales);
            toast('تم استيراد البيانات بنجاح');
            // Refresh current page
            document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
            document.querySelector('[data-page="dashboard"]').classList.add('active');
            document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
            document.getElementById('page-dashboard').classList.add('active');
            renderDashboard();
        } catch {
            toast('فشل استيراد الملف', 'error');
        }
    };
    reader.readAsText(file);
    event.target.value = '';
}

// ============================
// Navigation
// ============================
document.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', function(e) {
        e.preventDefault();
        const page = this.dataset.page;
        document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
        this.classList.add('active');
        document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
        document.getElementById('page-' + page).classList.add('active');
        if (page === 'dashboard') renderDashboard();
        if (page === 'products') renderProducts();
        if (page === 'sales') renderPOSProducts();
        if (page === 'inventory') renderInventory();
        if (page === 'categories') renderCategories();
        if (page === 'reports') renderReports();
        if (page === 'settings') renderSettings();
        if (window.innerWidth <= 768) document.getElementById('sidebar').classList.remove('open');
    });
});

document.getElementById('menuToggle').addEventListener('click', () => {
    document.getElementById('sidebar').classList.toggle('open');
});

document.getElementById('globalSearch').addEventListener('input', function() {
    const q = this.value.trim();
    if (q.length < 2) return;
    const products = DB.getProducts().filter(p =>
        p.name.includes(q) || p.code.includes(q) || (p.barcode && p.barcode.includes(q))
    );
    if (products.length > 0) {
        document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
        document.querySelector('[data-page="products"]').classList.add('active');
        document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
        document.getElementById('page-products').classList.add('active');
        document.getElementById('productSearch').value = q;
        renderProducts();
    }
});

// ============================
// Dashboard
// ============================
function renderDashboard() {
    const products = DB.getProducts();
    const sales = DB.getSales();
    const todaySales = sales.filter(s => s.date === today());

    document.getElementById('statProducts').textContent = products.length;
    document.getElementById('statLowStock').textContent = products.filter(p => p.stock <= p.minStock).length;
    document.getElementById('statTodaySales').textContent = todaySales.length;
    document.getElementById('statRevenue').textContent = todaySales.reduce((sum, s) => sum + s.netTotal, 0).toLocaleString('ar-DZ') + ' د.ج';

    // Recent sales
    const recent = sales.slice(-10).reverse();
    const tbody = document.getElementById('recentSalesBody');
    if (recent.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4" style="text-align:center;color:var(--text-light)">لا توجد مبيعات بعد</td></tr>';
    } else {
        tbody.innerHTML = recent.map(s => `
            <tr>
                <td>${s.items.map(i => i.name).join(', ')}</td>
                <td>${s.items.reduce((a, i) => a + i.qty, 0)}</td>
                <td>${s.netTotal.toLocaleString('ar-DZ')} د.ج</td>
                <td>${s.time}</td>
            </tr>
        `).join('');
    }

    // Low stock alerts
    const lowStock = products.filter(p => p.stock <= p.minStock);
    const alertsDiv = document.getElementById('lowStockAlerts');
    if (lowStock.length === 0) {
        alertsDiv.innerHTML = '<p style="color:var(--success);padding:10px 0"><i class="fas fa-check-circle"></i> جميع المنتجات متوفرة بكميات كافية</p>';
    } else {
        alertsDiv.innerHTML = lowStock.map(p => `
            <div class="alert-item">
                <span class="alert-name">${p.name}</span>
                <span class="alert-stock">${p.stock} / ${p.minStock}</span>
            </div>
        `).join('');
    }
}

// ============================
// Products
// ============================
function renderProducts() {
    const products = DB.getProducts();
    const search = document.getElementById('productSearch').value.toLowerCase();
    const catFilter = document.getElementById('categoryFilter').value;

    let filtered = products;
    if (search) filtered = filtered.filter(p => p.name.toLowerCase().includes(search) || p.code.includes(search) || (p.barcode && p.barcode.includes(search)));
    if (catFilter !== 'all') filtered = filtered.filter(p => p.category === catFilter);

    const tbody = document.getElementById('productsBody');
    if (filtered.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;padding:30px;color:var(--text-light)">لا توجد منتجات</td></tr>';
        return;
    }

    tbody.innerHTML = filtered.map(p => {
        const lowStock = p.stock <= p.minStock;
        return `
            <tr>
                <td><span class="badge badge-info">${p.code}</span></td>
                <td><span class="badge badge-secondary" style="background:#ecf0f1;color:#2c3e50;font-family:monospace;direction:ltr">${p.barcode || '-'}</span></td>
                <td><strong>${p.name}</strong></td>
                <td>${p.category}</td>
                <td>${p.buyPrice.toLocaleString('ar-DZ')} د.ج</td>
                <td>${p.sellPrice.toLocaleString('ar-DZ')} د.ج</td>
                <td><span class="badge ${lowStock ? 'badge-danger' : 'badge-success'}">${p.stock}</span></td>
                <td>
                    <button class="btn btn-sm btn-primary" onclick="editProduct('${p.id}')"><i class="fas fa-edit"></i></button>
                    <button class="btn btn-sm btn-danger" onclick="deleteProduct('${p.id}')"><i class="fas fa-trash"></i></button>
                </td>
            </tr>
        `;
    }).join('');
}

function openProductModal(data) {
    document.getElementById('productModalTitle').textContent = data ? 'تعديل منتج' : 'إضافة منتج';
    document.getElementById('editProductId').value = data ? data.id : '';
    document.getElementById('productName').value = data ? data.name : '';
    document.getElementById('productBarcode').value = data ? (data.barcode || '') : '';
    document.getElementById('productBuyPrice').value = data ? data.buyPrice : '';
    document.getElementById('productSellPrice').value = data ? data.sellPrice : '';
    document.getElementById('productStock').value = data ? data.stock : 0;
    document.getElementById('productMinStock').value = data ? data.minStock : 5;

    const catSelect = document.getElementById('productCategory');
    catSelect.innerHTML = DB.getCategories().map(c => `<option value="${c.name}">${c.name}</option>`).join('');
    if (data) catSelect.value = data.category;

    document.getElementById('productModal').classList.add('show');
    setTimeout(() => document.getElementById('productBarcode').focus(), 200);
}

function editProduct(id) {
    const p = DB.getProducts().find(x => x.id === id);
    if (p) openProductModal(p);
}

function saveProduct() {
    const id = document.getElementById('editProductId').value;
    const name = document.getElementById('productName').value.trim();
    const barcode = document.getElementById('productBarcode').value.trim();
    const category = document.getElementById('productCategory').value;
    const buyPrice = parseFloat(document.getElementById('productBuyPrice').value);
    const sellPrice = parseFloat(document.getElementById('productSellPrice').value);
    const stock = parseInt(document.getElementById('productStock').value) || 0;
    const minStock = parseInt(document.getElementById('productMinStock').value) || 5;

    if (!name || !buyPrice || !sellPrice) {
        toast('يرجى ملء جميع الحقول المطلوبة', 'error');
        return;
    }

    let products = DB.getProducts();

    if (id) {
        const idx = products.findIndex(p => p.id === id);
        if (idx !== -1) {
            products[idx] = { ...products[idx], name, barcode, category, buyPrice, sellPrice, stock, minStock };
        }
        toast('تم تحديث المنتج بنجاح');
    } else {
        const code = 'PRD-' + String(products.length + 1).padStart(4, '0');
        products.push({ id: uid(), code, barcode, name, category, buyPrice, sellPrice, stock, minStock });
        toast('تم إضافة المنتج بنجاح');
    }

    DB.setProducts(products);
    closeModal('productModal');
    renderProducts();
    updateCategoryFilter();
}

function deleteProduct(id) {
    if (!confirm('هل أنت متأكد من حذف هذا المنتج؟')) return;
    let products = DB.getProducts();
    products = products.filter(p => p.id !== id);
    DB.setProducts(products);
    renderProducts();
    toast('تم حذف المنتج', 'info');
}

// ============================
// Categories
// ============================
function renderCategories() {
    const categories = DB.getCategories();
    const products = DB.getProducts();
    const tbody = document.getElementById('categoriesBody');

    if (categories.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4" style="text-align:center;padding:30px;color:var(--text-light)">لا توجد تصنيفات</td></tr>';
        return;
    }

    tbody.innerHTML = categories.map(c => `
        <tr>
            <td><strong>${c.name}</strong></td>
            <td>${c.desc || '-'}</td>
            <td>${products.filter(p => p.category === c.name).length}</td>
            <td>
                <button class="btn btn-sm btn-primary" onclick="editCategory('${c.id}')"><i class="fas fa-edit"></i></button>
                <button class="btn btn-sm btn-danger" onclick="deleteCategory('${c.id}')"><i class="fas fa-trash"></i></button>
            </td>
        </tr>
    `).join('');
}

function openCategoryModal(data) {
    document.getElementById('categoryModalTitle').textContent = data ? 'تعديل تصنيف' : 'إضافة تصنيف';
    document.getElementById('editCategoryId').value = data ? data.id : '';
    document.getElementById('categoryName').value = data ? data.name : '';
    document.getElementById('categoryDesc').value = data ? data.desc : '';
    document.getElementById('categoryModal').classList.add('show');
}

function editCategory(id) {
    const c = DB.getCategories().find(x => x.id === id);
    if (c) openCategoryModal(c);
}

function saveCategory() {
    const id = document.getElementById('editCategoryId').value;
    const name = document.getElementById('categoryName').value.trim();
    const desc = document.getElementById('categoryDesc').value.trim();

    if (!name) { toast('يرجى إدخال اسم التصنيف', 'error'); return; }

    let categories = DB.getCategories();

    if (id) {
        const idx = categories.findIndex(c => c.id === id);
        if (idx !== -1) categories[idx] = { ...categories[idx], name, desc };
        toast('تم تحديث التصنيف');
    } else {
        categories.push({ id: uid(), name, desc });
        toast('تم إضافة التصنيف');
    }

    DB.setCategories(categories);
    closeModal('categoryModal');
    renderCategories();
    updateCategoryFilter();
}

function deleteCategory(id) {
    if (!confirm('هل أنت متأكد من حذف هذا التصنيف؟')) return;
    let categories = DB.getCategories();
    categories = categories.filter(c => c.id !== id);
    DB.setCategories(categories);
    renderCategories();
    updateCategoryFilter();
    toast('تم حذف التصنيف', 'info');
}

function updateCategoryFilter() {
    const cats = DB.getCategories();
    const selects = ['categoryFilter', 'posCategoryFilter', 'productCategory'];
    selects.forEach(sid => {
        const sel = document.getElementById(sid);
        if (!sel) return;
        const val = sel.value;
        if (sid === 'productCategory') {
            sel.innerHTML = cats.map(c => `<option value="${c.name}">${c.name}</option>`).join('');
        } else {
            sel.innerHTML = '<option value="all">جميع التصنيفات</option>' + cats.map(c => `<option value="${c.name}">${c.name}</option>`).join('');
        }
        sel.value = val;
    });
}

// ============================
// POS / Sales
// ============================
function renderPOSProducts() {
    const products = DB.getProducts();
    const search = document.getElementById('posSearch').value.toLowerCase();
    const catFilter = document.getElementById('posCategoryFilter').value;

    let filtered = products;
    if (search) filtered = filtered.filter(p => p.name.toLowerCase().includes(search) || (p.barcode && p.barcode.includes(search)));
    if (catFilter !== 'all') filtered = filtered.filter(p => p.category === catFilter);

    const grid = document.getElementById('posGrid');
    if (filtered.length === 0) {
        grid.innerHTML = '<p style="grid-column:1/-1;text-align:center;padding:30px;color:var(--text-light)">لا توجد منتجات</p>';
        return;
    }

    grid.innerHTML = filtered.map(p => {
        const outOfStock = p.stock <= 0;
        return `
            <div class="pos-product-card ${outOfStock ? 'out-of-stock' : ''}" onclick="${outOfStock ? '' : `addToCart('${p.id}')`}">
                <div class="product-name">${p.name}</div>
                <div class="product-price">${p.sellPrice.toLocaleString('ar-DZ')} د.ج</div>
                <div class="product-stock">${outOfStock ? 'غير متوفر' : 'المخزون: ' + p.stock}</div>
            </div>
        `;
    }).join('');
}

function addToCart(productId) {
    const product = DB.getProducts().find(p => p.id === productId);
    if (!product) return;
    if (product.stock <= 0) { toast('المنتج غير متوفر في المخزون', 'error'); return; }

    const existing = cart.find(c => c.id === productId);
    if (existing) {
        if (existing.qty >= product.stock) { toast('الكمية المطلوبة تتجاوز المخزون المتاح', 'warning'); return; }
        existing.qty++;
    } else {
        cart.push({ id: product.id, name: product.name, price: product.sellPrice, qty: 1 });
    }
    renderCart();
}

function renderCart() {
    const container = document.getElementById('cartItems');
    if (cart.length === 0) {
        container.innerHTML = '<p class="empty-cart"><i class="fas fa-shopping-basket"></i><br>الفارغة فارغة</p>';
    } else {
        container.innerHTML = cart.map((item, idx) => `
            <div class="cart-item">
                <div class="cart-item-info">
                    <div class="cart-item-name">${item.name}</div>
                    <div style="font-size:0.8rem;color:var(--text-light)">${item.price.toLocaleString('ar-DZ')} د.ج</div>
                </div>
                <div class="cart-item-controls">
                    <button onclick="changeQty(${idx}, -1)"><i class="fas fa-minus"></i></button>
                    <span>${item.qty}</span>
                    <button onclick="changeQty(${idx}, 1)"><i class="fas fa-plus"></i></button>
                </div>
                <div class="cart-item-total">${(item.price * item.qty).toLocaleString('ar-DZ')}</div>
            </div>
        `).join('');
    }
    updateCartTotal();
}

function changeQty(idx, delta) {
    cart[idx].qty += delta;
    if (cart[idx].qty <= 0) {
        cart.splice(idx, 1);
    } else {
        const product = DB.getProducts().find(p => p.id === cart[idx].id);
        if (product && cart[idx].qty > product.stock) {
            cart[idx].qty = product.stock;
            toast('الكمية المطلوبة تتجاوز المخزون المتاح', 'warning');
        }
    }
    renderCart();
}

function updateCartTotal() {
    const count = cart.reduce((s, i) => s + i.qty, 0);
    const subtotal = cart.reduce((s, i) => s + i.price * i.qty, 0);
    const discount = parseFloat(document.getElementById('discountInput').value) || 0;
    const netTotal = Math.max(0, subtotal - discount);

    document.getElementById('cartCount').textContent = count;
    document.getElementById('cartTotal').textContent = subtotal.toLocaleString('ar-DZ') + ' د.ج';
    document.getElementById('cartNetTotal').textContent = netTotal.toLocaleString('ar-DZ') + ' د.ج';
}

function clearCart() {
    if (cart.length === 0) return;
    if (!confirm('إفراغ الفاتورة؟')) return;
    cart = [];
    renderCart();
}

let lastSaleId = null;

function checkout() {
    if (cart.length === 0) { toast('الفارغة فارغة', 'warning'); return; }

    const discount = parseFloat(document.getElementById('discountInput').value) || 0;
    const subtotal = cart.reduce((s, i) => s + i.price * i.qty, 0);
    const netTotal = Math.max(0, subtotal - discount);

    let products = DB.getProducts();
    for (const item of cart) {
        const p = products.find(x => x.id === item.id);
        if (p) p.stock -= item.qty;
    }
    DB.setProducts(products);

    const sale = {
        id: uid(),
        date: today(),
        time: now(),
        items: [...cart],
        subtotal,
        discount,
        netTotal
    };

    let sales = DB.getSales();
    sales.push(sale);
    DB.setSales(sales);

    lastSaleId = sale.id;
    showInvoice(sale);

    cart = [];
    renderCart();
    document.getElementById('discountInput').value = '0';
    renderPOSProducts();
    if (document.getElementById('page-dashboard').classList.contains('active')) renderDashboard();
}

function showInvoice(sale) {
    const lines = [];
    lines.push('╔════════════════════════════╗');
    lines.push('║        فاتورة المشتريات      ║');
    lines.push('╚════════════════════════════╝');
    lines.push('');
    lines.push(`  التاريخ: ${sale.date}`);
    lines.push(`  الوقت: ${sale.time}`);
    lines.push(`  رقم: ${sale.id.slice(-8).toUpperCase()}`);
    lines.push('─'.repeat(30));
    lines.push('');

    for (const item of sale.items) {
        const line = `${item.name.slice(0, 14).padEnd(14)}  ${String(item.qty).padStart(2)} × ${item.price.toFixed(2)}`;
        const total = (item.price * item.qty).toFixed(2);
        lines.push(`  ${line}  ${total.padStart(8)}`);
    }

    lines.push('');
    lines.push('─'.repeat(30));
    lines.push(`  المجموع:           ${sale.subtotal.toFixed(2).padStart(8)}`);
    if (sale.discount > 0) {
        lines.push(`  الخصم:              ${sale.discount.toFixed(2).padStart(8)}`);
    }
    lines.push(`  الصافي:            ${sale.netTotal.toFixed(2).padStart(8)}`);
    lines.push('');
    lines.push('╔════════════════════════════╗');
    lines.push('║    شكراً لزيارتكم          ║');
    lines.push('╚════════════════════════════╝');

    document.getElementById('invoiceBody').innerHTML = '<pre style="direction:ltr;text-align:center;font-size:12px;line-height:1.5;margin:0">' + lines.join('\n') + '</pre>';
    document.getElementById('invoiceModal').classList.add('show');
}

function printInvoice() {
    const content = document.getElementById('invoiceBody').innerHTML;
    const w = window.open('', '', 'width=380,height=600');
    w.document.write(`
        <html dir="rtl">
        <head><title>طباعة الفاتورة</title>
        <style>
            body { font-family:'Courier New',monospace; font-size:13px; text-align:center; padding:20px; margin:0; width:320px; }
            pre { direction:ltr; text-align:center; font-size:12px; line-height:1.5; margin:0; white-space:pre; }
            @media print { body { width:80mm; padding:5px; } }
        </style>
        </head>
        <body>${content}</body>
        </html>
    `);
    w.document.close();
    setTimeout(() => { w.print(); w.close(); }, 300);
}

// ============================
// Inventory
// ============================
function renderInventory() {
    const products = DB.getProducts();
    const search = document.getElementById('inventorySearch').value.toLowerCase();

    let filtered = products;
    if (search) filtered = filtered.filter(p => p.name.toLowerCase().includes(search) || p.code.includes(search) || (p.barcode && p.barcode.includes(search)));

    const tbody = document.getElementById('inventoryBody');
    if (filtered.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;padding:30px;color:var(--text-light)">لا توجد منتجات</td></tr>';
        return;
    }

    tbody.innerHTML = filtered.map(p => {
        const status = p.stock <= 0 ? 'danger' : p.stock <= p.minStock ? 'warning' : 'success';
        const statusText = p.stock <= 0 ? 'نفذ' : p.stock <= p.minStock ? 'منخفض' : 'متوفر';
        return `
            <tr>
                <td><strong>${p.name}</strong></td>
                <td>${p.stock}</td>
                <td>${p.minStock}</td>
                <td><span class="badge badge-${status}">${statusText}</span></td>
                <td>
                    <div style="display:flex;gap:5px;align-items:center">
                        <input type="number" id="inv-${p.id}" value="0" style="width:70px;padding:4px 8px;border:1px solid var(--border);border-radius:4px;text-align:center" placeholder="الكمية">
                        <button class="btn btn-sm btn-success" onclick="addStock('${p.id}')"><i class="fas fa-plus"></i></button>
                        <button class="btn btn-sm btn-danger" onclick="removeStock('${p.id}')"><i class="fas fa-minus"></i></button>
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

function addStock(id) {
    const val = parseInt(document.getElementById('inv-' + id).value);
    if (!val || val <= 0) { toast('أدخل كمية صحيحة', 'warning'); return; }
    let products = DB.getProducts();
    const p = products.find(x => x.id === id);
    if (p) { p.stock += val; DB.setProducts(products); toast(`تم إضافة ${val} وحدة إلى ${p.name}`); renderInventory(); }
}

function removeStock(id) {
    const val = parseInt(document.getElementById('inv-' + id).value);
    if (!val || val <= 0) { toast('أدخل كمية صحيحة', 'warning'); return; }
    let products = DB.getProducts();
    const p = products.find(x => x.id === id);
    if (p) {
        if (p.stock - val < 0) { toast('لا يمكن أن يصبح المخزون سالباً', 'error'); return; }
        p.stock -= val; DB.setProducts(products);
        toast(`تم خصم ${val} وحدة من ${p.name}`);
        renderInventory();
    }
}

// ============================
// Reports
// ============================
function renderReports() {
    const sales = DB.getSales();
    const products = DB.getProducts();

    // Top products
    const productSales = {};
    for (const s of sales) {
        for (const item of s.items) {
            if (!productSales[item.name]) productSales[item.name] = { qty: 0, revenue: 0 };
            productSales[item.name].qty += item.qty;
            productSales[item.name].revenue += item.price * item.qty;
        }
    }

    const sorted = Object.entries(productSales).sort((a, b) => b[1].qty - a[1].qty).slice(0, 10);
    const tbody = document.getElementById('topProductsBody');
    if (sorted.length === 0) {
        tbody.innerHTML = '<tr><td colspan="3" style="text-align:center;color:var(--text-light)">لا توجد بيانات بعد</td></tr>';
    } else {
        tbody.innerHTML = sorted.map(([name, data]) => `
            <tr>
                <td>${name}</td>
                <td>${data.qty}</td>
                <td>${data.revenue.toLocaleString('ar-DZ')} د.ج</td>
            </tr>
        `).join('');
    }

    // Simple daily chart using canvas
    const canvas = document.getElementById('dailyChart');
    const ctx = canvas.getContext('2d');
    const rect = canvas.parentElement.getBoundingClientRect();
    canvas.width = rect.width || 400;
    canvas.height = 200;

    // Group sales by last 7 days
    const days = [];
    for (let i = 6; i >= 0; i--) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const ds = d.toISOString().slice(0, 10);
        const daySales = sales.filter(s => s.date === ds);
        days.push({
            label: d.toLocaleDateString('ar-DZ', { weekday: 'short' }),
            total: daySales.reduce((s, x) => s + x.netTotal, 0)
        });
    }

    const maxVal = Math.max(...days.map(d => d.total), 1);
    const w = canvas.width, h = canvas.height;
    const pad = { top: 20, bottom: 30, left: 10, right: 10 };
    const chartW = w - pad.left - pad.right;
    const chartH = h - pad.top - pad.bottom;
    const barW = chartW / days.length * 0.7;

    ctx.clearRect(0, 0, w, h);

    // Background grid
    ctx.strokeStyle = '#e1e8ed';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
        const y = pad.top + chartH * (1 - i / 4);
        ctx.beginPath();
        ctx.moveTo(pad.left, y);
        ctx.lineTo(w - pad.right, y);
        ctx.stroke();
    }

    days.forEach((d, i) => {
        const x = pad.left + (i + 0.15) * (chartW / days.length);
        const barH = (d.total / maxVal) * chartH;
        const y = pad.top + chartH - barH;

        // Bar
        const grad = ctx.createLinearGradient(0, y, 0, pad.top + chartH);
        grad.addColorStop(0, '#2c3e7a');
        grad.addColorStop(1, '#3a5298');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.roundRect(x, y, barW, barH, [4, 4, 0, 0]);
        ctx.fill();

        // Label
        ctx.fillStyle = '#7f8c8d';
        ctx.font = '11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(d.label, x + barW / 2, h - pad.bottom + 15);

        // Value
        ctx.fillStyle = '#2c3e50';
        ctx.font = 'bold 10px sans-serif';
        ctx.fillText(d.total.toLocaleString('ar-DZ'), x + barW / 2, y - 5);
    });
}

// ============================
// Settings
// ============================
function renderSettings() {
    // Settings page is static HTML, nothing to render
}

// ============================
// Modal helpers
// ============================
function closeModal(id) {
    document.getElementById(id).classList.remove('show');
}

// Close modals on outside click
document.querySelectorAll('.modal').forEach(m => {
    m.addEventListener('click', function(e) {
        if (e.target === this) this.classList.remove('show');
    });
});

// ============================
// Date display
// ============================
function updateDate() {
    const now = new Date();
    document.getElementById('dateDisplay').textContent = now.toLocaleDateString('ar-DZ', {
        weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
    });
}

// ============================
// Init seed data
// ============================
function seedData() {
    if (DB.getCategories().length === 0) {
        DB.setCategories([
            { id: uid(), name: 'مشروبات', desc: 'المشروبات الباردة والساخنة' },
            { id: uid(), name: 'مواد غذائية', desc: 'المواد الغذائية الأساسية' },
            { id: uid(), name: 'حلويات', desc: 'الحلويات والمقرمشات' },
            { id: uid(), name: 'منظفات', desc: 'منتجات التنظيف' },
            { id: uid(), name: 'خضر وفواكه', desc: 'الخضراوات والفواكه الطازجة' },
        ]);
    }

    if (DB.getProducts().length === 0) {
        const cats = DB.getCategories();
        DB.setProducts([
            { id: uid(), code: 'PRD-0001', name: 'حليب كامل الدسم 1ل', category: cats[0].name, buyPrice: 80, sellPrice: 110, stock: 50, minStock: 10 },
            { id: uid(), code: 'PRD-0002', name: 'خبز فرنسي', category: cats[1].name, buyPrice: 15, sellPrice: 25, stock: 100, minStock: 20 },
            { id: uid(), code: 'PRD-0003', name: 'زيت الطهي 1ل', category: cats[1].name, buyPrice: 180, sellPrice: 250, stock: 30, minStock: 10 },
            { id: uid(), code: 'PRD-0004', name: 'سكر 1كغ', category: cats[1].name, buyPrice: 90, sellPrice: 130, stock: 3, minStock: 15 },
            { id: uid(), code: 'PRD-0005', name: 'أرز 1كغ', category: cats[1].name, buyPrice: 110, sellPrice: 160, stock: 25, minStock: 10 },
            { id: uid(), code: 'PRD-0006', name: 'شكولاطة', category: cats[2].name, buyPrice: 60, sellPrice: 100, stock: 40, minStock: 10 },
            { id: uid(), code: 'PRD-0007', name: 'ماء معدني 1.5ل', category: cats[0].name, buyPrice: 30, sellPrice: 50, stock: 2, minStock: 20 },
            { id: uid(), code: 'PRD-0008', name: 'سائل جلي', category: cats[3].name, buyPrice: 70, sellPrice: 120, stock: 20, minStock: 5 },
            { id: uid(), code: 'PRD-0009', name: 'بطاطا', category: cats[4].name, buyPrice: 40, sellPrice: 65, stock: 60, minStock: 15 },
            { id: uid(), code: 'PRD-0010', name: 'طماطم', category: cats[4].name, buyPrice: 45, sellPrice: 70, stock: 45, minStock: 10 },
        ]);
    }
}

// ============================
// Init
// ============================
seedData();
updateDate();
setInterval(updateDate, 60000);
updateCategoryFilter();
renderDashboard();

// Register service worker for PWA
if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js');
}
