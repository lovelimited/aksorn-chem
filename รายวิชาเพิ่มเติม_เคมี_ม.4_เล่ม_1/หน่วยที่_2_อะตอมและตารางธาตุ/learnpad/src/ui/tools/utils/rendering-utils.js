/**
 * LearnPad Rendering Utilities
 * Extracted from whiteboard.js - Phase 15
 * 
 * Core rendering logic: redrawCanvas, renderShape, clearCanvasDisplay
 * Handles layer-based rendering (erasable vs non-erasable) with z-order preservation
 * Supports all shape types: pen, highlight, eraser, circle, square, text, link, video, image
 */

(function(window) {
    'use strict';

    window.LearnpadRenderingUtils = {
        /**
         * Redraw entire canvas from shapes data
         * Uses layer-based rendering to preserve z-order and prevent eraser from removing text/links/videos
         */
        redrawCanvas() {
            if (!this.canvas || !this.ctx || !this.activeBoard) return;
            
            const board = this.storage.getBoardById(this.activeBoard.boardId);
            if (!board) {
                console.error('[DEBUG redrawCanvas] Board not found!');
                return;
            }
            
            const currentPage = board.pages[board.currentPageId];
            if (!currentPage) {
                console.error('[DEBUG redrawCanvas] Current page not found!', board.currentPageId);
                return;
            }
            
            const canvasWidth = this.canvas.width;
            const canvasHeight = this.canvas.height;

            // Clear canvas
            this.ctx.clearRect(0, 0, canvasWidth, canvasHeight);
            
            // Draw white background with current alpha (for transparency effect)
            // This makes the background see-through to the slide below
            this.ctx.fillStyle = 'white';
            this.ctx.globalAlpha = this.alpha;
            this.ctx.fillRect(0, 0, canvasWidth, canvasHeight);
            this.ctx.globalAlpha = 1.0; // Reset alpha for drawings
            
            // Layer-based rendering (FIXED: Eraser works on all pen/highlight regardless of z-order)
            // Strategy:
            // 1. Create temp canvas for ALL erasable shapes (pen, highlight, eraser, circle, square)
            // 2. Render ALL erasable shapes on temp canvas FIRST (maintains composite operations)
            // 3. Render non-erasable shapes (text, link, image, video) on main canvas
            // 4. Apply temp canvas on top of main canvas at the end
            // 
            // This allows eraser (destination-out) to work on ALL pen/highlight strokes
            // because they're all on the same temp canvas layer.
            // 
            // Note: Z-order is still preserved within each layer:
            // - Erasable layer: shapes rendered in order
            // - Non-erasable layer: shapes rendered in order
            // - Final composite: non-erasable → erasable (pen/highlight appears on top of images)
            
            // Create temporary canvas for erasable layer
            const tempCanvas = document.createElement('canvas');
            tempCanvas.width = canvasWidth;
            tempCanvas.height = canvasHeight;
            const tempCtx = tempCanvas.getContext('2d', { willReadFrequently: true });
            
            // Helper functions
            const percentToX = (percent) => (percent / 100) * canvasWidth;
            const percentToY = (percent) => (percent / 100) * canvasHeight;
            
            // Separate shapes into erasable and non-erasable
            const erasableShapes = [];
            const nonErasableShapes = [];
            
            currentPage.shapes.forEach((shape, index) => {
                if (!shape) return;
                
                if (shape.tool === 'pen' || shape.tool === 'highlight' || 
                    shape.tool === 'circle' || shape.tool === 'square' || 
                    shape.tool === 'eraser') {
                    erasableShapes.push({ shape, index });
                } else if (shape.tool === 'text' || shape.tool === 'link' || 
                           shape.tool === 'image' || shape.tool === 'video') {
                    nonErasableShapes.push({ shape, index });
                }
            });
            
            // CRITICAL: Render ALL erasable shapes on temp canvas FIRST
            // This allows eraser to work on all pen/highlight regardless of when they were drawn
            erasableShapes.forEach(({ shape, index }) => {
                this.renderShape(shape, tempCtx, percentToX, percentToY, index === 0);
            });
            
            // Render non-erasable shapes on main canvas
            nonErasableShapes.forEach(({ shape, index }) => {
                this.renderShape(shape, this.ctx, percentToX, percentToY, false, index);
            });
            
            // Apply erasable layer on top of main canvas
            // This makes pen/highlight appear above images (matches Aksorn Tool behavior)
            if (erasableShapes.length > 0) {
                this.ctx.drawImage(tempCanvas, 0, 0);
            }
        },

        /**
         * Render individual shape on canvas
         * @param {Object} shape - Shape object
         * @param {CanvasRenderingContext2D} ctx - Canvas context (main or temp)
         * @param {Function} percentToX - Convert X percentage to pixels
         * @param {Function} percentToY - Convert Y percentage to pixels
         * @param {boolean} isFirst - Is this the first shape? (for debug logging)
         * @param {number|null} originalIndex - Original index in shapes array (for selection border)
         */
        renderShape(shape, ctx, percentToX, percentToY, isFirst = false, originalIndex = null) {
            if (!shape) return;

            if (shape.tool === 'pen' || shape.tool === 'highlight' || shape.tool === 'eraser') {
                // Draw lines
                if (!shape.points || shape.points.length < 2) return;
                
                if (isFirst) {
                    console.log('[LearnPad Whiteboard] Rendering first shape:', {
                        tool: shape.tool,
                        pointsCount: shape.points.length / 2,
                        firstPoint: `${shape.points[0].toFixed(2)}%,${shape.points[1].toFixed(2)}%`,
                        firstPixel: `${percentToX(shape.points[0]).toFixed(0)},${percentToY(shape.points[1]).toFixed(0)}`
                    });
                }
                
                ctx.beginPath();
                
                // Convert percentage points to pixel coordinates
                for (let i = 0; i < shape.points.length - 1; i += 2) {
                    const x = percentToX(shape.points[i]);
                    const y = percentToY(shape.points[i + 1]);
                    
                    if (i === 0) {
                        ctx.moveTo(x, y);
                    } else {
                        ctx.lineTo(x, y);
                    }
                }
                
                // Set drawing properties
                if (shape.tool === 'eraser') {
                    // Eraser only affects erasable layer (temp canvas)
                    ctx.globalCompositeOperation = 'destination-out';
                    ctx.lineWidth = shape.stroke; // Same width as pen (no multiplier)
                    ctx.strokeStyle = 'rgba(0,0,0,1)';
                } else {
                    ctx.globalCompositeOperation = 'source-over';
                    ctx.strokeStyle = shape.color;
                    
                    // Apply stroke multiplier for pen to improve visibility
                    // Highlight uses original stroke (already visible due to transparency)
                    const C = window.LearnpadConstants;
                    if (shape.tool === 'pen') {
                        ctx.lineWidth = shape.stroke * (C.WHITEBOARD.PEN_STROKE_MULTIPLIER || 1.5);
                    } else {
                        ctx.lineWidth = shape.stroke;
                    }
                    
                    // Apply alpha for highlight (matching reference: 0.35)
                    if (shape.tool === 'highlight') {
                        ctx.globalAlpha = 0.35;
                    } else {
                        ctx.globalAlpha = 1.0;
                    }
                }
                
                ctx.lineCap = 'round';
                ctx.lineJoin = 'round';
                ctx.stroke();
                
                // Reset
                ctx.globalAlpha = 1.0;
                ctx.globalCompositeOperation = 'source-over';
                
            } else if (shape.tool === 'circle' && shape.circle) {
                // Draw circle
                const x = percentToX(shape.circle.x);
                const y = percentToY(shape.circle.y);
                const radius = percentToX(shape.circle.radius);
                
                ctx.beginPath();
                ctx.arc(x, y, radius, 0, Math.PI * 2);
                ctx.strokeStyle = shape.color;
                ctx.lineWidth = shape.stroke;
                ctx.stroke();
                
            } else if (shape.tool === 'square' && shape.rectangle) {
                // Draw rectangle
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
                // Skip rendering if this text is currently being edited
                if (this.editingTextIndex === originalIndex) {
                    return;
                }
                
                // Draw text
                const x = percentToX(shape.x);
                const y = percentToY(shape.y);

                // Remove shadow from text
                ctx.shadowBlur = 0;
                ctx.shadowOffsetX = 0;
                ctx.shadowOffsetY = 0;
                
                // Save context for rotation
                ctx.save();
                
                // Apply rotation if present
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
                
                // Support multi-line text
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
            } else if (shape.tool === 'link') {
                // Render even if displayName is empty (shouldn't happen but defensive)
                if (!shape.displayName) {
                    console.warn('[LearnPad Whiteboard] Link shape has no displayName, skipping:', originalIndex);
                    return;
                }
                
                // Skip rendering if this link is currently being edited (though links don't have inline editing like text)
                if (this.editingTextIndex === originalIndex) {
                    return;
                }
                
                // Check if this is a placeholder link (no url set)
                const isPlaceholder = !shape.url || shape.url.trim() === '';
                
                // Draw link with icon prefix
                const x = percentToX(shape.x);
                const y = percentToY(shape.y);

                // Remove shadow from link
                ctx.shadowBlur = 0;
                ctx.shadowOffsetX = 0;
                ctx.shadowOffsetY = 0;
                
                // Save context for rotation
                ctx.save();
                
                // Apply rotation if present
                if (shape.rotation) {
                    ctx.translate(x, y);
                    ctx.rotate((shape.rotation * Math.PI) / 180);
                    ctx.translate(-x, -y);
                }
                
                ctx.font = `${shape.fontSize}px Arial, sans-serif`;
                // Use gray color for placeholder, blue for actual link
                ctx.fillStyle = isPlaceholder ? '#9CA3AF' : shape.fill;
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.globalAlpha = 1.0;
                
                // Support multi-line text
                const lines = shape.displayName.split('\n');
                const lineHeight = shape.fontSize * 1.2;
                const totalHeight = lines.length * lineHeight;
                const startY = y - (totalHeight / 2) + (lineHeight / 2);
                
                // Calculate icon size and position (16px icon, left of text)
                const iconSize = shape.fontSize * 0.8;  // Icon size relative to font
                const iconPadding = 4;  // Space between icon and text
                
                // Measure total text width
                const maxLineWidth = Math.max(...lines.map(line => ctx.measureText(line).width));
                const totalContentWidth = iconSize + iconPadding + maxLineWidth;
                
                // Starting X position for icon (left of center)
                const iconX = x - totalContentWidth / 2;
                const textStartX = iconX + iconSize + iconPadding;
                
                // Draw link icon using SVG image (if loaded)
                const linkIcon = this.iconImages['link'];
                if (linkIcon && linkIcon.complete) {
                    // Icon is loaded, draw it
                    const iconY = y - iconSize / 2;  // Center icon vertically
                    
                    // Save context for icon opacity
                    ctx.save();
                    if (isPlaceholder) {
                        ctx.globalAlpha = 0.5;  // Dim icon for placeholder
                    }
                    
                    ctx.drawImage(linkIcon, iconX, iconY, iconSize, iconSize);
                    ctx.restore();
                } else {
                    // Fallback: Draw simple link icon using canvas drawing
                    const iconY = y;
                    ctx.strokeStyle = isPlaceholder ? '#9CA3AF' : shape.fill;
                    ctx.lineWidth = 2;
                    ctx.lineCap = 'round';
                    
                    // Draw simple link icon (two circles connected by line)
                    const iconRadius = iconSize / 6;
                    const iconCenterY = iconY;
                    
                    // Left circle
                    ctx.beginPath();
                    ctx.arc(iconX + iconRadius * 2, iconCenterY - iconRadius, iconRadius, 0, Math.PI * 2);
                    ctx.stroke();
                    
                    // Right circle
                    ctx.beginPath();
                    ctx.arc(iconX + iconSize - iconRadius * 2, iconCenterY + iconRadius, iconRadius, 0, Math.PI * 2);
                    ctx.stroke();
                    
                    // Connecting line
                    ctx.beginPath();
                    ctx.moveTo(iconX + iconRadius * 3, iconCenterY - iconRadius);
                    ctx.lineTo(iconX + iconSize - iconRadius * 3, iconCenterY + iconRadius);
                    ctx.stroke();
                }
                
                // Draw text lines
                lines.forEach((line, lineIndex) => {
                    const lineY = startY + (lineIndex * lineHeight);
                    
                    // Draw text (starting from textStartX instead of center)
                    ctx.textAlign = 'left';
                    ctx.fillText(line, textStartX, lineY);
                    
                    // Draw underline
                    const textWidth = ctx.measureText(line).width;
                    const underlineY = lineY + shape.fontSize / 2;
                    ctx.beginPath();
                    ctx.moveTo(textStartX, underlineY);
                    ctx.lineTo(textStartX + textWidth, underlineY);
                    ctx.strokeStyle = isPlaceholder ? '#9CA3AF' : shape.fill;
                    ctx.lineWidth = 1;
                    ctx.stroke();
                });
                
                // Draw blue border if selected (around icon + text)
                if (this.selectedTextIndex === originalIndex) {
                    const padding = 8;
                    const rectWidth = totalContentWidth + padding * 2;
                    const rectHeight = totalHeight + padding * 2;
                    const rectX = x - totalContentWidth / 2 - padding;
                    const rectY = y - rectHeight / 2;
                    
                    ctx.strokeStyle = '#1890ff';
                    ctx.lineWidth = 2;
                    ctx.strokeRect(rectX, rectY, rectWidth, rectHeight);
                }
                
                ctx.restore();
            } else if (shape.tool === 'video') {
                // Video is rendered as iframe overlay, not on canvas
                // But we render placeholder box and title on canvas
                
                // Define x, y first (convert percentage to pixels)
                const x = percentToX(shape.x);
                const y = percentToY(shape.y);
                
                const isPlaceholder = !shape.src;
                const placeholderColor = '#d9480f';  // Orange for placeholder

                // Save context for rotation
                ctx.save();
                
                // Apply rotation if present
                if (shape.rotation) {
                    ctx.translate(x, y);
                    ctx.rotate((shape.rotation * Math.PI) / 180);
                    ctx.translate(-x, -y);
                }
                
                // Calculate video box dimensions
                let videoWidth, videoHeight;
                
                if (shape.width && shape.height) {
                    // If shape has width/height (after user resizes), use them
                    videoWidth = (shape.width / 100) * this.canvas.width;
                    videoHeight = (shape.height / 100) * this.canvas.height;
                } else {
                    // No width/height (initial placeholder): Calculate from text like text/link
                    const text = shape.displayName || '';
                    ctx.font = `${shape.fontSize}px Arial, sans-serif`;
                    const textWidth = ctx.measureText(text).width;
                    const padding = 24; // Padding around text
                    videoWidth = textWidth + padding * 2;
                    videoHeight = shape.fontSize * 1.5 + padding; // Height based on font + padding
                }
                
                // Calculate icon size (video icon, top-left)
                const iconSize = shape.fontSize * 0.9;  // Icon size relative to font
                const iconPadding = 4;
                
                // Box position (centered on x,y)
                const boxX = x - videoWidth / 2;
                const boxY = y - videoHeight / 2;
                
                // When video has src (actual video), only render blue border if selected
                // The iframe overlay will display the video
                // Don't render black background or orange border
                if (!isPlaceholder) {
                    // Actual video: Only render blue selection border (inset, overlaying content)
                    if (this.selectedTextIndex === originalIndex) {
                        const SELECTION_INSET = 4; // Inset border (overlays content)
                        
                        const rectWidth = videoWidth - SELECTION_INSET * 2;
                        const rectHeight = videoHeight - SELECTION_INSET * 2;
                        const rectX = boxX + SELECTION_INSET;
                        const rectY = boxY + SELECTION_INSET;
                        
                        ctx.strokeStyle = '#1890ff';
                        ctx.lineWidth = 2;
                        ctx.strokeRect(rectX, rectY, rectWidth, rectHeight);
                    }
                    
                    ctx.restore();
                    return;
                }
                
                // Placeholder: Draw orange text only (no border, no fill, transparent)
                
                // Draw video icon (top-left corner inside box) - only if loaded
                const videoIcon = this.iconImages['video'];
                if (videoIcon && videoIcon.complete) {
                    const iconX = boxX + 12;
                    const iconY = boxY + 12;
                    ctx.drawImage(videoIcon, iconX, iconY, iconSize, iconSize);
                }
                // No fallback icon - cleaner look
                
                // Draw title text (centered) - only for placeholder
                if (shape.displayName) {
                    ctx.font = `${shape.fontSize}px Arial, sans-serif`;
                    ctx.fillStyle = placeholderColor;  // Orange text for placeholder
                    ctx.textAlign = 'center';
                    ctx.textBaseline = 'middle';
                    ctx.globalAlpha = 1.0;
                    
                    // Support multi-line text
                    const lines = shape.displayName.split('\n');
                    const lineHeight = shape.fontSize * 1.2;
                    const totalHeight = lines.length * lineHeight;
                    const startY = y - (totalHeight / 2) + (lineHeight / 2);
                    
                    lines.forEach((line, lineIndex) => {
                        const lineY = startY + (lineIndex * lineHeight);
                        ctx.fillText(line, x, lineY);
                    });
                }
                
                // Draw blue border if selected (inset, overlaying icon and text)
                if (this.selectedTextIndex === originalIndex) {
                    // Blue frame inset inside box (overlays content)
                    const SELECTION_INSET = 4; // Inset border (overlays content on all 4 sides)
                    
                    const rectWidth = videoWidth - SELECTION_INSET * 2;
                    const rectHeight = videoHeight - SELECTION_INSET * 2;
                    const rectX = boxX + SELECTION_INSET;
                    const rectY = boxY + SELECTION_INSET;
                    
                    ctx.strokeStyle = '#1890ff';
                    ctx.lineWidth = 2;
                    ctx.strokeRect(rectX, rectY, rectWidth, rectHeight);
                }
                
                ctx.restore();
            } else if (shape.tool === 'image' && shape.src) {
                // Draw image with resize/rotate support
                const x = percentToX(shape.x);
                const y = percentToY(shape.y);
                
                // Skip rendering if this image is currently being edited (shouldn't happen often)
                if (this.editingTextIndex === originalIndex) {
                    return;
                }
                
                // Calculate image dimensions (percentage to pixels)
                // Recalculate height from width to maintain aspect ratio
                // This prevents distortion when canvas dimensions change
                const imgWidth = (shape.width / 100) * this.canvas.width;
                let imgHeight;
                
                if (shape.aspectRatio) {
                    // Use stored aspect ratio to recalculate height
                    imgHeight = imgWidth * shape.aspectRatio;
                } else {
                    // Fallback: use stored height percentage (may distort on canvas size change)
                    imgHeight = (shape.height / 100) * this.canvas.height;
                }
                
                // Remove shadow from image
                ctx.shadowBlur = 0;
                ctx.shadowOffsetX = 0;
                ctx.shadowOffsetY = 0;
                
                // Save context for rotation
                ctx.save();
                
                // Apply rotation if present
                if (shape.rotation) {
                    ctx.translate(x, y);
                    ctx.rotate((shape.rotation * Math.PI) / 180);
                    ctx.translate(-x, -y);
                }
                
                // Load and draw image
                if (!this.imageCache) {
                    this.imageCache = {};
                }
                
                // Check if src is ID (starts with 'img_') or base64/URL
                const isImageId = typeof shape.src === 'string' && shape.src.startsWith('img_');
                
                if (!this.imageCache[shape.src]) {
                    const img = new Image();
                    img.onload = () => {
                        console.log('[DEBUG img.onload] Image loaded:', {
                            src: shape.src,
                            imgWidth: img.width,
                            imgHeight: img.height,
                            hadAspectRatio: !!shape.aspectRatio,
                            originalIndex
                        });
                        
                        this.imageCache[shape.src] = img;
                        
                        // Auto-migrate old images without aspectRatio
                        // When image loads, calculate and store aspectRatio if missing
                        if (!shape.aspectRatio && img.width > 0 && img.height > 0) {
                            shape.aspectRatio = img.height / img.width;
                            console.log('[DEBUG img.onload] Added aspectRatio to old image:', shape.aspectRatio);
                            // Save updated shape with aspectRatio
                            if (this.activeBoard) {
                                const board = this.storage.getBoardById(this.activeBoard.boardId);
                                if (board) {
                                    this.storage.saveToLocalStorage();
                                }
                            }
                        }
                        
                        this.redrawCanvas(); // Redraw when image loads
                        
                        // Update context menu and resize handles if this image is selected
                        // When whiteboard opens, images load async, so UI may not be positioned yet
                        if (this.selectedImageIndex !== null && this.selectedImageIndex === originalIndex) {
                            console.log('[DEBUG img.onload] Updating UI for selected image');
                            this.updateContextMenuPosition(this.selectedImageIndex);
                            this.updateResizeHandlesPosition(this.selectedImageIndex);
                        }
                    };
                    img.onerror = () => {
                        console.error('[LearnPad Whiteboard] Failed to load image:', shape.src);
                    };
                    
                    if (isImageId) {
                        // Load from IndexedDB
                        const imageDB = window.LearnpadData?.imageDB;
                        if (imageDB) {
                            imageDB.getBlobUrl(shape.src).then(blobUrl => {
                                if (blobUrl) {
                                    img.src = blobUrl;
                                } else {
                                    console.error('[LearnPad Whiteboard] Image not found in IndexedDB:', shape.src);
                                }
                            }).catch(err => {
                                console.error('[LearnPad Whiteboard] Error loading image from IndexedDB:', err);
                            });
                        }
                    } else {
                        // Direct URL or base64
                        img.src = shape.src;
                    }
                } else {
                    const img = this.imageCache[shape.src];
                    if (img.complete) {
                        // Draw image centered on x,y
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
            } else {
                console.warn('[DEBUG renderShape] Unknown shape tool or missing properties:', {
                    tool: shape.tool,
                    hasPoints: !!shape.points,
                    hasCircle: !!shape.circle,
                    hasRectangle: !!shape.rectangle,
                    hasText: !!shape.text,
                    hasDisplayName: !!shape.displayName,
                    hasUrl: !!shape.url,
                    hasSrc: !!shape.src,
                    shape: shape
                });
            }
        },

        /**
         * Clear canvas display only (visual clear, don't delete shapes)
         * Used when switching pages or refreshing display
         */
        clearCanvasDisplay() {
            if (!this.canvas || !this.ctx) return;
            
            // Clear canvas visually
            this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
            this.ctx.fillStyle = 'white';
            this.ctx.globalAlpha = this.alpha;
            this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
            this.ctx.globalAlpha = 1.0;
        }
    };

})(window);
