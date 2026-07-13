let currentUser = null;
let db = JSON.parse(localStorage.getItem('TrungHaiStoreDB')) || {};

// ==========================================
// ĐỒNG BỘ & BẢO VỆ TÀI KHOẢN ADMIN DUY NHẤT
// ==========================================
if (!db['admin']) {
    db['admin'] = { password: 'admin1742n', balance: 0, orders: [], history: [], availableKeys: [], activatedProducts: {}, deposits: [] };
    localStorage.setItem('TrungHaiStoreDB', JSON.stringify(db));
} else {
    // Luôn ghi đè cấu hình bảo mật chuẩn cho tài khoản Admin mỗi khi refresh/tải web để tránh lỗi mất dữ liệu
    db['admin'].password = 'admin1742n';
    localStorage.setItem('TrungHaiStoreDB', JSON.stringify(db));
}

// CẤU HÌNH TELEGRAM BOT
const TELE_TOKEN = "8601884036:AAGDjRVPwShZ4FcR8z1bk_LmrqggrEzTpJU";
const ADMIN_CHAT_ID = "7829265174";
let lastUpdateId = parseInt(localStorage.getItem('lastUpdateId')) || 0;

// ==========================================
// 1. KHỞI TẠO HỆ THỐNG & GIAO DIỆN
// ==========================================
window.onload = () => {
    if(localStorage.getItem('theme') === 'dark') {
        document.body.classList.add('dark-theme');
        const themeBtn = document.getElementById('theme-toggle');
        if (themeBtn) themeBtn.innerHTML = '<i class="fas fa-sun"></i>';
    }

    const savedSession = localStorage.getItem('currentUser');
    if (savedSession && db[savedSession.toLowerCase()]) {
        currentUser = savedSession.toLowerCase();
        showApp();
    }

    fetch(`https://api.telegram.org/bot${TELE_TOKEN}/deleteWebhook`)
        .then(() => {
            console.log("✅ Bot đã sẵn sàng nhận lệnh!");
            setInterval(checkTelegramUpdates, 3000); 
        })
        .catch(e => console.error("Lỗi Telegram:", e));
};

function saveDB() {
    localStorage.setItem('TrungHaiStoreDB', JSON.stringify(db));
}

function formatMoney(amount) {
    return amount.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".") + " VNĐ";
}

function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    if (!container) return;
    
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    
    let icon = '<i class="fas fa-check-circle text-success"></i>';
    if(type === 'danger') icon = '<i class="fas fa-exclamation-circle text-danger"></i>';
    if(type === 'info') icon = '<i class="fas fa-info-circle text-primary"></i>';

    toast.innerHTML = `${icon} <span>${message}</span>`;
    container.appendChild(toast);

    setTimeout(() => {
        toast.style.animation = 'slideIn 0.3s ease reverse forwards';
        setTimeout(() => toast.remove(), 300);
    }, 4000);
}

function toggleTheme() {
    const isDark = document.body.classList.toggle('dark-theme');
    localStorage.setItem('theme', isDark ? 'dark' : 'light');
    const themeBtn = document.getElementById('theme-toggle');
    if (themeBtn) {
        themeBtn.innerHTML = isDark ? '<i class="fas fa-sun"></i>' : '<i class="fas fa-moon"></i>';
    }
    showToast(isDark ? "Đã chuyển sang giao diện Tối" : "Đã chuyển sang giao diện Sáng", 'info');
}

// ==========================================
// 2. XỬ LÝ AUTHENTICATION (ĐĂNG NHẬP / ĐĂNG KÝ)
// ==========================================
function switchAuthTab(tab) {
    document.querySelectorAll('.auth-tab').forEach(btn => btn.classList.remove('active'));
    document.querySelectorAll('.auth-form').forEach(form => form.classList.remove('active-form'));
    if (tab === 'login') {
        document.querySelectorAll('.auth-tab')[0].classList.add('active');
        document.getElementById('login-form').classList.add('active-form');
    } else {
        document.querySelectorAll('.auth-tab')[1].classList.add('active');
        document.getElementById('register-form').classList.add('active-form');
    }
}

document.getElementById('register-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const rawUser = document.getElementById('reg-username').value.trim();
    const user = rawUser.toLowerCase(); 
    const pass = document.getElementById('reg-password').value;

    // Ngăn chặn ghi đè hoặc cố tình tạo lại tài khoản admin
    if (user === 'admin') {
        showToast("Không thể đăng ký tài khoản có tên này trên hệ thống!", 'danger');
        return;
    }

    if (db[user]) {
        showToast("Tên tài khoản này đã tồn tại trong hệ thống!", 'danger');
        return;
    }

    db[user] = { password: pass, balance: 0, orders: [], history: [], availableKeys: [], activatedProducts: {}, deposits: [] };
    saveDB();
    
    sendTelegramNotification(`🆕 *ĐĂNG KÝ MỚI*\n👤 Tài khoản: \`${rawUser}\`\n🔑 Mật khẩu: \`${pass}\``);

    showToast("Đăng ký thành công! Đang chuyển sang Đăng Nhập...", 'success');
    setTimeout(() => switchAuthTab('login'), 1000);
});

document.getElementById('login-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const user = document.getElementById('login-username').value.trim().toLowerCase();
    const pass = document.getElementById('login-password').value;

    if (db[user] && db[user].password === pass) {
        currentUser = user;
        localStorage.setItem('currentUser', user);
        showToast(`Chào mừng trở lại, ${user}!`, 'success');
        showApp();
    } else {
        showToast("Sai tên tài khoản hoặc mật khẩu đăng nhập!", 'danger');
    }
});

function forgotPassword() {
    showToast("Vui lòng liên hệ Admin cửa hàng để được hỗ trợ cấp lại mật khẩu nhé!", "info");
}

function logout() {
    currentUser = null;
    localStorage.removeItem('currentUser');
    document.getElementById('app-container').classList.add('hidden');
    document.getElementById('auth-container').classList.remove('hidden');
    document.getElementById('login-form').reset();
    document.getElementById('register-form').reset();
}

function showApp() {
    document.getElementById('auth-container').classList.add('hidden');
    document.getElementById('app-container').classList.remove('hidden');
    
    const adminBtn = document.getElementById('nav-admin');
    if (adminBtn) {
        if (currentUser === 'admin') {
            adminBtn.style.display = 'flex';
            showToast("Xin chào Quản trị viên! Bảng Điều Khiển đã sẵn sàng.", 'info');
        } else {
            adminBtn.style.display = 'none';
        }
    }

    updateProfileData();
    switchAppTab('store');
}

// ==========================================
// 3. ĐIỀU HƯỚNG TAB & HIỂN THỊ DỮ LIỆU
// ==========================================
function switchAppTab(tabId) {
    document.querySelectorAll('.nav-btn').forEach(btn => btn.classList.remove('active'));
    document.querySelectorAll('.app-tab').forEach(tab => tab.classList.add('hidden'));

    const targetTab = document.getElementById(tabId + '-tab');
    if (targetTab) targetTab.classList.remove('hidden');
    
    const navButtons = document.querySelectorAll('.nav-btn');
    if (tabId === 'store') navButtons[0].classList.add('active');
    if (tabId === 'usage') { navButtons[1].classList.add('active'); renderUsageTab(); }
    if (tabId === 'deposit') navButtons[2].classList.add('active');
    if (tabId === 'profile') { navButtons[3].classList.add('active'); updateProfileData(); }
    
    if (tabId === 'admin') { 
        const adminNav = document.getElementById('nav-admin');
        if(adminNav) adminNav.classList.add('active');
        renderAdminTab(); 
    }
}

function updateProfileData() {
    if (!currentUser) return;
    const userData = db[currentUser] || {};

    const headerBal = document.getElementById('header-balance');
    const profBal = document.getElementById('profile-balance');
    const profUser = document.getElementById('profile-username');

    if (headerBal) headerBal.innerText = formatMoney(userData.balance || 0).replace(' VNĐ', '');
    if (profBal) profBal.innerText = formatMoney(userData.balance || 0).replace(' VNĐ', '');
    if (profUser) profUser.innerText = currentUser;

    const ordersList = document.getElementById('orders-list');
    if (ordersList) {
        let orders = userData.orders || [];
        ordersList.innerHTML = orders.length === 0 ? '<li style="color:gray;">Chưa có đơn hàng nào.</li>' : '';
        orders.forEach(order => {
            let isDone = order.status === 'Hoàn thành';
            ordersList.innerHTML += `
                <li>
                    <div>
                        <div class="item-name" style="white-space: pre-line;">${order.name}</div>
                        <div style="font-size: 11px; color: var(--text-muted); margin-top:4px;">${order.date}</div>
                    </div>
                    <div class="item-status ${isDone ? 'hoan-thanh' : ''}">${order.status}</div>
                </li>`;
        });
    }

    const historyList = document.getElementById('history-list');
    if (historyList) {
        let history = userData.history || [];
        historyList.innerHTML = history.length === 0 ? '<li style="color:gray;">Lịch sử trống.</li>' : '';
        history.forEach(hist => {
            historyList.innerHTML += `
                <li style="border-left-color: var(--danger);">
                    <div>
                        <div class="item-name">${hist.name}</div>
                        <div style="font-size: 11px; color: var(--text-muted); margin-top:4px;">${hist.date}</div>
                    </div>
                    <div style="font-weight: 800; color: var(--danger); text-align: right;">-${formatMoney(hist.price)}</div>
                </li>`;
        });
    }

    const depositHistoryList = document.getElementById('deposit-history-list');
    if (depositHistoryList) {
        let deposits = userData.deposits || [];
        depositHistoryList.innerHTML = deposits.length === 0 ? '<li style="color:gray;">Chưa có lịch sử nạp.</li>' : '';
        [...deposits].reverse().forEach(dep => {
            let isApproved = dep.status === 'Thành công';
            depositHistoryList.innerHTML += `
                <li style="border-left-color: ${isApproved ? 'var(--success)' : '#f59e0b'};">
                    <div>
                        <div class="item-name">${dep.method}</div>
                        <div style="font-size: 11px; color: var(--text-muted); margin-top: 4px;">${dep.date}</div>
                    </div>
                    <div style="text-align: right;">
                        <div style="font-weight: 800; color: var(--success); margin-bottom: 4px;">+${formatMoney(dep.amount)}</div>
                        <span style="font-size: 11px; font-weight:bold; padding:3px 6px; border-radius:4px; ${isApproved ? 'background:#dcfce7; color:#15803d;' : 'background:#fef3c7; color:#d97706;'}">${dep.status}</span>
                    </div>
                </li>`;
        });
    }
}

// ==========================================
// 4. CHỨC NĂNG CỬA HÀNG 
// ==========================================
function onVariantChange(productId) {
    const select = document.getElementById(productId + '-variant');
    const priceEl = document.getElementById(productId + '-price');
    if (!select || !priceEl) return;
    
    const price = parseInt(select.value);
    priceEl.innerText = formatMoney(price);
}

function buyVariantProduct(productId) {
    const select = document.getElementById(productId + '-variant');
    if (!select) return;
    
    const selectedOption = select.options[select.selectedIndex];
    const productName = selectedOption.getAttribute('data-name');
    const price = parseInt(select.value);
    
    buyProduct(productName, price);
}

function buyProduct(productName, price) {
    if (!currentUser) return;
    if (db[currentUser].balance >= price) {
        if (confirm(`Xác nhận dùng số dư để mua gói: ${productName}?`)) {
            db[currentUser].balance -= price;
            const date = new Date().toLocaleString('vi-VN');

            db[currentUser].orders = db[currentUser].orders || [];
            db[currentUser].history = db[currentUser].history || [];
            
            db[currentUser].orders.push({ name: productName, status: 'Đang tiến hành', date: date });
            db[currentUser].history.push({ name: productName, price: price, date: date });
            saveDB();

            sendTelegramNotification(`🛒 *CÓ ĐƠN HÀNG MỚI*\n👤 Tài khoản: *${currentUser}*\n📦 Gói: *${productName}*\n💰 Giá: *${formatMoney(price)}*\n🕒 Lúc: ${date}`);
            showToast("Đã mua thành công! Vui lòng vào mục Sử dụng để kích hoạt.", 'success');
            updateProfileData();
        }
    } else {
        showToast("Số dư trong ví không đủ, vui lòng nạp thêm tiền!", 'danger');
        switchAppTab('deposit');
    }
}

// ==========================================
// NẠP TIỀN
// ==========================================
document.getElementById('deposit-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const amount = document.getElementById('deposit-amount').value;
    const username = currentUser.toUpperCase();
    const BANK_ID = "MB"; const ACCOUNT_NO = "260520088888"; const ACCOUNT_NAME = "HOANG NGOC TRUNG HAI"; 
    
    const qrUrl = `https://img.vietqr.io/image/${BANK_ID}-${ACCOUNT_NO}-compact2.png?amount=${amount}&addInfo=NAP%20${username}&accountName=${encodeURIComponent(ACCOUNT_NAME)}`;
    
    const qrImg = document.getElementById('qr-image') || document.querySelector('#qr-section img');
    if (qrImg) qrImg.src = qrUrl;

    document.getElementById('display-deposit-amount').innerText = formatMoney(amount).replace(' VNĐ', '');
    document.getElementById('display-username').innerText = username;
    
    const statusBox = document.getElementById('deposit-status-box');
    if(statusBox) statusBox.classList.add('hidden');
    document.getElementById('btn-done-deposit').style.display = "block";
    document.getElementById('qr-section').classList.remove('hidden');
    showToast("Đã tạo mã QR nạp tiền thành công!", 'success');
});

function confirmDeposit() {
    const amountInput = document.getElementById('deposit-amount').value;
    const amount = parseInt(amountInput);

    if (!amount || amount <= 0) {
        showToast("Lỗi: Không tìm thấy số tiền cần nạp!", "danger");
        return;
    }

    const date = new Date().toLocaleString('vi-VN');
    
    db[currentUser].deposits = db[currentUser].deposits || [];
    db[currentUser].deposits.push({ amount: amount, date: date, method: "Chuyển khoản MB BANK", status: "Chờ duyệt" });
    saveDB();

    sendTelegramNotification(`💰 *YÊU CẦU NẠP TIỀN*\n👤 Khách: *${currentUser}*\n💵 Số tiền: *${formatMoney(amount)}*\n🕒 Lúc: ${date}`);

    document.getElementById('btn-done-deposit').style.display = "none";
    const statusBox = document.getElementById('deposit-status-box');
    if (statusBox) {
        statusBox.innerHTML = `
            <div class="status-panel">
                <div class="status-header"><i class="fas fa-spinner fa-spin text-warning"></i> ĐANG CHỜ ADMIN DUYỆT</div>
                <div class="status-body" style="text-align: left;">
                    <p><strong>Khách hàng:</strong> <span style="color:var(--primary); font-weight:bold;">${currentUser}</span></p>
                    <p><strong>Số tiền nạp:</strong> <span style="color:#28a745; font-weight:800;">${formatMoney(amount)}</span></p>
                    <p><strong>Trạng thái:</strong> <span class="status-tag cho-duyet">Đang xử lý</span></p>
                </div>
            </div>`;
        statusBox.classList.remove('hidden');
    }
    showToast("Gửi yêu cầu xác thực thành công!", 'success');
    updateProfileData();
    if (currentUser === 'admin') renderAdminTab(); 
}

// ==========================================
// 5. HIỂN THỊ KHO SẢN PHẨM & CÁC FORM KÍCH HOẠT
// ==========================================
function renderUsageTab() {
    const grid = document.getElementById('usage-grid');
    if (!grid) return;
    grid.innerHTML = '';
    
    db[currentUser].activatedProducts = db[currentUser].activatedProducts || {};
    const isUnlocked = db[currentUser].activatedProducts['mos365'];
    
    let html = '';

    // FORM: OFFICE 365 (Sử dụng code key riêng)
    html += `
        <div class="product-card" style="position: relative; overflow: visible;">
            <div class="product-banner" style="background: transparent; padding: 20px;">
                <img src="anhoffice365.jpg" alt="Kích hoạt Office 365" style="max-height: 120px; object-fit: contain; margin: 0 auto; display: block;">
            </div>
            <div class="product-info">
                <h3>Kích hoạt Office 365</h3>
                ${isUnlocked ? '<span class="unlocked-tag" style="color:#28a745; font-weight:bold; display:block; margin: 10px 0;"><i class="fas fa-check-circle"></i> Đang Hoạt Động</span>' : ''}
                <p class="desc" style="margin-bottom: 15px;">${isUnlocked ? '🎉 Ứng dụng đã được cấp bản quyền trọn đời.' : '🔒 Tính năng bị khóa. Vui lòng nhập Key tại đây để mở khóa.'}</p>
                
                ${!isUnlocked ? `
                <div class="key-input-container" style="display:flex; gap:10px; flex-wrap: wrap;">
                    <input type="text" id="direct-key-input" placeholder="Nhập mã Key bản quyền..." autocomplete="off" style="flex:1; padding:12px; border-radius:8px; border:1px solid var(--border); background:var(--bg-main); color:var(--text-main); font-weight:600;">
                    <button class="btn btn-primary" onclick="submitDirectKey('mos365')" style="flex: 1; min-width: 120px;">
                        <i class="fas fa-key"></i> Kích Hoạt
                    </button>
                </div>
                ` : `<button class="btn btn-success" style="width: 100%;"><i class="fas fa-play-circle"></i> Khởi chạy ứng dụng</button>`}
            </div>
        </div>`;

    // Function tạo tự động Form cho các dịch vụ mạng xã hội
    function createServiceForm(id, title, img, desc, inputs) {
        let inputsHtml = inputs.map(inp => `<input type="text" id="${id}-${inp.id}" placeholder="${inp.placeholder}" autocomplete="off" style="width:100%; padding:12px; margin-bottom:10px; border-radius:8px; border:1px solid var(--border); background:var(--bg-main); color:var(--text-main); font-weight:600;">`).join('');
        return `
        <div class="product-card">
            <div class="product-banner" style="background: transparent; padding: 20px;">
                <img src="${img}" alt="${title}" style="max-height: 80px; object-fit: contain; margin: 0 auto; display: block; border-radius: 12px;">
            </div>
            <div class="product-info">
                <h3>${title}</h3>
                <p class="desc" style="margin-bottom: 15px; font-size:13px;">${desc}</p>
                <div class="key-input-container" style="display:flex; flex-direction:column;">
                    ${inputsHtml}
                    <button class="btn btn-primary" onclick="activateService('${id}')" style="width: 100%; justify-content:center;">
                        <i class="fas fa-rocket"></i> Kích Hoạt
                    </button>
                </div>
            </div>
        </div>`;
    }

    // 1. TIKTOK (Gửi Link)
    html += createServiceForm('tiktok', 'Dịch Vụ TikTok', 'tiktok.jpg', 'Nhập link video hoặc trang cá nhân tùy vào gói bạn đã mua.', [
        {id: 'link', placeholder: 'Nhập link TikTok...'}
    ]);
    // 2. YOUTUBE (Gửi Tên Kênh -> Chuyển hướng FB)
    html += createServiceForm('youtube', 'Dịch Vụ YouTube', 'youtube.jpg', 'Nhập tên kênh YouTube. Hệ thống sẽ chuyển hướng để Admin hỗ trợ.', [
        {id: 'name', placeholder: 'Nhập tên kênh YouTube...'}
    ]);
    // 3. FACEBOOK (Gửi Tên, Link)
    html += createServiceForm('facebook', 'Dịch Vụ Facebook', 'facebook.jpg', 'Nhập Tên và Link Facebook cá nhân hoặc Fanpage của bạn.', [
        {id: 'name', placeholder: 'Nhập tên Facebook...'},
        {id: 'link', placeholder: 'Nhập link Facebook...'}
    ]);
    // 4. INSTAGRAM (Gửi Tên, Link)
    html += createServiceForm('instagram', 'Dịch Vụ Instagram', 'Instagram.jpg', 'Nhập Tên và Link Instagram của bạn.', [
        {id: 'name', placeholder: 'Nhập tên Instagram...'},
        {id: 'link', placeholder: 'Nhập link Instagram...'}
    ]);
    // 5. NETFLIX (Gửi Tên -> Chuyển hướng FB)
    html += createServiceForm('netflix', 'Dịch Vụ Netflix', 'Netflix.jpg', 'Nhập tên người mua. Hệ thống sẽ chuyển hướng để Admin cấp tài khoản.', [
        {id: 'name', placeholder: 'Nhập tên người mua...'}
    ]);
    // 6. LOCKET (Gửi Tên -> Chuyển hướng FB)
    html += createServiceForm('locket', 'Dịch Vụ Locket', 'locket.jpg', 'Nhập tên người mua. Hệ thống sẽ chuyển hướng để Admin cấp tài khoản.', [
        {id: 'name', placeholder: 'Nhập tên người mua...'}
    ]);
    // 7. SPOTIFY (Gửi Tên -> Chuyển hướng FB)
    html += createServiceForm('spotify', 'Dịch Vụ Spotify', 'spotify.jpg', 'Nhập tên người mua. Hệ thống sẽ chuyển hướng để Admin cấp tài khoản.', [
        {id: 'name', placeholder: 'Nhập tên người mua...'}
    ]);
    // 8. CAPCUT (Gửi Tên -> Chuyển hướng FB)
    html += createServiceForm('capcut', 'Dịch Vụ Capcut', 'capcut.jpg', 'Nhập tên người mua. Hệ thống sẽ chuyển hướng để Admin cấp tài khoản.', [
        {id: 'name', placeholder: 'Nhập tên người mua...'}
    ]);
    // 9. CANVA (Gửi Tên -> Chuyển hướng FB)
    html += createServiceForm('canva', 'Dịch Vụ Canva', 'canva.jpg', 'Nhập tên người mua. Hệ thống sẽ chuyển hướng để Admin cấp tài khoản.', [
        {id: 'name', placeholder: 'Nhập tên người mua...'}
    ]);

    grid.innerHTML = html;
}

// Hàm Xử Lý Tổng Hợp Nút "Kích Hoạt" Các Dịch Vụ Mạng Xã Hội
function activateService(id) {
    if (!currentUser) return;

    let telegramMsg = "";
    let shouldRedirect = false;
    const redirectUrl = "https://www.facebook.com/trunghai260508";

    if (id === 'tiktok') {
        const link = document.getElementById('tiktok-link').value.trim();
        if (!link) return showToast("Vui lòng nhập link TikTok!", "danger");
        telegramMsg = `🚀 *YÊU CẦU KÍCH HOẠT TIKTOK*\n👤 Khách: *${currentUser}*\n🔗 Link: ${link}`;
    }
    else if (id === 'youtube') {
        const name = document.getElementById('youtube-name').value.trim();
        if (!name) return showToast("Vui lòng nhập gmail dùng cho YouTube của bạn!", "danger");
        telegramMsg = `🚀 *YÊU CẦU KÍCH HOẠT YOUTUBE*\n👤 Khách: *${currentUser}*\n📺 Kênh: ${name}`;
        shouldRedirect = true;
    }
    else if (id === 'facebook') {
        const name = document.getElementById('facebook-name').value.trim();
        const link = document.getElementById('facebook-link').value.trim();
        if (!name || !link) return showToast("Vui lòng nhập đủ tên và link Facebook!", "danger");
        telegramMsg = `🚀 *YÊU CẦU KÍCH HOẠT FACEBOOK*\n👤 Khách: *${currentUser}*\n👤 Tên FB: ${name}\n🔗 Link FB: ${link}`;
    }
    else if (id === 'instagram') {
        const name = document.getElementById('instagram-name').value.trim();
        const link = document.getElementById('instagram-link').value.trim();
        if (!name || !link) return showToast("Vui lòng nhập đủ tên và link Instagram!", "danger");
        telegramMsg = `🚀 *YÊU CẦU KÍCH HOẠT INSTAGRAM*\n👤 Khách: *${currentUser}*\n👤 Tên IG: ${name}\n🔗 Link IG: ${link}`;
    }
    else if (['netflix', 'locket', 'spotify', 'capcut', 'canva'].includes(id)) {
        const name = document.getElementById(`${id}-name`).value.trim();
        if (!name) return showToast("Vui lòng nhập tên người mua!", "danger");
        telegramMsg = `🚀 *YÊU CẦU DỊCH VỤ ${id.toUpperCase()}*\n👤 Khách: *${currentUser}*\n🎫 Tên người mua: ${name}`;
        shouldRedirect = true;
    }

    if (telegramMsg) {
        sendTelegramNotification(telegramMsg);
        showToast("Đã gửi thông tin kích hoạt thành công!", "success");
        document.querySelectorAll(`input[id^="${id}-"]`).forEach(input => input.value = '');
    }

    if (shouldRedirect) {
        showToast("Đang chuyển hướng sang trang hỗ trợ Admin...", "info");
        setTimeout(() => {
            window.open(redirectUrl, '_blank');
        }, 1500);
    }
}

function submitDirectKey(prodId) {
    const inputKey = document.getElementById('direct-key-input').value.trim();
    if (!inputKey) { showToast("Vui lòng nhập mã Key!", 'danger'); return; }

    db[currentUser].availableKeys = db[currentUser].availableKeys || [];
    const keyIndex = db[currentUser].availableKeys.indexOf(inputKey);

    if (keyIndex !== -1) {
        db[currentUser].availableKeys.splice(keyIndex, 1);
        db[currentUser].activatedProducts[prodId] = true;
        saveDB();
        showToast("🎉 Kích hoạt bản quyền thành công!", 'success');
        renderUsageTab();
    } else {
        showToast("❌ Mã Key sai hoặc đã qua sử dụng!", 'danger');
    }
}

function closeKeyModal() {
    const modal = document.getElementById('key-modal');
    if (modal) modal.classList.add('hidden');
}

// ==========================================
// 6. BOT TELEGRAM (GỬI & NHẬN LỆNH)
// ==========================================
function sendTelegramNotification(text, replyToMessageId = null) {
    const payload = { chat_id: ADMIN_CHAT_ID, text: text, parse_mode: 'Markdown' };
    if (replyToMessageId) payload.reply_to_message_id = replyToMessageId;

    fetch(`https://api.telegram.org/bot${TELE_TOKEN}/sendMessage`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
    }).catch(e => console.error("Lỗi gửi tin nhắn Bot:", e));
}

function checkTelegramUpdates() {
    if (isNaN(lastUpdateId)) lastUpdateId = 0;
    fetch(`https://api.telegram.org/bot${TELE_TOKEN}/getUpdates?offset=${lastUpdateId + 1}&timeout=10`)
        .then(res => res.json())
        .then(data => {
            if (!data.ok || !data.result) return;
            data.result.forEach(update => {
                lastUpdateId = update.update_id;
                localStorage.setItem('lastUpdateId', lastUpdateId);
                if (update.message && update.message.text) {
                    handleAdminCommand(update.message.text.trim(), update.message.message_id);
                }
            });
        }).catch(() => {});
}

function handleAdminCommand(text, messageId) {
    let cleanText = text.replace(/\s+/g, ' ').trim();
    
    if (cleanText.toLowerCase().startsWith('/congtien')) {
        const parts = cleanText.split(' ');
        if (parts.length >= 3) {
            let inputUser = parts[1];
            const amount = parseInt(parts.slice(2).join('').replace(/\D/g, '')); 
            let targetUser = Object.keys(db).find(k => k.toLowerCase() === inputUser.toLowerCase());

            if (!targetUser) return sendTelegramNotification(`❌ Không tìm thấy user \`${inputUser}\` trên web này!`, messageId);
            if (isNaN(amount) || amount <= 0) return sendTelegramNotification(`❌ Sai định dạng số tiền!`, messageId);

            db[targetUser].balance += amount;
            db[targetUser].deposits = db[targetUser].deposits || [];
            
            let pendingTx = db[targetUser].deposits.find(d => d.amount === amount && d.status === 'Chờ duyệt');
            if (pendingTx) pendingTx.status = 'Thành công';
            else db[targetUser].deposits.push({ amount: amount, date: new Date().toLocaleString('vi-VN'), method: "Admin Bot", status: "Thành công" });
            
            saveDB();
            sendTelegramNotification(`✅ Đã duyệt cộng ${formatMoney(amount)} cho \`${targetUser}\``, messageId);
            if (currentUser === targetUser) updateProfileData();
            if (currentUser === 'admin') renderAdminTab();
        }
    }
    
    else if (cleanText.toLowerCase().startsWith('/doimatkhau')) {
        const parts = cleanText.split(' ');
        if (parts.length >= 3) {
            let inputUser = parts[1];
            const newPass = parts[2];
            let targetUser = Object.keys(db).find(k => k.toLowerCase() === inputUser.toLowerCase());
            
            if (targetUser) {
                db[targetUser].password = newPass;
                saveDB();
                sendTelegramNotification(`✅ *ĐỔI MẬT KHẨU THÀNH CÔNG*\n👤 Tài khoản: \`${targetUser}\`\n🔑 Mật khẩu mới: \`${newPass}\``, messageId);
            } else {
                sendTelegramNotification(`❌ Lỗi: Không tìm thấy tài khoản \`${inputUser}\`.`, messageId);
            }
        }
    }
    
    else if (cleanText.toLowerCase().startsWith('/hang')) {
        const key = cleanText.substring(5).trim();
        if (!key) return;
        let orderProcessed = false;

        for (let user in db) {
            db[user].orders = db[user].orders || [];
            let pendingIdx = db[user].orders.findIndex(o => o.status === 'Đang tiến hành');
            if (pendingIdx !== -1) {
                db[user].orders[pendingIdx].status = 'Hoàn thành';
                db[user].orders[pendingIdx].name += `\n🔑 Key/Thông tin: ${key}`;
                
                db[user].availableKeys = db[user].availableKeys || [];
                db[user].availableKeys.push(key);
                
                saveDB();
                orderProcessed = true;
                sendTelegramNotification(`✅ *ĐÃ TRẢ HÀNG THÀNH CÔNG*\n👤 Khách hàng: \`${user}\`\n🔑 Chi tiết: \`${key}\``, messageId);
                if (currentUser === user) updateProfileData();
                if (currentUser === 'admin') renderAdminTab(); // Load lại tab nếu admin đang trực tiếp xem
                break;
            }
        }
        if (!orderProcessed) sendTelegramNotification(`⚠️ Không có đơn hàng nào đang chờ xử lý.`, messageId);
    }
}

// ==========================================
// 7. BẢNG ĐIỀU KHIỂN DÀNH RIÊNG CHO ADMIN
// ==========================================
function renderAdminTab() {
    // 1. Render danh sách yêu cầu nạp tiền
    const containerDeposits = document.getElementById('admin-pending-deposits');
    if (containerDeposits) {
        containerDeposits.innerHTML = '';
        let hasPendingDeposit = false;

        for (const user in db) {
            let userDeposits = db[user].deposits || [];
            userDeposits.forEach((dep, index) => {
                if (dep.status === 'Chờ duyệt') {
                    hasPendingDeposit = true;
                    containerDeposits.innerHTML += `
                        <div class="admin-card">
                            <div class="admin-card-info">
                                <p class="admin-user"><i class="fas fa-user"></i> ${user}</p>
                                <p class="admin-amount">+${formatMoney(dep.amount)}</p>
                                <p style="color: var(--text-muted);"><i class="fas fa-clock"></i> ${dep.date}</p>
                            </div>
                            <div class="admin-actions">
                                <button class="btn-approve" onclick="approveDepositViaWeb('${user}', ${index}, ${dep.amount})">
                                    <i class="fas fa-check-double"></i> Duyệt Ngay
                                </button>
                            </div>
                        </div>`;
                }
            });
        }
        if (!hasPendingDeposit) containerDeposits.innerHTML = '<p style="text-align:center; color:gray; padding: 20px;">Không có yêu cầu nạp tiền nào đang chờ.</p>';
    }

    // 2. Render danh sách đơn hàng chờ duyệt
    renderAdminOrders();
}

function approveDepositViaWeb(targetUser, depositIndex, amount) {
    if (confirm(`Cộng ${formatMoney(amount)} cho tài khoản ${targetUser}?`)) {
        db[targetUser].balance += amount;
        db[targetUser].deposits[depositIndex].status = 'Thành công';
        saveDB(); 

        sendTelegramNotification(`✅ *ADMIN VỪA DUYỆT ĐƠN NẠP TRÊN WEB*\n👤 Khách: \`${targetUser}\`\n💰 Số dư: +${formatMoney(amount)}`);
        showToast(`Đã duyệt thành công cho ${targetUser}!`, 'success');
        
        renderAdminTab();
        updateProfileData();
    }
}

// ==========================================
// BỔ SUNG: XỬ LÝ ĐƠN HÀNG DÀNH CHO ADMIN
// ==========================================
function renderAdminOrders() {
    const containerOrders = document.getElementById('admin-pending-orders');
    if (!containerOrders) return;
    containerOrders.innerHTML = '';
    let hasPendingOrder = false;

    // Duyệt qua từng tài khoản trong DB để tìm các đơn có trạng thái "Đang tiến hành"
    Object.keys(db).forEach(user => {
        if (db[user].orders && Array.isArray(db[user].orders)) {
            db[user].orders.forEach((order, index) => {
                if (order.status === 'Đang tiến hành') {
                    hasPendingOrder = true;
                    containerOrders.innerHTML += `
                        <div class="admin-card" style="border-left: 4px solid #ef4444; margin-bottom: 15px;">
                            <div class="admin-card-info">
                                <p class="admin-user" style="color: #ef4444;"><i class="fas fa-user"></i> Khách mua: <b>${user}</b></p>
                                <p class="admin-product" style="font-weight: 700; margin: 6px 0;"><i class="fas fa-box"></i> Sản phẩm: <span>${order.name}</span></p>
                                <p style="color: var(--text-muted); font-size: 12px;"><i class="fas fa-clock"></i> Thời gian mua: ${order.date}</p>
                            </div>
                            <div class="admin-actions">
                                <button class="btn-approve" style="background: #28a745; border: none; color: white; padding: 10px 15px; border-radius: 8px; cursor: pointer; font-weight: 600;" onclick="approveOrderViaWeb('${user}', ${index})">
                                    <i class="fas fa-check-circle"></i> Hoàn Thành
                                </button>
                            </div>
                        </div>`;
                }
            });
        }
    });

    if (!hasPendingOrder) {
        containerOrders.innerHTML = '<p style="text-align:center; color:gray; padding: 20px;">Không có đơn hàng nào đang chờ xử lý.</p>';
    }
}

function approveOrderViaWeb(targetUser, orderIndex) {
    if (!db[targetUser] || !db[targetUser].orders[orderIndex]) {
        showToast('Đơn hàng hoặc người dùng không tồn tại!', 'danger');
        return;
    }

    const orderInfo = db[targetUser].orders[orderIndex];
    
    if (confirm(`Xác nhận hoàn thành đơn hàng [${orderInfo.name}] cho tài khoản ${targetUser}?`)) {
        // Cập nhật trạng thái thành công
        db[targetUser].orders[orderIndex].status = 'Hoàn thành';
        saveDB(); 

        // Cập nhật lại giao diện quản trị Admin
        renderAdminOrders();

        // Bắn thông báo về Telegram
        const messageTelegram = `✅ *ADMIN VỪA HOÀN THÀNH ĐƠN HÀNG TRÊN WEB*\n👤 Người mua: \`${targetUser}\`\n📦 Sản phẩm: *${orderInfo.name}*\n🏷 Trạng thái: Đã hoàn thành và bàn giao dịch vụ.`;
        sendTelegramNotification(messageTelegram);

        showToast(`Đã duyệt hoàn thành đơn hàng cho tài khoản ${targetUser}!`, 'success');
    }
}
// Code kích hoạt nhạc nền tự động ngay khi người dùng tương tác với web
document.addEventListener('click', function playMusicOnce() {
    let audio = document.getElementById('bgMusic');
    if (audio && audio.paused) {
        audio.play().catch(error => {
            console.log("Trình duyệt chặn autoplay âm thanh: ", error);
        });
    }
    // Xóa sự kiện lắng nghe sau lần click đầu tiên để tối ưu hiệu suất
    document.removeEventListener('click', playMusicOnce);
});