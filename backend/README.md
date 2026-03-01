# LusterDLC Backend Server

## Установка и запуск

### 1. Установите Node.js
Скачайте и установите Node.js с официального сайта: https://nodejs.org/

### 2. Установите зависимости
Откройте терминал в папке `backend` и выполните:
```bash
npm install
```

### 3. Запустите сервер
```bash
npm start
```

Сервер запустится на http://localhost:3000

## API Endpoints

### Регистрация
```
POST /api/register
Body: {
  "username": "имя_пользователя",
  "email": "email@example.com",
  "password": "пароль"
}
```

### Вход
```
POST /api/login
Body: {
  "email": "email@example.com",
  "password": "пароль"
}
```

### Профиль (требуется токен)
```
GET /api/profile
Headers: {
  "Authorization": "Bearer YOUR_TOKEN"
}
```

### Активация ключа (требуется токен)
```
POST /api/activate
Headers: {
  "Authorization": "Bearer YOUR_TOKEN"
}
Body: {
  "key": "LUSTER-XXXXXXXX-XXXXXXXX"
}
```

### Генерация ключей (ADMIN)
```
POST /api/admin/generate-key
Body: {
  "days": 30,
  "count": 1
}
```

### Проверка подписки (для клиента)
```
POST /api/check-subscription
Body: {
  "email": "email@example.com",
  "hwid": "hardware_id"
}
```

### Статистика
```
GET /api/stats
```

## Генерация тестовых ключей

Для генерации ключей используйте:
```bash
curl -X POST http://localhost:3000/api/admin/generate-key \
  -H "Content-Type: application/json" \
  -d '{"days": 30, "count": 5}'
```

Или откройте в браузере: http://localhost:3000/api/admin/generate-key?days=30&count=1

## База данных

База данных SQLite создается автоматически в файле `lusterdlc.db`

### Таблицы:
- **users** - пользователи
- **activation_keys** - ключи активации
- **purchases** - покупки
- **hwid_resets** - история сбросов HWID

## Безопасность

⚠️ **ВАЖНО:** Перед развертыванием на продакшене:
1. Измените `JWT_SECRET` в файле `.env`
2. Добавьте защиту для admin endpoints
3. Настройте HTTPS
4. Добавьте rate limiting
5. Настройте CORS для вашего домена

## Интеграция с фронтендом

Обновите файлы website/script.js и website-new/script.js, добавив:

```javascript
const API_URL = 'http://localhost:3000/api';

// Регистрация
async function register(username, email, password) {
    const response = await fetch(`${API_URL}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, email, password })
    });
    return await response.json();
}

// Вход
async function login(email, password) {
    const response = await fetch(`${API_URL}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
    });
    return await response.json();
}
```
