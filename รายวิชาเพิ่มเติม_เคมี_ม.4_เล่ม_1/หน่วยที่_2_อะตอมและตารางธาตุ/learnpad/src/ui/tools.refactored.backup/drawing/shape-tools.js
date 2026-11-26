/**
 * LearnPad Shape Tools Mixin (Circle, Square, Eraser)
 * 
 * PURPOSE:
 * This mixin provides tool activation handlers for circle, square, and eraser tools.
 * These handlers ONLY set `this.currentTool` to trigger tool selection state in the UI.
 * 
 * ARCHITECTURE:
 * - Tool activation handlers (this file): Set `currentTool` and update UI buttons
 * - Drawing logic (drawing-canvas.js): Implements startDrawing/handleMouseMove/stopDrawing
 * - Rendering logic (whiteboard.js renderShape): Draws shapes on canvas
 * 
 * CRITICAL - ERASER RENDERING:
 * Eraser has special rendering behavior in renderShape() method:
 * 
 *   if (shape.tool === 'eraser') {
 *       ctx.globalCompositeOperation = 'destination-out';  // ← CRITICAL: Removes pixels
 *       ctx.lineWidth = shape.stroke;
 *       ctx.strokeStyle = 'rgba(0,0,0,1)';
 *   }
 * 
 * This uses the 'destination-out' composite operation which ERASES pixels from the 
 * erasable layer (temp canvas), NOT the non-erasable layer (text/link/image/video).
 * 
 * LAYER SEPARATION:
 * - Erasable shapes: pen, highlight, circle, square, eraser (rendered on temp canvas)
 * - Non-erasable shapes: text, link, image, video (rendered directly on main canvas)
 * 
 * USAGE:
 * These methods are called from toolbar button click handlers:
 * 
 *   const eraseBtn = this.createToolbarIconBtn('...', this.labels.eraser, () => {
 *       this.currentTool = this.currentTool === 'eraser' ? null : 'eraser';
 *       this.updateToolButtons();  // Update UI to show active state
 *   }, 'eraser');
 * 
 * The actual drawing happens in drawing-canvas.js based on `this.currentTool` value.
 */

(function(window) {
    'use strict';

    /**
     * Shape Tools Mixin
     * Provides circle, square, and eraser tool activation handlers
     */
    const ShapeToolsMixin = {
        
        /**
         * Eraser Tool Activation Handler
         * 
         * Sets currentTool to 'eraser' or null (toggle behavior).
         * When active, drawing gestures will create eraser strokes that use
         * ctx.globalCompositeOperation = 'destination-out' in renderShape()
         * to remove pixels from the erasable layer.
         * 
         * CRITICAL NOTES:
         * - Eraser ONLY affects erasable shapes (pen, highlight, circle, square)
         * - Non-erasable shapes (text, link, image, video) are on separate layer
         * - Rendering uses 'destination-out' composite operation (see renderShape)
         * - Drawing logic is in drawing-canvas.js (same as pen/highlight)
         * 
         * @private
         */
        _activateEraser() {
            // Toggle eraser tool
            this.currentTool = this.currentTool === 'eraser' ? null : 'eraser';
            this.updateToolButtons();  // Update UI to show active state
        },

        /**
         * Circle Tool Activation Handler
         * 
         * Sets currentTool to 'circle' or null (toggle behavior).
         * When active, click-and-drag gestures will create circle shapes.
         * 
         * Drawing behavior (in drawing-canvas.js):
         * - startDrawing: Record circle center (shapeStartX, shapeStartY)
         * - handleMouseMove: Calculate radius from start to current position
         * - stopDrawing: Create circle shape with final radius
         * 
         * Circle shape structure:
         * {
         *     tool: 'circle',
         *     color: '#ED1C24',
         *     stroke: 2,
         *     circle: {
         *         x: 50,      // center X (percentage 0-100)
         *         y: 50,      // center Y (percentage 0-100)
         *         radius: 20  // radius (percentage)
         *     },
         *     keyOfPage: 'slideId'
         * }
         * 
         * @private
         */
        _activateCircle() {
            // Toggle circle tool
            this.currentTool = this.currentTool === 'circle' ? null : 'circle';
            this.updateToolButtons();  // Update UI to show active state
        },

        /**
         * Square Tool Activation Handler
         * 
         * Sets currentTool to 'square' or null (toggle behavior).
         * When active, click-and-drag gestures will create rectangle shapes.
         * 
         * Drawing behavior (in drawing-canvas.js):
         * - startDrawing: Record rectangle start corner (shapeStartX, shapeStartY)
         * - handleMouseMove: Calculate width/height from start to current position
         * - stopDrawing: Create rectangle shape with final dimensions
         * 
         * Square (rectangle) shape structure:
         * {
         *     tool: 'square',
         *     color: '#ED1C24',
         *     stroke: 2,
         *     rectangle: {
         *         x: 30,      // top-left X (percentage 0-100)
         *         y: 30,      // top-left Y (percentage 0-100)
         *         width: 40,  // width (percentage)
         *         height: 30  // height (percentage)
         *     },
         *     keyOfPage: 'slideId'
         * }
         * 
         * @private
         */
        _activateSquare() {
            // Toggle square tool
            this.currentTool = this.currentTool === 'square' ? null : 'square';
            this.updateToolButtons();  // Update UI to show active state
        }
    };

    // Export mixin
    window.LearnpadShapeToolsMixin = ShapeToolsMixin;

})(window);
