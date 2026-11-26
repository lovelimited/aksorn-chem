/**
 * LearnPad Table of Contents (TOC) Module
 * Handles board listing, grouping, search, and navigation
 * 
 * Following copilot-instructions.md architecture guidelines:
 * - Business logic matches aksorn-tool WhiteboardToc reference
 * - Vanilla JS implementation (no React)
 * - Group boards by slide
 * - Support pagination, search, filtering
 * - Open board on click
 * 
 * Reference:
 * - aksorn-tool/frontend/aksorn-render-web/src/components/aksornWhiteboard/components/whiteboardToc
 */

(function(window) {
    'use strict';

    // Import constants
    const C = window.LearnpadConstants;
    if (!C) {
        console.error('[LearnPad TOC] Constants not loaded!');
        return;
    }

    /**
     * LearnPad TOC Manager
     * Manages table of contents modal with board listing
     */
    class LearnpadTOCManager {
        constructor(storage, whiteboardManager) {
            if (!storage) {
                throw new Error('[LearnPad TOC] Storage instance required');
            }
            if (!whiteboardManager) {
                throw new Error('[LearnPad TOC] WhiteboardManager instance required');
            }

            this.storage = storage;
            this.whiteboardManager = whiteboardManager;
            this.modal = null;
            this.isOpen = false;
            
            // State
            this.searchText = '';
            this.pageByGroup = {}; // { slideKey: currentPage }
            this.itemsPerPage = 4; // Default 4 boards per page
            this.activeGroups = []; // Expanded collapse groups
            this.currentLanguage = window.LearnpadAuth?.getLanguage?.() || 'th'; // LOCKED to initial system language
            
            // Multi-select state
            this.selectedBoards = []; // Array of selected board IDs
            this.selectionMode = false; // Toggle selection mode
            
            // Filter state
            this.filteredSlideKeys = []; // Array of selected slide keys for multi-select filter
            
            // Fullscreen state
            this.isFullscreen = false;
            
            // Confirmation modal state
            this.confirmModal = null;
            this.isDeleting = false;
            
            // Setup event listeners
            this.setupEventListeners();
        }
        
        // ==================== Language Management ====================
        
        /**
         * Get current labels based on system language (LOCKED, no switching)
         * @returns {object} Labels object for current language
         */
        get labels() {
            return window.LearnpadLabels[this.currentLanguage];
        }
        
        // ==================== Event Listeners ====================
        
        setupEventListeners() {
            // Listen for import success to refresh TOC
            window.addEventListener('learnpad:import:success', (e) => {
                if (this.isOpen && this.modal) {
                    // Refresh body to show new imported boards
                    this.renderBody();
                }
            });
            
            // Listen for storage changes (page name, board name, etc.)
            this.storage.addEventListener('whiteboardStateChanged', () => {
                if (this.isOpen && this.modal) {
                    // Refresh body when any storage data changes
                    this.renderBody();
                }
            });
            
            // Listen for board deletion
            this.storage.addEventListener('boardRemoved', () => {
                if (this.isOpen && this.modal) {
                    // Refresh body when board is deleted
                    this.renderBody();
                }
            });
        }

        // ==================== Public API ====================

        /**
         * Open TOC modal
         */
        openTOC() {
            if (this.isOpen) {
                // If modal is already open, close and reopen to refresh data
                this.closeTOC();
            }

            this.createModal();
            this.isOpen = true;
        }

        /**
         * Close TOC modal
         */
        closeTOC() {
            if (!this.modal) {
                return;
            }

            // Cleanup draggable event listeners
            if (this.draggableCleanup) {
                this.draggableCleanup();
                this.draggableCleanup = null;
            }

            // Cleanup
            if (this.modal.parentNode) {
                this.modal.parentNode.removeChild(this.modal);
            }

            this.modal = null;
            this.isOpen = false;
            this.searchText = '';
            this.pageByGroup = {};
            this.selectedBoards = [];
            this.selectionMode = false;
            
            // Reset fullscreen state
            this.isFullscreen = false;
            this.itemsPerPage = 4;
        }

        // ==================== Modal Creation ====================

        /**
         * Create TOC modal
         */
        createModal() {
            // Create modal container
            this.modal = document.createElement('div');
            this.modal.className = 'learnpad-toc-modal';
            Object.assign(this.modal.style, {
                position: 'fixed',
                top: '0',
                left: '0',
                width: '100%',
                height: '100%',
                backgroundColor: 'rgba(0, 0, 0, 0.5)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                pointerEvents: 'auto'
            });
            // Use setProperty with !important for z-index and visibility
            this.modal.style.setProperty('z-index', '2147483647', 'important');
            this.modal.style.setProperty('visibility', 'visible', 'important');
            this.modal.style.setProperty('opacity', '1', 'important');

            // Create modal content
            const modalContent = this.createModalContent();
            this.modal.appendChild(modalContent);

            // Close on outside click
            this.modal.addEventListener('click', (e) => {
                if (e.target === this.modal) {
                    this.closeTOC();
                }
            });

            // Close on Escape key
            this.escapeHandler = (e) => {
                if (e.key === 'Escape' || e.keyCode === 27) {
                    this.closeTOC();
                }
            };
            document.addEventListener('keydown', this.escapeHandler);

            // Append to body
            document.body.appendChild(this.modal);
        }

        /**
         * Create modal content
         * @returns {HTMLElement}
         */
        createModalContent() {
            const content = document.createElement('div');
            content.className = 'learnpad-toc-content';
            Object.assign(content.style, {
                backgroundColor: '#fff',
                borderRadius: '8px',
                width: '90%',
                maxWidth: '1200px',
                maxHeight: '85vh',
                display: 'flex',
                flexDirection: 'column',
                overflow: 'hidden',
                position: 'absolute', // Change to absolute for draggable positioning
                top: '50%',
                left: '50%',
                transform: 'translate(-50%, -50%)'
            });

            // Make modal draggable
            this.makeDraggable(content);

            // Header
            const header = this.createHeader();
            content.appendChild(header);

            // Search bar
            const searchBar = this.createSearchBar();
            content.appendChild(searchBar);

            // Body (scrollable board list)
            const body = this.createBody();
            content.appendChild(body);

            // Action bar (delete + cancel buttons)
            const actionBar = this.createActionBar();
            content.appendChild(actionBar);

            // Initialize action bar state (hidden by default)
            this.updateActionBar();

            return content;
        }

        /**
         * Make modal content draggable by header
         * @param {HTMLElement} element
         */
        makeDraggable(element) {
            let isDragging = false;
            let currentX = 0;
            let currentY = 0;
            let initialX = 0;
            let initialY = 0;

            const onMouseDown = (e) => {
                // Only drag if clicking on the header (draggable-handle)
                if (!e.target.closest('.draggable-handle')) {
                    return;
                }

                // Don't drag if clicking on buttons, inputs, or interactive elements
                if (e.target.closest('button, input, select, textarea, a, .cancel-drag')) {
                    return;
                }

                isDragging = true;
                initialX = e.clientX - currentX;
                initialY = e.clientY - currentY;

                // Change cursor
                element.style.cursor = 'grabbing';
                
                e.preventDefault();
            };

            const onMouseMove = (e) => {
                if (!isDragging) return;

                e.preventDefault();

                currentX = e.clientX - initialX;
                currentY = e.clientY - initialY;

                // Update position
                element.style.transform = `translate(calc(-50% + ${currentX}px), calc(-50% + ${currentY}px))`;
            };

            const onMouseUp = () => {
                if (isDragging) {
                    isDragging = false;
                    element.style.cursor = '';
                }
            };

            // Add event listeners
            element.addEventListener('mousedown', onMouseDown);
            document.addEventListener('mousemove', onMouseMove);
            document.addEventListener('mouseup', onMouseUp);

            // Store cleanup function
            this.draggableCleanup = () => {
                element.removeEventListener('mousedown', onMouseDown);
                document.removeEventListener('mousemove', onMouseMove);
                document.removeEventListener('mouseup', onMouseUp);
            };
        }

        /**
         * Create header with title and close button
         * @returns {HTMLElement}
         */
        createHeader() {
            const header = document.createElement('div');
            header.className = 'learnpad-toc-header draggable-handle';
            Object.assign(header.style, {
                padding: '20px 24px',
                borderBottom: '1px solid #e0e0e0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                cursor: 'move',
                userSelect: 'none'
            });

            // Left section: Title only
            const leftSection = document.createElement('div');
            leftSection.style.display = 'flex';
            leftSection.style.alignItems = 'center';
            leftSection.style.gap = '12px';

            // Title
            const title = document.createElement('h2');
            title.textContent = this.getLabels().tocTitle;
            Object.assign(title.style, {
                margin: '0',
                fontSize: '20px',
                fontWeight: '600',
                color: '#222'
            });
            leftSection.appendChild(title);

            header.appendChild(leftSection);

            // Right section: Count + Fullscreen + Close
            const rightSection = document.createElement('div');
            rightSection.style.display = 'flex';
            rightSection.style.alignItems = 'center';
            rightSection.style.gap = '8px';
            rightSection.className = 'cancel-drag'; // Prevent dragging when clicking buttons

            // Total count
            const totalCount = this.storage.getAllBoards().length;
            const countBadge = document.createElement('span');
            countBadge.textContent = `${totalCount} ${this.labels.items}`;
            Object.assign(countBadge.style, {
                fontSize: '16px',
                color: '#5C5E70',
                fontWeight: '400',
                marginRight: '4px'
            });
            rightSection.appendChild(countBadge);

            // Fullscreen toggle button
            const fullscreenBtn = document.createElement('button');
            fullscreenBtn.innerHTML = `
                <img src="./learnpad/images/full-screen.svg" alt="fullscreen" style="width: 18px; height: 18px; margin-right: 6px;">
                <span style="font-size: 14px; color: #5C5E70;">${this.labels.expand}</span>
            `;
            Object.assign(fullscreenBtn.style, {
                background: '#FFFFFF',
                border: '1px solid #E5E7EB',
                borderRadius: '6px',
                cursor: 'pointer',
                padding: '6px 12px',
                height: '32px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'background 0.2s, border-color 0.2s'
            });
            fullscreenBtn.title = this.labels.expand || 'ขยาย';
            fullscreenBtn.addEventListener('mouseenter', () => {
                fullscreenBtn.style.background = '#F9FAFB';
                fullscreenBtn.style.borderColor = '#D1D5DB';
            });
            fullscreenBtn.addEventListener('mouseleave', () => {
                fullscreenBtn.style.background = '#FFFFFF';
                fullscreenBtn.style.borderColor = '#E5E7EB';
            });
            fullscreenBtn.addEventListener('click', () => {
                this.toggleFullscreen();
            });
            rightSection.appendChild(fullscreenBtn);

            // Close button
            const closeBtn = document.createElement('button');
            closeBtn.innerHTML = '<img src="./learnpad/images/close.svg" alt="close" style="width: 20px; height: 20px;">';
            Object.assign(closeBtn.style, {
                background: 'transparent',
                border: 'none',
                cursor: 'pointer',
                padding: '4px',
                width: '32px',
                height: '32px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'opacity 0.2s'
            });
            closeBtn.addEventListener('mouseenter', () => {
                closeBtn.style.opacity = '0.7';
            });
            closeBtn.addEventListener('mouseleave', () => {
                closeBtn.style.opacity = '1';
            });
            closeBtn.addEventListener('click', () => {
                this.closeTOC();
            });
            rightSection.appendChild(closeBtn);
            header.appendChild(rightSection);

            return header;
        }

        /**
         * Create page filter dropdown
         * @returns {HTMLElement}
         */
        createPageFilterDropdown() {
            const container = document.createElement('div');
            Object.assign(container.style, {
                position: 'relative',
                display: 'inline-block'
            });
            
            // Dropdown button
            const button = document.createElement('button');
            button.type = 'button';
            Object.assign(button.style, {
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '8px 12px',
                border: '1px solid #d9d9d9',
                borderRadius: '6px',
                background: 'white',
                cursor: 'pointer',
                fontSize: '14px',
                color: '#333',
                transition: 'all 0.2s',
                height: '38px',
                boxSizing: 'border-box'
            });
            
            // Add floating label
            const label = document.createElement('span');
            label.textContent = this.labels.slide;
            Object.assign(label.style, {
                position: 'absolute',
                top: '0',
                left: '12px',
                transform: 'translateY(-50%)',
                fontSize: '12px',
                color: '#666',
                background: 'white',
                padding: '0 4px',
                zIndex: '1',
                pointerEvents: 'none'
            });
            
            // Get current filter text (multi-select)
            const getFilterText = () => {
                if (this.filteredSlideKeys.length === 0) {
                    return this.labels.allPages || this.labels.selectPage;
                } else if (this.filteredSlideKeys.length === 1) {
                    const slideIndex = this.getSlideIndex(this.filteredSlideKeys[0]);
                    return `${this.labels.slide} ${slideIndex}`;
                } else {
                    // Format: หน้า 1 + (3) or Page 1 + (3)
                    const sortedKeys = [...this.filteredSlideKeys].sort((a, b) => {
                        return this.getSlideIndex(a) - this.getSlideIndex(b);
                    });
                    const firstSlideIndex = this.getSlideIndex(sortedKeys[0]);
                    return `${this.labels.slide} ${firstSlideIndex} + (${this.filteredSlideKeys.length})`;
                }
            };
            
            const buttonText = document.createElement('span');
            buttonText.textContent = getFilterText();
            button.appendChild(buttonText);
            
            // Arrow icon
            const arrow = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
            arrow.setAttribute('width', '16');
            arrow.setAttribute('height', '16');
            arrow.setAttribute('viewBox', '0 0 16 16');
            arrow.setAttribute('fill', 'currentColor');
            arrow.style.transition = 'transform 0.2s';
            const arrowPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            arrowPath.setAttribute('d', 'M4 6l4 4 4-4');
            arrowPath.setAttribute('stroke', 'currentColor');
            arrowPath.setAttribute('stroke-width', '2');
            arrowPath.setAttribute('fill', 'none');
            arrowPath.setAttribute('stroke-linecap', 'round');
            arrowPath.setAttribute('stroke-linejoin', 'round');
            arrow.appendChild(arrowPath);
            button.appendChild(arrow);
            
            // Dropdown menu
            const menu = document.createElement('div');
            Object.assign(menu.style, {
                position: 'absolute',
                top: '100%',
                right: '0',
                marginTop: '4px',
                background: 'white',
                border: '1px solid #d9d9d9',
                borderRadius: '6px',
                boxShadow: '0 4px 12px rgba(0, 0, 0, 0.1)',
                minWidth: '200px',
                maxHeight: '200px',
                overflowY: 'auto',
                zIndex: '1000',
                display: 'none'
            });
            
            // Store references for option click handlers
            this._pageFilterMenu = menu;
            this._pageFilterArrow = arrow;
            
            // Menu items
            const allBoards = this.storage.getAllBoards();
            const slideKeys = new Set();
            allBoards.forEach(board => {
                if (board.keyPage) {
                    slideKeys.add(board.keyPage);
                }
            });
            
            // Sort slides first (needed for "All" option)
            const sortedSlides = Array.from(slideKeys).sort((a, b) => {
                return this.getSlideIndex(a) - this.getSlideIndex(b);
            });
            
            // "All Pages" option (checkbox)
            const allOption = this.createFilterOptionCheckbox('__all__', this.getLabels().allPages, sortedSlides);
            menu.appendChild(allOption);
            
            // Slide options (sorted) with checkboxes
            
            sortedSlides.forEach(slideKey => {
                const slideIndex = this.getSlideIndex(slideKey);
                const slideBoards = allBoards.filter(b => b.keyPage === slideKey);
                const label = `${this.getLabels().slide} ${slideIndex} (${slideBoards.length})`;
                const option = this.createFilterOptionCheckbox(slideKey, label, sortedSlides);
                menu.appendChild(option);
            });
            
            // Toggle dropdown
            let isOpen = false;
            button.addEventListener('click', (e) => {
                e.stopPropagation();
                isOpen = !isOpen;
                menu.style.display = isOpen ? 'block' : 'none';
                arrow.style.transform = isOpen ? 'rotate(180deg)' : 'rotate(0deg)';
            });
            
            // Close on outside click
            document.addEventListener('click', () => {
                if (isOpen) {
                    isOpen = false;
                    menu.style.display = 'none';
                    arrow.style.transform = 'rotate(0deg)';
                }
            });
            
            // Store close handler for option clicks
            this.closePageFilterDropdown = () => {
                isOpen = false;
                menu.style.display = 'none';
                arrow.style.transform = 'rotate(0deg)';
            };
            
            // Update button text when filter changes
            this.updateFilterButtonText = () => {
                buttonText.textContent = getFilterText();
            };
            
            container.appendChild(label);
            container.appendChild(button);
            container.appendChild(menu);
            
            return container;
        }
        
        /**
         * Create filter option with checkbox (multi-select)
         * @param {string} slideKey - Slide key or '__all__' for "All"
         * @param {string} label - Display label
         * @param {Array} allSlideKeys - All available slide keys for "All" toggle
         * @returns {HTMLElement}
         */
        createFilterOptionCheckbox(slideKey, label, allSlideKeys = []) {
            const option = document.createElement('div');
            Object.assign(option.style, {
                width: '100%',
                padding: '10px 16px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                cursor: 'pointer',
                fontSize: '14px',
                color: '#333',
                transition: 'background 0.2s',
                background: 'white'
            });
            
            // Checkbox
            const checkbox = document.createElement('input');
            checkbox.type = 'checkbox';
            Object.assign(checkbox.style, {
                cursor: 'pointer',
                width: '16px',
                height: '16px',
                margin: '0',
                flexShrink: '0',
                accentColor: '#ED1C24',
                appearance: 'checkbox'
            });
            
            // Check if this option is selected
            if (slideKey === '__all__') {
                checkbox.checked = allSlideKeys.length > 0 && allSlideKeys.every(k => this.filteredSlideKeys.includes(k));
            } else {
                checkbox.checked = this.filteredSlideKeys.includes(slideKey);
            }
            
            // Label text
            const labelText = document.createElement('span');
            labelText.textContent = label;
            labelText.style.flex = '1';
            
            option.appendChild(checkbox);
            option.appendChild(labelText);
            
            // Hover effect
            option.addEventListener('mouseenter', () => {
                option.style.background = '#f5f5f5';
            });
            option.addEventListener('mouseleave', () => {
                option.style.background = 'white';
            });
            
            // Click handler
            option.addEventListener('click', (e) => {
                e.stopPropagation();
                
                if (slideKey === '__all__') {
                    // Toggle all
                    if (this.filteredSlideKeys.length === allSlideKeys.length) {
                        // All are selected -> Uncheck all
                        this.filteredSlideKeys = [];
                    } else {
                        // Not all selected -> Check all
                        this.filteredSlideKeys = [...allSlideKeys];
                    }
                } else {
                    // Toggle single
                    const index = this.filteredSlideKeys.indexOf(slideKey);
                    if (index > -1) {
                        this.filteredSlideKeys.splice(index, 1);
                    } else {
                        this.filteredSlideKeys.push(slideKey);
                    }
                }
                
                // Re-render body with new filter
                this.renderBody();
                
                // Update button text
                if (this.updateFilterButtonText) {
                    this.updateFilterButtonText();
                }
                
                // Update all checkboxes in dropdown (will set correct checked state)
                this.updateFilterCheckboxes(allSlideKeys);
            });
            
            return option;
        }
        
        /**
         * Update all checkboxes in filter dropdown
         * @param {Array} allSlideKeys
         */
        updateFilterCheckboxes(allSlideKeys) {
            if (!this._pageFilterMenu) return;
            
            const options = this._pageFilterMenu.querySelectorAll('div');
            options.forEach((option, index) => {
                const checkbox = option.querySelector('input[type="checkbox"]');
                if (!checkbox) return;
                
                if (index === 0) {
                    // "All" checkbox
                    checkbox.checked = allSlideKeys.length > 0 && allSlideKeys.every(k => this.filteredSlideKeys.includes(k));
                } else {
                    // Individual slide checkbox
                    const slideKey = allSlideKeys[index - 1];
                    checkbox.checked = this.filteredSlideKeys.includes(slideKey);
                }
            });
        }

        /**
         * Create action bar (delete + cancel buttons) at bottom
         * @returns {HTMLElement}
         */
        createActionBar() {
            const actionBar = document.createElement('div');
            actionBar.id = 'toc-action-bar';
            Object.assign(actionBar.style, {
                padding: '20px 24px',
                borderTop: '1px solid #F0F0F0',
                background: 'white',
                borderRadius: '0 0 16px 16px',
                display: 'none',
                justifyContent: 'center',
                alignItems: 'center',
                gap: '12px'
            });

            // Cancel button
            const cancelBtn = document.createElement('button');
            cancelBtn.textContent = this.labels.cancel;
            Object.assign(cancelBtn.style, {
                height: '44px',
                padding: '0 28px',
                borderRadius: '10px',
                border: '2px solid #5C5E70',
                background: 'transparent',
                color: '#5C5E70',
                cursor: 'pointer',
                fontWeight: '700',
                fontSize: '16px',
                transition: 'all 0.2s'
            });
            cancelBtn.addEventListener('mouseenter', () => {
                cancelBtn.style.background = '#F5F5F5';
            });
            cancelBtn.addEventListener('mouseleave', () => {
                cancelBtn.style.background = 'transparent';
            });
            cancelBtn.addEventListener('click', () => {
                this.handleCancelSelection();
            });
            actionBar.appendChild(cancelBtn);

            // Delete button
            const deleteBtn = document.createElement('button');
            deleteBtn.id = 'toc-delete-button';
            deleteBtn.innerHTML = `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" style="margin-right: 6px"><path d="M2 4h12M5.333 4V2.667a1.333 1.333 0 0 1 1.334-1.334h2.666a1.333 1.333 0 0 1 1.334 1.334V4m2 0v9.333a1.333 1.333 0 0 1-1.334 1.334H4.667a1.333 1.333 0 0 1-1.334-1.334V4h9.334Z" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg><span>${this.labels.delete} (<span id="toc-delete-count">0</span>)</span>`;
            Object.assign(deleteBtn.style, {
                height: '44px',
                padding: '0 28px',
                borderRadius: '10px',
                border: 'none',
                background: '#ED1C24',
                color: '#fff',
                cursor: 'pointer',
                fontWeight: '700',
                fontSize: '16px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                transition: 'background 0.2s'
            });
            deleteBtn.addEventListener('mouseenter', () => {
                deleteBtn.style.background = '#D91920';
            });
            deleteBtn.addEventListener('mouseleave', () => {
                deleteBtn.style.background = '#ED1C24';
            });
            deleteBtn.addEventListener('click', () => {
                this.handleDeleteSelected();
            });
            actionBar.appendChild(deleteBtn);

            return actionBar;
        }

        /**
         * Update action bar visibility and count
         */
        updateActionBar() {
            const actionBar = document.getElementById('toc-action-bar');
            if (!actionBar) return;

            const boardCount = this.selectedBoards.length;
            const countSpan = actionBar.querySelector('#toc-delete-count');
            
            if (boardCount > 0) {
                // Calculate total pages across all selected boards
                let totalPages = 0;
                this.selectedBoards.forEach(boardId => {
                    const board = this.storage.getBoardById(boardId);
                    if (board && board.pages) {
                        totalPages += Object.keys(board.pages).length;
                    }
                });
                
                actionBar.style.display = 'flex';
                if (countSpan) countSpan.textContent = totalPages.toString();
                this.selectionMode = true;
            } else {
                actionBar.style.display = 'none';
                this.selectionMode = false;
            }
        }

        /**
         * Handle cancel selection
         */
        handleCancelSelection() {
            // Clear all selections
            this.selectedBoards = [];
            this.selectionMode = false;
            
            // Update UI
            this.updateActionBar();
            this.updateAllCheckboxes();
            
            // Update renderer checkboxes
            if (this.renderer && typeof this.renderer.updateCheckboxes === 'function') {
                this.renderer.updateCheckboxes(this.selectedBoards);
            }
            
            // Update renderer checkboxes
            if (this.renderer && typeof this.renderer.updateCheckboxes === 'function') {
                this.renderer.updateCheckboxes(this.selectedBoards);
            }
        }

        /**
         * Update delete button visibility and count (deprecated - use updateActionBar)
         */
        updateDeleteButton() {
            if (!this.deleteButton) return;

            const count = this.selectedBoards.length;
            const countSpan = this.deleteButton.querySelector('#toc-delete-count');
            
            if (count > 0) {
                this.deleteButton.style.display = 'flex';
                if (countSpan) countSpan.textContent = count.toString();
                this.selectionMode = true;
            } else {
                this.deleteButton.style.display = 'none';
                this.selectionMode = false;
            }
        }

        /**
         * Handle delete selected boards
         */
        handleDeleteSelected() {
            if (this.selectedBoards.length === 0) return;

            // Show confirmation modal
            this.showConfirmDeleteModal();
        }
        
        /**
         * Show confirmation modal for delete action
         */
        showConfirmDeleteModal() {
            // Create confirmation modal overlay
            this.confirmModal = document.createElement('div');
            Object.assign(this.confirmModal.style, {
                position: 'fixed',
                top: '0',
                left: '0',
                right: '0',
                bottom: '0',
                backgroundColor: 'rgba(0, 0, 0, 0.45)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                zIndex: '2147483648' // Higher than TOC modal
            });
            
            // Create modal content
            const modalContent = document.createElement('div');
            Object.assign(modalContent.style, {
                backgroundColor: '#FFFFFF',
                borderRadius: '12px',
                padding: '32px',
                minWidth: '400px',
                maxWidth: '500px',
                boxShadow: '0 4px 20px rgba(0, 0, 0, 0.15)',
                display: 'flex',
                flexDirection: 'column',
                gap: '24px'
            });
            
            // Warning icon container
            const iconContainer = document.createElement('div');
            Object.assign(iconContainer.style, {
                display: 'flex',
                justifyContent: 'center',
                marginBottom: '8px'
            });
            
            // Warning icon (using SVG inline)
            const warningIcon = document.createElement('div');
            warningIcon.innerHTML = `
                <svg width="48" height="48" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <circle cx="24" cy="24" r="20" fill="#FFA940"/>
                    <path d="M24 16V26" stroke="white" stroke-width="3" stroke-linecap="round"/>
                    <circle cx="24" cy="32" r="2" fill="white"/>
                </svg>
            `;
            iconContainer.appendChild(warningIcon);
            
            // Title container
            const titleContainer = document.createElement('div');
            Object.assign(titleContainer.style, {
                display: 'flex',
                gap: '6px',
                alignItems: 'center',
                justifyContent: 'center'
            });
            
            const titleText = document.createElement('span');
            Object.assign(titleText.style, {
                fontWeight: 'bold',
                fontSize: '18px',
                whiteSpace: 'nowrap',
                color: '#2E2F38'
            });
            titleText.textContent = this.labels.deleteConfirmTitle;
            titleContainer.appendChild(titleText);
            
            // Description
            const description = document.createElement('span');
            Object.assign(description.style, {
                color: '#2E2F38',
                fontSize: '14px',
                textAlign: 'center',
                display: 'block',
                lineHeight: '1.5'
            });
            description.textContent = this.labels.deleteConfirmation;
            
            // Button container
            const buttonContainer = document.createElement('div');
            Object.assign(buttonContainer.style, {
                display: 'flex',
                justifyContent: 'center',
                gap: '12px',
                marginTop: '8px'
            });
            
            // Cancel button
            const cancelButton = document.createElement('button');
            Object.assign(cancelButton.style, {
                color: '#5C5E70',
                backgroundColor: 'transparent',
                border: '2px solid #5C5E70',
                width: '120px',
                fontWeight: 'bold',
                fontSize: '16px',
                padding: '8px 16px',
                borderRadius: '8px',
                cursor: 'pointer',
                transition: 'all 0.3s'
            });
            cancelButton.textContent = this.labels.cancel;
            cancelButton.addEventListener('mouseenter', () => {
                cancelButton.style.backgroundColor = '#f5f5f5';
            });
            cancelButton.addEventListener('mouseleave', () => {
                cancelButton.style.backgroundColor = 'transparent';
            });
            cancelButton.addEventListener('click', () => {
                if (!this.isDeleting) {
                    this.closeConfirmModal();
                }
            });
            
            // Confirm button
            const confirmButton = document.createElement('button');
            Object.assign(confirmButton.style, {
                color: 'white',
                backgroundColor: '#ed1c24',
                border: '0',
                width: '120px',
                fontSize: '16px',
                fontWeight: 'bold',
                padding: '8px 16px',
                borderRadius: '8px',
                cursor: 'pointer',
                transition: 'all 0.3s',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px'
            });
            
            // Bin icon for delete button
            const binIcon = document.createElement('img');
            binIcon.src = './learnpad/images/assets-bin-white.svg';
            binIcon.style.width = '16px';
            binIcon.style.height = '16px';
            confirmButton.appendChild(binIcon);
            
            const confirmText = document.createElement('span');
            confirmText.textContent = this.labels.delete;
            confirmButton.appendChild(confirmText);
            
            confirmButton.addEventListener('mouseenter', () => {
                if (!this.isDeleting) {
                    confirmButton.style.backgroundColor = '#c41820';
                }
            });
            confirmButton.addEventListener('mouseleave', () => {
                if (!this.isDeleting) {
                    confirmButton.style.backgroundColor = '#ed1c24';
                }
            });
            confirmButton.addEventListener('click', async () => {
                if (this.isDeleting) return;
                await this.executeDelete();
            });
            
            // Append buttons
            buttonContainer.appendChild(cancelButton);
            buttonContainer.appendChild(confirmButton);
            
            // Append all elements to modal content
            modalContent.appendChild(iconContainer);
            modalContent.appendChild(titleContainer);
            modalContent.appendChild(description);
            modalContent.appendChild(buttonContainer);
            
            // Append modal content to overlay
            this.confirmModal.appendChild(modalContent);
            
            // Append to body
            document.body.appendChild(this.confirmModal);
            
            // Close on overlay click (but not modal content)
            this.confirmModal.addEventListener('click', (e) => {
                if (e.target === this.confirmModal && !this.isDeleting) {
                    this.closeConfirmModal();
                }
            });
        }
        
        /**
         * Close confirmation modal
         */
        closeConfirmModal() {
            if (this.confirmModal && this.confirmModal.parentNode) {
                this.confirmModal.parentNode.removeChild(this.confirmModal);
            }
            this.confirmModal = null;
        }
        
        /**
         * Execute delete operation
         * Matches Aksorn Tool WhiteboardTableOfContent behavior:
         * 1. Collect all originalRefCode from all pages in selected boards
         * 2. Filter valid originalRefCode (non-null, non-empty)
         * 3. Call bulkInactiveCopyright API in batches (20 items per batch)
         * 4. Delete boards after API completes
         */
        async executeDelete() {
            this.isDeleting = true;
            
            try {
                const auth = window.LearnpadAuth;
                const disclaimerService = window.LearnpadDisclaimer;
                const userId = auth?.getUserId?.();
                
                // 1. Collect all originalRefCode from all pages in selected boards
                const refCodesWithPageId = [];
                
                for (const boardId of this.selectedBoards) {
                    const board = this.storage.getBoardById(boardId);
                    if (board?.pages) {
                        // Collect originalRefCode from all pages in this board
                        Object.entries(board.pages).forEach(([pageId, page]) => {
                            refCodesWithPageId.push({
                                originalRefCode: page?.originalRefCode || null,
                                pageId: pageId,
                                boardId: boardId
                            });
                        });
                    }
                }
                
                // 2. Filter valid originalRefCode (non-null, non-empty)
                const validRefCodes = refCodesWithPageId
                    .map(item => item.originalRefCode)
                    .filter(code => 
                        code !== null && 
                        typeof code === 'string' && 
                        code.trim().length > 0
                    );
                
                // 3. Call bulkInactiveCopyright API in batches (20 items per batch)
                if (userId && disclaimerService && validRefCodes.length > 0) {
                    const BATCH_SIZE = 20;
                    const batchPromises = [];
                    
                    // Split validRefCodes into batches
                    for (let i = 0; i < validRefCodes.length; i += BATCH_SIZE) {
                        const batch = validRefCodes.slice(i, i + BATCH_SIZE);
                        
                        const batchPromise = disclaimerService.bulkInactiveCopyright({
                            userId: userId,
                            copyrightRefCode: batch
                        }).catch(error => {
                            console.error(
                                `[LearnPad TOC] Failed to bulk inactive copyright batch ${Math.floor(i / BATCH_SIZE) + 1}:`,
                                error
                            );
                            // Return null to not break Promise.allSettled
                            return null;
                        });
                        
                        batchPromises.push(batchPromise);
                    }
                    
                    // Wait for all batches to complete
                    await Promise.allSettled(batchPromises).then(results => {
                        const failed = results.filter(r => r.status === 'rejected');
                        if (failed.length > 0) {
                            console.warn(
                                `[LearnPad TOC] ${failed.length} batch(es) failed to inactive copyright`
                            );
                        }
                    });
                }
                
                // 4. Delete boards from storage (after API completes)
                for (const boardId of this.selectedBoards) {
                    await this.storage.removeBoard(boardId);
                }

                // Clear selection
                this.selectedBoards = [];
                this.selectionMode = false;
                
                // Close confirmation modal
                this.closeConfirmModal();

                // Check if active board was deleted, switch to next available board
                const whiteboardManager = window.learnpadWhiteboard;
                if (whiteboardManager && whiteboardManager.activeBoard) {
                    const activeBoardId = whiteboardManager.activeBoard.boardId;
                    const activeBoardStillExists = this.storage.getBoardById(activeBoardId);
                    
                    // Active board was deleted, switch to first available board
                    if (!activeBoardStillExists) {
                        const allBoards = this.storage.getAllBoards();
                        if (allBoards.length > 0) {
                            const nextBoard = allBoards[0];
                            
                            // Close current whiteboard
                            whiteboardManager.closeWhiteboard();
                            
                            // Open next board with complaint status check
                            await whiteboardManager.openWhiteboard(nextBoard);
                        }
                    }
                }

                // Refresh TOC modal
                this.closeTOC();
                this.openTOC();
            } catch (error) {
                console.error('[LearnPad TOC] Delete failed:', error);
            } finally {
                this.isDeleting = false;
            }
        }

        /**
         * Toggle board selection
         * @param {string} boardId
         * @param {boolean} checked - Checkbox state (true = add, false = remove)
         */
        toggleBoardSelection(boardId, checked) {
            const index = this.selectedBoards.indexOf(boardId);
            
            if (checked && index === -1) {
                // Add to selection
                this.selectedBoards.push(boardId);
            } else if (!checked && index !== -1) {
                // Remove from selection
                this.selectedBoards.splice(index, 1);
            }
            
            this.updateActionBar();
            this.updateAllCheckboxes();
        }

        /**
         * Check if board is selected
         * @param {string} boardId
         * @returns {boolean}
         */
        isBoardSelected(boardId) {
            return this.selectedBoards.includes(boardId);
        }

        /**
         * Update all checkboxes state
         * CRITICAL: Use renderer.updateCheckboxes() method, NOT DOM query
         * (See copilot-instructions.md - Anti-patterns section)
         */
        updateAllCheckboxes() {
            if (this.renderer) {
                this.renderer.updateCheckboxes(this.selectedBoards);
            }
        }

        /**
         * Create search bar
         * @returns {HTMLElement}
         */
        createSearchBar() {
            const container = document.createElement('div');
            container.className = 'learnpad-toc-search';
            Object.assign(container.style, {
                padding: '16px 24px',
                borderBottom: '1px solid #e0e0e0',
                display: 'flex',
                gap: '12px',
                alignItems: 'center'
            });

            // Input wrapper with clear button and search icon
            const inputWrapper = document.createElement('div');
            Object.assign(inputWrapper.style, {
                flex: '1',
                position: 'relative',
                display: 'flex',
                alignItems: 'center'
            });

            const input = document.createElement('input');
            input.type = 'text';
            input.placeholder = this.getLabels().searchPlaceholder;
            input.value = this.searchText;
            Object.assign(input.style, {
                width: '100%',
                padding: '8px 48px 8px 12px', // เพิ่ม padding ขวาสำหรับ clear + search icon
                border: '1px solid #d9d9d9',
                borderRadius: '6px',
                fontSize: '14px',
                height: '38px',
                boxSizing: 'border-box'
            });

            // Clear button (X icon - อยู่ก่อน search icon)
            const clearBtn = document.createElement('button');
            clearBtn.type = 'button';
            clearBtn.innerHTML = '×';
            Object.assign(clearBtn.style, {
                position: 'absolute',
                right: '36px', // เว้นที่สำหรับ search icon
                background: 'transparent',
                border: 'none',
                fontSize: '20px',
                color: '#999',
                cursor: 'pointer',
                padding: '0',
                width: '20px',
                height: '20px',
                display: this.searchText ? 'flex' : 'none',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'color 0.2s'
            });

            clearBtn.addEventListener('mouseenter', () => {
                clearBtn.style.color = '#333';
            });
            clearBtn.addEventListener('mouseleave', () => {
                clearBtn.style.color = '#999';
            });
            clearBtn.addEventListener('click', () => {
                this.searchText = '';
                input.value = '';
                clearBtn.style.display = 'none';
                this.pageByGroup = {};
                this.renderBody();
            });

            // Search icon (ด้านขวาสุด - แสดงตลอดเวลา)
            const searchIcon = document.createElement('img');
            searchIcon.src = './learnpad/images/assets-search-board.svg';
            searchIcon.alt = 'search';
            Object.assign(searchIcon.style, {
                position: 'absolute',
                right: '12px',
                width: '16px',
                height: '16px',
                pointerEvents: 'none',
                opacity: '0.5'
            });

            // Search on input
            input.addEventListener('input', (e) => {
                this.searchText = e.target.value;
                clearBtn.style.display = this.searchText ? 'flex' : 'none';
                this.pageByGroup = {}; // Reset pagination on search
                this.renderBody();
            });

            inputWrapper.appendChild(input);
            inputWrapper.appendChild(clearBtn);
            inputWrapper.appendChild(searchIcon);
            container.appendChild(inputWrapper);
            
            // Page dropdown filter (on the right)
            const pageFilter = this.createPageFilterDropdown();
            container.appendChild(pageFilter);
            
            return container;
        }

        /**
         * Create body container
         * @returns {HTMLElement}
         */
        createBody() {
            const body = document.createElement('div');
            body.className = 'learnpad-toc-body';
            Object.assign(body.style, {
                flex: '1',
                overflow: 'auto',
                padding: '16px 24px'
            });

            this.bodyElement = body;
            this.renderBody();

            return body;
        }

        // ==================== Rendering ====================

        /**
         * Render body content with grouped boards using LearnpadBoardListRenderer
         */
        renderBody() {
            if (!this.bodyElement) return;

            // Clear existing content
            this.bodyElement.innerHTML = '';

            // Get all boards from storage
            let allBoards = this.storage.getAllBoards();
            
            // Apply slide filter if set (multi-select)
            if (this.filteredSlideKeys.length > 0) {
                allBoards = allBoards.filter(board => this.filteredSlideKeys.includes(board.keyPage));
            }

            // Create renderer instance with TOC-specific callbacks
            const renderer = new LearnpadBoardListRenderer({
                boards: allBoards,
                selectedBoards: this.selectedBoards,
                searchText: this.searchText,
                currentLanguage: this.currentLanguage,
                pageByGroup: this.pageByGroup,
                itemsPerPage: this.itemsPerPage,
                getLabels: () => this.getLabels(),
                
                // TOC-specific: Checkbox toggle callback
                onCheckboxChange: (boardId, checked) => {
                    this.toggleBoardSelection(boardId, checked);
                },
                
                // TOC-specific: Card click callback
                // CRITICAL: Always open board when clicking card (even in selection mode)
                // Checkbox handles selection separately via onCheckboxChange
                onCardClick: (board, slideKey) => {
                    this.handleBoardClick(board, slideKey);
                },
                
                // TOC-specific: Pagination callback
                onPageChange: (slideKey, newPage) => {
                    this.pageByGroup[slideKey] = newPage;
                }
            });

            // Keep renderer reference for updating checkboxes
            this.renderer = renderer;

            // Use renderer to create board list
            renderer.render(this.bodyElement);
            
            // CRITICAL: After render, sync checkbox state
            // Use requestAnimationFrame to ensure DOM is ready before updating
            if (this.selectedBoards.length > 0) {
                requestAnimationFrame(() => {
                    this.renderer.updateCheckboxes(this.selectedBoards);
                });
            }
        }

        // ==================== Event Handlers ====================

        /**
         * Handle board card click
         * @param {object} board
         * @param {string} slideKey
         */
        handleBoardClick(board, slideKey) {
// Get current slide to check if we need to navigate
            const currentSlideKey = this.getCurrentSlideKey();
            const targetSlideIndex = this.getSlideIndex(slideKey);
            
// Only attempt navigation if not already on the target slide
            if (currentSlideKey !== slideKey) {
// Try to navigate (may fail if slide DOM not loaded yet)
                try {
                    // Try multiple ways to find player container
                    let playerContainer = document.getElementById('coreSpr_888669390'); // Smart-PPT default
                    
                    // Fallback: Find any element with getCore method
                    if (!playerContainer || !playerContainer.getCore) {
                        const allElements = document.querySelectorAll('*');
                        for (const el of allElements) {
                            if (typeof el.getCore === 'function') {
                                playerContainer = el;
                                break;
                            }
                        }
                    }
                    
if (playerContainer && playerContainer.getCore) {
                        const core = playerContainer.getCore();
if (core && typeof core.gotoSlide === 'function') {
                            // Smart-PPT uses 0-based indexing
                            // slide1 = index 0, slide2 = index 1, etc.
                            const zeroBasedIndex = targetSlideIndex - 1;
                            
                            // Create a temporary dummy element (required by gotoSlide API)
                            const dummyElement = document.createElement('a');
                            dummyElement.href = '#';
                            
                            // Call processTriggerEffect first (like onclick handlers do)
                            if (typeof core.processTriggerEffect === 'function') {
                                core.processTriggerEffect(dummyElement);
                            }
                            
                            // Try to call gotoSlide with 0-based index
                            core.gotoSlide(zeroBasedIndex, dummyElement);
// Wait for slide change to complete before opening board
                            // Use longer delay and verify we're on correct slide
                            setTimeout(() => {
                                const finalSlideKey = this.getCurrentSlideKey();
if (finalSlideKey === slideKey) {
this.whiteboardManager.openWhiteboard(board);
                                } else {
                                    console.warn('[LearnPad TOC] Navigation ended on wrong slide:', finalSlideKey, 'expected:', slideKey);
                                    // Show notification
                                    const notificationMessage = this.currentLanguage === 'th' 
                                        ? `ไม่สามารถไปยังหน้า ${targetSlideIndex} ได้ กรุณาลองอีกครั้ง`
                                        : `Failed to navigate to slide ${targetSlideIndex}. Please try again.`;
                                    
                                    this.showNotification(notificationMessage, 'warning', 4000);
                                }
                            }, 1000); // Longer delay for slide transition
                            
                            return; // Don't continue to immediate open
                        } else {
                            console.warn('[LearnPad TOC] gotoSlide not available');
                        }
                    } else {
                        console.warn('[LearnPad TOC] Player container or getCore not available');
                    }
                } catch (error) {
                    console.warn('[LearnPad TOC] Navigation failed (slide may not be loaded yet):', error.message);
                    console.error('[LearnPad TOC] Full error:', error);
                    
                    // Show notification to user
                    const notificationMessage = this.currentLanguage === 'th' 
                        ? `กรุณาเลื่อนไปที่หน้า ${targetSlideIndex} ก่อน แล้วเปิด Board อีกครั้ง`
                        : `Please scroll to slide ${targetSlideIndex} first, then open the board again`;
                    
                    this.showNotification(notificationMessage, 'warning', 4000);
// Don't open whiteboard if navigation failed
                    return;
                }
            } else {
}
            
            // Don't close TOC modal - let it float above the board
            // User will close it manually (matches aksorn-tool behavior)

            // Open whiteboard immediately if already on target slide
            this.whiteboardManager.openWhiteboard(board);
        }

        /**
         * Toggle fullscreen mode
         */
        toggleFullscreen() {
            this.isFullscreen = !this.isFullscreen;
            
            const content = this.modal.querySelector('.learnpad-toc-content');
            const fullscreenBtn = this.modal.querySelector('button img[alt="fullscreen"]')?.parentElement || 
                                  this.modal.querySelector('button img[alt="minimize"]')?.parentElement;
            
            if (this.isFullscreen) {
                // Fullscreen mode - เต็มจอ
                this.itemsPerPage = 8; // Show 8 boards per page in fullscreen
                Object.assign(content.style, {
                    width: '100vw',
                    height: '100vh',
                    maxWidth: '100vw',
                    maxHeight: '100vh',
                    borderRadius: '0',
                    top: '0',
                    left: '0',
                    transform: 'none'
                });
                // Change to minimize button with text
                fullscreenBtn.innerHTML = `
                    <img src="./learnpad/images/minimize-screen.svg" alt="minimize" style="width: 18px; height: 18px; margin-right: 6px;">
                    <span style="font-size: 14px; color: #5C5E70;">${this.labels.minimize}</span>
                `;
            } else {
                // Normal mode - ขนาดปกติ
                this.itemsPerPage = 4; // Show 4 boards per page in normal mode
                Object.assign(content.style, {
                    width: '90%',
                    height: 'auto',
                    maxWidth: '1200px',
                    maxHeight: '85vh',
                    borderRadius: '8px',
                    top: '50%',
                    left: '50%',
                    transform: 'translate(-50%, -50%)'
                });
                // Change to fullscreen button with text
                fullscreenBtn.innerHTML = `
                    <img src="./learnpad/images/full-screen.svg" alt="fullscreen" style="width: 18px; height: 18px; margin-right: 6px;">
                    <span style="font-size: 14px; color: #5C5E70;">${this.labels.expand || 'ขยาย'}</span>
                `;
            }
            
            // CRITICAL: Recalculate pagination after itemsPerPage change
            // If currentPage exceeds new total pages, go to last page
            this.recalculatePagination();
            
            // Re-render board list with new itemsPerPage
            this.renderBody();
        }

        // ==================== Helpers ====================

        /**
         * Recalculate pagination after itemsPerPage change
         * Ensures currentPage doesn't exceed new total pages
         */
        recalculatePagination() {
            // Get all boards
            let allBoards = this.storage.getAllBoards();
            
            // Apply slide filter if set
            if (this.filteredSlideKeys.length > 0) {
                allBoards = allBoards.filter(board => this.filteredSlideKeys.includes(board.keyPage));
            }
            
            // Apply search filter
            if (this.searchText.trim()) {
                allBoards = this.filterBoardsBySearch(allBoards);
            }
            
            // Group boards by slide
            const groupedBoards = {};
            allBoards.forEach(board => {
                const slideKey = board.keyPage || '_ungrouped';
                if (!groupedBoards[slideKey]) {
                    groupedBoards[slideKey] = [];
                }
                groupedBoards[slideKey].push(board);
            });
            
            // For each group, check if currentPage exceeds new total pages
            Object.keys(groupedBoards).forEach(slideKey => {
                const boards = groupedBoards[slideKey];
                const totalPages = Math.ceil(boards.length / this.itemsPerPage);
                const currentPage = this.pageByGroup[slideKey] || 1;
                
                // If currentPage exceeds totalPages, go to last page
                if (currentPage > totalPages) {
                    this.pageByGroup[slideKey] = Math.max(1, totalPages);
                }
            });
        }

        /**
         * Filter boards by search text
         * @param {Array} boards
         * @returns {Array}
         */
        filterBoardsBySearch(boards) {
            if (!this.searchText.trim()) {
                return boards;
            }

            const query = this.searchText.toLowerCase();
            return boards.filter(board => {
                const name = (board.whiteboardName || '').toLowerCase();
                return name.includes(query);
            });
        }

        /**
         * Get slide name from key
         * @param {string} slideKey - e.g., 'slide1'
         * @returns {string}
         */
        getSlideName(slideKey) {
            if (slideKey === '_ungrouped') {
                return this.getLabels().ungrouped;
            }

            const index = this.getSlideIndex(slideKey);
            return `${this.getLabels().slide} ${index}`;
        }

        /**
         * Get slide index from key
         * @param {string} slideKey - e.g., 'slide1'
         * @returns {number} - Always returns >= 1
         */
        getSlideIndex(slideKey) {
            const match = slideKey.match(/slide(\d+)/);
            const index = match ? parseInt(match[1]) : 1;
            return Math.max(1, index); // Ensure minimum is 1 (prevent negative index)
        }

        /**
         * Get current slide key from Smart-PPT navigation
         * @returns {string} - e.g., 'slide2'
         */
        getCurrentSlideKey() {
            try {
                // Method 1: Try to get from navigation label (most reliable)
                const navLabel = document.querySelector('.navigation-controls__label');
                if (navLabel) {
                    const text = navLabel.textContent.trim(); // e.g., "2 of 56"
                    const match = text.match(/^(\d+)\s+of\s+\d+/);
                    if (match) {
                        const slideIndex = parseInt(match[1]);
return `slide${slideIndex}`;
                    }
                }

                // Method 2: Fallback to visible slide in playerView
                const playerView = document.querySelector('#playerView');
                if (playerView) {
                    const visibleSlide = playerView.querySelector('.slide:not([style*="display: none"])');
                    if (visibleSlide) {
                        const slideId = visibleSlide.id; // e.g., 'slide2'
return slideId;
                    }
                }

                console.warn('[LearnPad TOC] Could not detect current slide, defaulting to slide1');
                return 'slide1';
            } catch (error) {
                console.error('[LearnPad TOC] Error detecting current slide:', error);
                return 'slide1';
            }
        }

        /**
         * Get labels (i18n support)
         * Uses shared getLabels function from labels.js
         * @returns {object}
         */
        getLabels() {
            // Use TOC's locked language (from system, not whiteboard)
            const lang = this.currentLanguage || 'th';
            return window.LearnpadLabels.getLabels(lang);
        }

        /**
         * Show notification toast
         * @param {string} message
         * @param {string} type - 'success', 'error', 'warning', 'info'
         * @param {number} duration - Duration in ms (default: 3000)
         */
        showNotification(message, type = 'info', duration = 3000) {
            // Remove existing
            const existing = document.querySelector('.learnpad-toc-notification');
            if (existing) existing.remove();
            
            // Icon config
            const iconConfig = {
                success: { color: '#22C55E', symbol: '✔' },
                error: { color: '#E63946', symbol: '✕' },
                warning: { color: '#FFA940', symbol: '⚠' },
                info: { color: '#3B82F6', symbol: 'ℹ' }
            };
            const config = iconConfig[type] || iconConfig.info;
            
            // Create toast
            const toast = document.createElement('div');
            toast.className = 'learnpad-toc-notification';
            toast.style.cssText = `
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
                z-index: 2147483649;
                box-shadow: 0 4px 20px rgba(0, 0, 0, 0.15);
                display: flex;
                align-items: center;
                gap: 12px;
                animation: learnpad-toc-notification-in 0.3s ease-out;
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
            
            toast.appendChild(icon);
            toast.appendChild(messageText);
            
            // Add styles
            if (!document.querySelector('#learnpad-toc-notification-styles')) {
                const style = document.createElement('style');
                style.id = 'learnpad-toc-notification-styles';
                style.textContent = `
                    @keyframes learnpad-toc-notification-in {
                        from { opacity: 0; transform: translateX(-50%) translateY(-10px); }
                        to { opacity: 1; transform: translateX(-50%) translateY(0); }
                    }
                    @keyframes learnpad-toc-notification-out {
                        from { opacity: 1; transform: translateX(-50%) translateY(0); }
                        to { opacity: 0; transform: translateX(-50%) translateY(-10px); }
                    }
                `;
                document.head.appendChild(style);
            }
            
            document.body.appendChild(toast);
            
            setTimeout(() => {
                toast.style.animation = 'learnpad-toc-notification-out 0.3s ease-out';
                setTimeout(() => {
                    if (toast.parentNode) toast.parentNode.removeChild(toast);
                }, 300);
            }, duration);
        }

        // ==================== Cleanup ====================

        /**
         * Destroy TOC manager
         */
        destroy() {
            this.closeTOC();
}
    }

    // Export to global
    window.LearnpadTOCManager = LearnpadTOCManager;
})(window);
