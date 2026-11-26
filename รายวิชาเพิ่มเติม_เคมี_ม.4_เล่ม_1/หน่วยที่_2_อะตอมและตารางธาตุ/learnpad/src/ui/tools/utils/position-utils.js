/**
 * LearnPad Position Utilities
 * Shared functions for coordinate calculations and positioning
 */

(function(window) {
    'use strict';

    const LearnpadPositionUtils = {
        /**
         * Generate default file name for export
         * @returns {string} Default file name with date
         */
        generateDefaultFileName() {
            const now = new Date();
            const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
            return `LearnPad_${dateStr}`;
        },

        /**
         * Get canvas-relative position from mouse/touch event
         * @param {MouseEvent|TouchEvent} e - Event object
         * @returns {{x: number, y: number}} Canvas-relative coordinates
         */
        getCanvasPos(e) {
            const rect = this.canvas.getBoundingClientRect();
            const point = this.getEventPoint(e); // Fix: Use clientX/clientY (viewport coords) directly
            // rect.left/top are also viewport coords, so simple subtraction works
            // Previous bug: Mixed pageX (includes scroll) with viewport coords
            return {
                x: point.x - rect.left,
                y: point.y - rect.top
            };
        },

        /**
         * Extract point coordinates from mouse or touch event
         * @param {MouseEvent|TouchEvent} e - Event object
         * @returns {{x: number, y: number}} Event coordinates (viewport)
         */
        getEventPoint(e) {
            if (e.touches && e.touches.length > 0) {
                return {
                    x: e.touches[0].clientX,  // Use clientX (viewport coords)
                    y: e.touches[0].clientY
                };
            }
            return {
                x: e.clientX,  // Use clientX only (consistent)
                y: e.clientY
            };
        }
    };

    window.LearnpadPositionUtils = LearnpadPositionUtils;
})(window);
