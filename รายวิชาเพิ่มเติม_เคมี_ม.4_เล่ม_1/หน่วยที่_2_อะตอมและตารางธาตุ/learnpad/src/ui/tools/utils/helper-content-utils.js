/**
 * LearnPad Helper Content Utilities - Phase 19
 * Text Shape Creation + Resize Handles + Context Menu
 * 
 * Dependencies:
 * - window.LearnpadConstants (C)
 * - this.activeBoard
 * - this.storage
 * - this.labels
 * - this.canvas
 * - this.ctx
 * - this.resizeHandlesContainer
 * - this.contextMenu
 * - this.setHistoryWhiteboard()
 * - this.updateUndoRedoButtons()
 * - this.redrawCanvas()
 * - this.renderVideoIframe()
 * - this.updateToolButtons()
 * - this.hideResizeHandles()
 * - this.hideContextMenu()
 * - this.calculateShapeDisplayDimensions()
 * - this.updateResizeHandlesPosition()
 * - this.updateContextMenuPosition()
 * - this.handleMenuEdit()
 * - this.handleLinkClick()
 * - this.handleMenuDuplicate()
 * - this.handleMenuDelete()
 * - this.createCopyIconSVG()
 */

(function(window) {
    'use strict';

    const C = window.LearnpadConstants;

    window.LearnpadHelperContentUtils = {

        /**
         * Create text shape at center of canvas
         * Called when user clicks Text toolbar button
         * Matches useTextEditing.tsx -> addTextShape() behavior
         */
        createTextShape() {
            if (!this.activeBoard) return;
            
            const boardId = this.activeBoard.boardId;
            const board = this.storage.getBoardById(boardId);
            if (!board) return;
            
            const currentPage = board.pages[board.currentPageId];
            if (!currentPage) return;
            
            // Create new text shape at center (50%, 50%)
            const newShape = {
                tool: 'text',
                text: this.labels.doubleClickToEdit,  // Matching reference: doubleClickEditText
                x: 50,  // Center (percentage)
                y: 50,  // Center (percentage)
                fontSize: 24,  // Default font size
                fill: '#000000',  // Black color (default)
                keyOfPage: board.currentPageId,
                local: false,
                rotation: 0  // Default rotation
            };
            
            // Add shape to array
            currentPage.shapes.push(newShape);
            
            // Clear redo history when adding new shape
            this.setHistoryWhiteboard(boardId, board.currentPageId, []);
            
            // Save to localStorage (CRITICAL)
            this.storage.saveToLocalStorage();
            
            // Redraw canvas to show new text
            this.redrawCanvas();
            
            // Update undo/redo buttons
            this.updateUndoRedoButtons();
            
            // Reset tool to cursor after creating text
            this.currentTool = 'cursor';
            this.updateToolButtons();
            
            // Clear lastDrawTime to allow immediate click on text
            // Text creation is NOT a drawing operation, so clicks should work immediately
            this.lastDrawTime = 0;
        },

        /**
         * Show resize handles for selected text/image on canvas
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
            container.style.zIndex = '10001'; // Above video iframe (10000), below context menu (10002)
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
                handle.style.zIndex = '10003'; // Above video iframe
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
                
                // Add resize drag handler with touch support for tablets
                let startFontSize = 0;
                let startWidth = 0;
                let startHeight = 0;
                let startY = 0;
                let startX = 0;
                
                const startResize = (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    
                    // Get event point (mouse or touch)
                    const point = e.touches ? e.touches[0] : e;
                    
                    startFontSize = shape.fontSize || 24;
                    startWidth = shape.width || 0;
                    startHeight = shape.height || 0;
                    startY = point.clientY;
                    startX = point.clientX;
                    
                    const onMove = (moveEvent) => {
                        moveEvent.preventDefault();
                        moveEvent.stopPropagation();
                        
                        // Get event point (mouse or touch)
                        const movePoint = moveEvent.touches ? moveEvent.touches[0] : moveEvent;
                        
                        // Video/Image resizes box (width/height), Text/Link resizes fontSize
                        if ((shape.tool === 'video' || shape.tool === 'image') && shape.width && shape.height) {
                            // Video/Image: resize box dimensions
                            let deltaY = movePoint.clientY - startY;
                            let deltaX = movePoint.clientX - startX;
                            
                            // CRITICAL: Apply rotation transformation to deltas
                            // When shape is rotated, mouse delta needs to be rotated too
                            const rotation = shape.rotation || 0;
                            const rad = (rotation * Math.PI) / 180;
                            const cos = Math.cos(-rad); // Negative to reverse rotation
                            const sin = Math.sin(-rad);
                            const rotatedDeltaX = deltaX * cos - deltaY * sin;
                            const rotatedDeltaY = deltaX * sin + deltaY * cos;
                            
                            // Use rotated deltas for resize calculation
                            deltaY = rotatedDeltaY;
                            deltaX = rotatedDeltaX;
                            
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
                                
                                // Minimum only (5%), no maximum limit for edge handles
                                newWidth = Math.max(5, newWidth);
                                
                                // Update width only, keep height
                                shape.width = newWidth;
                                shape.height = startHeight;
                                
                                // Recalculate aspect ratio for image (to prevent render from overriding height)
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
                            let deltaY = movePoint.clientY - startY;
                            let deltaX = movePoint.clientX - startX;
                            
                            // CRITICAL: Apply rotation transformation to deltas (same as image/video)
                            // When shape is rotated, mouse delta needs to be rotated too
                            const rotation = shape.rotation || 0;
                            const rad = (rotation * Math.PI) / 180;
                            const cos = Math.cos(-rad); // Negative to reverse rotation
                            const sin = Math.sin(-rad);
                            const rotatedDeltaX = deltaX * cos - deltaY * sin;
                            const rotatedDeltaY = deltaX * sin + deltaY * cos;
                            
                            // Use rotated deltas for resize calculation
                            deltaY = rotatedDeltaY;
                            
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
                        // Remove both pointer and touch listeners
                        document.removeEventListener('pointermove', onMove, { passive: false });
                        document.removeEventListener('pointerup', onUp, { passive: false });
                        document.removeEventListener('touchmove', onMove, { passive: false });
                        document.removeEventListener('touchend', onUp, { passive: false });
                        
                        // Save to localStorage
                        this.storage.saveToLocalStorage();
                        
                        // Update video iframe after resize
                        if (shape.tool === 'video' && shape.src) {
                            this.renderVideoIframe();
                        }
                        
                        if (shape.tool === 'video') {
                        } else {
                        }
                    };
                    
                    // Add both pointer and touch listeners for tablet compatibility
                    document.addEventListener('pointermove', onMove, { passive: false });
                    document.addEventListener('pointerup', onUp, { passive: false });
                    document.addEventListener('touchmove', onMove, { passive: false });
                    document.addEventListener('touchend', onUp, { passive: false });
                };
                
                // Support both pointer and touch events
                handle.addEventListener('pointerdown', startResize);
                handle.addEventListener('touchstart', startResize, { passive: false });
                
                container.appendChild(handle);
            });
            
            // Add rotation handle at top center (single-click mode)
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
            // Add touch-action for iPad/Tablet smooth rotation (single-click handles)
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
            
            // Add rotation drag handler with touch support for tablets
            const startRotation = (e) => {
                e.preventDefault();
                e.stopPropagation();
                
                rotationHandle.style.cursor = 'grabbing';
                
                // Get center point of text on canvas
                const centerX = canvasRect.left + displayX;
                const centerY = canvasRect.top + displayY;
                
                // Get event point (mouse or touch)
                const point = e.touches ? e.touches[0] : e;
                
                // Calculate initial angle
                const startAngle = Math.atan2(point.clientY - centerY, point.clientX - centerX);
                const startRotation = shape.rotation || 0;
                
                const onMove = (moveEvent) => {
                    moveEvent.preventDefault();
                    moveEvent.stopPropagation();
                    
                    // Get event point (mouse or touch)
                    const movePoint = moveEvent.touches ? moveEvent.touches[0] : moveEvent;
                    
                    // Calculate current angle
                    const currentAngle = Math.atan2(movePoint.clientY - centerY, movePoint.clientX - centerX);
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
                    
                    // Remove both pointer and touch listeners
                    document.removeEventListener('pointermove', onMove, { passive: false });
                    document.removeEventListener('pointerup', onUp, { passive: false });
                    document.removeEventListener('touchmove', onMove, { passive: false });
                    document.removeEventListener('touchend', onUp, { passive: false });
                    
                    // Save to localStorage
                    this.storage.saveToLocalStorage();
                    
                    // Update video iframe after rotation
                    if (shape.tool === 'video' && shape.src) {
                        this.renderVideoIframe();
                    }
                };
                
                // Add both pointer and touch listeners for tablet compatibility
                document.addEventListener('pointermove', onMove, { passive: false });
                document.addEventListener('pointerup', onUp, { passive: false });
                document.addEventListener('touchmove', onMove, { passive: false });
                document.addEventListener('touchend', onUp, { passive: false });
            };
            
            // Support both pointer and touch events
            rotationHandle.addEventListener('pointerdown', startRotation);
            rotationHandle.addEventListener('touchstart', startRotation, { passive: false });
            
            container.appendChild(connectionLine);
            container.appendChild(rotationHandle);
            
            document.body.appendChild(container);
            this.resizeHandlesContainer = container;
        },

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
         * Show context menu for selected text
         * @param {number} index - Index of text shape in shapes array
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
            menu.style.zIndex = '10002'; // Above video iframe (10000) and resize handles (10001)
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
            } else if (shape.tool === 'video' && shape.width && shape.height) {
                // Video with dimensions: calculate from width with 16:9 aspect ratio
                const videoWidth = (shape.width / 100) * canvasWidth;
                const videoHeight = videoWidth * (9 / 16); // Always 16:9 aspect ratio
                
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
            // Use dynamic gap to avoid rotation icon overlap
            const gap = this.getContextMenuGap(shape, shapeHeight, scaleY);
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
        }

    };

})(window);
