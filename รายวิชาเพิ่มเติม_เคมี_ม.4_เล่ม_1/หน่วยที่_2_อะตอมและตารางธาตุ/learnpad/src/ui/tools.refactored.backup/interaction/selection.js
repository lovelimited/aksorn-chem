/**
 * LearnPad Selection Mixin
 * Extracted from whiteboard.js - Shape selection and cursor handling
 * 
 * Features:
 * - Canvas click handler (select text/link/video/image shapes)
 * - Double-click handler (enter edit mode for text/link)
 * - Cursor updates (show move cursor over selected shapes)
 * - Touch support for iPad/Tablet (single-tap, double-tap detection)
 * - Blue border rendering for selected shapes
 */

(function(window) {
    'use strict';

    const LearnpadSelectionMixin = {
        /**
         * Handle canvas click - select text/link/video/image or deselect
         * CRITICAL: Check if clicking on shape BEFORE starting drawing
         * Touch Support: Also handles touchend events for iPad/Tablet
         * @param {MouseEvent|TouchEvent} e - Click or touch event
         */
        handleCanvasClick(e) {
            // Block click event right after drag to prevent deselection
            if (this.justFinishedDragging) {
                return;
            }
            
            if (!this.activeBoard || !this.canvas) return;
            
            // Only handle left click (button 0)
            if (e.button && e.button !== 0) {
                return;
            }
            
            const boardId = this.activeBoard.boardId;
            const board = this.storage.getBoardById(boardId);
            if (!board) return;
            
            const currentPage = board.pages[board.currentPageId];
            if (!currentPage) return;
            
            const pos = this.getCanvasPos(e);
            const canvasWidth = this.canvas.width;
            const canvasHeight = this.canvas.height;
            
            // Check if user just finished drawing (with drawing tools)
            // Prevent accidental selection of text/image/video when finishing shape drawing
            const now = Date.now();
            const timeSinceDraw = now - this.lastDrawTime;
            const isDrawingTool = ['pen', 'highlight', 'eraser', 'circle', 'square'].includes(this.currentTool);
            
            // If user just finished drawing, block ALL interactions (including shape selection)
            // This prevents accidentally selecting shapes when mouseup happens over them after drawing
            if (timeSinceDraw < 200 && isDrawingTool) {
                return;
            }
            
            let clickedTextIndex = null;
            
            // Check for text/link/video/image click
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
                    
                    // Use aspect ratio for consistent hit test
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
            
            // If text input is open, check if click is inside textarea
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
         * Handle canvas double-click - enter edit mode for text/link
         * CRITICAL: Only works for text/link (not video/image)
         * Touch Support: Use double-tap detection (300ms threshold)
         * @param {MouseEvent|TouchEvent} e - Double-click or double-tap event
         */
        handleCanvasDoubleClick(e) {
            if (!this.activeBoard || !this.canvas) return;
            
            const pos = this.getCanvasPos(e);
            const canvasWidth = this.canvas.width;
            const canvasHeight = this.canvas.height;
            
            const boardId = this.activeBoard.boardId;
            const board = this.storage.getBoardById(boardId);
            if (!board) return;
            
            const currentPage = board.pages[board.currentPageId];
            if (!currentPage) return;
            
            // Check if double-clicking on text/link
            for (let i = currentPage.shapes.length - 1; i >= 0; i--) {
                const shape = currentPage.shapes[i];
                
                // Only text/link can be edited (not video/image)
                if (shape.tool !== 'text' && shape.tool !== 'link') {
                    continue;
                }
                
                // Calculate text dimensions
                const imgX = (shape.x / 100) * canvasWidth;
                const imgY = (shape.y / 100) * canvasHeight;
                
                // Use helper method to calculate dimensions
                const { finalTextWidth: imgWidth, finalTextHeight: imgHeight } = this.calculateShapeDisplayDimensions(shape, canvasWidth, canvasHeight);
                
                // Apply rotation for hit testing
                const rotation = shape.rotation || 0;
                const radians = rotation * Math.PI / 180;
                
                // Check if click is inside rotated text box
                const cos = Math.cos(-radians);
                const sin = Math.sin(-radians);
                const dx = pos.x - imgX;
                const dy = pos.y - imgY;
                const localX = dx * cos - dy * sin;
                const localY = dx * sin + dy * cos;
                
                if (Math.abs(localX) <= imgWidth / 2 && Math.abs(localY) <= imgHeight / 2) {
                    // Enter edit mode
                    this.handleMenuEdit(i);
                    break;
                }
            }
        },

        /**
         * Update cursor when hovering over selected text/link/video/image
         * CRITICAL: Show move cursor (4-direction arrows) over selected shape
         * CRITICAL: Don't override eraser cursor
         * @param {MouseEvent|TouchEvent} e - Mouse move or touch move event
         */
        updateCursor(e) {
            if (!this.activeBoard || !this.canvas || this.selectedTextIndex === null) {
                // Don't override eraser cursor
                if (this.currentTool !== 'eraser') {
                    this.canvas.style.cursor = 'default';
                }
                return;
            }
            
            const pos = this.getCanvasPos(e);
            const canvasWidth = this.canvas.width;
            const canvasHeight = this.canvas.height;
            
            const boardId = this.activeBoard.boardId;
            const board = this.storage.getBoardById(boardId);
            if (!board) {
                if (this.currentTool !== 'eraser') {
                    this.canvas.style.cursor = 'default';
                }
                return;
            }
            
            const currentPage = board.pages[board.currentPageId];
            if (!currentPage) {
                if (this.currentTool !== 'eraser') {
                    this.canvas.style.cursor = 'default';
                }
                return;
            }
            
            const shape = currentPage.shapes[this.selectedTextIndex];
            if (!shape || (shape.tool !== 'text' && shape.tool !== 'link' && shape.tool !== 'video' && shape.tool !== 'image')) {
                if (this.currentTool !== 'eraser') {
                    this.canvas.style.cursor = 'default';
                }
                return;
            }
            
            // Calculate text dimensions
            const imgX = (shape.x / 100) * canvasWidth;
            const imgY = (shape.y / 100) * canvasHeight;
            
            // Use helper method to calculate dimensions
            const { finalTextWidth: imgWidth, finalTextHeight: imgHeight } = this.calculateShapeDisplayDimensions(shape, canvasWidth, canvasHeight);
            
            // Apply rotation for hit testing
            const rotation = shape.rotation || 0;
            const radians = rotation * Math.PI / 180;
            
            // Check if hovering over selected text
            const cos = Math.cos(-radians);
            const sin = Math.sin(-radians);
            const dx = pos.x - imgX;
            const dy = pos.y - imgY;
            const localX = dx * cos - dy * sin;
            const localY = dx * sin + dy * cos;
            
            if (Math.abs(localX) <= imgWidth / 2 && Math.abs(localY) <= imgHeight / 2) {
                // Show move cursor (4-direction arrows)
                this.canvas.style.cursor = 'move';
            } else {
                // Don't override eraser cursor
                if (this.currentTool !== 'eraser') {
                    this.canvas.style.cursor = 'default';
                }
            }
        },

        /**
         * Select a text/link/video/image shape
         * Shows context menu, resize handles, and blue border
         * @param {number} index - Index of shape to select
         */
        selectText(index) {
            if (!this.activeBoard) {
                console.warn('[LearnPad Selection] No active board');
                return;
            }
            
            const boardId = this.activeBoard.boardId;
            const board = this.storage.getBoardById(boardId);
            if (!board) {
                console.warn('[LearnPad Selection] Board not found:', boardId);
                return;
            }
            
            const currentPage = board.pages[board.currentPageId];
            if (!currentPage) {
                console.warn('[LearnPad Selection] Page not found');
                return;
            }
            
            const shape = currentPage.shapes[index];
            if (!shape || (shape.tool !== 'text' && shape.tool !== 'link' && shape.tool !== 'video' && shape.tool !== 'image')) {
                console.warn('[LearnPad Selection] Invalid shape at index:', index);
                return;
            }
            
            // Set selected index (use same variable for all selectable shapes)
            this.selectedTextIndex = index;
            if (shape.tool === 'image') {
                this.selectedImageIndex = index;
            } else {
                this.selectedImageIndex = null;
            }
            
            // Hide previous resize handles before showing new ones
            this.hideResizeHandles();
            
            // Reset tool to cursor when selecting shape
            this.currentTool = 'cursor';
            this.updateToolButtons();
            
            // Redraw canvas to show blue border
            this.redrawCanvas();
            
            // Show context menu
            this.showContextMenu(index);
            
            // Show resize handles for shape selection
            this.showResizeHandles(index);
        },

        /**
         * Deselect current shape (text/link/image/video)
         * Hides context menu, resize handles, and redraws canvas to remove blue border
         */
        deselectText() {
            this.selectedTextIndex = null;
            this.selectedImageIndex = null;
            this.hideContextMenu();
            this.hideResizeHandles(); // Hide resize handles
            
            // Redraw canvas to remove blue border
            this.redrawCanvas();
        }
    };

    // Export mixin
    window.LearnpadSelectionMixin = LearnpadSelectionMixin;

})(window);
