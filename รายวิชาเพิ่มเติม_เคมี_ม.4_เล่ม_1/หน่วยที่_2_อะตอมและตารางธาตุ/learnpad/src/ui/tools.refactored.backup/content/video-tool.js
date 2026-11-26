/**
 * Video Tool Module
 * Handles video embed functionality with YouTube/Vimeo support
 * 
 * Features:
 * - Create video placeholder at center
 * - URL-only input modal (no display name field)
 * - YouTube/Vimeo URL validation with specific Thai error message
 * - Convert to embed URLs
 * - Render video iframes as DOM overlays
 * - 16:9 aspect ratio with resize/rotate support
 * - Double-click to edit existing videos
 * 
 * Recent Changes (as per copilot-instructions.md):
 * - Removed display name field (URL input only)
 * - YouTube/Vimeo validation with specific Thai error: "โปรดป้อน URL ที่ถูกต้อง (รองรับ YouTube และ Vimeo เท่านั้น)"
 */

(function(window) {
    'use strict';

    /**
     * Video Tool Methods
     * These methods should be added to LearnpadWhiteboardManager class
     */
    
    /**
     * Activate video tool from toolbar button
     * Creates video placeholder at center and switches to cursor tool
     * Toolbar button handler calls: createVideoShape()
     * 
     * Implementation in toolbar creation (whiteboard.js line ~2555):
     * ```javascript
     * const videoBtn = this.createToolbarIconBtn(
     *     './learnpad/images/assets-video-whiteboard.svg', 
     *     this.labels.video, 
     *     () => {
     *         this.currentTool = 'video';
     *         this.updateToolButtons();
     *         // Create video shape at center and show modal immediately
     *         this.createVideoShape();
     *     }, 
     *     'video'
     * );
     * ```
     */
    
    /**
     * Create video shape at center of canvas with placeholder
     * Called when user clicks Video toolbar button
     * Matches useTextEditing.tsx -> addVideoShape() behavior
     * 
     * Flow:
     * 1. Create placeholder shape at center (50%, 50%)
     * 2. Calculate box dimensions from placeholder text (16:9 ratio)
     * 3. Add to shapes array
     * 4. Switch tool back to cursor
     * 5. User double-clicks placeholder to open modal
     */
    const createVideoShape = function() {
        if (!this.activeBoard) return;
        
        const boardId = this.activeBoard.boardId;
        const board = this.storage.getBoardById(boardId);
        if (!board) return;
        
        const currentPage = board.pages[board.currentPageId];
        if (!currentPage) return;
        
        // Create new video shape at center (50%, 50%) with placeholder
        const placeholderText = this.labels?.pasteVideoLink || 'Paste the youtube link, then enter';
        
        // Calculate box size from text width (like aksorn-tool RenderVideo)
        // Video always has box dimensions (even placeholder)
        const tempSpan = document.createElement('span');
        tempSpan.style.fontSize = '24px';
        tempSpan.style.fontFamily = 'Arial, sans-serif';
        tempSpan.style.visibility = 'hidden';
        tempSpan.style.position = 'absolute';
        tempSpan.style.whiteSpace = 'pre';
        tempSpan.textContent = placeholderText;
        document.body.appendChild(tempSpan);
        const textWidth = tempSpan.offsetWidth;
        document.body.removeChild(tempSpan);
        
        // Convert to percentage (add padding for better visibility)
        const canvasWidth = this.canvas.width;
        const widthPercent = Math.min(((textWidth + 80) / canvasWidth) * 100, 50); // Max 50%
        const heightPercent = widthPercent * (9 / 16); // 16:9 aspect ratio
        
        const newShape = {
            tool: 'video',
            displayName: placeholderText,  // Placeholder text (orange)
            src: '',  // Empty - indicates this is placeholder
            x: 50,  // Center (percentage)
            y: 50,  // Center (percentage)
            width: widthPercent,  // Box width (16:9)
            height: heightPercent,  // Box height (16:9)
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
    };

    /**
     * Convert YouTube/Vimeo URL to embed URL
     * Extracts video ID and converts to embed format
     * 
     * @param {string} url - Original URL
     * @returns {string} Embed URL or original if not recognized
     * 
     * Supported formats:
     * - YouTube: https://www.youtube.com/watch?v=VIDEO_ID
     * - YouTube: https://youtu.be/VIDEO_ID
     * - YouTube: https://www.youtube.com/embed/VIDEO_ID (already embed)
     * - Vimeo: https://vimeo.com/VIDEO_ID
     * - Vimeo: https://player.vimeo.com/video/VIDEO_ID (already embed)
     */
    const convertToEmbedUrl = function(url) {
        // YouTube patterns
        // https://www.youtube.com/watch?v=VIDEO_ID
        // https://youtu.be/VIDEO_ID
        // https://www.youtube.com/embed/VIDEO_ID (already embed)
        const youtubeRegex = /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/;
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
    };

    /**
     * Validate video URL (YouTube or Vimeo only)
     * 
     * @param {string} url - URL to validate
     * @returns {boolean} True if valid video URL
     * 
     * Validates against:
     * - YouTube: youtube.com/watch?v=, youtu.be/, youtube.com/embed/
     * - Vimeo: vimeo.com/VIDEO_ID, player.vimeo.com/video/VIDEO_ID
     */
    const validateVideoUrl = function(url) {
        if (!url) return false;
        
        // YouTube patterns
        const youtubeRegex = /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)/;
        if (youtubeRegex.test(url)) return true;
        
        // Vimeo patterns
        const vimeoRegex = /vimeo\.com\/(?:video\/)?\d+/;
        if (vimeoRegex.test(url)) return true;
        
        return false;
    };

    /**
     * Open modal for editing video details
     * Called when creating new video or double-clicking existing video
     * Matches VideoOverlay.tsx modal behavior
     * 
     * CRITICAL: Recent change removed display name field
     * Modal now shows ONLY URL input field (matches Aksorn Tool reference)
     * 
     * Features:
     * - URL validation (YouTube/Vimeo only)
     * - Specific Thai error message: "โปรดป้อน URL ที่ถูกต้อง (รองรับ YouTube และ Vimeo เท่านั้น)"
     * - Convert to embed URL on save
     * - Calculate 16:9 box dimensions
     * - Auto-select video after save (show resize handles)
     * 
     * @param {number} shapeIndex - Index of video shape in shapes array
     */
    const openVideoModal = function(shapeIndex) {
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
            // Use default size for video box
            const canvasWidth = this.canvas.width;
            const widthPercent = 40; // Default 40% of canvas width
            const heightPercent = widthPercent * (9 / 16); // 16:9 aspect ratio
            
            // Update shape with video data and box dimensions
            shape.displayName = displayName;
            shape.src = embedUrl;
            shape.width = widthPercent;   // Set box width
            shape.height = heightPercent; // Set box height (16:9)
            
            // Save and close
            this.storage.saveToLocalStorage();
            this.renderVideoIframe();  // Render iframe overlay
            modalOverlay.remove();
            
            // Select video after save to show resize handles
            this.selectText(shapeIndex);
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
    };

    /**
     * Render all video iframes as DOM overlays
     * Called after redrawCanvas() to update iframe positions
     * Matches RenderVideo.tsx liveBounds pattern
     * 
     * Features:
     * - Creates iframe wrappers with fixed positioning
     * - Updates existing iframes (prevents flicker during resize/rotate)
     * - Maintains 16:9 aspect ratio (calculates height from width)
     * - Applies rotation transform
     * - Removes iframes for deleted video shapes
     * 
     * Called from:
     * - redrawCanvas() - Update all video positions after canvas changes
     * - openVideoModal() save - Render new video iframe
     * - Page switch - Clear and re-render
     * - Add page - Clear and re-render
     * 
     * Dependencies:
     * - this.videoOverlayContainer (created in openWhiteboard)
     * - this.activeBoard, this.canvas
     * - currentPage.shapes with tool='video' and src
     */
    const renderVideoIframe = function() {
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
            // Calculate height from width to maintain 16:9 ratio
            // Using canvasHeight breaks aspect ratio when canvas is not square
            const shapeHeight = shapeWidth * (9 / 16);
            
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
            
            // Find existing wrapper for this shape
            let wrapper = existingWrappers.find(w => w.dataset.shapeIndex === String(shapeIndex));
            
            if (wrapper) {
                // Update existing wrapper position/size/rotation (prevents flicker during resize/rotate)
                wrapper.style.left = `${left}px`;
                wrapper.style.top = `${top}px`;
                wrapper.style.width = `${displayWidth}px`;
                wrapper.style.height = `${displayHeight}px`;
                wrapper.style.transform = `rotate(${rotation}deg)`;
                
                wrappersToKeep.add(wrapper);
            } else {
                // Create new iframe wrapper
                wrapper = document.createElement('div');
                wrapper.className = 'learnpad-video-iframe-wrapper';
                wrapper.dataset.shapeIndex = shapeIndex;
                wrapper.style.cssText = `
                    position: fixed;
                    left: 0;
                    top: 0;
                    transform-origin: center center;
                    pointer-events: auto;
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
                
                // Create iframe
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
                this.videoOverlayContainer.appendChild(wrapper);
                
                wrappersToKeep.add(wrapper);
            }
        });
        
        // Remove wrappers that are no longer needed
        existingWrappers.forEach(wrapper => {
            if (!wrappersToKeep.has(wrapper)) {
                wrapper.remove();
            }
        });
    };

    /**
     * Clear all video iframe overlays
     * Called on page switch, add page, and close whiteboard
     * 
     * Usage:
     * - selectPage() - Clear before switching pages
     * - addPage() - Clear before creating new page
     * - closeWhiteboard() - Clean up on modal close
     */
    const clearVideoOverlays = function() {
        if (this.videoOverlayContainer) {
            this.videoOverlayContainer.innerHTML = '';
        }
    };

    // Export as mixin object
    const LearnpadVideoToolMixin = {
        createVideoShape,
        convertToEmbedUrl,
        validateVideoUrl,
        openVideoModal,
        renderVideoIframe,
        clearVideoOverlays
    };

    // Export mixin
    window.LearnpadVideoToolMixin = LearnpadVideoToolMixin;

})(window);
