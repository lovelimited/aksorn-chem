/**
 * LearnPad Data Processing Service
 * Combines Encryption and IndexedDB Image Storage
 * 
 * Architecture:
 * - No React/TypeScript dependencies
 * - Vanilla JavaScript for browser compatibility
 * - Web Worker support for large file encryption
 * 
 * Module Responsibilities:
 * 1. Encryption: AES-GCM 256-bit encryption for whiteboard data
 * 2. ImageDB: IndexedDB storage for efficient image handling
 * 
 * @exports window.LearnpadData
 */

(function() {
    'use strict';

    // ===========================
    // ENCRYPTION CONSTANTS
    // ===========================
    
    const ALGORITHM = 'AES-GCM';
    const KEY_LENGTH = 256;
    const IV_LENGTH = 12; // GCM standard: 12 bytes (96 bits)
    const MASTER_PASSWORD = 'learnpad-smartppt-encryption-key-v1';
    const WORKER_SIZE_THRESHOLD = 2 * 1024 * 1024; // 2MB

    // ===========================
    // IMAGEDB CONSTANTS
    // ===========================
    
    const DB_NAME = 'LeanpadSmartPPTImagesDB';
    const DB_VERSION = 1;
    const STORE_NAME = 'images';
    const MAX_QUOTA_IOS = 200 * 1024 * 1024; // 200MB
    const MAX_QUOTA_DEFAULT = 500 * 1024 * 1024; // 500MB

    let dbInstance = null;
    let workerInstance = null;

    // ===========================
    // ENCRYPTION: Crypto Logic
    // ===========================
    
    const cryptoLogic = {
        /**
         * Derive master key from password (for key wrapping)
         */
        deriveMasterKey: async function(password, cryptoSubtle) {
            const encoder = new TextEncoder();
            const passwordBuffer = encoder.encode(password);
            const hashBuffer = await cryptoSubtle.digest('SHA-256', passwordBuffer);
            return cryptoSubtle.importKey('raw', hashBuffer, { name: ALGORITHM }, false, ['wrapKey', 'unwrapKey']);
        },

        /**
         * Convert large Uint8Array to base64 safely (no stack overflow)
         */
        uint8ArrayToBase64: function(arr) {
            if (arr.length < 8192) {
                return btoa(String.fromCharCode(...arr));
            }

            let binary = '';
            const chunkSize = 8192;
            for (let i = 0; i < arr.length; i += chunkSize) {
                const chunk = arr.subarray(i, Math.min(i + chunkSize, arr.length));
                let chunkString = '';
                for (let j = 0; j < chunk.length; j++) {
                    chunkString += String.fromCharCode(chunk[j]);
                }
                binary += chunkString;
            }
            return btoa(binary);
        },

        /**
         * Encrypt data with AES-GCM
         */
        encrypt: async function(data, cryptoSubtle, cryptoGetRandomValues) {
            const encoder = new TextEncoder();
            const jsonString = JSON.stringify(data);
            const dataBuffer = encoder.encode(jsonString);

            const dataKey = await cryptoSubtle.generateKey(
                { name: ALGORITHM, length: KEY_LENGTH },
                true,
                ['encrypt', 'decrypt']
            );

            const iv = cryptoGetRandomValues(new Uint8Array(IV_LENGTH));
            const encryptedBuffer = await cryptoSubtle.encrypt(
                { name: ALGORITHM, iv: iv.buffer },
                dataKey,
                dataBuffer
            );

            const masterKey = await this.deriveMasterKey(MASTER_PASSWORD, cryptoSubtle);
            const keyIv = cryptoGetRandomValues(new Uint8Array(IV_LENGTH));
            const wrappedKeyBuffer = await cryptoSubtle.wrapKey(
                'raw',
                dataKey,
                masterKey,
                { name: ALGORITHM, iv: keyIv.buffer }
            );

            const encryptedArray = new Uint8Array(encryptedBuffer);
            const wrappedKeyArray = new Uint8Array(wrappedKeyBuffer);

            return {
                encrypted: this.uint8ArrayToBase64(encryptedArray),
                iv: btoa(String.fromCharCode(...iv)),
                wrappedKey: this.uint8ArrayToBase64(wrappedKeyArray),
                keyIv: btoa(String.fromCharCode(...keyIv)),
                version: '2.0-gcm'
            };
        },

        /**
         * Decrypt data with AES-GCM
         */
        decrypt: async function(encryptedData, cryptoSubtle) {
            const encrypted = Uint8Array.from(atob(encryptedData.encrypted), c => c.charCodeAt(0));
            const iv = Uint8Array.from(atob(encryptedData.iv), c => c.charCodeAt(0));
            const wrappedKey = Uint8Array.from(atob(encryptedData.wrappedKey), c => c.charCodeAt(0));
            const keyIv = Uint8Array.from(atob(encryptedData.keyIv), c => c.charCodeAt(0));

            const masterKey = await this.deriveMasterKey(MASTER_PASSWORD, cryptoSubtle);
            const dataKey = await cryptoSubtle.unwrapKey(
                'raw',
                wrappedKey,
                masterKey,
                { name: ALGORITHM, iv: keyIv.buffer },
                { name: ALGORITHM, length: KEY_LENGTH },
                false,
                ['decrypt']
            );

            try {
                const decryptedBuffer = await cryptoSubtle.decrypt(
                    { name: ALGORITHM, iv: iv.buffer },
                    dataKey,
                    encrypted
                );

                const decoder = new TextDecoder();
                const jsonString = decoder.decode(decryptedBuffer);
                return JSON.parse(jsonString);
            } catch (error) {
                throw new Error('Authentication failed! File has been tampered with or corrupted.');
            }
        }
    };

    // ===========================
    // ENCRYPTION: Main Thread
    // ===========================
    
    function getDataSize(data) {
        const jsonString = JSON.stringify(data);
        return jsonString.length * 1.5;
    }

    async function encryptInMainThread(data) {
        return await cryptoLogic.encrypt(
            data,
            window.crypto.subtle,
            (arr) => window.crypto.getRandomValues(arr)
        );
    }

    async function decryptInMainThread(encryptedData) {
        return await cryptoLogic.decrypt(encryptedData, window.crypto.subtle);
    }

    // ===========================
    // ENCRYPTION: Web Worker
    // ===========================
    
    function createWorkerCode() {
        return `
            const ALGORITHM = 'AES-GCM';
            const KEY_LENGTH = 256;
            const IV_LENGTH = 12;
            const MASTER_PASSWORD = 'learnpad-smartppt-encryption-key-v1';

            async function deriveMasterKey(password, cryptoSubtle) {
                const encoder = new TextEncoder();
                const passwordBuffer = encoder.encode(password);
                const hashBuffer = await cryptoSubtle.digest('SHA-256', passwordBuffer);
                return cryptoSubtle.importKey('raw', hashBuffer, { name: ALGORITHM }, false, ['wrapKey', 'unwrapKey']);
            }

            function uint8ArrayToBase64(arr) {
                if (arr.length < 8192) {
                    return btoa(String.fromCharCode(...arr));
                }
                let binary = '';
                const chunkSize = 8192;
                for (let i = 0; i < arr.length; i += chunkSize) {
                    const chunk = arr.subarray(i, Math.min(i + chunkSize, arr.length));
                    let chunkString = '';
                    for (let j = 0; j < chunk.length; j++) {
                        chunkString += String.fromCharCode(chunk[j]);
                    }
                    binary += chunkString;
                }
                return btoa(binary);
            }

            async function encrypt(data, cryptoSubtle, cryptoGetRandomValues) {
                const encoder = new TextEncoder();
                const jsonString = JSON.stringify(data);
                const dataBuffer = encoder.encode(jsonString);

                const dataKey = await cryptoSubtle.generateKey(
                    { name: ALGORITHM, length: KEY_LENGTH },
                    true,
                    ['encrypt', 'decrypt']
                );

                const iv = cryptoGetRandomValues(new Uint8Array(IV_LENGTH));
                const encryptedBuffer = await cryptoSubtle.encrypt(
                    { name: ALGORITHM, iv: iv.buffer },
                    dataKey,
                    dataBuffer
                );

                const masterKey = await deriveMasterKey(MASTER_PASSWORD, cryptoSubtle);
                const keyIv = cryptoGetRandomValues(new Uint8Array(IV_LENGTH));
                const wrappedKeyBuffer = await cryptoSubtle.wrapKey(
                    'raw',
                    dataKey,
                    masterKey,
                    { name: ALGORITHM, iv: keyIv.buffer }
                );

                const encryptedArray = new Uint8Array(encryptedBuffer);
                const wrappedKeyArray = new Uint8Array(wrappedKeyBuffer);

                return {
                    encrypted: uint8ArrayToBase64(encryptedArray),
                    iv: btoa(String.fromCharCode(...iv)),
                    wrappedKey: uint8ArrayToBase64(wrappedKeyArray),
                    keyIv: btoa(String.fromCharCode(...keyIv)),
                    version: '2.0-gcm'
                };
            }

            async function decrypt(encryptedData, cryptoSubtle) {
                const encrypted = Uint8Array.from(atob(encryptedData.encrypted), c => c.charCodeAt(0));
                const iv = Uint8Array.from(atob(encryptedData.iv), c => c.charCodeAt(0));
                const wrappedKey = Uint8Array.from(atob(encryptedData.wrappedKey), c => c.charCodeAt(0));
                const keyIv = Uint8Array.from(atob(encryptedData.keyIv), c => c.charCodeAt(0));

                const masterKey = await deriveMasterKey(MASTER_PASSWORD, cryptoSubtle);
                const dataKey = await cryptoSubtle.unwrapKey(
                    'raw',
                    wrappedKey,
                    masterKey,
                    { name: ALGORITHM, iv: keyIv.buffer },
                    { name: ALGORITHM, length: KEY_LENGTH },
                    false,
                    ['decrypt']
                );

                const decryptedBuffer = await cryptoSubtle.decrypt(
                    { name: ALGORITHM, iv: iv.buffer },
                    dataKey,
                    encrypted
                );

                const decoder = new TextDecoder();
                const jsonString = decoder.decode(decryptedBuffer);
                return JSON.parse(jsonString);
            }

            self.onmessage = async (e) => {
                const { action, data, encryptedData } = e.data;
                
                try {
                    if (action === 'encrypt') {
                        const result = await encrypt(data, self.crypto.subtle, (arr) => self.crypto.getRandomValues(arr));
                        self.postMessage({ success: true, result });
                    } else if (action === 'decrypt') {
                        const result = await decrypt(encryptedData, self.crypto.subtle);
                        self.postMessage({ success: true, result });
                    }
                } catch (error) {
                    self.postMessage({ success: false, error: error.message || String(error) });
                }
            };
        `;
    }

    function getWorker() {
        if (!workerInstance) {
            const workerCode = createWorkerCode();
            const blob = new Blob([workerCode], { type: 'application/javascript' });
            const workerUrl = URL.createObjectURL(blob);
            workerInstance = new Worker(workerUrl);
        }
        return workerInstance;
    }

    async function encryptWithWorker(data) {
        return new Promise((resolve, reject) => {
            const worker = getWorker();
            const timeout = setTimeout(() => reject(new Error('Worker encryption timeout')), 60000);

            worker.onmessage = (e) => {
                clearTimeout(timeout);
                e.data.success ? resolve(e.data.result) : reject(new Error(e.data.error));
            };

            worker.onerror = (err) => {
                clearTimeout(timeout);
                reject(err);
            };

            worker.postMessage({ action: 'encrypt', data });
        });
    }

    async function decryptWithWorker(encryptedData) {
        return new Promise((resolve, reject) => {
            const worker = getWorker();
            const timeout = setTimeout(() => reject(new Error('Worker decryption timeout')), 60000);

            worker.onmessage = (e) => {
                clearTimeout(timeout);
                e.data.success ? resolve(e.data.result) : reject(new Error(e.data.error));
            };

            worker.onerror = (err) => {
                clearTimeout(timeout);
                reject(err);
            };

            worker.postMessage({ action: 'decrypt', encryptedData });
        });
    }

    // ===========================
    // ENCRYPTION: Public Methods
    // ===========================
    
    async function encryptWhiteboardData(data) {
        const dataSize = getDataSize(data);
        
        if (dataSize > WORKER_SIZE_THRESHOLD) {
            return await encryptWithWorker(data);
        } else {
            return await encryptInMainThread(data);
        }
    }

    async function decryptWhiteboardData(encryptedData) {
        const estimatedSize = encryptedData.encrypted.length * 0.75;
        
        if (estimatedSize > WORKER_SIZE_THRESHOLD) {
            return await decryptWithWorker(encryptedData);
        } else {
            return await decryptInMainThread(encryptedData);
        }
    }

    async function safeDecryptWhiteboardData(encryptedData) {
        try {
            if (!encryptedData.encrypted || !encryptedData.iv) {
                return encryptedData;
            }
            return await decryptWhiteboardData(encryptedData);
        } catch (error) {
            console.error('[LearnPad Data] Decryption failed:', error);
            if (typeof encryptedData === 'object' && !encryptedData.encrypted) {
                return encryptedData;
            }
            throw error;
        }
    }

    // ===========================
    // IMAGEDB: Database Operations
    // ===========================
    
    async function openImageDB() {
        if (dbInstance && !dbInstance.objectStoreNames.length) {
            dbInstance = null;
        }
        if (dbInstance) {
return dbInstance;
        }
return new Promise((resolve, reject) => {
            const request = indexedDB.open(DB_NAME, DB_VERSION);

            request.onerror = () => {
                console.error('[LearnPad ImageDB] Failed to open database:', request.error);
                dbInstance = null;
                reject(request.error);
            };

            request.onsuccess = () => {
                dbInstance = request.result;
                dbInstance.onclose = () => { 
dbInstance = null; 
                };
                dbInstance.onversionchange = () => { 
dbInstance?.close(); 
                    dbInstance = null; 
                };
resolve(dbInstance);
            };

            request.onupgradeneeded = (event) => {
const db = event.target.result;
                const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
                store.createIndex('createdAt', 'createdAt', { unique: false });
                store.createIndex('lastAccessed', 'lastAccessed', { unique: false });
                store.createIndex('hash', 'hash', { unique: false });
};
        });
    }

    // ===========================
    // IMAGEDB: Conversion Utilities
    // ===========================
    
    function base64ToUint8Array(base64) {
        const parts = base64.split(',');
        const mimeMatch = parts[0].match(/:(.*?);/);
        const mimeType = mimeMatch ? mimeMatch[1] : 'image/png';
        const base64Data = parts[1] || parts[0];

        const binaryString = atob(base64Data);
        const bytes = new Uint8Array(binaryString.length);
        for (let i = 0; i < binaryString.length; i++) {
            bytes[i] = binaryString.charCodeAt(i);
        }

        return { mimeType, bytes };
    }

    function uint8ArrayToBase64(bytes, mimeType = 'image/png') {
        let binaryString = '';
        for (let i = 0; i < bytes.length; i++) {
            binaryString += String.fromCharCode(bytes[i]);
        }
        const base64 = btoa(binaryString);
        return `data:${mimeType};base64,${base64}`;
    }

    function base64ToBlob(base64) {
        const parts = base64.split(',');
        const mimeMatch = parts[0].match(/:(.*?);/);
        const mimeType = mimeMatch ? mimeMatch[1] : 'image/png';
        const base64Data = parts[1] || parts[0];

        const binaryString = atob(base64Data);
        const bytes = new Uint8Array(binaryString.length);
        for (let i = 0; i < binaryString.length; i++) {
            bytes[i] = binaryString.charCodeAt(i);
        }

        return new Blob([bytes], { type: mimeType });
    }

    function blobToBase64(blob) {
        return new Promise((resolve, reject) => {
            const timeout = setTimeout(() => reject(new Error('FileReader timeout')), 30000);
            const reader = new FileReader();
            
            reader.onloadend = () => {
                clearTimeout(timeout);
                typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('FileReader result is not a string'));
            };

            reader.onerror = () => {
                clearTimeout(timeout);
                reject(new Error('FileReader error: ' + (reader.error?.message || 'Unknown')));
            };

            reader.onabort = () => {
                clearTimeout(timeout);
                reject(new Error('FileReader was aborted'));
            };

            try {
                reader.readAsDataURL(blob);
            } catch (error) {
                clearTimeout(timeout);
                reject(error);
            }
        });
    }

    // ===========================
    // IMAGEDB: Storage Operations
    // ===========================
    
    async function saveImageFromBase64(id, base64) {
        console.log('[LearnPad ImageDB] saveFromBase64 called:', id, `(${Math.round(base64.length / 1024)} KB)`);
        
        const db = await openImageDB();
const { mimeType, bytes } = base64ToUint8Array(base64);
return new Promise((resolve, reject) => {
            const transaction = db.transaction([STORE_NAME], 'readwrite');
            const store = transaction.objectStore(STORE_NAME);

            const now = Date.now();
            const record = { id, bytes, mimeType, createdAt: now, lastAccessed: now, size: bytes.length, refCount: 1 };
const request = store.put(record);

            transaction.oncomplete = () => {
resolve();
            };
            transaction.onerror = () => {
                console.error('[LearnPad ImageDB] Transaction error:', transaction.error);
                reject(transaction.error);
            };
            request.onerror = () => {
                console.error('[LearnPad ImageDB] Put request error:', request.error);
                reject(request.error);
            };
        });
    }

    async function saveImageFromBlob(id, blob) {
        const db = await openImageDB();
        const arrayBuffer = await blob.arrayBuffer();
        const bytes = new Uint8Array(arrayBuffer);

        return new Promise((resolve, reject) => {
            const transaction = db.transaction([STORE_NAME], 'readwrite');
            const store = transaction.objectStore(STORE_NAME);

            const now = Date.now();
            const record = { id, bytes, mimeType: blob.type || 'image/png', createdAt: now, lastAccessed: now, size: bytes.length, refCount: 1 };
            const request = store.put(record);

            transaction.oncomplete = () => resolve();
            transaction.onerror = () => reject(transaction.error);
            request.onerror = () => reject(request.error);
        });
    }

    async function getImageBlobUrl(id) {
        try {
            const db = await openImageDB();

            return new Promise((resolve, reject) => {
                const transaction = db.transaction([STORE_NAME], 'readonly');
                const store = transaction.objectStore(STORE_NAME);
                const request = store.get(id);

                request.onsuccess = () => {
                    const record = request.result;
                    if (!record) {
                        resolve(null);
                        return;
                    }

                    if (record.bytes && record.bytes.length > 0) {
                        try {
                            const blob = new Blob([new Uint8Array(record.bytes)], { type: record.mimeType });
                            const blobUrl = URL.createObjectURL(blob);
                            resolve(blobUrl);
                        } catch (error) {
                            resolve(null);
                        }
                    } else {
                        resolve(null);
                    }
                };

                request.onerror = () => reject(request.error);
            });
        } catch (error) {
            console.error('[LearnPad Data] Error:', error);
            return null;
        }
    }

    async function getImageAsBase64(id) {
        try {
            const db = await openImageDB();

            return new Promise((resolve, reject) => {
                const transaction = db.transaction([STORE_NAME], 'readonly');
                const store = transaction.objectStore(STORE_NAME);
                const request = store.get(id);

                request.onsuccess = () => {
                    const record = request.result;
                    if (!record) {
                        resolve(null);
                        return;
                    }

                    if (record.bytes && record.bytes.length > 0) {
                        try {
                            const base64 = uint8ArrayToBase64(record.bytes, record.mimeType);
                            resolve(base64);
                        } catch (error) {
                            resolve(null);
                        }
                    } else {
                        resolve(null);
                    }
                };

                request.onerror = () => reject(request.error);
            });
        } catch (error) {
            console.error('[LearnPad Data] Error:', error);
            return null;
        }
    }

    async function deleteImage(id) {
        try {
            const db = await openImageDB();

            return new Promise((resolve, reject) => {
                const transaction = db.transaction([STORE_NAME], 'readwrite');
                const store = transaction.objectStore(STORE_NAME);
                const request = store.delete(id);

                transaction.oncomplete = () => resolve();
                transaction.onerror = () => reject(transaction.error);
                request.onerror = () => reject(request.error);
            });
        } catch (error) {
            throw error;
        }
    }

    async function getAllImageIds() {
        try {
            const db = await openImageDB();

            return new Promise((resolve, reject) => {
                const transaction = db.transaction([STORE_NAME], 'readonly');
                const store = transaction.objectStore(STORE_NAME);
                const request = store.getAllKeys();

                request.onsuccess = () => resolve(request.result || []);
                request.onerror = () => reject(request.error);
            });
        } catch (error) {
            return [];
        }
    }

    async function clearAllImages() {
        try {
            const db = await openImageDB();

            return new Promise((resolve, reject) => {
                const transaction = db.transaction([STORE_NAME], 'readwrite');
                const store = transaction.objectStore(STORE_NAME);
                const request = store.clear();

                transaction.oncomplete = () => resolve();
                transaction.onerror = () => reject(transaction.error);
                request.onerror = () => reject(request.error);
            });
        } catch (error) {
            throw error;
        }
    }

    // ===========================
    // PUBLIC API
    // ===========================
    
    window.LearnpadData = {
        // Encryption
        encryption: {
            encrypt: encryptWhiteboardData,
            decrypt: decryptWhiteboardData,
            safeDecrypt: safeDecryptWhiteboardData
        },
        
        // ImageDB
        imageDB: {
            saveFromBase64: saveImageFromBase64,
            saveFromBlob: saveImageFromBlob,
            getBlobUrl: getImageBlobUrl,
            getAsBase64: getImageAsBase64,
            deleteImage: deleteImage,
            getAllIds: getAllImageIds,
            clearAll: clearAllImages,
            base64ToBlob,
            blobToBase64,
            base64ToUint8Array,
            uint8ArrayToBase64
        }
    };
})();
