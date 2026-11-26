/**
 * Stroke & Opacity UI Utilities
 * Handles stroke width dropdown and opacity slider controls
 */

(function() {
    'use strict';

    window.LearnpadStrokeOpacityUtils = {
        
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
         * Update eraser cursor to show circle with current stroke size
         * CRITICAL: Uses canvas overlay instead of data URL cursor
         * - WebView and iPad don't support data URL cursors
         * - Canvas overlay works universally across all platforms
         */
        updateEraserCursor() {
            if (!this.canvas) return;
            
            // Create overlay canvas if doesn't exist
            if (!this.eraserCursorOverlay) {
                this.eraserCursorOverlay = document.createElement('canvas');
                this.eraserCursorOverlay.className = 'learnpad-eraser-cursor-overlay';
                this.eraserCursorOverlay.style.cssText = `
                    position: fixed;
                    pointer-events: none;
                    z-index: 9999;
                    display: none;
                `;
                
                // Insert after main canvas
                this.canvas.parentElement.appendChild(this.eraserCursorOverlay);
                
                // Update overlay on mouse move
                const updateOverlayPosition = (e) => {
                    if (this.currentTool !== 'eraser' || !this.eraserCursorOverlay) return;
                    
                    // Draw circle on overlay (centered at cursor position)
                    const size = Math.max(16, Math.min(this.lineWidth * 2, 64)); // Visual size (2x stroke)
                    this.eraserCursorOverlay.width = size;
                    this.eraserCursorOverlay.height = size;
                    
                    // Position overlay at cursor (use clientX/clientY directly, subtract half size to center)
                    this.eraserCursorOverlay.style.left = (e.clientX - size / 2) + 'px';
                    this.eraserCursorOverlay.style.top = (e.clientY - size / 2) + 'px';
                    this.eraserCursorOverlay.style.display = 'block';
                    
                    const ctx = this.eraserCursorOverlay.getContext('2d');
                    ctx.clearRect(0, 0, size, size);
                    ctx.beginPath();
                    ctx.arc(size / 2, size / 2, (size / 2) - 2, 0, Math.PI * 2);
                    ctx.strokeStyle = '#000000';
                    ctx.lineWidth = 2;
                    ctx.stroke();
                };
                
                this.canvas.addEventListener('mousemove', updateOverlayPosition);
                this.canvas.addEventListener('touchmove', (e) => {
                    if (e.touches.length > 0) {
                        const touch = e.touches[0];
                        updateOverlayPosition({ clientX: touch.clientX, clientY: touch.clientY });
                    }
                });
                
                // Hide overlay when mouse leaves canvas
                this.canvas.addEventListener('mouseleave', () => {
                    if (this.eraserCursorOverlay) {
                        this.eraserCursorOverlay.style.display = 'none';
                    }
                });
            }
            
            // Show overlay if eraser tool is active
            if (this.currentTool === 'eraser' && this.eraserCursorOverlay) {
                this.eraserCursorOverlay.style.display = 'block';
            }
            
            // Hide default cursor (show only overlay)
            this.canvas.style.cursor = 'none';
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
        }
        
    };
    
})();
