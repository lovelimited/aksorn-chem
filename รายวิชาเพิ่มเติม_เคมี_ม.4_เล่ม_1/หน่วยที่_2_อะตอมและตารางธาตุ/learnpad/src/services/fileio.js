/**
 * LearnPad File I/O Handler
 * Handles Save/Save As/Import functionality
 * Supports: Local, Google Drive, OneDrive
 * 
 * Architecture:
 * - Vanilla JS (no React/MobX)
 * - Event-driven progress tracking
 * - Multi-part export for large files (iOS-friendly)
 * - Board ID randomization on import
 * 
 * File Format:
 * {
 *   boardData: {
 *     boards: [{ boardId, keyPage, whiteboardName, pageOrder, 
 *                boardNameList, currentPageId, pages, timestamp, position }]
 *   },
 *   timestamp: ISO string,
 *   version: "2.1"
 * }
 */

(function() {
    'use strict';

    // ===========================
    // Utilities
    // ===========================
    
    function generateId(prefix = 'id') {
        return `${prefix}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    }

    function sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    function clamp(n, min, max) {
        return Math.min(max, Math.max(min, n));
    }

    // Detect iOS/WebView for memory-friendly chunk size
    function detectIOS() {
        const ua = navigator.userAgent || '';
        const iOS = /iPad|iPhone|iPod/.test(ua) || 
                    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
        return iOS;
    }

    // Sanitize file name (remove invalid characters)
    // Matches Aksorn Tool behavior: ExportFileWhiteboard.tsx sanitizeFileName()
    function sanitizeFileName(input) {
        let name = input.normalize('NFC');
        
        // Remove emoji (main emoji blocks)
        const emojiRegex = /[\u{1F600}-\u{1F64F}\u{1F300}-\u{1F5FF}\u{1F680}-\u{1F6FF}\u{1F700}-\u{1F77F}\u{1F780}-\u{1F7FF}\u{1F800}-\u{1F8FF}\u{1F900}-\u{1F9FF}\u{1FA00}-\u{1FA6F}\u{1FA70}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu;
        name = name.replace(emojiRegex, '');
        
        // Remove emoji components (Zero Width Joiner, Variation Selectors, Skin Tones, Regional Indicators, Tags)
        const emojiComponentsRegex = /[\u200D\uFE0F\uFE0E\u20E3]|[\u{1F3FB}-\u{1F3FF}]|[\u{1F1E6}-\u{1F1FF}]|[\u{E0020}-\u{E007F}]/gu;
        name = name.replace(emojiComponentsRegex, '');
        
        // Remove control chars (0x00-0x1F)
        name = name.replace(/[\x00-\x1F]/g, '');
        
        // Remove forbidden characters: " * : < > ? / \ | ^
        name = name.replace(/["*:<>?/\\|^]/g, '');
        
        // Collapse multiple spaces to single space (don't trim here)
        name = name.replace(/\s+/g, ' ');
        
        // Remove trailing dots
        name = name.replace(/\.+$/g, '');
        
        return name || '';
    }

    // ===========================
    // Progress Tracker
    // ===========================
    
    class ProgressTracker {
        constructor() {
            this.lastPercent = 0;
            this.lastTime = 0;
        }

        set(percent, message, type = 'download') {
            const p = clamp(Math.round(percent), 1, 99);
            
            // Prevent spamming
            const now = Date.now();
            if (p === this.lastPercent && now - this.lastTime < 120) return;
            
            this.lastPercent = p;
            this.lastTime = now;

            // Dispatch event
            window.dispatchEvent(new CustomEvent('learnpad:progress', {
                detail: { show: true, percent: p, message, type }
            }));
        }

        done(message, type = 'download') {
            window.dispatchEvent(new CustomEvent('learnpad:progress', {
                detail: { show: true, percent: 100, message, type }
            }));
            
            setTimeout(() => {
                this.reset();
            }, 500);
        }

        reset() {
            window.dispatchEvent(new CustomEvent('learnpad:progress', {
                detail: { show: false, percent: 0, message: '', type: 'download' }
            }));
            this.lastPercent = 0;
            this.lastTime = 0;
        }
    }

    // ===========================
    // Image Extraction
    // ===========================
    
    function extractImagesFromBoards(boards) {
        const imageIds = new Set();
        
        boards.forEach(board => {
            const pages = board.pages || {};
            Object.values(pages).forEach(page => {
                const shapes = page.shapes || [];
                shapes.forEach(shape => {
                    // Extract image IDs from shapes
                    // Use shape.src (not shape.imageId)
                    // Shape structure: { tool: 'image', src: 'img_xxx' }
                    if (shape.tool === 'image' && shape.src) {
                        // Extract ID from src (could be 'img_xxx' or 'idb://img_xxx')
                        const imageId = shape.src.startsWith('idb://') 
                            ? shape.src.replace('idb://', '') 
                            : shape.src;
                        if (imageId && imageId.startsWith('img_')) {
                            imageIds.add(imageId);
                        }
                    }
                    if (shape.tool === 'video' && shape.videoId) {
                        imageIds.add(shape.videoId);
                    }
                });
            });
        });
        
        return Array.from(imageIds);
    }

    // ===========================
    // Export Functions
    // ===========================
    
    async function buildExportData(password = 'learnpad-secret-key-2024') {
        const now = new Date().toISOString();
        const storage = window.learnpadStorage; // Use instance, not class
        const imageDB = window.LearnpadData?.imageDB;
        const encryption = window.LearnpadData?.encryption;
        const auth = window.LearnpadAuth;
        
        if (!storage) {
            throw new Error('LearnpadStorage not initialized');
        }

        if (!imageDB) {
            throw new Error('LearnpadImageDB not initialized');
        }

        if (!encryption) {
            throw new Error('LearnpadEncryption not initialized');
        }

        // Get only boards for current user+workbook
        // getAssetId() returns workbookId (disclaimer.id)
        const currentUserId = auth?.getUserId?.();
        const currentWorkbookId = auth?.getAssetId?.();
        const allBoards = storage.getAllBoards();
        const boards = allBoards.filter(board => {
            // Export only boards belonging to current user AND workbook
            if (currentUserId && currentWorkbookId) {
                const userMatch = !board.userId || board.userId === currentUserId;
                const workbookMatch = !board.assetId || board.assetId === currentWorkbookId;
                return userMatch && workbookMatch;
            }
            // No filter - export all (backward compatibility)
            return true;
        });
        
        if (!boards || boards.length === 0) {
            throw new Error('No boards to export for this Smart-PPT instance');
        }

        // Extract image IDs from all boards
        const imageIds = extractImagesFromBoards(boards);
        
        // Load ALL images in parallel (much faster!)
        const images = {};
        const imagePromises = imageIds.map(async (imageId) => {
            try {
                const base64 = await imageDB.getAsBase64(imageId);
                if (base64) {
                    images[imageId] = base64;
                }
            } catch (err) {
                console.warn('[LearnPad FileIO] Failed to load image:', imageId, err);
            }
        });
        
        // Wait for all images to load (parallel)
        await Promise.all(imagePromises);

        // Build export format (unencrypted)
        // Note: pages object contains originalRefCode for each page (copyright registration)
        const exportData = {
            boardData: {
                boards: boards.map(board => ({
                    boardId: board.boardId,
                    keyPage: board.keyPage || '',
                    whiteboardName: board.whiteboardName || 'Board',
                    pageOrder: board.pageOrder || [],
                    boardNameList: board.boardNameList || [],
                    currentPageId: board.currentPageId || '',
                    pages: board.pages || {}, // Contains page.originalRefCode
                    timestamp: board.timestamp || Date.now(),
                    position: board.position || { x: 50, y: 50 }
                }))
            },
            images: images, // Add images to export
            timestamp: now,
            version: '2.1'
        };

        // Encrypt entire export data
const encryptedData = await encryption.encrypt(exportData, password);
        
        // Return flat structure like aksorn-tool (not nested)
        return {
            encrypted: encryptedData.encrypted,
            iv: encryptedData.iv,
            wrappedKey: encryptedData.wrappedKey,
            keyIv: encryptedData.keyIv,
            version: encryptedData.version || '2.0-gcm',
            timestamp: now,
            exportVersion: '2.1'
        };
    }

    // ===========================
    // Last Export Tracking
    // ===========================
    
    // ===========================
    // Storage Manager Class
    // ===========================
    
    class ExportStorageManager {
        constructor() {
            this.keys = {
                provider: 'learnpad_smartppt_last_export_provider',
                filename: 'learnpad_smartppt_last_export_filename',
                localPath: 'learnpad_smartppt_last_local_path',
                googleFileId: 'learnpad_smartppt_google_fileid',
                googleFolderId: 'learnpad_smartppt_google_folderid',
                onedriveItemId: 'learnpad_smartppt_onedrive_itemid',
                onedriveFolderId: 'learnpad_smartppt_onedrive_folderid'
            };
            this.fileHandleByAsset = {}; // Per-asset fileHandle cache
        }
        
        // Get current assetId
        _getCurrentAssetId() {
            return window.LearnpadAuth?.getAssetId?.() || 'default';
        }
        
        // Build key with assetId suffix
        _getAssetKey(baseKey) {
            const assetId = this._getCurrentAssetId();
            return `${baseKey}_${assetId}`;
        }
        
        set(key, value) {
            try {
                if (value !== null && value !== undefined) {
                    // Use assetId-based key for per-asset storage
                    const storageKey = this._getAssetKey(this.keys[key]);
                    localStorage.setItem(storageKey, value);
                }
            } catch (e) {
                console.warn('[LearnPad FileIO] Storage set failed:', key, e);
            }
        }
        
        get(key, defaultValue = null) {
            try {
                // Use assetId-based key for per-asset storage
                const storageKey = this._getAssetKey(this.keys[key]);
                return localStorage.getItem(storageKey) || defaultValue;
            } catch (e) {
                return defaultValue;
            }
        }
        
        setProvider(provider) {
            this.set('provider', provider);
        }
        
        getProvider() {
            return this.get('provider');
        }
        
        setFileName(fileName) {
            this.set('filename', fileName);
        }
        
        getFileName() {
            return this.get('filename');
        }
        
        setGoogleFile(fileId, folderId = 'root') {
            this.set('googleFileId', fileId);
            this.set('googleFolderId', folderId);
        }
        
        getGoogleFileId() {
            return this.get('googleFileId');
        }
        
        getGoogleFolderId() {
            return this.get('googleFolderId', 'root');
        }
        
        setOneDriveItem(itemId, folderId = null) {
            this.set('onedriveItemId', itemId);
            if (folderId) {
                this.set('onedriveFolderId', folderId);
            }
        }
        
        getOneDriveItemId() {
            return this.get('onedriveItemId');
        }
        
        getOneDriveFolderId() {
            return this.get('onedriveFolderId');
        }
        
        getFileHandle() {
            const assetId = this._getCurrentAssetId();
            return this.fileHandleByAsset[assetId] || null;
        }
        
        setFileHandle(handle) {
            const assetId = this._getCurrentAssetId();
            this.fileHandleByAsset[assetId] = handle;
        }
        
        clearFileHandle() {
            const assetId = this._getCurrentAssetId();
            delete this.fileHandleByAsset[assetId];
        }
    }
    
    // Create singleton instance
    const storageManager = new ExportStorageManager();

    // ===========================
    // Helper: Get Labels
    // ===========================
    
    function getLabels() {
        const lang = window.LearnpadAuth?.getLanguage?.() || 'th';
        return window.LearnpadLabels?.[lang] || window.LearnpadLabels?.th || {};
    }

    // ===========================
    // Local Download
    // ===========================
    
    async function exportToLocal(fileName, useFolderPicker = true) {
        const progress = new ProgressTracker();
        const labels = getLabels();
        
        try {
            progress.set(10, labels.preparing || 'กำลังเตรียมข้อมูล...', 'upload');
            
            // Build export data
            const exportData = await buildExportData();
            
            progress.set(50, labels.creatingFile || 'กำลังสร้างไฟล์...', 'upload');
            
            // Convert to JSON
            const jsonString = JSON.stringify(exportData, null, 2);
            const blob = new Blob([jsonString], { type: 'application/json' });
            
            // Sanitize file name
            const safeName = sanitizeFileName(fileName);
            const finalName = safeName.endsWith('.json') ? safeName : `${safeName}.json`;
            
            // CRITICAL: Check if running in iframe (cross-origin sub frames can't use File System Access API)
            const isInIframe = window.self !== window.top;
            
            // Quick Save: Use cached fileHandle (Chrome/Edge only)
            // NOTE: Quick Save does NOT open file picker, so it works in iframe (uses cached handle from previous save)
            if (!useFolderPicker && storageManager.getFileHandle() && 'showSaveFilePicker' in window) {
                try {
                    progress.set(70, labels.savingData || 'กำลังบันทึกข้อมูล...', 'upload');
                    
                    const writable = await storageManager.getFileHandle().createWritable();
                    await writable.write(blob);
                    await writable.close();
                    
                    progress.done(labels.saveSuccess || 'บันทึกสำเร็จ', 'upload');
                    return { success: true, message: labels.saveSuccess || 'บันทึกสำเร็จ' };
                    
                } catch (err) {
                    console.warn('[LearnPad FileIO] Quick Save failed, fallback to direct download:', err);
                    storageManager.clearFileHandle();
                    // Fall through to direct download (not folder picker, since we're in iframe)
                }
            }
            
            // Try File System Access API (Chrome/Edge) - Folder Picker (NOT in iframe)
            if (!isInIframe && useFolderPicker && 'showSaveFilePicker' in window) {
                try {
                    progress.set(70, labels.downloading || 'กำลังดาวน์โหลด...', 'upload');
                    
                    const fileHandle = await window.showSaveFilePicker({
                        suggestedName: finalName,
                        types: [{
                            description: 'JSON Files',
                            accept: { 'application/json': ['.json'] }
                        }]
                    });
                    
                    progress.set(90, labels.savingData || 'กำลังบันทึกข้อมูล...', 'upload');
                    
                    const writable = await fileHandle.createWritable();
                    await writable.write(blob);
                    await writable.close();
                    
                    // Save fileHandle for Quick Save
                    storageManager.setFileHandle(fileHandle);
                    
                    // Remember last export
                    storageManager.setProvider('local');
                    storageManager.setFileName(finalName);
                    
                    progress.done(labels.saveSuccess || 'บันทึกสำเร็จ', 'upload');
                    return { success: true, message: labels.saveSuccess || 'บันทึกสำเร็จ' };
                    
                } catch (err) {
                    // User cancelled or API failed - fallback to direct download
                    if (err.name === 'AbortError') {
                        return undefined; // User cancelled
                    }
                    console.warn('[LearnPad FileIO] showSaveFilePicker failed, fallback to direct download:', err);
                }
            }
            
            // Fallback: Direct download (Firefox, Safari, WebView, or API failed)
            progress.set(80, labels.downloading || 'กำลังดาวน์โหลด...', 'upload');
            
            // Create download link
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = finalName;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            
            // Cleanup
            setTimeout(() => URL.revokeObjectURL(url), 100);
            
            // Remember last export
            storageManager.setProvider('local');
            storageManager.setFileName(finalName);
            
            progress.done(labels.saveSuccess || 'บันทึกสำเร็จ', 'upload');
            
            return { success: true };
            
        } catch (err) {
            console.error('[LearnPad FileIO] Export to local failed:', err);
            progress.reset();
            throw err;
        }
    }

    // ===========================
    // Google Drive Upload
    // ===========================
    
    async function exportToGoogleDrive(fileName) {
        const progress = new ProgressTracker();
        const labels = getLabels();
        
        try {
            // Check if logged in
            if (!window.LearnpadAuth?.google?.isLoggedIn()) {
                throw new Error('Not logged in to Google Drive');
            }

            const token = window.LearnpadAuth.google.getToken();
            if (!token) {
                throw new Error('No Google Drive access token');
            }

            // CRITICAL: Request folder picker (may return undefined if cancelled)
            const folderResult = await window.LearnpadAuth.requestGoogleDriveFolderPicker();
            
            if (!folderResult) {
                // User cancelled folder picker
                progress.reset();
                return undefined; // Signal cancellation to caller
            }
            
            const folderId = folderResult.folderId || 'root';

            progress.set(10, labels.preparing || 'กำลังเตรียมข้อมูล...', 'upload');
            
            // Build export data
            const exportData = await buildExportData();
            const jsonString = JSON.stringify(exportData);
            
            progress.set(30, labels.uploadingToGoogleDrive || 'กำลังอัปโหลดไปยัง Google Drive...', 'upload');
            
            // Sanitize file name
            const safeName = sanitizeFileName(fileName);
            const finalName = safeName.endsWith('.json') ? safeName : `${safeName}.json`;
            
            // Create metadata
            const metadata = {
                name: finalName,
                mimeType: 'application/json',
                parents: folderId !== 'root' ? [folderId] : undefined // Add folder parent if specified
            };

            // Use multipart upload
            const boundary = '-------314159265358979323846';
            const delimiter = `\r\n--${boundary}\r\n`;
            const closeDelim = `\r\n--${boundary}--`;

            const multipartRequestBody =
                delimiter +
                'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
                JSON.stringify(metadata) +
                delimiter +
                'Content-Type: application/json\r\n\r\n' +
                jsonString +
                closeDelim;

            const response = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': `multipart/related; boundary="${boundary}"`
                },
                body: multipartRequestBody
            });

            progress.set(70, labels.savingData || 'กำลังบันทึกข้อมูล...', 'upload');

            if (!response.ok) {
                const errorText = await response.text();
                throw new Error(`Google Drive upload failed: ${response.status} - ${errorText}`);
            }

            const result = await response.json();
            
            // Remember last export
            storageManager.setProvider('google-drive');
            storageManager.setFileName(finalName);
            storageManager.setGoogleFile(result.id, folderId);
            
            progress.done(labels.saveSuccess || 'บันทึกสำเร็จ', 'upload');
            
            return { success: true, fileId: result.id };
            
        } catch (err) {
            console.error('[LearnPad FileIO] Export to Google Drive failed:', err);
            progress.reset();
            
            // Check if token expired
            if (err.message && (err.message.includes('401') || err.message.includes('expired'))) {
                window.dispatchEvent(new CustomEvent('learnpad:token:expired', {
                    detail: { provider: 'google' }
                }));
            }
            
            throw err;
        }
    }

    // ===========================
    // Google Drive Update (Quick Save)
    // ===========================
    
    async function updateGoogleDriveFile(fileId, fileName) {
        const progress = new ProgressTracker();
        const labels = getLabels();
        
        try {
            // Check if logged in
            if (!window.LearnpadAuth?.google?.isLoggedIn()) {
                throw new Error('Not logged in to Google Drive');
            }

            const token = window.LearnpadAuth.google.getToken();
            if (!token) {
                throw new Error('No Google Drive access token');
            }

            progress.set(10, labels.preparing || 'กำลังเตรียมข้อมูล...', 'upload');
            
            // Build export data
            const exportData = await buildExportData();
            const jsonString = JSON.stringify(exportData);
            
            progress.set(30, labels.uploadingToGoogleDrive || 'กำลังอัปโหลดไปยัง Google Drive...', 'upload');
            
            // Sanitize file name
            const safeName = sanitizeFileName(fileName);
            const finalName = safeName.endsWith('.json') ? safeName : `${safeName}.json`;
            
            // Create metadata (update only name and content, don't change parent folder)
            const metadata = {
                name: finalName,
                mimeType: 'application/json'
            };

            // Use multipart upload with PATCH to update existing file
            const boundary = '-------314159265358979323846';
            const delimiter = `\r\n--${boundary}\r\n`;
            const closeDelim = `\r\n--${boundary}--`;

            const multipartRequestBody =
                delimiter +
                'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
                JSON.stringify(metadata) +
                delimiter +
                'Content-Type: application/json\r\n\r\n' +
                jsonString +
                closeDelim;

            const response = await fetch(`https://www.googleapis.com/upload/drive/v3/files/${fileId}?uploadType=multipart`, {
                method: 'PATCH',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': `multipart/related; boundary="${boundary}"`
                },
                body: multipartRequestBody
            });

            progress.set(70, labels.savingData || 'กำลังบันทึกข้อมูล...', 'upload');

            // If file not found (404), create new file instead
            if (response.status === 404) {
                console.log('[LearnPad FileIO] File not found, creating new file instead');
                progress.reset();
                return await exportToGoogleDrive(fileName); // Fallback to create new
            }

            if (!response.ok) {
                const errorText = await response.text();
                throw new Error(`Google Drive update failed: ${response.status} - ${errorText}`);
            }

            const result = await response.json();
            
            // Update last export info
            storageManager.setProvider('google-drive');
            storageManager.setFileName(finalName);
            // Keep fileId unchanged (still the same file)
            
            progress.done(labels.saveSuccess || 'บันทึกสำเร็จ', 'upload');
            
            return { success: true, fileId: result.id, updated: true };
            
        } catch (err) {
            console.error('[LearnPad FileIO] Update Google Drive file failed:', err);
            progress.reset();
            
            // Check if token expired
            if (err.message && (err.message.includes('401') || err.message.includes('expired'))) {
                window.dispatchEvent(new CustomEvent('learnpad:token:expired', {
                    detail: { provider: 'google' }
                }));
            }
            
            throw err;
        }
    }

    // ===========================
    // OneDrive Upload
    // ===========================
    
    async function exportToOneDrive(fileName) {
        const progress = new ProgressTracker();
        const labels = getLabels();
        
        try {
            // Check if logged in
            if (!window.LearnpadAuth?.onedrive?.isLoggedIn()) {
                throw new Error('Not logged in to OneDrive');
            }

            const token = window.LearnpadAuth.onedrive.getToken();
            if (!token) {
                throw new Error('No OneDrive access token');
            }

            // CRITICAL: Request folder picker (may return undefined if cancelled)
            const folderResult = await window.LearnpadAuth.requestOneDriveFolderPicker();
            
            if (!folderResult) {
                // User cancelled folder picker
                progress.reset();
                return undefined; // Signal cancellation to caller
            }
            
            const folderId = folderResult.folderId || 'root';

            progress.set(10, labels.preparing || 'กำลังเตรียมข้อมูล...', 'upload');
            
            // Build export data
            const exportData = await buildExportData();
            const jsonString = JSON.stringify(exportData);
            
            progress.set(30, labels.uploadingToOneDrive || 'กำลังอัปโหลดไปยัง OneDrive...', 'upload');
            
            // Sanitize file name
            const safeName = sanitizeFileName(fileName);
            const finalName = safeName.endsWith('.json') ? safeName : `${safeName}.json`;
            
            // Determine upload URL based on folder
            const uploadUrl = folderId === 'root'
                ? `https://graph.microsoft.com/v1.0/me/drive/root:/${encodeURIComponent(finalName)}:/content`
                : `https://graph.microsoft.com/v1.0/me/drive/items/${folderId}:/${encodeURIComponent(finalName)}:/content`;
            
            const response = await fetch(uploadUrl, {
                method: 'PUT',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: jsonString
            });

            progress.set(70, labels.savingData || 'กำลังบันทึกข้อมูล...', 'upload');

            if (!response.ok) {
                const errorText = await response.text();
                throw new Error(`OneDrive upload failed: ${response.status} - ${errorText}`);
            }

            const result = await response.json();
            
            // Remember last export
            storageManager.setProvider('onedrive');
            storageManager.setFileName(finalName);
            storageManager.setOneDriveItem(result.id, folderId);
            
            progress.done(labels.saveSuccess || 'บันทึกสำเร็จ', 'upload');
            
            return { success: true, fileId: result.id };
            
        } catch (err) {
            console.error('[LearnPad FileIO] Export to OneDrive failed:', err);
            progress.reset();
            
            // Check if token expired
            if (err.message && (err.message.includes('401') || err.message.includes('expired'))) {
                window.dispatchEvent(new CustomEvent('learnpad:token:expired', {
                    detail: { provider: 'onedrive' }
                }));
            }
            
            throw err;
        }
    }

    // ===========================
    // OneDrive Update (Quick Save)
    // ===========================
    
    async function updateOneDriveFile(itemId, fileName) {
        const progress = new ProgressTracker();
        const labels = getLabels();
        
        try {
            // Check if logged in
            if (!window.LearnpadAuth?.onedrive?.isLoggedIn()) {
                throw new Error('Not logged in to OneDrive');
            }

            const token = window.LearnpadAuth.onedrive.getToken();
            if (!token) {
                throw new Error('No OneDrive access token');
            }

            progress.set(10, labels.preparing || 'กำลังเตรียมข้อมูล...', 'upload');
            
            // Build export data
            const exportData = await buildExportData();
            const jsonString = JSON.stringify(exportData);
            
            progress.set(30, labels.uploadingToOneDrive || 'กำลังอัปโหลดไปยัง OneDrive...', 'upload');
            
            // Sanitize file name
            const safeName = sanitizeFileName(fileName);
            const finalName = safeName.endsWith('.json') ? safeName : `${safeName}.json`;
            
            // Update file content
            const response = await fetch(`https://graph.microsoft.com/v1.0/me/drive/items/${itemId}/content`, {
                method: 'PUT',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: jsonString
            });

            progress.set(70, labels.savingData || 'กำลังบันทึกข้อมูล...', 'upload');

            // If file not found (404), create new file instead
            if (response.status === 404) {
                console.log('[LearnPad FileIO] File not found, creating new file instead');
                progress.reset();
                return await exportToOneDrive(fileName); // Fallback to create new
            }

            if (!response.ok) {
                const errorText = await response.text();
                throw new Error(`OneDrive update failed: ${response.status} - ${errorText}`);
            }

            const result = await response.json();
            
            // Update last export info
            storageManager.setProvider('onedrive');
            storageManager.setFileName(finalName);
            // Keep itemId unchanged (still the same file)
            
            progress.done(labels.saveSuccess || 'บันทึกสำเร็จ', 'upload');
            
            return { success: true, itemId: result.id, updated: true };
            
        } catch (err) {
            console.error('[LearnPad FileIO] Update OneDrive file failed:', err);
            progress.reset();
            
            // Check if token expired
            if (err.message && (err.message.includes('401') || err.message.includes('expired'))) {
                window.dispatchEvent(new CustomEvent('learnpad:token:expired', {
                    detail: { provider: 'onedrive' }
                }));
            }
            
            throw err;
        }
    }

    // ===========================
    // Import Functions
    // ===========================
    
    function validateImportData(data) {
        if (!data || typeof data !== 'object') {
            throw new Error('Invalid import data: not an object');
        }

        if (!data.boardData || !data.boardData.boards || !Array.isArray(data.boardData.boards)) {
            throw new Error('Invalid import data: missing boards array');
        }

        if (data.boardData.boards.length === 0) {
            throw new Error('Import data contains no boards');
        }

        return true;
    }

    function randomizeBoard(board) {
        // Randomize board ID
        const newBoardId = generateId('board');
        
        // Randomize page IDs
        const oldPageIds = board.pageOrder || Object.keys(board.pages || {});
        const pageIdMap = {};
        
        oldPageIds.forEach(oldId => {
            pageIdMap[oldId] = generateId('page');
        });

        // Create new pages object
        const newPages = {};
        oldPageIds.forEach(oldId => {
            const newId = pageIdMap[oldId];
            const oldPage = board.pages[oldId];
            
            newPages[newId] = {
                ...oldPage,
                id: newId
            };
        });

        // Create new page order
        const newPageOrder = oldPageIds.map(oldId => pageIdMap[oldId]);
        
        // Update current page ID
        const newCurrentPageId = pageIdMap[board.currentPageId] || newPageOrder[0];

        return {
            ...board,
            boardId: newBoardId,
            pages: newPages,
            pageOrder: newPageOrder,
            currentPageId: newCurrentPageId,
            boardNameList: newPageOrder.map(pid => newPages[pid]?.name || pid)
        };
    }

    /**
     * Register copyright for all imported boards (bulk registration)
     * Matches Aksorn Tool behavior: whiteboardStore.ts syncMissingOriginalRefCodes method
     * 
     * @param {Array} boards - All boards (including newly imported)
     * @returns {Promise<void>}
     */
    async function registerImportedBoardsCopyright(boards) {
        const auth = window.LearnpadAuth;
        const disclaimerService = window.LearnpadDisclaimer;
        const storage = window.learnpadStorage;

        // Check if disclaimer system is available
        if (!auth || !disclaimerService || !storage) {
            return;
        }

        const config = auth.getDisclaimerConfig();
        const userId = auth.getUserId();

        // Check if disclaimer is configured
        if (!config.consentType || !config.clientId || !config.bookName || !userId) {
            return;
        }

        // Collect all pages without originalRefCode
        const mediaToRegister = [];
        
        for (const board of boards) {
            if (!board.pages) continue;
            
            for (const pageId in board.pages) {
                const page = board.pages[pageId];
                
                // Register only pages without originalRefCode
                if (!page.originalRefCode) {
                    mediaToRegister.push({
                        boardId: board.boardId,
                        pageId: pageId,
                        mediaName: page.name || board.whiteboardName,
                        mediaRefCode: pageId,
                        originalRefCode: null
                    });
                }
            }
        }

        // No pages to register
        if (mediaToRegister.length === 0) {
            return;
        }

        console.warn(`[LearnPad FileIO] Registering copyright for ${mediaToRegister.length} pages...`);

        try {
            // Call bulk registration API
            const response = await disclaimerService.bulkRegisterCopyrightRiskMedia({
                consentType: config.consentType,
                clientId: config.clientId,
                userId: userId,
                bookName: config.bookName,
                media: mediaToRegister.map(item => ({
                    mediaName: item.mediaName,
                    mediaRefCode: item.mediaRefCode,
                    originalRefCode: item.originalRefCode
                }))
            });

            // Check API response
            if (response.Result?.status === 0 && response.Data?.registeredMedia) {
                // Map returned copyrightRefCode back to pages
                const registeredMedia = response.Data.registeredMedia;
                
                for (const item of mediaToRegister) {
                    const registered = registeredMedia.find(m => m.mediaRefCode === item.mediaRefCode);
                    
                    if (registered?.copyrightRefCode) {
                        // Find board and update page's originalRefCode
                        const board = boards.find(b => b.boardId === item.boardId);
                        if (board?.pages?.[item.pageId]) {
                            board.pages[item.pageId].originalRefCode = registered.copyrightRefCode;
                        }
                    }
                }

                // Save all updates to localStorage
                storage.saveToLocalStorage();

                console.warn(`[LearnPad FileIO] Copyright registered for ${registeredMedia.length} pages`);
            } else {
                console.warn('[LearnPad FileIO] Bulk copyright registration failed:', response);
            }
        } catch (error) {
            console.error('[LearnPad FileIO] Failed to register copyright (bulk):', error);
            // Don't block import on copyright registration failure
        }
    }

    async function importBoards(importData, password = 'learnpad-secret-key-2024') {
        const progress = new ProgressTracker();
        
        try {
            progress.set(5, 'กำลังตรวจสอบข้อมูล...', 'download');
            
            const storage = window.learnpadStorage; // Use instance, not class
            const imageDB = window.LearnpadData?.imageDB;
            const encryption = window.LearnpadData?.encryption;
            
            if (!storage) {
                throw new Error('learnpadStorage not initialized');
            }

            if (!imageDB) {
                throw new Error('LearnpadImageDB not initialized');
            }

            if (!encryption) {
                throw new Error('LearnpadEncryption not initialized');
            }

            // Check if data is encrypted
            let decryptedData = importData;
            if (importData.encrypted && typeof importData.encrypted !== 'undefined') {
                progress.set(10, 'กำลังถอดรหัส...', 'download');
                // Support both formats:
                // 1. Flat structure (aksorn-tool): { encrypted, iv, wrappedKey, keyIv, version }
                // 2. Nested structure (old): { encrypted: { encrypted, iv, ... } }
                let encryptedPayload;
                if (typeof importData.encrypted === 'string') {
                    // Flat structure - reconstruct encryption object
                    encryptedPayload = {
                        encrypted: importData.encrypted,
                        iv: importData.iv,
                        wrappedKey: importData.wrappedKey,
                        keyIv: importData.keyIv,
                        version: importData.version
                    };
                } else {
                    // Nested structure (old format)
                    encryptedPayload = importData.encrypted;
                }
                
                decryptedData = await encryption.decrypt(encryptedPayload, password);
                
                if (!decryptedData) {
                    throw new Error('Decryption failed - invalid password or corrupted data');
                }
            }
            
            // Validate
            progress.set(20, 'กำลังตรวจสอบข้อมูล...', 'download');
            validateImportData(decryptedData);
            
            // Import images to IndexedDB
            progress.set(30, 'กำลังนำเข้ารูปภาพ...', 'download');
            const images = decryptedData.images || {};
            const imageIds = Object.keys(images);
            
            for (let i = 0; i < imageIds.length; i++) {
                const imageId = imageIds[i];
                const base64 = images[imageId];
                
                console.log('[LearnPad FileIO] Importing image:', imageId, `(${Math.round(base64.length / 1024)} KB)`);
                
                try {
                    await imageDB.saveFromBase64(imageId, base64);
                } catch (err) {
                    console.error('[LearnPad FileIO] Failed to save image:', imageId, err);
                }
                
                // Update progress
                const imgProgress = 30 + (i / imageIds.length) * 30;
                progress.set(imgProgress, `กำลังนำเข้ารูปภาพ ${i + 1}/${imageIds.length}...`, 'download');
            }
            
            // Randomize and import each board
            progress.set(60, 'กำลังนำเข้าบอร์ด...', 'download');
            const boards = decryptedData.boardData.boards;
            const auth = window.LearnpadAuth;
            const currentUserId = auth?.getUserId?.();
            const currentWorkbookId = auth?.getAssetId?.(); // Returns workbookId
            let imported = 0;

            for (let i = 0; i < boards.length; i++) {
                const board = boards[i];
                const randomizedBoard = randomizeBoard(board);
                
                // Assign current userId AND workbookId to imported board
                randomizedBoard.userId = currentUserId;
                randomizedBoard.assetId = currentWorkbookId;
                
                // Add board to storage
                storage.addBoard(randomizedBoard);
                imported++;
                
                // Update progress
                const boardProgress = 60 + (i / boards.length) * 25;
                progress.set(boardProgress, `กำลังนำเข้าบอร์ด ${i + 1}/${boards.length}...`, 'download');
                
                // Small delay for UI responsiveness
                await sleep(10);
            }

            // Register copyright for all imported boards (bulk)
            progress.set(85, 'กำลังลงทะเบียนลิขสิทธิ์...', 'download');
            await registerImportedBoardsCopyright(storage.whiteboard);

            progress.done('นำเข้าสำเร็จ', 'download');
            
            // Dispatch event
            window.dispatchEvent(new CustomEvent('learnpad:import:success', {
                detail: { count: imported, images: imageIds.length }
            }));
            
            return { success: true, count: imported, images: imageIds.length };
            
        } catch (err) {
            console.error('[LearnPad FileIO] Import failed:', err);
            progress.error(err.message || 'เกิดข้อผิดพลาด');
            throw err;
        }
    }

    // Local file picker
    async function importFromLocal() {
        return new Promise((resolve, reject) => {
            const input = document.createElement('input');
            input.type = 'file';
            input.accept = '.json,application/json';
            
            input.onchange = async (e) => {
                try {
                    const file = e.target.files[0];
                    if (!file) {
                        reject(new Error('No file selected'));
                        return;
                    }

                    const text = await file.text();
                    const data = JSON.parse(text);
                    
                    const result = await importBoards(data);
                    resolve(result);
                    
                } catch (err) {
                    reject(err);
                }
            };

            input.click();
        });
    }

    // ===========================
    // Google Drive File Listing
    // ===========================
    
    /**
     * List .json files from Google Drive
     * @returns {Promise<Array>} Array of file objects: [{id, name, modifiedTime, size}, ...]
     */
    async function listGoogleDriveFiles() {
        try {
            if (!window.LearnpadAuth?.google?.isLoggedIn()) {
                throw new Error('Not logged in to Google Drive');
            }

            const token = window.LearnpadAuth.google.getToken();
            if (!token) {
                throw new Error('No Google Drive access token');
            }

            // List files (JSON only, sorted by modified time)
            const query = "mimeType='application/json' and trashed=false";
            const url = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&fields=files(id,name,modifiedTime,size)&orderBy=modifiedTime desc&pageSize=100`;
            
            const response = await fetch(url, {
                headers: { 'Authorization': `Bearer ${token}` }
            });

            if (!response.ok) {
                throw new Error(`Failed to list Google Drive files: ${response.status}`);
            }

            const result = await response.json();
            return result.files || [];
            
        } catch (err) {
            console.error('[LearnPad FileIO] List Google Drive files failed:', err);
            throw err;
        }
    }

    /**
     * Download file content from Google Drive
     * @param {string} fileId - Google Drive file ID
     * @returns {Promise<Object>} File content (JSON parsed)
     */
    async function downloadGoogleDriveFile(fileId) {
        try {
            if (!window.LearnpadAuth?.google?.isLoggedIn()) {
                throw new Error('Not logged in to Google Drive');
            }

            const token = window.LearnpadAuth.google.getToken();
            if (!token) {
                throw new Error('No Google Drive access token');
            }

            const url = `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`;
            
            const response = await fetch(url, {
                headers: { 'Authorization': `Bearer ${token}` }
            });

            if (!response.ok) {
                throw new Error(`Failed to download Google Drive file: ${response.status}`);
            }

            const text = await response.text();
            return JSON.parse(text);
            
        } catch (err) {
            console.error('[LearnPad FileIO] Download Google Drive file failed:', err);
            throw err;
        }
    }

    // ===========================
    // OneDrive File Listing
    // ===========================
    
    /**
     * List .json files from OneDrive
     * @returns {Promise<Array>} Array of file objects: [{id, name, lastModifiedDateTime, size}, ...]
     */
    async function listOneDriveFiles() {
        try {
            if (!window.LearnpadAuth?.onedrive?.isLoggedIn()) {
                throw new Error('Not logged in to OneDrive');
            }

            const token = window.LearnpadAuth.onedrive.getToken();
            if (!token) {
                throw new Error('No OneDrive access token');
            }

            // List files (fetch all, filter .json client-side)
            // Note: Graph API doesn't support endswith() in $filter
            const url = `https://graph.microsoft.com/v1.0/me/drive/root/children?$orderby=lastModifiedDateTime desc&$top=100&$select=id,name,lastModifiedDateTime,size`;
            
            const response = await fetch(url, {
                headers: { 'Authorization': `Bearer ${token}` }
            });

            if (!response.ok) {
                throw new Error(`Failed to list OneDrive files: ${response.status}`);
            }

            const result = await response.json();
            const allFiles = result.value || [];
            
            // Filter .json files client-side
            return allFiles.filter(file => file.name.toLowerCase().endsWith('.json'));
            
        } catch (err) {
            console.error('[LearnPad FileIO] List OneDrive files failed:', err);
            throw err;
        }
    }

    /**
     * Download file content from OneDrive
     * @param {string} fileId - OneDrive file ID
     * @returns {Promise<Object>} File content (JSON parsed)
     */
    async function downloadOneDriveFile(fileId) {
        try {
            if (!window.LearnpadAuth?.onedrive?.isLoggedIn()) {
                throw new Error('Not logged in to OneDrive');
            }

            const token = window.LearnpadAuth.onedrive.getToken();
            if (!token) {
                throw new Error('No OneDrive access token');
            }

            const url = `https://graph.microsoft.com/v1.0/me/drive/items/${fileId}/content`;
            
            const response = await fetch(url, {
                headers: { 'Authorization': `Bearer ${token}` }
            });

            if (!response.ok) {
                throw new Error(`Failed to download OneDrive file: ${response.status}`);
            }

            const text = await response.text();
            return JSON.parse(text);
            
        } catch (err) {
            console.error('[LearnPad FileIO] Download OneDrive file failed:', err);
            throw err;
        }
    }

    // ===========================
    // Public API
    // ===========================
    
    window.LearnpadFileIO = {
        // Export
        exportToLocal,
        exportToGoogleDrive,
        exportToOneDrive,
        updateGoogleDriveFile,
        updateOneDriveFile,
        
        // Import
        importFromLocal,
        importBoards,
        listGoogleDriveFiles,
        downloadGoogleDriveFile,
        listOneDriveFiles,
        downloadOneDriveFile,
        
        // Storage Manager (replaces individual getters/setters)
        getLastExportProvider: () => storageManager.getProvider(),
        getLastFileName: () => storageManager.getFileName(),
        getLastGoogleFileId: () => storageManager.getGoogleFileId(),
        getLastGoogleFolderId: () => storageManager.getGoogleFolderId(),
        getLastOneDriveItemId: () => storageManager.getOneDriveItemId(),
        getLastOneDriveFolderId: () => storageManager.getOneDriveFolderId(),
        
        // Utilities
        sanitizeFileName,
        generateId
    };
})();
