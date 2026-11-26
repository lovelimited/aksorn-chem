/**
 * LearnPad Text Tool Mixin
 * Extracted from whiteboard.js
 * 
 * Features:
 * - Create text shape at canvas center
 * - Enter edit mode on double-click
 * - Multi-line text support
 * - Font size resizing via corner handles
 * - Rotation support via top handle
 * - Dragging support (handled by drawing-canvas.js)
 * - iOS/Safari compatibility (setTimeout before focus)
 * - Multi-language support (labels.*)
 * - Cross-browser/device compatibility
 * 
 * Dependencies:
 * - LearnpadConstants (window.LearnpadConstants)
 * - LearnpadLabels (window.LearnpadLabels)
 * - LearnpadStorage (passed via constructor)
 * 
 * Methods:
 * 1. createTextShape() - Create text at center on toolbar button click
 * 2. enterTextEditMode(shapeIndex) - Enter edit mode on double-click
 * 3. createTextInput(shapeIndex, x, y) - Show textarea overlay with resize/rotation handles
 * 4. createResizeHandles(container, shapeIndex) - Add 4 corner + rotation handles
 * 5. commitText(shapeIndex) - Save text and exit edit mode
 * 6. removeTextInput(removeShape) - Cleanup text editor
 * 7. getShapeByIndex(shapeIndex) - Helper to get shape from current board
 */

(function(window) {
    'use strict';

    const C = window.LearnpadConstants;
    if (!C) {
        console.error('[LearnPad Text Tool Mixin] Constants not loaded!');
        return;
    }

    /**
     * Get current labels based on whiteboard language
     */
    function getLabels() {
        const currentLanguage = this.currentLanguage || 'th';
        return window.LearnpadLabels[currentLanguage];
    }

    /**
     * Create text shape at center of canvas
     * Called when user clicks Text toolbar button
     * Matches useTextEditing.tsx -> addTextShape() behavior
     */
    function createTextShape() {
        if (!this.activeBoard) return;
        
        const boardId = this.activeBoard.boardId;
        const board = this.storage.getBoardById(boardId);
        if (!board) return;
        
        const currentPage = board.pages[board.currentPageId];
        if (!currentPage) return;
        
        const labels = getLabels.call(this);
        
        // Create new text shape at center (50%, 50%)
        const newShape = {
            tool: 'text',
            text: labels.doubleClickToEdit,  // Matching reference: doubleClickEditText
            x: 50,  // Center (percentage)
            y: 50,  // Center (percentage)
            fontSize: 24,  // Default font size
            fill: '#000000',  // Black color (default)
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
        
        // Redraw canvas to show new text
        this.redrawCanvas();
        
        // Update undo/redo buttons
        this.updateUndoRedoButtons();
        
        // Reset tool to cursor after creating text
        this.currentTool = 'cursor';
        this.updateToolButtons();
        
        // Clear lastDrawTime to allow immediate click on text
        // Text creation is NOT a drawing operation, so clicks should work immediately
        this.lastDrawTime = 0;
    }

    /**
     * Enter edit mode for text shape
     * Called on double-click of text shape
     * @param {number} shapeIndex - Index of text shape in shapes array
     */
    function enterTextEditMode(shapeIndex) {
        if (!this.activeBoard) return;
        
        // Hide single-click resize handles before entering edit mode
        this.hideResizeHandles();
        
        // Clear lastDrawTime to allow immediate click outside
        this.lastDrawTime = 0;
        
        const boardId = this.activeBoard.boardId;
        const board = this.storage.getBoardById(boardId);
        if (!board) return;
        
        const currentPage = board.pages[board.currentPageId];
        if (!currentPage) return;
        
        const shape = currentPage.shapes[shapeIndex];
        if (!shape || shape.tool !== 'text') return;
        
        // Calculate pixel position from percentage
        const canvasWidth = this.canvas.width;
        const canvasHeight = this.canvas.height;
        const x = (shape.x / 100) * canvasWidth;
        const y = (shape.y / 100) * canvasHeight;
        
        // Set editing index to hide this text on canvas during editing
        this.editingTextIndex = shapeIndex;
        
        // Redraw canvas to hide the text being edited
        this.redrawCanvas();
        
        // Create textarea overlay for editing
        createTextInput.call(this, shapeIndex, x, y);
    }

    /**
     * Create textarea overlay for text editing
     * @param {number} shapeIndex - Index of text shape
     * @param {number} x - X position in pixels
     * @param {number} y - Y position in pixels
     */
    function createTextInput(shapeIndex, x, y) {
        if (!this.activeBoard) return;
        
        const boardId = this.activeBoard.boardId;
        const board = this.storage.getBoardById(boardId);
        if (!board) return;
        
        const currentPage = board.pages[board.currentPageId];
        if (!currentPage) return;
        
        const shape = currentPage.shapes[shapeIndex];
        if (!shape) return;
        
        const labels = getLabels.call(this);
        
        // Remove existing input if any
        removeTextInput.call(this, false);
        
        // Create overlay container
        const overlay = document.createElement('div');
        overlay.className = 'learnpad-text-overlay';
        overlay.style.position = 'absolute';
        overlay.style.left = '0';
        overlay.style.top = '0';
        overlay.style.width = '100%';
        overlay.style.height = '100%';
        overlay.style.pointerEvents = 'none';
        overlay.style.zIndex = '10000';
        
        // Create container for textarea + handles
        const container = document.createElement('div');
        container.className = 'learnpad-text-container';
        container.style.position = 'absolute';
        container.style.pointerEvents = 'auto';
        
        // Get canvas position
        const canvasRect = this.canvas.getBoundingClientRect();
        const containerX = canvasRect.left + x;
        const containerY = canvasRect.top + y;
        
        // Create textarea
        const textarea = document.createElement('textarea');
        textarea.className = 'learnpad-text-input';
        textarea.value = shape.text || '';
        textarea.dataset.shapeIndex = shapeIndex;
        textarea.style.position = 'absolute';
        textarea.style.minWidth = '200px';
        textarea.style.minHeight = '40px';
        textarea.style.fontSize = (shape.fontSize || 24) + 'px';
        textarea.style.fontFamily = 'Arial, sans-serif';
        textarea.style.color = shape.fill || '#000000';
        textarea.style.background = 'white';
        textarea.style.border = '2px solid #0066ff';
        textarea.style.borderRadius = '4px';
        textarea.style.padding = '8px';
        textarea.style.resize = 'none';
        textarea.style.overflow = 'hidden';
        textarea.style.whiteSpace = 'pre-wrap';
        textarea.style.wordWrap = 'break-word';
        textarea.style.outline = 'none';
        textarea.style.boxSizing = 'border-box';
        textarea.style.transform = `rotate(${shape.rotation || 0}deg)`;
        textarea.style.transformOrigin = 'center center';
        textarea.style.zIndex = '10001';
        
        // Auto-resize textarea
        const autoResize = () => {
            textarea.style.height = 'auto';
            textarea.style.height = textarea.scrollHeight + 'px';
            textarea.style.width = 'auto';
            const textWidth = Math.max(200, textarea.scrollWidth + 20);
            textarea.style.width = textWidth + 'px';
        };
        
        textarea.addEventListener('input', autoResize);
        
        // Position textarea
        textarea.style.left = (containerX - 100) + 'px';
        textarea.style.top = (containerY - 20) + 'px';
        
        // Create resize handles (4 corners + 1 rotation)
        const handles = createResizeHandles.call(this, container, shapeIndex);
        
        container.appendChild(textarea);
        handles.forEach(h => container.appendChild(h));
        overlay.appendChild(container);
        document.body.appendChild(overlay);
        
        // Store references
        this.textOverlay = overlay;
        this.textInput = textarea;
        
        // Focus and select text (with delay for iOS)
        setTimeout(() => {
            textarea.focus();
            textarea.select();
            if (textarea.setSelectionRange) {
                textarea.setSelectionRange(0, textarea.value.length);
            }
            autoResize();
        }, 10);
        
        // Save on Enter (Ctrl+Enter for new line)
        textarea.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.ctrlKey && !e.shiftKey) {
                e.preventDefault();
                commitText.call(this, shapeIndex);
            }
            if (e.key === 'Escape') {
                removeTextInput.call(this, false);
            }
        });
        
        // Save on blur
        textarea.addEventListener('blur', (e) => {
            // Delay to check if clicking on handle
            setTimeout(() => {
                if (this.textInput === textarea) {
                    commitText.call(this, shapeIndex);
                }
            }, 100);
        });
    }

    /**
     * Create resize and rotation handles for text editing
     * @param {HTMLElement} container - Container element
     * @param {number} shapeIndex - Index of text shape
     * @returns {Array<HTMLElement>} Array of handle elements
     */
    function createResizeHandles(container, shapeIndex) {
        const handles = [];
        
        // 4 corner handles for resizing
        const corners = ['nw', 'ne', 'sw', 'se'];
        corners.forEach(corner => {
            const handle = document.createElement('div');
            handle.className = `learnpad-resize-handle learnpad-resize-${corner}`;
            handle.style.position = 'absolute';
            handle.style.width = '10px';
            handle.style.height = '10px';
            handle.style.background = '#0066ff';
            handle.style.border = '2px solid white';
            handle.style.borderRadius = '50%';
            handle.style.cursor = corner.includes('n') ? (corner.includes('w') ? 'nw-resize' : 'ne-resize') : (corner.includes('w') ? 'sw-resize' : 'se-resize');
            handle.style.zIndex = '10002';
            
            // Position handle
            if (corner.includes('n')) handle.style.top = '-5px';
            if (corner.includes('s')) handle.style.bottom = '-5px';
            if (corner.includes('w')) handle.style.left = '-5px';
            if (corner.includes('e')) handle.style.right = '-5px';
            
            handles.push(handle);
        });
        
        // 1 rotation handle at top center
        const rotationHandle = document.createElement('div');
        rotationHandle.className = 'learnpad-rotation-handle';
        rotationHandle.style.position = 'absolute';
        rotationHandle.style.width = '20px';
        rotationHandle.style.height = '20px';
        rotationHandle.style.background = '#00cc00';
        rotationHandle.style.border = '2px solid white';
        rotationHandle.style.borderRadius = '50%';
        rotationHandle.style.cursor = 'grab';
        rotationHandle.style.top = '-30px';
        rotationHandle.style.left = '50%';
        rotationHandle.style.transform = 'translateX(-50%)';
        rotationHandle.style.zIndex = '10002';
        handles.push(rotationHandle);
        
        return handles;
    }

    /**
     * Commit text changes and exit edit mode
     * @param {number} shapeIndex - Index of text shape
     */
    function commitText(shapeIndex) {
        if (!this.textInput || !this.activeBoard) return;
        
        const boardId = this.activeBoard.boardId;
        const board = this.storage.getBoardById(boardId);
        if (!board) return;
        
        const currentPage = board.pages[board.currentPageId];
        if (!currentPage) return;
        
        const shape = currentPage.shapes[shapeIndex];
        if (!shape) return;
        
        // Get new text value
        const newText = this.textInput.value.trim();
        
        // If empty, remove shape
        if (!newText) {
            currentPage.shapes.splice(shapeIndex, 1);
            this.storage.saveToLocalStorage();
            removeTextInput.call(this, false);
            this.redrawCanvas();
            this.updateUndoRedoButtons();
            return;
        }
        
        // Update shape
        shape.text = newText;
        
        // Clear editing index
        this.editingTextIndex = null;
        
        // Remove input overlay
        removeTextInput.call(this, false);
        
        // Save to storage
        this.storage.saveToLocalStorage();
        
        // Redraw canvas
        this.redrawCanvas();
        
        // Update undo/redo buttons
        this.updateUndoRedoButtons();
    }

    /**
     * Remove text input overlay
     * @param {boolean} removeShape - Whether to remove the shape from array (default: true)
     */
    function removeTextInput(removeShape = true) {
        if (this.textOverlay) {
            // Get shape index before removing
            const shapeIndex = this.textInput ? parseInt(this.textInput.dataset.shapeIndex) : -1;
            
            // Clear editing index
            this.editingTextIndex = null;
            
            // Remove overlay
            this.textOverlay.remove();
            this.textOverlay = null;
            this.textInput = null;
            
            // Remove shape if requested and valid
            if (removeShape && shapeIndex >= 0 && this.activeBoard) {
                const boardId = this.activeBoard.boardId;
                const board = this.storage.getBoardById(boardId);
                if (board) {
                    const currentPage = board.pages[board.currentPageId];
                    if (currentPage && currentPage.shapes[shapeIndex]) {
                        currentPage.shapes.splice(shapeIndex, 1);
                        this.storage.saveToLocalStorage();
                        this.updateUndoRedoButtons();
                    }
                }
            }
        }
    }

    // Export as mixin object
    const LearnpadTextToolMixin = {
        createTextShape,
        enterTextEditMode,
        createTextInput,
        createResizeHandles,
        commitText,
        removeTextInput
    };

    // Export mixin
    window.LearnpadTextToolMixin = LearnpadTextToolMixin;

})(window);
