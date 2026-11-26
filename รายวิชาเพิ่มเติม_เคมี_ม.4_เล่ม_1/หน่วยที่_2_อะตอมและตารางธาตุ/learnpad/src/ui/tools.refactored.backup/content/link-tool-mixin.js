/**
 * LearnPad Link Tool Mixin
 * Extracted from whiteboard.js.backup
 * 
 * Methods exported as mixin for whiteboard-core.js
 */

(function(window) {
    'use strict';

    /**
     * Get current labels
     */
    function getLabels() {
        const currentLanguage = this.currentLanguage || 'th';
        return window.LearnpadLabels[currentLanguage];
    }

    /**
     * Create link shape at center
     * Called from toolbar button
     */
    function createLinkShape() {
        if (!this.activeBoard) return;
        
        const boardId = this.activeBoard.boardId;
        const board = this.storage.getBoardById(boardId);
        if (!board) return;
        
        const currentPage = board.pages[board.currentPageId];
        if (!currentPage) return;
        
        const labels = getLabels.call(this);
        const placeholderText = labels?.doubleClickToEdit || 'Double-click to edit';
        
        const newShape = {
            tool: 'link',
            displayName: placeholderText,
            url: '',
            x: 50,
            y: 50,
            fontSize: 24,
            fill: '#0000FF',
            keyOfPage: board.currentPageId,
            local: false,
            rotation: 0
        };
        
        currentPage.shapes.push(newShape);
        this.setHistoryWhiteboard(boardId, board.currentPageId, []);
        this.storage.saveToLocalStorage();
        this.redrawCanvas();
        this.updateUndoRedoButtons();
        this.currentTool = 'cursor';
        this.updateToolButtons();
        this.lastDrawTime = 0;
    }

    /**
     * Open link editing modal
     * @param {number} shapeIndex - Index of link shape
     */
    function openLinkModal(shapeIndex) {
        if (!this.activeBoard) return;
        
        const boardId = this.activeBoard.boardId;
        const board = this.storage.getBoardById(boardId);
        if (!board) return;
        
        const currentPage = board.pages[board.currentPageId];
        if (!currentPage) return;
        
        const shape = currentPage.shapes[shapeIndex];
        if (!shape || shape.tool !== 'link') return;
        
        this.hideResizeHandles();
        this.hideContextMenu();
        
        const labels = getLabels.call(this);
        
        // Create modal
        const modalOverlay = document.createElement('div');
        modalOverlay.className = 'learnpad-link-modal-overlay';
        modalOverlay.style.cssText = `
            position: fixed; top: 0; left: 0; width: 100%; height: 100%;
            background-color: rgba(0, 0, 0, 0.5); display: flex;
            align-items: center; justify-content: center; z-index: 999999;
        `;
        
        const modalContainer = document.createElement('div');
        modalContainer.style.cssText = `
            background: white; border-radius: 10px; padding: 24px;
            min-width: 400px; max-width: 500px; box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        `;
        
        const title = document.createElement('h3');
        title.textContent = labels.editLink || 'Edit Link';
        title.style.cssText = 'margin: 0 0 20px 0; font-size: 18px; font-weight: 600; color: #111827;';
        modalContainer.appendChild(title);
        
        // Display Name Input
        const displayNameLabel = document.createElement('div');
        displayNameLabel.style.cssText = 'margin-bottom: 16px;';
        
        const displayNameText = document.createElement('label');
        displayNameText.textContent = labels.linkDisplayName || 'Display Name';
        displayNameText.style.cssText = 'display: block; margin-bottom: 8px; font-size: 14px; font-weight: 500; color: #374151;';
        displayNameLabel.appendChild(displayNameText);
        
        const displayNameInput = document.createElement('input');
        displayNameInput.type = 'text';
        displayNameInput.value = shape.displayName || '';
        displayNameInput.placeholder = labels.enterDisplayName || 'Enter display name';
        displayNameInput.style.cssText = `
            width: 100%; padding: 8px 12px; border: 1px solid #d1d5db;
            border-radius: 8px; font-size: 14px; box-sizing: border-box;
        `;
        displayNameLabel.appendChild(displayNameInput);
        
        const displayNameError = document.createElement('div');
        displayNameError.style.cssText = 'color: #ef4444; font-size: 12px; margin-top: 4px; display: none;';
        displayNameLabel.appendChild(displayNameError);
        modalContainer.appendChild(displayNameLabel);
        
        // URL Input
        const urlLabel = document.createElement('div');
        urlLabel.style.cssText = 'margin-bottom: 16px;';
        
        const urlText = document.createElement('label');
        urlText.textContent = labels.linkUrl || 'URL';
        urlText.style.cssText = 'display: block; margin-bottom: 8px; font-size: 14px; font-weight: 500; color: #374151;';
        urlLabel.appendChild(urlText);
        
        const urlInput = document.createElement('input');
        urlInput.type = 'url';
        urlInput.value = shape.url || '';
        urlInput.placeholder = labels.enterUrl || 'Enter URL';
        urlInput.style.cssText = `
            width: 100%; padding: 8px 12px; border: 1px solid #d1d5db;
            border-radius: 8px; font-size: 14px; box-sizing: border-box;
        `;
        urlLabel.appendChild(urlInput);
        
        const urlError = document.createElement('div');
        urlError.style.cssText = 'color: #ef4444; font-size: 12px; margin-top: 4px; display: none;';
        urlLabel.appendChild(urlError);
        modalContainer.appendChild(urlLabel);
        
        // Buttons
        const buttonContainer = document.createElement('div');
        buttonContainer.style.cssText = 'display: flex; gap: 12px; justify-content: flex-end;';
        
        const cancelBtn = document.createElement('button');
        cancelBtn.textContent = labels.cancel || 'Cancel';
        cancelBtn.style.cssText = `
            padding: 8px 16px; border-radius: 8px; border: 1px solid #d1d5db;
            background: white; color: #374151; font-size: 14px; cursor: pointer; font-weight: 500;
        `;
        
        const saveBtn = document.createElement('button');
        saveBtn.textContent = labels.save || 'Save';
        saveBtn.style.cssText = `
            padding: 8px 16px; border-radius: 8px; border: none;
            background: #ED1C24; color: white; font-size: 14px; cursor: pointer; font-weight: 500;
        `;
        
        buttonContainer.appendChild(cancelBtn);
        buttonContainer.appendChild(saveBtn);
        modalContainer.appendChild(buttonContainer);
        
        // Event handlers
        cancelBtn.addEventListener('click', () => modalOverlay.remove());
        
        saveBtn.addEventListener('click', () => {
            const displayName = displayNameInput.value.trim();
            const url = urlInput.value.trim();
            
            if (!displayName) {
                displayNameError.textContent = labels.errorTitleRequired || 'Display name required';
                displayNameError.style.display = 'block';
                displayNameInput.style.border = '1px solid #ef4444';
                setTimeout(() => displayNameInput.focus(), 10);
                return;
            }
            
            if (!validateUrl(url)) {
                urlError.textContent = labels.errorUrlInvalid || 'Invalid URL';
                urlError.style.display = 'block';
                urlInput.style.border = '1px solid #ef4444';
                setTimeout(() => urlInput.focus(), 10);
                return;
            }
            
            shape.displayName = displayName;
            shape.url = url;
            this.storage.saveToLocalStorage();
            this.redrawCanvas();
            modalOverlay.remove();
        });
        
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') cancelBtn.click();
            else if (e.key === 'Enter') saveBtn.click();
        };
        displayNameInput.addEventListener('keydown', handleKeyDown);
        urlInput.addEventListener('keydown', handleKeyDown);
        
        modalOverlay.appendChild(modalContainer);
        document.body.appendChild(modalOverlay);
        
        setTimeout(() => displayNameInput.focus(), 10);
    }

    /**
     * Handle link click (open in new tab)
     * @param {number} shapeIndex - Index of link shape
     */
    function handleLinkClick(shapeIndex) {
        if (!this.activeBoard) return;
        
        const boardId = this.activeBoard.boardId;
        const board = this.storage.getBoardById(boardId);
        if (!board) return;
        
        const currentPage = board.pages[board.currentPageId];
        if (!currentPage) return;
        
        const shape = currentPage.shapes[shapeIndex];
        if (!shape || shape.tool !== 'link' || !shape.url) return;
        
        window.open(shape.url, '_blank', 'noopener,noreferrer');
    }

    /**
     * Validate URL format
     * @param {string} url - URL to validate
     * @returns {boolean} True if valid
     */
    function validateUrl(url) {
        if (!url || !url.trim()) return false;
        try {
            new URL(url);
            return true;
        } catch (e) {
            return false;
        }
    }

    // Export as mixin
    const LearnpadLinkToolMixin = {
        createLinkShape,
        openLinkModal,
        handleLinkClick,
        validateUrl
    };

    window.LearnpadLinkToolMixin = LearnpadLinkToolMixin;

})(window);
