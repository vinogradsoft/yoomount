# Event Dispatch Thread (EDT) в yoomount

Эта директория содержит Web Worker, реализующий паттерн **Event Dispatch Thread** (EDT) для асинхронной обработки событий бизнес-логики.

## Назначение

**EDT** (Event Dispatcher Worker) - это не вычислительный воркер, а поток диспетчеризации событий:

- Принимает события от UI потока
- Ставит их в очередь (FIFO)
- Возвращает обратно в UI для выполнения колбэков
- **Не блокирует UI** при интенсивной работе с событиями

## Архитектура

```
┌─────────────────────────────────────────────────────────────┐
│                        UI Thread                            │
│  ┌──────────────┐    postMessage    ┌──────────────────┐   │
│  │   Bus.js     │ ─────────────────▶ │  EDT Worker      │   │
│  │  (отправка)  │                    │  (очередь FIFO)  │   │
│  └──────────────┘                    └──────────────────┘   │
│                                              │              │
│                         postMessage          │              │
│  ┌──────────────┐ ◀──────────────────────────┘              │
│  │   Колбэки    │         (событие + метаданные)            │
│  │   плагинов   │                                           │
│  └──────────────┘                                           │
└─────────────────────────────────────────────────────────────┘
```

## Использование

### Базовый способ (через Bus.js)

```javascript
import Bus from './bus/Bus';

// Создаётся автоматически с EDT
const bus = new Bus(); // без параметра - используется встроенный EDT

// Или с кастомным URL (старый способ)
const bus = new Bus('/custom/worker.js');
```

### Прямое создание EDT

```javascript
import { WorkerFactory } from './workers';

// Создать EDT
const edt = WorkerFactory.createEventDispatcher();

// Отправить событие
edt.postMessage({
    head: 'remote',
    body: {
        cmd: 'process',
        params: { data: 'value' }
    }
});

// Получить результат
edt.onmessage = (e) => {
    console.log('Событие обработано:', e.data);
};
```

## Формат событий

```javascript
{
    head: 'remote',          // Тип сообщения
    body: {                  // Тело события
        cmd: 'command',
        params: { ... }
    },
    context: { ... },        // Контекст (опционально)
    _receivedAt: 1234567890  // Метаданные EDT (добавляются автоматически)
}
```

## Управление EDT

```javascript
// Получить статистику
edt.postMessage({
    head: 'control',
    body: { command: 'getStats' }
});

// Очистить очередь
edt.postMessage({
    head: 'control',
    body: { command: 'clearQueue' }
});

// Проверить связь
edt.postMessage({
    head: 'control',
    body: { command: 'ping' }
});
```

## Статистика (ответ на `getStats`)

```javascript
{
    type: 'stats',
    data: {
        processedCount: 150,     // Обработано событий
        droppedCount: 0,         // Отброшено (невалидные)
        queueLength: 3,          // Текущая очередь
        isProcessing: true,      // Идёт обработка
        memory: 1024000          // Использование памяти
    }
}
```

## Структура файлов

```
src/workers/
├── EventDispatcherWorker.js    # Основной EDT воркер
├── index.js                    # Фабрика WorkerFactory
└── README.md                   # Эта документация
```

## Отличие от вычислительных воркеров

| Аспект | EDT Worker | Вычислительный Worker |
|--------|-----------|----------------------|
| Назначение | Диспетчеризация событий | Тяжёлые вычисления |
| Блокировка UI | Нет | Нет |
| Возврат в UI | Сразу (с метаданными) | После завершения |
| Очередь | FIFO | Обычно нет |
| Использование | Bus.js, плагины | Фоновые задачи |

## Сборка

Webpack 5 автоматически собирает воркер:

```bash
npm run build
# Создаёт: dist/worker.js (EDT) + dist/quantum.js (основной)
```

## Отладка

```javascript
// В консоли DevTools
// Фильтр: [EDT]

// Просмотр сообщений воркера
edt.onmessage = (e) => console.log('[EDT Response]', e.data);
```
