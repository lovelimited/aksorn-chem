/**
 * LearnPad Link Utilities
 * Extracted from whiteboard.js - Phase 11
 * 
 * Link creation, editing, and click handling
 * Matches aksorn-tool/frontend/aksorn-render-web useTextEditing.tsx
 */

(function(window) {
    'use strict';

    window.LearnpadLinkUtils = {
        /**
         * Create link shape at center of canvas and open modal immediately
         * Called when user clicks Link toolbar button
         * Matches useTextEditing.tsx -> addLinkShape() behavior
         */
        createLinkShape() {
            if (!this.activeBoard) return;
            
            const boardId = this.activeBoard.boardId;
            const board = this.storage.getBoardById(boardId);
            if (!board) return;
            
            const currentPage = board.pages[board.currentPageId];
            if (!currentPage) return;
            
            // Create new link shape at center (50%, 50%) with placeholder text
            // Matching TextEdit behavior: show placeholder, don't open modal immediately
            const placeholderText = this.labels?.doubleClickToEdit || 'Double-click to edit';
            const newShape = {
                tool: 'link',
                displayName: placeholderText,  // Placeholder text
                url: '',  // Empty - indicates this is placeholder
                x: 50,  // Center (percentage)
                y: 50,  // Center (percentage)
                fontSize: 24,  // Default font size (matches text)
                fill: '#0000FF',  // Blue color (links are blue)
                keyOfPage: board.currentPageId,
                local: false,
                rotation: 0  // Default rotation
            };

            // Add shape to array
            currentPage.shapes.push(newShape);
            
            // Clear redo history when adding new shape
            this.setHistoryWhiteboard(boardId, board.currentPageId, []);
            
            // Save to localStorage (CRITICAL)
            this.storage.saveToLocalStorage();

            // Redraw canvas to show new link with placeholder
            this.redrawCanvas();
            
            // Update undo/redo buttons
            this.updateUndoRedoButtons();
            
            // Reset tool to cursor after creating link
            this.currentTool = 'cursor';
            this.updateToolButtons();
            
            // Clear lastDrawTime to allow immediate click on link
            this.lastDrawTime = 0;
        },

        /**
         * Open modal for editing link details
         * Called when creating new link or double-clicking existing link
         * Matches TextEditorOverlay.tsx modal behavior
         * @param {number} shapeIndex - Index of link shape in shapes array
         */
        openLinkModal(shapeIndex) {
            if (!this.activeBoard) return;
            
            const boardId = this.activeBoard.boardId;
            const board = this.storage.getBoardById(boardId);
            if (!board) return;
            
            const currentPage = board.pages[board.currentPageId];
            if (!currentPage) return;
            
            const shape = currentPage.shapes[shapeIndex];
            if (!shape || shape.tool !== 'link') return;
            
            // Hide any active resize handles before opening modal
            this.hideResizeHandles();
            this.hideContextMenu();
            
            // Create modal overlay
            const modalOverlay = document.createElement('div');
            modalOverlay.className = 'learnpad-link-modal-overlay';
            modalOverlay.style.position = 'fixed';
            modalOverlay.style.top = '0';
            modalOverlay.style.left = '0';
            modalOverlay.style.width = '100%';
            modalOverlay.style.height = '100%';
            modalOverlay.style.backgroundColor = 'rgba(0, 0, 0, 0.5)';
            modalOverlay.style.display = 'flex';
            modalOverlay.style.alignItems = 'center';
            modalOverlay.style.justifyContent = 'center';
            modalOverlay.style.zIndex = '999999';
            
            // Create modal container
            const modalContainer = document.createElement('div');
            modalContainer.className = 'learnpad-link-modal-container';
            modalContainer.style.background = 'white';
            modalContainer.style.borderRadius = '10px';
            modalContainer.style.padding = '24px';
            modalContainer.style.minWidth = '400px';
            modalContainer.style.maxWidth = '500px';
            modalContainer.style.boxShadow = '0 4px 12px rgba(0,0,0,0.15)';
            
            // Modal title
            const title = document.createElement('h3');
            title.style.margin = '0 0 20px 0';
            title.style.fontSize = '18px';
            title.style.fontWeight = '600';
            title.style.color = '#111827';
            title.textContent = this.labels.enterLinkDetails;
            modalContainer.appendChild(title);
            
            // Display name field
            const displayNameLabel = document.createElement('label');
            displayNameLabel.style.display = 'block';
            displayNameLabel.style.marginBottom = '16px';
            displayNameLabel.style.fontSize = '12px';
            displayNameLabel.style.color = '#111827';
            displayNameLabel.textContent = this.labels.linkTitle;
            
            const displayNameInput = document.createElement('input');
            displayNameInput.type = 'text';
            // Clear placeholder text when opening modal
            const isPlaceholder = !shape.url && shape.displayName === this.labels.doubleClickToEdit;
            displayNameInput.value = isPlaceholder ? '' : (shape.displayName || '');
            displayNameInput.placeholder = this.labels.linkTitlePlaceholder;
            displayNameInput.style.width = '100%';
            displayNameInput.style.marginTop = '4px';
            displayNameInput.style.padding = '8px 10px';
            displayNameInput.style.borderRadius = '8px';
            displayNameInput.style.border = '1px solid #d1d5db';
            displayNameInput.style.outline = 'none';
            displayNameInput.style.fontSize = '14px';
            displayNameInput.style.boxSizing = 'border-box';
            
            const displayNameError = document.createElement('div');
            displayNameError.style.color = '#ef4444';
            displayNameError.style.fontSize = '12px';
            displayNameError.style.marginTop = '4px';
            displayNameError.style.display = 'none';
            
            displayNameLabel.appendChild(displayNameInput);
            displayNameLabel.appendChild(displayNameError);
            modalContainer.appendChild(displayNameLabel);
            
            // URL field
            const urlLabel = document.createElement('label');
            urlLabel.style.display = 'block';
            urlLabel.style.marginBottom = '24px';
            urlLabel.style.fontSize = '12px';
            urlLabel.style.color = '#111827';
            urlLabel.textContent = this.labels.linkUrl;
            
            const urlInput = document.createElement('input');
            urlInput.type = 'text';
            urlInput.value = shape.url || '';
            urlInput.placeholder = this.labels.linkUrlPlaceholder;
            urlInput.style.width = '100%';
            urlInput.style.marginTop = '4px';
            urlInput.style.padding = '8px 10px';
            urlInput.style.borderRadius = '8px';
            urlInput.style.border = '1px solid #d1d5db';
            urlInput.style.outline = 'none';
            urlInput.style.fontSize = '14px';
            urlInput.style.boxSizing = 'border-box';
            
            const urlError = document.createElement('div');
            urlError.style.color = '#ef4444';
            urlError.style.fontSize = '12px';
            urlError.style.marginTop = '4px';
            urlError.style.display = 'none';
            
            urlLabel.appendChild(urlInput);
            urlLabel.appendChild(urlError);
            modalContainer.appendChild(urlLabel);
            
            // Button container
            const buttonContainer = document.createElement('div');
            buttonContainer.style.display = 'flex';
            buttonContainer.style.gap = '12px';
            buttonContainer.style.justifyContent = 'flex-end';
            
            // Cancel button
            const cancelBtn = document.createElement('button');
            cancelBtn.textContent = this.labels.cancel;
            cancelBtn.style.padding = '8px 16px';
            cancelBtn.style.borderRadius = '8px';
            cancelBtn.style.border = '1px solid #d1d5db';
            cancelBtn.style.background = 'white';
            cancelBtn.style.color = '#374151';
            cancelBtn.style.fontSize = '14px';
            cancelBtn.style.cursor = 'pointer';
            cancelBtn.style.fontWeight = '500';
            
            // Save button
            const saveBtn = document.createElement('button');
            saveBtn.textContent = this.labels.save;
            saveBtn.style.padding = '8px 16px';
            saveBtn.style.borderRadius = '8px';
            saveBtn.style.border = 'none';
            saveBtn.style.background = '#dc2626';
            saveBtn.style.color = 'white';
            saveBtn.style.fontSize = '14px';
            saveBtn.style.cursor = 'pointer';
            saveBtn.style.fontWeight = '500';
            saveBtn.disabled = true; // Initially disabled
            saveBtn.style.opacity = '0.5';
            
            buttonContainer.appendChild(cancelBtn);
            buttonContainer.appendChild(saveBtn);
            modalContainer.appendChild(buttonContainer);
            modalOverlay.appendChild(modalContainer);
            
            // Validation function
            const validateInputs = () => {
                const displayName = displayNameInput.value.trim();
                const url = urlInput.value.trim();
                
                let displayNameValid = true;
                let urlValid = true;
                
                // Validate display name (required)
                if (!displayName) {
                    displayNameError.textContent = this.labels.linkTitleRequired;
                    displayNameError.style.display = 'block';
                    displayNameValid = false;
                } else {
                    displayNameError.style.display = 'none';
                    displayNameValid = true;
                }
                
                // Validate URL (required and must be valid URL)
                if (!url) {
                    urlError.textContent = this.labels.linkUrlRequired;
                    urlError.style.display = 'block';
                    urlValid = false;
                } else {
                    try {
                        new URL(url);
                        urlError.style.display = 'none';
                        urlValid = true;
                    } catch (e) {
                        urlError.textContent = this.labels.linkUrlInvalid;
                        urlError.style.display = 'block';
                        urlValid = false;
                    }
                }
                
                return displayNameValid && urlValid;
            };
            
            // Update save button state
            const updateSaveButton = () => {
                const isValid = validateInputs();
                saveBtn.disabled = !isValid;
                saveBtn.style.opacity = isValid ? '1' : '0.5';
                saveBtn.style.cursor = isValid ? 'pointer' : 'not-allowed';
            };
            
            // Input change handlers
            displayNameInput.addEventListener('input', updateSaveButton);
            urlInput.addEventListener('input', updateSaveButton);
            
            // Cancel button handler
            cancelBtn.addEventListener('click', () => {
                document.body.removeChild(modalOverlay);
            });
            
            // Save button handler
            saveBtn.addEventListener('click', () => {
                if (!validateInputs()) return;
                
                // Update shape with new values
                shape.displayName = displayNameInput.value.trim();
                shape.url = urlInput.value.trim();
                
                // Save to localStorage
                this.storage.saveToLocalStorage();
                
                // Redraw canvas
                this.redrawCanvas();
                
                // Close modal
                document.body.removeChild(modalOverlay);
            });
            
            // Close on overlay click
            modalOverlay.addEventListener('click', (e) => {
                if (e.target === modalOverlay) {
                    document.body.removeChild(modalOverlay);
                }
            });
            
            // Append to body (fullscreen modal)
            document.body.appendChild(modalOverlay);
            
            // Focus display name input
            setTimeout(() => displayNameInput.focus(), 10);
            
            // Initial validation
            updateSaveButton();
        },

        /**
         * Open URL in new tab when link is clicked
         * @param {number} shapeIndex - Index of link shape
         */
        handleLinkClick(shapeIndex) {
            if (!this.activeBoard) return;
            
            const boardId = this.activeBoard.boardId;
            const board = this.storage.getBoardById(boardId);
            if (!board) return;
            
            const currentPage = board.pages[board.currentPageId];
            if (!currentPage) return;
            
            const shape = currentPage.shapes[shapeIndex];
            if (!shape || shape.tool !== 'link' || !shape.url) return;
            
            // Open URL in new tab
            window.open(shape.url, '_blank', 'noopener,noreferrer');
        }
    };

})(window);
