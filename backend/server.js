require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const db = require('./database');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());

// Middleware для проверки токена
const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({ error: 'Требуется авторизация' });
    }

    jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
        if (err) {
            return res.status(403).json({ error: 'Недействительный токен' });
        }
        req.user = user;
        next();
    });
};

// ============= РЕГИСТРАЦИЯ =============
app.post('/api/register', async (req, res) => {
    const { username, email, password } = req.body;

    if (!username || !email || !password) {
        return res.status(400).json({ error: 'Все поля обязательны' });
    }

    if (password.length < 6) {
        return res.status(400).json({ error: 'Пароль должен быть минимум 6 символов' });
    }

    try {
        // Проверяем существование пользователя
        db.get('SELECT * FROM users WHERE email = ? OR username = ?', [email, username], async (err, user) => {
            if (err) {
                return res.status(500).json({ error: 'Ошибка сервера' });
            }

            if (user) {
                return res.status(400).json({ error: 'Пользователь уже существует' });
            }

            // Хешируем пароль
            const hashedPassword = await bcrypt.hash(password, 10);

            // Создаем пользователя
            db.run(
                'INSERT INTO users (username, email, password) VALUES (?, ?, ?)',
                [username, email, hashedPassword],
                function(err) {
                    if (err) {
                        return res.status(500).json({ error: 'Ошибка при создании пользователя' });
                    }

                    const token = jwt.sign(
                        { id: this.lastID, username, email },
                        process.env.JWT_SECRET,
                        { expiresIn: '7d' }
                    );

                    res.status(201).json({
                        message: 'Регистрация успешна',
                        token,
                        user: {
                            id: this.lastID,
                            username,
                            email
                        }
                    });
                }
            );
        });
    } catch (error) {
        res.status(500).json({ error: 'Ошибка сервера' });
    }
});

// ============= ВХОД =============
app.post('/api/login', (req, res) => {
    const { email, password } = req.body;

    if (!email || !password) {
        return res.status(400).json({ error: 'Все поля обязательны' });
    }

    db.get('SELECT * FROM users WHERE email = ?', [email], async (err, user) => {
        if (err) {
            return res.status(500).json({ error: 'Ошибка сервера' });
        }

        if (!user) {
            return res.status(400).json({ error: 'Неверный email или пароль' });
        }

        const validPassword = await bcrypt.compare(password, user.password);
        if (!validPassword) {
            return res.status(400).json({ error: 'Неверный email или пароль' });
        }

        // Обновляем время последнего входа
        db.run('UPDATE users SET last_login = CURRENT_TIMESTAMP WHERE id = ?', [user.id]);

        const token = jwt.sign(
            { id: user.id, username: user.username, email: user.email },
            process.env.JWT_SECRET,
            { expiresIn: '7d' }
        );

        res.json({
            message: 'Вход выполнен успешно',
            token,
            user: {
                id: user.id,
                username: user.username,
                email: user.email,
                hwid: user.hwid,
                subscription_end: user.subscription_end,
                subscription_type: user.subscription_type
            }
        });
    });
});

// ============= ПРОФИЛЬ =============
app.get('/api/profile', authenticateToken, (req, res) => {
    db.get('SELECT id, username, email, hwid, subscription_end, subscription_type, created_at FROM users WHERE id = ?', 
        [req.user.id], 
        (err, user) => {
            if (err) {
                return res.status(500).json({ error: 'Ошибка сервера' });
            }

            if (!user) {
                return res.status(404).json({ error: 'Пользователь не найден' });
            }

            res.json({ user });
        }
    );
});

// ============= АКТИВАЦИЯ КЛЮЧА =============
app.post('/api/activate', authenticateToken, (req, res) => {
    const { key } = req.body;

    if (!key) {
        return res.status(400).json({ error: 'Ключ не указан' });
    }

    // Проверяем ключ
    db.get('SELECT * FROM activation_keys WHERE key = ? AND used = 0', [key], (err, keyData) => {
        if (err) {
            return res.status(500).json({ error: 'Ошибка сервера' });
        }

        if (!keyData) {
            return res.status(400).json({ error: 'Ключ недействителен или уже использован' });
        }

        // Получаем текущую подписку пользователя
        db.get('SELECT subscription_end FROM users WHERE id = ?', [req.user.id], (err, user) => {
            if (err) {
                return res.status(500).json({ error: 'Ошибка сервера' });
            }

            let newEndDate;
            const now = new Date();
            
            if (user.subscription_end && new Date(user.subscription_end) > now) {
                // Продлеваем существующую подписку
                const currentEnd = new Date(user.subscription_end);
                currentEnd.setDate(currentEnd.getDate() + keyData.days);
                newEndDate = currentEnd.toISOString();
            } else {
                // Создаем новую подписку
                now.setDate(now.getDate() + keyData.days);
                newEndDate = now.toISOString();
            }

            // Обновляем пользователя
            db.run(
                'UPDATE users SET subscription_end = ?, subscription_type = ? WHERE id = ?',
                [newEndDate, `${keyData.days} дней`, req.user.id],
                (err) => {
                    if (err) {
                        return res.status(500).json({ error: 'Ошибка при активации' });
                    }

                    // Помечаем ключ как использованный
                    db.run(
                        'UPDATE activation_keys SET used = 1, used_by = ?, used_at = CURRENT_TIMESTAMP WHERE id = ?',
                        [req.user.id, keyData.id]
                    );

                    res.json({
                        message: 'Ключ успешно активирован',
                        subscription_end: newEndDate,
                        days_added: keyData.days
                    });
                }
            );
        });
    });
});

// ============= ГЕНЕРАЦИЯ КЛЮЧА (ADMIN) =============
app.post('/api/admin/generate-key', (req, res) => {
    const { days, count = 1 } = req.body;

    if (!days || days <= 0) {
        return res.status(400).json({ error: 'Укажите количество дней' });
    }

    const keys = [];
    let generated = 0;

    for (let i = 0; i < count; i++) {
        const key = `LUSTER-${uuidv4().toUpperCase().substring(0, 8)}-${uuidv4().toUpperCase().substring(0, 8)}`;
        
        db.run(
            'INSERT INTO activation_keys (key, days) VALUES (?, ?)',
            [key, days],
            (err) => {
                if (err) {
                    console.error('Ошибка генерации ключа:', err);
                } else {
                    keys.push(key);
                    generated++;
                    
                    if (generated === count) {
                        res.json({
                            message: `Сгенерировано ${count} ключей`,
                            keys
                        });
                    }
                }
            }
        );
    }
});

// ============= ПРИВЯЗКА HWID =============
app.post('/api/hwid/bind', authenticateToken, (req, res) => {
    const { hwid } = req.body;

    if (!hwid) {
        return res.status(400).json({ error: 'HWID не указан' });
    }

    db.get('SELECT hwid FROM users WHERE id = ?', [req.user.id], (err, user) => {
        if (err) {
            return res.status(500).json({ error: 'Ошибка сервера' });
        }

        if (user.hwid && user.hwid !== hwid) {
            return res.status(400).json({ error: 'HWID уже привязан. Используйте сброс HWID.' });
        }

        db.run('UPDATE users SET hwid = ? WHERE id = ?', [hwid, req.user.id], (err) => {
            if (err) {
                return res.status(500).json({ error: 'Ошибка при привязке HWID' });
            }

            res.json({ message: 'HWID успешно привязан', hwid });
        });
    });
});

// ============= ПРОВЕРКА ПОДПИСКИ (для клиента) =============
app.post('/api/check-subscription', (req, res) => {
    const { email, hwid } = req.body;

    if (!email || !hwid) {
        return res.status(400).json({ error: 'Email и HWID обязательны' });
    }

    db.get('SELECT * FROM users WHERE email = ?', [email], (err, user) => {
        if (err) {
            return res.status(500).json({ error: 'Ошибка сервера' });
        }

        if (!user) {
            return res.status(404).json({ error: 'Пользователь не найден' });
        }

        // Проверяем HWID
        if (user.hwid && user.hwid !== hwid) {
            return res.status(403).json({ error: 'HWID не совпадает' });
        }

        // Проверяем подписку
        if (!user.subscription_end) {
            return res.status(403).json({ error: 'Нет активной подписки' });
        }

        const now = new Date();
        const subEnd = new Date(user.subscription_end);

        if (subEnd < now) {
            return res.status(403).json({ error: 'Подписка истекла' });
        }

        // Если HWID не привязан, привязываем
        if (!user.hwid) {
            db.run('UPDATE users SET hwid = ? WHERE id = ?', [hwid, user.id]);
        }

        res.json({
            valid: true,
            username: user.username,
            subscription_end: user.subscription_end,
            days_left: Math.ceil((subEnd - now) / (1000 * 60 * 60 * 24))
        });
    });
});

// ============= СТАТИСТИКА =============
app.get('/api/stats', (req, res) => {
    db.get('SELECT COUNT(*) as total_users FROM users', (err, users) => {
        if (err) {
            return res.status(500).json({ error: 'Ошибка сервера' });
        }

        db.get('SELECT COUNT(*) as active_subs FROM users WHERE subscription_end > datetime("now")', (err, subs) => {
            if (err) {
                return res.status(500).json({ error: 'Ошибка сервера' });
            }

            db.get('SELECT COUNT(*) as total_purchases FROM purchases WHERE status = "completed"', (err, purchases) => {
                if (err) {
                    return res.status(500).json({ error: 'Ошибка сервера' });
                }

                res.json({
                    total_users: users.total_users,
                    active_subscriptions: subs.active_subs,
                    total_purchases: purchases.total_purchases
                });
            });
        });
    });
});

// Запуск сервера
app.listen(PORT, () => {
    console.log(`
╔═══════════════════════════════════════╗
║   LusterDLC Backend Server            ║
║   Сервер запущен на порту ${PORT}       ║
║   http://localhost:${PORT}              ║
╚═══════════════════════════════════════╝
    `);
});
