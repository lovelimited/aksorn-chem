/**
 * LearnPad Text Tool Mixin
 * Complete implementation from whiteboard.js.backup
 * 
 * Features:
 * - Create text shape at canvas center
 * - Enter edit mode on double-click
 * - 4-corner resize handles (change fontSize, not box size)
 * - Rotation handle at top with connecting line
 * - Auto-resize width based on content
 * - Drag support (handled by drawing-canvas.js)
 * - iOS/Safari compatibility
 * - Multi-language support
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
     */
    function createTextShape() {
        if (!this.activeBoard) return;
        
        const boardId = this.activeBoard.boardId;
        const board = this.storage.getBoardById(boardId);
        if (!board) return;
        
        const currentPage = board.pages[board.currentPageId];
        if (!currentPage) return;
        
        const labels = getLabels.call(this);
        
        const newShape = {
            tool: 'text',
            text: labels.doubleClickToEdit,
            x: 50,
            y: 50,
            fontSize: 24,
            fill: '#000000',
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
     * Enter edit mode for text shape
     */
    function enterTextEditMode(shapeIndex) {
        if (!this.activeBoard) return;
        
        this.hideResizeHandles();
        this.lastDrawTime = 0;
        
        const boardId = this.activeBoard.boardId;
        const board = this.storage.getBoardById(boardId);
        if (!board) return;
        
        const currentPage = board.pages[board.currentPageId];
        if (!currentPage) return;
        
        const shape = currentPage.shapes[shapeIndex];
        if (!shape || shape.tool !== 'text') return;
        
        const canvasWidth = this.canvas.width;
        const canvasHeight = this.canvas.height;
        const x = (shape.x / 100) * canvasWidth;
        const y = (shape.y / 100) * canvasHeight;
        
        this.editingTextIndex = shapeIndex;
        this.redrawCanvas();
        createTextInput.call(this, shapeIndex, x, y);
    }

    /**
     * Create textarea overlay for text editing (DOUBLE-CLICK MODE)
     * CRITICAL: NO RESIZE HANDLES - handles shown on single-click only (handled by resize-handles.js)
     */
    function createTextInput(shapeIndex, x, y) {
        if (this.textOverlay) {
            removeTextInput.call(this, false);
        }
        
        if (!this.activeBoard) return;
        
        const boardId = this.activeBoard.boardId;
        const board = this.storage.getBoardById(boardId);
        if (!board) return;
        
        const currentPage = board.pages[board.currentPageId];
        if (!currentPage) return;
        
        const shape = currentPage.shapes[shapeIndex];
        if (!shape || shape.tool !== 'text') return;
        
        const canvasWidth = this.canvas.width;
        const canvasHeight = this.canvas.height;
        
        // Create overlay container
        this.textOverlay = document.createElement('div');
        this.textOverlay.className = 'learnpad-wb-text-overlay';
        this.textOverlay.style.position = 'absolute';
        this.textOverlay.style.left = x + 'px';
        this.textOverlay.style.top = y + 'px';
        const rotation = shape.rotation || 0;
        this.textOverlay.style.transform = `translate(-50%, -50%) rotate(${rotation}deg)`;
        this.textOverlay.style.transformOrigin = 'center center';
        this.textOverlay.style.zIndex = '10001';
        this.textOverlay.style.pointerEvents = 'auto';
        
        // Create textarea
        this.textInput = document.createElement('textarea');
        this.textInput.className = 'learnpad-wb-text-input';
        this.textInput.value = shape.text || '';
        this.textInput.placeholder = 'Type text...';
        this.textInput.style.position = 'relative';
        this.textInput.style.fontSize = shape.fontSize + 'px';
        this.textInput.style.lineHeight = '1.2';
        this.textInput.style.fontFamily = 'Arial, sans-serif';
        this.textInput.style.color = shape.fill;
        this.textInput.style.background = 'transparent';
        this.textInput.style.border = 'none';
        this.textInput.style.outline = '2px solid #1890ff';
        this.textInput.style.outlineOffset = '0px';
        this.textInput.style.padding = '2px';
        this.textInput.style.margin = '0';
        this.textInput.style.boxSizing = 'content-box';
        this.textInput.style.minWidth = '20px';
        this.textInput.style.minHeight = '20px';
        this.textInput.style.maxWidth = (canvasWidth * 0.8) + 'px';
        this.textInput.style.resize = 'none';
        this.textInput.style.overflow = 'hidden';
        this.textInput.style.whiteSpace = 'pre-wrap';
        this.textInput.style.wordWrap = 'break-word';
        this.textInput.style.cursor = 'text';
        this.textInput.style.userSelect = 'text';
        this.textInput.style.WebkitUserSelect = 'text';
        this.textInput.style.touchAction = 'auto';
        
        this.textInput.dataset.shapeIndex = shapeIndex;
        
        // Auto-resize function
        const autoResize = () => {
            const text = this.textInput.value || this.textInput.placeholder;
            const lines = text.split('\n');
            const lineCount = Math.max(1, lines.length);
            const fontSize = parseInt(this.textInput.style.fontSize) || 24;
            const lineHeight = 1.2;
            
            const contentHeight = fontSize * lineHeight * lineCount;
            this.textInput.style.height = contentHeight + 'px';
            
            if (text) {
                const tempSpan = document.createElement('span');
                tempSpan.style.fontSize = fontSize + 'px';
                tempSpan.style.fontFamily = 'Arial, sans-serif';
                tempSpan.style.lineHeight = '1.2';
                tempSpan.style.visibility = 'hidden';
                tempSpan.style.position = 'absolute';
                tempSpan.style.whiteSpace = 'pre';
                tempSpan.textContent = text;
                document.body.appendChild(tempSpan);
                const textWidth = tempSpan.offsetWidth + 4;
                document.body.removeChild(tempSpan);
                
                const maxW = canvasWidth * 0.8;
                const newWidth = Math.min(Math.max(50, textWidth), maxW);
                this.textInput.style.width = newWidth + 'px';
                this.textInput.style.padding = '2px';
            }
        };
        
        // Event handlers
        this.textInput.addEventListener('input', (e) => {
            const shape = currentPage.shapes[shapeIndex];
            if (shape) {
                shape.text = e.target.value;
            }
            autoResize();
        });
        
        this.textInput.addEventListener('blur', () => {
            setTimeout(() => {
                commitText.call(this, shapeIndex);
            }, 100);
        });
        
        this.textInput.addEventListener('keydown', (e) => {
            if (e.key === 'Backspace' || e.key === 'Delete') {
                e.stopPropagation();
                return;
            }
            
            if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                commitText.call(this, shapeIndex);
            } else if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                e.stopPropagation();
                commitText.call(this, shapeIndex);
            }
            e.stopPropagation();
        });
        
        this.textInput.addEventListener('pointerdown', (e) => e.stopPropagation());
        this.textInput.addEventListener('pointermove', (e) => e.stopPropagation());
        this.textInput.addEventListener('pointerup', (e) => e.stopPropagation());
        
        this.textOverlay.appendChild(this.textInput);
        
        // NO createResizeHandles() call here!
        // Resize handles shown on single-click only (handled by resize-handles.js)
        // Double-click = edit mode = textarea only, NO handles!
        
        const canvasArea = this.canvas.parentElement;
        if (canvasArea) {
            canvasArea.appendChild(this.textOverlay);
        }
        
        setTimeout(() => {
            this.textInput.focus();
            autoResize();
        }, 10);
    }

    // REMOVED: createResizeHandles() and getShapeByIndex()
    // Resize handles are managed by resize-handles.js, not text-tool.js
    // Single-click shows handles (via showResizeHandles)
    // Double-click shows textarea only (NO handles)

    /**
     * Commit text and exit edit mode
     */
    function commitText(shapeIndex) {
        if (!this.textInput || !this.activeBoard) {
            removeTextInput.call(this, false);
            return;
        }
        
        const boardId = this.activeBoard.boardId;
        const board = this.storage.getBoardById(boardId);
        if (!board) {
            removeTextInput.call(this, false);
            return;
        }
        
        const currentPage = board.pages[board.currentPageId];
        if (!currentPage) {
            removeTextInput.call(this, false);
            return;
        }
        
        const shape = currentPage.shapes[shapeIndex];
        if (!shape) {
            removeTextInput.call(this, false);
            return;
        }
        
        const newText = this.textInput.value.trim();
        
        if (!newText) {
            currentPage.shapes.splice(shapeIndex, 1);
            this.storage.saveToLocalStorage();
            removeTextInput.call(this, false);
            this.redrawCanvas();
            this.updateUndoRedoButtons();
            return;
        }
        
        shape.text = newText;
        this.editingTextIndex = null;
        removeTextInput.call(this, false);
        this.storage.saveToLocalStorage();
        this.redrawCanvas();
        this.updateUndoRedoButtons();
    }

    /**
     * Remove text input overlay
     */
    function removeTextInput(removeShape = true) {
        if (this.textOverlay) {
            const shapeIndex = this.textInput ? parseInt(this.textInput.dataset.shapeIndex) : -1;
            
            this.editingTextIndex = null;
            this.textOverlay.remove();
            this.textOverlay = null;
            this.textInput = null;
            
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

    // Export as mixin
    const LearnpadTextToolMixin = {
        createTextShape,
        enterTextEditMode,
        createTextInput,  // Used by enterTextEditMode
        commitText,
        removeTextInput
    };

    window.LearnpadTextToolMixin = LearnpadTextToolMixin;

})(window);
