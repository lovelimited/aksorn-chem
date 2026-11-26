/**
 * LearnPad Image Tool Mixin
 * Extracted from whiteboard.js.backup
 * 
 * Methods exported as mixin for whiteboard-core.js
 */

(function(window) {
    'use strict';

    /**
     * Handle image upload from file picker
     * @param {File} file - Image file
     */
    async function handleImageUpload(file) {
        if (!this.activeBoard || !file) return;
        
        const reader = new FileReader();
        
        reader.onload = async (e) => {
            const base64 = e.target.result;
            
            const img = new Image();
            img.onload = async () => {
                const imageDB = window.LearnpadData?.imageDB;
                if (!imageDB) {
                    console.error('[LearnPad Image Tool] ImageDB not available');
                    return;
                }
                
                const imageId = 'img_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
                
                try {
                    await imageDB.saveFromBase64(imageId, base64);
                    addImageShape.call(this, imageId, img.width, img.height, 50, 50);
                } catch (error) {
                    console.error('[LearnPad Image Tool] Failed to save image:', error);
                }
            };
            img.onerror = () => {
                console.error('[LearnPad Image Tool] Failed to load image');
            };
            img.src = base64;
        };
        
        reader.readAsDataURL(file);
    }

    /**
     * Handle image drop from drag-and-drop
     * @param {DragEvent} e - Drop event
     */
    function handleImageDrop(e) {
        if (!this.activeBoard) return;
        
        const items = e.dataTransfer.items;
        if (!items) return;
        
        for (let i = 0; i < items.length; i++) {
            const item = items[i];
            
            if (item.type.indexOf('image') !== -1) {
                const file = item.getAsFile();
                if (!file) continue;
                
                const canvas = this.canvas;
                const rect = canvas.getBoundingClientRect();
                const canvasX = e.clientX - rect.left;
                const canvasY = e.clientY - rect.top;
                
                const x = (canvasX / rect.width) * 100;
                const y = (canvasY / rect.height) * 100;
                
                const reader = new FileReader();
                reader.onload = async (ev) => {
                    const base64 = ev.target.result;
                    
                    const img = new Image();
                    img.onload = async () => {
                        const imageDB = window.LearnpadData?.imageDB;
                        if (!imageDB) return;
                        
                        const imageId = 'img_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
                        
                        try {
                            await imageDB.saveFromBase64(imageId, base64);
                            addImageShape.call(this, imageId, img.width, img.height, x, y);
                        } catch (error) {
                            console.error('[LearnPad Image Tool] Failed to save dropped image:', error);
                        }
                    };
                    img.src = base64;
                };
                reader.readAsDataURL(file);
                
                break;
            }
        }
    }

    /**
     * Handle image paste from clipboard
     * @param {ClipboardEvent} e - Paste event
     */
    function handleImagePaste(e) {
        if (!this.activeBoard) return;
        if (this.textInput) return; // Don't paste if editing text
        
        const items = e.clipboardData.items;
        if (!items) return;
        
        for (let i = 0; i < items.length; i++) {
            const item = items[i];
            
            if (item.type.indexOf('image') !== -1) {
                const file = item.getAsFile();
                if (!file) continue;
                
                const reader = new FileReader();
                reader.onload = async (ev) => {
                    const base64 = ev.target.result;
                    
                    const img = new Image();
                    img.onload = async () => {
                        const imageDB = window.LearnpadData?.imageDB;
                        if (!imageDB) return;
                        
                        const imageId = 'img_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
                        
                        try {
                            await imageDB.saveFromBase64(imageId, base64);
                            addImageShape.call(this, imageId, img.width, img.height, 50, 50);
                        } catch (error) {
                            console.error('[LearnPad Image Tool] Failed to save pasted image:', error);
                        }
                    };
                    img.src = base64;
                };
                reader.readAsDataURL(file);
                
                break;
            }
        }
    }

    /**
     * Add image shape to current page
     * @param {string} src - Image ID reference
     * @param {number} imgWidth - Original image width in pixels
     * @param {number} imgHeight - Original image height in pixels
     * @param {number} x - X position (percentage)
     * @param {number} y - Y position (percentage)
     */
    function addImageShape(src, imgWidth, imgHeight, x, y) {
        if (!this.activeBoard) return;
        
        const boardId = this.activeBoard.boardId;
        const board = this.storage.getBoardById(boardId);
        if (!board) return;
        
        const currentPage = board.pages[board.currentPageId];
        if (!currentPage) return;
        
        const canvasWidth = this.canvas.width;
        const canvasHeight = this.canvas.height;
        
        const MAX_WIDTH_PERCENT = 40;
        const MAX_HEIGHT_PERCENT = 40;
        
        const aspect = imgWidth > 0 ? imgHeight / imgWidth : 1;
        
        const maxWidthPixels = (MAX_WIDTH_PERCENT / 100) * canvasWidth;
        const maxHeightPixels = (MAX_HEIGHT_PERCENT / 100) * canvasHeight;
        
        let widthPixels = maxWidthPixels;
        let heightPixels = widthPixels * aspect;
        
        if (heightPixels > maxHeightPixels) {
            heightPixels = maxHeightPixels;
            widthPixels = heightPixels / aspect;
        }
        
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
        
        const width = (widthPixels / canvasWidth) * 100;
        const height = (heightPixels / canvasHeight) * 100;
        
        const imageShape = {
            tool: 'image',
            src: src,
            x: x,
            y: y,
            width: width,
            height: height,
            rotation: 0,
            aspectRatio: aspect
        };
        
        currentPage.shapes.push(imageShape);
        currentPage.lastUsed = Date.now();
        
        this.storage.saveToLocalStorage();
        this.currentTool = 'image';
        this.updateToolButtons();
        this.redrawCanvas();
        this.updateUndoRedoButtons();
    }

    // Export as mixin
    const LearnpadImageToolMixin = {
        handleImageUpload,
        handleImageDrop,
        handleImagePaste,
        addImageShape
    };

    window.LearnpadImageToolMixin = LearnpadImageToolMixin;

})(window);
