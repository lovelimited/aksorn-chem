/**
 * LearnPad Resize Handles Mixin
 * Extracted from whiteboard.js - Resize handles for text/link/video/image shapes
 * 
 * Handles:
 * - 8-point resize system (4 corners + 4 edges for image/video)
 * - Corner handles: maintain aspect ratio
 * - Edge handles: free resize (width or height independently)
 * - Rotation handle (top center with connecting line)
 * - Touch support for iPad/Tablet (pointer events, touch-action)
 * - Real-time position updates during drag
 */

(function(window) {
    'use strict';

    const LearnpadResizeHandlesMixin = {
        /**
         * Show resize handles for selected text/link/video/image on canvas
         * 8-point system for image/video (corners + edges)
         * 4-point system for text/link (corners only)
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
            
            // Use helper method to calculate dimensions
            const { finalTextWidth, finalTextHeight } = this.calculateShapeDisplayDimensions(shape, canvasWidth, canvasHeight);
            
            // Scale text dimensions to display size
            const displayTextWidth = finalTextWidth * scaleX;
            const displayTextHeight = finalTextHeight * scaleY;
            
            // Frame size = textarea size exactly (no outline compensation)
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
            // Apply rotation to match text rotation
            const rotation = shape.rotation || 0;
            container.style.transform = `translate(-50%, -50%) rotate(${rotation}deg)`;
            container.style.transformOrigin = 'center center';
            
            // Create resize handles
            const corners = ['top-left', 'top-right', 'bottom-left', 'bottom-right'];
            const handleSize = 16;
            
            // For image and video, add middle edge handles (8 total)
            const allHandles = [...corners];
            if (shape.tool === 'image' || shape.tool === 'video') {
                allHandles.push('top', 'right', 'bottom', 'left');
            }
            
            // Cursor direction mapping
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
                // Add touch-action for iPad/Tablet smooth resizing (single-click handles)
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
                        
                        // Video/Image resizes box (width/height), Text/Link resizes fontSize
                        if ((shape.tool === 'video' || shape.tool === 'image') && shape.width && shape.height) {
                            // Video/Image: resize box dimensions
                            let deltaY = moveEvent.clientY - startY;
                            let deltaX = moveEvent.clientX - startX;
                            
                            // Edge handles resize freely (no aspect ratio), Corner handles maintain aspect ratio
                            if (corner === 'top' || corner === 'bottom') {
                                // Vertical edge: resize height only (no aspect ratio)
                                if (corner === 'top') deltaY = -deltaY;
                                const heightChange = deltaY / 5;
                                let newHeight = startHeight + heightChange;
                                
                                // Minimum only (5%), no maximum limit for edge handles
                                newHeight = Math.max(5, newHeight);
                                
                                // Update height only, keep width
                                shape.height = newHeight;
                                shape.width = startWidth;
                                
                                // Recalculate aspect ratio for image (to prevent render from overriding height)
                                if (shape.tool === 'image') {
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
                                
                                // Minimum only (5%), no maximum limit for edge handles
                                newWidth = Math.max(5, newWidth);
                                
                                // Update width only, keep height
                                shape.width = newWidth;
                                shape.height = startHeight;
                                
                                // Recalculate aspect ratio for image
                                if (shape.tool === 'image') {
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
                        
                        // Update video iframe during resize (real-time)
                        if (shape.tool === 'video' && shape.src) {
                            this.renderVideoIframe();
                        }
                    };
                    
                    const onUp = () => {
                        document.removeEventListener('pointermove', onMove, { passive: false });
                        document.removeEventListener('pointerup', onUp, { passive: false });
                        
                        // Save to localStorage
                        this.storage.saveToLocalStorage();
                        
                        // Update video iframe after resize
                        if (shape.tool === 'video' && shape.src) {
                            this.renderVideoIframe();
                        }
                    };
                    
                    document.addEventListener('pointermove', onMove, { passive: false });
                    document.addEventListener('pointerup', onUp, { passive: false });
                });
                
                container.appendChild(handle);
            });
            
            // Add rotation handle at top center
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
            // Add touch-action for iPad/Tablet smooth rotation
            rotationHandle.style.touchAction = 'none';
            
            // Position at top center, above the text (4x distance)
            const rotationDistance = handleSize * 4;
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
                    
                    // Update video iframe during rotation (real-time)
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
                    
                    // Update video iframe after rotation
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
         * Update resize handles position during text drag
         * CRITICAL: Must use helper method to calculate dimensions with aspect ratio
         * @param {number} index - Index of text shape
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
        }
    };

    // Export mixin
    window.LearnpadResizeHandlesMixin = LearnpadResizeHandlesMixin;

})(window);
