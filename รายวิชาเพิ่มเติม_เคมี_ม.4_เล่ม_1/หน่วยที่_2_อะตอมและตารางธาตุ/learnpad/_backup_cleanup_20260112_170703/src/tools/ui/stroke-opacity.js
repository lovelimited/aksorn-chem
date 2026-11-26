/**
 * LearnPad Stroke & Opacity Controls Module
 * 
 * Exports:
 * - toggleStrokeDropdown() - Stroke width selector (1-20)
 * - updateToolbarStrokeDisplay() - Update stroke button text
 * - updateToolbarOpacityDisplay() - Update opacity slider and value
 * - Opacity slider event handlers
 * 
 * Features:
 * - Stroke width dropdown (1-20px)
 * - Portal pattern (append to body)
 * - Opacity slider (0-100%)
 * - Real-time preview
 * - Touch and mouse support (iPad/Tablet compatible)
 * - Multi-language support
 */

(function(window) {
    'use strict';

    const C = window.LearnpadConstants;
    if (!C) {
        console.error('[LearnPad StrokeOpacity] Constants not loaded!');
        return;
    }

    /**
     * Stroke & Opacity Mixin
     * Use: Object.assign(whiteboardManager, LearnpadStrokeOpacityMixin)
     */
    const LearnpadStrokeOpacityMixin = {
        
        /**
         * Toggle stroke width dropdown
         * @param {HTMLElement} button - Stroke button element
         * @param {HTMLElement} container - Container element (unused, kept for compatibility)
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
                    
                    // CRITICAL: Update eraser cursor if eraser tool is active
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
         * Create stroke selector UI component
         * @returns {HTMLElement} Stroke row element
         */
        createStrokeSelector() {
            const strokeRow = document.createElement('div');
            strokeRow.className = 'learnpad-wb-toolbar-row-full';
            strokeRow.style.padding = '4px 0px 0';
            
            const strokeLabel = document.createElement('div');
            strokeLabel.style.userSelect = 'none';
            strokeLabel.style.fontSize = '10px';
            strokeLabel.style.color = '#5C5E70';
            strokeLabel.style.margin = '4px 0 6px';
            strokeLabel.style.padding = '0 4px';
            strokeLabel.style.fontWeight = '600';
            strokeLabel.style.borderTop = '1px solid #ECEEF3';
            strokeLabel.style.paddingTop = '6px';
            strokeLabel.textContent = this.labels.stroke;
            
            const strokeField = document.createElement('div');
            strokeField.className = 'stroke-field';
            
            const strokeIcon = document.createElement('img');
            strokeIcon.className = 'stroke-prefix';
            strokeIcon.src = './learnpad/images/assets-stroke-whiteboard.svg';
            strokeIcon.alt = '';
            
            const strokeSelect = document.createElement('div');
            strokeSelect.className = 'stroke-select';
            
            const strokeBtn = document.createElement('button');
            strokeBtn.type = 'button';
            strokeBtn.className = 'stroke-select-button';
            strokeBtn.innerHTML = `<span>${this.lineWidth}</span>`;
            strokeBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.toggleStrokeDropdown(strokeBtn, strokeSelect);
            });
            
            // Prevent event propagation when interacting with stroke selector
            strokeBtn.addEventListener('pointerdown', (e) => {
                e.stopPropagation();
            });
            
            // Structure: strokeSelect contains both icon and button
            strokeSelect.appendChild(strokeIcon);
            strokeSelect.appendChild(strokeBtn);
            strokeField.appendChild(strokeSelect);
            strokeRow.appendChild(strokeLabel);
            strokeRow.appendChild(strokeField);
            
            return strokeRow;
        },

        /**
         * Create opacity slider UI component
         * @returns {HTMLElement} Opacity row element
         */
        createOpacitySlider() {
            const opacityRow = document.createElement('div');
            opacityRow.className = 'learnpad-wb-toolbar-row-full';
            opacityRow.style.padding = '8px 12px';
            opacityRow.style.display = 'flex';
            opacityRow.style.flexDirection = 'column';
            opacityRow.style.gap = '8px';
            
            // Opacity label
            const opacityLabel = document.createElement('div');
            opacityLabel.style.fontSize = '10px';
            opacityLabel.style.color = '#5C5E70';
            opacityLabel.style.margin = '6px 0 0';
            opacityLabel.style.padding = '0 4px';
            opacityLabel.style.fontWeight = '600';
            opacityLabel.style.userSelect = 'none';
            opacityLabel.textContent = this.labels.opacity;
            
            // Opacity slider
            const opacityInput = document.createElement('input');
            opacityInput.type = 'range';
            opacityInput.min = '0';
            opacityInput.max = '100';
            opacityInput.value = Math.round(C.WHITEBOARD.DEFAULT_ALPHA * 100);
            opacityInput.setAttribute('data-slider', 'opacity');
            opacityInput.setAttribute('aria-label', this.labels.opacity);
            opacityInput.style.width = '95%';
            opacityInput.style.accentColor = '#1890ff';  // Ant Design primary blue
            opacityInput.style.height = '24px';
            opacityInput.style.touchAction = 'pan-x';
            opacityInput.style.pointerEvents = 'auto';
            opacityInput.style.cursor = 'pointer';
            opacityInput.style.willChange = 'transform';
            opacityInput.style.transform = 'translateZ(0)';
            opacityInput.addEventListener('input', (e) => {
                this.alpha = parseInt(e.target.value) / 100;
                opacityValue.textContent = Math.round(this.alpha * 100) + '%';
                // Redraw canvas with new background opacity
                // This makes background transparent but keeps drawings opaque
                this.redrawCanvas();
            });
            
            // Opacity value display
            const opacityValue = document.createElement('div');
            opacityValue.draggable = false;
            opacityValue.setAttribute('data-display', 'opacity-value');
            opacityValue.style.height = '28px';
            opacityValue.style.border = '1px solid #5C5E70';
            opacityValue.style.borderRadius = '8px';
            opacityValue.style.display = 'grid';
            opacityValue.style.width = '88%';
            opacityValue.style.margin = '0 auto 12px';
            opacityValue.style.placeItems = 'center';
            opacityValue.style.fontSize = '12px';
            opacityValue.style.color = '#111827';
            opacityValue.style.userSelect = 'none';
            opacityValue.style.pointerEvents = 'none';
            opacityValue.textContent = Math.round(C.WHITEBOARD.DEFAULT_ALPHA * 100) + '%';
            
            opacityRow.appendChild(opacityLabel);
            opacityRow.appendChild(opacityInput);
            opacityRow.appendChild(opacityValue);
            
            return opacityRow;
        }
    };

    // Export to global scope
    window.LearnpadStrokeOpacityMixin = LearnpadStrokeOpacityMixin;

})(window);
