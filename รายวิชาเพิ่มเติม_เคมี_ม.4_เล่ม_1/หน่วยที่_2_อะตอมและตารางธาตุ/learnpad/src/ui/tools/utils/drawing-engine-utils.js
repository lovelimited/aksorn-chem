/**
 * LearnPad Drawing Engine Utilities
 * Extracted from whiteboard.js - Phase 14
 * 
 * Core drawing logic: startDrawing, draw, stopDrawing, shape preview
 * Handles pen, highlight, eraser, circle, square drawing with iPad/tablet touch support
 */

(function(window) {
    'use strict';

    window.LearnpadDrawingEngineUtils = {
        /**
         * Start drawing when mouse/touch down
         * Handles drag-to-move for text/link/video/image and shape creation
         * @param {MouseEvent|TouchEvent} e - Mouse or touch event
         */
        startDrawing(e) {
            e.preventDefault();
            
            if (!this.activeBoard) return;
            
            const pos = this.getCanvasPos(e);
            
            // Check if we're clicking on a selected text/link/video/image - start drag mode
            if (this.selectedTextIndex !== null) {
                const boardId = this.activeBoard.boardId;
                const board = this.storage.getBoardById(boardId);
                if (board) {
                    const currentPage = board.pages[board.currentPageId];
                    if (currentPage) {
                        const shape = currentPage.shapes[this.selectedTextIndex];
                        if (shape && (shape.tool === 'text' || shape.tool === 'link' || shape.tool === 'video' || shape.tool === 'image')) {
                            const canvasWidth = this.canvas.width;
                            const canvasHeight = this.canvas.height;
                            
                            // Calculate shape bounds
                            const x = (shape.x / 100) * canvasWidth;
                            const y = (shape.y / 100) * canvasHeight;
                            const fontSize = shape.fontSize || 24;
                            
                            let hitTestWidth, hitTestHeight;
                            
                            if (shape.tool === 'video') {
                                // Video: use box dimensions if has src/width/height (actual video)
                                if (shape.src && shape.width && shape.height) {
                                    hitTestWidth = (shape.width / 100) * canvasWidth;
                                    hitTestHeight = (shape.height / 100) * canvasHeight;
                                } else {
                                    // Placeholder: use text dimensions
                                    const displayText = shape.displayName || '';
                                    this.ctx.font = `${fontSize}px Arial, sans-serif`;
                                    hitTestWidth = this.ctx.measureText(displayText).width;
                                    hitTestHeight = fontSize * 1.2;
                                }
                            } else if (shape.tool === 'image') {
                                // Image: calculate from image dimensions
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
                                this.ctx.font = `${fontSize}px Arial, sans-serif`;
                                hitTestWidth = this.ctx.measureText(displayText).width;
                                hitTestHeight = fontSize * 1.2;
                            }
                            
                            // Hit test
                            const hitMargin = 10;
                            if (pos.x >= x - hitTestWidth / 2 - hitMargin &&
                                pos.x <= x + hitTestWidth / 2 + hitMargin &&
                                pos.y >= y - hitTestHeight / 2 - hitMargin &&
                                pos.y <= y + hitTestHeight / 2 + hitMargin) {
                                // Start dragging text/link/video/image
                                this.isDraggingText = true;
                                this.draggedTextIndex = this.selectedTextIndex;
                                this.dragStartPos = { x: pos.x, y: pos.y };
                                this.dragOffset = {
                                    x: pos.x - x,
                                    y: pos.y - y
                                };
                                return;
                            }
                        }
                    }
                }
            }
            
            // Handle text/link/video tool - These are now object-based, not click-to-create
            // Shapes are created via toolbar button, not canvas click
            if (this.currentTool === 'text' || this.currentTool === 'link' || this.currentTool === 'video') {
                // Check if user clicked on existing shape for editing
                // (will be implemented with double-click handler)
                return;
            }
            
            // Check if clicking on ANY image/text/link/video (not just selected ones)
            // If clicking on a shape, don't start drawing - let click handler select it instead
            const targetBoardId = this.activeBoard.boardId;
            const targetBoard = this.storage.getBoardById(targetBoardId);
            if (targetBoard) {
                const currentPage = targetBoard.pages[targetBoard.currentPageId];
                if (currentPage && currentPage.shapes) {
                    const canvasWidth = this.canvas.width;
                    const canvasHeight = this.canvas.height;
                    
                    // Check all shapes from top to bottom (reverse order)
                    for (let i = currentPage.shapes.length - 1; i >= 0; i--) {
                        const shape = currentPage.shapes[i];
                        if (shape.tool !== 'text' && shape.tool !== 'link' && 
                            shape.tool !== 'video' && shape.tool !== 'image') {
                            continue;
                        }
                        
                        const x = (shape.x / 100) * canvasWidth;
                        const y = (shape.y / 100) * canvasHeight;
                        const fontSize = shape.fontSize || 24;
                        
                        let hitTestWidth, hitTestHeight;
                        
                        if (shape.tool === 'video') {
                            // Video: use box dimensions if has src/width/height (actual video)
                            if (shape.src && shape.width && shape.height) {
                                hitTestWidth = (shape.width / 100) * canvasWidth;
                                hitTestHeight = (shape.height / 100) * canvasHeight;
                            } else {
                                // Placeholder: use text dimensions
                                const displayText = shape.displayName || '';
                                if (!displayText) continue;
                                this.ctx.font = `${fontSize}px Arial, sans-serif`;
                                hitTestWidth = this.ctx.measureText(displayText).width;
                                hitTestHeight = fontSize * 1.2;
                            }
                        } else if (shape.tool === 'image') {
                            if (!shape.width || !shape.height) continue;
                            hitTestWidth = (shape.width / 100) * canvasWidth;
                            hitTestHeight = shape.aspectRatio 
                                ? hitTestWidth * shape.aspectRatio 
                                : (shape.height / 100) * canvasHeight;
                        } else {
                            // Text/Link
                            const displayText = shape.tool === 'text' 
                                ? (shape.text || this.labels.doubleClickToEdit) 
                                : (shape.displayName || '');
                            if (!displayText) continue;
                            this.ctx.font = `${fontSize}px Arial, sans-serif`;
                            const textWidth = this.ctx.measureText(displayText).width;
                            const iconSize = shape.tool === 'link' ? fontSize * 0.8 : 0;
                            const iconPadding = shape.tool === 'link' ? 4 : 0;
                            hitTestWidth = textWidth + iconSize + iconPadding;
                            hitTestHeight = fontSize * 1.2;
                        }
                        
                        // Hit test
                        const hitMargin = 10;
                        if (pos.x >= x - hitTestWidth / 2 - hitMargin &&
                            pos.x <= x + hitTestWidth / 2 + hitMargin &&
                            pos.y >= y - hitTestHeight / 2 - hitMargin &&
                            pos.y <= y + hitTestHeight / 2 + hitMargin) {
                            // Don't start drawing - let click handler select this shape
                            return;
                        }
                    }
                }
            }
            
            this.isDrawing = true;
            this.lastX = pos.x;
            this.lastY = pos.y;
            
            // Convert to percentage for responsive scaling (matching aksorn-tool)
            const canvasWidth = this.canvas.width;
            const canvasHeight = this.canvas.height;
            const ratioX = (pos.x / canvasWidth) * 100;
            const ratioY = (pos.y / canvasHeight) * 100;
            
            // Get current board and page
            const drawBoardId = this.activeBoard.boardId;
            const drawBoard = this.storage.getBoardById(drawBoardId);
            if (!drawBoard) return;
            
            const currentPage = drawBoard.pages[drawBoard.currentPageId];
            if (!currentPage) return;
            
            // For shapes (circle, square), store start position
            if (this.currentTool === 'circle' || this.currentTool === 'square') {
                // Disable video iframe pointer-events during drawing to prevent blocking
                this.setVideoIframePointerEvents(false);
                
                this.shapeStartX = pos.x;
                this.shapeStartY = pos.y;
                
                // Create shape object
                const newShape = {
                    tool: this.currentTool,
                    color: this.currentColor,
                    stroke: this.lineWidth,
                    local: false,
                    points: [],
                    keyOfPage: drawBoard.currentPageId
                };
                
                if (this.currentTool === 'circle') {
                    newShape.circle = { radius: 1, x: ratioX, y: ratioY };
                } else if (this.currentTool === 'square') {
                    newShape.rectangle = { height: 1, width: 1, x: ratioX, y: ratioY };
                }
                
                // Add to shapes array
                currentPage.shapes.push(newShape);
                return;
            }
            
            // For pen/highlight/eraser, create new line shape
            if (this.currentTool === 'pen' || this.currentTool === 'highlight' || this.currentTool === 'eraser') {
                // Disable video iframe pointer-events during drawing to prevent blocking
                this.setVideoIframePointerEvents(false);
                
                const newShape = {
                    tool: this.currentTool,
                    color: this.currentColor,
                    stroke: this.lineWidth,
                    local: false,
                    points: [ratioX, ratioY],
                    keyOfPage: drawBoard.currentPageId
                };
                
                // Add to shapes array
                currentPage.shapes.push(newShape);
                
                // Clear redo history when starting new drawing
                this.setHistoryWhiteboard(drawBoardId, drawBoard.currentPageId, []);
            }
        },

        /**
         * Continue drawing while mouse/touch moves
         * Handles drag-to-move and shape drawing
         * @param {MouseEvent|TouchEvent} e - Mouse or touch event
         */
        draw(e) {
            e.preventDefault();
            
            if (!this.activeBoard) return;
            
            const pos = this.getCanvasPos(e);
            
            // Handle text/link/video/image dragging
            if (this.isDraggingText && this.draggedTextIndex !== null) {
                const boardId = this.activeBoard.boardId;
                const board = this.storage.getBoardById(boardId);
                if (!board) return;
                
                const currentPage = board.pages[board.currentPageId];
                if (!currentPage) return;
                
                const shape = currentPage.shapes[this.draggedTextIndex];
                if (!shape || (shape.tool !== 'text' && shape.tool !== 'link' && shape.tool !== 'video' && shape.tool !== 'image')) return;
                
                const canvasWidth = this.canvas.width;
                const canvasHeight = this.canvas.height;
                
                // Calculate shape dimensions for bounds checking
                const fontSize = shape.fontSize || 24;
                let textWidth, textHeight;
                
                if (shape.tool === 'image') {
                    // Image: calculate from image dimensions
                    textWidth = (shape.width / 100) * canvasWidth;
                    
                    // Use aspect ratio for consistent hit test
                    if (shape.aspectRatio) {
                        textHeight = textWidth * shape.aspectRatio;
                    } else {
                        textHeight = (shape.height / 100) * canvasHeight;
                    }
                } else if (shape.tool === 'video') {
                    // Video: use box dimensions if has src/width/height (actual video)
                    if (shape.src && shape.width && shape.height) {
                        textWidth = (shape.width / 100) * canvasWidth;
                        textHeight = textWidth * (9 / 16); // 16:9 aspect ratio
                    } else {
                        // Placeholder: use text dimensions
                        const displayText = shape.displayName || '';
                        const lines = displayText.split('\n');
                        const lineHeight = fontSize * 1.2;
                        textHeight = lines.length * lineHeight;
                        
                        this.ctx.font = `${fontSize}px Arial, sans-serif`;
                        const maxLineWidth = Math.max(...lines.map(line => this.ctx.measureText(line).width));
                        textWidth = maxLineWidth;
                    }
                } else {
                    // Text/Link: calculate from text dimensions
                    const displayText = shape.tool === 'text' ? 
                        (shape.text || this.labels.doubleClickToEdit) : 
                        (shape.displayName || '');
                    const lines = displayText.split('\n');
                    const lineHeight = fontSize * 1.2;
                    textHeight = lines.length * lineHeight;
                    
                    this.ctx.font = `${fontSize}px Arial, sans-serif`;
                    const maxLineWidth = Math.max(...lines.map(line => this.ctx.measureText(line).width));
                    textWidth = maxLineWidth;
                }
                
                // Calculate new position (subtract offset to maintain grab point)
                let newX = pos.x - this.dragOffset.x;
                let newY = pos.y - this.dragOffset.y;
                
                // Bounds checking - prevent shape from going outside canvas
                // Shape is center-aligned, so check half width/height on each side
                // Add margin to prevent shape from touching edges
                const margin = 10;
                const minX = textWidth / 2 + margin;
                const maxX = canvasWidth - textWidth / 2 - margin;
                const minY = textHeight / 2 + margin;
                const maxY = canvasHeight - textHeight / 2 - margin;
                
                // Clamp position to bounds
                newX = Math.max(minX, Math.min(newX, maxX));
                newY = Math.max(minY, Math.min(newY, maxY));
                
                // Convert to percentage
                shape.x = (newX / canvasWidth) * 100;
                shape.y = (newY / canvasHeight) * 100;
                
                // Throttle redraw using requestAnimationFrame for smooth drag on tablets
                if (!this.dragAnimationFrame) {
                    this.dragAnimationFrame = requestAnimationFrame(() => {
                        this.redrawCanvas();
                        
                        // CRITICAL: Update video iframe position if dragging video
                        if (shape.tool === 'video' && shape.src) {
                            this.renderVideoIframe();
                        }
                        
                        // Update context menu position if visible
                        if (this.contextMenu && this.selectedTextIndex === this.draggedTextIndex) {
                            this.updateContextMenuPosition(this.draggedTextIndex);
                        }
                        
                        // Update resize handles position if visible
                        if (this.resizeHandlesContainer && this.selectedTextIndex === this.draggedTextIndex) {
                            this.updateResizeHandlesPosition(this.draggedTextIndex);
                        }
                        
                        this.dragAnimationFrame = null;
                    });
                }
                
                return;
            }
            
            if (!this.isDrawing) return;
            
            // Check bounds
            if (pos.x < 0 || pos.y < 0 || pos.x > this.canvas.width || pos.y > this.canvas.height) {
                // Don't cancel drawing, just skip this point
                return;
            }
            
            // Convert to percentage
            const canvasWidth = this.canvas.width;
            const canvasHeight = this.canvas.height;
            const ratioX = (pos.x / canvasWidth) * 100;
            const ratioY = (pos.y / canvasHeight) * 100;
            
            // Get current board and page
            const boardId = this.activeBoard.boardId;
            const board = this.storage.getBoardById(boardId);
            if (!board) return;
            
            const currentPage = board.pages[board.currentPageId];
            if (!currentPage || currentPage.shapes.length === 0) return;
            
            const lastShape = currentPage.shapes[currentPage.shapes.length - 1];
            if (!lastShape) return;
            
            // Update shape based on tool
            if (this.currentTool === 'pen' || this.currentTool === 'highlight' || this.currentTool === 'eraser') {
                // Append points to current shape
                lastShape.points.push(ratioX, ratioY);
                
                // For highlight and eraser, redraw entire canvas to avoid issues
                // - Highlight: prevents alpha overlap at joints
                // - Eraser: prevents removing background/text (uses layer-based rendering)
                if (this.currentTool === 'highlight' || this.currentTool === 'eraser') {
                    // Redraw entire canvas using layer-based rendering
                    this.redrawCanvas();
                } else {
                    // Draw incrementally for pen (better performance)
                    this.ctx.beginPath();
                    this.ctx.moveTo(this.lastX, this.lastY);
                    this.ctx.lineTo(pos.x, pos.y);
                    
                    this.ctx.globalCompositeOperation = 'source-over';
                    this.ctx.strokeStyle = this.currentColor;
                    this.ctx.lineWidth = this.lineWidth;
                    this.ctx.globalAlpha = 1.0;
                    
                    this.ctx.lineCap = 'round';
                    this.ctx.lineJoin = 'round';
                    this.ctx.stroke();
                }
                
                // Reset alpha
                this.ctx.globalAlpha = 1.0;
            } else if (this.currentTool === 'circle') {
                if (!lastShape.circle) return;
                
                // Calculate radius
                const startX = (lastShape.circle.x / 100) * canvasWidth;
                const startY = (lastShape.circle.y / 100) * canvasHeight;
                const radius = Math.sqrt(
                    Math.pow(pos.x - startX, 2) + Math.pow(pos.y - startY, 2)
                );
                const radiusPercent = (radius / canvasWidth) * 100;
                
                lastShape.circle.radius = radiusPercent;
                
                // Redraw with preview
                this.redrawCanvas();
            } else if (this.currentTool === 'square') {
                if (!lastShape.rectangle) return;
                
                // Update rectangle dimensions
                lastShape.rectangle.width = ratioX - lastShape.rectangle.x;
                lastShape.rectangle.height = ratioY - lastShape.rectangle.y;
                
                // Redraw with preview
                this.redrawCanvas();
            }
            
            this.lastX = pos.x;
            this.lastY = pos.y;
        },

        /**
         * Stop drawing when mouse/touch up
         * Saves shapes to localStorage and re-enables video iframes
         */
        stopDrawing() {
            // Handle text drag end
            if (this.isDraggingText) {
                this.isDraggingText = false;
                this.draggedTextIndex = null;
                this.dragStartPos = { x: 0, y: 0 };
                this.dragOffset = { x: 0, y: 0 };
                
                // Cancel pending animation frame to prevent memory leak
                if (this.dragAnimationFrame) {
                    cancelAnimationFrame(this.dragAnimationFrame);
                    this.dragAnimationFrame = null;
                }
                
                // Save new position to localStorage
                this.storage.saveToLocalStorage();
                
                // Set flag to prevent click event after drag
                this.justFinishedDragging = true;
                setTimeout(() => {
                    this.justFinishedDragging = false;
                }, 100);
                return;
            }
            
            if (this.isDrawing) {
                this.isDrawing = false;
                
                // Re-enable video iframe pointer-events after drawing
                this.setVideoIframePointerEvents(true);
                
                // Record timestamp to prevent immediate click handling
                this.lastDrawTime = Date.now();
                
                // When drawing stops, persist shapes to localStorage
                this.storage.saveToLocalStorage();
                
                // Update undo/redo button states
                this.updateUndoRedoButtons();
            }
        },

        /**
         * Control video iframe pointer-events to allow drawing over videos
         * @param {boolean} enabled - true = enable interaction, false = disable (for drawing)
         */
        setVideoIframePointerEvents(enabled) {
            if (!this.videoOverlayContainer) return;
            
            const wrappers = this.videoOverlayContainer.querySelectorAll('.learnpad-video-iframe-wrapper');
            wrappers.forEach(wrapper => {
                wrapper.style.pointerEvents = enabled ? 'auto' : 'none';
            });
        },

        /**
         * Draw shape preview while dragging (circle/square)
         * @param {number} currentX - Current X position in pixels
         * @param {number} currentY - Current Y position in pixels
         */
        drawShapePreview(currentX, currentY) {
            // Redraw canvas from shapes before drawing preview
            this.redrawCanvas();
            
            const width = currentX - this.shapeStartX;
            const height = currentY - this.shapeStartY;
            
            this.ctx.strokeStyle = this.currentColor;
            this.ctx.lineWidth = this.lineWidth;
            this.ctx.globalAlpha = this.alpha;
            this.ctx.beginPath();
            
            if (this.currentTool === 'circle') {
                const radius = Math.sqrt(width * width + height * height);
                this.ctx.arc(this.shapeStartX, this.shapeStartY, radius, 0, 2 * Math.PI);
            } else if (this.currentTool === 'square') {
                this.ctx.rect(this.shapeStartX, this.shapeStartY, width, height);
            }
            
            this.ctx.stroke();
            this.ctx.globalAlpha = 1.0;
        },

        /**
         * Finalize shape after drawing (cleanup)
         */
        finalizeShape() {
            // Shape is already drawn in preview, just save state
            this.ctx.globalAlpha = 1.0;
        }
    };

})(window);
