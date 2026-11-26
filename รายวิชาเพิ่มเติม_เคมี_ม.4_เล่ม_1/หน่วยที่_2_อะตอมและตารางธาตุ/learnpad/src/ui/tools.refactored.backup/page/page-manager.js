/**
 * LearnPad Page Management Mixin
 * 
 * Extracted from whiteboard.js - All page-related operations
 * 
 * Features:
 * - Add new pages (with copyright registration)
 * - Delete pages (with copyright inactivation and image cleanup)
 * - Switch pages (with complaint status checking)
 * - Render page list dropdown (with drag-to-reorder)
 * - Update header UI (page name, LearnPad ID badge, board name)
 * - Reset opacity and stroke to defaults when adding/switching pages
 * - Support 2 languages (Thai/English)
 * - Support all browsers/devices (mouse + touch events)
 * 
 * Following copilot-instructions.md:
 * - Vanilla JavaScript only
 * - No external dependencies
 * - Browser compatibility (Chrome, Firefox, Edge, Safari, Huawei Browser)
 * - Device support (Desktop, iPad, Android tablets, Huawei tablets)
 */

(function(window) {
    'use strict';

    const C = window.LearnpadConstants;
    if (!C) {
        console.error('[LearnPad Page Manager] Constants not loaded!');
        return;
    }

    /**
     * Page Management Mixin
     * To be mixed into LearnpadWhiteboardManager
     */
    const LearnpadPageManagerMixin = {
        // ==================== Page Helper Methods ====================

        /**
         * Get current page name
         * @returns {string} Page name or 'Untitled'
         */
        getCurrentPageName() {
            if (!this.activeBoard || !this.activeBoard.currentPageId) {
                return 'Untitled';
            }
            const currentPage = this.activeBoard.pages[this.activeBoard.currentPageId];
            return currentPage?.name || 'Untitled';
        },

        /**
         * Get total page count
         * @returns {number} Number of pages
         */
        getPageCount() {
            if (!this.activeBoard) return 0;
            return this.activeBoard.pageOrder?.length || 0;
        },

        // ==================== Page Selection & Navigation ====================

        /**
         * Switch to a different page
         * CRITICAL: Includes complaint status check, UI cleanup, and defaults reset
         * @param {string} pageId - Page ID to switch to
         */
        selectPage(pageId) {
            if (!this.activeBoard || !pageId) return;
            
            // Debug: Log shapes before switching
            const boardBeforeSwitch = this.storage.getBoardById(this.activeBoard.boardId);
            const shapesBeforeSwitch = Object.entries(boardBeforeSwitch?.pages || {}).map(([pid, page]) => ({
                pageId: pid,
                shapesCount: page.shapes?.length || 0,
                firstShape: page.shapes?.[0] || null
            }));

            // Switch page in storage
            this.storage.selectPage(this.activeBoard.boardId, pageId);
            
            // Update activeBoard reference from storage
            // This ensures this.activeBoard always reflects latest data from storage
            this.activeBoard = this.storage.getBoardById(this.activeBoard.boardId);
            
            // Debug log AFTER switching
            const shapesAfterSwitch = Object.entries(this.activeBoard.pages || {}).map(([pid, page]) => ({
                pageId: pid,
                shapesCount: page.shapes?.length || 0,
                firstShape: page.shapes?.[0] || null
            }));

            // Check current page shapes specifically
            const currentPage = this.activeBoard.pages[this.activeBoard.currentPageId];

            // Cleanup UI elements when switching page
            // Deselect text/link (removes blue border)
            this.deselectText();
            // Hide resize handles and context menu (same as text edit fix)
            this.hideResizeHandles();
            this.hideContextMenu();
            // Clear video iframes (will re-render from new page shapes)
            this.clearVideoOverlays();
            
            // Close stroke dropdown if open
            if (this.strokeDropdownOpen) {
                const existingDropdown = document.querySelector('.learnpad-stroke-dropdown');
                if (existingDropdown) {
                    existingDropdown.remove();
                }
                this.strokeDropdownOpen = false;
            }
            
            // Reset stroke to default when switching page
            this.lineWidth = C.WHITEBOARD.DEFAULT_LINE_WIDTH;
            
            // Reset opacity to default when switching page
            this.alpha = C.WHITEBOARD.DEFAULT_ALPHA;
            
            // Update header UI
            this.updateHeaderUI();
            
            // Update toolbar to reflect default stroke value
            this.updateToolbarStrokeDisplay();
            
            // Update toolbar to reflect default opacity value
            this.updateToolbarOpacityDisplay();
            
            // Clear canvas display (visual only, don't delete shapes)
            this.clearCanvasDisplay();
            
            // Reload canvas data (redraw shapes + render video iframes)
            this.loadCanvasData();
            
            // Check complaint status for new page
            this.checkComplaintStatus();
            
            // Reset undo/redo history for new page
            this.updateUndoRedoButtons();
        },

        /**
         * Reorder pages by drag-and-drop
         * @param {number} fromIndex - Source index
         * @param {number} toIndex - Target index
         */
        reorderPages(fromIndex, toIndex) {
            if (!this.activeBoard) return;
            
            this.storage.reorderPages(this.activeBoard.boardId, fromIndex, toIndex);
            
            // Update active board reference
            this.activeBoard = this.storage.getBoardById(this.activeBoard.boardId);
            
            // Update header UI
            this.updateHeaderUI();
            
            // Re-render page list if dropdown is open
            if (this._pageDropdownState?.isOpen && this._pageDropdownMenu) {
                this.renderPageList(this._pageDropdownMenu);
            }
        },

        // ==================== Add Page ====================

        /**
         * Show modal to add new page
         * Includes name input with validation and max length enforcement
         */
        showAddPageModal() {
            if (!this.activeBoard) return;
            
            // Create modal overlay
            const modalOverlay = document.createElement('div');
            modalOverlay.className = 'learnpad-modal-overlay';
            modalOverlay.style.cssText = `
                position: fixed;
                top: 0;
                left: 0;
                width: 100%;
                height: 100%;
                background: rgba(0, 0, 0, 0.5);
                display: flex;
                align-items: center;
                justify-content: center;
                z-index: 1000000;
            `;
            
            // Create modal content
            const modal = document.createElement('div');
            modal.className = 'learnpad-add-page-modal';
            modal.style.cssText = `
                background: white;
                border-radius: 12px;
                padding: 24px;
                width: 360px;
                max-width: 90%;
                box-shadow: 0 4px 20px rgba(0, 0, 0, 0.15);
            `;
            
            // Modal title
            const title = document.createElement('h3');
            title.textContent = this.labels.addPageTitle;
            title.style.cssText = `
                margin: 0 0 16px 0;
                font-size: 18px;
                font-weight: 600;
                color: #2E2F38;
            `;
            modal.appendChild(title);
            
            // Input label
            const label = document.createElement('label');
            label.textContent = this.labels.nameLabel;
            label.style.cssText = `
                display: block;
                margin-bottom: 8px;
                font-size: 14px;
                color: #5C5E70;
            `;
            modal.appendChild(label);
            
            // Input field
            const input = document.createElement('input');
            input.type = 'text';
            input.placeholder = this.labels.namePlaceholder;
            input.maxLength = 255; // Set max length attribute
            input.style.cssText = `
                width: 100%;
                padding: 10px 12px;
                border: 1px solid #E5E7EB;
                border-radius: 8px;
                font-size: 14px;
                box-sizing: border-box;
                margin-bottom: 4px;
            `;
            // No default value - user must type name
            modal.appendChild(input);
            
            // Error message div (for required validation)
            const errorDiv = document.createElement('div');
            errorDiv.style.cssText = `
                display: none;
                color: #ef4444;
                font-size: 12px;
                margin-bottom: 4px;
            `;
            errorDiv.textContent = this.labels.errorNameRequired;
            modal.appendChild(errorDiv);
            
            // Max length warning div
            const maxlengthDiv = document.createElement('div');
            maxlengthDiv.style.cssText = `
                display: none;
                color: #ef4444;
                font-size: 12px;
                margin-bottom: 16px;
            `;
            maxlengthDiv.textContent = this.labels.errorMaxLength;
            modal.appendChild(maxlengthDiv);
            
            // Spacer (only visible when no messages)
            const spacer = document.createElement('div');
            spacer.style.cssText = `margin-bottom: 16px;`;
            modal.appendChild(spacer);
            
            // Button container
            const btnContainer = document.createElement('div');
            btnContainer.style.cssText = `
                display: flex;
                gap: 12px;
                justify-content: flex-end;
            `;
            
            // Cancel button
            const cancelBtn = document.createElement('button');
            cancelBtn.textContent = this.labels.cancel;
            cancelBtn.style.cssText = `
                padding: 8px 24px;
                border: 1px solid #E5E7EB;
                border-radius: 6px;
                background: white;
                color: #5C5E70;
                cursor: pointer;
                font-size: 14px;
            `;
            cancelBtn.addEventListener('click', () => {
                modalOverlay.remove();
            });
            btnContainer.appendChild(cancelBtn);
            
            // Confirm button
            const confirmBtn = document.createElement('button');
            confirmBtn.textContent = this.labels.add;
            confirmBtn.disabled = true; // Start disabled
            confirmBtn.style.cssText = `
                padding: 8px 24px;
                border: none;
                border-radius: 6px;
                background: #E5E7EB;
                color: #9CA3AF;
                cursor: not-allowed;
                font-size: 14px;
                font-weight: 500;
                opacity: 0.6;
            `;
            
            // Function to update button state
            let touched = false;
            
            const updateButtonState = () => {
                const value = input.value.trim();
                const hasValue = value.length > 0;
                const isMaxLength = input.value.length >= 255;
                
                // Show error only if touched and empty
                if (touched && !hasValue) {
                    errorDiv.style.display = 'block';
                    spacer.style.display = 'none';
                    input.style.borderColor = '#ef4444';
                } else {
                    errorDiv.style.display = 'none';
                    input.style.borderColor = '#E5E7EB';
                }
                
                // Show max length warning
                if (isMaxLength) {
                    maxlengthDiv.style.display = 'block';
                    spacer.style.display = 'none';
                    touched = true;
                    updateButtonState();
                } else {
                    maxlengthDiv.style.display = 'none';
                }
                
                // Show spacer only when no messages
                if (!errorDiv.style.display || errorDiv.style.display === 'none') {
                    if (!maxlengthDiv.style.display || maxlengthDiv.style.display === 'none') {
                        spacer.style.display = 'block';
                    }
                }
                
                // Update button
                confirmBtn.disabled = !hasValue;
                
                if (hasValue) {
                    confirmBtn.style.background = '#E63946';
                    confirmBtn.style.color = 'white';
                    confirmBtn.style.cursor = 'pointer';
                    confirmBtn.style.opacity = '1';
                } else {
                    confirmBtn.style.background = '#E5E7EB';
                    confirmBtn.style.color = '#9CA3AF';
                    confirmBtn.style.cursor = 'not-allowed';
                    confirmBtn.style.opacity = '0.6';
                }
            };
            
            // Listen to input changes with max length enforcement
            input.addEventListener('input', () => {
                // Block input if exceeds 255 characters
                if (input.value.length > 255) {
                    input.value = input.value.substring(0, 255);
                }
                updateButtonState();
            });
            
            // Handle blur event
            input.addEventListener('blur', () => {
                touched = true;
                updateButtonState();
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
                    updateButtonState();
                }
            });
            
            confirmBtn.addEventListener('click', () => {
                const pageName = input.value.trim();
                if (pageName) {
                    this.addPage(pageName);
                    modalOverlay.remove();
                }
            });
            btnContainer.appendChild(confirmBtn);
            
            modal.appendChild(btnContainer);
            
            // Handle Enter key
            input.addEventListener('keydown', (e) => {
                if (e.key === 'Enter' && !confirmBtn.disabled) {
                    confirmBtn.click();
                } else if (e.key === 'Escape') {
                    cancelBtn.click();
                }
            });
            
            modalOverlay.appendChild(modal);
            document.body.appendChild(modalOverlay);
            
            // Close on overlay click
            modalOverlay.addEventListener('click', (e) => {
                if (e.target === modalOverlay) {
                    modalOverlay.remove();
                }
            });
            
            // Focus input
            setTimeout(() => input.focus(), 0);
        },

        /**
         * Add new page to current board
         * CRITICAL: Includes copyright registration, UI cleanup, and defaults reset
         * @param {string} pageName - Name of the new page
         */
        async addPage(pageName) {
            if (!this.activeBoard) return;
            
            // Add page in storage
            const newPageId = this.storage.addPage(this.activeBoard.boardId, pageName);
            
            if (newPageId) {
                // Update activeBoard reference from storage
                // This ensures this.activeBoard always reflects latest data from storage
                this.activeBoard = this.storage.getBoardById(this.activeBoard.boardId);
                
                // Register copyright for new page
                await this.registerPageCopyright(this.activeBoard.boardId, newPageId, pageName);
                
                // Cleanup UI elements when adding new page
                // Deselect text/link (removes blue border)
                this.deselectText();
                // Hide resize handles and context menu
                this.hideResizeHandles();
                this.hideContextMenu();
                // Clear video iframes (new page has no videos yet)
                this.clearVideoOverlays();
                
                // Close stroke dropdown if open
                if (this.strokeDropdownOpen) {
                    const existingDropdown = document.querySelector('.learnpad-stroke-dropdown');
                    if (existingDropdown) {
                        existingDropdown.remove();
                    }
                    this.strokeDropdownOpen = false;
                }
                
                // Reset stroke to default when adding new page
                this.lineWidth = C.WHITEBOARD.DEFAULT_LINE_WIDTH;
                
                // Reset opacity to default when adding new page
                this.alpha = C.WHITEBOARD.DEFAULT_ALPHA;
                
                // Update header UI
                this.updateHeaderUI();
                
                // Update toolbar to reflect default stroke value
                this.updateToolbarStrokeDisplay();
                
                // Update toolbar to reflect default opacity value
                this.updateToolbarOpacityDisplay();
                
                // Clear canvas display (visual only)
                this.clearCanvasDisplay();
                
                // Reset undo/redo
                this.updateUndoRedoButtons();
            }
        },

        /**
         * Register copyright for newly added page
         * @param {string} boardId - Board ID
         * @param {string} pageId - Page ID
         * @param {string} pageName - Page name
         * @returns {Promise<void>}
         */
        async registerPageCopyright(boardId, pageId, pageName) {
            const auth = window.LearnpadAuth;
            const disclaimerService = window.LearnpadDisclaimer;

            if (!auth || !disclaimerService) return;

            const config = auth.getDisclaimerConfig();
            const userId = auth.getUserId();

            if (!config.consentType || !config.clientId || !config.bookName || !userId) {
                return;
            }

            try {
                const response = await disclaimerService.registerCopyrightRiskMedia({
                    consentType: config.consentType,
                    clientId: config.clientId,
                    userId: userId,
                    bookName: config.bookName,
                    mediaName: pageName,
                    mediaRefCode: pageId,
                    originalRefCode: null
                });

                if (response.Result?.status === 0 && response.Data?.copyrightRefCode) {
                    // Update page's originalRefCode
                    const board = this.storage.getBoardById(boardId);
                    if (board?.pages?.[pageId]) {
                        board.pages[pageId].originalRefCode = response.Data.copyrightRefCode;
                        this.storage.saveToLocalStorage();
                        
                        // Update activeBoard reference
                        this.activeBoard = board;
                        
                        // Update header to show new LearnPad ID
                        this.updateHeaderUI();

                        console.warn('[LearnPad Page Manager] Page copyright registered:', {
                            pageId: pageId,
                            originalRefCode: response.Data.copyrightRefCode
                        });
                    }
                } else {
                    console.warn('[LearnPad Page Manager] Page copyright registration failed:', response);
                }
            } catch (error) {
                console.error('[LearnPad Page Manager] Failed to register page copyright:', error);
            }
        },

        // ==================== Delete Page ====================

        /**
         * Show confirmation modal to delete current page
         * Prevents deletion of last page
         */
        showDeletePageModal() {
            if (!this.activeBoard || this.getPageCount() <= 1) {
                console.warn('[LearnPad Page Manager] Cannot delete last page');
                return;
            }
            
            const currentPageId = this.activeBoard.currentPageId;
            const currentPage = this.activeBoard.pages[currentPageId];
            const pageName = currentPage?.name || 'Untitled';
            
            // Create modal overlay
            const modalOverlay = document.createElement('div');
            modalOverlay.className = 'learnpad-modal-overlay';
            modalOverlay.style.cssText = `
                position: fixed;
                top: 0;
                left: 0;
                width: 100%;
                height: 100%;
                background: rgba(0, 0, 0, 0.5);
                display: flex;
                align-items: center;
                justify-content: center;
                z-index: 1000000;
            `;
            
            // Create modal content
            const modal = document.createElement('div');
            modal.className = 'learnpad-delete-page-modal';
            modal.style.cssText = `
                background: white;
                border-radius: 12px;
                padding: 24px;
                width: 360px;
                max-width: 90%;
                box-shadow: 0 4px 20px rgba(0, 0, 0, 0.15);
                text-align: center;
            `;
            
            // Alert icon
            const alertIcon = document.createElement('div');
            alertIcon.innerHTML = `
                <svg width="80" height="80" viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <circle cx="40" cy="40" r="40" fill="#FEE2E2"/>
                    <path d="M40 25V45" stroke="#E63946" stroke-width="4" stroke-linecap="round"/>
                    <circle cx="40" cy="55" r="3" fill="#E63946"/>
                </svg>
            `;
            alertIcon.style.marginBottom = '16px';
            modal.appendChild(alertIcon);
            
            // Confirmation message
            const message = document.createElement('p');
            message.innerHTML = this.labels.confirmDeletePage.replace('{pageName}', pageName);
            message.style.cssText = `
                font-size: 16px;
                color: #2E2F38;
                margin: 0 0 20px 0;
            `;
            modal.appendChild(message);
            
            // Button container
            const btnContainer = document.createElement('div');
            btnContainer.style.cssText = `
                display: flex;
                gap: 12px;
                justify-content: center;
            `;
            
            // Cancel button
            const cancelBtn = document.createElement('button');
            cancelBtn.textContent = this.labels.cancel;
            cancelBtn.style.cssText = `
                padding: 8px 34px;
                border: 1px solid #E5E7EB;
                border-radius: 6px;
                background: white;
                color: #5C5E70;
                cursor: pointer;
                font-size: 14px;
            `;
            cancelBtn.addEventListener('click', () => {
                modalOverlay.remove();
            });
            btnContainer.appendChild(cancelBtn);
            
            // Confirm button
            const confirmBtn = document.createElement('button');
            confirmBtn.textContent = this.labels.delete;
            confirmBtn.style.cssText = `
                padding: 8px 34px;
                border: none;
                border-radius: 6px;
                background: #E63946;
                color: white;
                cursor: pointer;
                font-size: 14px;
                font-weight: 500;
            `;
            confirmBtn.addEventListener('click', async () => {
                await this.deletePage(currentPageId);
                modalOverlay.remove();
            });
            btnContainer.appendChild(confirmBtn);
            
            modal.appendChild(btnContainer);
            modalOverlay.appendChild(modal);
            document.body.appendChild(modalOverlay);
            
            // Close on overlay click
            modalOverlay.addEventListener('click', (e) => {
                if (e.target === modalOverlay) {
                    modalOverlay.remove();
                }
            });
        },

        /**
         * Delete page from current board
         * CRITICAL: Includes copyright inactivation and image cleanup
         * @param {string} pageId - Page ID to delete
         */
        async deletePage(pageId) {
            if (!this.activeBoard || this.getPageCount() <= 1) {
                console.warn('[LearnPad Page Manager] Cannot delete last page');
                return;
            }
            
            // Get originalRefCode before deleting
            const page = this.activeBoard.pages[pageId];
            const originalRefCode = page?.originalRefCode;
            
            // Delete page in storage (with image cleanup)
            const success = await this.storage.deletePage(this.activeBoard.boardId, pageId);
            
            if (success) {
                // Inactive copyright if page had originalRefCode
                if (originalRefCode) {
                    await this.inactivePageCopyright([originalRefCode]);
                }
                
                // Update active board reference
                this.activeBoard = this.storage.getBoardById(this.activeBoard.boardId);
                
                // Update header UI
                this.updateHeaderUI();
                
                // Use clearCanvasDisplay() not clearCanvas()
                // clearCanvas() deletes shapes, clearCanvasDisplay() only clears visual
                this.clearCanvasDisplay();
                this.loadCanvasData();
                
                // Reset undo/redo
                this.updateUndoRedoButtons();
            }
        },

        /**
         * Inactive copyright for deleted pages
         * @param {Array<string>} copyrightRefCodes - Array of originalRefCode to inactive
         * @returns {Promise<void>}
         */
        async inactivePageCopyright(copyrightRefCodes) {
            const auth = window.LearnpadAuth;
            const disclaimerService = window.LearnpadDisclaimer;

            if (!auth || !disclaimerService) return;
            if (!copyrightRefCodes || copyrightRefCodes.length === 0) return;

            const userId = auth.getUserId();
            if (!userId) return;

            try {
                const response = await disclaimerService.bulkInactiveCopyright({
                    userId: userId,
                    copyrightRefCode: copyrightRefCodes
                });

                if (response.Result?.status === 0) {
                    console.warn('[LearnPad Page Manager] Copyright inactivated:', copyrightRefCodes);
                } else {
                    console.warn('[LearnPad Page Manager] Copyright inactivation failed:', response);
                }
            } catch (error) {
                console.error('[LearnPad Page Manager] Failed to inactive copyright:', error);
            }
        },

        // ==================== Page List UI ====================

        /**
         * Render page list dropdown with drag-to-reorder support
         * @param {HTMLElement} dropdownMenu - Dropdown menu container
         */
        renderPageList(dropdownMenu) {
            if (!this.activeBoard) return;
            
            dropdownMenu.innerHTML = '';
            
            const pageOrder = this.activeBoard.pageOrder || [];
            pageOrder.forEach((pageId, index) => {
                const page = this.activeBoard.pages[pageId];
                if (!page) return;
                
                const pageItem = document.createElement('button');
                pageItem.type = 'button';
                pageItem.className = 'learnpad-wb-page-item';
                pageItem.setAttribute('data-page-id', pageId);
                pageItem.setAttribute('data-page-index', index);
                pageItem.title = page.name || `Page ${index + 1}`; // Tooltip for long names
                
                // Check if current page
                const isActive = this.activeBoard.currentPageId === pageId;
                if (isActive) {
                    pageItem.classList.add('active');
                }
                
                // Drag handle icon
                const dragHandle = document.createElement('span');
                dragHandle.className = 'learnpad-wb-page-drag-handle';
                dragHandle.textContent = '☰';
                pageItem.appendChild(dragHandle);
                
                // Page name
                const pageName = document.createElement('span');
                pageName.className = 'learnpad-wb-page-item-name';
                pageName.textContent = page.name || `Page ${index + 1}`;
                pageItem.appendChild(pageName);
                
                // Click to select page
                pageItem.addEventListener('click', () => {
                    this.selectPage(pageId);
                    // Close dropdown and reset arrow
                    if (this._pageDropdownMenu) {
                        this._pageDropdownMenu.style.display = 'none';
                    }
                    if (this._pageDropdownArrow) {
                        this._pageDropdownArrow.style.transform = 'rotate(0deg)';
                    }
                    if (this._pageDropdownState) {
                        this._pageDropdownState.isOpen = false;
                    }
                });
                
                // Drag-to-reorder functionality
                this.attachPageDragHandlers(pageItem, pageId, index);
                
                dropdownMenu.appendChild(pageItem);
            });
        },

        /**
         * Attach drag-and-drop event handlers to page list item
         * Supports both mouse (desktop) and touch (mobile/tablet) events
         * @param {HTMLElement} pageItem - Page list item element
         * @param {string} pageId - Page ID
         * @param {number} index - Page index
         */
        attachPageDragHandlers(pageItem, pageId, index) {
            pageItem.draggable = true;
            
            // ==================== Mouse Events (Desktop) ====================
            
            // Store drag state on the element itself to avoid closure issues
            pageItem.addEventListener('dragstart', (e) => {
                const fromIndex = parseInt(pageItem.getAttribute('data-page-index'), 10);
                pageItem.style.opacity = '0.5';
                pageItem.classList.add('dragging');
                
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/plain', pageId);
                e.dataTransfer.setData('application/x-page-index', fromIndex.toString());
            });
            
            pageItem.addEventListener('dragenter', (e) => {
                e.preventDefault();
                if (pageItem.classList.contains('dragging')) return;
                pageItem.classList.add('drag-over');
            });
            
            pageItem.addEventListener('dragover', (e) => {
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
                
                if (pageItem.classList.contains('dragging')) return;
                
                const rect = pageItem.getBoundingClientRect();
                const midY = rect.top + rect.height / 2;
                
                if (e.clientY < midY) {
                    pageItem.style.borderTop = '2px solid #1890ff';
                    pageItem.style.borderBottom = '';
                } else {
                    pageItem.style.borderTop = '';
                    pageItem.style.borderBottom = '2px solid #1890ff';
                }
            });
            
            pageItem.addEventListener('dragleave', (e) => {
                // Only clear if we're actually leaving this element
                const rect = pageItem.getBoundingClientRect();
                if (
                    e.clientX < rect.left ||
                    e.clientX >= rect.right ||
                    e.clientY < rect.top ||
                    e.clientY >= rect.bottom
                ) {
                    pageItem.classList.remove('drag-over');
                    pageItem.style.borderTop = '';
                    pageItem.style.borderBottom = '';
                }
            });
            
            pageItem.addEventListener('drop', (e) => {
                e.preventDefault();
                e.stopPropagation();
                
                pageItem.classList.remove('drag-over');
                pageItem.style.borderTop = '';
                pageItem.style.borderBottom = '';
                
                // Get indices from data transfer and current element
                const draggedPageId = e.dataTransfer.getData('text/plain');
                const fromIndexStr = e.dataTransfer.getData('application/x-page-index');
                const fromIndex = parseInt(fromIndexStr, 10);
                const toIndex = parseInt(pageItem.getAttribute('data-page-index'), 10);
                
                if (draggedPageId && draggedPageId !== pageId && !isNaN(fromIndex) && !isNaN(toIndex)) {
                    this.reorderPages(fromIndex, toIndex);
                }
            });
            
            pageItem.addEventListener('dragend', (e) => {
                pageItem.style.opacity = '1';
                pageItem.classList.remove('dragging');
                pageItem.classList.remove('drag-over');
                pageItem.style.borderTop = '';
                pageItem.style.borderBottom = '';
            });
            
            // ==================== Touch Events (Mobile/Tablet) ====================
            // Support iPad, Android tablets, Huawei tablets
            
            let touchStartY = 0;
            let touchStartIndex = 0;
            let isDragging = false;
            let draggedElement = null;
            
            const dragHandle = pageItem.querySelector('.learnpad-wb-page-drag-handle');
            
            if (dragHandle) {
                dragHandle.addEventListener('touchstart', (e) => {
                    e.stopPropagation(); // Prevent page selection
                    
                    touchStartY = e.touches[0].clientY;
                    touchStartIndex = parseInt(pageItem.getAttribute('data-page-index'), 10);
                    isDragging = true;
                    
                    // Visual feedback
                    pageItem.style.opacity = '0.5';
                    pageItem.classList.add('dragging');
                    draggedElement = pageItem;
                });
                
                dragHandle.addEventListener('touchmove', (e) => {
                    if (!isDragging || !draggedElement) return;
                    
                    e.preventDefault(); // Prevent scrolling
                    
                    const touchY = e.touches[0].clientY;
                    const dropdownMenu = pageItem.parentElement;
                    if (!dropdownMenu) return;
                    
                    const pageItems = Array.from(dropdownMenu.querySelectorAll('.learnpad-wb-page-item'));
                    
                    // Find hover target
                    for (let i = 0; i < pageItems.length; i++) {
                        const item = pageItems[i];
                        if (item === draggedElement) continue;
                        
                        const rect = item.getBoundingClientRect();
                        
                        if (touchY >= rect.top && touchY <= rect.bottom) {
                            // Clear all borders
                            pageItems.forEach(p => {
                                p.style.borderTop = '';
                                p.style.borderBottom = '';
                            });
                            
                            // Show drop indicator
                            const midY = rect.top + rect.height / 2;
                            if (touchY < midY) {
                                item.style.borderTop = '2px solid #1890ff';
                            } else {
                                item.style.borderBottom = '2px solid #1890ff';
                            }
                            break;
                        }
                    }
                });
                
                dragHandle.addEventListener('touchend', (e) => {
                    if (!isDragging || !draggedElement) return;
                    
                    e.preventDefault();
                    e.stopPropagation();
                    
                    const touchY = e.changedTouches[0].clientY;
                    const dropdownMenu = draggedElement.parentElement;
                    
                    if (dropdownMenu) {
                        const pageItems = Array.from(dropdownMenu.querySelectorAll('.learnpad-wb-page-item'));
                        
                        // Find target position
                        let targetIndex = -1;
                        for (let i = 0; i < pageItems.length; i++) {
                            const item = pageItems[i];
                            if (item === draggedElement) continue;
                            
                            const rect = item.getBoundingClientRect();
                            
                            if (touchY >= rect.top && touchY <= rect.bottom) {
                                targetIndex = parseInt(item.getAttribute('data-page-index'), 10);
                                
                                // Adjust for drop below
                                const midY = rect.top + rect.height / 2;
                                if (touchY >= midY && targetIndex >= touchStartIndex) {
                                    targetIndex++;
                                }
                                break;
                            }
                        }
                        
                        // Perform reorder
                        if (targetIndex !== -1 && targetIndex !== touchStartIndex) {
                            this.reorderPages(touchStartIndex, targetIndex);
                        }
                        
                        // Clear borders
                        pageItems.forEach(p => {
                            p.style.borderTop = '';
                            p.style.borderBottom = '';
                        });
                    }
                    
                    // Reset state
                    if (draggedElement) {
                        draggedElement.style.opacity = '1';
                        draggedElement.classList.remove('dragging');
                    }
                    
                    isDragging = false;
                    draggedElement = null;
                });
                
                dragHandle.addEventListener('touchcancel', () => {
                    if (draggedElement) {
                        draggedElement.style.opacity = '1';
                        draggedElement.classList.remove('dragging');
                        
                        const dropdownMenu = draggedElement.parentElement;
                        if (dropdownMenu) {
                            const pageItems = Array.from(dropdownMenu.querySelectorAll('.learnpad-wb-page-item'));
                            pageItems.forEach(p => {
                                p.style.borderTop = '';
                                p.style.borderBottom = '';
                            });
                        }
                    }
                    
                    isDragging = false;
                    draggedElement = null;
                });
            }
        },

        // ==================== Header Creation ====================

        /**
         * Create header with page dropdown, board name, and action buttons
         * @returns {HTMLElement} Header element
         */
        createHeader() {
            const header = document.createElement('div');
            header.className = 'learnpad-wb-header draggable-handle';
            
            // Left side: Page dropdown + Board name
            const leftSide = document.createElement('div');
            leftSide.className = 'learnpad-wb-header-left';
            
            // Page dropdown container
            const dropdownContainer = document.createElement('div');
            dropdownContainer.className = 'learnpad-wb-dropdown-container';
            
            // Dropdown button (shows current page)
            const dropdownBtn = document.createElement('button');
            dropdownBtn.type = 'button';
            dropdownBtn.className = 'learnpad-wb-dropdown-btn cancel-drag';
            
            // Board icon
            const boardIcon = document.createElement('img');
            boardIcon.src = './learnpad/images/assets-board-red.svg';
            boardIcon.alt = 'board';
            boardIcon.width = 16;
            boardIcon.height = 16;
            boardIcon.style.flexShrink = '0';
            dropdownBtn.appendChild(boardIcon);
            
            // Current page name
            const currentPageName = document.createElement('span');
            currentPageName.className = 'learnpad-wb-current-page-name';
            currentPageName.textContent = this.getCurrentPageName();
            currentPageName.title = this.getCurrentPageName(); // Tooltip
            dropdownBtn.appendChild(currentPageName);
            
            // Dropdown arrow
            const arrow = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
            arrow.setAttribute('width', '20');
            arrow.setAttribute('height', '20');
            arrow.setAttribute('viewBox', '0 0 24 24');
            arrow.setAttribute('fill', 'none');
            arrow.style.flexShrink = '0';
            arrow.style.transition = 'transform 0.2s';
            const arrowPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            arrowPath.setAttribute('d', 'M7 10L12 15L17 10');
            arrowPath.setAttribute('stroke', '#E63946');
            arrowPath.setAttribute('stroke-width', '2');
            arrowPath.setAttribute('stroke-linecap', 'round');
            arrowPath.setAttribute('stroke-linejoin', 'round');
            arrow.appendChild(arrowPath);
            dropdownBtn.appendChild(arrow);
            
            // Dropdown menu (hidden by default)
            const dropdownMenu = document.createElement('div');
            dropdownMenu.className = 'learnpad-wb-dropdown-menu';
            dropdownMenu.style.display = 'none';
            
            // Store references for page selection to close dropdown
            let isDropdownOpen = false;
            this._pageDropdownArrow = arrow;
            this._pageDropdownMenu = dropdownMenu;
            this._pageDropdownState = { isOpen: false };
            
            // Toggle dropdown
            dropdownBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                isDropdownOpen = !isDropdownOpen;
                this._pageDropdownState.isOpen = isDropdownOpen;
                dropdownMenu.style.display = isDropdownOpen ? 'block' : 'none';
                arrow.style.transform = isDropdownOpen ? 'rotate(180deg)' : 'rotate(0deg)';
                if (isDropdownOpen) {
                    this.renderPageList(dropdownMenu);
                }
            });
            
            // Close dropdown when clicking outside
            const closeDropdown = (e) => {
                if (!dropdownContainer.contains(e.target)) {
                    isDropdownOpen = false;
                    dropdownMenu.style.display = 'none';
                    arrow.style.transform = 'rotate(0deg)';
                }
            };
            document.addEventListener('click', closeDropdown);
            
            dropdownContainer.appendChild(dropdownBtn);
            dropdownContainer.appendChild(dropdownMenu);
            
            // Board name below dropdown
            const boardNameDiv = document.createElement('div');
            boardNameDiv.className = 'learnpad-wb-board-name';
            
            // Populate board name and LearnPad ID (if exists)
            this.populateBoardNameAndLearnPadId(boardNameDiv);
            
            leftSide.appendChild(dropdownContainer);
            leftSide.appendChild(boardNameDiv);
            
            // Right side: Action buttons
            const rightSide = document.createElement('div');
            rightSide.className = 'learnpad-wb-header-right cancel-drag';
            
            // Last saved channel badge (before Add Page button)
            const lastSavedBadge = this.createLastSavedBadge();
            if (lastSavedBadge) {
                rightSide.appendChild(lastSavedBadge);
                
                // Divider after badge
                const divider1 = this.createDivider();
                rightSide.appendChild(divider1);
            }
            
            // Add page button
            const addPageBtn = this.createHeaderButton(
                './learnpad/images/assets-plus-black.svg',
                this.labels.addPage,
                () => this.showAddPageModal()
            );
            rightSide.appendChild(addPageBtn);
            
            // Divider
            const divider2 = this.createDivider();
            rightSide.appendChild(divider2);
            
            // Delete page button
            const deletePageBtn = this.createHeaderButton(
                './learnpad/images/assets-trash-whiteboard.svg',
                this.labels.deletePage,
                () => this.showDeletePageModal(),
                () => this.getPageCount() <= 1 // disabled condition
            );
            rightSide.appendChild(deletePageBtn);
            
            // Divider
            const divider3 = this.createDivider();
            rightSide.appendChild(divider3);
            
            // Language switcher
            const langSwitcher = this.createLanguageSwitcher();
            rightSide.appendChild(langSwitcher);
            
            // Close button
            const closeBtn = document.createElement('button');
            closeBtn.className = 'learnpad-wb-close-btn';
            closeBtn.innerHTML = '<img src="./learnpad/images/close.svg" alt="Close" style="width: 16px; height: 16px; pointer-events: none;">';
            closeBtn.title = 'Close';
            closeBtn.addEventListener('click', () => this.closeWhiteboard());
            rightSide.appendChild(closeBtn);
            
            header.appendChild(leftSide);
            header.appendChild(rightSide);
            
            // Store references for updates
            this.headerElements = {
                currentPageName,
                dropdownMenu,
                boardNameDiv,
                deletePageBtn,
                leftSide  // Store leftSide reference for LearnPad ID badge updates
            };
            
            // Attach drag handlers
            this.attachModalDrag(header);
            
            return header;
        },

        createDivider() {
            const divider = document.createElement('div');
            divider.className = 'learnpad-wb-header-divider';
            return divider;
        },

        /**
         * Create last saved channel badge
         * @returns {HTMLElement|null} Badge element or null if no last save
         */
        createLastSavedBadge() {
            // Get last export provider from fileIO
            const fileIO = window.LearnpadFileIO;
            if (!fileIO) return null;
            
            const lastProvider = fileIO.getLastExportProvider();
            if (!lastProvider) return null;
            
            // Map provider to icon and label
            const providerMap = {
                'local': {
                    icon: './learnpad/images/assets-this-pc.svg',
                    label: this.labels.localDevice
                },
                'google-drive': {
                    icon: './learnpad/images/assets-google-drive.svg',
                    label: this.labels.googleDrive
                },
                'onedrive': {
                    icon: './learnpad/images/assets-one-drive.svg',
                    label: this.labels.oneDrive
                }
            };
            
            const provider = providerMap[lastProvider];
            if (!provider) return null;
            
            // Create badge
            const badge = document.createElement('div');
            badge.className = 'learnpad-wb-last-saved-badge';
            badge.style.cssText = `
                display: inline-flex;
                align-items: center;
                gap: 8px;
                padding: 0px 12px;
                height: 30px;
                border-radius: 999px;
                border: 2px solid rgb(0, 153, 219);
                background: rgb(255, 255, 255);
                color: rgb(46, 47, 56);
                user-select: none;
                cursor: default;
            `;
            
            // Icon
            const icon = document.createElement('img');
            icon.src = provider.icon;
            icon.alt = provider.label;
            icon.width = 18;
            icon.height = 18;
            icon.style.cssText = 'display: block; flex-shrink: 0;';
            icon.draggable = false;
            icon.loading = 'lazy';
            
            // Label
            const label = document.createElement('span');
            label.className = 'learnpad-wb-badge-label';
            label.textContent = provider.label;
            label.style.cssText = 'font-size: 14px; line-height: 1; white-space: nowrap;';
            
            badge.appendChild(icon);
            badge.appendChild(label);
            
            return badge;
        },

        /**
         * Create header button with label and icon
         * @param {string} iconSrc - Icon path
         * @param {string} label - Button label
         * @param {Function} onClick - Click handler
         * @param {Function} isDisabledFn - Function that returns true if button should be disabled
         * @returns {HTMLElement} Button element
         */
        createHeaderButton(iconSrc, label, onClick, isDisabledFn) {
            const btn = document.createElement('div');
            btn.className = 'learnpad-wb-header-btn';
            
            const updateState = () => {
                const disabled = isDisabledFn ? isDisabledFn() : false;
                btn.style.cursor = disabled ? 'not-allowed' : 'pointer';
                btn.style.opacity = disabled ? '0.5' : '1';
                if (disabled) {
                    btn.setAttribute('disabled', 'true');
                } else {
                    btn.removeAttribute('disabled');
                }
            };
            
            btn.innerHTML = `
                <img src="${iconSrc}" alt="${label}" />
                <span class="learnpad-wb-btn-text">${label}</span>
            `;
            
            btn.addEventListener('click', (e) => {
                const disabled = btn.hasAttribute('disabled');
                if (!disabled && onClick) {
                    onClick(e);
                }
            });
            
            // Update initial state
            updateState();
            
            // Store update function for later use
            btn.updateState = updateState;
            
            return btn;
        },

        /**
         * Create language switcher dropdown (Thai/English)
         * @returns {HTMLElement} Language switcher element
         */
        createLanguageSwitcher() {
            // Main container - ant-select style
            const selectContainer = document.createElement('div');
            selectContainer.className = 'learnpad-wb-lang-select';
            selectContainer.style.cssText = `
                position: relative;
                width: 100px;
                cursor: pointer;
                user-select: none;
            `;

            // Selector (the visible button part)
            const selector = document.createElement('div');
            selector.className = 'learnpad-wb-lang-selector';
            selector.style.cssText = `
                display: flex;
                align-items: center;
                justify-content: space-between;
                padding: 4px 11px;
                border: 1px solid transparent;
                border-radius: 6px;
                background: transparent;
                transition: all 0.2s;
                height: 32px;
            `;

            // Selection display (flag + text)
            const selectionWrap = document.createElement('div');
            selectionWrap.className = 'learnpad-wb-lang-selection';
            selectionWrap.style.cssText = `
                display: flex;
                align-items: center;
                gap: 8px;
            `;

            // Flag icon
            const flagIcon = document.createElement('img');
            flagIcon.className = 'learnpad-wb-lang-flag';
            // Set flag based on current language
            const currentLang = this.currentLanguage || 'th';
            flagIcon.alt = currentLang === 'th' ? 'TH' : 'EN';
            flagIcon.width = 20;
            flagIcon.height = 20;
            flagIcon.src = currentLang === 'th' ? 'learnpad/images/th.svg' : 'learnpad/images/en.svg';
            flagIcon.style.cssText = `
                border-radius: 4px;
                object-fit: cover;
            `;

            // Text label
            const textLabel = document.createElement('span');
            textLabel.className = 'learnpad-wb-lang-text';
            textLabel.textContent = currentLang === 'th' ? 'TH' : 'EN';
            textLabel.style.cssText = `
                font-size: 14px;
                color: #5C5E70;
                font-weight: 400;
            `;

            selectionWrap.appendChild(flagIcon);
            selectionWrap.appendChild(textLabel);

            // Dropdown arrow
            const arrowIcon = document.createElement('span');
            arrowIcon.className = 'learnpad-wb-lang-arrow';
            arrowIcon.innerHTML = `
                <svg viewBox="64 64 896 896" width="13" height="13" fill="#5C5E70">
                    <path d="M884 256h-75c-5.1 0-9.9 2.5-12.9 6.6L512 654.2 227.9 262.6c-3-4.1-7.8-6.6-12.9-6.6h-75c-6.5 0-10.3 7.4-6.5 12.7l352.6 486.1c12.8 17.6 39 17.6 51.7 0l352.6-486.1c3.9-5.3.1-12.7-6.4-12.7z"></path>
                </svg>
            `;
            arrowIcon.style.cssText = `
                display: flex;
                align-items: center;
                transition: transform 0.2s;
            `;

            selector.appendChild(selectionWrap);
            selector.appendChild(arrowIcon);

            // Dropdown menu
            const dropdown = document.createElement('div');
            dropdown.className = 'learnpad-wb-lang-dropdown';
            dropdown.style.cssText = `
                position: absolute;
                top: 100%;
                left: 0;
                right: 0;
                margin-top: 4px;
                background: white;
                border-radius: 6px;
                box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
                display: none;
                z-index: 999999;
                overflow: hidden;
            `;

            // Language options
            const languages = [
                { code: 'th', label: 'TH', name: 'ไทย', flag: 'learnpad/images/th.svg' },
                { code: 'en', label: 'EN', name: 'English', flag: 'learnpad/images/en.svg' }
            ];

            languages.forEach(lang => {
                const option = document.createElement('div');
                option.className = 'learnpad-wb-lang-option';
                option.dataset.lang = lang.code;
                option.style.cssText = `
                    display: flex;
                    align-items: center;
                    gap: 8px;
                    padding: 8px 12px;
                    cursor: pointer;
                    transition: background 0.2s;
                `;

                const optionFlag = document.createElement('img');
                optionFlag.src = lang.flag;
                optionFlag.alt = lang.label;
                optionFlag.width = 20;
                optionFlag.height = 20;
                optionFlag.style.cssText = `
                    border-radius: 4px;
                    object-fit: cover;
                `;

                const optionText = document.createElement('span');
                optionText.textContent = lang.label;
                optionText.style.cssText = `
                    font-size: 14px;
                    color: #5C5E70;
                `;

                option.appendChild(optionFlag);
                option.appendChild(optionText);

                // Hover effect
                option.addEventListener('mouseenter', () => {
                    option.style.background = '#F3F4F6';
                });
                option.addEventListener('mouseleave', () => {
                    option.style.background = 'transparent';
                });

                // Click to select
                option.addEventListener('click', (e) => {
                    e.stopPropagation();
                    this.setLanguage(lang.code);
                    
                    // Update display
                    flagIcon.src = lang.flag;
                    flagIcon.alt = lang.label;
                    textLabel.textContent = lang.label;
                    
                    // Close dropdown
                    dropdown.style.display = 'none';
                    arrowIcon.style.transform = 'rotate(0deg)';
                });

                dropdown.appendChild(option);
            });

            // Toggle dropdown
            selector.addEventListener('click', (e) => {
                e.stopPropagation();
                const isOpen = dropdown.style.display === 'block';
                dropdown.style.display = isOpen ? 'none' : 'block';
                arrowIcon.style.transform = isOpen ? 'rotate(0deg)' : 'rotate(180deg)';
            });

            // Hover effect on selector
            selector.addEventListener('mouseenter', () => {
                selector.style.background = '#F3F4F6';
            });
            selector.addEventListener('mouseleave', () => {
                selector.style.background = 'transparent';
            });

            // Close dropdown when clicking outside
            document.addEventListener('click', () => {
                dropdown.style.display = 'none';
                arrowIcon.style.transform = 'rotate(0deg)';
            });

            selectContainer.appendChild(selector);
            selectContainer.appendChild(dropdown);

            return selectContainer;
        },

        /**
         * Create file icon SVG element
         * @returns {SVGElement}
         */
        createFileIconSVG() {
            const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
            svg.setAttribute('width', '12');
            svg.setAttribute('height', '12');
            svg.setAttribute('viewBox', '0 0 12 12');
            svg.setAttribute('fill', 'none');
            svg.style.cssText = 'margin-right: 5px; margin-bottom: 3px; vertical-align: middle;';
            
            const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
            g.setAttribute('clip-path', 'url(#clip0_8042_26234)');
            
            const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            path.setAttribute('d', 'M11.6001 8.4375V0.5625C11.6001 0.250781 11.3374 0 11.0108 0H2.95724C1.6559 0 0.600098 1.00781 0.600098 2.25V9.75C0.600098 10.9922 1.6559 12 2.95724 12H11.0108C11.3374 12 11.6001 11.7492 11.6001 11.4375V11.0625C11.6001 10.8867 11.5142 10.7273 11.3816 10.6242C11.2784 10.2633 11.2784 9.23438 11.3816 8.87344C11.5142 8.77266 11.6001 8.61328 11.6001 8.4375ZM3.74295 3.14062C3.74295 3.06328 3.80925 3 3.89028 3H9.09563C9.17666 3 9.24295 3.06328 9.24295 3.14062V3.60938C9.24295 3.68672 9.17666 3.75 9.09563 3.75H3.89028C3.80925 3.75 3.74295 3.68672 3.74295 3.60938V3.14062ZM3.74295 4.64062C3.74295 4.56328 3.80925 4.5 3.89028 4.5H9.09563C9.17666 4.5 9.24295 4.56328 9.24295 4.64062V5.10938C9.24295 5.18672 9.17666 5.25 9.09563 5.25H3.89028C3.80925 5.25 3.74295 5.18672 3.74295 5.10938V4.64062ZM9.96483 10.5H2.95724C2.52264 10.5 2.17153 10.1648 2.17153 9.75C2.17153 9.3375 2.5251 9 2.95724 9H9.96483C9.91818 9.40078 9.91818 10.0992 9.96483 10.5Z');
            path.setAttribute('fill', '#5C5E70');
            
            g.appendChild(path);
            
            const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
            const clipPath = document.createElementNS('http://www.w3.org/2000/svg', 'clipPath');
            clipPath.setAttribute('id', 'clip0_8042_26234');
            const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
            rect.setAttribute('width', '12');
            rect.setAttribute('height', '12');
            rect.setAttribute('fill', 'white');
            clipPath.appendChild(rect);
            defs.appendChild(clipPath);
            
            svg.appendChild(g);
            svg.appendChild(defs);
            
            return svg;
        },
        
        /**
         * Create copy icon SVG element
         * @returns {SVGElement}
         */
        createCopyIconSVG() {
            const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
            svg.setAttribute('width', '12');
            svg.setAttribute('height', '12');
            svg.setAttribute('viewBox', '0 0 12 12');
            svg.setAttribute('fill', 'none');
            svg.style.cssText = 'margin-left: 4px; vertical-align: middle;';
            
            const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
            g.setAttribute('clip-path', 'url(#clip0_8042_26232)');
            
            const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            path.setAttribute('d', 'M7.5 0.5H2C1.45 0.5 1 0.95 1 1.5V8C1 8.275 1.225 8.5 1.5 8.5C1.775 8.5 2 8.275 2 8V2C2 1.725 2.225 1.5 2.5 1.5H7.5C7.775 1.5 8 1.275 8 1C8 0.725 7.775 0.5 7.5 0.5ZM7.795 2.795L10.21 5.21C10.395 5.395 10.5 5.65 10.5 5.915V10.5C10.5 11.05 10.05 11.5 9.5 11.5H3.995C3.445 11.5 3 11.05 3 10.5L3.005 3.5C3.005 2.95 3.45 2.5 4 2.5H7.085C7.35 2.5 7.605 2.605 7.795 2.795ZM7.5 6H9.75L7 3.25V5.5C7 5.775 7.225 6 7.5 6Z');
            path.setAttribute('fill', '#5C5E70');
            
            g.appendChild(path);
            
            const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
            const clipPath = document.createElementNS('http://www.w3.org/2000/svg', 'clipPath');
            clipPath.setAttribute('id', 'clip0_8042_26232');
            const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
            rect.setAttribute('width', '12');
            rect.setAttribute('height', '12');
            rect.setAttribute('fill', 'white');
            clipPath.appendChild(rect);
            defs.appendChild(clipPath);
            
            svg.appendChild(g);
            svg.appendChild(defs);
            
            return svg;
        },

        /**
         * Copy LearnPad ID to clipboard with fallback
         * @param {string} learnPadId - The LearnPad ID to copy
         */
        async copyLearnPadIdToClipboard(learnPadId) {
            if (!learnPadId) return;
            
            // Modern clipboard API
            if (navigator.clipboard && window.isSecureContext) {
                try {
                    await navigator.clipboard.writeText(learnPadId);
                    this.showToast('คัดลอก LearnPad ID สำเร็จ', 'success');
                    return;
                } catch (e) {
                    // Fallback to execCommand
                }
            }
            
            // Fallback: execCommand
            try {
                const textarea = document.createElement('textarea');
                textarea.value = learnPadId;
                textarea.setAttribute('readonly', '');
                textarea.style.position = 'fixed';
                textarea.style.top = '-9999px';
                document.body.appendChild(textarea);
                textarea.select();
                document.execCommand('copy');
                document.body.removeChild(textarea);
                this.showToast('คัดลอก LearnPad ID สำเร็จ', 'success');
            } catch (err) {
                console.error('[LearnPad] Failed to copy LearnPad ID:', err);
                this.showToast('ไม่สามารถคัดลอกได้', 'error');
            }
        },

        // ==================== Header UI Update ====================

        /**
         * Update header UI with current page name, board name, and LearnPad ID badge
         */
        updateHeaderUI() {
            if (!this.headerElements) return;
            
            const currentPageName = this.getCurrentPageName();
            
            // Update current page name in dropdown button
            this.headerElements.currentPageName.textContent = currentPageName;
            this.headerElements.currentPageName.title = currentPageName; // Update tooltip
            
            // Update board name and LearnPad ID badge together
            this.populateBoardNameAndLearnPadId(this.headerElements.boardNameDiv);
            
            // Update delete button state
            if (this.headerElements.deletePageBtn && this.headerElements.deletePageBtn.updateState) {
                this.headerElements.deletePageBtn.updateState();
            }
        },

        /**
         * Update LearnPad ID badge in header
         * Shows/hides badge based on current page's originalRefCode
         * @deprecated Use populateBoardNameAndLearnPadId() instead
         */
        updateLearnPadIdBadge() {
            // This method is deprecated, functionality moved to populateBoardNameAndLearnPadId()
            // Kept for backward compatibility
            if (!this.headerElements || !this.headerElements.boardNameDiv) return;
            this.populateBoardNameAndLearnPadId(this.headerElements.boardNameDiv);
        },

        /**
         * Populate board name div with LearnPad ID badge and board name
         * CRITICAL: Badge replaces board name display, shows current page's LearnPad ID
         * 
         * Display Structure:
         * 1. LearnPad ID badge (if current page has originalRefCode)
         * 2. Board name (from bookName in postMessage config)
         * 
         * @param {HTMLElement} boardNameDiv - Container for board name and badge
         */
        populateBoardNameAndLearnPadId(boardNameDiv) {
            // Clear existing content
            boardNameDiv.innerHTML = '';
            
            // Add LearnPad ID badge if current page has originalRefCode
            const currentPage = this.activeBoard?.pages?.[this.activeBoard?.currentPageId];
            if (currentPage?.originalRefCode) {
                // Create LearnPad ID badge wrapper
                const badgeWrapper = document.createElement('div');
                badgeWrapper.style.cssText = `
                    color: #5C5E70;
                    font-size: 12px;
                    font-weight: 500;
                    line-height: 1;
                    text-overflow: ellipsis;
                    white-space: nowrap;
                    padding-bottom: 12px;
                `;
                
                const badge = document.createElement('span');
                badge.className = 'cancel-drag';
                badge.style.cssText = `
                    display: inline-flex;
                    align-items: center;
                    background: #F8F9FA;
                    border: 1px solid #E5E7EB;
                    border-radius: 8px;
                    padding: 2px 10px;
                    margin: 0 2px;
                    font-size: 12px;
                `;
                
                // Label
                badge.appendChild(document.createTextNode('LearnPad ID : '));
                
                // Clickable code with copy icon
                const codeSpan = document.createElement('span');
                codeSpan.className = 'cancel-drag';
                codeSpan.title = 'คัดลอก LearnPad ID';
                codeSpan.style.cssText = `
                    cursor: pointer;
                    display: inline-flex;
                    align-items: center;
                    font-size: 12px;
                `;
                
                codeSpan.appendChild(document.createTextNode(currentPage.originalRefCode));
                
                // Copy icon SVG
                const copyIcon = this.createCopyIconSVG();
                codeSpan.appendChild(copyIcon);
                
                // Click handler
                codeSpan.addEventListener('click', async () => {
                    await this.copyLearnPadIdToClipboard(currentPage.originalRefCode);
                });
                
                badge.appendChild(codeSpan);
                badgeWrapper.appendChild(badge);
                boardNameDiv.appendChild(badgeWrapper);
            }
            
            // Add board name (from bookName in postMessage)
            const auth = window.LearnpadAuth;
            const bookName = auth?.getConfig?.()?.bookName;
            
            if (bookName) {
                const boardNameContainer = document.createElement('span');
                boardNameContainer.style.cssText = `
                    margin-left: 3px;
                    display: inline-flex;
                    align-items: center;
                `;
                
                // File icon SVG
                const fileIcon = this.createFileIconSVG();
                boardNameContainer.appendChild(fileIcon);
                
                // Label ("ชื่อ LearnPad:")
                const label = document.createElement('span');
                label.textContent = this.labels.boardNameLabel + ': ';
                label.style.cssText = 'margin-left: 5px; margin-right: 4px;';
                boardNameContainer.appendChild(label);
                
                // Board name with truncation and tooltip
                const nameSpan = document.createElement('span');
                nameSpan.title = bookName; // Tooltip shows full name
                nameSpan.style.cssText = `
                    max-width: 250px;
                    overflow: hidden;
                    text-overflow: ellipsis;
                    white-space: nowrap;
                    display: inline-block;
                `;
                
                // Truncate name based on length
                const maxLen = 55; // Default max length
                const truncatedName = bookName.length > maxLen 
                    ? bookName.slice(0, maxLen) + '...' 
                    : bookName;
                nameSpan.textContent = truncatedName;
                
                boardNameContainer.appendChild(nameSpan);
                boardNameDiv.appendChild(boardNameContainer);
            }
        },

        /**
         * Create file icon SVG element
         * @returns {SVGElement}
         */
        createFileIconSVG() {
            const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
            svg.setAttribute('width', '12');
            svg.setAttribute('height', '12');
            svg.setAttribute('viewBox', '0 0 12 12');
            svg.setAttribute('fill', 'none');
            svg.style.cssText = 'margin-right: 5px; margin-bottom: 3px; vertical-align: middle;';
            
            const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
            g.setAttribute('clip-path', 'url(#clip0_8042_26234)');
            
            const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            path.setAttribute('d', 'M11.6001 8.4375V0.5625C11.6001 0.250781 11.3374 0 11.0108 0H2.95724C1.6559 0 0.600098 1.00781 0.600098 2.25V9.75C0.600098 10.9922 1.6559 12 2.95724 12H11.0108C11.3374 12 11.6001 11.7492 11.6001 11.4375V11.0625C11.6001 10.8867 11.5142 10.7273 11.3816 10.6242C11.2784 10.2633 11.2784 9.23438 11.3816 8.87344C11.5142 8.77266 11.6001 8.61328 11.6001 8.4375ZM3.74295 3.14062C3.74295 3.06328 3.80925 3 3.89028 3H9.09563C9.17666 3 9.24295 3.06328 9.24295 3.14062V3.60938C9.24295 3.68672 9.17666 3.75 9.09563 3.75H3.89028C3.80925 3.75 3.74295 3.68672 3.74295 3.60938V3.14062ZM3.74295 4.64062C3.74295 4.56328 3.80925 4.5 3.89028 4.5H9.09563C9.17666 4.5 9.24295 4.56328 9.24295 4.64062V5.10938C9.24295 5.18672 9.17666 5.25 9.09563 5.25H3.89028C3.80925 5.25 3.74295 5.18672 3.74295 5.10938V4.64062ZM9.96483 10.5H2.95724C2.52264 10.5 2.17153 10.1648 2.17153 9.75C2.17153 9.3375 2.5251 9 2.95724 9H9.96483C9.91818 9.40078 9.91818 10.0992 9.96483 10.5Z');
            path.setAttribute('fill', '#5C5E70');
            
            g.appendChild(path);
            
            const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
            const clipPath = document.createElementNS('http://www.w3.org/2000/svg', 'clipPath');
            clipPath.setAttribute('id', 'clip0_8042_26234');
            const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
            rect.setAttribute('width', '12');
            rect.setAttribute('height', '12');
            rect.setAttribute('fill', 'white');
            clipPath.appendChild(rect);
            defs.appendChild(clipPath);
            
            svg.appendChild(g);
            svg.appendChild(defs);
            
            return svg;
        },
        
        /**
         * Create copy icon SVG element
         * @returns {SVGElement}
         */
        createCopyIconSVG() {
            const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
            svg.setAttribute('width', '12');
            svg.setAttribute('height', '12');
            svg.setAttribute('viewBox', '0 0 12 12');
            svg.setAttribute('fill', 'none');
            svg.style.cssText = 'margin-left: 4px; vertical-align: middle;';
            
            const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
            g.setAttribute('clip-path', 'url(#clip0_8042_26232)');
            
            const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            path.setAttribute('d', 'M7.5 0.5H2C1.45 0.5 1 0.95 1 1.5V8C1 8.275 1.225 8.5 1.5 8.5C1.775 8.5 2 8.275 2 8V2C2 1.725 2.225 1.5 2.5 1.5H7.5C7.775 1.5 8 1.275 8 1C8 0.725 7.775 0.5 7.5 0.5ZM7.795 2.795L10.21 5.21C10.395 5.395 10.5 5.65 10.5 5.915V10.5C10.5 11.05 10.05 11.5 9.5 11.5H3.995C3.445 11.5 3 11.05 3 10.5L3.005 3.5C3.005 2.95 3.45 2.5 4 2.5H7.085C7.35 2.5 7.605 2.605 7.795 2.795ZM7.5 6H9.75L7 3.25V5.5C7 5.775 7.225 6 7.5 6Z');
            path.setAttribute('fill', '#5C5E70');
            
            g.appendChild(path);
            
            const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
            const clipPath = document.createElementNS('http://www.w3.org/2000/svg', 'clipPath');
            clipPath.setAttribute('id', 'clip0_8042_26232');
            const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
            rect.setAttribute('width', '12');
            rect.setAttribute('height', '12');
            rect.setAttribute('fill', 'white');
            clipPath.appendChild(rect);
            defs.appendChild(clipPath);
            
            svg.appendChild(g);
            svg.appendChild(defs);
            
            return svg;
        },

        /**
         * Copy LearnPad ID to clipboard with fallback
         * @param {string} learnPadId - The LearnPad ID to copy
         */
        async copyLearnPadIdToClipboard(learnPadId) {
            if (!learnPadId) return;
            
            // Modern clipboard API
            if (navigator.clipboard && window.isSecureContext) {
                try {
                    await navigator.clipboard.writeText(learnPadId);
                    this.showToast('คัดลอก LearnPad ID สำเร็จ', 'success');
                    return;
                } catch (e) {
                    // Fallback to execCommand
                }
            }
            
            // Fallback: execCommand
            try {
                const textarea = document.createElement('textarea');
                textarea.value = learnPadId;
                textarea.setAttribute('readonly', '');
                textarea.style.position = 'fixed';
                textarea.style.top = '-9999px';
                document.body.appendChild(textarea);
                textarea.select();
                document.execCommand('copy');
                document.body.removeChild(textarea);
                this.showToast('คัดลอก LearnPad ID สำเร็จ', 'success');
            } catch (err) {
                console.error('[LearnPad Page Manager] Failed to copy LearnPad ID:', err);
                this.showToast('ไม่สามารถคัดลอกได้', 'error');
            }
        },

        // ==================== Complaint Status Checking ====================

        /**
         * Check complaint status for current page
         * CRITICAL: Called on page open and page switch
         * 
         * Graceful fallbacks:
         * - No disclaimer system → unlock
         * - No config/userId → unlock
         * - No originalRefCode → unlock (page not registered)
         * - API error → unlock (don't block user)
         * 
         * Response statuses:
         * - status: 0 = No complaint (unlock page)
         * - status: 1 = Has complaint (check isLocked flag)
         * - status: 3 = Unknown (unlock page)
         */
        async checkComplaintStatus() {
            // Prevent concurrent checks
            if (this.isCheckingComplaint) return;
            
            const auth = window.LearnpadAuth;
            const disclaimerService = window.LearnpadDisclaimer;
            
            if (!auth || !disclaimerService) {
                // No disclaimer system = not locked
                this.isPageLocked = false;
                return;
            }
            
            const config = auth.getDisclaimerConfig();
            const userId = auth.getUserId();
            
            // No config or userId = not locked (graceful fallback)
            if (!config || !userId) {
                this.isPageLocked = false;
                return;
            }
            
            const currentPageId = this.activeBoard?.currentPageId;
            const currentPage = currentPageId ? this.activeBoard?.pages?.[currentPageId] : null;
            const originalRefCode = currentPage?.originalRefCode;
            const mediaName = currentPage?.name || '';
            
            // No originalRefCode = page not registered = not locked
            if (!originalRefCode) {
                this.isPageLocked = false;
                return;
            }
            
            try {
                this.isCheckingComplaint = true;
                
                const response = await disclaimerService.getComplaintStatus({
                    copyrightRefCode: originalRefCode,
                    userId: userId,
                    mediaName: mediaName
                });
                
                const status = response.Result.status;
                
                // Status 0 = No complaint (unlock)
                if (status === 0) {
                    this.isPageLocked = false;
                    this.isCheckingComplaint = false;
                    return;
                }
                
                // Status 3 = Unknown (unlock)
                if (status === 3) {
                    this.isPageLocked = false;
                    this.isCheckingComplaint = false;
                    return;
                }
                
                // Status 1 = Has complaint (check isLocked flag)
                if (status === 1 && response.Data) {
                    const { isLocked, warningMessage } = response.Data;
                    this.isPageLocked = isLocked;
                    
                    // Show warning message if needed
                    if (isLocked && warningMessage) {
                        this.showComplaintWarning(warningMessage);
                    }
                    
                    this.isCheckingComplaint = false;
                    return;
                }
                
                // Unknown status = unlock (graceful fallback)
                this.isPageLocked = false;
                this.isCheckingComplaint = false;
                
            } catch (error) {
                console.error('[LearnPad Page Manager] checkComplaintStatus error:', error);
                // Error = unlock (graceful fallback)
                this.isPageLocked = false;
                this.isCheckingComplaint = false;
            }
        },

        /**
         * Show complaint warning message
         * @param {Object} warningMessage - { th: {...}, en: {...} }
         */
        showComplaintWarning(warningMessage) {
            const currentLang = this.currentLanguage;
            const message = warningMessage[currentLang] || warningMessage.th;
            
            if (!message) return;
            
            const title = message.title || 'แจ้งเตือน';
            const description = message.description || 'หน้านี้ถูกล็อกเนื่องจากมีการร้องเรียน';
            
            // Show toast notification
            this.showToast(`${title}: ${description}`, 'warning');
        }
    };

    // Export
    window.LearnpadPageManagerMixin = LearnpadPageManagerMixin;
})(window);
