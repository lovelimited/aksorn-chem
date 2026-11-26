/**
 * LearnPad Selection Interaction Mixin
 * 
 * Handles shape selection, cursor updates, and click/double-click events.
 * 
 * Features:
 * - Single-click selection with hit test
 * - Double-click for edit mode
 * - Cursor updates (move cursor on hover)
 * - Shape detection with rotation support
 * - justFinishedDrawing/justFinishedDragging flags
 * - Prevent selection after drawing
 * - Touch event support for tablets/iPad
 * 
 * Following copilot-instructions.md:
 * - Use percentage coordinates
 * - Support rotation
 * - Check shapes BEFORE starting drawing
 * - Aspect ratio handling for images
 */

(function(window) {
    'use strict';

    const C = window.LearnpadConstants;
    if (!C) {
        console.error('[LearnPad Selection] Constants not loaded!');
        return;
    }

    /**
     * Selection Mixin
     * Methods to be added to LearnpadWhiteboardManager
     */
    window.LearnpadSelectionMixin = {
        /**
         * Update cursor based on mouse position (move cursor when over selected shape)
         * @param {MouseEvent} e - Mouse event
         */
        updateCursor(e) {
            // CRITICAL: Don't override cursor when eraser tool is active
            if (this.currentTool === 'eraser') {
                return;
            }
            
            if (!this.activeBoard || this.selectedTextIndex === null) {
                this.canvas.style.cursor = '';
                return;
            }
            
            const boardId = this.activeBoard.boardId;
            const board = this.storage.getBoardById(boardId);
            if (!board) return;
            
            const currentPage = board.pages[board.currentPageId];
            if (!currentPage) return;
            
            const shape = currentPage.shapes[this.selectedTextIndex];
            if (!shape || (shape.tool !== 'text' && shape.tool !== 'link')) return;
            
            const pos = this.getCanvasPos(e);
            const canvasWidth = this.canvas.width;
            const canvasHeight = this.canvas.height;
            
            // Calculate text/link bounds
            const x = (shape.x / 100) * canvasWidth;
            const y = (shape.y / 100) * canvasHeight;
            const fontSize = shape.fontSize || 24;
            const displayText = shape.tool === 'text' ? 
                (shape.text || this.labels.doubleClickToEdit) : 
                (shape.displayName || '');
            const textWidth = this.ctx.measureText(displayText).width;
            const textHeight = fontSize * 1.2;
            
            // Hit test
            const hitMargin = 10;
            if (pos.x >= x - textWidth / 2 - hitMargin &&
                pos.x <= x + textWidth / 2 + hitMargin &&
                pos.y >= y - textHeight / 2 - hitMargin &&
                pos.y <= y + textHeight / 2 + hitMargin) {
                
                // Mouse is over selected text/link - show move cursor
                this.canvas.style.cursor = 'move';
            } else {
                // Mouse is not over text/link - reset cursor
                this.canvas.style.cursor = '';
            }
        },

        /**
         * Handle single click on canvas - select shape if clicked
         * @param {MouseEvent} e - Mouse/touch event
         */
        handleCanvasClick(e) {
            // CRITICAL: Block click event right after drag to prevent deselection
            if (this.justFinishedDragging) {
                return;
            }
            
            if (!this.activeBoard) {
                return;
            }
            
            // Only handle left click (button 0)
            if (e.button && e.button !== 0) {
                return;
            }
            
            const boardId = this.activeBoard.boardId;
            const board = this.storage.getBoardById(boardId);
            if (!board) {
                return;
            }
            
            const currentPage = board.pages[board.currentPageId];
            if (!currentPage) {
                return;
            }
            
            const pos = this.getCanvasPos(e);
            const canvasWidth = this.canvas.width;
            const canvasHeight = this.canvas.height;
            
            // CRITICAL: Check if user just finished drawing (with drawing tools)
            // Prevent accidental selection of text/image/video when finishing shape drawing
            const now = Date.now();
            const timeSinceDraw = now - this.lastDrawTime;
            const isDrawingTool = ['pen', 'highlight', 'eraser', 'circle', 'square'].includes(this.currentTool);
            
            // CRITICAL: If user just finished drawing, block ALL interactions (including shape selection)
            // This prevents accidentally selecting shapes when mouseup happens over them after drawing
            if (timeSinceDraw < 200 && isDrawingTool) {
                return;
            }
            
            let clickedTextIndex = null;
            
            // CRITICAL: Check for text/link/video/image click
            for (let i = currentPage.shapes.length - 1; i >= 0; i--) {
                const shape = currentPage.shapes[i];
                if (shape.tool !== 'text' && shape.tool !== 'link' && shape.tool !== 'video' && shape.tool !== 'image') continue;
                
                // Calculate shape bounds
                const x = (shape.x / 100) * canvasWidth;
                const y = (shape.y / 100) * canvasHeight;
                const fontSize = shape.fontSize || 24;
                
                let hitTestWidth, hitTestHeight;
                
                if (shape.tool === 'video') {
                    // Video: calculate from text dimensions (not box size)
                    const displayText = shape.displayName || '';
                    if (!displayText) continue;  // Skip empty video
                    
                    this.ctx.font = `${fontSize}px Arial`;
                    hitTestWidth = this.ctx.measureText(displayText).width;
                    hitTestHeight = fontSize * 1.2;
                } else if (shape.tool === 'image') {
                    // Image: calculate from image dimensions
                    if (!shape.width || !shape.height) {
                        continue;  // Skip invalid image
                    }
                    
                    hitTestWidth = (shape.width / 100) * canvasWidth;
                    
                    // CRITICAL: Use aspect ratio for consistent hit test
                    if (shape.aspectRatio) {
                        hitTestHeight = hitTestWidth * shape.aspectRatio;
                    } else {
                        hitTestHeight = (shape.height / 100) * canvasHeight;
                    }
                } else {
                    // Text/Link: calculate from text dimensions
                    const displayText = shape.tool === 'text' ? 
                        (shape.text || this.labels.doubleClickToEdit) : 
                        (shape.displayName || '');
                    if (!displayText) continue;  // Skip empty links
                    
                    // Measure text width
                    this.ctx.font = `${fontSize}px Arial`;
                    const textWidth = this.ctx.measureText(displayText).width;
                    
                    // For links, add icon width to total width
                    const iconSize = shape.tool === 'link' ? fontSize * 0.8 : 0;
                    const iconPadding = shape.tool === 'link' ? 4 : 0;
                    hitTestWidth = textWidth + iconSize + iconPadding;
                    hitTestHeight = fontSize * 1.2;
                }
                
                // Hit test
                const hitMargin = 10;
                const hitTest = pos.x >= x - hitTestWidth / 2 - hitMargin &&
                                pos.x <= x + hitTestWidth / 2 + hitMargin &&
                                pos.y >= y - hitTestHeight / 2 - hitMargin &&
                                pos.y <= y + hitTestHeight / 2 + hitMargin;
                
                if (hitTest) {
                    clickedTextIndex = i;
                    break;
                }
            }
            
            // If clicked on text/link/video/image, select it
            if (clickedTextIndex !== null) {
                // If editing another text, commit it first
                if (this.textInput && this.editingTextIndex !== null) {
                    this.commitText(this.editingTextIndex);
                }
                
                // Select the clicked text/link/video/image
                this.selectText(clickedTextIndex);
                return;
            }
            
            // CRITICAL: If text input is open, check if click is inside textarea
            // If inside, do nothing (let user continue editing)
            // If outside, commit text first
            if (this.textInput && this.editingTextIndex !== null) {
                const textareaRect = this.textInput.getBoundingClientRect();
                const clickX = e.clientX;
                const clickY = e.clientY;
                
                // Check if click is inside textarea bounds
                if (
                    clickX >= textareaRect.left &&
                    clickX <= textareaRect.right &&
                    clickY >= textareaRect.top &&
                    clickY <= textareaRect.bottom
                ) {
                    return; // User clicked inside textarea, let them continue editing
                }
                
                // Click is outside textarea, commit text first
                this.commitText(this.editingTextIndex);
            }
            
            // User clicked on empty space - deselect
            this.deselectText();
        },

        /**
         * Handle double-click on canvas - enter edit mode if clicked on shape
         * @param {MouseEvent} e - Mouse/touch event
         */
        handleCanvasDoubleClick(e) {
            if (!this.activeBoard) return;
            
            const boardId = this.activeBoard.boardId;
            const board = this.storage.getBoardById(boardId);
            if (!board) return;
            
            const currentPage = board.pages[board.currentPageId];
            if (!currentPage) return;
            
            const pos = this.getCanvasPos(e);
            const canvasWidth = this.canvas.width;
            const canvasHeight = this.canvas.height;
            
            // Check if click is on any text/link/video shape (iterate in reverse to prioritize top shapes)
            for (let i = currentPage.shapes.length - 1; i >= 0; i--) {
                const shape = currentPage.shapes[i];
                if (shape.tool !== 'text' && shape.tool !== 'link' && shape.tool !== 'video') continue;
                
                // Calculate shape bounds
                const x = (shape.x / 100) * canvasWidth;
                const y = (shape.y / 100) * canvasHeight;
                const fontSize = shape.fontSize || 24;
                
                let hitTestWidth, hitTestHeight;
                
                if (shape.tool === 'video') {
                    // Video: use video dimensions
                    hitTestWidth = (shape.width / 100) * canvasWidth;
                    hitTestHeight = (shape.height / 100) * canvasHeight;
                } else {
                    // Text/Link: calculate from text dimensions
                    const displayText = shape.tool === 'text' ? 
                        (shape.text || this.labels.doubleClickToEdit) : 
                        (shape.displayName || '');
                    if (!displayText) continue;  // Skip empty links
                    
                    // Estimate text width based on character count (rough approximation)
                    hitTestWidth = this.ctx.measureText(displayText).width;
                    hitTestHeight = fontSize * 1.2;  // Line height
                }
                
                // Hit test (center-aligned)
                const hitMargin = 10;  // Extra pixels for easier clicking
                if (pos.x >= x - hitTestWidth / 2 - hitMargin &&
                    pos.x <= x + hitTestWidth / 2 + hitMargin &&
                    pos.y >= y - hitTestHeight / 2 - hitMargin &&
                    pos.y <= y + hitTestHeight / 2 + hitMargin) {
                    
                    // Found shape at this position
                    if (shape.tool === 'text') {
                        // Enter text edit mode
                        this.enterTextEditMode(i);
                    } else if (shape.tool === 'link') {
                        // Open link modal for editing
                        this.openLinkModal(i);
                    } else if (shape.tool === 'video') {
                        // Open video modal for editing
                        this.openVideoModal(i);
                    }
                    return;
                }
            }
        },

        /**
         * Select a text/link/video/image shape and show context menu + resize handles
         * @param {number} index - Index of shape in shapes array
         */
        selectText(index) {
            if (!this.activeBoard) {
                return;
            }
            
            const boardId = this.activeBoard.boardId;
            const board = this.storage.getBoardById(boardId);
            if (!board) {
                return;
            }
            
            const currentPage = board.pages[board.currentPageId];
            if (!currentPage) {
                return;
            }
            
            const shape = currentPage.shapes[index];
            if (!shape || (shape.tool !== 'text' && shape.tool !== 'link' && shape.tool !== 'video' && shape.tool !== 'image')) {
                return;
            }
            
            // Set selected index (use same variable for all selectable shapes)
            this.selectedTextIndex = index;
            if (shape.tool === 'image') {
                this.selectedImageIndex = index;
            } else {
                this.selectedImageIndex = null;
            }
            
            // CRITICAL: Hide previous resize handles before showing new ones
            this.hideResizeHandles();
            
            // CRITICAL: Reset tool to cursor when selecting shape
            this.currentTool = 'cursor';
            this.updateToolButtons();
            
            // CRITICAL: Redraw canvas to show blue border
            this.redrawCanvas();
            
            // Show context menu
            this.showContextMenu(index);
            
            // CRITICAL: Show resize handles for shape selection
            this.showResizeHandles(index);
        },

        /**
         * Deselect text/image and hide context menu + resize handles
         */
        deselectText() {
            this.selectedTextIndex = null;
            this.selectedImageIndex = null;
            this.hideContextMenu();
            this.hideResizeHandles(); // CRITICAL: Hide resize handles
            
            // CRITICAL: Redraw canvas to remove blue border
            this.redrawCanvas();
        }
    };

    // Export
    window.LearnpadSelectionMixin = window.LearnpadSelectionMixin;

})(window);
