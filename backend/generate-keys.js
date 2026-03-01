const { v4: uuidv4 } = require('uuid');
const db = require('./database');

// Функция генерации ключей
function generateKeys(days, count) {
    console.log(`\n🔑 Генерация ${count} ключей на ${days} дней...\n`);
    
    const keys = [];
    let generated = 0;

    for (let i = 0; i < count; i++) {
        const key = `LUSTER-${uuidv4().toUpperCase().substring(0, 8)}-${uuidv4().toUpperCase().substring(0, 8)}`;
        
        db.run(
            'INSERT INTO activation_keys (key, days) VALUES (?, ?)',
            [key, days],
            (err) => {
                if (err) {
                    console.error('❌ Ошибка:', err);
                } else {
                    keys.push(key);
                    generated++;
                    console.log(`✓ ${key}`);
                    
                    if (generated === count) {
                        console.log(`\n✅ Успешно сгенерировано ${count} ключей!\n`);
                        process.exit(0);
                    }
                }
            }
        );
    }
}

// Получаем параметры из командной строки
const args = process.argv.slice(2);
const days = parseInt(args[0]) || 30;
const count = parseInt(args[1]) || 1;

// Ждем инициализации БД
setTimeout(() => {
    generateKeys(days, count);
}, 1000);
