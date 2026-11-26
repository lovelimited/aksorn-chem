/**
 * LearnPad Video Utilities
 * Extracted from whiteboard.js - Phase 12
 * 
 * Video creation, editing, embed URL conversion, and iframe rendering
 * Matches aksorn-tool/frontend/aksorn-render-web useTextEditing.tsx + RenderVideo.tsx
 */

(function(window) {
    'use strict';

    window.LearnpadVideoUtils = {
        /**
         * Create video shape at center of canvas with placeholder
         * Called when user clicks Video toolbar button
         * Matches useTextEditing.tsx -> addVideoShape() behavior
         */
        createVideoShape() {
            if (!this.activeBoard) return;
            
            const boardId = this.activeBoard.boardId;
            const board = this.storage.getBoardById(boardId);
            if (!board) return;
            
            const currentPage = board.pages[board.currentPageId];
            if (!currentPage) return;
            
            // Create new video shape at center (50%, 50%) with placeholder
            // Match text/link behavior: small initial size based on placeholder text
            const placeholderText = this.labels?.pasteVideoLink || 'Paste the youtube link, then enter';
            
            const newShape = {
                tool: 'video',
                displayName: placeholderText,  // Placeholder text (orange)
                src: '',  // Empty - indicates this is placeholder
                x: 50,  // Center (percentage)
                y: 50,  // Center (percentage)
                // NO width/height - let rendering calculate from fontSize & text length
                // This matches text/link behavior (compact initial size)
                fontSize: 24,  // Match text/link default font size
                fill: '#d9480f',  // Orange color (video theme)
                keyOfPage: board.currentPageId,
                local: false,
                rotation: 0  // Default rotation
            };

            // Add shape to array
            currentPage.shapes.push(newShape);
            
            // Clear redo history when adding new shape
            this.setHistoryWhiteboard(boardId, board.currentPageId, []);
            
            // Save to localStorage (CRITICAL)
            this.storage.saveToLocalStorage();

            // Redraw canvas to show new video placeholder
            this.redrawCanvas();
            
            // Update undo/redo buttons
            this.updateUndoRedoButtons();
            
            // Reset tool to cursor after creating video
            this.currentTool = 'cursor';
            this.updateToolButtons();
            
            // Clear lastDrawTime to allow immediate click on video
            this.lastDrawTime = 0;

            // NOTE: Do NOT open modal immediately (matching Link behavior)
            // User should double-click on placeholder to open modal
            // This allows them to see the placeholder first
        },

        /**
         * Convert YouTube/Vimeo URL to embed URL
         * @param {string} url - Original URL
         * @returns {string} Embed URL or original if not recognized
         */
        convertToEmbedUrl(url) {
            // YouTube patterns
            // https://www.youtube.com/watch?v=VIDEO_ID
            // https://youtu.be/VIDEO_ID
            // https://www.youtube.com/live/VIDEO_ID (YouTube Live)
            // https://www.youtube.com/embed/VIDEO_ID (already embed)
            const youtubeRegex = /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?|live)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/;
            const youtubeMatch = url.match(youtubeRegex);
            if (youtubeMatch && youtubeMatch[1]) {
                // Add parameters to remove border and branding
                return `https://www.youtube.com/embed/${youtubeMatch[1]}?modestbranding=1&rel=0&border=0`;
            }
            
            // Vimeo patterns
            // https://vimeo.com/VIDEO_ID
            // https://player.vimeo.com/video/VIDEO_ID (already embed)
            const vimeoRegex = /vimeo\.com\/(?:video\/)?(\d+)/;
            const vimeoMatch = url.match(vimeoRegex);
            if (vimeoMatch && vimeoMatch[1]) {
                return `https://player.vimeo.com/video/${vimeoMatch[1]}`;
            }
            
            // Return original if already embed URL or unrecognized
            return url;
        },

        /**
         * Validate video URL (YouTube or Vimeo only)
         * @param {string} url - URL to validate
         * @returns {boolean} True if valid video URL
         */
        validateVideoUrl(url) {
            if (!url) return false;
            
            // YouTube patterns (including /live/ for YouTube Live streams)
            const youtubeRegex = /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?|live)\/|.*[?&]v=)|youtu\.be\/)/;
            if (youtubeRegex.test(url)) return true;
            
            // Vimeo patterns
            const vimeoRegex = /vimeo\.com\/(?:video\/)?\d+/;
            if (vimeoRegex.test(url)) return true;
            
            return false;
        },

        /**
         * Open modal for editing video details
         * Called when creating new video or double-clicking existing video
         * Matches VideoOverlay.tsx modal behavior
         * @param {number} shapeIndex - Index of video shape in shapes array
         */
        openVideoModal(shapeIndex) {
            if (!this.activeBoard) return;
            
            const boardId = this.activeBoard.boardId;
            const board = this.storage.getBoardById(boardId);
            if (!board) return;
            
            const currentPage = board.pages[board.currentPageId];
            if (!currentPage) return;
            
            const shape = currentPage.shapes[shapeIndex];
            if (!shape || shape.tool !== 'video') return;
            
            // Check if shape has src (already has video URL)
            const isPlaceholder = !shape.src;
            const currentDisplayName = isPlaceholder ? '' : (shape.displayName || '');
            const currentSrc = isPlaceholder ? '' : (shape.src || '');

            // Create modal overlay
            const modalOverlay = document.createElement('div');
            modalOverlay.className = 'learnpad-video-modal-overlay';
            modalOverlay.style.cssText = `
                position: fixed;
                top: 0;
                left: 0;
                width: 100%;
                height: 100%;
                background: rgba(0, 0, 0, 0.5);
                display: flex;
                align-items: center;
                justify-content: center;
                z-index: 1000000;
            `;
            
            // Create modal container
            const modalContainer = document.createElement('div');
            modalContainer.className = 'learnpad-video-modal';
            modalContainer.style.cssText = `
                background: white;
                border-radius: 12px;
                padding: 24px;
                width: 480px;
                max-width: 90%;
                box-shadow: 0 4px 20px rgba(0, 0, 0, 0.15);
            `;
            
            // Title
            const title = document.createElement('h3');
            title.textContent = this.labels.pasteVideoLink || 'Paste Video Link';
            title.style.cssText = `
                margin: 0 0 20px 0;
                font-size: 18px;
                font-weight: 600;
                color: #2E2F38;
            `;
            modalContainer.appendChild(title);
            
            // URL field (ONLY field - no display name)
            const urlGroup = document.createElement('div');
            urlGroup.style.marginBottom = '20px';
            
            const urlLabel = document.createElement('label');
            urlLabel.textContent = this.labels.videoUrl;
            urlLabel.style.cssText = `
                display: block;
                margin-bottom: 6px;
                font-size: 14px;
                font-weight: 500;
                color: #374151;
            `;
            urlGroup.appendChild(urlLabel);
            
            const urlInput = document.createElement('input');
            urlInput.type = 'text';
            urlInput.placeholder = this.labels.videoUrlPlaceholder;
            urlInput.value = currentSrc;
            urlInput.style.cssText = `
                width: 100%;
                padding: 8px 12px;
                border: 1px solid #d1d5db;
                border-radius: 6px;
                font-size: 14px;
                outline: none;
                box-sizing: border-box;
            `;
            urlGroup.appendChild(urlInput);
            
            const urlError = document.createElement('div');
            urlError.style.cssText = `
                color: #ef4444;
                font-size: 12px;
                margin-top: 4px;
                display: none;
            `;
            urlGroup.appendChild(urlError);
            modalContainer.appendChild(urlGroup);
            
            // Buttons
            const buttonGroup = document.createElement('div');
            buttonGroup.style.cssText = `
                display: flex;
                justify-content: flex-end;
                gap: 12px;
                margin-top: 24px;
            `;
            
            // Cancel button
            const cancelBtn = document.createElement('button');
            cancelBtn.textContent = this.labels.cancel;
            cancelBtn.style.cssText = `
                padding: 8px 16px;
                border: 1px solid #d1d5db;
                border-radius: 6px;
                background: white;
                color: #374151;
                font-size: 14px;
                cursor: pointer;
                font-weight: 500;
            `;
            cancelBtn.addEventListener('click', () => {
                // Close modal
                modalOverlay.remove();
                
                // Restore selection state (same as Link behavior)
                // Show context menu + resize handles + rotation handle
                // Do NOT remove shape - placeholder should remain visible
                this.selectText(shapeIndex);
            });
            buttonGroup.appendChild(cancelBtn);
            
            // Save button
            const saveBtn = document.createElement('button');
            saveBtn.textContent = this.labels.save;
            saveBtn.disabled = true;
            saveBtn.style.cssText = `
                padding: 8px 16px;
                border: none;
                border-radius: 6px;
                background: #C7C8D1;
                color: white;
                font-size: 14px;
                cursor: not-allowed;
                font-weight: 500;
            `;
            buttonGroup.appendChild(saveBtn);
            modalContainer.appendChild(buttonGroup);
            
            // Validation and save logic
            const updateSaveButton = () => {
                const urlValid = this.validateVideoUrl(urlInput.value.trim());
                
                if (urlValid) {
                    saveBtn.disabled = false;
                    saveBtn.style.background = '#ED1C24';
                    saveBtn.style.cursor = 'pointer';
                } else {
                    saveBtn.disabled = true;
                    saveBtn.style.background = '#C7C8D1';
                    saveBtn.style.cursor = 'not-allowed';
                }
            };
            
            // Input validation handlers
            urlInput.addEventListener('input', () => {
                urlError.style.display = 'none';
                urlInput.style.border = '1px solid #d1d5db';
                updateSaveButton();
            });
            
            urlInput.addEventListener('blur', () => {
                const url = urlInput.value.trim();
                if (!url) {
                    urlError.textContent = this.labels.errorVideoUrlRequired;
                    urlError.style.display = 'block';
                    urlInput.style.border = '1px solid #ef4444';
                } else if (!this.validateVideoUrl(url)) {
                    urlError.textContent = this.labels.errorVideoUrlInvalid;
                    urlError.style.display = 'block';
                    urlInput.style.border = '1px solid #ef4444';
                }
            });
            
            // Save button click
            saveBtn.addEventListener('click', () => {
                const url = urlInput.value.trim();
                
                // Validate URL only
                if (!this.validateVideoUrl(url)) {
                    urlError.textContent = this.labels.errorVideoUrlInvalid;
                    urlError.style.display = 'block';
                    urlInput.style.border = '1px solid #ef4444';
                    return;
                }
                
                // Convert to embed URL
                const embedUrl = this.convertToEmbedUrl(url);
                
                // Use URL as display name (simple approach)
                const displayName = 'Video';
                
                // Calculate video box dimensions (16:9) when src is set
                // CRITICAL: Must calculate in PIXELS first, then convert to percentages
                // to avoid aspect ratio distortion when canvas width ≠ height
                const canvasWidth = this.canvas.width;
                const canvasHeight = this.canvas.height;
                
                // Start with 40% width
                let widthPercent = 40;
                let widthPixels = (widthPercent / 100) * canvasWidth;
                
                // Calculate height from width using 16:9 ratio
                let heightPixels = widthPixels * (9 / 16);
                
                // CRITICAL: Check if height exceeds canvas height
                // If canvas is very wide (low height), video might be too tall
                const maxHeightPixels = canvasHeight * 0.8; // Max 80% of canvas height
                
                if (heightPixels > maxHeightPixels) {
                    // Recalculate from height constraint
                    heightPixels = maxHeightPixels;
                    widthPixels = heightPixels / (9 / 16); // width = height * (16/9)
                    widthPercent = (widthPixels / canvasWidth) * 100;
                }
                
                // Convert to percentages
                const heightPercent = (heightPixels / canvasHeight) * 100;
                
                // Update shape with video data and box dimensions
                shape.displayName = displayName;
                shape.src = embedUrl;
                shape.width = widthPercent;   // 40%
                shape.height = heightPercent; // ~28% (depends on canvas aspect ratio)
                
                // CRITICAL: Deselect first to clear old handles and context menu
                this.deselectText();
                
                // Save to localStorage
                this.storage.saveToLocalStorage();
                
                // Redraw canvas to update video box dimensions
                this.redrawCanvas();
                
                // Close modal
                modalOverlay.remove();
                
                // CRITICAL: Select BEFORE rendering iframe
                // This ensures handles are created at correct position first
                requestAnimationFrame(() => {
                    requestAnimationFrame(() => {
                        // Select video to show resize handles and context menu at new size
                        this.selectText(shapeIndex);
                        
                        // THEN render iframe overlay (after handles are positioned)
                        this.renderVideoIframe();
                    });
                });
            });
            
            // Keyboard shortcuts
            const handleKeyDown = (e) => {
                if (e.key === 'Escape') {
                    cancelBtn.click();
                } else if (e.key === 'Enter' && !saveBtn.disabled) {
                    saveBtn.click();
                }
            };
            urlInput.addEventListener('keydown', handleKeyDown);
            
            // Assemble modal
            modalOverlay.appendChild(modalContainer);
            document.body.appendChild(modalOverlay);
            
            // Focus URL input (with setTimeout for iOS/iPad compatibility)
            setTimeout(() => urlInput.focus(), 10);
            
            // Initial validation
            updateSaveButton();
        },

        /**
         * Render all video iframes as DOM overlays
         * Called after redrawCanvas() to update iframe positions
         * Matches RenderVideo.tsx liveBounds pattern
         */
        renderVideoIframe() {
            if (!this.videoOverlayContainer || !this.activeBoard || !this.canvas) return;
            
            const board = this.storage.getBoardById(this.activeBoard.boardId);
            if (!board) return;
            
            const currentPage = board.pages[board.currentPageId];
            if (!currentPage) return;
            
            const canvasWidth = this.canvas.width;
            const canvasHeight = this.canvas.height;
            const canvasRect = this.canvas.getBoundingClientRect();
            const scaleX = canvasRect.width / canvasWidth;
            const scaleY = canvasRect.height / canvasHeight;
            
            // Get all video shapes
            const videoShapes = currentPage.shapes.filter(s => s && s.tool === 'video' && s.src);
            
            // Track which wrappers to keep (for smooth resize/rotate without flicker)
            const existingWrappers = Array.from(this.videoOverlayContainer.querySelectorAll('.learnpad-video-iframe-wrapper'));
            const wrappersToKeep = new Set();
            
            // Update or create iframe for each video
            videoShapes.forEach((shape, index) => {
                // Convert percentage to canvas pixels
                const centerX = (shape.x / 100) * canvasWidth;
                const centerY = (shape.y / 100) * canvasHeight;
                const shapeWidth = (shape.width / 100) * canvasWidth;
                // Use stored height (respects manual resize from edge handles)
                const shapeHeight = (shape.height / 100) * canvasHeight;
                
                // Convert to display pixels
                const displayX = centerX * scaleX;
                const displayY = centerY * scaleY;
                const displayWidth = shapeWidth * scaleX;
                const displayHeight = shapeHeight * scaleY;
                
                // Apply position and rotation
                const rotation = shape.rotation || 0;
                const left = canvasRect.left + displayX - displayWidth / 2;
                const top = canvasRect.top + displayY - displayHeight / 2;
                
                const shapeIndex = currentPage.shapes.indexOf(shape);
                
                // CRITICAL: Check selection state ONCE for this shape
                const isSelected = this.selectedTextIndex === shapeIndex;
                
                // Find existing wrapper for this shape
                let wrapper = existingWrappers.find(w => w.dataset.shapeIndex === String(shapeIndex));
                
                if (wrapper) {
                    // Update existing wrapper position/size/rotation (prevents flicker during resize/rotate)
                    wrapper.style.left = `${left}px`;
                    wrapper.style.top = `${top}px`;
                    wrapper.style.width = `${displayWidth}px`;
                    wrapper.style.height = `${displayHeight}px`;
                    wrapper.style.transform = `rotate(${rotation}deg)`;
                    
                    // CRITICAL: Update iframe src if video URL changed
                    const iframe = wrapper.querySelector('iframe');
                    if (iframe && iframe.src !== shape.src) {
                        iframe.src = shape.src;
                    }
                    
                    // CRITICAL: Set pointer-events based on selection
                    // When selected: none (let canvas handle drag/resize)
                    // When not selected: auto (let video be interactive)
                    wrapper.style.pointerEvents = isSelected ? 'none' : 'auto';
                    
                    const editorBtn = wrapper.querySelector('.learnpad-video-editor-btn');
                    if (editorBtn) {
                        editorBtn.style.display = isSelected ? 'none' : 'flex';
                    }
                    
                    wrappersToKeep.add(wrapper);
                } else {
                    try {
                        // Create new iframe wrapper
                        wrapper = document.createElement('div');
                        wrapper.className = 'learnpad-video-iframe-wrapper';
                        wrapper.dataset.shapeIndex = shapeIndex;
                        
                        // CRITICAL: Set pointer-events based on selection state
                        wrapper.style.cssText = `
                            position: fixed;
                            left: 0;
                            top: 0;
                            transform-origin: center center;
                            pointer-events: ${isSelected ? 'none' : 'auto'};
                            transition: none;
                            border: none;
                            outline: none;
                        `;
                        
                        wrapper.style.left = `${left}px`;
                        wrapper.style.top = `${top}px`;
                        wrapper.style.width = `${displayWidth}px`;
                        wrapper.style.height = `${displayHeight}px`;
                        wrapper.style.transform = `rotate(${rotation}deg)`;
                        wrapper.style.transformOrigin = 'center center';
                    const iframe = document.createElement('iframe');
                    iframe.src = shape.src;
                    iframe.title = shape.displayName || 'Video';
                    iframe.frameBorder = '0';
                    iframe.setAttribute('border', '0');
                    iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
                    iframe.allowFullscreen = true;
                    iframe.style.cssText = `
                        width: 100%;
                        height: 100%;
                        border: 0 !important;
                        outline: 0 !important;
                        box-shadow: none !important;
                    `;
                    
                        wrapper.appendChild(iframe);
                        
                        // CRITICAL: Add editor button (top-left corner) for entering edit mode
                        // Only show if video is NOT selected (no context menu visible)
                        const editorBtn = document.createElement('button');
                        editorBtn.className = 'learnpad-video-editor-btn';
                        editorBtn.title = this.labels.edit || 'Edit';
                        editorBtn.dataset.shapeIndex = shapeIndex; // Store index for visibility control
                        
                        // Use isSelected from outer scope (already declared)
                        editorBtn.style.cssText = `
                            position: absolute;
                            top: 8px;
                            left: 8px;
                            width: 32px;
                            height: 32px;
                            background: rgba(255, 255, 255, 0.95);
                            border: 1px solid rgba(0, 0, 0, 0.1);
                            border-radius: 6px;
                            cursor: pointer;
                            display: ${isSelected ? 'none' : 'flex'};
                            align-items: center;
                            justify-content: center;
                            z-index: 10005;
                            pointer-events: auto;
                            transition: all 0.2s;
                            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
                        `;
                        
                        // Edit icon SVG
                        editorBtn.innerHTML = `
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#374151" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                        </svg>
                    `;
                    
                    // Hover effects
                    editorBtn.addEventListener('mouseenter', () => {
                        editorBtn.style.background = 'rgba(255, 255, 255, 1)';
                        editorBtn.style.boxShadow = '0 4px 12px rgba(0, 0, 0, 0.2)';
                        editorBtn.style.transform = 'scale(1.05)';
                    });
                    editorBtn.addEventListener('mouseleave', () => {
                        editorBtn.style.background = 'rgba(255, 255, 255, 0.95)';
                        editorBtn.style.boxShadow = '0 2px 8px rgba(0, 0, 0, 0.15)';
                        editorBtn.style.transform = 'scale(1)';
                    });
                    
                    // Click handler - enter edit mode (select video)
                    editorBtn.addEventListener('click', (e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        
                        // Select video shape (shows resize handles + rotation + context menu)
                        this.selectText(shapeIndex);
                        
                        // CRITICAL: Re-render to update editor button visibility (hide when selected)
                        this.renderVideoIframe();
                    });
                    
                    // Touch support for tablets (CRITICAL: { passive: false } for preventDefault)
                    editorBtn.addEventListener('touchend', (e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        
                        this.selectText(shapeIndex);
                        
                        // CRITICAL: Re-render to update editor button visibility (hide when selected)
                        this.renderVideoIframe();
                    }, { passive: false });
                    
                    wrapper.appendChild(editorBtn);
                    this.videoOverlayContainer.appendChild(wrapper);
                    wrappersToKeep.add(wrapper);
                    
                    } catch (error) {
                        console.error('[ERROR] Failed to create video wrapper:', error);
                    }
                }
            });
            
            // Remove wrappers that are no longer needed
            existingWrappers.forEach(wrapper => {
                if (!wrappersToKeep.has(wrapper)) {
                    wrapper.remove();
                }
            });
        },

        /**
         * Clear all video iframe overlays
         * Called on page switch, add page, and close whiteboard
         */
        clearVideoOverlays() {
            if (this.videoOverlayContainer) {
                this.videoOverlayContainer.innerHTML = '';
            }
        }
    };

})(window);
