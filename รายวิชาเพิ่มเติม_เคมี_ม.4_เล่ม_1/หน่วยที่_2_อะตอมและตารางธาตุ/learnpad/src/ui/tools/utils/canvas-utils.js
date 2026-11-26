/**
 * LearnPad Canvas Utilities
 * Shared functions for canvas calculations and shape measurements
 */

(function(window) {
    'use strict';

    const LearnpadCanvasUtils = {
        /**
         * Get icon size and padding for a shape
         * @param {object} shape - Shape object
         * @returns {{iconSize: number, iconPadding: number}}
         */
        getShapeIconSize(shape) {
        if (!shape) return { iconSize: 0, iconPadding: 0 };
        
        const fontSize = shape.fontSize || 24;
        
        // Future-proof: can add more tool types here
        if (shape.tool === 'link') {
            return {
                iconSize: fontSize * 0.8,
                iconPadding: 4
            };
        } else if (shape.tool === 'video') {
            // Placeholder for future video tool
            return {
                iconSize: fontSize * 0.9,
                iconPadding: 4
            };
        } else if (shape.tool === 'image') {
            // Placeholder for future image tool
            return {
                iconSize: fontSize * 0.9,
                iconPadding: 4
            };
        }
        
        // Default: no icon (text, drawing tools)
        return { iconSize: 0, iconPadding: 0 };
    },

    /**
     * Calculate shape dimensions for resize handles and context menu
     * @param {object} shape - Shape object
     * @param {number} canvasWidth - Canvas width in pixels
     * @param {number} canvasHeight - Canvas height in pixels
     * @returns {object} { finalTextWidth, finalTextHeight } - Final dimensions in canvas pixels
     */
    calculateShapeDisplayDimensions(shape, canvasWidth, canvasHeight) {
        if (!shape || !shape.tool) return { finalTextWidth: 0, finalTextHeight: 0 };
        
        // Image and Video with dimensions: use box dimensions (same calculation pattern)
        if ((shape.tool === 'image' || shape.tool === 'video') && shape.width && shape.height) {
            const boxWidth = (shape.width / 100) * canvasWidth;
            
            // Recalculate height based on tool type
            let boxHeight;
            if (shape.tool === 'image') {
                // Image: use aspect ratio
                if (shape.aspectRatio) {
                    boxHeight = boxWidth * shape.aspectRatio;
                } else {
                    boxHeight = (shape.height / 100) * canvasHeight;
                }
            } else if (shape.tool === 'video') {
                // Video: use stored height (respects manual resize from edge handles)
                boxHeight = (shape.height / 100) * canvasHeight;
            } else {
                boxHeight = (shape.height / 100) * canvasHeight;
            }
            
            // Return box dimensions (no padding - handles overlay on border inset)
            // This matches the rendering logic where border is inset 4px
            return { 
                finalTextWidth: boxWidth, 
                finalTextHeight: boxHeight 
            };
        }
        
        // Video placeholder (no width/height yet): Calculate from text like text/link
        // CRITICAL: Check if video has src (actual video) vs placeholder
        if (shape.tool === 'video') {
            const isPlaceholder = !shape.src;
            
            if (isPlaceholder) {
                // Placeholder: calculate from text (small box)
                const fontSize = shape.fontSize || 24;
                const displayText = shape.displayName || '';
                
                if (!displayText) return { finalTextWidth: 100, finalTextHeight: 50 };
                
                // Calculate dimensions from text
                const lines = displayText.split('\n');
                const lineHeight = fontSize * 1.2;
                const textHeight = lines.length * lineHeight;
                
                // Measure text width
                const tempSpan = document.createElement('span');
                tempSpan.style.fontSize = fontSize + 'px';
                tempSpan.style.fontFamily = 'Arial, sans-serif';
                tempSpan.style.visibility = 'hidden';
                tempSpan.style.position = 'absolute';
                tempSpan.style.whiteSpace = 'pre';
                tempSpan.textContent = displayText;
                document.body.appendChild(tempSpan);
                const measuredWidth = tempSpan.offsetWidth;
                document.body.removeChild(tempSpan);
                
                const padding = 24;
                const finalWidth = measuredWidth + padding * 2;
                const finalHeight = textHeight + padding;
                
                return { 
                    finalTextWidth: finalWidth, 
                    finalTextHeight: finalHeight 
                };
            } else {
                // Actual video but no width/height set yet (edge case after modal save)
                // Use default video dimensions (40% width, 16:9 ratio)
                const defaultWidthPercent = 40; // Match openVideoModal() default
                const videoWidth = (defaultWidthPercent / 100) * canvasWidth;
                const videoHeight = videoWidth * (9 / 16); // 16:9 aspect ratio
                
                return { 
                    finalTextWidth: videoWidth, 
                    finalTextHeight: videoHeight 
                };
            }
        }
        
        const fontSize = shape.fontSize || 24;
        
        // Get display text
        const displayText = shape.tool === 'text' ? 
            (shape.text || this.labels.doubleClickToEdit) : 
            (shape.displayName || '');
        
        if (!displayText) return { finalTextWidth: 0, finalTextHeight: 0 };
        
        // Calculate height
        const lines = displayText.split('\n');
        const lineHeight = fontSize * 1.2;
        const textHeight = lines.length * lineHeight;
        const finalTextHeight = textHeight;
        
        // Measure text width using tempSpan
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
        
        // Get icon size
        const { iconSize, iconPadding } = this.getShapeIconSize(shape);
        
        // Calculate final width
        // For text: (measuredWidth) + 4
        // For link: (measuredWidth + iconSize + iconPadding) + 4
        const textWidth = (measuredWidth + iconSize + iconPadding) + 4;
        const newWidth = Math.min(Math.max(50, textWidth), canvasWidth * 0.8);
        const finalTextWidth = newWidth + 4; // Add padding
        
        return { finalTextWidth, finalTextHeight };
    }
    };

    window.LearnpadCanvasUtils = LearnpadCanvasUtils;
})(window);
