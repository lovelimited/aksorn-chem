/**
 * LearnPad Initialization Module
 * Bootstrap, observers, and lifecycle management ONLY
 * 
 * Following copilot-instructions.md architecture guidelines:
 * - Entry point and bootstrap
 * - MutationObserver for DOM changes
 * - Slide navigation detection
 * - Manager coordination
 * - NO UI rendering
 * - NO business logic
 * 
 * This is the main orchestrator that ties everything together.
 */

(function(window) {
    'use strict';

    // Import constants
    const C = window.LearnpadConstants;
    if (!C) {
        console.error('[LearnPad Init] Constants not loaded!');
        return;
    }

    /**
     * LearnPad Init Manager
     * Main lifecycle coordinator
     */
    class LearnpadInit {
        constructor() {
            this.storage = null;
            this.boardManager = null;
            this.uiManager = null;
            this.whiteboardManager = null;
            this.exportManager = null;
            this.disclaimerManager = null;
            
            this.currentSlideIndex = -1;
            this.isInitialized = false;
            this.playerReadyAttempts = 0;
        }

        // ==================== Initialization ====================

        /**
         * Initialize LearnPad system
         */
        initialize() {
            if (this.isInitialized) {
                console.warn('[LearnPad Init] Already initialized');
                return;
            }
try {
                // Verify all modules are loaded
                this.verifyModulesLoaded();
                
                // Create storage instance (global singleton already created)
                this.storage = window.learnpadStorage;
                if (!this.storage) {
                    throw new Error('Storage not initialized');
                }
                
                // Wait for player to be ready
                this.waitForPlayer();
                
            } catch (error) {
                console.error('[LearnPad Init] Initialization failed:', error);
            }
        }

        /**
         * Verify all required modules are loaded
         */
        verifyModulesLoaded() {
            const required = [
                'LearnpadConstants',
                'LearnpadStorage',
                'LearnpadBoardManager',
                'LearnpadUIManager',
                'LearnpadWhiteboardManager',
                'LearnpadExportManager',
                'LearnpadDisclaimerManager'
            ];
            
            const missing = required.filter(name => !window[name]);
            
            if (missing.length > 0) {
                throw new Error(`Missing modules: ${missing.join(', ')}`);
            }
        }

        /**
         * Wait for player to be ready
         * Uses polling with MutationObserver fallback
         * CRITICAL: On iPad/WebView, postMessage may arrive late
         * Wait for auth data OR timeout (2 seconds) before initializing
         */
        waitForPlayer() {
            const checkPlayer = () => {
                this.playerReadyAttempts++;

                const presentationContainer = document.querySelector(C.SELECTORS.PLAYER_VIEW);
                
                if (presentationContainer && this.hasValidDimensions(presentationContainer)) {
                    // Player ready! But wait for postMessage first (iPad may be slow)
                    this.waitForAuth();
                } else if (this.playerReadyAttempts < C.TIMING.PLAYER_READY_MAX_ATTEMPTS) {
                    setTimeout(checkPlayer, C.TIMING.PLAYER_READY_CHECK_INTERVAL);
                    
                } else {
                    console.error('[LearnPad Init]', C.ERRORS.PLAYER_NOT_READY);
                }
            };

            checkPlayer();
        }
        
        /**
         * Wait for auth data from postMessage (or timeout)
         * CRITICAL: iPad/WebView may send postMessage late
         * Wait up to 2 seconds for userInfo before proceeding
         */
        waitForAuth() {
            const auth = window.LearnpadAuth;
            const maxWait = 2000; // 2 seconds max
            const checkInterval = 100; // Check every 100ms
            let elapsed = 0;
            
            // Show loading overlay directly (no UIManager needed yet)
            this.showLoadingOverlay();
            
            const checkAuth = () => {
                const hasUserId = !!auth?.getUserId?.();
                const hasAuth = !!auth?.isInitialized; // Check if postMessage received
                
                if (hasAuth || hasUserId) {
                    // Got auth data!
                    console.log('[LearnPad Init] Auth ready after', elapsed + 'ms');
                    this.hideLoadingOverlay();
                    this.initializeManagers();
                    this.setupObservers();
                    this.setupEventListeners();
                    this.isInitialized = true;
                    // Mark boards as ready after initialization
                    this.markUIReady();
                } else if (elapsed < maxWait) {
                    // Keep waiting
                    elapsed += checkInterval;
                    setTimeout(checkAuth, checkInterval);
                } else {
                    // Timeout - proceed without auth (testing/development mode)
                    console.warn('[LearnPad Init] Timeout waiting for auth (', maxWait + 'ms), proceeding without userId/workbookId');
                    this.hideLoadingOverlay();
                    this.initializeManagers();
                    this.setupObservers();
                    this.setupEventListeners();
                    this.isInitialized = true;
                    // Mark boards as ready even on timeout
                    this.markUIReady();
                }
            };
            
            // Start checking
            checkAuth();
        }
        
        /**
         * Show loading overlay directly (simple DOM creation)
         */
        showLoadingOverlay() {
            if (this.loadingOverlay) return; // Already showing
            
            const currentLanguage = window.LearnpadAuth?.getLanguage?.() || 'th';
            const labels = window.LearnpadLabels[currentLanguage];
            const loadingText = labels?.loadingLearnpad || 'Loading...';
            
            const overlay = document.createElement('div');
            overlay.className = 'learnpad-loading-overlay';
            overlay.innerHTML = `
                <div class="learnpad-loading-content">
                    <div class="learnpad-loading-spinner"></div>
                    <div class="learnpad-loading-text">${loadingText}</div>
                </div>
            `;
            
            document.body.appendChild(overlay);
            this.loadingOverlay = overlay;
            
            console.log('[LearnPad Init] Loading overlay shown');
        }
        
        /**
         * Hide loading overlay
         */
        hideLoadingOverlay() {
            if (!this.loadingOverlay) return;
            
            this.loadingOverlay.remove();
            this.loadingOverlay = null;
            
            console.log('[LearnPad Init] Loading overlay hidden');
        }
        
        /**
         * Mark UI as ready (boards rendered, button can be enabled)
         */
        markUIReady() {
            // Small delay to ensure first render completes
            setTimeout(() => {
                if (this.uiManager) {
                    this.uiManager.markBoardsReady();
                }
            }, 500); // 500ms after initialization
        }

        /**
         * Check if element has valid dimensions
         * @param {HTMLElement} element 
         * @returns {boolean}
         */
        hasValidDimensions(element) {
            const rect = element.getBoundingClientRect();
            return rect.width > 0 && rect.height > 0;
        }

        // ==================== Manager Initialization ====================

        /**
         * Initialize all managers
         */
        initializeManagers() {
            // Board Manager
            this.boardManager = new window.LearnpadBoardManager(this.storage);
            this.boardManager.initialize();

            // CRITICAL: Delay setting current page to allow DOM to be fully ready
            // iPad/Safari needs extra time for slide container dimensions
            requestAnimationFrame(() => {
                // Set initial page
                this.currentSlideIndex = this.getCurrentSlideIndex();
                const pageKey = C.UTILS.getSlideKey(this.currentSlideIndex);
                this.boardManager.setCurrentPage(pageKey);
            });

            // Whiteboard Manager
            this.whiteboardManager = new window.LearnpadWhiteboardManager(this.storage);
            // Assign to global for export manager to access current language
            window.learnpadWhiteboard = this.whiteboardManager;
// TOC Manager
            this.tocManager = new window.LearnpadTOCManager(this.storage, this.whiteboardManager);
// UI Manager
            this.uiManager = new window.LearnpadUIManager(this.storage, this.boardManager, this.tocManager);
            this.uiManager.initialize();

            // Export Manager (optional)
            if (C.FEATURES.ENABLE_EXPORT) {
                this.exportManager = new window.LearnpadExportManager(this.storage, this.whiteboardManager);
            }

            // Disclaimer Manager (optional)
            if (C.FEATURES.ENABLE_DISCLAIMER) {
                this.disclaimerManager = new window.LearnpadDisclaimerManager();
            }
}

        // ==================== Observers ====================

        /**
         * Setup observers for DOM changes and slide navigation
         */
        setupObservers() {
            this.observeSlideChanges();
            this.observeWindowResize();
        }

        /**
         * Observe slide changes using MutationObserver + polling
         * Defensive approach: both methods to ensure detection
         */
        observeSlideChanges() {
            const presentationContainer = document.querySelector(C.SELECTORS.PLAYER_VIEW);
            if (!presentationContainer) {
                console.warn('[LearnPad Init] Player view not found for observation');
                return;
            }

            // Method 1: Polling (reliable for smart-ppt)
            const checkSlideChange = () => {
                const currentSlide = this.getCurrentSlideIndex();
                if (currentSlide !== this.currentSlideIndex) {
                    this.onSlideChange(currentSlide);
                }
            };

            setInterval(checkSlideChange, C.TIMING.SLIDE_CHANGE_CHECK_INTERVAL);

            // Method 2: MutationObserver (fallback / additional detection)
            const observer = new MutationObserver(() => {
                checkSlideChange();
            });

            observer.observe(presentationContainer, {
                childList: true,
                subtree: true,
                attributes: true,
                attributeFilter: ['class', 'style']
            });
}

        /**
         * Observe window resize
         */
        observeWindowResize() {
            window.addEventListener('resize', () => {
                if (this.boardManager) {
                    this.boardManager.renderAllBoards();
                }
            });
        }

        // ==================== Event Listeners ====================

        /**
         * Setup global event listeners
         */
        setupEventListeners() {
            // Keyboard shortcuts
            if (C.FEATURES.ENABLE_KEYBOARD_SHORTCUTS) {
                this.setupKeyboardShortcuts();
            }
}

        /**
         * Setup keyboard shortcuts
         */
        setupKeyboardShortcuts() {
            document.addEventListener('keydown', (e) => {
                // Escape - handled by individual managers
                // But we can coordinate here if needed
                
                // Ctrl+B - Toggle board creation mode
                if ((e.ctrlKey || e.metaKey) && e.key === 'b') {
                    e.preventDefault();
                    if (this.uiManager) {
                        this.uiManager.enterCreationMode();
                    }
                }

                // Ctrl+E - Export (if enabled)
                if ((e.ctrlKey || e.metaKey) && e.key === 'e' && C.FEATURES.ENABLE_EXPORT) {
                    e.preventDefault();
                    if (this.exportManager) {
                        this.exportManager.exportToJSON();
                    }
                }
            });
        }

        // ==================== Slide Navigation Detection ====================

        /**
         * Get current slide index
         * Multiple strategies to ensure detection
         * 
         * @returns {number} Slide index or -1
         */
        getCurrentSlideIndex() {
            // Strategy 1: Navigation label (PRIMARY - most reliable)
            // Format: "2 of 56" → extract first number
            try {
                const navLabel = document.querySelector(C.SELECTORS.NAVIGATION_LABEL);
                if (navLabel) {
                    const text = navLabel.textContent.trim();
                    // Match "2 of 56" pattern
                    const match = text.match(/^(\d+)\s+of\s+\d+/);
                    if (match) {
                        const slideIndex = parseInt(match[1]);
return slideIndex;
                    }
                }
            } catch (e) {
                console.warn('[LearnPad Init] Strategy 1 failed:', e.message);
            }

            // Strategy 2: URL hash
            try {
                const hash = window.location.hash;
                const match = hash.match(/slide(\d+)/);
                if (match) {
                    return parseInt(match[1]);
                }
            } catch (e) {
                // Continue to next strategy
            }

            // Strategy 3: Active slide element
            try {
                const activeSlide = document.querySelector(C.SELECTORS.SLIDE_ACTIVE);
                if (activeSlide) {
                    const classList = Array.from(activeSlide.classList);
                    for (const className of classList) {
                        if (className.startsWith('slide')) {
                            const num = className.match(/\d+/);
                            if (num) {
                                return parseInt(num[0]);
                            }
                        }
                    }
                }
            } catch (e) {
                // Continue to next strategy
            }

            // Strategy 4: Slide indicator (fallback)
            try {
                const indicator = document.querySelector(C.SELECTORS.SLIDE_INDICATOR);
                if (indicator) {
                    const text = indicator.textContent;
                    const num = text.match(/(\d+)/);
                    if (num) {
                        return parseInt(num[1]);
                    }
                }
            } catch (e) {
                // Continue to next strategy
            }

            // Strategy 5: Title container
            try {
                const titleContainer = document.querySelector(C.SELECTORS.SLIDE_TITLE_CONTAINER);
                if (titleContainer) {
                    const text = titleContainer.textContent.trim();
                    const match = text.match(/^(\d+)\./);
                    if (match) {
                        return parseInt(match[1]);
                    }
                }
            } catch (e) {
                // Failed
            }

            console.warn('[LearnPad Init] Could not determine slide index');
            return -1;
        }

        /**
         * Handle slide change event
         * Coordinate all managers to respond
         * 
         * @param {number} slideIndex - New slide index
         */
        onSlideChange(slideIndex) {
            this.currentSlideIndex = slideIndex;
            const pageKey = C.UTILS.getSlideKey(slideIndex);
// Update board manager
            if (this.boardManager) {
                this.boardManager.setCurrentPage(pageKey);
            }

            // Close creation mode if active
            if (this.uiManager && this.uiManager.isCreationMode) {
                this.uiManager.exitCreationMode();
            }

            // Close whiteboard if active
            if (this.whiteboardManager && this.whiteboardManager.activeWhiteboard) {
                this.whiteboardManager.closeWhiteboard();
            }

            // Dispatch custom event
            window.dispatchEvent(new CustomEvent(C.EVENTS.SLIDE_CHANGED, {
                detail: { slideIndex, pageKey }
            }));
        }

        // ==================== Public API ====================

        /**
         * Export data (delegated to export manager)
         */
        exportData() {
            if (this.exportManager) {
                return this.exportManager.exportToJSON();
            } else {
                console.warn('[LearnPad Init] Export feature not enabled');
                return false;
            }
        }

        /**
         * Import data from file
         * @param {File} file - JSON file
         */
        importData(file) {
            const reader = new FileReader();
            reader.onload = (e) => {
                try {
                    const data = JSON.parse(e.target.result);
                    const success = this.storage.importData(data);
                    
                    if (success) {
                        // Re-render boards
                        if (this.boardManager) {
                            this.boardManager.renderAllBoards();
                        }
                        
                        // Notify UI
                        if (this.uiManager) {
                            this.uiManager.showNotification(C.MESSAGES.DATA_IMPORTED);
                        }
                    } else {
                        throw new Error('Import failed');
                    }
                    
                } catch (error) {
                    console.error('[LearnPad Init] Import failed:', error);
                    if (this.uiManager) {
                        this.uiManager.showNotification(C.ERRORS.IMPORT_FAILED);
                    }
                }
            };
            reader.readAsText(file);
        }

        /**
         * Get statistics
         * @returns {object}
         */
        getStats() {
            return {
                ...this.storage.getStats(),
                isInitialized: this.isInitialized,
                currentSlide: this.currentSlideIndex,
                version: C.VERSION
            };
        }

        // ==================== Cleanup ====================

        /**
         * Destroy LearnPad (cleanup)
         */
        destroy() {
            if (this.uiManager) {
                this.uiManager.destroy();
            }

            if (this.boardManager) {
                this.boardManager.destroy();
            }

            if (this.whiteboardManager) {
                this.whiteboardManager.closeWhiteboard();
            }

            this.isInitialized = false;
}
    }

    // ==================== Global Instance ====================

    // Export class
    window.LearnpadInit = LearnpadInit;

    // Create global instance
    window.learnpad = new LearnpadInit();

    // Auto-initialize when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            window.learnpad.initialize();
        });
    } else {
        // DOM already ready
        window.learnpad.initialize();
    }

    // ==================== Progress Event Listener ====================
    
    // Listen for progress events from fileIO
    // Separate progress tracking for Export vs Import
    // Export uses type = 'upload'
    // Import uses type = 'download'
    window.addEventListener('learnpad:progress', (e) => {
        const { show, percent, message, type } = e.detail;
        
        // Update Export modal progress (only for upload)
        if (type === 'upload' && window.learnpadExport?.saveModal) {
            window.learnpadExport.showProgress(show, percent, message);
        }

        // Update Import progress modal (only for download)
        if (type === 'download' && window.learnpadImport?.importProgressModal) {
            if (show) {
                window.learnpadImport.updateImportProgress(percent, message);
            }
        }
    });

})(window);
