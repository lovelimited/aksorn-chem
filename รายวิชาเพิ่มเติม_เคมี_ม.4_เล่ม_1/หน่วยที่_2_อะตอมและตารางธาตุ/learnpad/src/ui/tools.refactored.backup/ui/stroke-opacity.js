/**
 * LearnPad Stroke & Opacity Mixin
 * Extracted from whiteboard.js - Stroke width and opacity controls
 * 
 * Handles:
 * - Stroke width dropdown (1-20px)
 * - Opacity slider (0-100%)
 * - Update toolbar displays
 * - Browser compatibility (Safari iOS, iPad, etc.)
 */

(function(window) {
    'use strict';

    const C = window.LearnpadConstants;

    const LearnpadStrokeOpacityMixin = {
        /**
         * Toggle stroke width dropdown
         * Uses portal pattern to avoid overflow clipping
         * Supports both mouse and touch events for iPad/Tablet
         */
        toggleStrokeDropdown(button, container) {
            // Close any existing dropdown
            const existing = document.querySelector('.learnpad-stroke-dropdown-menu');
            if (existing) {
                existing.remove();
                if (this.strokeDropdownOpen) {
                    this.strokeDropdownOpen = false;
                    return;
                }
            }

            // Calculate position using getBoundingClientRect (portal pattern)
            const rect = button.getBoundingClientRect();
            
            const dropdown = document.createElement('div');
            dropdown.className = 'learnpad-stroke-dropdown-menu';
            // Use fixed positioning relative to viewport (portal to document.body)
            dropdown.style.cssText = `
                position: absolute;
                top: ${rect.bottom + window.scrollY}px;
                left: ${rect.left + window.scrollX}px;
                width: ${rect.width}px;
                background: white;
                border: 1px solid #E3E4E8;
                border-radius: 10px;
                box-shadow: 0 8px 20px rgba(15, 23, 42, 0.18);
                z-index: 999999;
                max-height: 200px;
                overflow-y: auto;
                padding: 6px 0;
            `;

            // Create stroke options (1-20)
            for (let i = 1; i <= 20; i++) {
                const option = document.createElement('div');
                option.className = 'learnpad-stroke-option';
                option.textContent = i;
                
                if (i === this.lineWidth) {
                    option.style.background = '#f0f0f0';
                    option.style.fontWeight = 'bold';
                }
                
                option.addEventListener('mouseenter', () => {
                    option.style.background = '#e8f4f8';
                });
                option.addEventListener('mouseleave', () => {
                    option.style.background = i === this.lineWidth ? '#f0f0f0' : '';
                });
                
                option.addEventListener('click', (e) => {
                    e.stopPropagation();
                    this.lineWidth = i;
                    button.innerHTML = `<span>${i}</span>`;
                    dropdown.remove();
                    this.strokeDropdownOpen = false;
                    
                    // Update eraser cursor if eraser tool is active
                    if (this.currentTool === 'eraser') {
                        this.updateEraserCursor();
                    }
                });

                // Prevent pointer events from going through
                option.addEventListener('pointerdown', (e) => {
                    e.stopPropagation();
                });

                dropdown.appendChild(option);
            }

            // Prevent dropdown from propagating events to canvas
            dropdown.addEventListener('pointerdown', (e) => {
                e.stopPropagation();
            });

            // Close dropdown when clicking outside
            const closeHandler = (e) => {
                if (!dropdown.contains(e.target) && !button.contains(e.target)) {
                    dropdown.remove();
                    this.strokeDropdownOpen = false;
                    document.removeEventListener('click', closeHandler);
                }
            };

            setTimeout(() => {
                document.addEventListener('click', closeHandler);
            }, 0);

            // Append to document.body (portal pattern) to avoid overflow clipping
            document.body.appendChild(dropdown);
            this.strokeDropdownOpen = true;
        },

        /**
         * Update stroke display in toolbar
         * Used to refresh stroke button text after resetting to default
         */
        updateToolbarStrokeDisplay() {
            if (!this.modal) return;
            
            const strokeBtn = this.modal.querySelector('.stroke-select-button');
            if (strokeBtn) {
                strokeBtn.innerHTML = `<span>${this.lineWidth}</span>`;
            }
        },

        /**
         * Update opacity slider and display in toolbar
         * Used to refresh opacity after resetting to default
         * CRITICAL: Must sync both input value and display text
         */
        updateToolbarOpacityDisplay() {
            if (!this.modal) return;
            
            const opacityInput = this.modal.querySelector('input[data-slider="opacity"]');
            const opacityValue = this.modal.querySelector('div[data-display="opacity-value"]');
            
            if (opacityInput) {
                opacityInput.value = Math.round(this.alpha * 100);
            }
            
            if (opacityValue) {
                opacityValue.textContent = Math.round(this.alpha * 100) + '%';
            }
        },

        /**
         * Update eraser cursor to show circle with current stroke size
         * CRITICAL: Creates custom cursor as canvas circle matching eraser size
         * Browser compatibility: Safari, Chrome, Firefox, Edge
         */
        updateEraserCursor() {
            if (!this.canvas) return;
            
            // Create temporary canvas for cursor (1:1 with stroke width)
            const cursorSize = Math.max(16, Math.min(this.lineWidth, 64)); // Match stroke size exactly (16-64px range)
            const canvas = document.createElement('canvas');
            canvas.width = cursorSize;
            canvas.height = cursorSize;
            const ctx = canvas.getContext('2d');
            
            // Draw circle with thin outline (matches actual eraser size)
            ctx.beginPath();
            ctx.arc(cursorSize / 2, cursorSize / 2, (cursorSize / 2) - 1, 0, Math.PI * 2);
            ctx.strokeStyle = '#000000'; // Black outline
            ctx.lineWidth = 1; // Thin outline (1px) to show exact size
            ctx.stroke();
            
            // Convert to data URL and set as cursor
            const dataURL = canvas.toDataURL('image/png');
            const hotspot = Math.floor(cursorSize / 2);
            this.canvas.style.cursor = `url('${dataURL}') ${hotspot} ${hotspot}, crosshair`;
        }
    };

    // Export mixin
    window.LearnpadStrokeOpacityMixin = LearnpadStrokeOpacityMixin;

})(window);
