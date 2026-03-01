const sqlite3 = require('sqlite3').verbose();
const path = require('path');

// Создаем базу данных
const db = new sqlite3.Database(path.join(__dirname, 'lusterdlc.db'), (err) => {
    if (err) {
        console.error('Ошибка подключения к БД:', err);
    } else {
        console.log('✓ Подключено к базе данных SQLite');
        initDatabase();
    }
});

// Инициализация таблиц
function initDatabase() {
    // Таблица пользователей
    db.run(`
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE NOT NULL,
            email TEXT UNIQUE NOT NULL,
            password TEXT NOT NULL,
            hwid TEXT,
            subscription_end DATE,
            subscription_type TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            last_login DATETIME
        )
    `, (err) => {
        if (err) console.error('Ошибка создания таблицы users:', err);
        else console.log('✓ Таблица users готова');
    });

    // Таблица ключей активации
    db.run(`
        CREATE TABLE IF NOT EXISTS activation_keys (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            key TEXT UNIQUE NOT NULL,
            days INTEGER NOT NULL,
            used BOOLEAN DEFAULT 0,
            used_by INTEGER,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            used_at DATETIME,
            FOREIGN KEY (used_by) REFERENCES users(id)
        )
    `, (err) => {
        if (err) console.error('Ошибка создания таблицы activation_keys:', err);
        else console.log('✓ Таблица activation_keys готова');
    });

    // Таблица покупок
    db.run(`
        CREATE TABLE IF NOT EXISTS purchases (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            amount REAL NOT NULL,
            days INTEGER NOT NULL,
            status TEXT DEFAULT 'pending',
            payment_id TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id)
        )
    `, (err) => {
        if (err) console.error('Ошибка создания таблицы purchases:', err);
        else console.log('✓ Таблица purchases готова');
    });

    // Таблица сбросов HWID
    db.run(`
        CREATE TABLE IF NOT EXISTS hwid_resets (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            old_hwid TEXT,
            new_hwid TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id)
        )
    `, (err) => {
        if (err) console.error('Ошибка создания таблицы hwid_resets:', err);
        else console.log('✓ Таблица hwid_resets готова');
    });
}

module.exports = db;
