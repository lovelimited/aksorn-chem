/**
 * LearnPad Color Picker UI Module
 * 
 * Exports:
 * - createColorPickerPanel() - Color palette with rainbow button
 * - createCustomColorPickerModal() - Advanced HSL color picker
 * - updateColorSwatchSelection() - Highlight selected color
 * - updateColorPreview() - Update preview box
 * - Color conversion utilities (hexToHSL, hslToHex)
 * 
 * Features:
 * - 14 preset colors from palette
 * - Rainbow button opens advanced picker
 * - HSL saturation/lightness picker
 * - Hue slider
 * - Hex input with validation
 * - Touch and mouse support (iPad/Tablet compatible)
 * - Portal pattern (append to body)
 * - Multi-language support
 */

(function(window) {
    'use strict';

    const C = window.LearnpadConstants;
    if (!C) {
        console.error('[LearnPad ColorPicker] Constants not loaded!');
        return;
    }

    /**
     * Color Picker Mixin
     * Use: Object.assign(whiteboardManager, LearnpadColorPickerMixin)
     */
    const LearnpadColorPickerMixin = {
        
        /**
         * Create color picker panel with palette and rainbow button
         * @returns {HTMLElement} Color panel element
         */
        createColorPickerPanel() {
            const SWATCH_SIZE = 24;
            const GAP = 6;
            const PANEL_WIDTH = 66;
            
            const panel = document.createElement('div');
            panel.className = 'learnpad-wb-color-panel';
            panel.style.cssText = `
                position: absolute;
                top: 48px;
                right: -72px;
                border-radius: 12px;
                display: none;
                flex-direction: column;
                pointer-events: auto;
                padding: 6px;
                gap: 10px;
                width: ${PANEL_WIDTH}px;
                z-index: 31;
            `;
            
            // Inner scrollable container
            const scrollContainer = document.createElement('div');
            scrollContainer.className = 'learnpad-wb-color-scroll';
            scrollContainer.style.cssText = `
                display: grid;
                grid-template-columns: 1fr;
                row-gap: ${GAP}px;
                padding: 6px;
                border: 1px solid #E6E7EB;
                border-radius: 12px;
                background: #FFFFFF;
                align-self: stretch;
            `;
            
            // Title
            const title = document.createElement('div');
            title.textContent = this.labels.color;
            title.style.cssText = `
                font-size: 12px;
                color: #111827;
                font-weight: 600;
                text-align: left;
                padding-left: 2px;
            `;
            scrollContainer.appendChild(title);
            
            // Create custom color picker modal first (need reference for swatches)
            const customColorPicker = this.createCustomColorPickerModal();
            
            // Color swatches
            C.WHITEBOARD.PALETTE.forEach(color => {
                const swatch = document.createElement('button');
                swatch.className = 'learnpad-wb-color-swatch';
                swatch.title = color;
                swatch.dataset.color = color;
                swatch.style.cssText = `
                    width: ${SWATCH_SIZE}px;
                    height: ${SWATCH_SIZE}px;
                    border-radius: 8px;
                    justify-self: center;
                    background: ${color};
                    border: ${color.toLowerCase() === '#ffffff' ? '1px solid #9AA0B2' : '1px solid rgba(0,0,0,0.06)'};
                    cursor: pointer;
                    outline: none;
                    box-shadow: none;
                    padding: 0;
                `;
                
                // Click handler - select this color
                swatch.addEventListener('click', (e) => {
                    e.stopPropagation();
                    this.currentColor = color;
                    this.updateColorSwatchSelection();
                    
                    // Update hidden color input
                    const hiddenInput = panel.querySelector('.learnpad-wb-color-input-hidden');
                    if (hiddenInput) {
                        hiddenInput.value = color;
                    }
                    
                    // Update preview box
                    this.updateColorPreview();
                    
                    // CRITICAL: Close custom color picker if open (prevent color mixing)
                    if (customColorPicker && customColorPicker.style.display === 'block') {
                        customColorPicker.style.display = 'none';
                    }
                });
                
                scrollContainer.appendChild(swatch);
            });
            
            // Rainbow button (opens custom color picker)
            const rainbowContainer = document.createElement('div');
            rainbowContainer.style.cssText = 'justify-self: center; position: relative;';
            
            const rainbowButton = document.createElement('div');
            rainbowButton.className = 'learnpad-wb-color-rainbow';
            rainbowButton.title = this.labels.openColorPicker;
            rainbowButton.style.cssText = `
                cursor: pointer;
                width: ${SWATCH_SIZE}px;
                height: ${SWATCH_SIZE}px;
            `;
            
            rainbowButton.innerHTML = `
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M0 4C0 1.79086 1.79086 0 4 0H20C22.2091 0 24 1.79086 24 4V20C24 22.2091 22.2091 24 20 24H4C1.79086 24 0 22.2091 0 20V4Z" fill="url(#rainbowGradient)"/>
                    <path d="M12 6C10.8133 6 9.65328 6.35189 8.66658 7.01118C7.67989 7.67047 6.91085 8.60754 6.45673 9.7039C6.0026 10.8003 5.88378 12.0067 6.11529 13.1705C6.3468 14.3344 6.91825 15.4035 7.75736 16.2426C8.59648 17.0818 9.66557 17.6532 10.8295 17.8847C11.9933 18.1162 13.1997 17.9974 14.2961 17.5433C15.3925 17.0891 16.3295 16.3201 16.9888 15.3334C17.6481 14.3467 18 13.1867 18 12C18.0002 11.212 17.8451 10.4317 17.5436 9.70371C17.2421 8.97569 16.8002 8.31419 16.243 7.75701C15.6858 7.19983 15.0243 6.75788 14.2963 6.4564C13.5683 6.15493 12.788 5.99984 12 6ZM14.4502 12.5976H12.5976V14.4502C12.5976 14.6087 12.5346 14.7607 12.4226 14.8728C12.3105 14.9848 12.1585 15.0478 12 15.0478C11.8415 15.0478 11.6895 14.9848 11.5774 14.8728C11.4654 14.7607 11.4024 14.6087 11.4024 14.4502V12.5976H9.5498C9.39131 12.5976 9.2393 12.5346 9.12723 12.4226C9.01516 12.3105 8.95219 12.1585 8.95219 12C8.95219 11.8415 9.01516 11.6895 9.12723 11.5774C9.2393 11.4654 9.39131 11.4024 9.5498 11.4024H11.4024V9.5498C11.4024 9.3913 11.4654 9.2393 11.5774 9.12723C11.6895 9.01515 11.8415 8.95219 12 8.95219C12.1585 8.95219 12.3105 9.01515 12.4226 9.12723C12.5346 9.2393 12.5976 9.3913 12.5976 9.5498V11.4024H14.4502C14.6087 11.4024 14.7607 11.4654 14.8728 11.5774C14.9848 11.6895 15.0478 11.8415 15.0478 12C15.0478 12.1585 14.9848 12.3105 14.8728 12.4226C14.7607 12.5346 14.6087 12.5976 14.4502 12.5976Z" fill="white"/>
                    <defs>
                        <linearGradient id="rainbowGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                            <stop offset="0%" stop-color="#CF1818"/>
                            <stop offset="17.3%" stop-color="#E89946"/>
                            <stop offset="35.1%" stop-color="#FFF132"/>
                            <stop offset="50.5%" stop-color="#38C985"/>
                            <stop offset="65.4%" stop-color="#3DC1FF"/>
                            <stop offset="85.6%" stop-color="#F53DFF"/>
                        </linearGradient>
                    </defs>
                </svg>
            `;
            
            // Open custom color picker on click
            rainbowButton.addEventListener('click', (e) => {
                e.stopPropagation();
                
                // Position modal to the right of rainbow button, aligned at the bottom
                const rect = rainbowButton.getBoundingClientRect();
                customColorPicker.style.display = 'block';
                
                // Calculate modal height (approximate)
                const modalHeight = 400;
                
                // Position to the right and aligned at bottom
                customColorPicker.style.left = `${rect.right + 8}px`;
                customColorPicker.style.top = `${rect.bottom - modalHeight}px`;
                
                // Ensure modal doesn't go above viewport
                const calculatedTop = rect.bottom - modalHeight;
                if (calculatedTop < 10) {
                    customColorPicker.style.top = '10px';
                }
                
                // Re-initialize color picker with current color
                const hexInput = customColorPicker._hexInput;
                if (hexInput) {
                    hexInput.value = this.currentColor.toUpperCase();
                }
            });
            
            // Close picker when clicking outside
            document.addEventListener('click', (e) => {
                if (customColorPicker && 
                    customColorPicker.style.display === 'block' && 
                    !customColorPicker.contains(e.target) && 
                    !rainbowButton.contains(e.target)) {
                    customColorPicker.style.display = 'none';
                }
            });
            
            rainbowContainer.appendChild(rainbowButton);
            document.body.appendChild(customColorPicker); // Portal to body
            scrollContainer.appendChild(rainbowContainer);
            
            // Preview box with gradient border
            const previewContainer = document.createElement('div');
            previewContainer.style.cssText = 'justify-self: center;';
            
            const previewOuter = document.createElement('div');
            previewOuter.className = 'learnpad-wb-color-preview-outer';
            previewOuter.style.cssText = `
                width: ${SWATCH_SIZE + 12}px;
                height: ${SWATCH_SIZE + 20}px;
                padding: 2px;
                border-radius: 12px;
                background: linear-gradient(135deg, #F99D34 0%, #FF8080 100%);
                box-sizing: border-box;
                box-shadow: 0 1px 2px rgba(0,0,0,0.06);
            `;
            
            const previewInner = document.createElement('div');
            previewInner.className = 'learnpad-wb-color-preview-inner';
            previewInner.style.cssText = `
                width: 100%;
                height: 100%;
                border-radius: 10px;
                background: #FFFFFF;
                display: grid;
                place-items: center;
                box-sizing: border-box;
            `;
            
            const previewBox = document.createElement('div');
            previewBox.className = 'learnpad-wb-color-preview-box';
            previewBox.style.cssText = `
                width: 28px;
                height: 36px;
                border-radius: 8px;
                background: ${this.currentColor};
                border: ${this.currentColor.toLowerCase() === '#ffffff' ? '1px solid #E6E7EB' : 'none'};
            `;
            
            previewInner.appendChild(previewBox);
            previewOuter.appendChild(previewInner);
            previewContainer.appendChild(previewOuter);
            scrollContainer.appendChild(previewContainer);
            
            panel.appendChild(scrollContainer);
            
            // Initialize selection state
            setTimeout(() => {
                this.updateColorSwatchSelection();
                this.updateColorPreview();
            }, 0);
            
            return panel;
        },

        /**
         * Create custom color picker modal with HSL controls
         * @returns {HTMLElement} Modal element
         */
        createCustomColorPickerModal() {
            const modal = document.createElement('div');
            modal.className = 'learnpad-custom-color-picker-modal';
            modal.style.cssText = `
                position: fixed;
                display: none;
                background: white;
                border: 1px solid #E6E7EB;
                border-radius: 12px;
                padding: 12px;
                box-shadow: 0 4px 16px rgba(0, 0, 0, 0.15);
                z-index: 999999;
                width: 240px;
                pointer-events: auto;
            `;
            
            // Title
            const title = document.createElement('div');
            title.textContent = 'เลือกสี';
            title.style.cssText = 'font-size: 14px; font-weight: 600; margin-bottom: 12px; color: #111827;';
            modal.appendChild(title);
            
            // Saturation/Lightness picker
            const saturationPicker = document.createElement('div');
            saturationPicker.className = 'learnpad-saturation-picker';
            saturationPicker.style.cssText = `
                position: relative;
                width: 100%;
                height: 150px;
                border-radius: 8px;
                margin-bottom: 12px;
                cursor: crosshair;
                background: linear-gradient(to right, white, hsl(0, 100%, 50%));
            `;
            
            // Black overlay
            const blackOverlay = document.createElement('div');
            blackOverlay.style.cssText = `
                position: absolute;
                top: 0;
                left: 0;
                right: 0;
                bottom: 0;
                background: linear-gradient(to bottom, transparent, black);
                border-radius: 8px;
                pointer-events: none;
            `;
            saturationPicker.appendChild(blackOverlay);
            
            // Selector dot
            const selectorDot = document.createElement('div');
            selectorDot.className = 'learnpad-color-selector-dot';
            selectorDot.style.cssText = `
                position: absolute;
                width: 12px;
                height: 12px;
                border: 2px solid white;
                border-radius: 50%;
                box-shadow: 0 0 4px rgba(0,0,0,0.5);
                pointer-events: none;
                transform: translate(-50%, -50%);
            `;
            saturationPicker.appendChild(selectorDot);
            modal.appendChild(saturationPicker);
            
            // Hue slider
            const hueSliderContainer = document.createElement('div');
            hueSliderContainer.style.cssText = 'margin-bottom: 12px;';
            
            const hueSlider = document.createElement('div');
            hueSlider.className = 'learnpad-hue-slider';
            hueSlider.style.cssText = `
                position: relative;
                width: 100%;
                height: 12px;
                border-radius: 6px;
                background: linear-gradient(to right, 
                    hsl(0, 100%, 50%), 
                    hsl(60, 100%, 50%), 
                    hsl(120, 100%, 50%), 
                    hsl(180, 100%, 50%), 
                    hsl(240, 100%, 50%), 
                    hsl(300, 100%, 50%), 
                    hsl(360, 100%, 50%));
                cursor: pointer;
            `;
            
            const hueThumb = document.createElement('div');
            hueThumb.className = 'learnpad-hue-thumb';
            hueThumb.style.cssText = `
                position: absolute;
                width: 16px;
                height: 16px;
                border: 2px solid white;
                border-radius: 50%;
                box-shadow: 0 0 4px rgba(0,0,0,0.5);
                top: 50%;
                transform: translate(-50%, -50%);
                pointer-events: none;
            `;
            hueSlider.appendChild(hueThumb);
            hueSliderContainer.appendChild(hueSlider);
            modal.appendChild(hueSliderContainer);
            
            // Hex input
            const hexInputContainer = document.createElement('div');
            hexInputContainer.style.cssText = 'margin-bottom: 12px;';
            
            const hexLabel = document.createElement('div');
            hexLabel.textContent = 'Hex';
            hexLabel.style.cssText = 'font-size: 12px; color: #6B7280; margin-bottom: 4px;';
            hexInputContainer.appendChild(hexLabel);
            
            const hexInput = document.createElement('input');
            hexInput.type = 'text';
            hexInput.className = 'learnpad-hex-input';
            hexInput.value = this.currentColor.toUpperCase();
            hexInput.style.cssText = `
                width: 100%;
                padding: 6px 8px;
                border: 1px solid #E6E7EB;
                border-radius: 6px;
                font-size: 13px;
                font-family: monospace;
                box-sizing: border-box;
            `;
            hexInputContainer.appendChild(hexInput);
            modal.appendChild(hexInputContainer);
            
            // Preset colors
            const presetsContainer = document.createElement('div');
            presetsContainer.style.cssText = 'margin-bottom: 12px;';
            
            const presetsLabel = document.createElement('div');
            presetsLabel.textContent = 'สีที่แนะนำ';
            presetsLabel.style.cssText = 'font-size: 12px; color: #6B7280; margin-bottom: 6px;';
            presetsContainer.appendChild(presetsLabel);
            
            const presetsGrid = document.createElement('div');
            presetsGrid.style.cssText = `
                display: grid;
                grid-template-columns: repeat(7, 1fr);
                gap: 6px;
            `;
            
            C.WHITEBOARD.PALETTE.forEach(color => {
                const presetBtn = document.createElement('button');
                presetBtn.style.cssText = `
                    width: 24px;
                    height: 24px;
                    border-radius: 4px;
                    background: ${color};
                    border: 1px solid rgba(0,0,0,0.1);
                    cursor: pointer;
                    padding: 0;
                `;
                presetBtn.addEventListener('click', () => {
                    this.currentColor = color;
                    hexInput.value = color.toUpperCase();
                    this.updateSaturationPickerFromHex(color, saturationPicker, selectorDot, hueSlider, hueThumb);
                    this.updateColorPreview();
                });
                presetsGrid.appendChild(presetBtn);
            });
            presetsContainer.appendChild(presetsGrid);
            modal.appendChild(presetsContainer);
            
            // Action buttons
            const actionsContainer = document.createElement('div');
            actionsContainer.style.cssText = 'display: flex; gap: 8px; justify-content: flex-end;';
            
            const cancelBtn = document.createElement('button');
            cancelBtn.textContent = 'ยกเลิก';
            cancelBtn.style.cssText = `
                padding: 6px 16px;
                border: 1px solid #E6E7EB;
                border-radius: 6px;
                background: white;
                cursor: pointer;
                font-size: 13px;
            `;
            cancelBtn.addEventListener('click', () => {
                modal.style.display = 'none';
            });
            
            const okBtn = document.createElement('button');
            okBtn.textContent = 'ตกลง';
            okBtn.style.cssText = `
                padding: 6px 16px;
                border: none;
                border-radius: 6px;
                background: #1890ff;
                color: white;
                cursor: pointer;
                font-size: 13px;
            `;
            okBtn.addEventListener('click', () => {
                this.updateColorSwatchSelection();
                this.updateColorPreview();
                modal.style.display = 'none';
            });
            
            actionsContainer.appendChild(cancelBtn);
            actionsContainer.appendChild(okBtn);
            modal.appendChild(actionsContainer);
            
            // Store references
            modal._saturationPicker = saturationPicker;
            modal._selectorDot = selectorDot;
            modal._hueSlider = hueSlider;
            modal._hueThumb = hueThumb;
            modal._hexInput = hexInput;
            
            // Add interaction handlers
            this.addColorPickerInteractions(modal);
            
            return modal;
        },

        /**
         * Add mouse/touch interactions to color picker
         * @param {HTMLElement} modal - Color picker modal
         */
        addColorPickerInteractions(modal) {
            const saturationPicker = modal._saturationPicker;
            const selectorDot = modal._selectorDot;
            const hueSlider = modal._hueSlider;
            const hueThumb = modal._hueThumb;
            const hexInput = modal._hexInput;
            
            let isDraggingSaturation = false;
            let isDraggingHue = false;
            let currentHue = 0;
            let currentSaturation = 100;
            let currentLightness = 50;
            
            // Initialize from current color
            const initFromCurrentColor = () => {
                const hsl = this.hexToHSL(this.currentColor);
                currentHue = hsl.h;
                currentSaturation = hsl.s;
                currentLightness = hsl.l;
                
                hueThumb.style.left = `${(currentHue / 360) * 100}%`;
                saturationPicker.style.background = `linear-gradient(to right, white, hsl(${currentHue}, 100%, 50%))`;
                
                const x = currentSaturation;
                const y = 100 - currentLightness * 2;
                selectorDot.style.left = `${x}%`;
                selectorDot.style.top = `${y}%`;
            };
            
            // Saturation picker
            const updateSaturationFromEvent = (e) => {
                const rect = saturationPicker.getBoundingClientRect();
                const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
                
                currentSaturation = x * 100;
                currentLightness = (1 - y) * 100;
                
                selectorDot.style.left = `${x * 100}%`;
                selectorDot.style.top = `${y * 100}%`;
                
                const color = this.hslToHex(currentHue, currentSaturation, currentLightness);
                this.currentColor = color;
                hexInput.value = color.toUpperCase();
                this.updateColorPreview();
            };
            
            saturationPicker.addEventListener('mousedown', (e) => {
                isDraggingSaturation = true;
                updateSaturationFromEvent(e);
            });
            
            saturationPicker.addEventListener('touchstart', (e) => {
                e.preventDefault();
                isDraggingSaturation = true;
                updateSaturationFromEvent(e.touches[0]);
            });
            
            // Hue slider
            const updateHueFromEvent = (e) => {
                const rect = hueSlider.getBoundingClientRect();
                const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                
                currentHue = x * 360;
                hueThumb.style.left = `${x * 100}%`;
                saturationPicker.style.background = `linear-gradient(to right, white, hsl(${currentHue}, 100%, 50%))`;
                
                const color = this.hslToHex(currentHue, currentSaturation, currentLightness);
                this.currentColor = color;
                hexInput.value = color.toUpperCase();
                this.updateColorPreview();
            };
            
            hueSlider.addEventListener('mousedown', (e) => {
                isDraggingHue = true;
                updateHueFromEvent(e);
            });
            
            hueSlider.addEventListener('touchstart', (e) => {
                e.preventDefault();
                isDraggingHue = true;
                updateHueFromEvent(e.touches[0]);
            });
            
            // Global events
            document.addEventListener('mousemove', (e) => {
                if (isDraggingSaturation) {
                    updateSaturationFromEvent(e);
                } else if (isDraggingHue) {
                    updateHueFromEvent(e);
                }
            });
            
            document.addEventListener('mouseup', () => {
                isDraggingSaturation = false;
                isDraggingHue = false;
            });
            
            document.addEventListener('touchmove', (e) => {
                if (isDraggingSaturation || isDraggingHue) {
                    e.preventDefault();
                    const touch = e.touches[0];
                    if (isDraggingSaturation) {
                        updateSaturationFromEvent(touch);
                    } else if (isDraggingHue) {
                        updateHueFromEvent(touch);
                    }
                }
            });
            
            document.addEventListener('touchend', () => {
                isDraggingSaturation = false;
                isDraggingHue = false;
            });
            
            // Hex input
            hexInput.addEventListener('input', (e) => {
                let value = e.target.value;
                if (!value.startsWith('#')) {
                    value = '#' + value;
                }
                if (/^#[0-9A-Fa-f]{6}$/.test(value)) {
                    this.currentColor = value;
                    const hsl = this.hexToHSL(value);
                    currentHue = hsl.h;
                    currentSaturation = hsl.s;
                    currentLightness = hsl.l;
                    
                    hueThumb.style.left = `${(currentHue / 360) * 100}%`;
                    saturationPicker.style.background = `linear-gradient(to right, white, hsl(${currentHue}, 100%, 50%))`;
                    
                    const x = currentSaturation / 100;
                    const y = 1 - (currentLightness / 100);
                    selectorDot.style.left = `${x * 100}%`;
                    selectorDot.style.top = `${y * 100}%`;
                    
                    this.updateColorPreview();
                }
            });
            
            initFromCurrentColor();
        },

        /**
         * Update saturation picker from hex color
         */
        updateSaturationPickerFromHex(hex, saturationPicker, selectorDot, hueSlider, hueThumb) {
            const hsl = this.hexToHSL(hex);
            
            hueThumb.style.left = `${(hsl.h / 360) * 100}%`;
            saturationPicker.style.background = `linear-gradient(to right, white, hsl(${hsl.h}, 100%, 50%))`;
            
            const x = hsl.s / 100;
            const y = 1 - (hsl.l / 100);
            selectorDot.style.left = `${x * 100}%`;
            selectorDot.style.top = `${y * 100}%`;
        },

        /**
         * Update color swatch selection state
         */
        updateColorSwatchSelection() {
            if (!this.modal) return;
            const colorPanel = this.modal.querySelector('.learnpad-wb-color-panel');
            if (!colorPanel) return;
            
            const swatches = colorPanel.querySelectorAll('.learnpad-wb-color-swatch');
            const currentLower = this.currentColor.toLowerCase();
            
            swatches.forEach(swatch => {
                const swatchColor = swatch.dataset.color.toLowerCase();
                const isSelected = swatchColor === currentLower;
                
                if (isSelected) {
                    swatch.style.outline = '2px solid #FF3B8D';
                    swatch.style.boxShadow = '0 0 0 2px #FFD1E5 inset';
                } else {
                    swatch.style.outline = 'none';
                    swatch.style.boxShadow = 'none';
                }
            });
        },

        /**
         * Update color preview box
         */
        updateColorPreview() {
            if (!this.modal) return;
            const colorPanel = this.modal.querySelector('.learnpad-wb-color-panel');
            if (!colorPanel) return;
            
            const previewBox = colorPanel.querySelector('.learnpad-wb-color-preview-box');
            if (previewBox) {
                previewBox.style.background = this.currentColor;
                previewBox.style.border = this.currentColor.toLowerCase() === '#ffffff' ? '1px solid #E6E7EB' : 'none';
            }
        },

        /**
         * Check if tool uses color picker
         */
        isColorableTool(tool) {
            return ['pen', 'highlight', 'circle', 'square'].includes(tool);
        },

        /**
         * Update color panel visibility
         */
        updateColorPanelVisibility() {
            if (!this.modal) return;
            const colorPanel = this.modal.querySelector('.learnpad-wb-color-panel');
            if (!colorPanel) return;
            
            const shouldShow = this.toolbarExpanded && this.isColorableTool(this.currentTool);
            colorPanel.style.display = shouldShow ? 'flex' : 'none';
            
            if (shouldShow) {
                this.updateColorSwatchSelection();
                this.updateColorPreview();
            }
        },

        /**
         * Convert hex to HSL
         */
        hexToHSL(hex) {
            let r = 0, g = 0, b = 0;
            if (hex.length === 7) {
                r = parseInt(hex.slice(1, 3), 16) / 255;
                g = parseInt(hex.slice(3, 5), 16) / 255;
                b = parseInt(hex.slice(5, 7), 16) / 255;
            }
            
            const max = Math.max(r, g, b);
            const min = Math.min(r, g, b);
            let h = 0, s = 0, l = (max + min) / 2;
            
            if (max !== min) {
                const d = max - min;
                s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
                
                switch (max) {
                    case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
                    case g: h = ((b - r) / d + 2) / 6; break;
                    case b: h = ((r - g) / d + 4) / 6; break;
                }
            }
            
            return { h: h * 360, s: s * 100, l: l * 100 };
        },

        /**
         * Convert HSL to hex
         */
        hslToHex(h, s, l) {
            s = s / 100;
            l = l / 100;
            
            const c = (1 - Math.abs(2 * l - 1)) * s;
            const x = c * (1 - Math.abs((h / 60) % 2 - 1));
            const m = l - c / 2;
            let r = 0, g = 0, b = 0;
            
            if (0 <= h && h < 60) {
                r = c; g = x; b = 0;
            } else if (60 <= h && h < 120) {
                r = x; g = c; b = 0;
            } else if (120 <= h && h < 180) {
                r = 0; g = c; b = x;
            } else if (180 <= h && h < 240) {
                r = 0; g = x; b = c;
            } else if (240 <= h && h < 300) {
                r = x; g = 0; b = c;
            } else if (300 <= h && h < 360) {
                r = c; g = 0; b = x;
            }
            
            r = Math.round((r + m) * 255);
            g = Math.round((g + m) * 255);
            b = Math.round((b + m) * 255);
            
            return '#' + [r, g, b].map(x => {
                const hex = x.toString(16);
                return hex.length === 1 ? '0' + hex : hex;
            }).join('');
        }
    };

    // Export to global scope
    window.LearnpadColorPickerMixin = LearnpadColorPickerMixin;

})(window);
