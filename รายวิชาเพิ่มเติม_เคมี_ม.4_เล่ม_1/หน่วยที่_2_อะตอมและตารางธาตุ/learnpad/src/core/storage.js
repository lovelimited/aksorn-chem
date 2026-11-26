/**
 * LearnPad Storage Module
 * Handles localStorage + offline data persistence
 * Preserves WhiteboardStore business logic from aksorn-tool reference
 * 
 * Following copilot-instructions.md Section 5: Storage Rules
 * - Offline-first approach
 * - localStorage as primary storage
 * - Event-driven architecture for state changes
 * - Defensive data handling
 */

(function(window) {
    'use strict';

    // Import constants
    const C = window.LearnpadConstants;
    if (!C) {
        console.error('[LearnPad Storage] Constants not loaded!');
        return;
    }

    /**
     * LearnPad Storage Manager
     * Manages all board data and whiteboard state
     */
    class LearnpadStorage {
        constructor() {
            // Core whiteboard data array
            // Each item represents a board with its configuration and pages
            this.whiteboard = [];
            
            // Inactive state tracking (when whiteboard modal is closed but state preserved)
            this.whiteboardInactive = {
                isActive: false,
                pageId: null,
                boardId: null
            };
            
            // Event listeners registry
            this.listeners = {
                [C.EVENTS.BOARD_CREATED_INTERNAL]: [],
                [C.EVENTS.BOARD_REMOVED_INTERNAL]: [],
                [C.EVENTS.BOARD_MOVED_INTERNAL]: [],
                [C.EVENTS.WHITEBOARD_STATE_CHANGED]: []
            };

            // Listen for workbookId from auth service (used as unique Smart-PPT identifier)
            window.addEventListener('learnpad:userinfo', (e) => {
                if (e.detail?.workbookId) {
                    // Reload data with new workbookId
                    this.loadFromLocalStorage();
                }
            });

            // Auto-load data from localStorage on initialization
            this.loadFromLocalStorage();
        }

        // ==================== Board CRUD Operations ====================

        /**
         * Create new board
         * Business logic compatible with WhiteboardStore.createBoard
         * 
         * @param {string} keyPage - Page key (e.g., 'slide1')
         * @param {number} x - X position (percentage 0-100)
         * @param {number} y - Y position (percentage 0-100)
         * @param {string} whiteboardName - Display name
         * @returns {object} Created board object
         */
        createBoard(keyPage, x, y, whiteboardName) {
            const boardId = C.UTILS.generateBoardId();
            const firstPageId = C.UTILS.generateUUID();
            const now = Date.now();
            const auth = window.LearnpadAuth;
            
            const board = {
                boardId: boardId,
                keyPage: keyPage,
                position: { x: x, y: y },
                whiteboardName: whiteboardName || `Board ${this.whiteboard.length + 1}`,
                createdAt: now,
                userId: auth?.getUserId?.() || null, // User identifier
                assetId: auth?.getAssetId?.() || null, // Workbook identifier
                
                // Extended whiteboard structure (compatible with aksorn-tool)
                currentPageId: firstPageId,
                boardNameList: [whiteboardName],
                pageOrder: [firstPageId],
                pages: {
                    [firstPageId]: {
                        id: firstPageId,
                        name: whiteboardName,
                        shapes: [],
                        lastUsed: now,
                        originalRefCode: null // smart-ppt doesn't have copyright system
                    }
                },
                timestamp: now
            };
            
            this.whiteboard.push(board);
            this.notifyListeners(C.EVENTS.BOARD_CREATED_INTERNAL, board);
            this.saveToLocalStorage();
return board;
        }

        /**
         * Collect all image IDs used in shapes across all boards
         * @returns {Set<string>} Set of image IDs currently in use
         */
        _collectUsedImageIds() {
            const usedImageIds = new Set();
            
            for (const board of this.whiteboard) {
                if (!board.pages) continue;
                
                for (const pageId in board.pages) {
                    const page = board.pages[pageId];
                    if (!page.shapes || !Array.isArray(page.shapes)) continue;
                    
                    for (const shape of page.shapes) {
                        if (shape.tool === 'image' && shape.src && shape.src.startsWith('img_')) {
                            usedImageIds.add(shape.src);
                        }
                    }
                }
            }
            
            return usedImageIds;
        }

        /**
         * Cleanup orphaned images from IndexedDB
         * Removes images that are no longer referenced by any shape
         * @param {string[]} deletedImageIds - Array of image IDs that were potentially deleted
         */
        async _cleanupOrphanedImages(deletedImageIds) {
            if (!deletedImageIds || deletedImageIds.length === 0) return;
            
            const imageDB = window.LearnpadData?.imageDB;
            if (!imageDB) {
                console.warn('[LearnPad Storage] ImageDB not available for cleanup');
                return;
            }
            
            // Get all currently used image IDs
            const usedImageIds = this._collectUsedImageIds();
            
            // Delete images that are no longer used
            for (const imageId of deletedImageIds) {
                if (!usedImageIds.has(imageId)) {
                    try {
                        await imageDB.deleteImage(imageId);
                    } catch (err) {
                        console.error('[LearnPad Storage] Failed to cleanup image:', imageId, err);
                    }
                }
            }
        }

        /**
         * Collect image IDs from a specific board
         * @param {object} board - Board object
         * @returns {string[]} Array of image IDs
         */
        _collectBoardImageIds(board) {
            const imageIds = [];
            
            if (!board.pages) return imageIds;
            
            for (const pageId in board.pages) {
                const page = board.pages[pageId];
                if (!page.shapes || !Array.isArray(page.shapes)) continue;
                
                for (const shape of page.shapes) {
                    if (shape.tool === 'image' && shape.src && shape.src.startsWith('img_')) {
                        imageIds.push(shape.src);
                    }
                }
            }
            
            return imageIds;
        }

        /**
         * Collect image IDs from a specific page
         * @param {object} page - Page object
         * @returns {string[]} Array of image IDs
         */
        _collectPageImageIds(page) {
            const imageIds = [];
            
            if (!page.shapes || !Array.isArray(page.shapes)) return imageIds;
            
            for (const shape of page.shapes) {
                if (shape.tool === 'image' && shape.src && shape.src.startsWith('img_')) {
                    imageIds.push(shape.src);
                }
            }
            
            return imageIds;
        }

        /**
         * Add existing board (used during import)
         * @param {object} board - Complete board object
         */
        addBoard(board) {
            this.whiteboard.push(board);
            this.notifyListeners(C.EVENTS.BOARD_CREATED_INTERNAL, board);
            this.saveToLocalStorage();
        }

        /**
         * Remove board by ID
         * Also cleans up orphaned images from IndexedDB
         * @param {string} boardId - Board ID to remove
         */
        async removeBoard(boardId) {
            const index = this.whiteboard.findIndex(b => b.boardId === boardId);
            if (index !== -1) {
                const board = this.whiteboard[index];
                
                // Collect image IDs from this board before deletion
                const deletedImageIds = this._collectBoardImageIds(board);
                
                // Remove board
                this.whiteboard.splice(index, 1);
                this.notifyListeners(C.EVENTS.BOARD_REMOVED_INTERNAL, board);
                this.saveToLocalStorage();
                
                // Cleanup orphaned images (MUST await)
                if (deletedImageIds.length > 0) {
                    try {
                        await this._cleanupOrphanedImages(deletedImageIds);
                    } catch (err) {
                        console.error('[LearnPad Storage] Image cleanup error:', err);
                    }
                }
            }
        }

        /**
         * Update board position
         * @param {number} x - New X position (percentage)
         * @param {number} y - New Y position (percentage)
         * @param {string} boardId - Board ID
         */
        setPositionWhiteboard(x, y, boardId) {
            const board = this.whiteboard.find(b => b.boardId === boardId);
            if (board) {
                board.position.x = x;
                board.position.y = y;
                this.notifyListeners(C.EVENTS.BOARD_MOVED_INTERNAL, board);
                this.saveToLocalStorage();
            }
        }

        /**
         * Update board name
         * @param {string} boardId - Board ID
         * @param {string} newName - New name
         * 
         * TODO: FUTURE FEATURE - Board Name Editing
         * Status: Available but not exposed in UI yet
         * 
         * Implementation steps to enable:
         * 1. Add double-click event on boardNameDiv in whiteboard.js
         * 2. Show inline input (similar to page rename)
         * 3. Call this.storage.updateBoardName(boardId, newName)
         * 4. Update header UI
         * 5. Ensure TOC refreshes (already has event listeners)
         * 
         * Notes:
         * - Function works correctly
         * - Updates board.whiteboardName
         * - Saves to localStorage
         * - TOC will auto-update via WHITEBOARD_STATE_CHANGED event
         */
        updateBoardName(boardId, newName) {
            const board = this.whiteboard.find(b => b.boardId === boardId);
            if (board) {
                board.whiteboardName = newName;
                this.saveToLocalStorage();
            }
        }

        // ==================== Board Query Operations ====================

        /**
         * Get all boards for specific page
         * CRITICAL: Automatically filters by userId AND workbookId (multi-user support)
         * @param {string} keyPage - Page key
         * @returns {Array} Boards array for current user+workbook
         */
        getBoardsByPage(keyPage) {
            const auth = window.LearnpadAuth;
            const currentUserId = auth?.getUserId?.();
            const currentWorkbookId = auth?.getAssetId?.(); // Returns workbookId
            
            const filtered = this.whiteboard.filter(b => {
                // Must match keyPage
                if (b.keyPage !== keyPage) return false;
                
                // If we have userId and workbookId, filter by both
                if (currentUserId && currentWorkbookId) {
                    // Keep boards that match BOTH userId AND workbookId, OR legacy boards without these fields
                    const userMatch = !b.userId || b.userId === currentUserId;
                    const workbookMatch = !b.assetId || b.assetId === currentWorkbookId;
                    return userMatch && workbookMatch;
                }
                
                // No auth context - show all boards for this page (testing/development mode)
                return true;
            });
            
            console.log(`[LearnPad Storage] getBoardsByPage(${keyPage}): ${filtered.length} boards (total: ${this.whiteboard.length})`);
            return filtered;
        }

        /**
         * Get board by ID
         * CRITICAL: Filters by userId + workbookId for security
         * @param {string} boardId - Board ID
         * @returns {object|null} Board object or null
         */
        getBoardById(boardId) {
            const auth = window.LearnpadAuth;
            const currentUserId = auth?.getUserId?.();
            const currentWorkbookId = auth?.getAssetId?.();
            
            const board = this.whiteboard.find(b => b.boardId === boardId);
            if (!board) return null;
            
            // Security: Verify board belongs to current user+workbook
            if (currentUserId && currentWorkbookId) {
                const userMatch = !board.userId || board.userId === currentUserId;
                const workbookMatch = !board.assetId || board.assetId === currentWorkbookId;
                if (!userMatch || !workbookMatch) {
                    console.warn('[LearnPad Storage] Access denied: board belongs to different user/workbook');
                    return null;
                }
            }
            
            return board;
        }

        /**
         * Get all boards
         * CRITICAL: Filters by userId + workbookId (returns only current user's boards)
         * @returns {Array} All boards for current user+workbook
         */
        getAllBoards() {
            const auth = window.LearnpadAuth;
            const currentUserId = auth?.getUserId?.();
            const currentWorkbookId = auth?.getAssetId?.();
            
            // Filter by userId AND workbookId
            if (currentUserId && currentWorkbookId) {
                return this.whiteboard.filter(board => {
                    const userMatch = !board.userId || board.userId === currentUserId;
                    const workbookMatch = !board.assetId || board.assetId === currentWorkbookId;
                    return userMatch && workbookMatch;
                });
            }
            
            // No filter - return all (backward compatibility)
            return [...this.whiteboard];
        }

        /**
         * Check if board exists
         * @param {string} boardId - Board ID
         * @returns {boolean}
         */
        boardExists(boardId) {
            return this.whiteboard.some(b => b.boardId === boardId);
        }

        // ==================== Page Management ====================

        /**
         * Add new page to board
         * Business logic compatible with WhiteboardStore.addNewBoardWithCurrentPage
         * 
         * @param {string} boardId - Board ID
         * @param {string} pageName - Page name
         * @returns {string|null} New page ID or null on failure
         */
        addPage(boardId, pageName) {
            const board = this.getBoardById(boardId);
            if (!board) {
                console.error('[LearnPad Storage] Board not found:', boardId);
                return null;
            }

            const newPageId = C.UTILS.generateUUID();
            const now = Date.now();

            // Create new page
            board.pages[newPageId] = {
                id: newPageId,
                name: pageName || `Page ${board.pageOrder.length + 1}`,
                shapes: [],
                lastUsed: now,
                originalRefCode: null
            };

            // Add to page order
            board.pageOrder.push(newPageId);
            board.boardNameList.push(pageName);

            // Switch to new page
            board.currentPageId = newPageId;
            board.timestamp = now;

            this.saveToLocalStorage();
return newPageId;
        }

        /**
         * Rename page
         * 
         * @param {string} boardId - Board ID
         * @param {string} pageId - Page ID to rename
         * @param {string} newName - New page name
         * @returns {boolean} Success
         */
        renamePage(boardId, pageId, newName) {
            const board = this.getBoardById(boardId);
            if (!board) {
                console.error('[LearnPad Storage] Board not found:', boardId);
                return false;
            }

            const page = board.pages[pageId];
            if (!page) {
                console.error('[LearnPad Storage] Page not found:', pageId);
                return false;
            }

            // Update page name
            page.name = newName;
            board.timestamp = Date.now();

            // Update boardNameList (find old name and replace)
            const pageIndex = board.pageOrder.indexOf(pageId);
            if (pageIndex !== -1 && board.boardNameList[pageIndex]) {
                board.boardNameList[pageIndex] = newName;
            }

            // If this is the first page (index 0), also update whiteboardName
            // This ensures TOC shows correct board name (TOC reads from whiteboardName)
            if (pageIndex === 0) {
                board.whiteboardName = newName;
            }

            this.saveToLocalStorage();
return true;
        }

        /**
         * Delete page from board
         * Business logic compatible with WhiteboardStore.deletePage
         * Also cleans up orphaned images from IndexedDB
         * 
         * @param {string} boardId - Board ID
         * @param {string} pageId - Page ID to delete
         * @returns {boolean} Success
         */
        async deletePage(boardId, pageId) {
            const board = this.getBoardById(boardId);
            if (!board) {
                console.error('[LearnPad Storage] Board not found:', boardId);
                return false;
            }

            // Cannot delete if only one page
            if (board.pageOrder.length <= 1) {
                console.warn('[LearnPad Storage] Cannot delete last page');
                return false;
            }

            // Find index
            const pageIndex = board.pageOrder.indexOf(pageId);
            if (pageIndex === -1) {
                console.error('[LearnPad Storage] Page not found:', pageId);
                return false;
            }

            // Collect image IDs from this page before deletion
            const page = board.pages[pageId];
            const deletedImageIds = page ? this._collectPageImageIds(page) : [];

            // Remove from pageOrder and pages
            board.pageOrder.splice(pageIndex, 1);
            delete board.pages[pageId];

            // Update boardNameList (if exists)
            if (board.boardNameList && board.boardNameList[pageIndex]) {
                board.boardNameList.splice(pageIndex, 1);
            }

            // If deleted page was current, switch to adjacent page
            if (board.currentPageId === pageId) {
                // Switch to previous page if available, otherwise next
                const newIndex = Math.max(0, pageIndex - 1);
                board.currentPageId = board.pageOrder[newIndex];
            }

            board.timestamp = Date.now();
            this.saveToLocalStorage();
            
            // Cleanup orphaned images (MUST await)
            if (deletedImageIds.length > 0) {
                try {
                    await this._cleanupOrphanedImages(deletedImageIds);
                } catch (err) {
                    console.error('[LearnPad Storage] Image cleanup error:', err);
                }
            }
            
            return true;
        }

        /**
         * Select/switch to a page
         * Business logic compatible with WhiteboardStore.selectPage
         * 
         * @param {string} boardId - Board ID
         * @param {string} pageId - Page ID to select
         * @returns {boolean} Success
         */
        selectPage(boardId, pageId) {
            const board = this.getBoardById(boardId);
            if (!board) {
                console.error('[LearnPad Storage] Board not found:', boardId);
                return false;
            }

            if (!board.pages[pageId]) {
                console.error('[LearnPad Storage] Page not found:', pageId);
                return false;
            }

            board.currentPageId = pageId;
            board.pages[pageId].lastUsed = Date.now();
            board.timestamp = Date.now();
            this.saveToLocalStorage();
return true;
        }

        /**
         * Reorder pages (drag-and-drop)
         * Business logic compatible with WhiteboardStore.reorderPages
         * 
         * @param {string} boardId - Board ID
         * @param {number} fromIndex - Source index
         * @param {number} toIndex - Destination index
         * @returns {boolean} Success
         */
        reorderPages(boardId, fromIndex, toIndex) {
            const board = this.getBoardById(boardId);
            if (!board) {
                console.error('[LearnPad Storage] Board not found:', boardId);
                return false;
            }

            if (fromIndex < 0 || fromIndex >= board.pageOrder.length ||
                toIndex < 0 || toIndex >= board.pageOrder.length) {
                console.error('[LearnPad Storage] Invalid reorder indices');
                return false;
            }

            if (fromIndex === toIndex) {
                return true; // No change needed
            }

            // Reorder pageOrder array
            const [movedPageId] = board.pageOrder.splice(fromIndex, 1);
            board.pageOrder.splice(toIndex, 0, movedPageId);

            // Reorder boardNameList if exists
            if (board.boardNameList && board.boardNameList.length === board.pageOrder.length) {
                const [movedName] = board.boardNameList.splice(fromIndex, 1);
                board.boardNameList.splice(toIndex, 0, movedName);
            }

            board.timestamp = Date.now();
            this.saveToLocalStorage();
return true;
        }

        /**
         * Update page name
         * @param {string} boardId - Board ID
         * @param {string} pageId - Page ID
         * @param {string} newName - New name
         * @returns {boolean} Success
         */
        updatePageName(boardId, pageId, newName) {
            const board = this.getBoardById(boardId);
            if (!board || !board.pages[pageId]) {
                console.error('[LearnPad Storage] Board or page not found');
                return false;
            }

            board.pages[pageId].name = newName;

            // Update boardNameList if exists
            const pageIndex = board.pageOrder.indexOf(pageId);
            if (pageIndex !== -1 && board.boardNameList) {
                board.boardNameList[pageIndex] = newName;
            }

            this.saveToLocalStorage();
return true;
        }

        // ==================== Whiteboard State Management ====================

        /**
         * Set inactive whiteboard state
         * Used when whiteboard modal is closed but needs to preserve context
         * 
         * @param {object} state - { isActive, pageId, boardId }
         */
        setInactiveWhiteboard(state) {
            this.whiteboardInactive = {
                isActive: state.isActive,
                pageId: state.pageId,
                boardId: state.boardId
            };
            this.notifyListeners(C.EVENTS.WHITEBOARD_STATE_CHANGED, this.whiteboardInactive);
        }

        /**
         * Get inactive whiteboard state
         * @returns {object} Inactive state
         */
        getInactiveWhiteboard() {
            return { ...this.whiteboardInactive };
        }

        // ==================== Data Maintenance ====================

        /**
         * Prune boards to only valid pages
         * Cleanup orphaned boards when slides are removed
         * 
         * @param {Array<string>} validKeys - Valid page keys
         */
        pruneBoardsToValidPages(validKeys) {
            const validKeysSet = new Set(validKeys);
            const beforeCount = this.whiteboard.length;
            this.whiteboard = this.whiteboard.filter(b => validKeysSet.has(b.keyPage));
            
            if (this.whiteboard.length < beforeCount) {
this.saveToLocalStorage();
            }
        }

        /**
         * Clear all data
         */
        clear() {
            this.whiteboard = [];
            this.whiteboardInactive = {
                isActive: false,
                pageId: null,
                boardId: null
            };
            this.saveToLocalStorage();
}

        // ==================== LocalStorage Persistence ====================

        /**
         * Get localStorage key for current Smart-PPT instance
         * CRITICAL: Uses userId + workbookId to separate data (matches Aksorn Tool pattern)
         * Pattern: learnpad_smartppt_{userId}_{workbookId}
         * Example: learnpad_smartppt_cc1fdd57-664d-4931-8835-c665cb53e953_f03bf017-921b-48ca-8041-d62a3596c7ac
         * @param {string} baseKey - Base key (e.g., 'learnpad_smartppt')
         * @returns {string} User and workbook-specific key
         */
        getStorageKey(baseKey) {
            const auth = window.LearnpadAuth;
            const userId = auth?.getUserId?.();
            const workbookId = auth?.getAssetId?.(); // getAssetId() returns workbookId
            
            // Both userId and workbookId required (same as Aksorn Tool)
            if (userId && workbookId) {
                return `${baseKey}_${userId}_${workbookId}`;
            }
            
            // Fallback patterns for partial data
            if (workbookId) {
                return `${baseKey}_${workbookId}`;
            }
            
            // Last resort: base key only (backward compatibility)
            return baseKey;
        }

        /**
         * Save to localStorage
         * Defensive error handling for quota exceeded
         */
        saveToLocalStorage() {
            try {
                // Get asset-specific storage key
                const storageKey = this.getStorageKey(C.STORAGE.WHITEBOARD_KEY);
                const inactiveKey = this.getStorageKey(C.STORAGE.WHITEBOARD_INACTIVE_KEY);
                
                const data = {
                    whiteboard: this.whiteboard,
                    version: C.VERSION,
                    savedAt: new Date().toISOString()
                };
                
                localStorage.setItem(storageKey, JSON.stringify(data));
                
                // Optional: Save inactive state separately
                localStorage.setItem(
                    inactiveKey, 
                    JSON.stringify(this.whiteboardInactive)
                );
                
                // Notify listeners that storage has changed
                this.notifyListeners(C.EVENTS.WHITEBOARD_STATE_CHANGED, this.whiteboard);
                
            } catch (e) {
                if (e.name === 'QuotaExceededError') {
                    console.error('[LearnPad Storage] LocalStorage quota exceeded!');
                    this.handleQuotaExceeded();
                } else {
                    console.error('[LearnPad Storage] Failed to save:', e);
                }
            }
        }

        /**
         * Load from localStorage
         * Defensive parsing with fallback to empty state
         * CRITICAL: Tries multiple storage keys for backward compatibility
         */
        loadFromLocalStorage() {
            try {
                const auth = window.LearnpadAuth;
                const currentUserId = auth?.getUserId?.();
                const currentWorkbookId = auth?.getAssetId?.(); // Returns workbookId
                
                // Try to load from appropriate storage key
                let dataStr = null;
                let usedKey = null;
                
                // Strategy 1: Try user+workbook-specific key
                if (currentUserId && currentWorkbookId) {
                    const fullKey = this.getStorageKey(C.STORAGE.WHITEBOARD_KEY);
                    dataStr = localStorage.getItem(fullKey);
                    if (dataStr) {
                        usedKey = fullKey;
                        console.log('[LearnPad Storage] Loaded from user+workbook key:', fullKey);
                    }
                }
                
                // Strategy 2: Fallback to base key (for testing/development without auth)
                if (!dataStr) {
                    const baseKey = C.STORAGE.WHITEBOARD_KEY;
                    dataStr = localStorage.getItem(baseKey);
                    if (dataStr) {
                        usedKey = baseKey;
                        console.log('[LearnPad Storage] Loaded from base key (no auth):', baseKey);
                    }
                }
                
                if (dataStr) {
                    const data = JSON.parse(dataStr);
                    
                    // Version compatibility check
                    if (data.version && data.whiteboard && Array.isArray(data.whiteboard)) {
                        this.whiteboard = data.whiteboard;
                    } else {
                        // Legacy format support (direct array)
                        this.whiteboard = Array.isArray(data) ? data : [];
                    }
                    
                    // Filter boards by userId AND workbookId (multi-user support)
                    // Only filter if we have auth context
                    if (currentUserId && currentWorkbookId) {
                        this.whiteboard = this.whiteboard.filter(board => {
                            // Keep boards that match BOTH userId AND workbookId, OR legacy boards without these fields
                            const userMatch = !board.userId || board.userId === currentUserId;
                            const workbookMatch = !board.assetId || board.assetId === currentWorkbookId;
                            return userMatch && workbookMatch;
                        });
                        console.log('[LearnPad Storage] Filtered to', this.whiteboard.length, 'boards for current user+workbook');
                    } else {
                        console.log('[LearnPad Storage] No filtering (no auth context), loaded', this.whiteboard.length, 'boards');
                    }
                }
                
                // Reset inactive state on page load
                // Whiteboard modal is always closed after page refresh
                // so we should not block any boards
                this.whiteboardInactive = {
                    isActive: false,
                    pageId: null,
                    boardId: null
                };
} catch (e) {
                console.error('[LearnPad Storage] Failed to load, using empty state:', e);
                this.whiteboard = [];
                this.whiteboardInactive = { isActive: false, pageId: null, boardId: null };
            }
        }

        /**
         * Handle quota exceeded
         * Strategy: Remove oldest boards or compress data
         */
        handleQuotaExceeded() {
            console.warn('[LearnPad Storage] Attempting to free up space...');
            
            // Strategy 1: Remove boards without pages
            const beforeCount = this.whiteboard.length;
            this.whiteboard = this.whiteboard.filter(b => b.pages && Object.keys(b.pages).length > 0);
            
            if (this.whiteboard.length < beforeCount) {
this.saveToLocalStorage();
                return;
            }
            
            // Strategy 2: Remove oldest boards (keep only recent 50)
            if (this.whiteboard.length > 50) {
                this.whiteboard.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
                this.whiteboard = this.whiteboard.slice(0, 50);
this.saveToLocalStorage();
            }
        }

        // ==================== Export / Import ====================

        /**
         * Export data for backup (including images)
         * @returns {Promise<object>} Export data with images
         */
        async exportData() {
            const data = {
                whiteboard: C.UTILS.deepClone(this.whiteboard),
                whiteboardInactive: C.UTILS.deepClone(this.whiteboardInactive),
                version: C.VERSION,
                exportedAt: new Date().toISOString(),
                images: {}
            };
            
            // Export images from IndexedDB
            try {
                const imageIds = await window.LearnpadData.imageDB.getAllIds();
for (const imageId of imageIds) {
                    const base64 = await window.LearnpadData.imageDB.getAsBase64(imageId);
                    if (base64) {
                        data.images[imageId] = base64;
                        console.log('[LearnPad Storage] Exported image:', imageId, `(${Math.round(base64.length / 1024)} KB)`);
                    }
                }
                
                console.log('[LearnPad Storage] Total images exported:', Object.keys(data.images).length);
            } catch (e) {
                console.warn('[LearnPad Storage] Failed to export images:', e);
            }
            
            return data;
        }

        /**
         * Import data from backup (including images)
         * @param {object} data - Import data
         * @returns {Promise<boolean>} Success
         */
        async importData(data) {
            try {
                if (!data || !data.whiteboard || !Array.isArray(data.whiteboard)) {
                    throw new Error(C.ERRORS.INVALID_DATA_FORMAT);
                }
                
                this.whiteboard = data.whiteboard;
                
                if (data.whiteboardInactive) {
                    this.whiteboardInactive = data.whiteboardInactive;
                }
                
                // Import images to IndexedDB
                if (data.images && typeof data.images === 'object') {
                    const imageIds = Object.keys(data.images);
for (const imageId of imageIds) {
                        const base64 = data.images[imageId];
                        try {
                            await window.LearnpadData.imageDB.saveFromBase64(imageId, base64);
} catch (e) {
                            console.error('[LearnPad Storage] Failed to import image:', imageId, e);
                        }
                    }
                }
                
                this.saveToLocalStorage();
                return true;
                
            } catch (e) {
                console.error('[LearnPad Storage] Import failed:', e);
                return false;
            }
        }

        // ==================== Event System ====================

        /**
         * Register event listener
         * @param {string} event - Event name
         * @param {Function} callback - Callback function
         */
        addEventListener(event, callback) {
            if (this.listeners[event]) {
                this.listeners[event].push(callback);
            } else {
                console.warn('[LearnPad Storage] Unknown event:', event);
            }
        }

        /**
         * Remove event listener
         * @param {string} event - Event name
         * @param {Function} callback - Callback function
         */
        removeEventListener(event, callback) {
            if (this.listeners[event]) {
                const index = this.listeners[event].indexOf(callback);
                if (index !== -1) {
                    this.listeners[event].splice(index, 1);
                }
            }
        }

        /**
         * Notify all listeners for event
         * @param {string} event - Event name
         * @param {*} data - Event data
         */
        notifyListeners(event, data) {
            if (this.listeners[event]) {
                this.listeners[event].forEach(callback => {
                    try {
                        callback(data);
                    } catch (e) {
                        console.error('[LearnPad Storage] Listener error:', e);
                    }
                });
            }
        }

        // ==================== Debug Utilities ====================

        /**
         * Get storage statistics
         * @returns {object} Stats
         */
        getStats() {
            let totalShapes = 0;
            let totalPages = 0;
            
            this.whiteboard.forEach(board => {
                if (board.pages) {
                    totalPages += Object.keys(board.pages).length;
                    Object.values(board.pages).forEach(page => {
                        totalShapes += (page.shapes || []).length;
                    });
                }
            });
            
            return {
                boardCount: this.whiteboard.length,
                totalPages: totalPages,
                totalShapes: totalShapes,
                storageUsed: this.estimateStorageSize(),
            };
        }

        /**
         * Estimate storage size in bytes
         * @returns {number} Approximate size
         */
        estimateStorageSize() {
            try {
                const data = JSON.stringify(this.whiteboard);
                return new Blob([data]).size;
            } catch (e) {
                return 0;
            }
        }

        // ==================== Disclaimer Consent Management ====================

        /**
         * Save disclaimer consent to localStorage
         * @param {string} consentId - Consent ID from API
         * @param {string} userId - User ID
         * @param {number} recheckDays - Days until recheck (default 14)
         */
        saveDisclaimerConsent(consentId, userId, recheckDays = 14) {
            try {
                const consentData = {
                    consentId: consentId,
                    userId: userId,
                    timestamp: Date.now(),
                    recheckDays: recheckDays
                };
                localStorage.setItem(C.STORAGE.DISCLAIMER_CONSENT_KEY, JSON.stringify(consentData));
            } catch (err) {
                console.error('[LearnPad Storage] Failed to save disclaimer consent:', err);
            }
        }

        /**
         * Get disclaimer consent from localStorage
         * @returns {Object|null} Consent data or null if expired/invalid
         */
        getDisclaimerConsent() {
            try {
                const stored = localStorage.getItem(C.STORAGE.DISCLAIMER_CONSENT_KEY);
                if (!stored) return null;

                const consent = JSON.parse(stored);
                
                // Check if consent is expired
                const daysSinceConsent = (Date.now() - consent.timestamp) / (1000 * 60 * 60 * 24);
                if (daysSinceConsent > consent.recheckDays) {
                    // Expired - remove it
                    this.clearDisclaimerConsent();
                    return null;
                }

                // Check if userId matches current user
                const auth = window.LearnpadAuth;
                if (auth && auth.getUserId && consent.userId !== auth.getUserId()) {
                    // Different user - remove old consent
                    this.clearDisclaimerConsent();
                    return null;
                }

                return consent;
            } catch (err) {
                console.error('[LearnPad Storage] Failed to get disclaimer consent:', err);
                return null;
            }
        }

        /**
         * Clear disclaimer consent from localStorage
         */
        clearDisclaimerConsent() {
            try {
                localStorage.removeItem(C.STORAGE.DISCLAIMER_CONSENT_KEY);
            } catch (err) {
                console.error('[LearnPad Storage] Failed to clear disclaimer consent:', err);
            }
        }

        /**
         * Check if user has valid disclaimer consent
         * @returns {boolean} True if consent exists and is valid
         */
        hasDisclaimerConsent() {
            const consent = this.getDisclaimerConsent();
            return consent !== null;
        }
    }

    // ==================== Global Instance ====================

    // Export class
    window.LearnpadStorage = LearnpadStorage;
    
    // Create global singleton instance
    window.learnpadStorage = new LearnpadStorage();
// Log initial stats in development
    if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
        console.log('[LearnPad Storage] Stats:', window.learnpadStorage.getStats());
    }

})(window);
