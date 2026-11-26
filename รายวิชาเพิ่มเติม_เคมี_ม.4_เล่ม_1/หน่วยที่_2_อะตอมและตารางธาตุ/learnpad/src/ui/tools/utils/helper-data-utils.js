/**
 * LearnPad Helper Data Utilities - Phase 19
 * Load/Save Canvas Data Methods
 * 
 * Dependencies:
 * - this.activeBoard
 * - this.canvas
 * - this.ctx
 * - this.redrawCanvas()
 * - this.renderVideoIframe()
 * - this.storage
 */

(function(window) {
    'use strict';

    window.LearnpadHelperDataUtils = {

        /**
         * Load canvas data from storage
         * Renders shapes on canvas with proper timing
         */
        loadCanvasData() {
            if (!this.activeBoard) return;
            
            // Canvas data is now stored in storage.whiteboard structure
            // and rendered via redrawCanvas() which reads from shapes array
            
            // Ensure canvas is ready and has proper size before redrawing
            if (this.canvas && this.ctx) {
                // Give browser time to layout the canvas properly
                requestAnimationFrame(() => {
                    this.redrawCanvas();
                    // Render video iframes after canvas redraw
                    this.renderVideoIframe();
                });
            }
        },

        /**
         * Save canvas data to storage
         * @deprecated This method is no longer needed
         * Shapes are persisted via storage.saveToLocalStorage() which is called:
         * - After stopDrawing() (when user finishes a stroke)
         * - After undo/redo operations
         * Kept for compatibility but does nothing
         */
        saveCanvasData() {
            // DEPRECATED: This method is no longer needed
            // Shapes are persisted via storage.saveToLocalStorage() which is called:
            // - After stopDrawing() (when user finishes a stroke)
            // - After undo/redo operations
            // Kept for compatibility but does nothing
        }

    };

})(window);
