/**
 * Text Editing Utilities
 * Handles text input overlay, resize handles, rotation, and commit logic
 * 
 * Extracted from whiteboard.js Phase 10
 */

(function() {
    'use strict';

    window.LearnpadTextEditingUtils = {
        
        /**
         * Enter text edit mode for a text shape
         * Creates text input overlay for editing
         * @param {number} shapeIndex - Index of text shape in shapes array
         */
        enterTextEditMode(shapeIndex) {
            if (!this.activeBoard) return;
            
            // Hide single-click resize handles before entering edit mode
            this.hideResizeHandles();
            
            // Clear lastDrawTime to allow immediate click outside
            this.lastDrawTime = 0;
            
            const boardId = this.activeBoard.boardId;
            const board = this.storage.getBoardById(boardId);
            if (!board) return;
            
            const currentPage = board.pages[board.currentPageId];
            if (!currentPage) return;
            
            const shape = currentPage.shapes[shapeIndex];
            if (!shape || shape.tool !== 'text') return;
            
            // Calculate pixel position from percentage
            const canvasWidth = this.canvas.width;
            const canvasHeight = this.canvas.height;
            const x = (shape.x / 100) * canvasWidth;
            const y = (shape.y / 100) * canvasHeight;
            
            // Set editing index to hide this text on canvas during editing
            this.editingTextIndex = shapeIndex;
            
            // Redraw canvas to hide the text being edited
            this.redrawCanvas();
            
            // Create textarea overlay for editing
            this.createTextInput(shapeIndex, x, y);
        },

        /**
         * Create text input overlay at specified position
         * Matches TextEditorOverlay.tsx behavior
         * @param {number} shapeIndex - Index of text shape being edited
         * @param {number} x - Pixel X position on canvas
         * @param {number} y - Pixel Y position on canvas
         */
        createTextInput(shapeIndex, x, y) {
            // Remove existing text input if any
            if (this.textOverlay) {
                this.removeTextInput(false);
            }
            
            if (!this.activeBoard) return;
            
            const boardId = this.activeBoard.boardId;
            const board = this.storage.getBoardById(boardId);
            if (!board) return;
            
            const currentPage = board.pages[board.currentPageId];
            if (!currentPage) return;
            
            // Get existing shape
            const shape = currentPage.shapes[shapeIndex];
            if (!shape || shape.tool !== 'text') return;
            
            const canvasWidth = this.canvas.width;
            const canvasHeight = this.canvas.height;
            
            // Create overlay container
            this.textOverlay = document.createElement('div');
            this.textOverlay.className = 'learnpad-wb-text-overlay';
            this.textOverlay.style.position = 'absolute';
            this.textOverlay.style.left = x + 'px';
            this.textOverlay.style.top = y + 'px';
            // Apply rotation if shape has rotation property
            const rotation = shape.rotation || 0;
            this.textOverlay.style.transform = `translate(-50%, -50%) rotate(${rotation}deg)`;
            this.textOverlay.style.transformOrigin = 'center center';
            this.textOverlay.style.zIndex = '10001';
            this.textOverlay.style.pointerEvents = 'auto';
            
            // Create textarea (matching TextEditorOverlay.tsx style)
            this.textInput = document.createElement('textarea');
            this.textInput.className = 'learnpad-wb-text-input';
            this.textInput.value = shape.text || '';  // Use existing text from shape
            this.textInput.placeholder = 'Type text...';
            this.textInput.style.position = 'relative';
            this.textInput.style.fontSize = shape.fontSize + 'px';
            this.textInput.style.lineHeight = '1.2';
            this.textInput.style.fontFamily = 'Arial, sans-serif';
            this.textInput.style.color = shape.fill;
            this.textInput.style.background = 'transparent'; // CHANGED: Match aksorn-tool (transparent, no background)
            this.textInput.style.border = 'none'; // CHANGED: Match aksorn-tool (no border)
            this.textInput.style.outline = '2px solid #1890ff'; // Use outline instead of border (doesn't affect box size)
            this.textInput.style.outlineOffset = '0px';
            this.textInput.style.padding = '2px'; // Add 2px padding to match outline width on each side
            this.textInput.style.margin = '0';
            this.textInput.style.boxSizing = 'content-box'; // CHANGED: Match aksorn-tool
            this.textInput.style.minWidth = '20px'; // CHANGED: Very small minimum
            this.textInput.style.minHeight = '20px'; // CHANGED: Very small minimum
            this.textInput.style.maxWidth = (canvasWidth * 0.8) + 'px';
            this.textInput.style.resize = 'none';
            this.textInput.style.overflow = 'hidden';
            this.textInput.style.whiteSpace = 'pre-wrap';
            this.textInput.style.wordWrap = 'break-word';
            this.textInput.style.cursor = 'text';
            this.textInput.style.userSelect = 'text';
            this.textInput.style.WebkitUserSelect = 'text';
            this.textInput.style.touchAction = 'auto';
            
            // Store shape index for updating
            this.textInput.dataset.shapeIndex = shapeIndex;
            
            // Auto-resize textarea to fit content (both height AND width)
            const autoResize = () => {
                // Calculate height manually instead of using scrollHeight
                // scrollHeight can be unreliable with certain CSS combinations
                const text = this.textInput.value || this.textInput.placeholder;
                const lines = text.split('\n');
                const lineCount = Math.max(1, lines.length);
                const fontSize = parseInt(this.textInput.style.fontSize) || 24;
                const lineHeight = 1.2;
                
                // Calculate actual content height
                const contentHeight = fontSize * lineHeight * lineCount;
                this.textInput.style.height = contentHeight + 'px';
                
                // Expand width for long text (measure text width)
                if (text) {
                    // Create temporary span to measure text width
                    // Must match textarea font settings EXACTLY
                    const tempSpan = document.createElement('span');
                    tempSpan.style.fontSize = fontSize + 'px';
                    tempSpan.style.fontFamily = 'Arial, sans-serif';
                    tempSpan.style.lineHeight = '1.2';
                    tempSpan.style.visibility = 'hidden';
                    tempSpan.style.position = 'absolute';
                    tempSpan.style.whiteSpace = 'pre';
                    tempSpan.textContent = text;
                    document.body.appendChild(tempSpan);
                    const textWidth = tempSpan.offsetWidth + 4; // Minimal padding
                    document.body.removeChild(tempSpan);
                    
                    // Expand width if needed (within max-width)
                    const maxW = canvasWidth * 0.8;
                    const newWidth = Math.min(Math.max(50, textWidth), maxW); // CHANGED: Lower min from 150
                    this.textInput.style.width = newWidth + 'px';
                    this.textInput.style.padding = '2px'; // Re-apply padding after width change
                }
            };
            
            // Handle input - update shape in real-time (matching TextEditorOverlay onChange)
            this.textInput.addEventListener('input', (e) => {
                const shape = currentPage.shapes[shapeIndex];
                if (shape) {
                    shape.text = e.target.value;
                }
                autoResize();
            });
            
            // Handle blur - commit text (matching TextEditorOverlay onBlur)
            this.textInput.addEventListener('blur', () => {
                // Small delay to allow click events to complete
                setTimeout(() => {
                    this.commitText(shapeIndex);
                }, 100);
            });
            
            // Handle keyboard shortcuts (matching TextEditorOverlay onKeyDown)
            this.textInput.addEventListener('keydown', (e) => {
                // Prevent Delete/Backspace from escaping textarea
                // Stop propagation to avoid triggering global keyboard shortcuts
                if (e.key === 'Backspace' || e.key === 'Delete') {
                    e.stopPropagation();
                    // Allow default behavior (delete character)
                    return;
                }
                
                if (e.key === 'Escape') {
                    e.preventDefault();
                    e.stopPropagation();
                    this.commitText(shapeIndex);
                } else if (e.key === 'Enter' && !e.shiftKey) {
                    // Enter without Shift = commit
                    e.preventDefault();
                    e.stopPropagation();
                    this.commitText(shapeIndex);
                }
                // Shift + Enter = new line (default behavior)
                // All other keys = stop propagation to avoid global shortcuts
                e.stopPropagation();
            });
            
            // Prevent pointer events from propagating to canvas (matching TextEditorOverlay)
            this.textInput.addEventListener('pointerdown', (e) => {
                e.stopPropagation();
            });
            this.textInput.addEventListener('pointermove', (e) => {
                e.stopPropagation();
            });
            this.textInput.addEventListener('pointerup', (e) => {
                e.stopPropagation();
            });
            
            this.textOverlay.appendChild(this.textInput);
            
            // Create resize handles at 4 corners
            this.createResizeHandles(this.textOverlay, shapeIndex);
            
            // Append to canvas area (not modal, to get correct positioning)
            const canvasArea = this.canvas.parentElement;
            if (canvasArea) {
                canvasArea.appendChild(this.textOverlay);
            }
            
            // Focus and auto-resize (with setTimeout for iOS/iPad compatibility)
            setTimeout(() => {
                this.textInput.focus();
                autoResize();
            }, 10);
        },

        /**
         * Create resize handles for text editor
         * Resizing changes font-size, not box dimensions
         * @param {HTMLElement} container - Text overlay container
         * @param {number} shapeIndex - Index of text shape being edited
         */
        createResizeHandles(container, shapeIndex) {
            const corners = ['top-left', 'top-right', 'bottom-left', 'bottom-right'];
            const handleSize = 16;
            
            // Cursor direction mapping
            const cursorMap = {
                'top-left': 'nwse-resize',
                'top-right': 'nesw-resize',
                'bottom-left': 'nesw-resize',
                'bottom-right': 'nwse-resize'
            };
            
            corners.forEach(corner => {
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
                
                // Position at corners (offset by half to overlap corner)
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
                
                // Add resize drag handler
                let startFontSize = 0;
                let startY = 0;
                
                // Add touch-action for iPad/Tablet smooth resizing
                handle.style.touchAction = 'none';
                
                handle.addEventListener('pointerdown', (e) => {
                    e.preventDefault();
                    e.stopPropagation();

                    const shape = this.getShapeByIndex(shapeIndex);
                    if (!shape) return;
                    
                    startFontSize = shape.fontSize || 24;
                    startY = e.clientY;
                    
                    const onMove = (moveEvent) => {
                        moveEvent.preventDefault();
                        moveEvent.stopPropagation();
                        
                        // Calculate font size change based on Y movement
                        // Drag down = larger font, drag up = smaller font
                        const deltaY = moveEvent.clientY - startY;
                        const fontSizeChange = Math.round(deltaY / 3); // 3px movement = 1px font change
                        let newFontSize = startFontSize + fontSizeChange;
                        
                        // Clamp font size between 12px and 120px
                        newFontSize = Math.max(12, Math.min(120, newFontSize));
                        
                        // Update shape and textarea
                        shape.fontSize = newFontSize;
                        this.textInput.style.fontSize = newFontSize + 'px';
                        
                        // Auto-resize both height AND width
                        this.textInput.style.height = 'auto';
                        this.textInput.style.height = this.textInput.scrollHeight + 'px';
                        
                        // Recalculate width based on new font size
                        const text = this.textInput.value;
                        if (text) {
                            const tempSpan = document.createElement('span');
                            tempSpan.style.font = this.textInput.style.font;
                            tempSpan.style.fontSize = newFontSize + 'px';
                            tempSpan.style.fontFamily = this.textInput.style.fontFamily;
                            tempSpan.style.visibility = 'hidden';
                            tempSpan.style.position = 'absolute';
                            tempSpan.style.whiteSpace = 'pre';
                            tempSpan.textContent = text;
                            document.body.appendChild(tempSpan);
                            const textWidth = tempSpan.offsetWidth + 4;
                            document.body.removeChild(tempSpan);
                            
                            const canvasWidth = this.canvas.width;
                            const maxW = canvasWidth * 0.8;
                            const newWidth = Math.min(Math.max(50, textWidth), maxW);
                            this.textInput.style.width = newWidth + 'px';
                        }
                    };
                    
                    const onUp = (upEvent) => {
                        upEvent.preventDefault();
                        upEvent.stopPropagation();
                        
                        document.removeEventListener('pointermove', onMove);
                        document.removeEventListener('pointerup', onUp);
                        
                        // Save to localStorage
                        this.storage.saveToLocalStorage();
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
            
            // Add rotation icon (circular arrow)
            rotationHandle.innerHTML = `
                <svg width="10" height="10" viewBox="0 0 16 16" style="display:block;margin:auto;margin-top:3px;" fill="none" stroke="#1890ff" stroke-width="2">
                    
                </svg>
            `;
            
            // Add rotation drag handler
            rotationHandle.addEventListener('pointerdown', (e) => {
                e.preventDefault();
                e.stopPropagation();
                
                const shape = this.getShapeByIndex(shapeIndex);
                if (!shape) return;
                
                rotationHandle.style.cursor = 'grabbing';
                
                // Get center point of textarea
                const rect = this.textInput.getBoundingClientRect();
                const centerX = rect.left + rect.width / 2;
                const centerY = rect.top + rect.height / 2;
                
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
                    
                    // Apply rotation to textarea
                    this.textOverlay.style.transform = `translate(-50%, -50%) rotate(${newRotation}deg)`;
                    
                    console.log('[LearnPad Whiteboard] Text rotated to:', newRotation.toFixed(1), 'degrees');
                };
                
                const onUp = (upEvent) => {
                    upEvent.preventDefault();
                    upEvent.stopPropagation();
                    
                    rotationHandle.style.cursor = 'grab';
                    
                    document.removeEventListener('pointermove', onMove, { passive: false });
                    document.removeEventListener('pointerup', onUp, { passive: false });
                    
                    // Save to localStorage
                    this.storage.saveToLocalStorage();
                };
                
                document.addEventListener('pointermove', onMove, { passive: false });
                document.addEventListener('pointerup', onUp, { passive: false });
            });
            
            container.appendChild(connectionLine);
            container.appendChild(rotationHandle);
        },

        /**
         * Helper to get shape by index from current board
         * @param {number} shapeIndex - Index of shape in shapes array
         * @returns {Object|null} Shape object or null
         */
        getShapeByIndex(shapeIndex) {
            if (!this.activeBoard) return null;
            
            const boardId = this.activeBoard.boardId;
            const board = this.storage.getBoardById(boardId);
            if (!board) return null;
            
            const currentPage = board.pages[board.currentPageId];
            if (!currentPage) return null;
            
            return currentPage.shapes[shapeIndex];
        },

        /**
         * Commit text to shape and remove input overlay
         * Matches TextEditorOverlay commit logic
         * @param {number} shapeIndex - Index of text shape in shapes array
         */
        commitText(shapeIndex) {
            if (!this.textInput || !this.activeBoard) {
                this.removeTextInput(false);
                return;
            }
            
            const boardId = this.activeBoard.boardId;
            const board = this.storage.getBoardById(boardId);
            if (!board) {
                this.removeTextInput(false);
                return;
            }
            
            const currentPage = board.pages[board.currentPageId];
            if (!currentPage) {
                this.removeTextInput(false);
                return;
            }
            
            const shape = currentPage.shapes[shapeIndex];
            if (!shape) {
                this.removeTextInput(false);
                return;
            }
            
            // Get final text
            const text = this.textInput.value.trim();
            
            // If empty, remove the shape (matching reference behavior)
            if (!text) {
                currentPage.shapes.splice(shapeIndex, 1);
                this.storage.saveToLocalStorage();
                this.removeTextInput(false);
                this.updateUndoRedoButtons();
                return;
            }
            
            // Update shape with final text
            shape.text = text;
            shape.local = false;
            
            // Clear editing index
            this.editingTextIndex = null;
            
            // Save to localStorage
            this.storage.saveToLocalStorage();
            
            // Remove text input overlay
            this.removeTextInput(false);
            
            // Redraw canvas
            this.redrawCanvas();
            
            // Update undo/redo buttons
            this.updateUndoRedoButtons();
        },

        /**
         * Remove text input overlay and optionally delete shape
         * @param {boolean} removeShape - Whether to delete the shape from storage
         */
        removeTextInput(removeShape = true) {
            if (this.textOverlay) {
                // Get shape index before removing
                const shapeIndex = this.textInput ? parseInt(this.textInput.dataset.shapeIndex) : -1;
                
                // Clear editing index
                this.editingTextIndex = null;
                
                // Remove overlay
                this.textOverlay.remove();
                this.textOverlay = null;
                this.textInput = null;
                
                // Remove shape if requested and valid
                if (removeShape && shapeIndex >= 0 && this.activeBoard) {
                    const boardId = this.activeBoard.boardId;
                    const board = this.storage.getBoardById(boardId);
                    if (board) {
                        const currentPage = board.pages[board.currentPageId];
                        if (currentPage && currentPage.shapes[shapeIndex]) {
                            currentPage.shapes.splice(shapeIndex, 1);
                            this.storage.saveToLocalStorage();
                            this.updateUndoRedoButtons();
                        }
                    }
                }
            }
        }
    };

})();
