/**
 * LearnPad Page Management Utilities
 * 
 * This mixin provides page management methods:
 * - renderPageList(): Render page list in dropdown
 * - attachPageDragHandlers(): Mouse/touch drag-and-drop for page reordering
 * - getCurrentPageName(): Get current page name
 * - getPageCount(): Get total page count
 * - selectPage(): Switch to different page
 * - reorderPages(): Reorder pages by index
 * - showAddPageModal(): Show modal to add new page
 * - addPage(): Add new page with copyright registration
 * - showDeletePageModal(): Show confirmation modal before delete
 * - deletePage(): Delete page with copyright inactivation
 * - startInlinePageRename(): Inline rename page name
 * 
 * Usage:
 *   Object.assign(this, window.LearnpadPageManagementUtils);
 * 
 * All methods have access to:
 *   this.activeBoard, this.storage, this.labels
 *   this.lineWidth, this.alpha (reset on page switch)
 *   this._pageDropdownMenu, this._pageDropdownArrow, this._pageDropdownState
 *   this.deselectText(), this.hideResizeHandles(), this.hideContextMenu()
 *   this.clearVideoOverlays(), this.clearCanvasDisplay(), this.loadCanvasData()
 *   this.updateHeaderUI(), this.updateToolbarStrokeDisplay(), this.updateToolbarOpacityDisplay()
 *   this.updateUndoRedoButtons(), this.checkComplaintStatus()
 *   this.registerPageCopyright(), this.inactivePageCopyright()
 *   window.LearnpadConstants (C)
 * 
 * Phase: 18 (Final)
 * Total lines extracted: 922 lines
 */

window.LearnpadPageManagementUtils = {

    /**
     * Render page list in dropdown menu
     * Shows all pages with drag handles and click-to-select
     * Lines: 57 (800-856)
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
            pageItem.addEventListener('click', async () => {
                await this.selectPage(pageId);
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
     * Attach drag-and-drop handlers for page reordering
     * Supports both mouse (desktop) and touch (iPad/Tablet)
     * Lines: 214 (857-1070)
     */
    attachPageDragHandlers(pageItem, pageId, index) {
        pageItem.draggable = true;
        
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
        
        // Mobile/Tablet touch support for drag-and-drop (iPad, Huawei tablets)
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

    /**
     * Get current page name
     * Lines: 9 (1071-1079)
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
     * Lines: 5 (1079-1084)
     */
    getPageCount() {
        if (!this.activeBoard) return 0;
        return this.activeBoard.pageOrder?.length || 0;
    },

    /**
     * Switch to different page
     * Resets stroke/opacity, clears UI, loads new page data
     * Lines: 71 (1084-1155)
     */
    async selectPage(pageId) {
        const C = window.LearnpadConstants;
        
        if (!this.activeBoard) return;
        
        // Debug log BEFORE switching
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
        
        // Check complaint status for new page (non-blocking for better UX)
        // Lock overlay will appear shortly after API responds (~100-500ms)
        // Don't await - allows instant page switching without blocking UI
        this.checkComplaintStatus();
        
        // Reset undo/redo history for new page
        this.updateUndoRedoButtons();
    },

    /**
     * Reorder pages by moving from one index to another
     * Lines: 17 (1155-1171)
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

    /**
     * Show modal to add new page
     * Includes name validation, max length enforcement
     * Lines: 313 (1172-1484)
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
            touched = true;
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
     * Add new page with copyright registration
     * Resets stroke/opacity, clears UI
     * Lines: 55 (calculated from addPage async function)
     */
    async addPage(pageName) {
        const C = window.LearnpadConstants;
        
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
            
            // Reset lock state for new page (new page has no complaint)
            this.isPageLocked = false;
            this.updateLockOverlay();
            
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
     * Show confirmation modal before deleting page
     * Lines: 118 (1485-1602)
     */
    showDeletePageModal() {
        if (!this.activeBoard || this.getPageCount() <= 1) {
            console.warn('[LearnPad Whiteboard] Cannot delete last page');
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
     * Delete page with copyright inactivation
     * Cleans up images from IndexedDB
     * Lines: 38 (calculated from deletePage async function)
     */
    async deletePage(pageId) {
        if (!this.activeBoard || this.getPageCount() <= 1) {
            console.warn('[LearnPad Whiteboard] Cannot delete last page');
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
            
            // Check complaint status after switching to next page (non-blocking)
            // Lock overlay will appear shortly after API responds
            // Don't await - allows instant UI response
            this.checkComplaintStatus();
            
            // Reset undo/redo
            this.updateUndoRedoButtons();
        }
    },

    /**
     * Start inline rename for page name
     * Supports Enter/Escape keys, blur to save, mobile/tablet focus
     * Lines: 118 (1602-1720)
     */
    startInlinePageRename(spanElement, pageId, currentName) {
        // Prevent multiple inline editors
        if (spanElement.querySelector('input')) return;
        
        const originalText = spanElement.textContent;
        
        // Create input element
        const input = document.createElement('input');
        input.type = 'text';
        input.value = currentName;
        input.className = 'learnpad-wb-page-rename-input';
        input.style.cssText = `
            width: 100%;
            padding: 2px 4px;
            border: 1px solid #E63946;
            border-radius: 4px;
            font-size: 14px;
            font-family: inherit;
            outline: none;
            background: white;
            -webkit-appearance: none;
            -moz-appearance: none;
            appearance: none;
        `;
        
        // Replace span content with input
        spanElement.textContent = '';
        spanElement.appendChild(input);
        
        // Focus and select with delay for mobile/tablet compatibility
        // Safari iOS and Android browsers need setTimeout for focus/select to work
        setTimeout(() => {
            input.focus();
            input.select();
            
            // Fallback for iOS: setSelectionRange after focus
            if (input.setSelectionRange) {
                input.setSelectionRange(0, input.value.length);
            }
        }, 10);
        
        // Function to save changes
        const saveChanges = () => {
            const newName = input.value.trim();
            if (newName && newName !== currentName) {
                // Update page name in storage
                this.storage.renamePage(this.activeBoard.boardId, pageId, newName);
                
                // Update active board reference
                this.activeBoard = this.storage.getBoardById(this.activeBoard.boardId);
                
                // Update UI
                spanElement.textContent = newName;
                this.updateHeaderUI();
            } else {
                // Restore original text
                spanElement.textContent = originalText;
            }
        };
        
        // Function to cancel changes
        const cancelChanges = () => {
            spanElement.textContent = originalText;
        };
        
        // Handle blur (focus lost) - works on all browsers and devices
        input.addEventListener('blur', () => {
            // Small delay to prevent race condition with Enter key
            setTimeout(() => {
                if (document.contains(input)) {
                    saveChanges();
                }
            }, 100);
        });
        
        // Handle Enter key (all browsers)
        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.keyCode === 13) {
                e.preventDefault();
                e.stopPropagation();
                saveChanges();
            } else if (e.key === 'Escape' || e.keyCode === 27) {
                e.preventDefault();
                e.stopPropagation();
                cancelChanges();
            }
        });
        
        // Stop propagation to prevent triggering page selection
        // Support both mouse and touch events
        input.addEventListener('click', (e) => {
            e.stopPropagation();
        });
        
        input.addEventListener('touchstart', (e) => {
            e.stopPropagation();
        });
        
        input.addEventListener('touchend', (e) => {
            e.stopPropagation();
        });
    }

};
