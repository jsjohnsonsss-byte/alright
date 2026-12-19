// Модуль работы с IndexedDB
const AILimitDB = (() => {
    const DB_NAME = 'AILimitDB';
    const DB_VERSION = 1;
    
    let db = null;
    
    // Структура базы данных
    const stores = {
        GLOBAL: 'global',
        PROJECTS: 'projects',
        CHATS: 'chats',
        SNAPSHOTS: 'snapshots'
    };
    
    // Инициализация базы данных
    const initDB = () => {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(DB_NAME, DB_VERSION);
            
            request.onerror = () => reject(request.error);
            request.onsuccess = () => {
                db = request.result;
                resolve(db);
            };
            
            request.onupgradeneeded = (event) => {
                const database = event.target.result;
                
                // Глобальные настройки (один ключ - много проектов)
                if (!database.objectStoreNames.contains(stores.GLOBAL)) {
                    const globalStore = database.createObjectStore(stores.GLOBAL, { keyPath: 'key' });
                    globalStore.createIndex('by_key', 'key', { unique: true });
                }
                
                // Профили проектов
                if (!database.objectStoreNames.contains(stores.PROJECTS)) {
                    const projectsStore = database.createObjectStore(stores.PROJECTS, { keyPath: 'id' });
                    projectsStore.createIndex('by_name', 'name', { unique: false });
                    projectsStore.createIndex('by_created', 'createdAt', { unique: false });
                }
                
                // Ветки чатов внутри проектов
                if (!database.objectStoreNames.contains(stores.CHATS)) {
                    const chatsStore = database.createObjectStore(stores.CHATS, { keyPath: 'id' });
                    chatsStore.createIndex('by_project', 'projectId', { unique: false });
                    chatsStore.createIndex('by_created', 'createdAt', { unique: false });
                }
                
                // Снапшоты для отката
                if (!database.objectStoreNames.contains(stores.SNAPSHOTS)) {
                    const snapshotsStore = database.createObjectStore(stores.SNAPSHOTS, { keyPath: 'id' });
                    snapshotsStore.createIndex('by_chat', 'chatId', { unique: false });
                    snapshotsStore.createIndex('by_created', 'createdAt', { unique: false });
                }
            };
        });
    };
    
    // Базовые CRUD операции
    const add = (storeName, data) => {
        return new Promise((resolve, reject) => {
            if (!db) return reject(new Error('DB not initialized'));
            
            const transaction = db.transaction([storeName], 'readwrite');
            const store = transaction.objectStore(storeName);
            const request = store.add(data);
            
            request.onerror = () => reject(request.error);
            request.onsuccess = () => resolve(request.result);
        });
    };
    
    const get = (storeName, key) => {
        return new Promise((resolve, reject) => {
            if (!db) return reject(new Error('DB not initialized'));
            
            const transaction = db.transaction([storeName], 'readonly');
            const store = transaction.objectStore(storeName);
            const request = store.get(key);
            
            request.onerror = () => reject(request.error);
            request.onsuccess = () => resolve(request.result);
        });
    };
    
    const getAll = (storeName, indexName = null, query = null) => {
        return new Promise((resolve, reject) => {
            if (!db) return reject(new Error('DB not initialized'));
            
            const transaction = db.transaction([storeName], 'readonly');
            const store = transaction.objectStore(storeName);
            const request = indexName ? store.index(indexName).getAll(query) : store.getAll();
            
            request.onerror = () => reject(request.error);
            request.onsuccess = () => resolve(request.result);
        });
    };
    
    const update = (storeName, data) => {
        return new Promise((resolve, reject) => {
            if (!db) return reject(new Error('DB not initialized'));
            
            const transaction = db.transaction([storeName], 'readwrite');
            const store = transaction.objectStore(storeName);
            const request = store.put(data);
            
            request.onerror = () => reject(request.error);
            request.onsuccess = () => resolve(request.result);
        });
    };
    
    const remove = (storeName, key) => {
        return new Promise((resolve, reject) => {
            if (!db) return reject(new Error('DB not initialized'));
            
            const transaction = db.transaction([storeName], 'readwrite');
            const store = transaction.objectStore(storeName);
            const request = store.delete(key);
            
            request.onerror = () => reject(request.error);
            request.onsuccess = () => resolve(request.result);
        });
    };
    
    // Специфичные методы для работы с данными
    const getGlobalSetting = async (key) => {
        const setting = await get(stores.GLOBAL, key);
        return setting ? setting.value : null;
    };
    
    const setGlobalSetting = async (key, value) => {
        return update(stores.GLOBAL, { key, value, updatedAt: new Date() });
    };
    
    const getProjectChats = async (projectId) => {
        return getAll(stores.CHATS, 'by_project', projectId);
    };
    
    const clearChat = async (chatId) => {
        // Удаляем все сообщения чата и связанные снапшоты
        const messages = await getAll(stores.CHATS, 'id', chatId);
        if (messages.length > 0) {
            await remove(stores.CHATS, chatId);
            
            // Удаляем связанные снапшоты
            const snapshots = await getAll(stores.SNAPSHOTS, 'by_chat', chatId);
            for (const snapshot of snapshots) {
                await remove(stores.SNAPSHOTS, snapshot.id);
            }
        }
    };
    
    // Публичное API
    return {
        init: initDB,
        stores,
        
        // Базовые операции
        add,
        get,
        getAll,
        update,
        remove,
        
        // Специфичные методы
        getGlobalSetting,
        setGlobalSetting,
        getProjectChats,
        clearChat
    };
})();

// Автоматическая инициализация при загрузке
document.addEventListener('DOMContentLoaded', () => {
    AILimitDB.init().catch(console.error);
});
