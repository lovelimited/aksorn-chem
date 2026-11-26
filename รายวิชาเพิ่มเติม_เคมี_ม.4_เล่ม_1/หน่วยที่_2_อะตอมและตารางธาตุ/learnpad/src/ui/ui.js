/**
 * LearnPad UI Module
 * Handles ONLY UI components: buttons, popover menu, modals
 * 
 * Following copilot-instructions.md architecture guidelines:
 * - NO lifecycle management
 * - NO board rendering
 * - ONLY user interface components
 * 
 * Responsibilities:
 * - LearnPad button in toolbar
 * - Popover menu (root + create submenu)
 * - Add board modal
 * - Table of contents modal
 * - Notifications
 * - Creation mode overlay
 */

(function(window) {
    'use strict';

    // Import constants
    const C = window.LearnpadConstants;
    if (!C) {
        console.error('[LearnPad UI] Constants not loaded!');
        return;
    }

    /**
     * LearnPad UI Manager
     * Pure UI component management
     */
    class LearnpadUIManager {
        constructor(storage, boardManager, tocManager) {
            if (!storage || !boardManager) {
                throw new Error('[LearnPad UI] Storage and BoardManager required');
            }
            
            this.storage = storage;
            this.boardManager = boardManager;
            this.tocManager = tocManager; // May be null if not initialized yet
            
            // Language state - Read dynamically from Auth (NOT cached in constructor)
            // This ensures we get the correct language after postMessage arrives
            
            // UI state
            this.learnpadButton = null;
            this.popoverMenu = null;
            this.creationOverlay = null;
            this.menuStep = 'root'; // 'root' or 'create'
            this.isCreationMode = false;
            this.pendingBoardPosition = null;
            
            // Retry state for button creation
            this.buttonRetryCount = 0;
            this.maxButtonRetries = 10; // Max 10 retries (10 seconds)
            
            // Initialization state (prevent user interaction until ready)
            this.isButtonReady = false;
            this.isBoardsReady = false;
            this.loadingOverlay = null; // Fullscreen loading indicator
        }

        // ==================== Language Management ====================

        /**
         * Get current language dynamically from Auth
         * CRITICAL: Always read from Auth to ensure postMessage language is used
         * @returns {string} 'th' or 'en'
         */
        get currentLanguage() {
            return window.LearnpadAuth?.getLanguage?.() || 'th';
        }

        /**
         * Get current labels based on system language (LOCKED, no switching)
         * @returns {object} Labels object for current language
         */
        get labels() {
            return window.LearnpadLabels[this.currentLanguage];
        }
        
        /**
         * Check if initialization complete and enable button
         * Called when button or boards become ready
         */
        checkInitializationComplete() {
            if (this.isButtonReady && this.isBoardsReady && this.learnpadButton) {
                console.log('[LearnPad UI] Initialization complete, enabling button');
                this.learnpadButton.disabled = false;
                this.learnpadButton.style.opacity = '1';
                this.learnpadButton.style.cursor = 'pointer';
            }
        }
        
        /**
         * Mark boards as ready (called from init.js after boards rendered)
         */
        markBoardsReady() {
            console.log('[LearnPad UI] Boards ready');
            this.isBoardsReady = true;
            this.checkInitializationComplete();
        }
        
        /**
         * Show fullscreen loading overlay
         */
        showLoadingOverlay() {
            if (this.loadingOverlay) return; // Already showing
            
            const labels = this.labels;
            
            const overlay = document.createElement('div');
            overlay.className = 'learnpad-loading-overlay';
            overlay.innerHTML = `
                <div class="learnpad-loading-content">
                    <div class="learnpad-loading-spinner"></div>
                    <div class="learnpad-loading-text">${labels.loadingLearnpad || 'กำลังโหลด LearnPad...'}</div>
                </div>
            `;
            
            document.body.appendChild(overlay);
            this.loadingOverlay = overlay;
            
            console.log('[LearnPad UI] Loading overlay shown');
        }
        
        /**
         * Hide fullscreen loading overlay
         */
        hideLoadingOverlay() {
            if (!this.loadingOverlay) return;
            
            this.loadingOverlay.remove();
            this.loadingOverlay = null;
            
            console.log('[LearnPad UI] Loading overlay hidden');
        }

        // ==================== Initialization ====================

        /**
         * Initialize UI components
         */
        initialize() {
            this.createLearnpadButton();
            this.attachGlobalEventListeners();
        }

        // ==================== LearnPad Button ====================

        /**
         * Create LearnPad button in toolbar
         */
        createLearnpadButton() {
            // Find Drawing button or toolbar
            const drawingButton = this.findDrawingButton();
            
            if (!drawingButton) {
                this.buttonRetryCount++;
                
                if (this.buttonRetryCount <= this.maxButtonRetries) {
                    console.warn(`[LearnPad UI] Cannot find Drawing button, will retry... (${this.buttonRetryCount}/${this.maxButtonRetries})`);
                    // Retry after delay
                    setTimeout(() => this.createLearnpadButton(), 1000);
                    return;
                } else {
                    console.warn('[LearnPad UI] Drawing button not found after max retries, using fallback position');
                    // Use fallback: append to body or toolbar container
                    return this.createLearnpadButtonFallback();
                }
            }

            // Reset retry count on success
            this.buttonRetryCount = 0;

            // Create button with Smart-PPT classes
            const button = document.createElement('button');
            button.className = 'uikit-secondary-button uikit-secondary-button_size_small buttons-container__button';
            button.setAttribute('data-learnpad-button', 'true');
            button.setAttribute('aria-pressed', 'false');
            button.disabled = true; // Start disabled until boards ready
            button.style.opacity = '0.5'; // Visual feedback
            button.style.cursor = 'wait';
            button.innerHTML = `
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg" class="uikit-secondary-button__left-icon">
                    <path d="M18 18H2C1.45 18 0.97917 17.8042 0.5875 17.4125C0.19583 17.0208 0 16.55 0 16V4C0 3.45 0.19583 2.97917 0.5875 2.5875C0.97917 2.19583 1.45 2 2 2H12V4H2V16H18V9H20V16C20 16.55 19.8042 17.0208 19.4125 17.4125C19.0208 17.8042 18.55 18 18 18ZM4 14H11V11H4V14ZM4 9H11V6H4V9ZM13 14H16V9H13V14ZM16 7V5H14V3H16V1H18V3H20V5H18V7H16Z" fill="currentColor"/>
                </svg>
                <span class="uikit-secondary-button__button-text">LearnPad</span>
            `;
            button.title = 'LearnPad';
            
            // Insert before Drawing button
            drawingButton.parentNode.insertBefore(button, drawingButton);
            this.learnpadButton = button;
            
            // Mark button as ready
            this.isButtonReady = true;
            this.checkInitializationComplete();
            
            // Event listener
            button.addEventListener('click', (e) => {
                e.stopPropagation();
                this.togglePopoverMenu();
            });
        }

        /**
         * Create LearnPad button at fallback position
         * Used when Drawing button is not found
         */
        createLearnpadButtonFallback() {
            // Try to find any toolbar container
            const toolbarSelectors = [
                '.buttons-container',
                '.toolbar',
                '.controls',
                '[class*="toolbar"]',
                '[class*="controls"]'
            ];
            
            let container = null;
            for (const selector of toolbarSelectors) {
                container = document.querySelector(selector);
                if (container) break;
            }
            
            // If still no container, create floating button
            if (!container) {
                console.warn('[LearnPad UI] No toolbar container found, creating floating button');
                container = document.body;
            }

            // Create button with Smart-PPT classes
            const button = document.createElement('button');
            button.className = 'uikit-secondary-button uikit-secondary-button_size_small buttons-container__button';
            button.setAttribute('data-learnpad-button', 'true');
            button.setAttribute('aria-pressed', 'false');
            button.innerHTML = `
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg" class="uikit-secondary-button__left-icon">
                    <path d="M18 18H2C1.45 18 0.97917 17.8042 0.5875 17.4125C0.19583 17.0208 0 16.55 0 16V4C0 3.45 0.19583 2.97917 0.5875 2.5875C0.97917 2.19583 1.45 2 2 2H12V4H2V16H18V9H20V16C20 16.55 19.8042 17.0208 19.4125 17.4125C19.0208 17.8042 18.55 18 18 18ZM4 14H11V11H4V14ZM4 9H11V6H4V9ZM13 14H16V9H13V14ZM16 7V5H14V3H16V1H18V3H20V5H18V7H16Z" fill="currentColor"/>
                </svg>
                <span class="uikit-secondary-button__button-text">LearnPad</span>
            `;
            button.title = 'LearnPad';
            
            // If appending to body, add floating styles
            if (container === document.body) {
                button.style.cssText = `
                    position: fixed;
                    top: 20px;
                    right: 20px;
                    z-index: 9999;
                    box-shadow: 0 2px 8px rgba(0,0,0,0.2);
                `;
            }
            
            container.appendChild(button);
            this.learnpadButton = button;
            
            // Event listener
            button.addEventListener('click', (e) => {
                e.stopPropagation();
                this.togglePopoverMenu();
            });
        }

        /**
         * Find Drawing button in toolbar
         * @returns {HTMLElement|null}
         */
        findDrawingButton() {
            const selectors = [
                '[title*="Draw"]',
                '[aria-label*="Draw"]',
                'button:has(svg[class*="draw"])',
                '.drawing-button',
                '[data-tool="drawing"]'
            ];
            
            for (const selector of selectors) {
                try {
                    const button = document.querySelector(selector);
                    if (button) return button;
                } catch (e) {
                    // Continue
                }
            }
            
            // Fallback: find by text content
            const allButtons = document.querySelectorAll('button');
            for (const btn of allButtons) {
                if (btn.textContent && btn.textContent.toLowerCase().includes('draw')) {
                    return btn;
                }
            }
            
            return null;
        }

        // ==================== Popover Menu ====================

        /**
         * Toggle popover menu
         */
        togglePopoverMenu() {
            if (this.popoverMenu) {
                this.closePopoverMenu();
            } else {
                this.openPopoverMenu();
            }
        }

        /**
         * Open popover menu
         */
        openPopoverMenu() {
            this.closePopoverMenu(); // Close any existing
            
            const menu = document.createElement('div');
            menu.className = C.CSS_CLASSES.POPOVER_MENU;
            
            if (this.menuStep === 'root') {
                menu.innerHTML = this.createRootMenuHTML();
            } else {
                menu.innerHTML = this.createCreateMenuHTML();
            }
            
            this.positionPopoverMenu(menu);
            document.body.appendChild(menu);
            this.popoverMenu = menu;
            
            if (this.learnpadButton) {
                this.learnpadButton.setAttribute('aria-pressed', 'true');
            }
            
            // Animate in
            setTimeout(() => menu.classList.add(C.CSS_CLASSES.POPOVER_MENU_SHOW), C.UI.ANIMATION_DELAY);
            
            this.attachMenuEventListeners();
        }

        /**
         * Create root menu HTML
         * @returns {string}
         */
        createRootMenuHTML() {
            return `
                <button type="button" class="${C.CSS_CLASSES.MENU_ITEM}" data-action="create">
                    <img src="${C.UI.PLUS_ICON_PATH}" alt="plus">
                    <span>${this.labels.createLearnpad}</span>
                </button>
                <button type="button" class="${C.CSS_CLASSES.MENU_ITEM}" data-action="import">
                    <img src="${C.UI.IMPORT_ICON_PATH}" alt="import">
                    <span>${this.labels.importLearnpad}</span>
                </button>
                <button type="button" class="${C.CSS_CLASSES.MENU_ITEM}" data-action="contents">
                    <img src="${C.UI.CONTENTS_ICON_PATH}" alt="contents">
                    <span>${this.labels.tocLearnpad}</span>
                </button>
            `;
        }

        /**
         * Create create submenu HTML
         * @returns {string}
         */
        createCreateMenuHTML() {
            const currentSlide = this.getCurrentSlideNumber();
            
            return `
                <div class="learnpad-create-menu">
                    <button type="button" class="learnpad-create-button" data-page="${currentSlide}">
                        <img src="${C.UI.PLUS_ICON_PATH}" alt="plus" style="filter: invert(27%) sepia(81%) saturate(4832%) hue-rotate(349deg) brightness(98%) contrast(93%);">
                        <span>${this.labels.addSlide} ${currentSlide}</span>
                    </button>
                </div>
            `;
        }

        /**
         * Position popover menu relative to button
         * @param {HTMLElement} menu - Menu element
         */
        positionPopoverMenu(menu) {
            if (!this.learnpadButton) return;
            
            const buttonRect = this.learnpadButton.getBoundingClientRect();
            const menuWidth = C.UI.MENU_WIDTH;
            const gap = C.UI.MENU_GAP;
            
            let leftPos = buttonRect.left;
            
            // Prevent overflow right
            if (leftPos + menuWidth > window.innerWidth) {
                leftPos = window.innerWidth - menuWidth - gap;
            }
            
            // Prevent overflow left
            if (leftPos < gap) {
                leftPos = gap;
            }
            
            // Position below button
            menu.style.position = 'fixed';
            menu.style.left = `${leftPos}px`;
            menu.style.top = `${buttonRect.bottom + gap}px`;
        }

        /**
         * Close popover menu
         */
        closePopoverMenu() {
            if (this.popoverMenu) {
                this.popoverMenu.classList.remove(C.CSS_CLASSES.POPOVER_MENU_SHOW);
                setTimeout(() => {
                    if (this.popoverMenu) {
                        this.popoverMenu.remove();
                        this.popoverMenu = null;
                    }
                }, C.UI.ANIMATION_DURATION);
            }
            
            this.menuStep = 'root';
            
            if (this.learnpadButton) {
                this.learnpadButton.setAttribute('aria-pressed', 'false');
            }
        }

        /**
         * Attach event listeners to menu items
         */
        attachMenuEventListeners() {
            if (!this.popoverMenu) return;
            
            // Root menu items
            const menuItems = this.popoverMenu.querySelectorAll('[data-action]');
            menuItems.forEach(item => {
                item.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const action = item.getAttribute('data-action');
                    
                    switch(action) {
                        case 'create':
                            this.handleCreateAction();
                            break;
                        case 'import':
                            this.handleImportAction();
                            break;
                        case 'contents':
                            this.handleContentsAction();
                            break;
                    }
                });
            });
            
            // Create menu buttons
            const createButtons = this.popoverMenu.querySelectorAll('.learnpad-create-button');
            createButtons.forEach(button => {
                button.addEventListener('click', (e) => {
                    e.stopPropagation();
                    this.handleCreateBoard();
                });
            });
        }

        // ==================== Menu Actions ====================

        /**
         * Handle create action - show modal directly
         */
        handleCreateAction() {
            this.closePopoverMenu();
            this.showAddBoardModalDirect();
        }

        /**
         * Handle create board - enter creation mode
         */
        handleCreateBoard() {
            this.closePopoverMenu();
            this.enterCreationMode();
        }

        /**
         * Handle import action
         */
        handleImportAction() {
            this.closePopoverMenu();
            
            if (!C.FEATURES.ENABLE_IMPORT) {
                this.showNotification(C.MESSAGES.FEATURE_IN_DEVELOPMENT);
                return;
            }
            
            // Open import modal
            if (window.learnpadImport) {
                window.learnpadImport.openImportModal();
            } else {
                console.error('[LearnPad UI] SaveImport manager not initialized');
                console.error('[LearnPad UI] Available globals:', {
                    LearnpadFileIO: !!window.LearnpadFileIO,
                    LearnpadOAuth: !!window.LearnpadOAuth,
                    LearnpadPostMessage: !!window.LearnpadPostMessage,
                    learnpadStorage: !!window.learnpadStorage,
                    LearnpadImportManager: !!window.learnpadImportManager,
                    learnpadSaveImport: !!window.learnpadImport
                });
                this.showNotification('Import feature not available. Check console for details.');
            }
        }

        /**
         * Handle table of contents action
         */
        handleContentsAction() {
            this.closePopoverMenu();
            this.showTableOfContents();
        }

        // ==================== Creation Mode ====================

        /**
         * Enter creation mode
         */
        enterCreationMode() {
            this.isCreationMode = true;
            this.createCreationOverlay();
            this.showNotification(C.MESSAGES.CLICK_TO_PLACE);
        }

        /**
         * Exit creation mode
         */
        exitCreationMode() {
            this.isCreationMode = false;
            
            if (this.creationOverlay) {
                this.creationOverlay.remove();
                this.creationOverlay = null;
            }
        }

        /**
         * Create creation mode overlay
         */
        createCreationOverlay() {
            const container = document.querySelector(C.SELECTORS.PLAYER_VIEW);
            if (!container) return;

            const overlay = document.createElement('div');
            overlay.className = C.CSS_CLASSES.CREATION_OVERLAY;
            overlay.innerHTML = `
                <div class="creation-message">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                        <path d="M12 2L2 7L12 12L22 7L12 2Z" stroke="currentColor" stroke-width="2"/>
                        <path d="M2 17L12 22L22 17" stroke="currentColor" stroke-width="2"/>
                        <path d="M2 12L12 17L22 12" stroke="currentColor" stroke-width="2"/>
                    </svg>
                    <p>${C.MESSAGES.CLICK_TO_PLACE}</p>
                </div>
            `;
            
            container.appendChild(overlay);
            this.creationOverlay = overlay;
            
            overlay.addEventListener('click', (e) => this.handleCreationClick(e));
        }

        /**
         * Handle click in creation mode
         * @param {MouseEvent} e - Click event
         */
        handleCreationClick(e) {
            const container = document.querySelector(C.SELECTORS.PLAYER_VIEW);
            if (!container) return;

            const rect = container.getBoundingClientRect();
            const x = ((e.clientX - rect.left) / rect.width) * 100;
            const y = ((e.clientY - rect.top) / rect.height) * 100;

            this.pendingBoardPosition = { x, y };
            this.showAddBoardModal();
        }

        // ==================== Modals ====================

        /**
         * Show add board modal (direct - no pending position)
         */
        showAddBoardModalDirect() {
            // Set default position
            this.pendingBoardPosition = C.BOARD.DEFAULT_POSITION;
            // Set default board name
            this.defaultBoardName = `Board ${this.storage.getAllBoards().length + 1}`;
            this.showAddBoardModal();
        }

        /**
         * Show add board modal
         */
        showAddBoardModal() {
            if (!this.pendingBoardPosition) {
                this.enterCreationMode();
                return;
            }
            
            // const defaultName = this.defaultBoardName || `Board ${this.storage.getAllBoards().length + 1}`;
            
            const modal = document.createElement('div');
            modal.className = C.CSS_CLASSES.MODAL;
            modal.innerHTML = `
                <div class="learnpad-add-modal-content">
                    <div class="learnpad-add-modal-header">
                        <span class="learnpad-modal-title">${this.labels.createLearnpadTitle}</span>
                        <button class="learnpad-modal-close" aria-label="${this.labels.close}">
                            <img src="${C.UI.CLOSE_ICON_PATH}" alt="close" />
                        </button>
                    </div>
                    <div class="learnpad-add-modal-body">
                        <div class="learnpad-modal-field">
                            <span class="learnpad-float-label">${this.labels.learnpadName}</span>
                            <input 
                                type="text" 
                                class="learnpad-modal-input" 
                                placeholder="${this.labels.learnpadNamePlaceholder}"
                                value=""
                                maxlength="255"
                                autocomplete="off"
                            />
                        </div>
                        <div class="learnpad-modal-error" style="display: none;">${this.labels.errorNameRequired}</div>
                        <div class="learnpad-modal-maxlength" style="display: none;">${this.labels.errorMaxLength}</div>
                    </div>
                    <div class="learnpad-add-modal-footer">
                        <button class="learnpad-modal-btn learnpad-modal-btn-cancel">${this.labels.cancel}</button>
                        <button class="learnpad-modal-btn learnpad-modal-btn-confirm">${this.labels.create}</button>
                    </div>
                </div>
            `;
            
            document.body.appendChild(modal);
            setTimeout(() => modal.classList.add('show'), C.UI.ANIMATION_DELAY);
            
            // Focus and select input
            const input = modal.querySelector('.learnpad-modal-input');
            requestAnimationFrame(() => {
                input.focus();
                input.select();
            });
            
            // Attach handlers
            this.attachModalHandlers(modal, input);
        }

        /**
         * Attach modal event handlers
         * @param {HTMLElement} modal - Modal element
         * @param {HTMLInputElement} input - Input element
         */
        attachModalHandlers(modal, input) {
            const closeBtn = modal.querySelector('.learnpad-modal-close');
            const cancelBtn = modal.querySelector('.learnpad-modal-btn-cancel');
            const confirmBtn = modal.querySelector('.learnpad-modal-btn-confirm');
            const errorDiv = modal.querySelector('.learnpad-modal-error');
            const maxlengthDiv = modal.querySelector('.learnpad-modal-maxlength');
            const field = modal.querySelector('.learnpad-modal-field');
            
            let touched = false;
            let isSaving = false;
            
            // Validation function
            const validate = () => {
                const value = input.value.trim();
                const isEmpty = value.length === 0;
                const isMaxLength = input.value.length >= 255;
                
                // Show error ONLY if touched (blur) and empty
                // เมื่อพิมพ์ตัวหนังสือ (input event) error จะหายทันที
                if (touched && isEmpty) {
                    errorDiv.style.display = 'block';
                    field.classList.add('error');
                } else {
                    errorDiv.style.display = 'none';
                    field.classList.remove('error');
                }
                
                // Show max length warning
                if (isMaxLength) {
                    maxlengthDiv.style.display = 'block';
                } else {
                    maxlengthDiv.style.display = 'none';
                }
                
                // Disable button if empty or saving
                const shouldDisable = isEmpty || isSaving;
                confirmBtn.disabled = shouldDisable;
                
                return !isEmpty;
            };
            
            const closeModal = () => {
                modal.classList.remove('show');
                setTimeout(() => modal.remove(), C.UI.ANIMATION_DURATION);
                this.exitCreationMode();
                this.defaultBoardName = null;
            };
            
            const handleConfirm = async () => {
                touched = true;
                
                if (!validate() || isSaving) {
                    input.focus();
                    return;
                }
                
                const boardName = input.value.trim();
                
                // Set saving state
                isSaving = true;
                confirmBtn.disabled = true;
                confirmBtn.style.cursor = 'not-allowed';
                
                try {
                    await this.handleAddWhiteboard(boardName);
                    // Success - close modal
                    modal.classList.remove('show');
                    setTimeout(() => modal.remove(), C.UI.ANIMATION_DURATION);
                    // Exit creation mode on success
                    this.exitCreationMode();
                    this.pendingBoardPosition = null;
                    this.defaultBoardName = null;
                } catch (error) {
                    console.error('[LearnPad UI] Failed to create board:', error);
                    this.showNotification(this.labels.createFailed);
                    isSaving = false;
                    confirmBtn.disabled = false;
                    confirmBtn.textContent = this.labels.create;
                    confirmBtn.style.cursor = 'pointer';
                    validate();
                    // Exit creation mode on error too (cleanup overlay)
                    this.exitCreationMode();
                    this.pendingBoardPosition = null;
                    this.defaultBoardName = null;
                }
            };
            
            // Event listeners
            closeBtn.addEventListener('click', closeModal);
            cancelBtn.addEventListener('click', closeModal);
            confirmBtn.addEventListener('click', handleConfirm);
            
            // Input validation with max length enforcement
            input.addEventListener('input', () => {
                // Block input if exceeds 255 characters
                if (input.value.length > 255) {
                    input.value = input.value.substring(0, 255);
                }
                validate();
            });
            
            // Prevent pasting text that would exceed max length
            input.addEventListener('paste', (e) => {
                const pasteData = e.clipboardData.getData('text');
                const currentLength = input.value.length;
                const selectionLength = input.selectionEnd - input.selectionStart;
                const availableLength = 255 - (currentLength - selectionLength);
                
                if (pasteData.length > availableLength) {
                    e.preventDefault();
                    // Insert only what fits
                    const textToInsert = pasteData.substring(0, availableLength);
                    const start = input.selectionStart;
                    const end = input.selectionEnd;
                    input.value = input.value.substring(0, start) + textToInsert + input.value.substring(end);
                    input.setSelectionRange(start + textToInsert.length, start + textToInsert.length);
                    validate();
                }
            });
            
            input.addEventListener('blur', () => {
                touched = true;
                validate();
            });
            
            input.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    handleConfirm();
                }
            });
            
            modal.addEventListener('click', (e) => {
                if (e.target === modal) {
                    closeModal();
                }
            });
            
            // Initial validation
            validate();
        }

        /**
         * Handle add whiteboard
         * @param {string} boardName - Board name
         * @returns {Promise<void>}
         */
        async handleAddWhiteboard(boardName) {
            try {
                const pos = this.pendingBoardPosition || C.BOARD.DEFAULT_POSITION;
                
                // Create board (may be async in future)
                await Promise.resolve(
                    this.boardManager.createBoard(pos.x, pos.y, boardName)
                );
                
                this.showNotification(this.labels.boardCreatedSuccess, 'success');
                
            } catch (error) {
                console.error('[LearnPad UI] Failed to create board:', error);
                throw error; // Re-throw for modal handler
            }
        }

        /**
         * Show table of contents modal
         */
        showTableOfContents() {
            // Use TOC Manager if available
            if (this.tocManager) {
                this.tocManager.openTOC();
                return;
            }
            
            // Fallback: Show simple list (if TOC Manager not initialized)
            console.warn('[LearnPad UI] TOC Manager not available, showing simple list');
            const boards = this.storage.getAllBoards();
            
            if (boards.length === 0) {
                this.showNotification(C.MESSAGES.NO_BOARDS);
                return;
            }
            
            alert(`Total boards: ${boards.length}\n\n${boards.map(b => b.whiteboardName).join('\n')}`);
        }

        // ==================== Notifications ====================

        /**
         * Show notification
         * @param {string} message - Notification message
         * @param {string} type - 'success', 'error', 'warning', or 'info'
         * @param {number} [duration] - Duration in ms
         */
        showNotification(message, type = 'info', duration = C.UI.NOTIFICATION_DURATION) {
            // Remove existing notification
            const existing = document.querySelector('.learnpad-notification');
            if (existing) existing.remove();
            
            // Icon config
            const iconConfig = {
                success: { color: '#22C55E', symbol: '✔' },
                error: { color: '#E63946', symbol: '✕' },
                warning: { color: '#FFA940', symbol: '⚠' },
                info: { color: '#3B82F6', symbol: 'ℹ' }
            };
            const config = iconConfig[type] || iconConfig.info;
            
            // Create notification
            const notification = document.createElement('div');
            notification.className = 'learnpad-notification';
            notification.style.cssText = `
                position: fixed;
                top: 5%;
                left: 50%;
                transform: translateX(-50%);
                background: white;
                color: #2E2F38;
                padding: 12px 20px;
                max-width: fit-content;
                border-radius: 8px;
                font-size: 14px;
                font-weight: 500;
                z-index: 2147483647;
                box-shadow: 0 4px 20px rgba(0, 0, 0, 0.15);
                display: flex;
                align-items: center;
                gap: 12px;
                animation: learnpad-notification-in 0.3s ease-out;
            `;
            
            // Icon
            const icon = document.createElement('div');
            icon.style.cssText = `
                width: 24px;
                height: 24px;
                border-radius: 50%;
                background: ${config.color};
                color: white;
                display: flex;
                align-items: center;
                justify-content: center;
                font-size: 16px;
                font-weight: bold;
                flex-shrink: 0;
            `;
            icon.textContent = config.symbol;
            
            // Message
            const messageText = document.createElement('span');
            messageText.textContent = message;
            messageText.style.flex = '1';
            
            notification.appendChild(icon);
            notification.appendChild(messageText);
            
            // Add styles
            if (!document.querySelector('#learnpad-notification-styles')) {
                const style = document.createElement('style');
                style.id = 'learnpad-notification-styles';
                style.textContent = `
                    @keyframes learnpad-notification-in {
                        from { opacity: 0; transform: translateX(-50%) translateY(-10px); }
                        to { opacity: 1; transform: translateX(-50%) translateY(0); }
                    }
                    @keyframes learnpad-notification-out {
                        from { opacity: 1; transform: translateX(-50%) translateY(0); }
                        to { opacity: 0; transform: translateX(-50%) translateY(-10px); }
                    }
                `;
                document.head.appendChild(style);
            }
            
            document.body.appendChild(notification);
            
            setTimeout(() => {
                notification.style.animation = 'learnpad-notification-out 0.3s ease-out';
                setTimeout(() => notification.remove(), 300);
            }, duration);
        }

        // ==================== Utilities ====================

        /**
         * Get current slide number
         * @returns {number}
         */
        getCurrentSlideNumber() {
            // Try to get from boardManager's current page
            const currentPage = this.boardManager.getCurrentPage();
            if (currentPage) {
                return C.UTILS.parseSlideNumber(currentPage);
            }
            
            // Fallback to 1
            return 1;
        }

        // ==================== Event Listeners ====================

        /**
         * Attach global event listeners
         */
        attachGlobalEventListeners() {
            // Close menu when clicking outside
            document.addEventListener('click', (e) => {
                if (this.popoverMenu && 
                    !this.popoverMenu.contains(e.target) && 
                    e.target !== this.learnpadButton) {
                    this.closePopoverMenu();
                }
            });
            
            // Keyboard: Escape
            if (C.FEATURES.ENABLE_KEYBOARD_SHORTCUTS) {
                document.addEventListener('keydown', (e) => {
                    if (e.key === 'Escape') {
                        if (this.isCreationMode) {
                            this.exitCreationMode();
                        } else if (this.popoverMenu) {
                            this.closePopoverMenu();
                        }
                    }
                });
            }
        }

        // ==================== Cleanup ====================

        /**
         * Destroy UI manager
         */
        destroy() {
            if (this.learnpadButton) {
                this.learnpadButton.remove();
            }
            
            if (this.popoverMenu) {
                this.popoverMenu.remove();
            }
            
            if (this.creationOverlay) {
                this.creationOverlay.remove();
            }
}
    }

    // Export to global
    window.LearnpadUIManager = LearnpadUIManager;
})(window);
