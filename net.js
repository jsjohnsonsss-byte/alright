// Универсальный модуль сетевых запросов
const AILimitNet = (() => {
    const TIMEOUT = 180000; // 3 минуты
    const MAX_RETRIES = 3;
    const RETRY_DELAY = 1000;
    
    // Проверка доступности Capacitor
    const isCapacitor = () => {
        return typeof Capacitor !== 'undefined' && 
               typeof Capacitor.Plugins !== 'undefined' &&
               typeof Capacitor.Plugins.Http !== 'undefined';
    };
    
    // Универсальный fetch с поддержкой CapacitorHttp
    const universalFetch = async (url, options = {}) => {
        const { retries = MAX_RETRIES, timeout = TIMEOUT } = options;
        
        // Подготовка опций
        const fetchOptions = {
            method: options.method || 'GET',
            headers: options.headers || {},
            body: options.body,
            signal: AbortSignal.timeout(timeout)
        };
        
        try {
            if (isCapacitor()) {
                // Используем CapacitorHttp для нативной реализации
                const capacitorOptions = {
                    url,
                    method: fetchOptions.method,
                    headers: fetchOptions.headers,
                    data: fetchOptions.body,
                    readTimeout: timeout,
                    connectTimeout: timeout
                };
                
                const response = await Capacitor.Plugins.Http.request(capacitorOptions);
                
                return {
                    ok: response.status >= 200 && response.status < 300,
                    status: response.status,
                    statusText: response.statusText || '',
                    headers: response.headers,
                    json: async () => response.data,
                    text: async () => typeof response.data === 'string' ? response.data : JSON.stringify(response.data)
                };
            } else {
                // Стандартный fetch для веба
                const response = await fetch(url, fetchOptions);
                
                if (!response.ok) {
                    throw new Error(`HTTP error! status: ${response.status}`);
                }
                
                return response;
            }
        } catch (error) {
            // Автоматический повтор при определенных ошибках
            if (retries > 0 && shouldRetry(error)) {
                await new Promise(resolve => setTimeout(resolve, RETRY_DELAY));
                return universalFetch(url, { ...options, retries: retries - 1 });
            }
            
            throw error;
        }
    };
    
    // Проверка необходимости повторного запроса
    const shouldRetry = (error) => {
        const status = error.status || error.code;
        const message = error.message || '';
        
        // Повторяем при временных ошибках сети и сервера
        return status === 429 || status === 502 || status === 503 ||
               message.includes('network') || message.includes('timeout');
    };
    
    // Вспомогательные методы для разных типов запросов
    const get = (url, options = {}) => {
        return universalFetch(url, { ...options, method: 'GET' });
    };
    
    const post = (url, data, options = {}) => {
        const headers = {
            'Content-Type': 'application/json',
            ...options.headers
        };
        
        return universalFetch(url, {
            ...options,
            method: 'POST',
            headers,
            body: JSON.stringify(data)
        });
    };
    
    const put = (url, data, options = {}) => {
        const headers = {
            'Content-Type': 'application/json',
            ...options.headers
        };
        
        return universalFetch(url, {
            ...options,
            method: 'PUT',
            headers,
            body: JSON.stringify(data)
        });
    };
    
    const del = (url, options = {}) => {
        return universalFetch(url, { ...options, method: 'DELETE' });
    };
    
    // Публичное API
    return {
        fetch: universalFetch,
        get,
        post,
        put,
        delete: del,
        
        // Константы
        TIMEOUT,
        MAX_RETRIES
    };
})();
