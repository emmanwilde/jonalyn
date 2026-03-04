// ============================================
// FIREBASE CONFIG - Your web app config
// ============================================
const firebaseConfig = {
    apiKey: "AIzaSyDHeOI_ZLhCFfc_M5d5ylPrxNMzk4Uvd5k",
    authDomain: "jonadash-4bd2d.firebaseapp.com",
    databaseURL: "https://jonadash-4bd2d-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId: "jonadash-4bd2d",
    storageBucket: "jonadash-4bd2d.firebasestorage.app",
    messagingSenderId: "301083356200",
    appId: "1:301083356200:web:7f2fe30a72bdaa0c29d91d"
};

// Initialize Firebase
console.log('Initializing Firebase...');
firebase.initializeApp(firebaseConfig);
const database = firebase.database();
const auth = firebase.auth();
console.log('Firebase initialized');

// ============================================
// GLOBAL VARIABLES
// ============================================
let allData = [];
let filteredData = [];
let summaryData = null;
let charts = {};

// ============================================
// THEME SWITCHER
// ============================================
function changeTheme(theme) {
    if (theme === 'default') {
        document.documentElement.removeAttribute('data-theme');
    } else {
        document.documentElement.setAttribute('data-theme', theme);
    }
    localStorage.setItem('dashboardTheme', theme);
    updateThemeSwitcherArrow(theme);
    updateChartColors();
}

function updateThemeSwitcherArrow(theme) {
    const select = document.getElementById('themeSelect');
    const arrowColor = theme === 'dark' || theme === 'cinnamon' || theme === 'dark-amber' || theme === 'espresso' ? 'e5e9f0' : '333';
    select.style.backgroundImage = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%23${arrowColor}' d='M6 8L1 3h10z'/%3E%3C/svg%3E")`;
}

function loadSavedTheme() {
    const savedTheme = localStorage.getItem('dashboardTheme');
    if (savedTheme) {
        document.getElementById('themeSelect').value = savedTheme;
        changeTheme(savedTheme);
    }
}

function getChartColors() {
    const style = getComputedStyle(document.documentElement);
    const bgColor = style.getPropertyValue('--card-bg').trim();
    const textColor = style.getPropertyValue('--text-color').trim();
    const borderColor = style.getPropertyValue('--border-color').trim();
    const primaryColor = style.getPropertyValue('--primary-color').trim();
    
    return {
        bgColor,
        textColor,
        borderColor,
        primaryColor
    };
}

function updateChartColors() {
    const colors = getChartColors();
    if (charts.trend) {
        charts.trend.data.datasets[0].borderColor = colors.primaryColor;
        charts.trend.data.datasets[0].backgroundColor = colors.primaryColor + '20';
        charts.trend.update();
    }
    if (charts.channel) {
        charts.channel.data.datasets[0].backgroundColor = ['#2563eb', '#10b981', '#94a3b8'];
        charts.channel.update();
    }
}

// ============================================
// AUTHENTICATION
// ============================================
const AUTH_EMAIL = 'jonalyn@fake.com';

auth.onAuthStateChanged(function(user) {
    if (user) {
        document.getElementById('loginScreen').style.display = 'none';
        document.getElementById('mainContent').style.display = 'block';
        initDashboard();
    } else {
        document.getElementById('loginScreen').style.display = 'flex';
        document.getElementById('mainContent').style.display = 'none';
    }
});

document.getElementById('loginForm').addEventListener('submit', function(e) {
    e.preventDefault();
    const username = document.getElementById('username').value;
    const password = document.getElementById('password').value;
    const errorEl = document.getElementById('loginError');
    
    const email = username + '@fake.com';
    
    auth.signInWithEmailAndPassword(email, password)
        .then(function() {
            errorEl.textContent = '';
        })
        .catch(function(error) {
            errorEl.textContent = 'Invalid username or password';
        });
});

function logout() {
    auth.signOut();
}

// ============================================
// INITIALIZATION
// ============================================
function initDashboard() {
    console.log('DOM loaded, setting dates...');
    loadSavedTheme();
    const end = new Date();
    const start = new Date();
    start.setDate(start.getDate() - 30);
    
    document.getElementById('startDate').value = formatDateForInput(start);
    document.getElementById('endDate').value = formatDateForInput(end);
    
    loadData();
}

// ============================================
// LOAD DATA FROM FIREBASE
// ============================================
function loadData() {
    showLoading();
    
    try {
        console.log('Loading data from Firebase...');
        
        // Load summary first
        const summaryRef = database.ref('summary');
        summaryRef.once('value').then((snapshot) => {
            summaryData = snapshot.val();
            console.log('Summary data:', summaryData);
            
            if (summaryData && summaryData.lastUpdated) {
                document.getElementById('lastUpdated').textContent = 
                    `Last updated: ${new Date(summaryData.lastUpdated).toLocaleString()}`;
            }
        }).catch(error => {
            console.error('Summary error:', error);
        });

        // Load transactions
        const transactionsRef = database.ref('transactions');
        
        transactionsRef.once('value').then((snapshot) => {
            const data = snapshot.val();
            console.log('Raw transactions data:', data);
            
            if (data) {
                // Convert object to array
                allData = Object.values(data);
                console.log(`✅ Loaded ${allData.length} transactions from Firebase`);
                
                if (allData.length > 0) {
                    console.log('Sample transaction:', allData[0]);
                    applyDateFilter();
                } else {
                    showError('No transactions found in Firebase');
                }
            } else {
                showError('No data found in Firebase. Run import first.');
            }
            
            hideLoading();
        }).catch(error => {
            console.error('Firebase error:', error);
            showError(error.message);
            hideLoading();
        });
        
    } catch (error) {
        console.error('Error:', error);
        showError(error.message);
        hideLoading();
    }
}

// ============================================
// FILTER FUNCTIONS
// ============================================
function applyDateFilter() {
    if (allData.length === 0) {
        console.log('No data to filter');
        return;
    }
    
    const startDate = new Date(document.getElementById('startDate').value);
    const endDate = new Date(document.getElementById('endDate').value);
    endDate.setHours(23, 59, 59);
    
    console.log('Filtering from', startDate, 'to', endDate);
    
    filteredData = allData.filter(tx => {
        if (!tx.batchDate) return false;
        const txDate = new Date(tx.batchDate);
        return txDate >= startDate && txDate <= endDate;
    });
    
    console.log(`Filtered to ${filteredData.length} transactions`);
    updateDashboard();
}

function setQuickFilter(period) {
    // Remove active class from all chips
    document.querySelectorAll('.filter-chip').forEach(chip => {
        chip.classList.remove('active');
    });
    
    // Add active class to clicked chip
    event.target.classList.add('active');
    
    const today = new Date();
    let start = new Date();
    let end = new Date();
    
    switch(period) {
        case 'today':
            start = new Date();
            end = new Date();
            break;
        case 'yesterday':
            start.setDate(start.getDate() - 1);
            end.setDate(end.getDate() - 1);
            break;
        case 'week':
            start.setDate(start.getDate() - start.getDay());
            end = new Date();
            break;
        case 'month':
            start = new Date(today.getFullYear(), today.getMonth(), 1);
            end = new Date();
            break;
        case 'month1-15':
            start = new Date(today.getFullYear(), today.getMonth(), 1);
            end = new Date(today.getFullYear(), today.getMonth(), 15);
            break;
        case 'month16-31':
            start = new Date(today.getFullYear(), today.getMonth(), 16);
            end = new Date(today.getFullYear(), today.getMonth() + 1, 0);
            break;
        case 'previous':
            start = new Date(today.getFullYear(), today.getMonth() - 1, 1);
            end = new Date(today.getFullYear(), today.getMonth(), 0);
            break;
        case 'all':
            if (allData.length > 0) {
                const dates = allData.map(tx => new Date(tx.batchDate)).filter(d => !isNaN(d));
                if (dates.length > 0) {
                    start = new Date(Math.min(...dates));
                    end = new Date(Math.max(...dates));
                }
            }
            break;
    }
    
    document.getElementById('startDate').value = formatDateForInput(start);
    document.getElementById('endDate').value = formatDateForInput(end);
    
    applyDateFilter();
}

// ============================================
// DASHBOARD UPDATE FUNCTIONS
// ============================================
function updateDashboard() {
    if (filteredData.length === 0) {
        document.getElementById('kpiCards').innerHTML = '<div class="kpi-card">No data for selected period</div>';
        return;
    }
    
    updateKPIs();
    updateDailyTable();
    updateBranchList();
    updateRecentTransactions();
    updateCharts();
}

function updateKPIs() {
    let totalAmount = 0;
    let totalGcash = 0;
    let totalAlipay = 0;
    let verifiedCount = 0;
    let pendingCount = 0;
    
    filteredData.forEach(tx => {
        const amount = parseFloat(tx.amount) || 0;
        const channel = tx.channel || '';
        const status = tx.verification || '';
        
        totalAmount += amount;
        if (channel.toLowerCase().includes('gcash')) totalGcash += amount;
        if (channel.toLowerCase().includes('alipay')) totalAlipay += amount;
        if (status === 'VERIFIED') verifiedCount++;
        if (status === 'PENDING') pendingCount++;
    });
    
    const avgTransaction = filteredData.length > 0 ? totalAmount / filteredData.length : 0;
    
    document.getElementById('kpiCards').innerHTML = `
        <div class="kpi-card">
            <div class="kpi-label">Total Transactions</div>
            <div class="kpi-value">${filteredData.length.toLocaleString()}</div>
        </div>
        <div class="kpi-card">
            <div class="kpi-label">Total Amount</div>
            <div class="kpi-value">&#8369;${formatNumber(totalAmount)}</div>
        </div>
        <div class="kpi-card">
            <div class="kpi-label">Average Transaction</div>
            <div class="kpi-value">&#8369;${formatNumber(avgTransaction)}</div>
        </div>
        <div class="kpi-card">
            <div class="kpi-label">Verified</div>
            <div class="kpi-value">${verifiedCount}</div>
        </div>
    `;
}

function updateDailyTable() {
    const dailyMap = new Map();
    
    filteredData.forEach(tx => {
        const date = tx.batchDate;
        if (!date) return;
        
        const dateStr = new Date(date).toLocaleDateString();
        const amount = parseFloat(tx.amount) || 0;
        const channel = tx.channel || '';
        if (!dailyMap.has(dateStr)) {
            dailyMap.set(dateStr, { count: 0, gcash: 0, alipay: 0, total: 0 });
        }
        
        const day = dailyMap.get(dateStr);
        day.count++;
        day.total += amount;
        if (channel.toLowerCase().includes('gcash')) day.gcash += amount;
        if (channel.toLowerCase().includes('alipay')) day.alipay += amount;
    });
    
    const sortedDays = Array.from(dailyMap.entries()).sort((a, b) => {
        return new Date(b[0]) - new Date(a[0]);
    });
    
    document.getElementById('dailyCount').textContent = `${sortedDays.length} days`;
    
    document.getElementById('dailyBody').innerHTML = sortedDays.map(([date, data]) => `
        <tr>
            <td>${date}</td>
            <td>${data.count}</td>
            <td class="amount">&#8369;${formatNumber(data.gcash)}</td>
            <td class="amount">&#8369;${formatNumber(data.alipay)}</td>
            <td class="amount">&#8369;${formatNumber(data.total)}</td>
        </tr>
    `).join('');
}

function updateBranchList() {
    const branchMap = new Map();
    
    filteredData.forEach(tx => {
        const branch = tx.branch || 'Unknown';
        const amount = parseFloat(tx.amount) || 0;
        
        if (!branchMap.has(branch)) {
            branchMap.set(branch, { count: 0, total: 0 });
        }
        
        const data = branchMap.get(branch);
        data.count++;
        data.total += amount;
    });
    
    const branches = Array.from(branchMap.entries())
        .sort((a, b) => b[1].total - a[1].total);
    
    document.getElementById('branchCount').textContent = `${branches.length} branches`;
    
    const maxTotal = branches.length > 0 ? branches[0][1].total : 1;
    
    document.getElementById('branchList').innerHTML = branches.map(([branch, data]) => `
        <div class="branch-item">
            <span class="branch-name">${branch}</span>
            <div class="branch-stats">
                <span>${data.count} tx</span>
                <span class="amount">&#8369;${formatNumber(data.total)}</span>
            </div>
            <div class="progress-bar">
                <div class="progress-fill" style="width: ${(data.total / maxTotal * 100)}%"></div>
            </div>
        </div>
    `).join('');
}

function updateRecentTransactions() {
    const recent = filteredData.slice(-10).reverse();
    
    document.getElementById('recentBody').innerHTML = recent.map(tx => {
        const date = tx.batchDate || '';
        const branch = tx.branch || '';
        const channel = tx.channel || '';
        const amount = parseFloat(tx.amount) || 0;
        const status = tx.verification || 'PENDING';
        
        const statusClass = status === 'VERIFIED' ? 'verified' : 
                           status === 'MISMATCH' ? 'mismatch' : 'pending';
        
        return `
            <tr>
                <td>${date ? new Date(date).toLocaleDateString() : ''}</td>
                <td>${branch}</td>
                <td>${channel}</td>
                <td class="amount">&#8369;${formatNumber(amount)}</td>
                <td><span class="badge ${statusClass}">${status}</span></td>
            </tr>
        `;
    }).join('');
}

function updateCharts() {
    const colors = getChartColors();
    
    if (charts.trend) charts.trend.destroy();
    if (charts.channel) charts.channel.destroy();
    
    const dailyMap = new Map();
    filteredData.forEach(tx => {
        const date = tx.batchDate;
        if (!date) return;
        const dateStr = new Date(date).toLocaleDateString();
        const amount = parseFloat(tx.amount) || 0;
        dailyMap.set(dateStr, (dailyMap.get(dateStr) || 0) + amount);
    });
    
    const sortedDays = Array.from(dailyMap.entries())
        .sort((a, b) => new Date(a[0]) - new Date(b[0]))
        .slice(-14);
    
    const trendCtx = document.getElementById('trendChart').getContext('2d');
    charts.trend = new Chart(trendCtx, {
        type: 'line',
        data: {
            labels: sortedDays.map(d => d[0]),
            datasets: [{
                label: 'Daily Amount',
                data: sortedDays.map(d => d[1]),
                borderColor: colors.primaryColor,
                backgroundColor: colors.primaryColor + '20',
                tension: 0.4,
                fill: true
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
                x: {
                    ticks: { color: colors.textColor },
                    grid: { color: colors.borderColor }
                },
                y: {
                    ticks: { color: colors.textColor },
                    grid: { color: colors.borderColor }
                }
            }
        }
    });
    
    let gcash = 0, alipay = 0, other = 0;
    filteredData.forEach(tx => {
        const channel = tx.channel || '';
        const amount = parseFloat(tx.amount) || 0;
        if (channel.toLowerCase().includes('gcash')) gcash += amount;
        else if (channel.toLowerCase().includes('alipay')) alipay += amount;
        else other += amount;
    });
    
    const channelCtx = document.getElementById('channelChart').getContext('2d');
    charts.channel = new Chart(channelCtx, {
        type: 'doughnut',
        data: {
            labels: ['GCash', 'Alipay', 'Other'],
            datasets: [{
                data: [gcash, alipay, other],
                backgroundColor: ['#2563eb', '#10b981', '#94a3b8'],
                borderWidth: 0
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { 
                legend: { 
                    position: 'bottom',
                    labels: { color: colors.textColor }
                } 
            }
        }
    });
}

// ============================================
// HELPER FUNCTIONS
// ============================================
function formatDateForInput(date) {
    return date.toISOString().split('T')[0];
}

function formatNumber(num) {
    return num.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function showLoading() {
    document.getElementById('dashboardContent').style.display = 'none';
    document.getElementById('loading').style.display = 'flex';
    document.getElementById('error').style.display = 'none';
}

function hideLoading() {
    document.getElementById('loading').style.display = 'none';
    document.getElementById('dashboardContent').style.display = 'block';
}

function showError(message) {
    document.getElementById('dashboardContent').style.display = 'none';
    document.getElementById('loading').style.display = 'none';
    
    const errorDiv = document.getElementById('error');
    errorDiv.innerHTML = `
        <p>${message}</p>
        <button onclick="loadData()">Retry</button>
    `;
    errorDiv.style.display = 'block';
}

function showTransactionModal() {
    const modal = document.getElementById('transactionModal');
    const tbody = document.getElementById('transactionBody');
    
    if (filteredData.length === 0) {
        applyDateFilter();
    }
    
    const sortedData = [...filteredData].sort((a, b) => {
        const dateA = new Date(a.batchDate || 0);
        const dateB = new Date(b.batchDate || 0);
        if (dateA - dateB !== 0) return dateA - dateB;
        const branchA = (a.branch || '').toLowerCase();
        const branchB = (b.branch || '').toLowerCase();
        return branchA.localeCompare(branchB);
    });
    
    tbody.innerHTML = sortedData.map(tx => {
        const channel = tx.channel || '';
        let codeClass = '';
        if (channel.toLowerCase().includes('gcash')) codeClass = 'gcash-code';
        else if (channel.toLowerCase().includes('qrph')) codeClass = 'qrph-code';
        
        return `
            <tr>
                <td>${tx.batchDate ? new Date(tx.batchDate).toLocaleDateString() : ''}</td>
                <td>${tx.branch || ''}</td>
                <td class="amount">${formatNumber(tx.amount || 0)}</td>
                <td>${tx.transactionCode || ''}</td>
                <td class="${codeClass}">${channel}</td>
                <td class="amount">${formatNumber(tx.settlementAmount || tx.amount || 0)}</td>
            </tr>
        `;
    }).join('');
    
    modal.style.display = 'flex';
}

function closeModal() {
    document.getElementById('transactionModal').style.display = 'none';
}
