/**
 * LearnPad Whiteboard Module (Phase 1 MVP)
 * Modal UI with HTML5 Canvas drawing - Complete Implementation
 * 
 * Features:
 * - Draggable/resizable modal overlay
 * - HTML5 Canvas drawing (pen, eraser)
 * - Floating toolbar with tools
 * - Color picker and line width
 * - Undo/Redo functionality
 * - Canvas data persistence
 * 
 * Following copilot-instructions.md:
 * - Vanilla JavaScript only
 * - Business logic from reference
 * - Separation of concerns
 */

(function(window) {
    'use strict';

    const C = window.LearnpadConstants;
    if (!C) {
        console.error('[LearnPad Whiteboard] Constants not loaded!');
        return;
    }

    /**
     * LearnPad Whiteboard Manager
     */
    class LearnpadWhiteboardManager {
        constructor(storage) {
            if (!storage) {
                throw new Error('[LearnPad Whiteboard] Storage required');
            }
            
            this.storage = storage;
            
            // Language state (Initialize from system, allow switching in whiteboard)
            this.currentLanguage = window.LearnpadAuth?.getLanguage?.() || 'th'; // Initialize from system language
            
            // Active state
            this.activeBoard = null;
            this.overlay = null;
            this.modal = null;
            this.canvas = null;
            this.ctx = null;
            
            // Drawing state
            this.isDrawing = false;
            this.currentTool = 'pen';
            this.currentColor = '#ED1C24';
            this.lineWidth = C.WHITEBOARD.DEFAULT_LINE_WIDTH;
            this.strokeDropdownOpen = false;
            this.alpha = C.WHITEBOARD.DEFAULT_ALPHA; // 0.0 - 1.0
            this.lastX = 0;
            this.lastY = 0;
            
            // Floating toolbar state
            this.toolbarExpanded = true;
            
            // Shape drawing state
            this.shapeStartX = 0;
            this.shapeStartY = 0;
            
            // Text state
            this.textInput = null;
            this.textOverlay = null;
            this.editingTextIndex = null;  // Track which text shape is being edited (to hide it during editing)
            this.selectedTextIndex = null;  // Track selected text for context menu
            this.contextMenu = null;  // Context menu overlay
            this.lastDrawTime = 0;  // Track last draw time to prevent click immediately after drawing
            
            // Text dragging state
            this.isDraggingText = false;
            this.draggedTextIndex = null;
            this.dragStartPos = { x: 0, y: 0 };
            this.dragOffset = { x: 0, y: 0 };
            this.dragAnimationFrame = null;  // Track animation frame for smooth drag on tablets
            
            // Image state
            this.selectedImageIndex = null;  // Track selected image for context menu
            this.imageCache = {};  // Cache for loaded images
            
            // Eraser cursor overlay (for WebView/iPad compatibility)
            this.eraserCursorOverlay = null;
            
            // History - per board, per page (matching WhiteboardStore logic)
            // Format: { boardId: { pageId: [shapes] } }
            this.historyWhiteboard = {};
            
            // Complaint status tracking
            this.isPageLocked = false;  // Track if current page is locked due to complaint
            this.isCheckingComplaint = false;  // Prevent concurrent complaint checks
            
            // Modal drag
            this.isDraggingModal = false;
            this.modalDragStart = { x: 0, y: 0 };
            this.modalPosition = { x: 0, y: 0 };
            
            // Device
            this.isTouchDevice = 'ontouchstart' in window;
            
            // Preload SVG images for icons
            this.iconImages = {};
            
            // ==================== Mix in Utility Modules ====================
            Object.assign(this, window.LearnpadIconUtils);
            Object.assign(this, window.LearnpadPositionUtils);
            Object.assign(this, window.LearnpadCanvasUtils);
            Object.assign(this, window.LearnpadToastUtils);
            Object.assign(this, window.LearnpadStrokeOpacityUtils);
            Object.assign(this, window.LearnpadColorPickerUtils);
            Object.assign(this, window.LearnpadCopyrightUtils);
            Object.assign(this, window.LearnpadHistoryUtils);
            Object.assign(this, window.LearnpadSelectionUtils);
            Object.assign(this, window.LearnpadTextEditingUtils);
            Object.assign(this, window.LearnpadLinkUtils);
            Object.assign(this, window.LearnpadVideoUtils);
            Object.assign(this, window.LearnpadImageUtils);
            Object.assign(this, window.LearnpadDrawingEngineUtils);
            Object.assign(this, window.LearnpadRenderingUtils);
            Object.assign(this, window.LearnpadEventHandlersUtils);
            Object.assign(this, window.LearnpadModalUIUtils);
            Object.assign(this, window.LearnpadPageManagementUtils);
            Object.assign(this, window.LearnpadLockOverlayUtils);
            // Phase 19 Helper Utilities
            Object.assign(this, window.LearnpadHelperUIUtils);
            Object.assign(this, window.LearnpadHelperDataUtils);
            Object.assign(this, window.LearnpadHelperContentUtils);
            
            // Preload icons after mixin
            this.preloadIcons();
            
            // Listen for open event
            window.addEventListener(C.EVENTS.OPEN_WHITEBOARD, (e) => {
                this.openWhiteboard(e.detail.board);
            });
        }
        

        /**
         * Get current labels based on selected language
         * Uses shared getLabels function from labels.js
         * @returns {object} Labels object for current language
         */
        get labels() {
            return window.LearnpadLabels.getLabels(this.currentLanguage);
        }

        /**
         * Switch language and update UI
         * @param {string} lang - Language code ('th' or 'en')
         */
        setLanguage(lang) {
            if (!window.LearnpadLabels[lang]) {
                console.error('[LearnPad Whiteboard] Invalid language:', lang);
                return;
            }
            
            // Update local language (whiteboard only - doesn't affect system language)
            this.currentLanguage = lang;
            
            // Note: DO NOT update LearnpadAuth global language
            // This ensures TOC, Import, and other UI components remain in system language
            
            // Update UI if modal is open
            if (this.modal) {
                // Re-create header with new language
                const oldHeader = this.modal.querySelector('.learnpad-wb-header');
                if (oldHeader) {
                    const newHeader = this.createHeader();
                    oldHeader.replaceWith(newHeader);
                }
                
                // Re-create toolbar with new language (tooltips)
                const oldToolbar = this.modal.querySelector('.learnpad-wb-floating-toolbar-wrapper');
                if (oldToolbar) {
                    const newToolbar = this.createFloatingToolbar();
                    oldToolbar.replaceWith(newToolbar);
                    
                    // Update tool buttons to restore active state after rebuild
                    requestAnimationFrame(() => {
                        this.updateToolButtons();
                    });
                }

                // Update lock overlay language if page is locked
                if (this.isPageLocked && typeof this.updateLockOverlayLanguage === 'function') {
                    this.updateLockOverlayLanguage();
                }
            }
}

        // ==================== Lifecycle ====================

        async openWhiteboard(board, disclaimerBoardName = null) {
            // If modal is already open, close it first
            if (this.modal) {
                console.warn('[LearnPad Whiteboard] Modal already open, closing first...');
                this.closeWhiteboard();
            }
            
            // Fix: Always get fresh board reference from storage
            // The 'board' parameter might be a stale snapshot without latest shapes
            // This ensures we always work with the most up-to-date data
            const freshBoard = this.storage.getBoardById(board.boardId);
            if (!freshBoard) {
                console.error('[LearnPad Whiteboard] Board not found in storage:', board.boardId);
                return;
            }
            
            this.activeBoard = freshBoard;
            
            // BUSINESS LOGIC: Priority for board name
            // 1. Use disclaimerBoardName if provided (from disclaimer process)
            // 2. Fallback to existing whiteboardName
            if (disclaimerBoardName) {
                this.activeBoard.disclaimerBoardName = disclaimerBoardName;
            }
            
            // Reset opacity to 100% every time
            this.alpha = C.WHITEBOARD.DEFAULT_ALPHA;
            
            // Set default tool to pen
            this.currentTool = 'pen';
            
            // Reset stroke to default every time board opens
            this.lineWidth = C.WHITEBOARD.DEFAULT_LINE_WIDTH;
            
            this.createModal();
            
            // Listen for save success to update badge
            this.setupSaveSuccessListener();
            
            // Note: loadCanvasData() will be called after canvas resize in createModal()
            // This ensures correct canvas dimensions before rendering shapes
            
            // CRITICAL: Check disclaimer consent after opening whiteboard
            // Lock whiteboard until user accepts disclaimer
            await this.checkDisclaimerOnFirstUse();
            
            // Check complaint status for current page
            this.checkComplaintStatus();
            
            // Update button states after opening
            requestAnimationFrame(() => {
                this.updateUndoRedoButtons();
                this.updateToolButtons(); // Update tool icons to show pen as active
            });
        }

        closeWhiteboard() {
            if (!this.modal) return;
            
            // Cleanup save success listener
            if (this._saveSuccessHandler) {
                window.removeEventListener('learnpad:save:success', this._saveSuccessHandler);
                this._saveSuccessHandler = null;
            }
            
            // Cleanup text editor if active
            if (this.textOverlay) {
                this.removeTextInput(false);
            }
            
            // Cleanup single-click resize handles if active
            this.hideResizeHandles();
            
            // Cleanup context menu if active
            this.hideContextMenu();
            
            // Cleanup video iframes if active
            this.clearVideoOverlays();
            
            // Cleanup eraser cursor overlay if exists
            if (this.eraserCursorOverlay) {
                this.eraserCursorOverlay.remove();
                this.eraserCursorOverlay = null;
            }
            
            // No need to save - shapes are already in storage via reference
            // storage.saveToLocalStorage() is called automatically in stopDrawing()
            
            // Remove overlay and modal
            if (this.overlay) {
                this.overlay.remove();
                this.overlay = null;
            }
            if (this.modal) {
                this.modal.remove();
                this.modal = null;
            }
            
            this.canvas = null;
            this.ctx = null;
            
            document.body.style.overflow = '';

            this.storage.setInactiveWhiteboard({
                isActive: false,
                pageId: '',
                boardId: ''
            });

            window.dispatchEvent(new CustomEvent(C.EVENTS.CLOSE_WHITEBOARD, {
                detail: { board: this.activeBoard }
            }));

            this.activeBoard = null;
            this.historyWhiteboard = {};
        }

        /**
         * Check disclaimer consent on first use (moved from board.js)
         * Shows disclaimer modal inside whiteboard and locks UI until accepted
         * CRITICAL: This is called AFTER whiteboard is opened
         */
        async checkDisclaimerOnFirstUse() {
            const auth = window.LearnpadAuth;
            const disclaimerService = window.LearnpadDisclaimer;
            const disclaimerModal = window.LearnpadDisclaimerModal;

            // Check if disclaimer system is available
            if (!auth || !disclaimerService || !disclaimerModal) {
                return;
            }

            const config = auth.getDisclaimerConfig();
            const userId = auth.getUserId();

            // Check if disclaimer is configured
            if (!config.consentType || !userId) {
                return;
            }

            // 1. Check localStorage first
            if (this.storage.hasDisclaimerConsent()) {
                return;
            }

            // 2. No valid localStorage consent → call API
            try {
                const response = await disclaimerService.checkDisclaimerConsent({
                    consentType: config.consentType,
                    userId: userId
                });

                if (response.Result.status === 0) {
                    // User already consented
                    if (response.Data?.consentId) {
                        const recheckDays = response.Data.recheckConsentDay || 14;
                        this.storage.saveDisclaimerConsent(
                            response.Data.consentId,
                            userId,
                            recheckDays
                        );
                    }
                    return;
                } else {
                    // User needs to accept disclaimer
                    if (!response.Data?.consentId || !response.Data?.disclaimerMessage) {
                        console.error('[LearnPad Whiteboard] Invalid disclaimer data from API:', response);
                        return;
                    }

                    // Lock whiteboard before showing modal
                    this.lockWhiteboardForDisclaimer();

                    // Show modal and wait
                    await this.showDisclaimerModalAndWait(response.Data);

                    // Unlock after acceptance
                    this.unlockWhiteboardAfterDisclaimer();
                }
            } catch (error) {
                console.error('[LearnPad Whiteboard] Failed to check disclaimer consent:', error);
            }
        }

        showDisclaimerModalAndWait(disclaimerData) {
            return new Promise((resolve) => {
                const disclaimerModal = window.LearnpadDisclaimerModal;

                disclaimerModal.show(
                    {
                        consentId: disclaimerData.consentId,
                        th: disclaimerData.disclaimerMessage.th,
                        en: disclaimerData.disclaimerMessage.en
                    },
                    () => {
                        resolve();
                    }
                );
            });
        }

        lockWhiteboardForDisclaimer() {
            if (!this.canvas) return;
            this.isPageLocked = true;
            this.updateLockOverlay();
        }

        unlockWhiteboardAfterDisclaimer() {
            if (!this.canvas) return;
            this.isPageLocked = false;
            this.updateLockOverlay();
        }

        // ==================== UI Creation ====================

        createModal() {
            // Extracted to modal-ui-utils.js (Phase 17)
        }

        createHeader() {
            // Extracted to modal-ui-utils.js (Phase 17)
        }

        // Extracted to helper-ui-utils.js (Phase 19.2)
        createDivider() { /* Implemented via mixin */ }

        /**
         * Create last saved channel badge
         * @returns {HTMLElement|null} Badge element or null if no last save
         */
        createLastSavedBadge() { /* Extracted to helper-ui-utils.js (Phase 19.2) */ }

        /**
         * Populate board name and LearnPad ID badge in the same div
         * @param {HTMLElement} boardNameDiv - The div to populate
         * 
         * TODO: FUTURE FEATURE - Board Name Display
         * Currently only shows LearnPad ID badge
         * To add board name display:
         * 1. Add board name text element before or after badge
         * 2. Use this.activeBoard.whiteboardName or this.activeBoard.boardNameList[0]
         * 3. Style consistently with page name
         * 4. Consider adding edit icon for visual hint
         */
        populateBoardNameAndLearnPadId(boardNameDiv) { /* Extracted to helper-ui-utils.js (Phase 19.2) */ }

        /**
         * Copy LearnPad ID to clipboard with fallback
         * @param {string} learnPadId - The LearnPad ID to copy
         */
        async copyLearnPadIdToClipboard(learnPadId) { /* Extracted to helper-ui-utils.js (Phase 19.2) */ }

        // Extracted to helper-ui-utils.js (Phase 19.2)
        setupSaveSuccessListener() { /* Implemented via mixin */ }

        // Extracted to helper-ui-utils.js (Phase 19.2)
        updateLastSavedBadge() { /* Implemented via mixin */ }

        // Extracted to helper-ui-utils.js (Phase 19.2)
        createHeaderButton(iconSrc, label, onClick, isDisabledFn) { /* Implemented via mixin */ }

        // Extracted to helper-ui-utils.js (Phase 19.2)
        createLanguageSwitcher() { /* Implemented via mixin */ }

        renderPageList(dropdownMenu) {
            // Extracted to page-management-utils.js (Phase 18)
        }

        attachPageDragHandlers(pageItem, pageId, index) {
            // Extracted to page-management-utils.js (Phase 18)
        }

        // ==================== Page Management Methods ====================

        getCurrentPageName() {
            // Extracted to page-management-utils.js (Phase 18)
        }

        getPageCount() {
            // Extracted to page-management-utils.js (Phase 18)
        }

        selectPage(pageId) {
            // Extracted to page-management-utils.js (Phase 18)
        }

        reorderPages(fromIndex, toIndex) {
            // Extracted to page-management-utils.js (Phase 18)
        }

        showAddPageModal() {
            // Extracted to page-management-utils.js (Phase 18)
        }

        async addPage(pageName) {
            // Extracted to page-management-utils.js (Phase 18)
        }

        showDeletePageModal() {
            // Extracted to page-management-utils.js (Phase 18)
        }

        startInlinePageRename(spanElement, pageId, currentName) {
            // Extracted to page-management-utils.js (Phase 18)
        }

        async deletePage(pageId) {
            // Extracted to page-management-utils.js (Phase 18)
        }

        updateHeaderUI() {
            /* Extracted to helper-ui-utils.js (Phase 19.2) */
        }

        /**
         * Update LearnPad ID badge in header
         * Shows/hides badge based on current page's originalRefCode
         * @deprecated Use populateBoardNameAndLearnPadId() instead
         */
        updateLearnPadIdBadge() {
            /* Extracted to helper-ui-utils.js (Phase 19.2) */
        }

        // ==================== Floating Toolbar ====================

        createFloatingToolbar() {
            // Extracted to modal-ui-utils.js (Phase 17)
        }

        createToolbarIconBtn(iconSrc, title, onClick, toolId = null) {
            /* Extracted to helper-ui-utils.js (Phase 19.2) */
        }

        getToolEmoji(tool) {
            /* Extracted to helper-ui-utils.js (Phase 19.2) */
        }

        createImageUploadBtnForToolbar() {
            /* Extracted to helper-ui-utils.js (Phase 19.2) */
        }

        createToolbarSeparator() {
            /* Extracted to helper-ui-utils.js (Phase 19.2) */
        }

        // ==================== Custom Color Picker Modal ====================
        // Functions moved to color-picker-utils.js mixin
        
        // Color conversion and helper functions moved to color-picker-utils.js mixin

        updateToolButtons() {
            /* Extracted to helper-ui-utils.js (Phase 19.2) */
        }

        createCanvasArea() {
            // Extracted to modal-ui-utils.js (Phase 17)
        }

        resizeCanvas() {
            /* Extracted to helper-ui-utils.js (Phase 19.2) */
        }

        // ==================== Modal Drag ====================

        attachModalDrag(header) {
            /* Extracted to helper-ui-utils.js (Phase 19.2) */
        }

        // ==================== Drawing ====================

        attachDrawingEvents() {
            // Extracted to event-handlers-utils.js
        }
        
        /**
         * Update cursor based on mouse position
         */
        updateCursor(e) {
            // Extracted to event-handlers-utils.js
        }
        
        /**
         * Handle single click on canvas - check if user clicked on text shape for selection
         */
        handleCanvasClick(e) {
            // Extracted to event-handlers-utils.js
        }
        
        /**
         * Handle double-click on canvas - check if user clicked on text shape
         * If yes, enter edit mode for that text
         */
        handleCanvasDoubleClick(e) {
            // Extracted to event-handlers-utils.js
        }

        startDrawing(e) {
            // Extracted to drawing-engine-utils.js
        }

        draw(e) {
            // Extracted to drawing-engine-utils.js
        }

        stopDrawing() {
            // Extracted to drawing-engine-utils.js
        }

        /**
         * Control video iframe pointer-events to allow drawing over videos
         * @param {boolean} enabled - true = enable interaction, false = disable (for drawing)
         */
        setVideoIframePointerEvents(enabled) {
            if (!this.videoOverlayContainer) return;
            
            const wrappers = this.videoOverlayContainer.querySelectorAll('.learnpad-video-iframe-wrapper');
            wrappers.forEach(wrapper => {
                wrapper.style.pointerEvents = enabled ? 'auto' : 'none';
            });
        }

        // ==================== History ====================
        // Matching WhiteboardStore logic from aksorn-tool

        /**
         * Redraw canvas from shapes data
         * Matching ShapeLayer.tsx rendering logic from aksorn-tool
         */
        redrawCanvas() {
            // Extracted to rendering-utils.js
        }

        renderShape(shape, ctx, percentToX, percentToY, isFirst = false, originalIndex = null) {
            // Extracted to rendering-utils.js
        }

        // ==================== Canvas Clear Operations ====================

        /**
         * Clear canvas display only (visual clear, don't delete shapes)
         * Used when switching pages or refreshing display
         */
        clearCanvasDisplay() {
            // Extracted to rendering-utils.js
        }

        /**
         * Clear all shapes from current page (Clear button functionality)
         * Moves shapes to undo history and saves to storage
         */
        async clearCanvas() {
            if (!this.activeBoard) return;
            
            const boardId = this.activeBoard.boardId;
            const board = this.storage.getBoardById(boardId);
            if (!board) return;
            
            const currentPage = board.pages[board.currentPageId];
            if (!currentPage) return;
            
            const prevShapes = currentPage.shapes;
            
            // Collect image IDs before clearing
            const imageIds = [];
            if (prevShapes && prevShapes.length > 0) {
                for (const shape of prevShapes) {
                    if (shape.tool === 'image' && shape.src && shape.src.startsWith('img_')) {
                        imageIds.push(shape.src);
                    }
                }
            }
            
            // Push all shapes to history in reverse order (matching reference)
            if (prevShapes && prevShapes.length > 0) {
                const pageHistory = this.getPageHistory(boardId, board.currentPageId);
                const newHistory = [...pageHistory];
                
                // Add shapes in reverse order
                for (let i = prevShapes.length - 1; i >= 0; i--) {
                    newHistory.push(prevShapes[i]);
                }
                
                this.setHistoryWhiteboard(boardId, board.currentPageId, newHistory);
            }
            
            // Clear shapes
            currentPage.shapes = [];
            currentPage.lastUsed = Date.now();
            this.storage.saveToLocalStorage();
            
            // Cleanup orphaned images
            if (imageIds.length > 0) {
                try {
                    await this.storage._cleanupOrphanedImages(imageIds);
                } catch (err) {
                    console.error('[LearnPad Whiteboard] Image cleanup error:', err);
                }
            }
            
            // Cleanup UI elements
            this.deselectText();
            this.hideResizeHandles();
            this.hideContextMenu();
            this.clearVideoOverlays();
            
            // Clear canvas visually
            this.clearCanvasDisplay();
            
            // Update button states
            this.updateUndoRedoButtons();
        }

        // ==================== Data Persistence ====================

        // Extracted to helper-data-utils.js (Phase 19.3)
        loadCanvasData() { /* Implemented via mixin */ }

        // Extracted to helper-data-utils.js (Phase 19.3)
        saveCanvasData() { /* Implemented via mixin */ }

        // ==================== Phase 2: Shapes ====================

        drawShapePreview(currentX, currentY) {
            // Extracted to drawing-engine-utils.js
        }

        finalizeShape() {
            // Extracted to drawing-engine-utils.js
        }

        // ==================== Phase 2: Text Tool (Following copilot-instructions.md) ====================
        // Text Feature: Object-based (NOT click-to-create)
        // Flow: Toolbar Click → Create Shape → Double-Click → Edit Mode

        /**
         * Create text shape at center of canvas
         * Called when user clicks Text toolbar button
         * Matches useTextEditing.tsx -> addTextShape() behavior
         */
        createTextShape() { /* Extracted to helper-content-utils.js (Phase 19.4) */ }
        // Functions moved to text-editing-utils.js mixin:
        // - enterTextEditMode()
        // - createTextInput()
        // - createResizeHandles()
        // - getShapeByIndex()
        // - commitText()
        // - removeTextInput()

        // ==================== Link Feature Implementation ====================

        // Link utilities moved to link-utils.js mixin:
        // - createLinkShape()
        // - openLinkModal()
        // - handleLinkClick()

        // ==================== Text Selection & Context Menu ====================

        // ==================== Resize Handles ====================

        /**
         * Show resize handles for selected text/image on canvas
         * @param {number} index - Index of shape in shapes array
         */
        showResizeHandles(index) { /* Extracted to helper-content-utils.js (Phase 19.4) */ }

        /**
         * Show context menu for selected text
         * @param {number} index - Index of text shape in shapes array
         */
        showContextMenu(index) { /* Extracted to helper-content-utils.js (Phase 19.4) */ }

        // ==================== Link Feature Implementation ====================
        // Link tool behavior matches text tool exactly:
        // - Toolbar click creates link at center (50%, 50%) and opens modal immediately
        // - Modal has displayName and url fields with validation
        // - Save button disabled unless both fields are valid
        // - Single-click shows selection + context menu (Edit, Duplicate, Delete)
        // - Drag-to-move with bounds checking
        // - Resize handles change font size
        // - Renders as underlined blue text
        // - Click link opens URL in new tab

        /**
         * Create link shape at center of canvas and open modal immediately
         * Called when user clicks Link toolbar button
         * Matches useTextEditing.tsx -> addLinkShape() behavior
         */
        createLinkShape() {}

        /**
         * Open modal for editing link details
         * Called when creating new link or double-clicking existing link
         * Matches TextEditorOverlay.tsx modal behavior
         * @param {number} shapeIndex - Index of link shape in shapes array
         */
        openLinkModal(shapeIndex) {}

        /**
         * Open URL in new tab when link is clicked
         * @param {number} shapeIndex - Index of link shape
         */
        handleLinkClick(shapeIndex) {}

        /**
         * Create video shape at center of canvas and open modal immediately
         * Called when user clicks Video toolbar button
         * Matches useTextEditing.tsx -> addVideoShape() behavior
         */
        createVideoShape() {}

        /**
         * Convert YouTube/Vimeo URL to embed URL
         * @param {string} url - Original URL
         * @returns {string} Embed URL or original if not recognized
         */
        convertToEmbedUrl(url) {}

        /**
         * Validate video URL (YouTube or Vimeo only)
         * @param {string} url - URL to validate
         * @returns {boolean} True if valid video URL
         */
        validateVideoUrl(url) {}

        /**
         * Open modal for editing video details
         * Called when creating new video or double-clicking existing video
         * Matches VideoOverlay.tsx modal behavior
         * @param {number} shapeIndex - Index of video shape in shapes array
         */
        openVideoModal(shapeIndex) {}

        /**
         * Render all video iframes as DOM overlays
         * Called after redrawCanvas() to update iframe positions
         * Matches RenderVideo.tsx liveBounds pattern
         */
        renderVideoIframe() {}

        /**
         * Clear all video iframe overlays
         * Called on page switch, add page, and close whiteboard
         */
        clearVideoOverlays() {}

        // ==================== Phase 2: Image Upload ====================

        // Image utilities moved to image-utils.js mixin:
        // - handleImageUpload()
        // - handleImageDrop()
        // - handleImagePaste()
        // - addImageShape()





    }

    // Export
    window.LearnpadWhiteboardManager = LearnpadWhiteboardManager;
})(window);
