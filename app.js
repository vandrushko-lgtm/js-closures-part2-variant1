const output = document.getElementById('output');
const print = (text, isHtml = false) => {
  output.innerHTML += isHtml ? `\n> ${text}` : `\n> ${text}`;
  output.scrollTop = output.scrollHeight;
};
document.getElementById('btnClear').addEventListener('click', () => { output.innerHTML = ""; });

// ==========================================
// БІБЛІОТЕКА МЕМОІЗАЦІЇ (Closure Patterns)
// ==========================================

// Допоміжна функція для створення об'єкта статистики
const createStats = () => ({ hits: 0, misses: 0 });

// 1. Базова мемоізація
function memoize(fn) {
  const cache = new Map();
  const stats = createStats();

  const memoized = function(...args) {
    const key = JSON.stringify(args);
    if (cache.has(key)) {
      stats.hits++;
      return cache.get(key);
    }
    stats.misses++;
    const result = fn(...args);
    cache.set(key, result);
    return result;
  };
  memoized.getStats = () => stats;
  return memoized;
}

// 2. Мемоізація з кастомним генератором ключів
function memoizeWith(keyFn, fn) {
  const cache = new Map();
  const stats = createStats();

  const memoized = function(...args) {
    const key = keyFn(...args); // Використовуємо кастомну функцію для ключа
    if (cache.has(key)) {
      stats.hits++;
      return cache.get(key);
    }
    stats.misses++;
    const result = fn(...args);
    cache.set(key, result);
    return result;
  };
  memoized.getStats = () => stats;
  return memoized;
}

// 3. LRU Мемоізація (Обмеження розміру кешу)
function memoizeLRU(fn, limit = 3) {
  const cache = new Map(); // Map зберігає порядок вставки
  const stats = createStats();

  const memoized = function(...args) {
    const key = JSON.stringify(args);
    if (cache.has(key)) {
      stats.hits++;
      // Оновлюємо "свіжість" елемента: видаляємо і додаємо знову в кінець
      const value = cache.get(key);
      cache.delete(key);
      cache.set(key, value);
      return value;
    }
    stats.misses++;
    const result = fn(...args);
    
    // Якщо перевищено ліміт - видаляємо найстаріший (перший) елемент
    if (cache.size >= limit) {
      const oldestKey = cache.keys().next().value;
      cache.delete(oldestKey);
    }
    cache.set(key, result);
    return result;
  };
  memoized.getStats = () => stats;
  memoized.getCacheSize = () => cache.size;
  return memoized;
}

// 4. Мемоізація з TTL (Time To Live)
function memoizeExpiring(fn, ttlMs) {
  const cache = new Map();
  const stats = createStats();

  const memoized = function(...args) {
    const key = JSON.stringify(args);
    const now = Date.now();

    if (cache.has(key)) {
      const { value, timestamp } = cache.get(key);
      if (now - timestamp < ttlMs) {
        stats.hits++;
        return value;
      }
    }
    stats.misses++;
    const result = fn(...args);
    cache.set(key, { value: result, timestamp: now });
    return result;
  };
  memoized.getStats = () => stats;
  return memoized;
}

// 5. Асинхронна мемоізація (для Promises / API Calls)
function memoizeAsync(fn) {
  const cache = new Map();
  const stats = createStats();

  const memoized = async function(...args) {
    const key = JSON.stringify(args);
    if (cache.has(key)) {
      stats.hits++;
      return cache.get(key); // Повертає вже вирішений Promise
    }
    stats.misses++;
    // Зберігаємо сам Promise у кеш, щоб паралельні виклики не дублювалися
    const promise = fn(...args);
    cache.set(key, promise);
    return promise;
  };
  memoized.getStats = () => stats;
  return memoized;
}

// ==========================================
// ТЕСТУВАННЯ ТА БЕНЧМАРКИ
// ==========================================

// Тест 1: Basic & Custom Key
document.getElementById('btnBasic').addEventListener('click', () => {
  print("\n--- 🛠️ Тест: Custom Key (memoizeWith) ---");
  // Функція, що повертає ключ за типом (ігноруючи самі дані)
  const extractTypeKey = (data) => data.type; 
  const processData = (data) => `Оброблено дані типу: ${data.type}`;
  
  const memoProcess = memoizeWith(extractTypeKey, processData);
  
  print(`Виклик 1 (type: 'user', id: 1): ${memoProcess({type: 'user', id: 1})}`);
  print(`Виклик 2 (type: 'user', id: 2): ${memoProcess({type: 'user', id: 2})} (Має бути кеш, бо ключ однаковий!)`);
  print(`Статистика: Hits: <span class="stat">${memoProcess.getStats().hits}</span>, Misses: <span class="stat">${memoProcess.getStats().misses}</span>`, true);
});

// Тест 2: LRU Cache
document.getElementById('btnLRU').addEventListener('click', () => {
  print("\n--- 🧠 Тест: LRU Cache (Limit: 3) ---");
  const multiplyBy10 = memoizeLRU((n) => n * 10, 3);

  multiplyBy10(1); multiplyBy10(2); multiplyBy10(3);
  print(`Додано 1, 2, 3. Розмір кешу: ${multiplyBy10.getCacheSize()}`);
  
  multiplyBy10(4); // Витіснить 1
  print(`Додано 4. Розмір кешу: ${multiplyBy10.getCacheSize()}`);
  
  multiplyBy10(2); // Виклик 2 (Hit) - перемістить 2 в кінець (найсвіжіший)
  
  print(`Статистика LRU: Hits: <span class="stat">${multiplyBy10.getStats().hits}</span>, Misses: <span class="stat">${multiplyBy10.getStats().misses}</span>`, true);
});

// Тест 3: TTL Cache
const slowGreeting = memoizeExpiring((name) => `Привіт, ${name}!`, 2000);
document.getElementById('btnTTL').addEventListener('click', () => {
  print("\n--- ⏳ Тест: TTL (2 сек) ---");
  print(`Виклик: ${slowGreeting("Іван")}`);
  print(`Статистика TTL: Hits: <span class="stat">${slowGreeting.getStats().hits}</span>, Misses: <span class="stat">${slowGreeting.getStats().misses}</span>`, true);
  print(`Спробуйте натиснути ще раз швидко, а потім через 2 секунди.`);
});

// Тест 4: Async Memoization
const mockApiCall = async (id) => {
  return new Promise(resolve => setTimeout(() => resolve(`Data for ID: ${id}`), 1000));
};
const memoApi = memoizeAsync(mockApiCall);

document.getElementById('btnAsync').addEventListener('click', async () => {
  print("\n--- 🌐 Тест: Async API Call ---");
  print("Відправляємо запит... (чекаємо 1 сек)");
  let t0 = performance.now();
  await memoApi(99);
  print(`Час 1: ${(performance.now() - t0).toFixed(2)}мс`);

  print("Повторний запит...");
  t0 = performance.now();
  await memoApi(99);
  print(`Час 2 (Кеш): ${(performance.now() - t0).toFixed(2)}мс <span class="success">✔</span>`, true);
  print(`Статистика: Hits: <span class="stat">${memoApi.getStats().hits}</span>`, true);
});

// Benchmark: Fibonacci
const fib = (n) => n <= 1 ? n : fib(n - 1) + fib(n - 2);
const memoFib = memoize(fib);

document.getElementById('btnFib').addEventListener('click', () => {
  print("\n--- ⚡ BENCHMARK: Fibonacci(40) ---");
  setTimeout(() => {
    let t0 = performance.now();
    fib(40);
    print(`Без кешу: ${(performance.now() - t0).toFixed(2)}мс`);

    let t1 = performance.now();
    memoFib(40);
    let t2 = performance.now();
    print(`З кешем (Перший запуск): ${(t2 - t1).toFixed(2)}мс`);
    
    t1 = performance.now();
    memoFib(40);
    print(`З кешем (Другий запуск): <span class="success">${(performance.now() - t1).toFixed(2)}мс</span>`, true);
    print(`Статистика: Hits: <span class="stat">${memoFib.getStats().hits}</span>`, true);
  }, 50);
});

// Benchmark: Factorial (Імітація важких обчислень для великого масиву)
const factorial = (n) => n === 0 ? 1 : n * factorial(n - 1);
const memoFact = memoize(factorial);

document.getElementById('btnFact').addEventListener('click', () => {
  print("\n--- ⚡ BENCHMARK: Factorial Recursion ---");
  let t0 = performance.now();
  for(let i=0; i<5000; i++) factorial(100);
  print(`5000 викликів без кешу: ${(performance.now() - t0).toFixed(2)}мс`);

  let t1 = performance.now();
  for(let i=0; i<5000; i++) memoFact(100);
  print(`5000 викликів з кешем: <span class="success">${(performance.now() - t1).toFixed(2)}мс</span>`, true);
});