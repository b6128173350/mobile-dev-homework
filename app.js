const API_BASE = '/api';

const CATEGORIES = {
    expense: [
        { id: 'food', name: '餐饮美食', icon: 'ph-hamburger' },
        { id: 'transport', name: '交通出行', icon: 'ph-car' },
        { id: 'shopping', name: '购物消费', icon: 'ph-shopping-bag' },
        { id: 'house', name: '居家生活', icon: 'ph-house' },
        { id: 'entertainment', name: '娱乐休闲', icon: 'ph-game-controller' },
        { id: 'health', name: '医疗健康', icon: 'ph-first-aid' },
        { id: 'education', name: '学习教育', icon: 'ph-book-open' },
        { id: 'other_expense', name: '其他支出', icon: 'ph-dots-three-circle' }
    ],
    income: [
        { id: 'salary', name: '工资收入', icon: 'ph-money' },
        { id: 'bonus', name: '奖金津贴', icon: 'ph-gift' },
        { id: 'investment', name: '投资收益', icon: 'ph-trend-up' },
        { id: 'other_income', name: '其他收入', icon: 'ph-dots-three-circle' }
    ]
};

let currentType = 'expense';
let selectedCategory = 'food';
let chartInstance = null;

document.addEventListener('DOMContentLoaded', () => {
    initNavigation();
    initAddForm();
    loadHomeData();
});

function initNavigation() {
    const navItems = document.querySelectorAll('.nav-item');
    const views = document.querySelectorAll('.view');

    navItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const targetId = item.getAttribute('data-target');
            
            navItems.forEach(nav => nav.classList.remove('active'));
            item.classList.add('active');

            views.forEach(view => {
                view.classList.remove('active');
                if (view.id === targetId) {
                    view.classList.add('active');
                }
            });

            if (targetId === 'view-home') loadHomeData();
            if (targetId === 'view-stats') loadStatsData();
        });
    });
}

function initAddForm() {
    const typeBtns = document.querySelectorAll('.type-btn');
    typeBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            typeBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentType = btn.dataset.type;
            renderCategories();
        });
    });

    renderCategories();
    document.getElementById('input-date').valueAsDate = new Date();
    document.getElementById('btn-save').addEventListener('click', saveTransaction);
}

function renderCategories() {
    const grid = document.getElementById('category-grid');
    grid.innerHTML = '';
    
    const cats = CATEGORIES[currentType];
    selectedCategory = cats[0].id;

    cats.forEach(cat => {
        const div = document.createElement('div');
        div.className = `category-item ${cat.id === selectedCategory ? 'active' : ''}`;
        div.dataset.id = cat.id;
        div.innerHTML = `
            <div class="category-icon"><i class="ph ${cat.icon}"></i></div>
            <span class="category-name">${cat.name}</span>
        `;
        div.addEventListener('click', () => {
            document.querySelectorAll('.category-item').forEach(el => el.classList.remove('active'));
            div.classList.add('active');
            selectedCategory = cat.id;
        });
        grid.appendChild(div);
    });
}

async function saveTransaction() {
    const amountStr = document.getElementById('input-amount').value;
    if (!amountStr || parseFloat(amountStr) <= 0) {
        showToast('请输入有效金额');
        return;
    }

    const data = {
        amount: parseFloat(amountStr),
        type: currentType,
        category: selectedCategory,
        date: document.getElementById('input-date').value,
        note: document.getElementById('input-note').value
    };

    try {
        const res = await fetch(`${API_BASE}/transactions`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
        
        if (res.ok) {
            showToast('保存成功');
            document.getElementById('input-amount').value = '';
            document.getElementById('input-note').value = '';
            document.querySelector('[data-target="view-home"]').click();
        }
    } catch (e) {
        showToast('保存失败，请重试');
    }
}

async function deleteTransaction(id) {
    if (!confirm('确定要删除这条记录吗？')) return;
    
    try {
        const res = await fetch(`${API_BASE}/transactions/${id}`, {
            method: 'DELETE'
        });
        
        if (res.ok) {
            showToast('已删除');
            loadHomeData();
            if (document.getElementById('view-stats').classList.contains('active')) {
                loadStatsData();
            }
        }
    } catch (e) {
        showToast('删除失败，请重试');
    }
}

async function loadHomeData() {
    try {
        const statsRes = await fetch(`${API_BASE}/statistics`);
        const stats = await statsRes.json();
        
        document.getElementById('home-balance').textContent = `¥${stats.balance.toFixed(2)}`;
        document.getElementById('home-income').textContent = `¥${stats.income.toFixed(2)}`;
        document.getElementById('home-expense').textContent = `¥${stats.expense.toFixed(2)}`;

        const txRes = await fetch(`${API_BASE}/transactions`);
        const transactions = await txRes.json();
        
        const list = document.getElementById('transaction-list');
        list.innerHTML = '';
        
        if (transactions.length === 0) {
            list.innerHTML = '<div style="text-align:center; padding: 2rem; color: #94a3b8;">暂无记录，去记一笔吧！</div>';
            return;
        }

        transactions.forEach(tx => {
            const isExpense = tx.type === 'expense';
            const catInfo = getCategoryInfo(tx.type, tx.category);
            
            const li = document.createElement('li');
            li.className = 'transaction-item';
            li.innerHTML = `
                <div class="icon-box"><i class="ph ${catInfo.icon}"></i></div>
                <div class="tx-info">
                    <div class="tx-title">${catInfo.name} ${tx.note ? `<span style="font-size:0.75rem;color:#94a3b8;font-weight:normal"> - ${tx.note}</span>` : ''}</div>
                    <div class="tx-date">${tx.date}</div>
                </div>
                <div class="tx-amount ${tx.type}">${isExpense ? '-' : '+'}¥${tx.amount.toFixed(2)}</div>
                <button class="delete-btn" onclick="deleteTransaction(${tx.id})"><i class="ph ph-trash"></i></button>
            `;
            list.appendChild(li);
        });
    } catch (e) {
        console.error('Failed to load data', e);
    }
}

async function loadStatsData() {
    try {
        const res = await fetch(`${API_BASE}/statistics`);
        const stats = await res.json();
        
        const cats = stats.expense_by_category;
        cats.sort((a, b) => b.total - a.total);
        
        renderChart(cats);
        
        const list = document.getElementById('stats-list');
        list.innerHTML = '';
        
        if (cats.length === 0) {
            list.innerHTML = '<div style="text-align:center; padding: 2rem; color: #94a3b8;">本月暂无支出数据</div>';
            return;
        }
        
        const maxTotal = cats[0].total;
        
        cats.forEach(cat => {
            const catInfo = getCategoryInfo('expense', cat.category);
            const width = (cat.total / maxTotal) * 100;
            
            const div = document.createElement('div');
            div.className = 'stat-item';
            div.innerHTML = `
                <div class="icon-box" style="width:36px;height:36px;font-size:1.2rem;"><i class="ph ${catInfo.icon}"></i></div>
                <div style="width:60px;font-size:0.875rem;">${catInfo.name}</div>
                <div class="stat-progress">
                    <div class="stat-bar" style="width: ${width}%"></div>
                </div>
                <div class="stat-amount">¥${cat.total.toFixed(2)}</div>
            `;
            list.appendChild(div);
        });
        
    } catch (e) {
        console.error('Failed to load stats', e);
    }
}

function renderChart(data) {
    const ctx = document.getElementById('expenseChart').getContext('2d');
    
    if (chartInstance) {
        chartInstance.destroy();
    }
    
    if (data.length === 0) return;
    
    const labels = data.map(item => getCategoryInfo('expense', item.category).name);
    const values = data.map(item => item.total);
    const colors = ['#6366f1', '#8b5cf6', '#ec4899', '#f43f5e', '#f59e0b', '#10b981', '#0ea5e9', '#64748b'];
    
    chartInstance = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: labels,
            datasets: [{
                data: values,
                backgroundColor: colors,
                borderWidth: 0,
                hoverOffset: 4
            }]
        },
        options: {
            responsive: true,
            plugins: {
                legend: { position: 'right' }
            },
            cutout: '70%'
        }
    });
}

function getCategoryInfo(type, id) {
    const cat = CATEGORIES[type].find(c => c.id === id);
    return cat || { name: '未知', icon: 'ph-question' };
}

function showToast(msg) {
    const toast = document.getElementById('toast');
    toast.textContent = msg;
    toast.classList.add('show');
    setTimeout(() => {
        toast.classList.remove('show');
    }, 2000);
}
