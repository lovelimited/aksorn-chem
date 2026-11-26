/**
 * LearnPad Toolbar UI Module
 * 
 * Exports:
 * - createFloatingToolbar() - Build floating toolbar with all tools
 * - createToolbarIconBtn() - Create individual tool button
 * - createToolbarSeparator() - Create separator line
 * - updateToolButtons() - Update active tool state
 * - updateUndoRedoButtons() - Update undo/redo button states
 * - preloadIcons() - Preload SVG icons for rendering
 * - getToolEmoji() - Fallback emoji for missing icons
 * - Toolbar expand/collapse logic
 * 
 * Features:
 * - Floating toolbar (overlay on canvas)
 * - Collapsed view (2x2 grid)
 * - Expanded view (4 column grid)
 * - All 16 tools (undo, redo, pen, highlight, eraser, clear, circle, square, text, link, image, video, save, save-as)
 * - Touch and mouse support (iPad/Tablet compatible)
 * - Multi-language support
 * - SVG icons with emoji fallback
 */

(function(window) {
    'use strict';

    const C = window.LearnpadConstants;
    if (!C) {
        console.error('[LearnPad ToolbarUI] Constants not loaded!');
        return;
    }

    /**
     * Toolbar UI Mixin
     * Use: Object.assign(whiteboardManager, LearnpadToolbarUIMixin)
     */
    const LearnpadToolbarUIMixin = {
        
        /**
         * Preload SVG icons for rendering
         */
        preloadIcons() {
            const icons = [
                { key: 'link', path: 'learnpad/images/assets-link-whiteboard.svg' }
                // Add more icons here as needed (video, image, etc.)
            ];
            
            icons.forEach(({ key, path }) => {
                const img = new Image();
                img.src = path;
                img.onload = () => {
                    // Icon loaded successfully
                };
                img.onerror = () => {
                    console.error(`[LearnPad Whiteboard] Failed to load icon: ${key} from ${path}`);
                };
                this.iconImages[key] = img;
            });
        },

        /**
         * Create floating toolbar with all tools
         * @returns {HTMLElement} Toolbar wrapper element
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
            const collapsedView = this.createCollapsedToolbar();
            
            // Expanded view (4 column grid with all tools)
            const expandedView = this.createExpandedToolbar();
            
            panel.appendChild(collapsedView);
            panel.appendChild(expandedView);
            wrapper.appendChild(panel);
            
            return wrapper;
        },

        /**
         * Create collapsed toolbar view (2x2 grid)
         * @returns {HTMLElement} Collapsed view element
         */
        createCollapsedToolbar() {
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
            
            return collapsedView;
        },

        /**
         * Create expanded toolbar view (4 column grid)
         * @returns {HTMLElement} Expanded view element
         */
        createExpandedToolbar() {
            const expandedView = document.createElement('div');
            expandedView.className = 'learnpad-wb-toolbar-expanded';
            
            // Row 1: Undo, Redo, Eraser, Clear
            const undoBtn = this.createToolbarIconBtn('./learnpad/images/assets-undo.svg', this.labels.undo, () => this.undo());
            undoBtn.dataset.action = 'undo';
            
            const redoBtn = this.createToolbarIconBtn('./learnpad/images/assets-redo.svg', this.labels.redo, () => this.redo());
            redoBtn.dataset.action = 'redo';
            
            const eraseBtn = this.createToolbarIconBtn('./learnpad/images/assets-eraser.svg', this.labels.eraser, () => {
                this.currentTool = this.currentTool === 'eraser' ? null : 'eraser';
                this.updateToolButtons();
            }, 'eraser');
            
            const clearBtn = this.createToolbarIconBtn('./learnpad/images/assets-clear-all.svg', this.labels.clear, async () => await this.clearCanvas());

            expandedView.appendChild(undoBtn);
            expandedView.appendChild(redoBtn);
            expandedView.appendChild(eraseBtn);
            expandedView.appendChild(clearBtn);
            expandedView.appendChild(this.createToolbarSeparator());
            
            // Row 2: Pen, Highlight, Circle, Square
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

            expandedView.appendChild(penBtn);
            expandedView.appendChild(highlightBtn);
            expandedView.appendChild(circleBtn);
            expandedView.appendChild(squareBtn);
            expandedView.appendChild(this.createToolbarSeparator());
            
            // Row 3: Text, Image, Link, Video
            const textBtn = this.createToolbarIconBtn('./learnpad/images/assets-text-whiteboard.svg', this.labels.text, () => {
                // Deselect any selected text before creating new one
                if (this.selectedTextIndex !== null) {
                    this.deselectText();
                }
                this.currentTool = 'text';
                this.updateToolButtons();
                this.createTextShape();
            }, 'text');
            
            const imageUploadBtn = this.createImageUploadBtnForToolbar();
            
            const linkBtn = this.createToolbarIconBtn('./learnpad/images/assets-link-whiteboard.svg', this.labels.link, () => {
                if (this.selectedTextIndex !== null) {
                    this.deselectText();
                }
                this.currentTool = 'link';
                this.updateToolButtons();
                this.createLinkShape();
            }, 'link');
            
            const videoBtn = this.createToolbarIconBtn('./learnpad/images/assets-video-whiteboard.svg', this.labels.video, () => {
                this.currentTool = 'video';
                this.updateToolButtons();
                this.createVideoShape();
            }, 'video');

            expandedView.appendChild(textBtn);
            expandedView.appendChild(imageUploadBtn);
            expandedView.appendChild(linkBtn);
            expandedView.appendChild(videoBtn);
            expandedView.appendChild(this.createToolbarSeparator());
            
            // Row 4: Save, Save as
            const saveBtn = this.createToolbarIconBtn('./learnpad/images/assets-export-whiteboard.svg', this.labels.save, async () => {
                console.log('[LearnPad Whiteboard] Save button clicked');
                const fileIO = window.LearnpadFileIO;
                if (!fileIO) {
                    console.error('[LearnPad Whiteboard] FileIO not available');
                    return;
                }
                
                const lastProvider = fileIO.getLastExportProvider();
                const needsModal = 
                    !lastProvider || 
                    lastProvider === 'null' ||
                    (lastProvider === 'gdrive' && !window.LearnpadOAuth?.google?.isLoggedIn()) ||
                    (lastProvider === 'onedrive' && !window.LearnpadOAuth?.onedrive?.isLoggedIn());
                
                if (needsModal) {
                    console.log('[LearnPad Whiteboard] Opening Save modal');
                    window.learnpadExport?.openSaveModal('saveAs');
                    return;
                }
                
                // Quick save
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
                console.log('[LearnPad Whiteboard] Save As button clicked');
                window.learnpadExport?.openSaveModal('saveAs');
            });
            saveAsBtn.querySelector('img').style.width = '30px';
            saveAsBtn.querySelector('img').style.height = '30px';
            
            expandedView.appendChild(saveBtn);
            expandedView.appendChild(saveAsBtn);
            expandedView.appendChild(this.createToolbarSeparator());
            
            // Stroke selector
            const strokeRow = this.createStrokeSelector();
            expandedView.appendChild(strokeRow);
            
            // Opacity slider
            const opacityRow = this.createOpacitySlider();
            expandedView.appendChild(opacityRow);
            
            return expandedView;
        },

        /**
         * Create toolbar icon button
         * @param {string} iconSrc - Icon image path
         * @param {string} title - Button title/tooltip
         * @param {Function} onClick - Click handler
         * @param {string} toolId - Tool identifier (optional)
         * @returns {HTMLElement} Button element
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
         * @param {string} tool - Tool name or ID
         * @returns {string} Emoji character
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
         * @returns {HTMLElement} Button element with hidden file input
         */
        createImageUploadBtnForToolbar() {
            const btn = document.createElement('button');
            btn.className = 'learnpad-wb-toolbar-btn';
            btn.title = this.labels.image || 'Upload Image (I)';
            btn.setAttribute('data-tool', 'image');
            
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
                input.click();
            });
            
            btn.appendChild(input);
            return btn;
        },

        /**
         * Create toolbar separator
         * @returns {HTMLElement} Separator element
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
            if (!this.modal) return; // CRITICAL: Check modal exists
            
            const buttons = this.modal.querySelectorAll('.learnpad-wb-toolbar-btn[data-tool]');
            buttons.forEach(btn => {
                if (btn.dataset.tool === this.currentTool) {
                    btn.classList.add('active');
                } else {
                    btn.classList.remove('active');
                }
            });
            
            this.updateColorPanelVisibility();
            
            // CRITICAL: Update eraser cursor when eraser tool is active
            if (this.currentTool === 'eraser') {
                this.updateEraserCursor();
            } else {
                // Reset cursor for other tools
                if (this.canvas) {
                    this.canvas.style.cursor = '';
                }
            }
            
            // CRITICAL: Deselect shape when changing to a different tool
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
         * Update undo/redo button states
         */
        updateUndoRedoButtons() {
            if (!this.modal) return;
            
            const undoButtons = this.modal.querySelectorAll('button[data-action="undo"]');
            const redoButtons = this.modal.querySelectorAll('button[data-action="redo"]');
            
            const canUndoNow = this.canUndo();
            const canRedoNow = this.canRedo();
            
            undoButtons.forEach(btn => {
                btn.disabled = !canUndoNow;
                btn.style.opacity = canUndoNow ? '1' : '0.5';
                btn.style.cursor = canUndoNow ? 'pointer' : 'not-allowed';
            });
            
            redoButtons.forEach(btn => {
                btn.disabled = !canRedoNow;
                btn.style.opacity = canRedoNow ? '1' : '0.5';
                btn.style.cursor = canRedoNow ? 'pointer' : 'not-allowed';
            });
        },

        /**
         * Update eraser cursor to show circle with current stroke size
         * CRITICAL: Creates custom cursor as canvas circle matching eraser size
         */
        updateEraserCursor() {
            if (!this.canvas) return;
            
            // Create temporary canvas for cursor
            const cursorSize = Math.max(16, Math.min(this.lineWidth, 64));
            const canvas = document.createElement('canvas');
            canvas.width = cursorSize;
            canvas.height = cursorSize;
            const ctx = canvas.getContext('2d');
            
            // Draw circle outline (black)
            ctx.beginPath();
            ctx.arc(cursorSize / 2, cursorSize / 2, (cursorSize / 2) - 2, 0, Math.PI * 2);
            ctx.strokeStyle = '#000000';
            ctx.lineWidth = 2;
            ctx.stroke();
            
            // Convert to data URL and set as cursor
            const dataURL = canvas.toDataURL('image/png');
            const hotspot = Math.floor(cursorSize / 2);
            this.canvas.style.cursor = `url('${dataURL}') ${hotspot} ${hotspot}, crosshair`;
        }
    };

    // Export to global scope
    window.LearnpadToolbarUIMixin = LearnpadToolbarUIMixin;

})(window);
