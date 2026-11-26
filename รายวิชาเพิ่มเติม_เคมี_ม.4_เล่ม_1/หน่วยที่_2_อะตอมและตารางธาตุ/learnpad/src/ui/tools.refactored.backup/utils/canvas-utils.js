/**
 * LearnPad Canvas Utilities
 * Extracted from whiteboard.js for better maintainability
 * 
 * Pure vanilla JavaScript canvas utilities supporting:
 * - Cross-browser event handling (Chrome, Firefox, Edge, Safari, Huawei Browser)
 * - Touch support (iPad, Android tablets, mobile devices, WebView)
 * - Coordinate transformations (percentage ↔ pixels)
 * - Rotation calculations and hit-testing
 * - Shape bounds and hit detection
 * 
 * Usage: Mix into LearnpadWhiteboardManager using Object.assign()
 */

(function(window) {
    'use strict';

    /**
     * Canvas Utilities Mixin
     * All methods will be available on `this` context when mixed into whiteboard manager
     */
    const LearnpadCanvasUtils = {
        /**
         * Get canvas position from mouse or touch event
         * CRITICAL: Support both mouse and touch events for cross-platform compatibility
         * @param {MouseEvent|TouchEvent} e - Event object
         * @returns {{x: number, y: number}} Canvas coordinates
         */
        getCanvasPos(e) {
            if (!this.canvas) return { x: 0, y: 0 };
            
            const rect = this.canvas.getBoundingClientRect();
            
            // Support both touch and mouse events
            let clientX, clientY;
            
            if (e.touches && e.touches.length > 0) {
                // Touch event (iPad, Android tablets, mobile)
                clientX = e.touches[0].clientX;
                clientY = e.touches[0].clientY;
            } else if (e.changedTouches && e.changedTouches.length > 0) {
                // TouchEnd event (use changedTouches)
                clientX = e.changedTouches[0].clientX;
                clientY = e.changedTouches[0].clientY;
            } else {
                // Mouse event (Desktop Chrome, Firefox, Edge, Safari)
                clientX = e.clientX;
                clientY = e.clientY;
            }
            
            return {
                x: clientX - rect.left,
                y: clientY - rect.top
            };
        },

        /**
         * Get point coordinates from mouse or touch event
         * Used for modal dragging and other UI interactions
         * @param {MouseEvent|TouchEvent} e - Event object
         * @returns {{x: number, y: number}} Screen coordinates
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
        },

        /**
         * Convert percentage to pixels
         * @param {number} percent - Percentage value (0-100)
         * @param {number} dimension - Total dimension in pixels (width or height)
         * @returns {number} Pixel value
         */
        percentToPixel(percent, dimension) {
            return (percent / 100) * dimension;
        },

        /**
         * Convert pixels to percentage
         * @param {number} pixel - Pixel value
         * @param {number} dimension - Total dimension in pixels (width or height)
         * @returns {number} Percentage value (0-100)
         */
        pixelToPercent(pixel, dimension) {
            if (dimension === 0) return 0;
            return (pixel / dimension) * 100;
        },

        /**
         * Calculate shape display dimensions for resize handles
         * CRITICAL: Must match backup implementation exactly
         * Returns { finalTextWidth, finalTextHeight } for compatibility
         * @param {Object} shape - Shape object
         * @param {number} canvasWidth - Canvas width in pixels
         * @param {number} canvasHeight - Canvas height in pixels
         * @returns {Object} { finalTextWidth, finalTextHeight }
         */
        calculateShapeDisplayDimensions(shape, canvasWidth, canvasHeight) {
            if (!shape || !shape.tool) return { finalTextWidth: 0, finalTextHeight: 0 };
            
            // Video: use box dimensions + padding
            if (shape.tool === 'video' && shape.width && shape.height) {
                const SELECTION_PADDING = 16;
                const videoWidth = (shape.width / 100) * canvasWidth;
                const videoHeight = (shape.height / 100) * canvasWidth;
                
                return { 
                    finalTextWidth: videoWidth + SELECTION_PADDING * 2, 
                    finalTextHeight: videoHeight + SELECTION_PADDING * 2 
                };
            }
            
            // Image: use box dimensions + padding
            if (shape.tool === 'image' && shape.width && shape.height) {
                const SELECTION_PADDING = 8;
                const imgWidth = (shape.width / 100) * canvasWidth;
                
                let imgHeight;
                if (shape.aspectRatio) {
                    imgHeight = imgWidth * shape.aspectRatio;
                } else {
                    imgHeight = (shape.height / 100) * canvasHeight;
                }
                
                return { 
                    finalTextWidth: imgWidth + SELECTION_PADDING * 2, 
                    finalTextHeight: imgHeight + SELECTION_PADDING * 2 
                };
            }
            
            // Text/Link: measure text dimensions using tempSpan
            const fontSize = shape.fontSize || 24;
            const displayText = shape.tool === 'text' ? 
                (shape.text || this.labels?.doubleClickToEdit || 'Double-click to edit') : 
                (shape.displayName || '');
            
            if (!displayText) return { finalTextWidth: 0, finalTextHeight: 0 };
            
            // Calculate height
            const lines = displayText.split('\n');
            const lineHeight = fontSize * 1.2;
            const textHeight = lines.length * lineHeight;
            const finalTextHeight = textHeight;
            
            // Measure text width using tempSpan (NOT ctx.measureText)
            const tempSpan = document.createElement('span');
            tempSpan.style.fontSize = fontSize + 'px';
            tempSpan.style.fontFamily = 'Arial, sans-serif';
            tempSpan.style.lineHeight = '1.2';
            tempSpan.style.visibility = 'hidden';
            tempSpan.style.position = 'absolute';
            tempSpan.style.whiteSpace = 'pre';
            tempSpan.textContent = displayText;
            document.body.appendChild(tempSpan);
            const measuredWidth = tempSpan.offsetWidth;
            document.body.removeChild(tempSpan);
            
            // Add icon width for link tool
            const iconSize = 20;
            const iconPadding = 8;
            const finalTextWidth = shape.tool === 'link' ? 
                measuredWidth + iconSize + iconPadding : 
                measuredWidth;
            
            return { finalTextWidth, finalTextHeight };
        },

        /**
         * Rotate a point around a center point
         * Math formula: 
         *   x' = cos(θ) * (px - cx) - sin(θ) * (py - cy) + cx
         *   y' = sin(θ) * (px - cx) + cos(θ) * (py - cy) + cy
         * 
         * @param {number} px - Point x coordinate
         * @param {number} py - Point y coordinate
         * @param {number} cx - Center x coordinate
         * @param {number} cy - Center y coordinate
         * @param {number} angle - Rotation angle in degrees
         * @returns {{x: number, y: number}} Rotated coordinates
         */
        rotatePoint(px, py, cx, cy, angle) {
            const radians = (angle * Math.PI) / 180;
            const cos = Math.cos(radians);
            const sin = Math.sin(radians);
            
            const dx = px - cx;
            const dy = py - cy;
            
            return {
                x: cos * dx - sin * dy + cx,
                y: sin * dx + cos * dy + cy
            };
        },

        /**
         * Check if a point is inside a rotated rectangle
         * Algorithm:
         * 1. Rotate point backwards by -angle around rectangle center
         * 2. Check if rotated point is inside axis-aligned rectangle
         * 
         * @param {number} px - Point x coordinate
         * @param {number} py - Point y coordinate
         * @param {number} rx - Rectangle center x
         * @param {number} ry - Rectangle center y
         * @param {number} width - Rectangle width
         * @param {number} height - Rectangle height
         * @param {number} rotation - Rotation angle in degrees
         * @returns {boolean} True if point is inside rotated rectangle
         */
        isPointInRotatedRect(px, py, rx, ry, width, height, rotation) {
            if (!rotation || rotation === 0) {
                // No rotation - simple axis-aligned rectangle check
                return (
                    px >= rx - width / 2 &&
                    px <= rx + width / 2 &&
                    py >= ry - height / 2 &&
                    py <= ry + height / 2
                );
            }
            
            // Rotate point backwards (-rotation) around rectangle center
            const rotated = this.rotatePoint(px, py, rx, ry, -rotation);
            
            // Check if rotated point is inside axis-aligned rectangle
            return (
                rotated.x >= rx - width / 2 &&
                rotated.x <= rx + width / 2 &&
                rotated.y >= ry - height / 2 &&
                rotated.y <= ry + height / 2
            );
        },

        /**
         * Get all 4 corners of a rotated rectangle
         * Useful for drawing selection bounds and debug visualization
         * @param {number} cx - Center x
         * @param {number} cy - Center y
         * @param {number} width - Width
         * @param {number} height - Height
         * @param {number} rotation - Rotation angle in degrees
         * @returns {Array<{x: number, y: number}>} Array of 4 corner points [topLeft, topRight, bottomRight, bottomLeft]
         */
        getRotatedRectCorners(cx, cy, width, height, rotation) {
            const halfW = width / 2;
            const halfH = height / 2;
            
            // Define 4 corners relative to center (before rotation)
            const corners = [
                { x: cx - halfW, y: cy - halfH }, // Top-left
                { x: cx + halfW, y: cy - halfH }, // Top-right
                { x: cx + halfW, y: cy + halfH }, // Bottom-right
                { x: cx - halfW, y: cy + halfH }  // Bottom-left
            ];
            
            // Rotate each corner
            if (rotation && rotation !== 0) {
                return corners.map(corner => 
                    this.rotatePoint(corner.x, corner.y, cx, cy, rotation)
                );
            }
            
            return corners;
        },

        /**
         * Check if a point is inside any shape (all tool types)
         * Supports: text, link, image, video with rotation
         * @param {number} px - Point x coordinate (canvas pixels)
         * @param {number} py - Point y coordinate (canvas pixels)
         * @param {Object} shape - Shape object
         * @param {number} canvasWidth - Canvas width
         * @param {number} canvasHeight - Canvas height
         * @returns {boolean} True if point is inside shape
         */
        isPointInShape(px, py, shape, canvasWidth, canvasHeight) {
            if (shape.tool !== 'text' && shape.tool !== 'link' && 
                shape.tool !== 'image' && shape.tool !== 'video') {
                return false;
            }
            
            const dims = this.calculateShapeDisplayDimensions(shape, canvasWidth, canvasHeight);
            const rotation = shape.rotation || 0;
            
            return this.isPointInRotatedRect(
                px, py,
                dims.x, dims.y,
                dims.width, dims.height,
                rotation
            );
        },

        /**
         * Find the top-most shape at a given point
         * Searches from top to bottom (reverse array order) for z-index priority
         * @param {number} px - Point x coordinate (canvas pixels)
         * @param {number} py - Point y coordinate (canvas pixels)
         * @param {Array} shapes - Array of shape objects
         * @param {number} canvasWidth - Canvas width
         * @param {number} canvasHeight - Canvas height
         * @param {Array<string>} toolTypes - Filter by tool types (optional)
         * @returns {{shape: Object, index: number}|null} Shape and its index, or null if not found
         */
        findShapeAtPoint(px, py, shapes, canvasWidth, canvasHeight, toolTypes = null) {
            // Search from top to bottom (reverse order for z-index)
            for (let i = shapes.length - 1; i >= 0; i--) {
                const shape = shapes[i];
                
                // Filter by tool types if specified
                if (toolTypes && !toolTypes.includes(shape.tool)) {
                    continue;
                }
                
                if (this.isPointInShape(px, py, shape, canvasWidth, canvasHeight)) {
                    return { shape, index: i };
                }
            }
            
            return null;
        },

        /**
         * Apply canvas transformation (translation + rotation)
         * Call before drawing rotated shapes
         * @param {CanvasRenderingContext2D} ctx - Canvas context
         * @param {number} x - Center x coordinate
         * @param {number} y - Center y coordinate
         * @param {number} rotation - Rotation angle in degrees
         */
        applyCanvasTransform(ctx, x, y, rotation) {
            ctx.save();
            ctx.translate(x, y);
            if (rotation && rotation !== 0) {
                ctx.rotate((rotation * Math.PI) / 180);
            }
        },

        /**
         * Restore canvas transformation state
         * Call after drawing rotated shapes
         * @param {CanvasRenderingContext2D} ctx - Canvas context
         */
        restoreCanvasTransform(ctx) {
            ctx.restore();
        },

        /**
         * Clamp value between min and max
         * @param {number} value - Value to clamp
         * @param {number} min - Minimum value
         * @param {number} max - Maximum value
         * @returns {number} Clamped value
         */
        clamp(value, min, max) {
            return Math.max(min, Math.min(value, max));
        },

        /**
         * Clamp shape position to stay within canvas bounds
         * Prevents shapes from moving outside visible area
         * @param {number} x - Desired x position (percentage)
         * @param {number} y - Desired y position (percentage)
         * @param {number} shapeWidth - Shape width (percentage)
         * @param {number} shapeHeight - Shape height (percentage)
         * @returns {{x: number, y: number}} Clamped position (percentage)
         */
        clampShapePosition(x, y, shapeWidth, shapeHeight) {
            const minX = shapeWidth / 2;
            const maxX = 100 - shapeWidth / 2;
            const minY = shapeHeight / 2;
            const maxY = 100 - shapeHeight / 2;
            
            return {
                x: this.clamp(x, minX, maxX),
                y: this.clamp(y, minY, maxY)
            };
        }
    };

    // Export to global scope
    window.LearnpadCanvasUtils = LearnpadCanvasUtils;

})(window);
