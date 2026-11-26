/**
 * LearnPad Context Menu Interaction Mixin
 * 
 * Handles context menu display, positioning, and actions for text/link/video/image shapes.
 * 
 * Features:
 * - Show/hide context menu with smart positioning
 * - Update position during drag
 * - Edit, Duplicate, Delete actions
 * - 24px gap below shape
 * - Language support (Thai/English)
 * - Touch event support for tablets/iPad
 * - Image cleanup on delete
 * 
 * Following copilot-instructions.md:
 * - Use percentage coordinates
 * - Support rotation
 * - Graceful fallback for aspect ratio
 * - Safe image cleanup (check if used elsewhere)
 */

(function(window) {
    'use strict';

    const C = window.LearnpadConstants;
    if (!C) {
        console.error('[LearnPad Context Menu] Constants not loaded!');
        return;
    }

    /**
     * Context Menu Mixin
     * Methods to be added to LearnpadWhiteboardManager
     */
    window.LearnpadContextMenuMixin = {
        /**
         * Calculate shape dimensions for resize handles and context menu
         * @param {object} shape - Shape object
         * @param {number} canvasWidth - Canvas width in pixels
         * @param {number} canvasHeight - Canvas height in pixels
         * @returns {object} { finalTextWidth, finalTextHeight } - Final dimensions in canvas pixels
         */
        calculateShapeDisplayDimensions(shape, canvasWidth, canvasHeight) {
            if (!shape || !shape.tool) return { finalTextWidth: 0, finalTextHeight: 0 };
            
            // CRITICAL: Video uses box dimensions + padding for blue frame
            // This matches aksorn-tool where selection frame is larger than video
            if (shape.tool === 'video' && shape.width && shape.height) {
                const SELECTION_PADDING = 16; // Same as renderShape()
                const videoWidth = (shape.width / 100) * canvasWidth;
                const videoHeight = (shape.height / 100) * canvasWidth; // CRITICAL: Still use canvasWidth for 16:9 aspect ratio consistency
                
                // Return dimensions including padding (for resize handles positioning)
                return { 
                    finalTextWidth: videoWidth + SELECTION_PADDING * 2, 
                    finalTextHeight: videoHeight + SELECTION_PADDING * 2 
                };
            }
            
            // CRITICAL: Image uses box dimensions + padding for blue frame (same as video)
            if (shape.tool === 'image' && shape.width && shape.height) {
                const SELECTION_PADDING = 8; // Padding around image
                const imgWidth = (shape.width / 100) * canvasWidth;
                
                // Recalculate height from aspect ratio
                let imgHeight;
                if (shape.aspectRatio) {
                    imgHeight = imgWidth * shape.aspectRatio;
                } else {
                    imgHeight = (shape.height / 100) * canvasHeight;
                }
                
                // Return dimensions including padding
                return { 
                    finalTextWidth: imgWidth + SELECTION_PADDING * 2, 
                    finalTextHeight: imgHeight + SELECTION_PADDING * 2 
                };
            }
            
            const fontSize = shape.fontSize || 24;
            
            // Get display text
            const displayText = shape.tool === 'text' ? 
                (shape.text || this.labels.doubleClickToEdit) : 
                (shape.displayName || '');
            
            if (!displayText) return { finalTextWidth: 0, finalTextHeight: 0 };
            
            // Calculate height
            const lines = displayText.split('\n');
            const lineHeight = fontSize * 1.2;
            const textHeight = lines.length * lineHeight;
            const finalTextHeight = textHeight;
            
            // Measure text width using tempSpan
            const tempSpan = document.createElement('span');
            tempSpan.style.fontSize = fontSize + 'px';
            tempSpan.style.fontFamily = 'Arial, sans-serif';
            tempSpan.style.lineHeight = '1.2';
            tempSpan.style.visibility = 'hidden';
            tempSpan.style.position = 'absolute';
            tempSpan.style.whiteSpace = 'pre';
            tempSpan.textContent = displayText;
            document.body.appendChild(tempSpan);
            const measuredWidth = tempSpan.offsetWidth;
            document.body.removeChild(tempSpan);
            
            // Get icon size
            const { iconSize, iconPadding } = this.getShapeIconSize(shape);
            
            // Calculate final width
            // For text: (measuredWidth) + 4
            // For link: (measuredWidth + iconSize + iconPadding) + 4
            const textWidth = (measuredWidth + iconSize + iconPadding) + 4;
            const newWidth = Math.min(Math.max(50, textWidth), canvasWidth * 0.8);
            const finalTextWidth = newWidth + 4; // Add padding
            
            return { finalTextWidth, finalTextHeight };
        },

        /**
         * Get icon size for shape
         * @param {object} shape - Shape object
         * @returns {object} { iconSize, iconPadding } in pixels
         */
        getShapeIconSize(shape) {
            if (!shape) return { iconSize: 0, iconPadding: 0 };
            
            const fontSize = shape.fontSize || 24;
            
            // Future-proof: can add more tool types here
            if (shape.tool === 'link') {
                return {
                    iconSize: fontSize * 0.8,
                    iconPadding: 4
                };
            } else if (shape.tool === 'video') {
                // Placeholder for future video tool
                return {
                    iconSize: fontSize * 0.9,
                    iconPadding: 4
                };
            } else if (shape.tool === 'image') {
                // Placeholder for future image tool
                return {
                    iconSize: fontSize * 0.9,
                    iconPadding: 4
                };
            }
            
            // Default: no icon (text, drawing tools)
            return { iconSize: 0, iconPadding: 0 };
        },

        /**
         * Show context menu for selected text/link/video/image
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
            menu.style.position = 'fixed'; // CRITICAL: fixed to viewport
            menu.style.display = 'inline-flex';
            menu.style.alignItems = 'center';
            menu.style.gap = '0px';
            menu.style.background = 'rgba(255, 255, 255, 0.98)';
            menu.style.border = '1px solid rgb(229, 231, 235)';
            menu.style.boxShadow = 'rgba(0, 0, 0, 0.06) 0px 10px 20px, rgba(0, 0, 0, 0.06) 0px 2px 8px';
            menu.style.borderRadius = '14px';
            menu.style.padding = '6px';
            menu.style.zIndex = '999999'; // CRITICAL: very high z-index
            menu.style.userSelect = 'none';
            
            // Calculate position (below shape)
            const canvasRect = this.canvas.getBoundingClientRect();
            const canvasWidth = this.canvas.width;
            const canvasHeight = this.canvas.height;
            
            // CRITICAL: Canvas internal size vs display size might be different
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
            
            // CRITICAL: Use viewport coordinates (fixed positioning, no scroll offset)
            const viewportX = canvasRect.left + displayX;
            const viewportY = canvasRect.top + displayY;
            
            // CRITICAL: Create buttons FIRST before measuring (buttons affect menu width!)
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
                
                // CRITICAL: Touch support for tablets/iPad
                button.addEventListener('touchend', (e) => {
                    e.preventDefault();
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
            
            // CRITICAL: Measure AFTER adding buttons (temporary placement off-screen)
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
            
            // CRITICAL: viewportX is already the CENTER of shape (textAlign: 'center')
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
                // Image: use image dimensions (same as RenderImage.tsx)
                const imgWidth = (shape.width / 100) * canvasWidth;
                
                // Recalculate height from aspect ratio
                let imgHeight;
                if (shape.aspectRatio) {
                    imgHeight = imgWidth * shape.aspectRatio;
                } else {
                    imgHeight = (shape.height / 100) * canvasHeight;
                }
                
                // CRITICAL: Apply scale like text/link/video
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
                
                // CRITICAL: Use helper method to get icon size
                const { iconSize, iconPadding } = this.getShapeIconSize(shape);
                const textWidth = maxLineWidth + iconSize + iconPadding;
                
                shapeWidth = textWidth;
                shapeHeight = textHeight;
            }
            
            // CRITICAL: viewportX is already the CENTER of shape (textAlign: 'center')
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
         * Handle Duplicate button in context menu - clone shape with smart offset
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
            
            // Save and update
            this.storage.saveToLocalStorage();
            this.redrawCanvas();
            this.updateUndoRedoButtons();
        },

        /**
         * Handle Delete button in context menu - remove shape (with image cleanup)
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
            
            // CRITICAL: Hide resize handles immediately
            this.hideResizeHandles();
            
            // Save to localStorage
            this.storage.saveToLocalStorage();
            
            // Cleanup orphaned image if it was an image shape
            if (shape && shape.tool === 'image' && shape.src && shape.src.startsWith('img_')) {
                try {
                    await this.storage._cleanupOrphanedImages([shape.src]);
                } catch (err) {
                    console.error('[LearnPad Context Menu] Image cleanup error:', err);
                }
            }
            
            // Redraw
            this.redrawCanvas();
            this.updateUndoRedoButtons();
        }
    };

    // Export
    window.LearnpadContextMenuMixin = window.LearnpadContextMenuMixin;

})(window);
