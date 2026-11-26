/**
 * LearnPad Event Handlers Utilities
 * Extracted from whiteboard.js - Phase 16
 * 
 * Event handling logic: mouse, touch, click, double-click, drag-drop, paste
 * Supports iPad/Tablet touch events and cursor updates
 */

(function(window) {
    'use strict';

    window.LearnpadEventHandlersUtils = {
        /**
         * Attach all canvas event handlers (mouse, touch, click, drag-drop, paste)
         * CRITICAL: Supports BOTH mouse and touch for iPad/Tablet compatibility
         */
        attachDrawingEvents() {
            // Support BOTH mouse and touch events for iPad/Tablet compatibility
            // Don't use isTouchDevice check - devices can have both mouse and touch
            
            // Mouse events
            this.canvas.addEventListener('mousedown', (e) => this.startDrawing(e), { passive: false });
            this.canvas.addEventListener('mousemove', (e) => this.draw(e), { passive: false });
            this.canvas.addEventListener('mouseup', () => this.stopDrawing());
            this.canvas.addEventListener('mouseleave', () => this.stopDrawing());
            
            // Touch events (for iPad/Tablet)
            this.canvas.addEventListener('touchstart', (e) => this.startDrawing(e), { passive: false });
            this.canvas.addEventListener('touchmove', (e) => this.draw(e), { passive: false });
            this.canvas.addEventListener('touchend', () => this.stopDrawing());
            this.canvas.addEventListener('touchcancel', () => this.stopDrawing());
            
            // Add mousemove handler for cursor change
            this.canvas.addEventListener('mousemove', (e) => this.updateCursor(e));
            
            // Add click handler with capture:true to intercept before other handlers
            // This ensures text selection works even if smart-ppt has its own click handlers
            this.canvas.addEventListener('click', (e) => {
                console.log('[DEBUG canvas.click] Event fired!', e.type, e.button, e.target);
                this.handleCanvasClick(e);
            }, { capture: true });
            
            // Add touch tap handler for iPad/Tablet shape selection
            let lastTapTime = 0;
            let lastTapPos = null;
            this.canvas.addEventListener('touchend', (e) => {
                // Only handle if not drawing (no active touches)
                if (e.touches.length > 0) return;
                
                const now = Date.now();
                const touch = e.changedTouches[0];
                const tapPos = this.getCanvasPos(touch);
                
                // Check for double-tap (within 300ms and close position)
                const isDoubleTap = lastTapTime && (now - lastTapTime < 300) &&
                    lastTapPos && 
                    Math.abs(tapPos.x - lastTapPos.x) < 20 &&
                    Math.abs(tapPos.y - lastTapPos.y) < 20;
                
                if (isDoubleTap) {
                    // Double-tap detected - trigger edit
                    // Use setTimeout to ensure stopDrawing() completes first
                    setTimeout(() => {
                        this.handleCanvasDoubleClick(touch);
                    }, 50);
                    lastTapTime = 0;
                    lastTapPos = null;
                } else {
                    // Single tap - trigger selection
                    // Use setTimeout to ensure stopDrawing() completes first
                    // This prevents accidental selection when finishing drawing on iPad/Tablet
                    setTimeout(() => {
                        this.handleCanvasClick(touch);
                    }, 50);
                    lastTapTime = now;
                    lastTapPos = tapPos;
                }
            }, { capture: true });
            
            // Add double-click handler for text editing (also with capture)
            this.canvas.addEventListener('dblclick', (e) => {
                this.handleCanvasDoubleClick(e);
            }, { capture: true });
            
            // Add drag-drop support for images
            this.canvas.addEventListener('dragover', (e) => {
                e.preventDefault();
                e.stopPropagation();
            });
            
            this.canvas.addEventListener('drop', (e) => {
                e.preventDefault();
                e.stopPropagation();
                this.handleImageDrop(e);
            });
            
            // Add paste support for images
            window.addEventListener('paste', (e) => {
                this.handleImagePaste(e);
            });
        },
        
        /**
         * Update cursor based on mouse position
         * Shows "move" cursor when hovering over selected text/link
         */
        updateCursor(e) {
            // Don't override cursor when eraser tool is active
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
         * Handle single click on canvas - check if user clicked on shape for selection
         * Supports text, link, video, image selection
         */
        handleCanvasClick(e) {
            console.log('[DEBUG handleCanvasClick] START - Click detected');
            
            // Block click event right after drag to prevent deselection
            if (this.justFinishedDragging) {
                console.log('[DEBUG handleCanvasClick] BLOCKED - justFinishedDragging');
                return;
            }
            
            if (!this.activeBoard) {
                console.log('[DEBUG handleCanvasClick] BLOCKED - no activeBoard');
                return;
            }
            
            // Only handle left click (button 0)
            if (e.button && e.button !== 0) {
                console.log('[DEBUG handleCanvasClick] BLOCKED - not left click, button:', e.button);
                return;
            }
            
            const boardId = this.activeBoard.boardId;
            const board = this.storage.getBoardById(boardId);
            if (!board) {
                console.log('[DEBUG handleCanvasClick] BLOCKED - board not found');
                return;
            }
            
            const currentPage = board.pages[board.currentPageId];
            if (!currentPage) {
                console.log('[DEBUG handleCanvasClick] BLOCKED - currentPage not found');
                return;
            }
            
            const pos = this.getCanvasPos(e);
            const canvasWidth = this.canvas.width;
            const canvasHeight = this.canvas.height;
            
            console.log('[DEBUG handleCanvasClick] Position:', pos, 'Canvas:', canvasWidth, 'x', canvasHeight);
            
            // Check if user just finished drawing (with drawing tools)
            // Prevent accidental selection of text/image/video when finishing shape drawing
            const now = Date.now();
            const timeSinceDraw = now - this.lastDrawTime;
            const isDrawingTool = ['pen', 'highlight', 'eraser', 'circle', 'square'].includes(this.currentTool);
            
            console.log('[DEBUG handleCanvasClick] Draw check:', {
                currentTool: this.currentTool,
                timeSinceDraw,
                isDrawingTool,
                lastDrawTime: this.lastDrawTime,
                willBlock: timeSinceDraw < 200 && isDrawingTool
            });
            
            // If user just finished drawing, block ALL interactions (including shape selection)
            // This prevents accidentally selecting shapes when mouseup happens over them after drawing
            if (timeSinceDraw < 200 && isDrawingTool) {
                console.log('[DEBUG handleCanvasClick] ❌ BLOCKED - just finished drawing (timeSinceDraw < 200)');
                return;
            }
            
            console.log('[DEBUG handleCanvasClick] ✅ Passed justFinishedDrawing check, proceeding to shape check...');
            
            let clickedTextIndex = null;
            
            // Check for text/link/video/image click
            console.log('[DEBUG handleCanvasClick] Checking shapes:', {
                totalShapes: currentPage.shapes.length,
                shapeTools: currentPage.shapes.map(s => s.tool)
            });
            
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
                        console.log('[DEBUG] Skipping image without width/height:', i, shape);
                        continue;  // Skip invalid image
                    }
                    
                    hitTestWidth = (shape.width / 100) * canvasWidth;
                    
                    // Use aspect ratio for consistent hit test
                    if (shape.aspectRatio) {
                        hitTestHeight = hitTestWidth * shape.aspectRatio;
                        console.log('[DEBUG] Image hit test (with aspectRatio):', {
                            index: i,
                            x, y,
                            hitTestWidth,
                            hitTestHeight,
                            aspectRatio: shape.aspectRatio,
                            clickPos: pos
                        });
                    } else {
                        hitTestHeight = (shape.height / 100) * canvasHeight;
                        console.log('[DEBUG] Image hit test (NO aspectRatio - fallback):', {
                            index: i,
                            x, y,
                            hitTestWidth,
                            hitTestHeight,
                            shapeHeight: shape.height,
                            clickPos: pos
                        });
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
                
                if (shape.tool === 'image') {
                    console.log('[DEBUG] Image hit test result:', {
                        index: i,
                        hitTest,
                        bounds: {
                            left: x - hitTestWidth / 2 - hitMargin,
                            right: x + hitTestWidth / 2 + hitMargin,
                            top: y - hitTestHeight / 2 - hitMargin,
                            bottom: y + hitTestHeight / 2 + hitMargin
                        },
                        clickPos: pos
                    });
                }
                
                if (hitTest) {
                    console.log('[DEBUG] ✅ Hit test PASSED! Shape:', i, 'tool:', shape.tool);
                    clickedTextIndex = i;
                    break;
                }
            }
            
            console.log('[DEBUG handleCanvasClick] After loop - clickedTextIndex:', clickedTextIndex);
            
            // If clicked on text/link/video/image, select it
            if (clickedTextIndex !== null) {
                console.log('[DEBUG] ✅ Calling selectText() for index:', clickedTextIndex);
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
            
            // CRITICAL: Update video iframes to show editor buttons after deselect
            this.renderVideoIframe();
        },
        
        /**
         * Handle double-click on canvas - enter edit mode for text/link/video
         * Opens appropriate modal/editor based on shape type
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
        }
    };

})(window);
