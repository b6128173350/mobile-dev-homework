import sqlite3
from flask import Flask, render_template, request, jsonify
from datetime import datetime
import os

app = Flask(__name__)
DB_FILE = 'expenses.db'

def init_db():
    conn = sqlite3.connect(DB_FILE)
    c = conn.cursor()
    c.execute('''
        CREATE TABLE IF NOT EXISTS transactions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            amount REAL NOT NULL,
            category TEXT NOT NULL,
            type TEXT NOT NULL, -- 'income' or 'expense'
            date TEXT NOT NULL,
            note TEXT
        )
    ''')
    conn.commit()
    conn.close()

# Initialize DB on startup
init_db()

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/transactions', methods=['GET'])
def get_transactions():
    conn = sqlite3.connect(DB_FILE)
    conn.row_factory = sqlite3.Row
    c = conn.cursor()
    c.execute('SELECT * FROM transactions ORDER BY date DESC, id DESC')
    rows = c.fetchall()
    conn.close()
    return jsonify([dict(row) for row in rows])

@app.route('/api/transactions', methods=['POST'])
def add_transaction():
    data = request.json
    amount = data.get('amount')
    category = data.get('category')
    type = data.get('type')
    date = data.get('date', datetime.now().strftime('%Y-%m-%d'))
    note = data.get('note', '')

    conn = sqlite3.connect(DB_FILE)
    c = conn.cursor()
    c.execute('INSERT INTO transactions (amount, category, type, date, note) VALUES (?, ?, ?, ?, ?)',
              (amount, category, type, date, note))
    conn.commit()
    new_id = c.lastrowid
    conn.close()
    return jsonify({'id': new_id, 'status': 'success'}), 201

@app.route('/api/transactions/<int:id>', methods=['DELETE'])
def delete_transaction(id):
    conn = sqlite3.connect(DB_FILE)
    c = conn.cursor()
    c.execute('DELETE FROM transactions WHERE id = ?', (id,))
    conn.commit()
    conn.close()
    return jsonify({'status': 'success'})

@app.route('/api/statistics', methods=['GET'])
def get_statistics():
    conn = sqlite3.connect(DB_FILE)
    conn.row_factory = sqlite3.Row
    c = conn.cursor()
    
    current_month = datetime.now().strftime('%Y-%m')
    
    # Calculate current month totals
    c.execute("SELECT SUM(amount) as total_expense FROM transactions WHERE type='expense' AND date LIKE ?", (f'{current_month}%',))
    expense = c.fetchone()['total_expense'] or 0
    
    c.execute("SELECT SUM(amount) as total_income FROM transactions WHERE type='income' AND date LIKE ?", (f'{current_month}%',))
    income = c.fetchone()['total_income'] or 0

    c.execute("SELECT category, SUM(amount) as total FROM transactions WHERE type='expense' AND date LIKE ? GROUP BY category", (f'{current_month}%',))
    categories = [dict(row) for row in c.fetchall()]

    conn.close()
    return jsonify({
        'current_month': current_month,
        'expense': expense,
        'income': income,
        'balance': income - expense,
        'expense_by_category': categories
    })

if __name__ == '__main__':
    app.run(debug=True, port=5000, host='0.0.0.0')
