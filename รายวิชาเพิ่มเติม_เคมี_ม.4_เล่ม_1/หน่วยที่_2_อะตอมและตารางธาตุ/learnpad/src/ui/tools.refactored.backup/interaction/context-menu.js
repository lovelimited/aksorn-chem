/**
 * LearnPad Context Menu Mixin
 * Extracted from whiteboard.js - Context menu for text/link/video/image shapes
 * 
 * Handles:
 * - Context menu display (Edit, Duplicate, Delete buttons)
 * - Position calculation (below shape with proper offset)
 * - Menu actions (edit, duplicate, delete)
 * - Browser compatibility (Safari iOS, iPad, Chrome, Firefox)
 * - Touch and mouse event support
 */

(function(window) {
    'use strict';

    const LearnpadContextMenuMixin = {
        /**
         * Show context menu for selected text/link/video/image
         * Position: 24px below shape, centered horizontally
         * @param {number} index - Index of shape in shapes array
         */
        showContextMenu(index) {
            if (!this.activeBoard || !this.canvas) return;
            
            const boardId = this.activeBoard.boardId;
            const board = this.storage.getBoardById(boardId);
            if (!board) return;
            
            const currentPage = board.pages[board.currentPageId];
            if (!currentPage) return;
            
            const shape = currentPage.shapes[index];
            if (!shape || (shape.tool !== 'text' && shape.tool !== 'link' && shape.tool !== 'video' && shape.tool !== 'image')) return;
            
            // Remove existing menu
            this.hideContextMenu();
            
            // Create menu container
            const menu = document.createElement('div');
            menu.className = 'learnpad-text-context-menu';
            menu.style.position = 'fixed'; // fixed to viewport
            menu.style.display = 'inline-flex';
            menu.style.alignItems = 'center';
            menu.style.gap = '0px';
            menu.style.background = 'rgba(255, 255, 255, 0.98)';
            menu.style.border = '1px solid rgb(229, 231, 235)';
            menu.style.boxShadow = 'rgba(0, 0, 0, 0.06) 0px 10px 20px, rgba(0, 0, 0, 0.06) 0px 2px 8px';
            menu.style.borderRadius = '14px';
            menu.style.padding = '6px';
            menu.style.zIndex = '999999'; // very high z-index
            menu.style.userSelect = 'none';
            
            // Calculate position (below shape)
            const canvasRect = this.canvas.getBoundingClientRect();
            const canvasWidth = this.canvas.width;
            const canvasHeight = this.canvas.height;
            
            // Canvas internal size vs display size might be different
            // We need to use the DISPLAY size (getBoundingClientRect) for positioning
            const displayWidth = canvasRect.width;
            const displayHeight = canvasRect.height;
            
            // Calculate scale ratio
            const scaleX = displayWidth / canvasWidth;
            const scaleY = displayHeight / canvasHeight;

            // Convert percentage to canvas pixel coordinates
            const canvasX = (shape.x / 100) * canvasWidth;
            const canvasY = (shape.y / 100) * canvasHeight;
            
            // Convert to display coordinates (apply scale)
            const displayX = canvasX * scaleX;
            const displayY = canvasY * scaleY;
            
            // Use viewport coordinates (fixed positioning, no scroll offset)
            const viewportX = canvasRect.left + displayX;
            const viewportY = canvasRect.top + displayY;
            
            // Create buttons FIRST before measuring (buttons affect menu width!)
            // Different buttons for text/link/video/image
            let buttons;
            if (shape.tool === 'link') {
                buttons = [
                    { icon: 'learnpad/images/assets-edit-whiteboard.svg', action: () => this.handleMenuEdit(index), title: this.labels.edit },
                    { icon: 'learnpad/images/assets-link-whiteboard.svg', action: () => this.handleLinkClick(index), title: this.labels.openLink },
                    { icon: 'learnpad/images/assets-duplicate-whiteboard.svg', action: () => this.handleMenuDuplicate(index), title: this.labels.duplicate },
                    { icon: 'learnpad/images/assets-trash-whiteboard.svg', action: () => this.handleMenuDelete(index), danger: true, title: this.labels.delete }
                ];
            } else if (shape.tool === 'video') {
                buttons = [
                    { icon: 'learnpad/images/assets-edit-whiteboard.svg', action: () => this.handleMenuEdit(index), title: this.labels.edit },
                    { icon: 'learnpad/images/assets-duplicate-whiteboard.svg', action: () => this.handleMenuDuplicate(index), title: this.labels.duplicate },
                    { icon: 'learnpad/images/assets-trash-whiteboard.svg', action: () => this.handleMenuDelete(index), danger: true, title: this.labels.delete }
                ];
            } else if (shape.tool === 'image') {
                // Image: no edit, just duplicate and delete
                buttons = [
                    { icon: 'learnpad/images/assets-duplicate-whiteboard.svg', action: () => this.handleMenuDuplicate(index), title: this.labels.duplicate },
                    { icon: 'learnpad/images/assets-trash-whiteboard.svg', action: () => this.handleMenuDelete(index), danger: true, title: this.labels.delete }
                ];
            } else {
                // Text
                buttons = [
                    { icon: 'learnpad/images/assets-edit-whiteboard.svg', action: () => this.handleMenuEdit(index), title: this.labels.edit },
                    { icon: 'learnpad/images/assets-duplicate-whiteboard.svg', action: () => this.handleMenuDuplicate(index), title: this.labels.duplicate },
                    { icon: 'learnpad/images/assets-trash-whiteboard.svg', action: () => this.handleMenuDelete(index), danger: true, title: this.labels.delete }
                ];
            }
            
            buttons.forEach((btn, idx) => {
                // Add divider before button (except first one)
                if (idx > 0) {
                    const divider = document.createElement('div');
                    divider.style.width = '1px';
                    divider.style.alignSelf = 'stretch';
                    divider.style.background = 'rgb(229, 231, 235)';
                    divider.style.margin = '0px 6px';
                    menu.appendChild(divider);
                }
                
                const button = document.createElement('button');
                button.type = 'button';
                button.className = 'learnpad-text-menu-btn';
                button.title = btn.title; // Tooltip
                button.style.width = '36px';
                button.style.height = '36px';
                button.style.display = 'inline-flex';
                button.style.alignItems = 'center';
                button.style.justifyContent = 'center';
                button.style.border = 'none';
                button.style.borderRadius = '10px';
                button.style.padding = '0px';
                button.style.cursor = 'pointer';
                button.style.background = 'rgb(255, 255, 255)';
                button.style.outline = 'none';
                button.style.transition = 'background 0.15s';
                
                // Create img element for SVG icon
                const img = document.createElement('img');
                img.draggable = false;
                img.src = btn.icon;
                img.alt = '';
                img.style.width = '18px';
                img.style.height = '18px';
                img.style.pointerEvents = 'none'; // Prevent img from blocking button clicks
                button.appendChild(img);
                
                button.addEventListener('mouseenter', () => {
                    button.style.background = 'rgb(243, 244, 246)';
                });
                button.addEventListener('mouseleave', () => {
                    button.style.background = 'rgb(255, 255, 255)';
                });
                
                button.addEventListener('click', (e) => {
                    e.stopPropagation();
                    btn.action();
                    this.hideContextMenu();
                });
                
                menu.appendChild(button);
            });
            
            // Prevent menu clicks from propagating
            menu.addEventListener('pointerdown', (e) => {
                e.stopPropagation();
            });
            
            // Measure AFTER adding buttons (temporary placement off-screen)
            menu.style.left = '0px';
            menu.style.top = '0px';
            menu.style.visibility = 'hidden';
            document.body.appendChild(menu);
            
            const actualMenuWidth = menu.offsetWidth;
            const actualMenuHeight = menu.offsetHeight;
            
            // Calculate shape dimensions for positioning
            let shapeWidth, shapeHeight;
            
            if (shape.tool === 'image' && shape.width && shape.height) {
                // Image: use image dimensions (same as RenderImage.tsx)
                const imgWidth = (shape.width / 100) * canvasWidth;
                
                // Recalculate height from aspect ratio
                let imgHeight;
                if (shape.aspectRatio) {
                    imgHeight = imgWidth * shape.aspectRatio;
                } else {
                    imgHeight = (shape.height / 100) * canvasHeight;
                }
                
                shapeWidth = imgWidth * scaleX;
                shapeHeight = imgHeight * scaleY;
            } else {
                // Text/Link/Video: use text dimensions
                const fontSize = shape.fontSize || 24;
                const displayText = shape.tool === 'text' ? 
                    (shape.text || this.labels.doubleClickToEdit) : 
                    (shape.displayName || '');
                const lines = displayText.split('\n');
                const lineHeight = fontSize * 1.2;
                const textHeight = lines.length * lineHeight;
                
                // Measure actual text width (find max width among all lines)
                this.ctx.font = `${fontSize}px Arial, sans-serif`;
                const maxLineWidth = Math.max(...lines.map(line => this.ctx.measureText(line).width));
                const textWidth = maxLineWidth;
                
                shapeWidth = textWidth;
                shapeHeight = textHeight;
            }
            
            // viewportX is already the CENTER of shape (textAlign: 'center')
            // Don't add shapeWidth/2 again!
            const shapeCenterX = viewportX;
            
            // Calculate menu position:
            // X: Center menu on shape center
            const finalX = shapeCenterX - actualMenuWidth / 2;
            // Y: Place menu top below shape bottom with gap
            const gap = 24; // CHANGED: 2x distance from shape
            const finalY = viewportY + shapeHeight / 2 + gap;
            
            // Keep menu within viewport bounds
            const maxX = window.innerWidth - actualMenuWidth - 10;
            const maxY = window.innerHeight - actualMenuHeight - 10;
            
            const boundedX = Math.max(10, Math.min(finalX, maxX));
            const boundedY = Math.max(10, Math.min(finalY, maxY));

            menu.style.left = boundedX + 'px';
            menu.style.top = boundedY + 'px';
            menu.style.visibility = 'visible';

            // Store reference
            this.contextMenu = menu;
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
         * Update context menu position (used during text drag)
         * CRITICAL: Must recalculate shape dimensions with aspect ratio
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
                // Image: use image dimensions (same as RenderImage.tsx)
                const imgWidth = (shape.width / 100) * canvasWidth;
                
                // Recalculate height from aspect ratio
                let imgHeight;
                if (shape.aspectRatio) {
                    imgHeight = imgWidth * shape.aspectRatio;
                } else {
                    imgHeight = (shape.height / 100) * canvasHeight;
                }
                
                // Apply scale like text/link/video
                shapeWidth = imgWidth * scaleX;
                shapeHeight = imgHeight * scaleY;
            } else {
                // Text/Link/Video: use text dimensions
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
            
            // viewportX is already the CENTER of shape (textAlign: 'center')
            const shapeCenterX = viewportX;
            const finalX = shapeCenterX - actualMenuWidth / 2;  // Center menu on shape
            
            const gap = 24; // CHANGED: 2x distance from shape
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
         * @param {number} index - Index of text shape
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
            
            // Enter edit mode based on shape type
            if (shape.tool === 'text') {
                this.enterTextEditMode(index);
            } else if (shape.tool === 'link') {
                this.openLinkModal(index);
            } else if (shape.tool === 'video') {
                this.openVideoModal(index);
            }
        },

        /**
         * Handle Duplicate button in context menu
         * Creates copy with smart offset (5% or opposite direction if near edge)
         * @param {number} index - Index of shape to duplicate
         */
        handleMenuDuplicate(index) {
            if (!this.activeBoard) return;
            
            const boardId = this.activeBoard.boardId;
            const board = this.storage.getBoardById(boardId);
            if (!board) return;
            
            const currentPage = board.pages[board.currentPageId];
            if (!currentPage) return;
            
            const shape = currentPage.shapes[index];
            if (!shape) return;
            
            // Create copy
            const newShape = JSON.parse(JSON.stringify(shape));
            
            // Offset position (5% down-right, or opposite if near edge)
            let offsetX = 5, offsetY = 5;
            
            // If near right edge (>90%), duplicate to left instead
            if (shape.x > 90) offsetX = -5;
            
            // If near bottom edge (>90%), duplicate upward instead
            if (shape.y > 90) offsetY = -5;
            
            // Calculate and clamp
            let newX = shape.x + offsetX;
            let newY = shape.y + offsetY;
            newX = Math.max(5, Math.min(95, newX));  // Safety bounds
            newY = Math.max(5, Math.min(95, newY));
            
            newShape.x = newX;
            newShape.y = newY;
            
            // Add to shapes array
            currentPage.shapes.push(newShape);
            
            // Save to localStorage (copilot-instructions.md Section 5.2)
            this.storage.saveToLocalStorage();
            
            // Redraw
            this.redrawCanvas();
            
            // Select the new shape
            this.selectText(currentPage.shapes.length - 1);
            
            // Update undo/redo buttons
            this.updateUndoRedoButtons();
        },

        /**
         * Handle Delete button in context menu
         * Removes shape and cleans up orphaned images
         * @param {number} index - Index of shape to delete
         */
        async handleMenuDelete(index) {
            if (!this.activeBoard) return;
            
            const boardId = this.activeBoard.boardId;
            const board = this.storage.getBoardById(boardId);
            if (!board) return;
            
            const currentPage = board.pages[board.currentPageId];
            if (!currentPage) return;
            
            const shape = currentPage.shapes[index];
            if (!shape) return;
            
            // Remove shape
            currentPage.shapes.splice(index, 1);
            
            // Deselect
            this.selectedTextIndex = null;
            this.selectedImageIndex = null;
            
            // Hide UI
            this.hideContextMenu();
            this.hideResizeHandles();
            
            // Save to localStorage (copilot-instructions.md Section 5.2)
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
            this.updateUndoRedoButtons();
        }
    };

    // Export mixin
    window.LearnpadContextMenuMixin = LearnpadContextMenuMixin;

})(window);
