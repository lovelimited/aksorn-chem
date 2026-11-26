/**
 * LearnPad Image Utilities
 * Extracted from whiteboard.js - Phase 13
 * 
 * Image upload, drag-drop, paste, and shape creation with IndexedDB storage
 * Matches aksorn-tool/frontend/aksorn-render-web RenderImage.tsx + useImageUpload.ts
 */

(function(window) {
    'use strict';

    window.LearnpadImageUtils = {
        /**
         * Handle image upload from file input
         * @param {File} file - Image file
         */
        async handleImageUpload(file) {
            if (!this.activeBoard || !file) return;
            
            const reader = new FileReader();
            
            reader.onload = async (e) => {
                const base64 = e.target.result;
                
                // Load image to get dimensions
                const img = new Image();
                img.onload = async () => {
                    // Save to IndexedDB and use ID reference (not base64 directly)
                    const imageDB = window.LearnpadData?.imageDB;
                    if (!imageDB) {
                        console.error('[LearnPad Whiteboard] ImageDB not available');
                        return;
                    }
                    
                    // Generate unique ID for this image
                    const imageId = 'img_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
                    
                    try {
                        // Save base64 to IndexedDB
                        await imageDB.saveFromBase64(imageId, base64);

                        // Create shape with ID reference (not base64)
                        this.addImageShape(imageId, img.width, img.height, 50, 50);
                    } catch (error) {
                        console.error('[LearnPad Whiteboard] Failed to save image to IndexedDB:', error);
                    }
                };
                img.onerror = () => {
                    console.error('[LearnPad Whiteboard] Failed to load uploaded image');
                };
                img.src = base64;
            };
            
            reader.readAsDataURL(file);
        },
        
        /**
         * Handle image drop from drag-and-drop
         * @param {DragEvent} e - Drop event
         */
        handleImageDrop(e) {
            if (!this.activeBoard) return;
            
            const items = e.dataTransfer.items;
            if (!items) return;
            
            for (let i = 0; i < items.length; i++) {
                const item = items[i];
                
                // Check if it's an image
                if (item.type.indexOf('image') !== -1) {
                    const file = item.getAsFile();
                    if (!file) continue;
                    
                    // Get drop position on canvas
                    const rect = this.canvas.getBoundingClientRect();
                    const canvasX = e.clientX - rect.left;
                    const canvasY = e.clientY - rect.top;
                    
                    // Convert to percentage coordinates
                    const x = (canvasX / rect.width) * 100;
                    const y = (canvasY / rect.height) * 100;
                    
                    // Read and add image
                    const reader = new FileReader();
                    reader.onload = async (ev) => {
                        const base64 = ev.target.result;
                        
                        const img = new Image();
                        img.onload = async () => {
                            // Save to IndexedDB
                            const imageDB = window.LearnpadData?.imageDB;
                            if (!imageDB) {
                                console.error('[LearnPad Whiteboard] ImageDB not available');
                                return;
                            }
                            
                            const imageId = 'img_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
                            
                            try {
                                await imageDB.saveFromBase64(imageId, base64);
                                this.addImageShape(imageId, img.width, img.height, x, y);
                            } catch (error) {
                                console.error('[LearnPad Whiteboard] Failed to save dropped image:', error);
                            }
                        };
                        img.src = base64;
                    };
                    reader.readAsDataURL(file);
                    
                    break; // Only handle first image
                }
            }
        },
        
        /**
         * Handle image paste from clipboard
         * @param {ClipboardEvent} e - Paste event
         */
        handleImagePaste(e) {
            if (!this.activeBoard) return;
            if (this.textInput) return; // Don't paste image if editing text
            
            const items = e.clipboardData.items;
            if (!items) return;
            
            for (let i = 0; i < items.length; i++) {
                const item = items[i];
                
                // Check if it's an image
                if (item.type.indexOf('image') !== -1) {
                    e.preventDefault();
                    
                    const blob = item.getAsFile();
                    if (!blob) continue;
                    
                    // Read and add image at center
                    const reader = new FileReader();
                    reader.onload = async (ev) => {
                        const base64 = ev.target.result;
                        
                        const img = new Image();
                        img.onload = async () => {
                            // Save to IndexedDB
                            const imageDB = window.LearnpadData?.imageDB;
                            if (!imageDB) {
                                console.error('[LearnPad Whiteboard] ImageDB not available');
                                return;
                            }
                            
                            const imageId = 'img_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
                            
                            try {
                                await imageDB.saveFromBase64(imageId, base64);
                                this.addImageShape(imageId, img.width, img.height, 50, 50);
                            } catch (error) {
                                console.error('[LearnPad Whiteboard] Failed to save pasted image:', error);
                            }
                        };
                        img.src = base64;
                    };
                    reader.readAsDataURL(blob);
                    
                    break; // Only handle first image
                }
            }
        },
        
        /**
         * Add image shape to current page
         * @param {string} src - Image ID (img_xxx) or data URL
         * @param {number} imgWidth - Original image width
         * @param {number} imgHeight - Original image height
         * @param {number} x - X position (percentage 0-100)
         * @param {number} y - Y position (percentage 0-100)
         */
        addImageShape(src, imgWidth, imgHeight, x, y) {
            if (!this.activeBoard) return;
            
            const boardId = this.activeBoard.boardId;
            const board = this.storage.getBoardById(boardId);
            if (!board) return;
            
            const currentPage = board.pages[board.currentPageId];
            if (!currentPage) return;
            
            // Calculate size to fit canvas while maintaining aspect ratio
            // Calculate in PIXELS first, then convert to percentages
            // This ensures aspect ratio is preserved correctly regardless of canvas dimensions
            const canvasWidth = this.canvas.width;
            const canvasHeight = this.canvas.height;
            
            // Maximum size limits (as percentage of canvas dimensions)
            const MAX_WIDTH_PERCENT = 40;  // Max 40% of canvas width
            const MAX_HEIGHT_PERCENT = 40; // Max 40% of canvas height
            
            // Calculate aspect ratio from original image dimensions
            const aspect = imgWidth > 0 ? imgHeight / imgWidth : 1;
            
            // Calculate in PIXELS first to maintain aspect ratio
            const maxWidthPixels = (MAX_WIDTH_PERCENT / 100) * canvasWidth;
            const maxHeightPixels = (MAX_HEIGHT_PERCENT / 100) * canvasHeight;
            
            // Start with max width in pixels, calculate corresponding height
            let widthPixels = maxWidthPixels;
            let heightPixels = widthPixels * aspect;
            
            // If height exceeds max, recalculate from height constraint
            if (heightPixels > maxHeightPixels) {
                heightPixels = maxHeightPixels;
                widthPixels = heightPixels / aspect;
            }
            
            // Ensure minimum size (5% in pixels)
            const minWidthPixels = (5 / 100) * canvasWidth;
            const minHeightPixels = (5 / 100) * canvasHeight;
            
            if (widthPixels < minWidthPixels) {
                widthPixels = minWidthPixels;
                heightPixels = widthPixels * aspect;
            }
            if (heightPixels < minHeightPixels) {
                heightPixels = minHeightPixels;
                widthPixels = heightPixels / aspect;
            }
            
            // Convert to percentages
            const width = (widthPixels / canvasWidth) * 100;
            const height = (heightPixels / canvasHeight) * 100;
            
            // Create image shape
            // Store aspect ratio to maintain proportions across different canvas sizes
            const imageShape = {
                tool: 'image',
                src: src,
                x: x,
                y: y,
                width: width,
                height: height,
                rotation: 0,
                aspectRatio: aspect  // Store original aspect ratio
            };
            
            // Add shape to current page
            currentPage.shapes.push(imageShape);
            currentPage.lastUsed = Date.now();
            
            // Save to storage
            this.storage.saveToLocalStorage();
            
            // Switch to image tool
            this.currentTool = 'image';
            this.updateToolButtons();
            
            // Redraw canvas
            this.redrawCanvas();
            
            // Update undo/redo
            this.updateUndoRedoButtons();
        }
    };

})(window);
