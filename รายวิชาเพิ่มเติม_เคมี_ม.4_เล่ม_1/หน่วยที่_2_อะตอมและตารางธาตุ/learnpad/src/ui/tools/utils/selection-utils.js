/**
 * Selection & Context Menu Utilities
 * Handles shape selection, context menu display, resize handles, and menu actions
 * Supports text, link, video, and image shapes
 */

(function() {
    'use strict';

    window.LearnpadSelectionUtils = {
        
        /**
         * Calculate context menu gap based on rotation icon position
         * Returns larger gap if rotation icon would overlap with context menu area
         * @param {Object} shape - Shape object
         * @param {number} shapeHeight - Display height of shape
         * @param {number} scaleY - Y-axis scale ratio
         * @returns {number} Gap in pixels (24 or 80)
         */
        getContextMenuGap(shape, shapeHeight, scaleY) {
            const rotation = shape.rotation || 0;
            const handleSize = 16;
            const rotationDistance = handleSize * 4; // Distance from shape edge to rotation icon
            
            // Calculate rotation icon position relative to shape center
            // Rotation icon is at top center, rotated around shape center
            const iconDistanceFromCenter = shapeHeight / 2 + rotationDistance;
            
            // Convert rotation to radians
            const rotationRad = (rotation * Math.PI) / 180;
            
            // Calculate rotated position (relative to shape center)
            // Icon starts at (0, -iconDistanceFromCenter) and rotates
            const rotatedY = -iconDistanceFromCenter * Math.cos(rotationRad);
            
            // Check if rotation icon is in bottom area (where context menu appears)
            // Context menu appears at shapeHeight/2 + gap
            // If rotated icon Y position is > 0 (below center), it might overlap
            const defaultGap = 24;
            const safeGap = 80; // Increased gap to avoid rotation icon
            
            // If rotation icon is rotated to bottom half (Y > -20px from center)
            // Add extra gap to prevent overlap
            if (rotatedY > -20) {
                return safeGap;
            }
            
            return defaultGap;
        },
        
        /**
         * Select shape and show context menu + resize handles
         * @param {number} index - Index of shape in shapes array
         */
        selectText(index) {
            if (!this.activeBoard) {
                console.warn('[LearnPad Whiteboard] No active board');
                return;
            }
            
            const boardId = this.activeBoard.boardId;
            const board = this.storage.getBoardById(boardId);
            if (!board) {
                console.warn('[LearnPad Whiteboard] Board not found:', boardId);
                return;
            }
            
            const currentPage = board.pages[board.currentPageId];
            if (!currentPage) {
                console.warn('[LearnPad Whiteboard] Page not found');
                return;
            }
            
            const shape = currentPage.shapes[index];
            if (!shape || (shape.tool !== 'text' && shape.tool !== 'link' && shape.tool !== 'video' && shape.tool !== 'image')) {
                console.warn('[LearnPad Whiteboard] Invalid shape at index:', index);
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
            
            // CRITICAL: Disable pointer events on selected video iframe (for drag/move)
            // Video iframe must block interactions to allow canvas drag detection
            if (shape.tool === 'video') {
                const wrapper = document.querySelector(`.learnpad-video-iframe-wrapper[data-shape-index="${index}"]`);
                if (wrapper) {
                    wrapper.style.pointerEvents = 'none';
                }
            }
            
            // Show context menu and resize handles after canvas renders
            requestAnimationFrame(() => {
                this.showContextMenu(index);
                this.showResizeHandles(index);
            });
        },

        /**
         * Deselect text/image and hide context menu
         */
        deselectText() {
            this.selectedTextIndex = null;
            this.selectedImageIndex = null;
            this.hideContextMenu();
            this.hideResizeHandles(); // Hide resize handles
            
            // Disable pointer events on all video iframes (allow canvas drag detection)
            const allWrappers = document.querySelectorAll('.learnpad-video-iframe-wrapper');
            allWrappers.forEach(wrapper => {
                wrapper.style.pointerEvents = 'none';
            });
            
            // Redraw canvas to remove blue border
            this.redrawCanvas();
            
            // Note: renderVideoIframe() will be called by the caller if needed
            // (e.g., after deselecting to show editor button)
        },

        /**
         * Hide context menu
         */
        hideContextMenu() {
            if (this.contextMenu) {
                this.contextMenu.remove();
                this.contextMenu = null;
            }
        },

        /**
         * Hide resize handles
         */
        hideResizeHandles() {
            if (this.resizeHandlesContainer) {
                this.resizeHandlesContainer.remove();
                this.resizeHandlesContainer = null;
            }
        },

        /**
         * Update resize handles position during shape drag
         * @param {number} index - Index of shape
         */
        updateResizeHandlesPosition(index) {
            if (!this.resizeHandlesContainer || !this.activeBoard || !this.canvas) return;
            
            const boardId = this.activeBoard.boardId;
            const board = this.storage.getBoardById(boardId);
            if (!board) return;
            
            const currentPage = board.pages[board.currentPageId];
            if (!currentPage) return;
            
            const shape = currentPage.shapes[index];
            if (!shape || (shape.tool !== 'text' && shape.tool !== 'link' && shape.tool !== 'video' && shape.tool !== 'image')) return;
            
            // Calculate new position
            const canvasRect = this.canvas.getBoundingClientRect();
            const canvasWidth = this.canvas.width;
            const canvasHeight = this.canvas.height;
            const displayWidth = canvasRect.width;
            const displayHeight = canvasRect.height;
            const scaleX = displayWidth / canvasWidth;
            const scaleY = displayHeight / canvasHeight;
            
            const canvasX = (shape.x / 100) * canvasWidth;
            const canvasY = (shape.y / 100) * canvasHeight;
            const displayX = canvasX * scaleX;
            const displayY = canvasY * scaleY;
            
            // Use helper method to calculate dimensions
            const { finalTextWidth, finalTextHeight } = this.calculateShapeDisplayDimensions(shape, canvasWidth, canvasHeight);
            
            const displayTextWidth = finalTextWidth * scaleX;
            const displayTextHeight = finalTextHeight * scaleY;
            
            // Frame size = textarea size exactly (no outline compensation)
            const displayFrameWidth = displayTextWidth;
            const displayFrameHeight = displayTextHeight;
            
            // Update container position
            this.resizeHandlesContainer.style.left = (canvasRect.left + displayX) + 'px';
            this.resizeHandlesContainer.style.top = (canvasRect.top + displayY) + 'px';
            this.resizeHandlesContainer.style.width = displayFrameWidth + 'px';
            this.resizeHandlesContainer.style.height = displayFrameHeight + 'px';
            // Update rotation to match text/link rotation
            const rotation = shape.rotation || 0;
            this.resizeHandlesContainer.style.transform = `translate(-50%, -50%) rotate(${rotation}deg)`;
        },

        /**
         * Update context menu position (used during shape drag)
         * @param {number} index - Index of shape
         */
        updateContextMenuPosition(index) {
            if (!this.contextMenu || !this.activeBoard || !this.canvas) return;
            
            const boardId = this.activeBoard.boardId;
            const board = this.storage.getBoardById(boardId);
            if (!board) return;
            
            const currentPage = board.pages[board.currentPageId];
            if (!currentPage) return;
            
            const shape = currentPage.shapes[index];
            if (!shape || (shape.tool !== 'text' && shape.tool !== 'link' && shape.tool !== 'video' && shape.tool !== 'image')) return;
            
            // Calculate new position
            const canvasRect = this.canvas.getBoundingClientRect();
            const canvasWidth = this.canvas.width;
            const canvasHeight = this.canvas.height;
            const displayWidth = canvasRect.width;
            const displayHeight = canvasRect.height;
            const scaleX = displayWidth / canvasWidth;
            const scaleY = displayHeight / canvasHeight;
            
            const canvasX = (shape.x / 100) * canvasWidth;
            const canvasY = (shape.y / 100) * canvasHeight;
            const displayX = canvasX * scaleX;
            const displayY = canvasY * scaleY;
            const viewportX = canvasRect.left + displayX;
            const viewportY = canvasRect.top + displayY;
            
            const actualMenuWidth = this.contextMenu.offsetWidth;
            const actualMenuHeight = this.contextMenu.offsetHeight;
            
            // Calculate shape dimensions
            let shapeWidth, shapeHeight;
            
            if (shape.tool === 'image' && shape.width && shape.height) {
                // Image: use image dimensions
                const imgWidth = (shape.width / 100) * canvasWidth;
                
                // Recalculate height from aspect ratio
                let imgHeight;
                if (shape.aspectRatio) {
                    imgHeight = imgWidth * shape.aspectRatio;
                } else {
                    imgHeight = (shape.height / 100) * canvasHeight;
                }
                
                // Apply scale
                shapeWidth = imgWidth * scaleX;
                shapeHeight = imgHeight * scaleY;
            } else if (shape.tool === 'video' && shape.width && shape.height) {
                // Video with dimensions: use stored height (respects manual resize)
                const videoWidth = (shape.width / 100) * canvasWidth;
                const videoHeight = (shape.height / 100) * canvasHeight;
                
                shapeWidth = videoWidth * scaleX;
                shapeHeight = videoHeight * scaleY;
            } else {
                // Text/Link/Video placeholder: use text dimensions
                const fontSize = shape.fontSize || 24;
                const displayText = shape.tool === 'text' ? 
                    (shape.text || this.labels.doubleClickToEdit) : 
                    (shape.displayName || '');
                const lines = displayText.split('\n');
                const lineHeight = fontSize * 1.2;
                const textHeight = lines.length * lineHeight;
                
                this.ctx.font = `${fontSize}px Arial, sans-serif`;
                const maxLineWidth = Math.max(...lines.map(line => this.ctx.measureText(line).width));
                
                // Use helper method to get icon size
                const { iconSize, iconPadding } = this.getShapeIconSize(shape);
                const textWidth = maxLineWidth + iconSize + iconPadding;
                
                shapeWidth = textWidth;
                shapeHeight = textHeight;
            }
            
            // viewportX is already the CENTER of shape
            const shapeCenterX = viewportX;
            const finalX = shapeCenterX - actualMenuWidth / 2;  // Center menu on shape
            
            // Use dynamic gap to avoid rotation icon overlap
            const gap = this.getContextMenuGap(shape, shapeHeight, scaleY);
            const finalY = viewportY + shapeHeight / 2 + gap;
            
            const maxX = window.innerWidth - actualMenuWidth - 10;
            const maxY = window.innerHeight - actualMenuHeight - 10;
            const boundedX = Math.max(10, Math.min(finalX, maxX));
            const boundedY = Math.max(10, Math.min(finalY, maxY));
            
            this.contextMenu.style.left = boundedX + 'px';
            this.contextMenu.style.top = boundedY + 'px';
        },

        /**
         * Handle Edit button in context menu - enter edit mode
         * @param {number} index - Index of shape
         */
        handleMenuEdit(index) {
            if (!this.activeBoard) return;
            
            const boardId = this.activeBoard.boardId;
            const board = this.storage.getBoardById(boardId);
            if (!board) return;
            
            const currentPage = board.pages[board.currentPageId];
            if (!currentPage) return;
            
            const shape = currentPage.shapes[index];
            if (!shape) return;
            
            // Different edit mode for text/link/video
            if (shape.tool === 'text') {
                this.enterTextEditMode(index);
            } else if (shape.tool === 'link') {
                this.openLinkModal(index);
            } else if (shape.tool === 'video') {
                this.openVideoModal(index);
            }
        },

        /**
         * Handle Duplicate button in context menu - clone shape
         * @param {number} index - Index of shape
         */
        handleMenuDuplicate(index) {
            if (!this.activeBoard) return;
            
            const boardId = this.activeBoard.boardId;
            const board = this.storage.getBoardById(boardId);
            if (!board) return;
            
            const currentPage = board.pages[board.currentPageId];
            if (!currentPage) return;
            
            const shape = currentPage.shapes[index];
            if (!shape || (shape.tool !== 'text' && shape.tool !== 'link' && shape.tool !== 'video' && shape.tool !== 'image')) return;
            
            // Calculate offset: if near edge, offset in opposite direction
            const offsetPercent = 5;
            let offsetX = offsetPercent;
            let offsetY = offsetPercent;
            
            // If near right edge (>90%), duplicate to the left instead
            if (shape.x > 90) {
                offsetX = -offsetPercent;
            }
            
            // If near bottom edge (>90%), duplicate upward instead
            if (shape.y > 90) {
                offsetY = -offsetPercent;
            }
            
            // Calculate new position with smart offset
            let newX = shape.x + offsetX;
            let newY = shape.y + offsetY;
            
            // Safety clamp to ensure it stays within 0-100%
            newX = Math.max(5, Math.min(95, newX));
            newY = Math.max(5, Math.min(95, newY));

            // Clone shape with calculated position
            const clone = {
                ...shape,
                x: newX,
                y: newY,
                local: false
            };
            
            // Add to shapes array
            currentPage.shapes.push(clone);
            
            // CRITICAL: Select the new duplicate shape (same as clicking on it)
            const newIndex = currentPage.shapes.length - 1;
            
            // Save and update
            this.storage.saveToLocalStorage();
            this.updateUndoRedoButtons();
            
            // Select the duplicate (simulates clicking on the new shape)
            this.selectText(newIndex);
            
            // CRITICAL: Render video iframe AFTER selection to update editor button visibility
            if (shape.tool === 'video' && shape.src) {
                this.renderVideoIframe();
            }
        },

        /**
         * Handle Delete button in context menu - remove shape
         * @param {number} index - Index of shape
         */
        async handleMenuDelete(index) {
            if (!this.activeBoard) return;
            
            const boardId = this.activeBoard.boardId;
            const board = this.storage.getBoardById(boardId);
            if (!board) return;
            
            const currentPage = board.pages[board.currentPageId];
            if (!currentPage) return;
            
            // Get shape before deletion for cleanup
            const shape = currentPage.shapes[index];
            
            // Remove shape
            currentPage.shapes.splice(index, 1);
            
            // Clear selection
            this.selectedTextIndex = null;
            
            // Hide resize handles immediately
            this.hideResizeHandles();
            
            // Save to localStorage
            this.storage.saveToLocalStorage();
            
            // Cleanup orphaned image if it was an image shape
            if (shape && shape.tool === 'image' && shape.src && shape.src.startsWith('img_')) {
                try {
                    await this.storage._cleanupOrphanedImages([shape.src]);
                } catch (err) {
                    console.error('[LearnPad Whiteboard] Image cleanup error:', err);
                }
            }
            
            // Redraw
            this.redrawCanvas();
            
            // CRITICAL: Re-render video iframes to remove deleted video wrapper
            // (renderVideoIframe removes wrappers not in shapes array)
            if (shape && shape.tool === 'video' && shape.src) {
                this.renderVideoIframe();
            }
            
            this.updateUndoRedoButtons();
        }
        
    };
    
})();
