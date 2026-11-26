/**
 * LearnPad Toolbar UI Mixin
 * Extracted from whiteboard.js - Toolbar creation and state updates
 * 
 * Handles:
 * - Floating toolbar creation (expanded/collapsed views)
 * - Tool button creation (icons, tooltips)
 * - Button state updates (active/disabled)
 * - Expand/collapse toggle
 * - Undo/Redo button states
 */

(function(window) {
    'use strict';

    const C = window.LearnpadConstants;

    const LearnpadToolbarUIMixin = {
        /**
         * Create floating toolbar with all drawing tools
         * Supports expand/collapse states (2x2 grid vs full 4-column grid)
         */
        createFloatingToolbar() {
            const wrapper = document.createElement('div');
            wrapper.className = 'learnpad-wb-floating-toolbar-wrapper';
            
            // Toggle button with SVG icons
            const toggleBtn = document.createElement('button');
            toggleBtn.className = 'learnpad-wb-toolbar-toggle';
            toggleBtn.title = 'Toggle Toolbar';
            
            // Function to update toggle button icon
            const updateToggleIcon = (isExpanded) => {
                if (isExpanded) {
                    // Collapse icon (when open)
                    toggleBtn.innerHTML = `
                        <svg width="18" height="18" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                            <g clipPath="url(#clip0_3217_1734)">
                                <path d="M6.85714 9.14286V16H4.57143V11.4286H0V9.14286H6.85714ZM11.4286 0V4.57143H16V6.85714H9.14286V0H11.4286Z" fill="#5C5E70"/>
                            </g>
                            <defs>
                                <clipPath id="clip0_3217_1734">
                                    <rect width="12" height="12" fill="white" transform="translate(2 2)"/>
                                </clipPath>
                            </defs>
                        </svg>
                    `;
                } else {
                    // Expand icon (when closed)
                    toggleBtn.innerHTML = `
                        <svg width="18" height="18" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
                            <path d="M5.81445 10.7568V14.1855H9.24316V16.0996H3.90039V10.7568H5.81445ZM16.0996 3.90039V9.24316H14.1855V5.81445H10.7568V3.90039H16.0996Z" fill="#5C5E70" stroke="#5C5E70" strokeWidth="0.2"/>
                        </svg>
                    `;
                }
            };
            
            // Set initial icon
            updateToggleIcon(this.toolbarExpanded);
            
            toggleBtn.addEventListener('click', () => {
                this.toolbarExpanded = !this.toolbarExpanded;
                updateToggleIcon(this.toolbarExpanded);
                
                // Toggle both classes properly
                if (this.toolbarExpanded) {
                    panel.classList.remove('collapsed');
                    panel.classList.add('expanded');
                } else {
                    panel.classList.remove('expanded');
                    panel.classList.add('collapsed');
                }
                
                this.updateColorPanelVisibility();
            });
            
            wrapper.appendChild(toggleBtn);
            
            // Color picker panel (shows when pen/highlight/circle/square is active and toolbar is expanded)
            const colorPanel = this.createColorPickerPanel();
            wrapper.appendChild(colorPanel);
            
            // Toolbar panel
            const panel = document.createElement('div');
            panel.className = 'learnpad-wb-floating-toolbar';
            if (!this.toolbarExpanded) {
                panel.classList.add('collapsed');
            } else {
                panel.classList.add('expanded');
            }
            
            // Collapsed view (2x2 grid)
            const collapsedView = document.createElement('div');
            collapsedView.className = 'learnpad-wb-toolbar-collapsed';
            
            // Collapsed view buttons (separate instances)
            const undoBtnCollapsed = this.createToolbarIconBtn('./learnpad/images/assets-undo.svg', this.labels.undo, () => this.undo());
            undoBtnCollapsed.dataset.action = 'undo';
            const redoBtnCollapsed = this.createToolbarIconBtn('./learnpad/images/assets-redo.svg', this.labels.redo, () => this.redo());
            redoBtnCollapsed.dataset.action = 'redo';
            const penBtnCollapsed = this.createToolbarIconBtn('./learnpad/images/assets-pen.svg', this.labels.pen, () => {
                this.currentTool = this.currentTool === 'pen' ? null : 'pen';
                this.updateToolButtons();
            }, 'pen');
            const saveAsBtnCollapsed = this.createToolbarIconBtn('./learnpad/images/assets-save-as.svg', this.labels.saveAs, () => {
                // Save As always opens modal (create new file)
                window.learnpadExport?.openSaveModal('saveAs');
            });
            saveAsBtnCollapsed.querySelector('img').style.width = '30px';
            saveAsBtnCollapsed.querySelector('img').style.height = '30px';
            
            collapsedView.appendChild(undoBtnCollapsed);
            collapsedView.appendChild(redoBtnCollapsed);
            collapsedView.appendChild(this.createToolbarSeparator());
            collapsedView.appendChild(penBtnCollapsed);
            collapsedView.appendChild(saveAsBtnCollapsed);
            
            // Expanded view (4 column grid with all tools)
            const expandedView = document.createElement('div');
            expandedView.className = 'learnpad-wb-toolbar-expanded';
            
            // Expanded view buttons (separate instances)
            const undoBtn = this.createToolbarIconBtn('./learnpad/images/assets-undo.svg', this.labels.undo, () => this.undo());
            undoBtn.dataset.action = 'undo';
            const redoBtn = this.createToolbarIconBtn('./learnpad/images/assets-redo.svg', this.labels.redo, () => this.redo());
            redoBtn.dataset.action = 'redo';
            const eraseBtn = this.createToolbarIconBtn('./learnpad/images/assets-eraser.svg', this.labels.eraser, () => {
                this.currentTool = this.currentTool === 'eraser' ? null : 'eraser';
                this.updateToolButtons();
            }, 'eraser');
            const clearBtn = this.createToolbarIconBtn('./learnpad/images/assets-clear-all.svg', this.labels.clear, async () => await this.clearCanvas());

            const penBtn = this.createToolbarIconBtn('./learnpad/images/assets-pen.svg', this.labels.pen, () => {
                this.currentTool = this.currentTool === 'pen' ? null : 'pen';
                this.updateToolButtons();
            }, 'pen');
            const highlightBtn = this.createToolbarIconBtn('./learnpad/images/high-light.svg', this.labels.highlight, () => {
                this.currentTool = this.currentTool === 'highlight' ? null : 'highlight';
                this.updateToolButtons();
            }, 'highlight');
            const circleBtn = this.createToolbarIconBtn('./learnpad/images/assets-circle.svg', this.labels.circle, () => {
                this.currentTool = this.currentTool === 'circle' ? null : 'circle';
                this.updateToolButtons();
            }, 'circle');
            const squareBtn = this.createToolbarIconBtn('./learnpad/images/assets-square.svg', this.labels.square, () => {
                this.currentTool = this.currentTool === 'square' ? null : 'square';
                this.updateToolButtons();
            }, 'square');

            const textBtn = this.createToolbarIconBtn('./learnpad/images/assets-text-whiteboard.svg', this.labels.text, () => {
                // Deselect any selected text before creating new one
                if (this.selectedTextIndex !== null) {
                    this.deselectText();
                }
                // Set tool to 'text' to enable text click detection
                this.currentTool = 'text';
                this.updateToolButtons();
                // Create text shape at center
                this.createTextShape();
            }, 'text');
            const linkBtn = this.createToolbarIconBtn('./learnpad/images/assets-link-whiteboard.svg', this.labels.link, () => {
                // Deselect any selected text/link before creating new one
                if (this.selectedTextIndex !== null) {
                    this.deselectText();
                }
                // Set tool to 'link' to enable link click detection
                this.currentTool = 'link';
                this.updateToolButtons();
                // Create link shape at center and show modal immediately
                this.createLinkShape();
            }, 'link');
            const videoBtn = this.createToolbarIconBtn('./learnpad/images/assets-video-whiteboard.svg', this.labels.video, () => {
                this.currentTool = 'video';
                this.updateToolButtons();
                // Create video shape at center and show modal immediately
                this.createVideoShape();
            }, 'video');

            const saveBtn = this.createToolbarIconBtn('./learnpad/images/assets-export-whiteboard.svg', this.labels.save, async () => {
                // Smart Save following aksorn-tool FloatingToolbar.tsx logic
                const fileIO = window.LearnpadFileIO;
                if (!fileIO) return;
                
                // Get last export provider from localStorage
                const lastProvider = fileIO.getLastExportProvider();
                
                // Check if modal needed
                const needsModal = 
                    !lastProvider || 
                    lastProvider === 'null' ||
                    (lastProvider === 'gdrive' && !window.LearnpadOAuth?.google?.isLoggedIn()) ||
                    (lastProvider === 'onedrive' && !window.LearnpadOAuth?.onedrive?.isLoggedIn());
                
                if (needsModal) {
                    window.learnpadExport?.openSaveModal('saveAs');
                    return;
                }
                
                // Quick save to last location
                try {
                    const fileName = fileIO.getLastFileName() || this.generateDefaultFileName();
                    
                    if (lastProvider === 'local') {
                        await fileIO.exportToLocal(fileName);
                    } else if (lastProvider === 'gdrive') {
                        await fileIO.exportToGoogleDrive(fileName);
                    } else if (lastProvider === 'onedrive') {
                        await fileIO.exportToOneDrive(fileName);
                    }
                } catch (err) {
                    console.error('[LearnPad Whiteboard] Quick save failed:', err);
                    window.learnpadExport?.openSaveModal('saveAs');
                }
            });
            const saveAsBtn = this.createToolbarIconBtn('./learnpad/images/assets-save-as.svg', this.labels.saveAs, () => {
                // Save As always opens modal (create new file)
                window.learnpadExport?.openSaveModal('saveAs');
            });
            saveAsBtn.querySelector('img').style.width = '30px';
            saveAsBtn.querySelector('img').style.height = '30px';
            
            // Row 1: Undo, Redo, Eraser, Clear
            expandedView.appendChild(undoBtn);
            expandedView.appendChild(redoBtn);
            expandedView.appendChild(eraseBtn);
            expandedView.appendChild(clearBtn);
            
            // Separator
            expandedView.appendChild(this.createToolbarSeparator());
            
            // Row 2: Pen, Highlight, Circle, Square
            expandedView.appendChild(penBtn);
            expandedView.appendChild(highlightBtn);
            expandedView.appendChild(circleBtn);
            expandedView.appendChild(squareBtn);
            expandedView.appendChild(this.createToolbarSeparator());
            
            // Row 3: Text, Image, Link, Video
            expandedView.appendChild(textBtn);
            
            const imageUploadBtn = this.createImageUploadBtnForToolbar();
            expandedView.appendChild(imageUploadBtn);
            
            expandedView.appendChild(linkBtn);
            expandedView.appendChild(videoBtn);
            
            // Separator
            expandedView.appendChild(this.createToolbarSeparator());
            
            // Row 4: Save, Save as
            expandedView.appendChild(saveBtn);
            expandedView.appendChild(saveAsBtn);
            
            // Separator
            expandedView.appendChild(this.createToolbarSeparator());
            
            // Stroke selector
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
            
            expandedView.appendChild(strokeRow);
            
            // Opacity controls
            const opacityRow = document.createElement('div');
            opacityRow.className = 'learnpad-wb-toolbar-row-full';
            opacityRow.style.padding = '8px 12px';
            opacityRow.style.display = 'flex';
            opacityRow.style.flexDirection = 'column';
            opacityRow.style.gap = '8px';
            
            // Opacity slider (styled like reference)
            const opacityLabel = document.createElement('div');
            opacityLabel.style.fontSize = '10px';
            opacityLabel.style.color = '#5C5E70';
            opacityLabel.style.margin = '6px 0 0';
            opacityLabel.style.padding = '0 4px';
            opacityLabel.style.fontWeight = '600';
            opacityLabel.style.userSelect = 'none';
            opacityLabel.textContent = this.labels.opacity;
            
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
            
            expandedView.appendChild(opacityRow);
            
            panel.appendChild(collapsedView);
            panel.appendChild(expandedView);
            wrapper.appendChild(panel);
            
            return wrapper;
        },

        /**
         * Create toolbar icon button
         */
        createToolbarIconBtn(iconSrc, title, onClick, toolId = null) {
            const btn = document.createElement('button');
            btn.className = 'learnpad-wb-toolbar-btn';
            btn.title = title;
            if (toolId) {
                btn.dataset.tool = toolId;
            }
            
            const img = document.createElement('img');
            img.src = iconSrc;
            img.alt = title;
            img.style.width = '20px';
            img.style.height = '20px';
            img.style.pointerEvents = 'none';
            img.onerror = () => {
                // Fallback to emoji if image fails
                btn.innerHTML = this.getToolEmoji(toolId || title);
            };
            
            btn.appendChild(img);
            btn.addEventListener('click', onClick);
            
            return btn;
        },

        /**
         * Get emoji fallback for tool
         */
        getToolEmoji(tool) {
            const emojiMap = {
                'pen': '✏️',
                'highlight': '🖍️',
                'eraser': '🧹',
                'circle': '⭕',
                'square': '⬜',
                'text': '📝',
                'Undo': '↶',
                'Redo': '↷',
                'Delete': '🗑️',
                'Export': '💾',
                'Save': '💾',
                'Save as': '📥'
            };
            return emojiMap[tool] || '•';
        },

        /**
         * Create image upload button for toolbar
         */
        createImageUploadBtnForToolbar() {
            const btn = document.createElement('button');
            btn.className = 'learnpad-wb-toolbar-btn';
            btn.title = this.labels.image || 'Upload Image (I)';
            btn.setAttribute('data-tool', 'image'); // Add data-tool for button highlighting
            
            const img = document.createElement('img');
            img.src = './learnpad/images/assets-image-whiteboard.svg';
            img.alt = 'Image';
            img.style.width = '20px';
            img.style.height = '20px';
            img.style.pointerEvents = 'none';
            img.onerror = () => {
                btn.innerHTML = '🖼️';
            };
            btn.appendChild(img);
            
            const input = document.createElement('input');
            input.type = 'file';
            input.accept = 'image/*';
            input.style.display = 'none';
            
            input.addEventListener('change', (e) => {
                const file = e.target.files[0];
                if (file) {
                    // Handle image upload
                    this.handleImageUpload(file);
                }
                input.value = '';
            });
            
            btn.addEventListener('click', () => {
                if (this.selectedTextIndex !== null || this.selectedImageIndex !== null) {
                    this.deselectText();
                }
                
                this.currentTool = 'cursor';
                this.updateToolButtons();
                // Open file picker
                input.click();
            });
            
            btn.appendChild(input);
            return btn;
        },

        /**
         * Create toolbar separator
         */
        createToolbarSeparator() {
            const sep = document.createElement('div');
            sep.className = 'learnpad-wb-toolbar-separator-full';
            sep.style.height = '1px';
            sep.style.background = '#eee';
            sep.style.margin = '6px 0';
            return sep;
        },

        /**
         * Update tool buttons active state
         */
        updateToolButtons() {
            if (!this.modal) return; // Check modal exists
            
            const buttons = this.modal.querySelectorAll('.learnpad-wb-toolbar-btn[data-tool]');
            buttons.forEach(btn => {
                if (btn.dataset.tool === this.currentTool) {
                    btn.classList.add('active');
                } else {
                    btn.classList.remove('active');
                }
            });
            this.updateColorPanelVisibility();
            
            // Update eraser cursor when eraser tool is active
            if (this.currentTool === 'eraser') {
                this.updateEraserCursor();
            } else {
                // Reset cursor for other tools
                if (this.canvas) {
                    this.canvas.style.cursor = '';
                }
            }
            
            // Deselect shape when changing to a different tool (not cursor, text, link, video, or image)
            if (this.selectedTextIndex !== null && 
                this.currentTool !== 'cursor' && 
                this.currentTool !== 'text' && 
                this.currentTool !== 'link' && 
                this.currentTool !== 'video' && 
                this.currentTool !== 'image') {
                this.deselectText();
            }
        },

        /**
         * Update undo/redo button states (disabled/enabled)
         */
        updateUndoRedoButtons() {
            if (!this.modal) return;
            
            // Update both collapsed and expanded buttons
            const undoButtons = this.modal.querySelectorAll('[data-action="undo"]');
            const redoButtons = this.modal.querySelectorAll('[data-action="redo"]');
            
            const canUndo = this.canUndo();
            const canRedo = this.canRedo();
            
            undoButtons.forEach(btn => {
                if (canUndo) {
                    btn.disabled = false;
                    btn.style.opacity = '1';
                    btn.style.cursor = 'pointer';
                } else {
                    btn.disabled = true;
                    btn.style.opacity = '0.3';
                    btn.style.cursor = 'not-allowed';
                }
            });
            
            redoButtons.forEach(btn => {
                if (canRedo) {
                    btn.disabled = false;
                    btn.style.opacity = '1';
                    btn.style.cursor = 'pointer';
                } else {
                    btn.disabled = true;
                    btn.style.opacity = '0.3';
                    btn.style.cursor = 'not-allowed';
                }
            });
        }
    };

    // Export mixin
    window.LearnpadToolbarUIMixin = LearnpadToolbarUIMixin;

})(window);
