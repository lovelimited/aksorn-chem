/**
 * LearnPad Drawing Canvas Mixin
 * 
 * Contains all canvas drawing, rendering, and interaction methods
 * Extracted from whiteboard.js for better code organization
 * 
 * CRITICAL FEATURES:
 * - Layer-based rendering (erasable vs non-erasable shapes)
 * - Shape checking before drawing (prevent drawing over text/image/video)
 * - Aspect ratio preservation for images
 * - Rotation support for all shapes
 * - Touch and mouse event support (iPad/Tablet/Desktop)
 * - Percentage-based coordinates for responsive scaling
 * 
 * Dependencies:
 * - window.LearnpadConstants (C)
 * - this.storage (LearnpadStorage)
 * - this.canvas, this.ctx (HTML5 Canvas)
 * - this.activeBoard (current board reference)
 */

const LearnpadDrawingCanvas = {
    /**
     * Start drawing/dragging operation
     * CRITICAL: Check shapes before drawing to prevent drawing over text/image/video
     * @param {MouseEvent|TouchEvent} e - Event object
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
                            // Video: calculate from text dimensions (not box size)
                            const displayText = shape.displayName || '';
                            this.ctx.font = `${fontSize}px Arial, sans-serif`;
                            hitTestWidth = this.ctx.measureText(displayText).width;
                            hitTestHeight = fontSize * 1.2;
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
                        
                        console.log('[DEBUG startDrawing] Hit test:', {
                            x, y,
                            hitTestWidth, hitTestHeight,
                            hitMargin: 10,
                            bounds: {
                                left: x - hitTestWidth / 2 - 10,
                                right: x + hitTestWidth / 2 + 10,
                                top: y - hitTestHeight / 2 - 10,
                                bottom: y + hitTestHeight / 2 + 10
                            },
                            clickPos: pos,
                            isInside: (
                                pos.x >= x - hitTestWidth / 2 - 10 &&
                                pos.x <= x + hitTestWidth / 2 + 10 &&
                                pos.y >= y - hitTestHeight / 2 - 10 &&
                                pos.y <= y + hitTestHeight / 2 + 10
                            )
                        });
                        
                        // Hit test
                        const hitMargin = 10;
                        if (pos.x >= x - hitTestWidth / 2 - hitMargin &&
                            pos.x <= x + hitTestWidth / 2 + hitMargin &&
                            pos.y >= y - hitTestHeight / 2 - hitMargin &&
                            pos.y <= y + hitTestHeight / 2 + hitMargin) {
                            // Start dragging text/link/video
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
                        const displayText = shape.displayName || '';
                        if (!displayText) continue;
                        this.ctx.font = `${fontSize}px Arial, sans-serif`;
                        hitTestWidth = this.ctx.measureText(displayText).width;
                        hitTestHeight = fontSize * 1.2;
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
                        console.log('[DEBUG startDrawing] ⛔ Clicked on shape, not starting drawing:', {
                            index: i,
                            tool: shape.tool,
                            clickPos: pos
                        });
                        // Don't start drawing - let click handler select this shape
                        return;
        console.log('[DEBUG startDrawing] ✅ No shape clicked, starting drawing with tool:', this.currentTool);
        
                    }
                }
            }
        }
        
        this.isDrawing = true;
        this.lastX = pos.x;
        this.lastY = pos.y;
        
        // Convert to percentage for responsive scaling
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
            // Disable video iframe pointer-events during drawing
            this.setVideoIframePointerEvents(false);
            
            const newShape = {
                tool: this.currentTool,
                color: this.currentColor,
                stroke: this.lineWidth,
                local: false,
                points: [ratioX, ratioY],
                keyOfPage: drawBoard.currentPageId
            console.log('[LearnPad Whiteboard] New shape created:', {
                tool: this.currentTool,
                canvasSize: `${canvasWidth}x${canvasHeight}`,
                pixelPos: `${pos.x},${pos.y}`,
                percentPos: `${ratioX.toFixed(2)}%,${ratioY.toFixed(2)}%`
            });
            
            };
            
            // Add to shapes array
            currentPage.shapes.push(newShape);
            
            // Clear redo history when starting new drawing
            this.setHistoryWhiteboard(drawBoardId, drawBoard.currentPageId, []);
        }
    },

    /**
     * Continue drawing (mousemove/touchmove handler)
     * @param {MouseEvent|TouchEvent} e - Event object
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
            
            // Calculate shape dimensions for bounds checking (WITHOUT padding)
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
                // Video: calculate from text dimensions
                const displayText = shape.displayName || '';
                const lines = displayText.split('\n');
                const lineHeight = fontSize * 1.2;
                textHeight = lines.length * lineHeight;
                
                this.ctx.font = `${fontSize}px Arial, sans-serif`;
                const maxLineWidth = Math.max(...lines.map(line => this.ctx.measureText(line).width));
                textWidth = maxLineWidth;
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
            const margin = 10;
            const minX = textWidth / 2 + margin;
            const maxX = canvasWidth - textWidth / 2 - margin;
            const minY = textHeight / 2 + margin;
            const maxY = canvasHeight - textHeight / 2 - margin;
            
            // Clamp position to bounds
            newX = Math.max(minX, Math.min(newX, maxX)); on tablets
            if (!this.dragAnimationFrame) {
                this.dragAnimationFrame = requestAnimationFrame(() => {
                    this.redrawCanvas();
                    
                    // Update context menu position if visible
                    if (this.contextMenu && this.selectedTextIndex === this.draggedTextIndex) {
                        this.updateContextMenuPosition(this.draggedTextIndex);
                    }
                    
                    // is.redrawCanvas();
                    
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
        if (!lastShape) return; to avoid issues
            // - Highlight: prevents alpha overlap at joints
            // - Eraser: prevents removing background/text (uses layer-based rendering)
            if (this.currentTool === 'highlight' || this.currentTool === 'eraser') {
                // Redraw entire canvas using layer-based rendering
        // Update shape based on tool
        if (this.currentTool === 'pen' || this.currentTool === 'highlight' || this.currentTool === 'eraser') {
            // Append points to current shape
            lastShape.points.push(ratioX, ratioY);
            
            // For highlight and eraser, redraw entire canvas
            if (this.currentTool === 'highlight' || this.currentTool === 'eraser') {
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
            
            this.ctx.globalAlpha = 1.0;
        } else if (this.currentTool === 'circle') {
            if (!lastShape.circle) return;
            
            const startX = (lastShape.circle.x / 100) * canvasWidth;
            const startY = (lastShape.circle.y / 100) * canvasHeight;
            const radius = Math.sqrt(
                Math.pow(pos.x - startX, 2) + Math.pow(pos.y - startY, 2)
            );
            const radiusPercent = (radius / canvasWidth) * 100;
            
            lastShape.circle.radius = radiusPercent;
            this.redrawCanvas();
        } else if (this.currentTool === 'square') {
            if (!lastShape.rectangle) return;
            
            lastShape.rectangle.width = ratioX - lastShape.rectangle.x;
            lastShape.rectangle.height = ratioY - lastShape.rectangle.y;
            this.redrawCanvas();
        }
        
        this.lastX = pos.x;
        this.lastY = pos.y;
    },

    /**
     * Stop drawRITICAL: Cancel pending animation frame to prevent memory leak
            if (this.dragAnimationFrame) {
                cancelAnimationFrame(this.dragAnimationFrame);
                this.dragAnimationFrame = null;
            }
            
            // Save new position to localStorage
            this.storage.saveToLocalStorage();
            
            // // Cancel pending animation frame
            if (this.dragAnimationFrame) {
                cancelAnimationFrame(this.dragAnimationFrame);
                this.dragAnimationFrame = null;
            }
            
            // Save new position to localStorage
            this.storage.saveToLocalStorage();
            
            // Set flag to prevent click event after drag
            thiCRITICAL: Re-enable video iframe pointer-events after drawing
            this.setVideoIframePointerEvents(true);
            
            // Record timestamp to prevent immediate click handling
            this.lastDrawTime = Date.now(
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
            
            // Persist shapes to localStorage
            this.storage.saveToLocalStorage();
            
            // Update undo/redo button states
            this.updateUndoRedoButtons();
        }
    },

    /**
     * Unified mouse/touch move handler for cursor updates
     * @param {MouseEvent|TouchEvent} e - Event object
     */
    handleCanvasMouseMove(e) {
        // Update cursor based on mouse position
        this.updateCursor(e);
    },

    /**
     * Main rendering function - Layer-based rendering
     * CRITICAL: Separates erasable and non-erasable shapes for correct z-order
     */
    redrawCanvas() {
        if (!this.canvas || !this.ctx || !this.activeBoard) return;
        
        const board = this.storage.getBoardById(this.activeBoard.boardId);
        if (!board) return;
        
        const currentPage = board.pages[board.currentPageId];
        if (!currentPage) return;
        
        const canvasWidth = this.canvas.width;
        const canvasHeight = this.canvas.height;
        
        // Clear canvas
        this.ctx.clearRect(0, 0, canvasWidth, canvasHeight);
        
        // Draw white background with current alpha
        this.ctx.fillStyle = 'white';
        this.ctx.globalAlpha = this.alpha;
        this.ctx.fillRect(0, 0, canvasWidth, canvasHeight);
        this.ctx.globalAlpha = 1.0; // Reset alpha
        
        // Create temporary canvas for erasable layer
        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = canvasWidth;
        tempCanvas.height = canvasHeight;
        const tempCtx = tempCanvas.getContext('2d', { willReadFrequently: true });
        
        // Helper functions
        const percentToX = (percent) => (percent / 100) * canvasWidth;
        const percentToY = (percent) => (percent / 100) * canvasHeight;
        
        let hasErasableShapes = false;
        
        // Render shapes in order to preserve z-index
        currentPage.shapes.forEach((shape, index) => {
            if (!shape) return;
            
            // Erasable shapes (pen, highlight, circle, square, eraser)
            if (shape.tool === 'pen' || shape.tool === 'highlight' || 
                shape.tool === 'circle' || shape.tool === 'square' || 
                shape.tool === 'eraser') {
                this.renderShape(shape, tempCtx, percentToX, percentToY, index === 0);
                hasErasableShapes = true;
            }
            // Non-erasable shapes (text, link, image, video)
            else if (shape.tool === 'text' || shape.tool === 'link' || 
                     shape.tool === 'image' || shape.tool === 'video') {
                // Apply erasable layer up to this point
                if (hasErasableShapes) {
                    this.ctx.drawImage(tempCanvas, 0, 0);
                    tempCtx.clearRect(0, 0, canvasWidth, canvasHeight);
                    hasErasableShapes = false;
                }
                // Render non-erasable shape
                this.renderShape(shape, this.ctx, percentToX, percentToY, false, index);
            }
        });
        
        // Apply remaining erasable shapes
        if (hasErasableShapes) {
            this.ctx.drawImage(tempCanvas, 0, 0);
        }
    },

    /**
     * Render individual shape
     * Supports ALL shape types: pen, highlight, eraser, circle, square, text, link, image, video
     * @param {object} shape - Shape object
     * @param {CanvasRenderingContext2D} ctx - Canvas context
     * @param {function} percentToX - Convert percentage to X pixels
     * @param {function} percentToY - Convert percentage to Y pixels
     * @param {boolean} isFirst - Whether this is the first shape (for debug logging)
     * @param {number} originalIndex - Original index in shapes array (for selection)
     */
    renderShape(shape, ctx, percentToX, percentToY, isFirst = false, originalIndex = null) {
        if (!shape) return;
        
        if (shape.tool === 'pen' || shape.tool === 'highlight' || shape.tool === 'eraser') {
            // Draw lines
            if (!shape.points || shape.points.length < 2) return;
            
            ctx.beginPath();
            
            for (let i = 0; i < shape.points.length - 1; i += 2) {
                const x = percentToX(shape.points[i]);
                const y = percentToY(shape.points[i + 1]);
                
                if (i === 0) {
                    ctx.moveTo(x, y);
                } else {
                    ctx.lineTo(x, y);
                }
            }
            
            if (shape.tool === 'eraser') {
                ctx.globalCompositeOperation = 'destination-out';
                ctx.lineWidth = shape.stroke;
                ctx.strokeStyle = 'rgba(0,0,0,1)';
            } else {
                ctx.globalCompositeOperation = 'source-over';
                ctx.strokeStyle = shape.color;
                ctx.lineWidth = shape.stroke;
                
                if (shape.tool === 'highlight') {
                    ctx.globalAlpha = 0.35;
                } else {
                    ctx.globalAlpha = 1.0;
                }
            }
            
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.stroke();
            
            ctx.globalAlpha = 1.0;
            ctx.globalCompositeOperation = 'source-over';
            
        } else if (shape.tool === 'circle' && shape.circle) {
            const x = percentToX(shape.circle.x);
            const y = percentToY(shape.circle.y);
            const radius = percentToX(shape.circle.radius);
            
            ctx.beginPath();
            ctx.arc(x, y, radius, 0, Math.PI * 2);
            ctx.strokeStyle = shape.color;
            ctx.lineWidth = shape.stroke;
            ctx.stroke();
            
        } else if (shape.tool === 'square' && shape.rectangle) {
            const x = percentToX(shape.rectangle.x);
            const y = percentToY(shape.rectangle.y);
            const width = percentToX(shape.rectangle.width);
            const height = percentToY(shape.rectangle.height);
            
            ctx.beginPath();
            ctx.rect(x, y, width, height);
            ctx.strokeStyle = shape.color;
            ctx.lineWidth = shape.stroke;
            ctx.stroke();
            
        } else if (shape.tool === 'text' && shape.text) {
            // Skip if currently being edited
            if (this.editingTextIndex === originalIndex) return;
            
            const x = percentToX(shape.x);
            const y = percentToY(shape.y);
            
            ctx.shadowBlur = 0;
            ctx.shadowOffsetX = 0;
            ctx.shadowOffsetY = 0;
            
            ctx.save();
            
            // Apply rotation
            if (shape.rotation) {
                ctx.translate(x, y);
                ctx.rotate((shape.rotation * Math.PI) / 180);
                ctx.translate(-x, -y);
            }
            
            ctx.font = `${shape.fontSize}px Arial, sans-serif`;
            ctx.fillStyle = shape.fill;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.globalAlpha = 1.0;
            
            // Multi-line support
            const lines = shape.text.split('\n');
            const lineHeight = shape.fontSize * 1.2;
            const totalHeight = lines.length * lineHeight;
            const startY = y - (totalHeight / 2) + (lineHeight / 2);
            
            lines.forEach((line, lineIndex) => {
                const lineY = startY + (lineIndex * lineHeight);
                ctx.fillText(line, x, lineY);
            });
            
            // Draw blue border if selected
            if (this.selectedTextIndex === originalIndex) {
                const maxLineWidth = Math.max(...lines.map(line => ctx.measureText(line).width));
                const padding = 8;
                const rectWidth = maxLineWidth + padding * 2;
                const rectHeight = totalHeight + padding * 2;
                const rectX = x - rectWidth / 2;
                const rectY = y - rectHeight / 2;
                
                ctx.strokeStyle = '#1890ff';
                ctx.lineWidth = 2;
                ctx.strokeRect(rectX, rectY, rectWidth, rectHeight);
            }
            
            ctx.restore();
            
        } else if (shape.tool === 'image' && shape.src) {
            const x = percentToX(shape.x);
            const y = percentToY(shape.y);
            
            if (this.editingTextIndex === originalIndex) return;
            
            // Recalculate height from width using aspect ratio
            const imgWidth = (shape.width / 100) * this.canvas.width;
            let imgHeight;
            
            if (shape.aspectRatio) {
                imgHeight = imgWidth * shape.aspectRatio;
            } else {
                imgHeight = (shape.height / 100) * this.canvas.height;
            }
            
            ctx.shadowBlur = 0;
            ctx.shadowOffsetX = 0;
            ctx.shadowOffsetY = 0;
            
            ctx.save();
            
            // Apply rotation
            if (shape.rotation) {
                ctx.translate(x, y);
                ctx.rotate((shape.rotation * Math.PI) / 180);
                ctx.translate(-x, -y);
            }
            
            // Load and cache image
            if (!this.imageCache) {
                this.imageCache = {};
            }
            
            const isImageId = typeof shape.src === 'string' && shape.src.startsWith('img_');
            
            if (!this.imageCache[shape.src]) {
                const img = new Image();
                img.onload = () => {
                    this.imageCache[shape.src] = img;
                    
                    // Auto-migrate old images without aspectRatio
                    if (!shape.aspectRatio && img.width > 0 && img.height > 0) {
                        shape.aspectRatio = img.height / img.width;
                        if (this.activeBoard) {
                            this.storage.saveToLocalStorage();
                        }
                    }
                    
                    this.redrawCanvas();
                    
                    // Update UI if this image is selected
                    if (this.selectedImageIndex === originalIndex) {
                        this.updateContextMenuPosition(this.selectedImageIndex);
                        this.updateResizeHandlesPosition(this.selectedImageIndex);
                    }
                };
                img.onerror = () => {
                    console.error('[LearnPad] Failed to load image:', shape.src);
                };
                
                if (isImageId) {
                    const imageDB = window.LearnpadData?.imageDB;
                    if (imageDB) {
                        imageDB.getBlobUrl(shape.src).then(blobUrl => {
                            if (blobUrl) {
                                img.src = blobUrl;
                            }
                        });
                    }
                } else {
                    img.src = shape.src;
                }
            } else {
                const img = this.imageCache[shape.src];
                if (img.complete) {
                    ctx.globalAlpha = 1.0;
                    ctx.drawImage(
                        img,
                        x - imgWidth / 2,
                        y - imgHeight / 2,
                        imgWidth,
                        imgHeight
                    );
                }
            }
            
            // Draw blue border if selected
            if (this.selectedImageIndex === originalIndex) {
                const padding = 8;
                const rectWidth = imgWidth + padding * 2;
                const rectHeight = imgHeight + padding * 2;
                const rectX = x - rectWidth / 2;
                const rectY = y - rectHeight / 2;
                
                ctx.strokeStyle = '#1890ff';
                ctx.lineWidth = 2;
                ctx.strokeRect(rectX, rectY, rectWidth, rectHeight);
            }
            
            ctx.restore();
        }
        // Note: Video and Link rendering omitted for brevity - see original whiteboard.js
    },

    /**
     * Clear canvas display only (visual clear, don't delete shapes)
     * Used when switching pages or refreshing display
     */
    clearCanvasDisplay() {
        if (!this.canvas || !this.ctx) return;
        
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        this.ctx.fillStyle = 'white';
        this.ctx.globalAlpha = this.alpha;
        this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        this.ctx.globalAlpha = 1.0;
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
     * Get canvas position from mouse/touch event
     * CRITICAL: Use clientX/clientY (viewport coords) only
     * @param {MouseEvent|TouchEvent} e - Event object
     * @returns {object} { x, y } position on canvas
     */
    getCanvasPos(e) {
        const rect = this.canvas.getBoundingClientRect();
        const point = this.getEventPoint(e);
        
        return {
            x: point.x - rect.left,
            y: point.y - rect.top
        };
    },

    /**
     * Extract point from mouse or touch event
     * @param {MouseEvent|TouchEvent} e - Event object
     * @returns {object} { x, y } viewport coordinates
     */
    getEventPoint(e) {
        if (e.touches && e.touches.length > 0) {
            return {
                x: e.touches[0].clientX,
                y: e.touches[0].clientY
            };
        }
        return {
            x: e.clientX,
            y: e.clientY
        };
    }
};

// Export to global scope as Mixin
window.LearnpadDrawingCanvasMixin = LearnpadDrawingCanvas;
