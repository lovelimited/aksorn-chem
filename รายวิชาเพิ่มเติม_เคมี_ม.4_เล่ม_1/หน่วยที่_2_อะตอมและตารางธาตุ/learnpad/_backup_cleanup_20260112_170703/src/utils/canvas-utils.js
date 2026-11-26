/**
 * LearnPad Canvas Utilities
 * 
 * Extracted canvas coordinate conversion and geometric utilities
 * from whiteboard.js for better code organization and reusability.
 * 
 * Browser Compatibility:
 * - Chrome (Windows, Mac, Android)
 * - Firefox (Windows, Mac)
 * - Edge (Windows)
 * - Safari (Mac, iPad)
 * - Huawei Browser (Huawei Tablets)
 * - WebView (Flutter apps on iOS/Android)
 * 
 * Features:
 * - Mouse and touch event support (iPad/Tablet compatible)
 * - Percentage ↔ Pixel coordinate conversion
 * - Rotation and hit-test utilities
 * 
 * Usage:
 * Object.assign(LearnpadWhiteboardManager.prototype, LearnpadCanvasUtils);
 */

(function(window) {
    'use strict';

    const LearnpadCanvasUtils = {
        
        // ==================== Event Coordinate Conversion ====================
        
        /**
         * Get canvas-relative position from mouse or touch event
         * Works with both mouse events and touch events (iPad/Tablet support)
         * 
         * CRITICAL: Uses clientX/clientY (viewport coordinates) consistently
         * to avoid scroll offset bugs. rect.left/top are also viewport coords,
         * so simple subtraction works correctly.
         * 
         * @param {MouseEvent|TouchEvent} e - Mouse or touch event
         * @returns {object} { x, y } - Position relative to canvas (pixels)
         * 
         * Browser compatibility:
         * - Desktop: mousedown/mousemove/mouseup
         * - Mobile: touchstart/touchmove/touchend (iPad, Android tablets)
         * - WebView: Both mouse and touch events supported
         */
        getCanvasPos(e) {
            if (!this.canvas) {
                console.error('[Canvas Utils] getCanvasPos called without canvas');
                return { x: 0, y: 0 };
            }
            
            const rect = this.canvas.getBoundingClientRect();
            const point = this.getEventPoint(e);
            
            // CRITICAL FIX: Use clientX/clientY (viewport coords) directly
            // rect.left/top are also viewport coords, so simple subtraction works
            // Previous bug: Mixed pageX (includes scroll) with viewport coords
            return {
                x: point.x - rect.left,
                y: point.y - rect.top
            };
        },

        /**
         * Extract x/y coordinates from mouse or touch event
         * Normalizes mouse and touch events to consistent format
         * 
         * @param {MouseEvent|TouchEvent} e - Mouse or touch event
         * @returns {object} { x, y } - Viewport coordinates (pixels)
         * 
         * Touch event handling:
         * - touchstart: e.touches[0] = first touch point
         * - touchmove: e.touches[0] = moving touch point
         * - touchend: e.changedTouches[0] = released touch point
         * 
         * Note: Uses clientX/clientY (viewport coords) for consistency
         * across mouse and touch events. Avoids pageX/pageY which include
         * document scroll offset.
         */
        getEventPoint(e) {
            // Touch event (iPad, tablet, mobile)
            if (e.touches && e.touches.length > 0) {
                return {
                    x: e.touches[0].clientX,  // Use clientX (viewport coords)
                    y: e.touches[0].clientY
                };
            }
            
            // Mouse event (desktop, laptop)
            return {
                x: e.clientX,  // Use clientX only (consistent)
                y: e.clientY
            };
        },

        // ==================== Coordinate Conversion ====================
        
        /**
         * Convert percentage coordinates to pixels
         * Used for rendering shapes stored in percentage format (0-100)
         * 
         * @param {number} percent - Percentage value (0-100)
         * @param {number} dimension - Canvas dimension in pixels (width or height)
         * @returns {number} Pixel value
         * 
         * Example:
         * percentToPixel(50, 800) = 400 (50% of 800px)
         * percentToPixel(25, 600) = 150 (25% of 600px)
         */
        percentToPixel(percent, dimension) {
            return (percent / 100) * dimension;
        },

        /**
         * Convert pixel coordinates to percentage
         * Used for storing shape positions independent of canvas size
         * 
         * @param {number} pixel - Pixel value
         * @param {number} dimension - Canvas dimension in pixels (width or height)
         * @returns {number} Percentage value (0-100)
         * 
         * Example:
         * pixelToPercent(400, 800) = 50 (400px is 50% of 800px)
         * pixelToPercent(150, 600) = 25 (150px is 25% of 600px)
         */
        pixelToPercent(pixel, dimension) {
            if (dimension === 0) return 0;
            return (pixel / dimension) * 100;
        },

        /**
         * Convert shape percentage dimensions to display pixels
         * with scaling applied
         * 
         * @param {object} shape - Shape with x, y, width, height in percentage
         * @param {number} canvasWidth - Canvas width in pixels
         * @param {number} canvasHeight - Canvas height in pixels
         * @param {number} scaleX - Horizontal scale factor (default 1)
         * @param {number} scaleY - Vertical scale factor (default 1)
         * @returns {object} { x, y, width, height } in pixels
         * 
         * Used for:
         * - Context menu positioning
         * - Resize handle positioning
         * - Hit testing
         */
        calculateShapeDisplayDimensions(shape, canvasWidth, canvasHeight, scaleX = 1, scaleY = 1) {
            // Convert percentage to pixels
            const x = this.percentToPixel(shape.x, canvasWidth);
            const y = this.percentToPixel(shape.y, canvasHeight);
            
            let width, height;
            
            // Different calculation based on shape type
            if (shape.tool === 'image' || shape.tool === 'video') {
                // Image/Video: use stored dimensions
                const imgWidth = this.percentToPixel(shape.width, canvasWidth);
                
                // CRITICAL: Use aspect ratio for images to prevent distortion
                if (shape.tool === 'image' && shape.aspectRatio) {
                    height = imgWidth * shape.aspectRatio;
                } else {
                    height = this.percentToPixel(shape.height, canvasHeight);
                }
                
                width = imgWidth;
            } else {
                // Text/Link: measure text dimensions
                const fontSize = shape.fontSize || 24;
                const displayText = shape.tool === 'text' ? 
                    (shape.text || 'Double-click to edit') : 
                    (shape.displayName || '');
                
                // Measure text width using canvas context
                if (this.ctx) {
                    this.ctx.font = `${fontSize}px Arial`;
                    width = this.ctx.measureText(displayText).width;
                } else {
                    // Fallback: approximate width
                    width = displayText.length * fontSize * 0.6;
                }
                
                // For links, add icon width
                if (shape.tool === 'link') {
                    const iconSize = fontSize * 0.8;
                    const iconPadding = 4;
                    width += iconSize + iconPadding;
                }
                
                height = fontSize * 1.2; // Line height
            }
            
            // Apply scale
            width *= scaleX;
            height *= scaleY;
            
            return { x, y, width, height };
        },

        // ==================== Rotation Utilities ====================
        
        /**
         * Rotate a point around a center point
         * Used for rotating shapes and calculating rotated bounds
         * 
         * @param {number} x - Point x coordinate
         * @param {number} y - Point y coordinate
         * @param {number} cx - Center x coordinate
         * @param {number} cy - Center y coordinate
         * @param {number} angle - Rotation angle in degrees (NOT radians)
         * @returns {object} { x, y } - Rotated point coordinates
         * 
         * Math:
         * 1. Translate point to origin (subtract center)
         * 2. Apply rotation matrix
         * 3. Translate back (add center)
         * 
         * Rotation matrix:
         * x' = x*cos(θ) - y*sin(θ)
         * y' = x*sin(θ) + y*cos(θ)
         */
        rotatePoint(x, y, cx, cy, angle) {
            // Convert degrees to radians
            const rad = (angle * Math.PI) / 180;
            const cos = Math.cos(rad);
            const sin = Math.sin(rad);
            
            // Translate to origin
            const dx = x - cx;
            const dy = y - cy;
            
            // Apply rotation
            const rotatedX = dx * cos - dy * sin;
            const rotatedY = dx * sin + dy * cos;
            
            // Translate back
            return {
                x: rotatedX + cx,
                y: rotatedY + cy
            };
        },

        /**
         * Check if a point is inside a rotated rectangle
         * Used for hit-testing text/image/video shapes with rotation
         * 
         * @param {number} px - Point x coordinate
         * @param {number} py - Point y coordinate
         * @param {number} rx - Rectangle center x coordinate
         * @param {number} ry - Rectangle center y coordinate
         * @param {number} rw - Rectangle width
         * @param {number} rh - Rectangle height
         * @param {number} angle - Rectangle rotation angle in degrees
         * @returns {boolean} True if point is inside rotated rectangle
         * 
         * Algorithm:
         * 1. Rotate point in opposite direction (inverse rotation)
         * 2. Check if rotated point is inside axis-aligned rectangle
         * 
         * This is faster than rotating all rectangle corners
         */
        isPointInRotatedRect(px, py, rx, ry, rw, rh, angle) {
            // If no rotation, use simple AABB test
            if (!angle || angle === 0) {
                return (
                    px >= rx - rw / 2 &&
                    px <= rx + rw / 2 &&
                    py >= ry - rh / 2 &&
                    py <= ry + rh / 2
                );
            }
            
            // Rotate point in opposite direction (inverse rotation)
            const rotated = this.rotatePoint(px, py, rx, ry, -angle);
            
            // Check if rotated point is inside axis-aligned rectangle
            return (
                rotated.x >= rx - rw / 2 &&
                rotated.x <= rx + rw / 2 &&
                rotated.y >= ry - rh / 2 &&
                rotated.y <= ry + rh / 2
            );
        },

        /**
         * Get rotated rectangle corners
         * Returns all 4 corners of a rotated rectangle
         * Used for advanced hit-testing or visualization
         * 
         * @param {number} x - Rectangle center x coordinate
         * @param {number} y - Rectangle center y coordinate
         * @param {number} width - Rectangle width
         * @param {number} height - Rectangle height
         * @param {number} angle - Rotation angle in degrees
         * @returns {object} { topLeft, topRight, bottomRight, bottomLeft }
         * 
         * Corner order (clockwise from top-left):
         * TL --- TR
         * |      |
         * BL --- BR
         */
        getRotatedRectCorners(x, y, width, height, angle) {
            const halfW = width / 2;
            const halfH = height / 2;
            
            // Calculate 4 corners (before rotation)
            const corners = {
                topLeft: { x: x - halfW, y: y - halfH },
                topRight: { x: x + halfW, y: y - halfH },
                bottomRight: { x: x + halfW, y: y + halfH },
                bottomLeft: { x: x - halfW, y: y + halfH }
            };
            
            // If no rotation, return as-is
            if (!angle || angle === 0) {
                return corners;
            }
            
            // Rotate each corner
            for (const key in corners) {
                corners[key] = this.rotatePoint(
                    corners[key].x, 
                    corners[key].y, 
                    x, 
                    y, 
                    angle
                );
            }
            
            return corners;
        },

        // ==================== Hit Testing Utilities ====================
        
        /**
         * Check if point is inside shape (with optional margin)
         * Handles all shape types: text, link, image, video
         * 
         * @param {number} px - Point x coordinate (pixels)
         * @param {number} py - Point y coordinate (pixels)
         * @param {object} shape - Shape object with x, y, width, height (percentage)
         * @param {number} canvasWidth - Canvas width in pixels
         * @param {number} canvasHeight - Canvas height in pixels
         * @param {number} margin - Hit margin in pixels (default 10)
         * @returns {boolean} True if point is inside shape bounds
         * 
         * Supports:
         * - Rotation (if shape.rotation exists)
         * - Different shape types (text/link/image/video)
         * - Hit margin for easier clicking
         */
        isPointInShape(px, py, shape, canvasWidth, canvasHeight, margin = 10) {
            if (!shape) return false;
            
            // Calculate shape dimensions
            const dims = this.calculateShapeDisplayDimensions(
                shape, 
                canvasWidth, 
                canvasHeight
            );
            
            // Add margin to dimensions
            const hitWidth = dims.width + margin * 2;
            const hitHeight = dims.height + margin * 2;
            
            // Check with rotation if present
            const angle = shape.rotation || 0;
            return this.isPointInRotatedRect(
                px, py,
                dims.x, dims.y,
                hitWidth, hitHeight,
                angle
            );
        },

        /**
         * Find shape at point (top-most shape)
         * Useful for click detection with multiple overlapping shapes
         * 
         * @param {number} px - Point x coordinate (pixels)
         * @param {number} py - Point y coordinate (pixels)
         * @param {Array} shapes - Array of shape objects
         * @param {number} canvasWidth - Canvas width in pixels
         * @param {number} canvasHeight - Canvas height in pixels
         * @param {Array} allowedTools - Allowed shape tools (default: text, link, image, video)
         * @returns {number} Index of top-most shape at point, or -1 if none
         * 
         * Algorithm:
         * - Iterate shapes in reverse order (top-most first)
         * - Return first shape that contains the point
         */
        findShapeAtPoint(px, py, shapes, canvasWidth, canvasHeight, allowedTools = ['text', 'link', 'image', 'video']) {
            if (!shapes || shapes.length === 0) return -1;
            
            // Iterate in reverse (top-most shapes first)
            for (let i = shapes.length - 1; i >= 0; i--) {
                const shape = shapes[i];
                
                // Filter by tool type
                if (!allowedTools.includes(shape.tool)) {
                    continue;
                }
                
                // Check if point is inside shape
                if (this.isPointInShape(px, py, shape, canvasWidth, canvasHeight)) {
                    return i;
                }
            }
            
            return -1; // No shape found
        },

        // ==================== Canvas Transformation Utilities ====================
        
        /**
         * Save canvas state and apply transformations for shape rendering
         * Used before rendering rotated/transformed shapes
         * 
         * @param {CanvasRenderingContext2D} ctx - Canvas context
         * @param {number} x - Center x coordinate
         * @param {number} y - Center y coordinate
         * @param {number} angle - Rotation angle in degrees (optional)
         * @param {number} scaleX - Horizontal scale (optional, default 1)
         * @param {number} scaleY - Vertical scale (optional, default 1)
         * 
         * Call sequence:
         * 1. ctx.save()
         * 2. ctx.translate(x, y)
         * 3. ctx.rotate(angle)
         * 4. ctx.scale(scaleX, scaleY)
         * 
         * Must call restoreCanvasTransform() after rendering
         */
        applyCanvasTransform(ctx, x, y, angle = 0, scaleX = 1, scaleY = 1) {
            ctx.save();
            ctx.translate(x, y);
            
            if (angle && angle !== 0) {
                const rad = (angle * Math.PI) / 180;
                ctx.rotate(rad);
            }
            
            if (scaleX !== 1 || scaleY !== 1) {
                ctx.scale(scaleX, scaleY);
            }
        },

        /**
         * Restore canvas state after transformation
         * Must be called after applyCanvasTransform()
         * 
         * @param {CanvasRenderingContext2D} ctx - Canvas context
         */
        restoreCanvasTransform(ctx) {
            ctx.restore();
        },

        // ==================== Bounds Calculation ====================
        
        /**
         * Clamp value between min and max
         * Used for boundary checking
         * 
         * @param {number} value - Value to clamp
         * @param {number} min - Minimum value
         * @param {number} max - Maximum value
         * @returns {number} Clamped value
         */
        clamp(value, min, max) {
            return Math.max(min, Math.min(max, value));
        },

        /**
         * Clamp shape position to canvas bounds
         * Prevents shapes from being placed outside canvas
         * 
         * @param {number} x - Shape x percentage (0-100)
         * @param {number} y - Shape y percentage (0-100)
         * @param {number} width - Shape width percentage (optional)
         * @param {number} height - Shape height percentage (optional)
         * @returns {object} { x, y } - Clamped position in percentage
         * 
         * Bounds:
         * - Without dimensions: 0-100 (center anywhere)
         * - With dimensions: Keep entire shape visible
         */
        clampShapePosition(x, y, width = 0, height = 0) {
            // Calculate bounds based on shape size
            const minX = width / 2;
            const maxX = 100 - width / 2;
            const minY = height / 2;
            const maxY = 100 - height / 2;
            
            return {
                x: this.clamp(x, minX, maxX),
                y: this.clamp(y, minY, maxY)
            };
        }
    };

    // Export to global scope
    window.LearnpadCanvasUtils = LearnpadCanvasUtils;

})(window);
