/**
 * LearnPad Resize Handles Interaction Mixin
 * 
 * Handles resize and rotation for text/link/video/image shapes.
 * 
 * Features:
 * - 8-point resize system (4 corners + 4 edges for image/video)
 * - 4-point resize system (4 corners only for text/link)
 * - Corner resize: maintain aspect ratio
 * - Edge resize: free dimensions, recalculate aspectRatio
 * - Rotation handle at top center
 * - Touch event support for tablets/iPad
 * - Real-time visual feedback during resize/rotate
 * 
 * Following copilot-instructions.md:
 * - Use percentage coordinates
 * - Support rotation
 * - Aspect ratio preservation for images
 * - Video iframe updates during resize/rotate
 */

(function(window) {
    'use strict';

    const C = window.LearnpadConstants;
    if (!C) {
        console.error('[LearnPad Resize Handles] Constants not loaded!');
        return;
    }

    /**
     * Resize Handles Mixin
     * Methods to be added to LearnpadWhiteboardManager
     */
    window.LearnpadResizeHandlesMixin = {
        /**
         * Show resize handles for selected text/link/video/image on canvas
         * @param {number} index - Index of shape in shapes array
         */
        showResizeHandles(index) {
            if (!this.activeBoard || !this.canvas) return;
            
            const boardId = this.activeBoard.boardId;
            const board = this.storage.getBoardById(boardId);
            if (!board) return;
            
            const currentPage = board.pages[board.currentPageId];
            if (!currentPage) return;
            
            const shape = currentPage.shapes[index];
            if (!shape || (shape.tool !== 'text' && shape.tool !== 'link' && shape.tool !== 'video' && shape.tool !== 'image')) return;
            
            // Remove existing handles
            this.hideResizeHandles();
            
            // Calculate text/link dimensions and position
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
            
            // CRITICAL: Use helper method to calculate dimensions
            const { finalTextWidth, finalTextHeight } = this.calculateShapeDisplayDimensions(shape, canvasWidth, canvasHeight);
            
            // Scale text dimensions to display size
            const displayTextWidth = finalTextWidth * scaleX;
            const displayTextHeight = finalTextHeight * scaleY;
            
            // CRITICAL: Frame size = textarea size exactly (no outline compensation)
            // Double-click textarea includes padding in its dimensions
            // Single-click frame should match exactly
            const displayFrameWidth = displayTextWidth;
            const displayFrameHeight = displayTextHeight;
            
            // Create overlay container for handles
            const container = document.createElement('div');
            container.className = 'learnpad-text-resize-handles';
            container.style.position = 'absolute';
            container.style.left = (canvasRect.left + displayX) + 'px';
            container.style.top = (canvasRect.top + displayY) + 'px';
            container.style.width = displayFrameWidth + 'px';
            container.style.height = displayFrameHeight + 'px';
            container.style.pointerEvents = 'none'; // Let clicks pass through
            container.style.zIndex = '999998'; // Below context menu (999999)
            // CRITICAL: Apply rotation to match text rotation
            const rotation = shape.rotation || 0;
            container.style.transform = `translate(-50%, -50%) rotate(${rotation}deg)`;
            container.style.transformOrigin = 'center center';
            
            // Create resize handles
            const corners = ['top-left', 'top-right', 'bottom-left', 'bottom-right'];
            const handleSize = 16;
            
            // CRITICAL: For image and video, add middle edge handles (8 total)
            const allHandles = [...corners];
            if (shape.tool === 'image' || shape.tool === 'video') {
                allHandles.push('top', 'right', 'bottom', 'left');
            }
            
            // CRITICAL: Cursor direction mapping
            const cursorMap = {
                'top-left': 'nwse-resize',
                'top-right': 'nesw-resize',
                'bottom-left': 'nesw-resize',
                'bottom-right': 'nwse-resize',
                'top': 'ns-resize',
                'right': 'ew-resize',
                'bottom': 'ns-resize',
                'left': 'ew-resize'
            };
            
            allHandles.forEach(corner => {
                const handle = document.createElement('div');
                handle.className = `learnpad-resize-handle learnpad-resize-${corner}`;
                handle.style.position = 'absolute';
                handle.style.width = handleSize + 'px';
                handle.style.height = handleSize + 'px';
                handle.style.background = 'white';
                handle.style.border = '3px solid #1890ff';
                handle.style.borderRadius = '4px';
                handle.style.cursor = cursorMap[corner];
                handle.style.zIndex = '10002';
                handle.style.pointerEvents = 'auto';
                handle.style.boxShadow = '0 2px 4px rgba(0,0,0,0.1)';
                // CRITICAL: Add touch-action for iPad/Tablet smooth resizing (single-click handles)
                handle.style.touchAction = 'none';
                
                // Position handles (corners and edges)
                if (corner === 'top') {
                    // Top edge - middle
                    handle.style.top = -handleSize / 2 + 'px';
                    handle.style.left = '50%';
                    handle.style.transform = 'translateX(-50%)';
                } else if (corner === 'right') {
                    // Right edge - middle
                    handle.style.right = -handleSize / 2 + 'px';
                    handle.style.top = '50%';
                    handle.style.transform = 'translateY(-50%)';
                } else if (corner === 'bottom') {
                    // Bottom edge - middle
                    handle.style.bottom = -handleSize / 2 + 'px';
                    handle.style.left = '50%';
                    handle.style.transform = 'translateX(-50%)';
                } else if (corner === 'left') {
                    // Left edge - middle
                    handle.style.left = -handleSize / 2 + 'px';
                    handle.style.top = '50%';
                    handle.style.transform = 'translateY(-50%)';
                } else {
                    // Corner handles
                    if (corner.includes('top')) {
                        handle.style.top = -handleSize / 2 + 'px';
                    } else {
                        handle.style.bottom = -handleSize / 2 + 'px';
                    }
                    
                    if (corner.includes('left')) {
                        handle.style.left = -handleSize / 2 + 'px';
                    } else {
                        handle.style.right = -handleSize / 2 + 'px';
                    }
                }
                
                // Add resize drag handler
                let startFontSize = 0;
                let startWidth = 0;
                let startHeight = 0;
                let startY = 0;
                let startX = 0;
                
                handle.addEventListener('pointerdown', (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    
                    startFontSize = shape.fontSize || 24;
                    startWidth = shape.width || 0;
                    startHeight = shape.height || 0;
                    startY = e.clientY;
                    startX = e.clientX;
                    
                    const onMove = (moveEvent) => {
                        moveEvent.preventDefault();
                        moveEvent.stopPropagation();
                        
                        // CRITICAL: Video/Image resizes box (width/height), Text/Link resizes fontSize
                        if ((shape.tool === 'video' || shape.tool === 'image') && shape.width && shape.height) {
                            // Video/Image: resize box dimensions
                            let deltaY = moveEvent.clientY - startY;
                            let deltaX = moveEvent.clientX - startX;
                            
                            // CRITICAL: Edge handles resize freely (no aspect ratio), Corner handles maintain aspect ratio
                            if (corner === 'top' || corner === 'bottom') {
                                // Vertical edge: resize height only (no aspect ratio)
                                if (corner === 'top') deltaY = -deltaY;
                                const heightChange = deltaY / 5;
                                let newHeight = startHeight + heightChange;
                                
                                // CRITICAL: Minimum only (5%), no maximum limit for edge handles
                                newHeight = Math.max(5, newHeight);
                                
                                // Update height only, keep width
                                shape.height = newHeight;
                                shape.width = startWidth;
                                
                                // CRITICAL: Recalculate aspect ratio for image (to prevent render from overriding height)
                                if (shape.tool === 'image') {
                                    // Convert percentages to pixels for aspect ratio calculation
                                    const canvasWidth = this.canvas.width;
                                    const canvasHeight = this.canvas.height;
                                    const widthPixels = (shape.width / 100) * canvasWidth;
                                    const heightPixels = (shape.height / 100) * canvasHeight;
                                    shape.aspectRatio = heightPixels / widthPixels;
                                }
                            } else if (corner === 'left' || corner === 'right') {
                                // Horizontal edge: resize width only (no aspect ratio)
                                if (corner === 'left') deltaX = -deltaX;
                                const widthChange = deltaX / 5;
                                let newWidth = startWidth + widthChange;
                                
                                // CRITICAL: Minimum only (5%), no maximum limit for edge handles
                                newWidth = Math.max(5, newWidth);
                                
                                // Update width only, keep height
                                shape.width = newWidth;
                                shape.height = startHeight;
                                
                                // CRITICAL: Recalculate aspect ratio for image (to prevent render from overriding height)
                                if (shape.tool === 'image') {
                                    // Convert percentages to pixels for aspect ratio calculation
                                    const canvasWidth = this.canvas.width;
                                    const canvasHeight = this.canvas.height;
                                    const widthPixels = (shape.width / 100) * canvasWidth;
                                    const heightPixels = (shape.height / 100) * canvasHeight;
                                    shape.aspectRatio = heightPixels / widthPixels;
                                }
                            } else {
                                // Corner handles: maintain aspect ratio (original behavior)
                                if (corner.includes('top')) {
                                    deltaY = -deltaY; // Invert for top corners
                                }
                                const sizeChange = deltaY / 5;
                                let newWidth = startWidth + sizeChange;
                                
                                // Clamp width (10% to 80%)
                                newWidth = Math.max(10, Math.min(80, newWidth));
                                
                                // Maintain aspect ratio based on original
                                const aspectRatio = startHeight / startWidth;
                                const newHeight = newWidth * aspectRatio;
                                shape.width = newWidth;
                                shape.height = newHeight;
                            }
                        } else {
                            // Text/Link: resize fontSize
                            let deltaY = moveEvent.clientY - startY;
                            if (corner.includes('top')) {
                                deltaY = -deltaY; // Invert for top corners
                            }
                            const fontSizeChange = Math.round(deltaY / 3);
                            let newFontSize = startFontSize + fontSizeChange;
                            
                            // Clamp font size
                            newFontSize = Math.max(12, Math.min(120, newFontSize));
                            
                            // Update shape
                            shape.fontSize = newFontSize;
                        }
                        
                        // Redraw canvas and update handles position
                        this.redrawCanvas();
                        this.updateResizeHandlesPosition(index);
                        this.updateContextMenuPosition(index);
                        
                        // CRITICAL: Update video iframe during resize (real-time)
                        if (shape.tool === 'video' && shape.src) {
                            this.renderVideoIframe();
                        }
                    };
                    
                    const onUp = () => {
                        document.removeEventListener('pointermove', onMove, { passive: false });
                        document.removeEventListener('pointerup', onUp, { passive: false });
                        
                        // CRITICAL: Save to localStorage
                        this.storage.saveToLocalStorage();
                        
                        // CRITICAL: Update video iframe after resize
                        if (shape.tool === 'video' && shape.src) {
                            this.renderVideoIframe();
                        }
                    };
                    
                    document.addEventListener('pointermove', onMove, { passive: false });
                    document.addEventListener('pointerup', onUp, { passive: false });
                });
                
                container.appendChild(handle);
            });
            
            // CRITICAL: Add rotation handle at top center (single-click mode)
            const rotationHandle = document.createElement('div');
            rotationHandle.className = 'learnpad-rotation-handle';
            rotationHandle.style.position = 'absolute';
            rotationHandle.style.width = handleSize + 'px';
            rotationHandle.style.height = handleSize + 'px';
            rotationHandle.style.background = 'white';
            rotationHandle.style.border = '3px solid #1890ff';
            rotationHandle.style.borderRadius = '4px';
            rotationHandle.style.cursor = 'grab';
            rotationHandle.style.zIndex = '10002';
            rotationHandle.style.pointerEvents = 'auto';
            rotationHandle.style.boxShadow = '0 2px 4px rgba(0,0,0,0.1)';
            // CRITICAL: Add touch-action for iPad/Tablet smooth rotation (single-click handles)
            rotationHandle.style.touchAction = 'none';
            
            // Position at top center, above the text (4x distance)
            const rotationDistance = handleSize * 4; // CHANGED: 2x further
            rotationHandle.style.top = -rotationDistance + 'px';
            rotationHandle.style.left = '50%';
            rotationHandle.style.transform = 'translateX(-50%)';
            
            // Add connecting line between text box and rotation handle
            const connectionLine = document.createElement('div');
            connectionLine.className = 'learnpad-rotation-line';
            connectionLine.style.position = 'absolute';
            connectionLine.style.width = '2px';
            connectionLine.style.height = (rotationDistance - handleSize / 2) + 'px';
            connectionLine.style.background = '#1890ff';
            connectionLine.style.top = -(rotationDistance - handleSize / 2) + 'px';
            connectionLine.style.left = '50%';
            connectionLine.style.transform = 'translateX(-50%)';
            connectionLine.style.pointerEvents = 'none';
            connectionLine.style.zIndex = '10001';
            
            // Add rotation icon
            rotationHandle.innerHTML = `
                <svg width="10" height="10" viewBox="0 0 16 16" style="display:block;margin:auto;margin-top:3px;" fill="none" stroke="#1890ff" stroke-width="2">
                    
                </svg>
            `;
            
            // Add rotation drag handler
            rotationHandle.addEventListener('pointerdown', (e) => {
                e.preventDefault();
                e.stopPropagation();
                
                rotationHandle.style.cursor = 'grabbing';
                
                // Get center point of text on canvas
                const centerX = canvasRect.left + displayX;
                const centerY = canvasRect.top + displayY;
                
                // Calculate initial angle
                const startAngle = Math.atan2(e.clientY - centerY, e.clientX - centerX);
                const startRotation = shape.rotation || 0;
                
                const onMove = (moveEvent) => {
                    moveEvent.preventDefault();
                    moveEvent.stopPropagation();
                    
                    // Calculate current angle
                    const currentAngle = Math.atan2(moveEvent.clientY - centerY, moveEvent.clientX - centerX);
                    const deltaAngle = currentAngle - startAngle;
                    
                    // Convert to degrees
                    let newRotation = startRotation + (deltaAngle * 180 / Math.PI);
                    
                    // Normalize to 0-360 range
                    newRotation = ((newRotation % 360) + 360) % 360;
                    
                    // Update shape rotation
                    shape.rotation = newRotation;
                    
                    // Redraw canvas and update handles position
                    this.redrawCanvas();
                    this.updateResizeHandlesPosition(index);
                    this.updateContextMenuPosition(index);
                    
                    // CRITICAL: Update video iframe during rotation (real-time)
                    if (shape.tool === 'video' && shape.src) {
                        this.renderVideoIframe();
                    }
                };
                
                const onUp = (upEvent) => {
                    upEvent.preventDefault();
                    upEvent.stopPropagation();
                    
                    rotationHandle.style.cursor = 'grab';
                    
                    document.removeEventListener('pointermove', onMove, { passive: false });
                    document.removeEventListener('pointerup', onUp, { passive: false });
                    
                    // Save to localStorage
                    this.storage.saveToLocalStorage();
                    
                    // CRITICAL: Update video iframe after rotation
                    if (shape.tool === 'video' && shape.src) {
                        this.renderVideoIframe();
                    }
                };
                
                document.addEventListener('pointermove', onMove, { passive: false });
                document.addEventListener('pointerup', onUp, { passive: false });
            });
            
            container.appendChild(connectionLine);
            container.appendChild(rotationHandle);
            
            document.body.appendChild(container);
            this.resizeHandlesContainer = container;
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
         * Update resize handles position during drag or canvas changes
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
            
            // CRITICAL: Use helper method to calculate dimensions
            const { finalTextWidth, finalTextHeight } = this.calculateShapeDisplayDimensions(shape, canvasWidth, canvasHeight);
            
            const displayTextWidth = finalTextWidth * scaleX;
            const displayTextHeight = finalTextHeight * scaleY;
            
            // CRITICAL: Frame size = textarea size exactly (no outline compensation)
            const displayFrameWidth = displayTextWidth;
            const displayFrameHeight = displayTextHeight;
            
            // Update container position
            this.resizeHandlesContainer.style.left = (canvasRect.left + displayX) + 'px';
            this.resizeHandlesContainer.style.top = (canvasRect.top + displayY) + 'px';
            this.resizeHandlesContainer.style.width = displayFrameWidth + 'px';
            this.resizeHandlesContainer.style.height = displayFrameHeight + 'px';
            // CRITICAL: Update rotation to match text/link rotation
            const rotation = shape.rotation || 0;
            this.resizeHandlesContainer.style.transform = `translate(-50%, -50%) rotate(${rotation}deg)`;
        },

        /**
         * Detect which resize handle was clicked (hit test)
         * @param {object} pos - {x, y} position in canvas pixels
         * @param {object} shape - Shape object
         * @returns {string|null} - Handle name ('tl', 'tr', 'br', 'bl', 't', 'r', 'b', 'l') or null
         */
        detectResizeHandle(pos, shape) {
            if (!shape || !this.canvas) return null;
            
            const canvasWidth = this.canvas.width;
            const canvasHeight = this.canvas.height;
            
            // Calculate shape position and dimensions
            const imgX = (shape.x / 100) * canvasWidth;
            const imgY = (shape.y / 100) * canvasHeight;
            
            let imgWidth, imgHeight;
            
            if (shape.tool === 'image' && shape.width && shape.height) {
                imgWidth = (shape.width / 100) * canvasWidth;
                if (shape.aspectRatio) {
                    imgHeight = imgWidth * shape.aspectRatio;
                } else {
                    imgHeight = (shape.height / 100) * canvasHeight;
                }
            } else if (shape.tool === 'video' && shape.width && shape.height) {
                imgWidth = (shape.width / 100) * canvasWidth;
                imgHeight = (shape.height / 100) * canvasWidth; // 16:9 aspect ratio
            } else if (shape.tool === 'text' || shape.tool === 'link') {
                const fontSize = shape.fontSize || 24;
                const displayText = shape.tool === 'text' ? 
                    (shape.text || this.labels.doubleClickToEdit) : 
                    (shape.displayName || '');
                const lines = displayText.split('\n');
                const lineHeight = fontSize * 1.2;
                imgHeight = lines.length * lineHeight;
                
                // Measure text width
                this.ctx.font = `${fontSize}px Arial, sans-serif`;
                const maxLineWidth = Math.max(...lines.map(line => this.ctx.measureText(line).width));
                imgWidth = maxLineWidth;
            } else {
                return null;
            }
            
            const handleSize = 12;
            const handles = {
                tl: { x: imgX - imgWidth/2, y: imgY - imgHeight/2 },           // Top-Left
                tr: { x: imgX + imgWidth/2, y: imgY - imgHeight/2 },           // Top-Right
                bl: { x: imgX - imgWidth/2, y: imgY + imgHeight/2 },           // Bottom-Left
                br: { x: imgX + imgWidth/2, y: imgY + imgHeight/2 },           // Bottom-Right
                t:  { x: imgX,              y: imgY - imgHeight/2 },           // Top
                r:  { x: imgX + imgWidth/2, y: imgY },                         // Right
                b:  { x: imgX,              y: imgY + imgHeight/2 },           // Bottom
                l:  { x: imgX - imgWidth/2, y: imgY }                          // Left
            };
            
            for (const [name, handle] of Object.entries(handles)) {
                if (Math.abs(pos.x - handle.x) < handleSize && 
                    Math.abs(pos.y - handle.y) < handleSize) {
                    return name;  // 'tl', 'tr', 'br', 'bl', 't', 'r', 'b', 'l'
                }
            }
            
            return null;
        }
    };

    // Export
    window.LearnpadResizeHandlesMixin = window.LearnpadResizeHandlesMixin;

})(window);
