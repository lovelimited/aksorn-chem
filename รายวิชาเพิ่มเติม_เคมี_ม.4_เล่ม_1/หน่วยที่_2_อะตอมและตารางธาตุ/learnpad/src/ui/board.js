/**
 * LearnPad Board Module
 * Handles annotation layer and board rendering ONLY
 * 
 * Responsibilities (following copilot-instructions.md):
 * - Board pin rendering
 * - Drag & drop handling
 * - Position management
 * - Visual updates
 * 
 * NOT responsible for:
 * - UI controls (buttons, menus)
 * - Lifecycle management
 * - Slide navigation
 */

(function(window) {
    'use strict';

    // Import constants and storage
    const C = window.LearnpadConstants;
    if (!C) {
        console.error('[LearnPad Board] Constants not loaded!');
        return;
    }

    /**
     * Board Manager
     * Manages board pin rendering and interactions
     */
    class LearnpadBoardManager {
        constructor(storage) {
            if (!storage) {
                throw new Error('[LearnPad Board] Storage instance required');
            }
            
            this.storage = storage;
            this.currentPage = null;
            this.boards = new Map(); // boardId -> DOM element
            this.skeletons = new Map(); // pageKey -> skeleton elements
            
            // Drag state
            this.isDragging = false;
            this.justDragged = false;
            this.activeDragItem = null;
            this.dragStartPos = { x: 0, y: 0 };
            
            // Device detection
            this.isTouchDevice = C.DEVICE.IS_TOUCH;
        }

        // ==================== Initialization ====================

        /**
         * Initialize board manager
         * Register storage event listeners and setup container observer
         */
        initialize() {
            // Listen to storage events
            this.storage.addEventListener(C.EVENTS.BOARD_CREATED_INTERNAL, this.onBoardCreated.bind(this));
            this.storage.addEventListener(C.EVENTS.BOARD_REMOVED_INTERNAL, this.onBoardRemoved.bind(this));
            this.storage.addEventListener(C.EVENTS.BOARD_MOVED_INTERNAL, this.onBoardMoved.bind(this));
            this.storage.addEventListener(C.EVENTS.WHITEBOARD_STATE_CHANGED, this.onWhiteboardStateChanged.bind(this));
        }
        
        /**
         * Wait for container to appear using polling (on-demand)
         * CRITICAL: Cannot use MutationObserver because on iPad the container
         * already exists in DOM, it just takes time to have valid dimensions.
         * Observer would never fire because there's no DOM mutation.
         * 
         * @param {string} pageKey - Page key to render when container appears
         */
        waitForContainer(pageKey) {
            const startTime = Date.now();
            const timeout = 10000; // 10 seconds max wait (iPad can be slow)
            const pollInterval = 200; // Check every 200ms
            
            const checkContainer = () => {
                const container = this.getActiveSlideContainer();
                
                if (container) {
                    // Success - container ready
                    const waitTime = Date.now() - startTime;
                    console.log('[LearnPad Board] Container ready after', waitTime + 'ms, rendering boards...');
                    // Call renderAllBoards directly, don't use setCurrentPage
                    // because it has early return check that prevents re-render
                    this.renderAllBoards();
                    // Hide skeleton after successful render
                    this.hideSkeletonForPage(pageKey);
                } else if (Date.now() - startTime > timeout) {
                    // Timeout - give up
                    console.warn('[LearnPad Board] Container never ready after', timeout + 'ms, giving up');
                } else {
                    // Keep checking
                    setTimeout(checkContainer, pollInterval);
                }
            };
            
            // Start polling
            setTimeout(checkContainer, pollInterval);
        }

        // ==================== Page Management ====================

        /**
         * Set current page and re-render boards
         * @param {string} pageKey - Page key (e.g., 'slide1')
         * @param {number} retryCount - Internal retry counter (0 = initial, 1-3 = retries)
         */
        setCurrentPage(pageKey, retryCount = 0) {
            console.log('[LearnPad Board] setCurrentPage called with:', pageKey, '(previous:', this.currentPage + ', retry:', retryCount + ')');
            
            if (this.currentPage === pageKey && retryCount === 0) {
                return; // No change (skip check for retries)
            }
            
            this.currentPage = pageKey;
            
            // Show skeleton on first attempt (help user know boards are loading)
            if (retryCount === 0) {
                this.showSkeletonForPage(pageKey);
            }
            
            // iPad/Tablet may not have container ready yet
            // Try to render immediately, if fails, schedule retry with exponential backoff
            const rendered = this.renderAllBoards();
            
            if (!rendered && retryCount < 3) {
                // Exponential backoff: 300ms, 600ms, 1200ms
                const delay = 300 * Math.pow(2, retryCount);
                console.log('[LearnPad Board] Container not ready, scheduling retry', retryCount + 1, 'in', delay + 'ms...');
                setTimeout(() => {
                    this.setCurrentPage(pageKey, retryCount + 1);
                }, delay);
            } else if (!rendered) {
                // All retries failed, start polling for container (on-demand)
                console.warn('[LearnPad Board] Failed to render after 3 retries, starting container polling (10s timeout)...');
                this.waitForContainer(pageKey);
            } else {
                // Successfully rendered - hide skeleton
                this.hideSkeletonForPage(pageKey);
            }
        }

        /**
         * Get current page key
         * @returns {string|null}
         */
        getCurrentPage() {
            return this.currentPage;
        }

        // ==================== Container Access ====================

        /**
         * Get active slide container
         * Tries .presentation-container first (full presentation area), falls back to #playerView
         * 
         * CRITICAL: On iPad/Safari/WebView, elements may exist in DOM but have zero dimensions
         * during initial load. We return the element even with zero dimensions and let the
         * retry/polling mechanism handle waiting for valid dimensions.
         * 
         * @returns {HTMLElement|null}
         */
        getActiveSlideContainer() {
            // Strategy 1: Use .presentation-container (full presentation area)
            const presentationContainer = document.querySelector(C.SELECTORS.PRESENTATION_CONTAINER);
            if (presentationContainer) {
                // Return immediately - don't check dimensions here
                // The caller (renderAllBoards) will fail gracefully if dimensions are invalid
                // and retry mechanism will handle waiting for valid layout
                return presentationContainer;
            }
            
            // Strategy 2: Fallback to #playerView
            const playerView = document.querySelector(C.SELECTORS.PLAYER_VIEW);
            if (playerView) {
                console.log('[LearnPad Board] Using #playerView as board container (fallback)');
                return playerView;
            }
            
            return null;
        }

        // ==================== Board Creation ====================

        /**
         * Create new board
         * Delegates to storage, rendering handled by event listener
         * 
         * Task #4: Check disclaimer consent before creating board
         * - Check localStorage first (14-day expiry, userId validation)
         * - If no consent → call API to check
         * - If API requires consent (status !== 0) → show modal and wait
         * - Only create board after consent is given
         * 
         * Copyright Registration:
         * - After creating board → call registerCopyrightRiskMedia
         * - Save returned copyrightRefCode as page's originalRefCode
         * - Matches Aksorn Tool behavior (whiteboardStore.ts addPage method)
         * 
         * @param {number} x - X position (percentage)
         * @param {number} y - Y position (percentage)
         * @param {string} name - Board name
         * @returns {Promise<object|null>} Created board object or null if cancelled
         */
        async createBoard(x, y, name) {
            if (!this.currentPage) {
                console.warn('[LearnPad Board] No current page set');
                return null;
            }

            // Create board immediately (disclaimer check moved to whiteboard.js)
            const board = this.storage.createBoard(this.currentPage, x, y, name);

            // Register copyright after creating board
            await this.registerBoardCopyright(board);

            return board;
        }

        /**
         * Register copyright for newly created board
         * Calls registerCopyrightRiskMedia API and saves originalRefCode to first page
         * 
         * @param {object} board - Board object to register
         * @returns {Promise<void>}
         */
        async registerBoardCopyright(board) {
            const auth = window.LearnpadAuth;
            const disclaimerService = window.LearnpadDisclaimer;

            // Check if disclaimer system is available
            if (!auth || !disclaimerService) {
                return;
            }

            const config = auth.getDisclaimerConfig();
            const userId = auth.getUserId();

            // Check if disclaimer is configured
            if (!config.consentType || !config.clientId || !config.bookName || !userId) {
                return;
            }

            // Get first page (created with board)
            const firstPageId = board.pageOrder?.[0];
            if (!firstPageId || !board.pages?.[firstPageId]) {
                return;
            }

            const firstPage = board.pages[firstPageId];

            try {
                // Call copyright registration API
                const response = await disclaimerService.registerCopyrightRiskMedia({
                    consentType: config.consentType,
                    clientId: config.clientId,
                    userId: userId,
                    bookName: config.bookName,
                    mediaName: firstPage.name || board.whiteboardName,
                    mediaRefCode: firstPageId, // Use page ID as mediaRefCode
                    originalRefCode: firstPage.originalRefCode || null
                });

                // Check API response
                if (response.Result?.status === 0 && response.Data?.copyrightRefCode) {
                    // Save copyrightRefCode as originalRefCode
                    firstPage.originalRefCode = response.Data.copyrightRefCode;
                    this.storage.saveToLocalStorage();

                    console.warn('[LearnPad Board] Copyright registered:', {
                        pageId: firstPageId,
                        originalRefCode: response.Data.copyrightRefCode
                    });
                } else {
                    console.warn('[LearnPad Board] Copyright registration failed:', response);
                }
            } catch (error) {
                console.error('[LearnPad Board] Failed to register copyright:', error);
                // Don't block board creation on copyright registration failure
            }
        }

        /**
         * Check disclaimer consent (Task #4)
         * Returns true if user has valid consent or consent not required
         * Returns false if user declined or closed modal
         */
        async checkDisclaimerConsent() {
            const auth = window.LearnpadAuth;
            const disclaimerService = window.LearnpadDisclaimer;
            const disclaimerModal = window.LearnpadDisclaimerModal;

            // Check if disclaimer system is available
            if (!auth || !disclaimerService || !disclaimerModal) {
                // Disclaimer system not initialized, allow board creation
                return true;
            }

            const config = auth.getDisclaimerConfig();
            const userId = auth.getUserId();

            // Check if disclaimer is configured
            if (!config.consentType || !userId) {
                // No disclaimer config, allow board creation
                return true;
            }

            // 1. Check localStorage first (with expiry and userId validation)
            if (this.storage.hasDisclaimerConsent()) {
                // Valid consent in localStorage
                return true;
            }

            // 2. No valid localStorage consent → call API
            try {
                const response = await disclaimerService.checkDisclaimerConsent({
                    consentType: config.consentType,
                    userId: userId
                });

                // Check API response
                if (response.Result.status === 0) {
                    // User already consented (verified by API)
                    // Save to localStorage for future checks
                    if (response.Data?.consentId) {
                        const recheckDays = response.Data.recheckConsentDay || 14;
                        this.storage.saveDisclaimerConsent(
                            response.Data.consentId,
                            userId,
                            recheckDays
                        );
                    }
                    return true;
                } else {
                    // status !== 0 → User needs to accept disclaimer
                    if (!response.Data?.consentId || !response.Data?.disclaimerMessage) {
                        console.error('[LearnPad Board] Invalid disclaimer data from API:', response);
                        return true; // Allow board creation if API data is invalid
                    }

                    // Show modal and wait for user response
                    const accepted = await this.showDisclaimerModalAndWait(response.Data);
                    return accepted;
                }
            } catch (error) {
                console.error('[LearnPad Board] Failed to check disclaimer consent:', error);
                // On API error, allow board creation (don't block user)
                return true;
            }
        }

        /**
         * Show disclaimer modal and wait for user response (Task #4)
         * Returns promise that resolves when user accepts or closes modal
         */
        showDisclaimerModalAndWait(disclaimerData) {
            return new Promise((resolve) => {
                const disclaimerModal = window.LearnpadDisclaimerModal;

                // Show modal with callback
                disclaimerModal.show(
                    {
                        consentId: disclaimerData.consentId,
                        th: disclaimerData.disclaimerMessage.th,
                        en: disclaimerData.disclaimerMessage.en
                    },
                    () => {
                        // User accepted - resolve true
                        resolve(true);
                    }
                );

                // Note: If user closes modal without accepting, 
                // they'll need to accept next time they try to create a board
                // For now, we don't detect modal close (no onClose callback)
                // So we resolve(false) after timeout or never resolve
                // The modal will block them until they accept
            });
        }

        // ==================== Rendering ====================

        /**
         * Render all boards for current page
         * @returns {boolean} - Returns true if rendered successfully, false if container not ready
         */
        renderAllBoards() {
            const container = this.getActiveSlideContainer();
            if (!container || !this.currentPage) {
                console.warn('[LearnPad Board] Cannot render - container:', !!container, 'currentPage:', this.currentPage);
                return false; // Return false to indicate render failed
            }
            
            // Check if container has valid dimensions (iPad may return element with 0x0 size)
            const rect = container.getBoundingClientRect();
            if (rect.width === 0 || rect.height === 0) {
                console.warn('[LearnPad Board] Container exists but has zero dimensions (', rect.width, 'x', rect.height, '), waiting for layout...');
                return false; // Container not ready yet
            }

            // Clear existing board elements
            this.boards.forEach(element => {
                if (element && element.parentNode) {
                    element.parentNode.removeChild(element);
                }
            });
            this.boards.clear();

            // Get boards for current page from storage
            // storage.getBoardsByPage() already filters by assetId
            const boards = this.storage.getBoardsByPage(this.currentPage);
            
            // Render each board
            boards.forEach(board => {
                this.renderBoard(board, container);
            });
            
            return true; // Return true to indicate successful render
        }

        /**
         * Render single board
         * @param {object} board - Board object from storage
         * @param {HTMLElement} [container] - Optional container override
         */
        renderBoard(board, container) {
            console.log('[LearnPad Board] renderBoard called for:', board.boardId, board.whiteboardName);
            
            // Get container if not provided
            if (!container) {
                container = this.getActiveSlideContainer();
            }
            
            if (!container) {
                console.error('[LearnPad Board] No container for rendering');
                return;
            }
            
            // Create board element
            const boardElement = this.createBoardElement(board, container);
            console.log('[LearnPad Board] Created board element:', boardElement);
            
            // Append to container
            container.appendChild(boardElement);
            console.log('[LearnPad Board] Appended to container');
            
            // Track in map
            this.boards.set(board.boardId, boardElement);
            
            // Attach drag handlers
            console.log('[LearnPad Board] Attaching drag listeners...');
            this.attachDragListeners(boardElement, board, container);
            console.log('[LearnPad Board] Drag listeners attached successfully');
        }

        /**
         * Create board DOM element
         * @param {object} board - Board data
         * @param {HTMLElement} container - Container element
         * @returns {HTMLElement}
         */
        createBoardElement(board, container) {
            const containerRect = container.getBoundingClientRect();
            const pinSize = this.calculatePinSize(containerRect.width);
            
            // Check inactive state for cursor
            const inactiveState = this.storage.getInactiveWhiteboard();
            const isBlocked = inactiveState.isActive && inactiveState.boardId !== board.boardId;
            
            // Create pin container
            const boardDiv = document.createElement('div');
            boardDiv.className = C.CSS_CLASSES.BOARD_PIN;
            boardDiv.id = 'board_' + board.boardId;
            boardDiv.setAttribute('data-board-id', board.boardId);
            
            // Styling with proper cursor based on inactive state
            Object.assign(boardDiv.style, {
                position: 'absolute',
                left: `${(board.position.x / 100) * containerRect.width}px`,
                top: `${(board.position.y / 100) * containerRect.height}px`,
                width: `${pinSize}px`,
                height: `${pinSize}px`,
                cursor: isBlocked ? 'not-allowed' : 'grab',
                touchAction: 'none',
                userSelect: 'none',
                WebkitUserSelect: 'none', // Safari/iOS
                WebkitTouchCallout: 'none', // iOS long-press menu
                WebkitTapHighlightColor: 'transparent', // Remove tap highlight
                MozUserSelect: 'none', // Firefox
                msUserSelect: 'none', // IE/Edge
                zIndex: C.BOARD.Z_INDEX.toString(),
                willChange: 'transform' // Optimize repaints
            });
            
            // Create icon
            const img = document.createElement('img');
            img.src = C.UI.BOARD_ICON_PATH;
            img.alt = board.whiteboardName;
            Object.assign(img.style, {
                width: '100%',
                height: 'auto',
                pointerEvents: 'none',
                userSelect: 'none',
                WebkitUserDrag: 'none', // Prevent drag on WebKit (Safari, Chrome)
                WebkitTouchCallout: 'none' // Prevent iOS context menu
            });
            img.draggable = false;
            
            // Prevent drag events on image
            img.addEventListener('dragstart', (e) => e.preventDefault());
            img.addEventListener('contextmenu', (e) => e.preventDefault());
            
            boardDiv.appendChild(img);
            
            // Add tooltip
            this.addTooltip(boardDiv, board.whiteboardName);
            
            return boardDiv;
        }

        /**
         * Add tooltip to board element
         * Tooltip shows:
         * - During drag (both touch and mouse)
         * - On hover (non-touch only, when not dragging)
         * 
         * @param {HTMLElement} element - Board element
         * @param {string} text - Tooltip text (full text with word wrap)
         */
        addTooltip(element, text) {
            const tooltip = document.createElement('div');
            tooltip.className = C.CSS_CLASSES.TOOLTIP;
            
            // Show full text (no truncation, matches Aksorn Tool behavior)
            tooltip.textContent = text;
            
            Object.assign(tooltip.style, {
                position: 'absolute',
                bottom: '120%',
                left: '50%',
                transform: 'translateX(-50%)',
                backgroundColor: 'rgba(0, 0, 0, 0.8)',
                color: 'white',
                padding: '5px 10px',
                borderRadius: '4px',
                fontSize: '12px',
                whiteSpace: 'normal',
                wordWrap: 'break-word',
                maxWidth: '250px',
                width: 'max-content', // Force max-width to apply (fixes Smart-PPT's global position:absolute override)
                textAlign: 'left',
                pointerEvents: 'none',
                opacity: '0',
                transition: 'opacity 0.2s',
                zIndex: '1000'
            });
            
            element.appendChild(tooltip);

            // Show on hover (non-touch devices only, and not while dragging)
            if (!this.isTouchDevice) {
                element.addEventListener('mouseenter', () => {
                    // Only show if not currently dragging any item
                    if (!this.isDragging) {
                        tooltip.style.opacity = '1';
                    }
                });
                element.addEventListener('mouseleave', () => {
                    // Hide unless we're dragging this specific element
                    if (!this.activeDragItem || this.activeDragItem.element !== element) {
                        tooltip.style.opacity = '0';
                    }
                });
            }
            // Note: Tooltip during drag is handled in drag handlers
        }

        /**
         * Calculate pin size based on container dimensions
         * Minimum 30px for touch targets
         * @param {number} containerWidth - Container width in pixels
         * @returns {number} Pin size in pixels
         */
        calculatePinSize(containerWidth) {
            const baseSize = (containerWidth * C.BOARD.PIN_SIZE_PERCENTAGE) / 100;
            return baseSize < 30 ? 30 : baseSize;
        }

        // ==================== Drag & Drop ====================

        /**
         * Attach drag event listeners to board element
         * Supports both touch and mouse events
         * Matches reference behavior:
         * - 8px threshold before drag
         * - Tooltip visible during drag
         * - Proper click/drag distinction
         * - Cursor updates based on state
         * 
         * @param {HTMLElement} element - Board element
         * @param {object} board - Board data
         * @param {HTMLElement} container - Container element
         */
        attachDragListeners(element, board, container) {
            console.log('[LearnPad Board] attachDragListeners called - isTouchDevice:', this.isTouchDevice);
            
            const startEvent = this.isTouchDevice ? 'touchstart' : 'mousedown';
            const moveEvent = this.isTouchDevice ? 'touchmove' : 'mousemove';
            const endEvent = this.isTouchDevice ? 'touchend' : 'mouseup';
            
            console.log('[LearnPad Board] Events:', { startEvent, moveEvent, endEvent });

            let startX, startY, hasMoved = false;

            const handleStart = (e) => {
                console.log('[LearnPad Board] handleStart triggered!', e.type);

                // Check if another whiteboard is active (block interaction)
                const inactiveState = this.storage.getInactiveWhiteboard();
                if (inactiveState.isActive && inactiveState.boardId !== board.boardId) {
                    return; // Block interaction - cursor already shows 'not-allowed'
                }

                e.preventDefault();
                
                // Disable default drag ghost image
                if (e.dataTransfer) {
                    e.dataTransfer.effectAllowed = 'none';
                    // Create transparent drag image to hide default ghost
                    const emptyImg = document.createElement('img');
                    emptyImg.src = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
                    e.dataTransfer.setDragImage(emptyImg, 0, 0);
                }
                
                const point = this.getEventPoint(e);
                startX = point.x;
                startY = point.y;
                hasMoved = false;

                element.style.cursor = 'grabbing';
                element.style.transition = 'none'; // Disable transition during drag
                this.isDragging = true;
                this.activeDragItem = { element, board, startX, startY };

                document.addEventListener(moveEvent, handleMove, { passive: false });
                document.addEventListener(endEvent, handleEnd, { once: true });
            };

            const handleMove = (e) => {
                if (!this.isDragging) return;
                
                e.preventDefault();
                const point = this.getEventPoint(e);
                const deltaX = point.x - startX;
                const deltaY = point.y - startY;

                // Check drag threshold (8px distance - matches @dnd-kit activationConstraint)
                if (!hasMoved && (Math.abs(deltaX) > C.BOARD.DRAG_THRESHOLD || 
                                 Math.abs(deltaY) > C.BOARD.DRAG_THRESHOLD)) {
                    hasMoved = true;
                    // Show tooltip when drag actually starts
                    const tooltip = element.querySelector('.' + C.CSS_CLASSES.TOOLTIP);
                    if (tooltip) {
                        tooltip.style.opacity = '1';
                    }
                }

                if (hasMoved) {
                    const containerRect = container.getBoundingClientRect();
                    
                    // DEBUG: Log container dimensions
                    if (!this._loggedContainerSize) {
this._loggedContainerSize = true;
                    }
                    
                    const currentLeft = parseFloat(element.style.left);
                    const currentTop = parseFloat(element.style.top);
                    
                    let newLeft = currentLeft + deltaX;
                    let newTop = currentTop + deltaY;

                    // Constrain to container bounds - icon must stay completely inside
                    const pinSize = this.calculatePinSize(containerRect.width);
                    
                    // No overflow: 0 <= left <= containerWidth - pinSize
                    newLeft = Math.max(0, Math.min(newLeft, containerRect.width - pinSize));
                    newTop = Math.max(0, Math.min(newTop, containerRect.height - pinSize));

                    element.style.left = newLeft + 'px';
                    element.style.top = newTop + 'px';

                    startX = point.x;
                    startY = point.y;
                }
            };

            const handleEnd = () => {
                document.removeEventListener(moveEvent, handleMove);
                
                // Restore cursor based on inactive state
                const inactiveState = this.storage.getInactiveWhiteboard();
                const isBlocked = inactiveState.isActive && inactiveState.boardId !== board.boardId;
                element.style.cursor = isBlocked ? 'not-allowed' : 'grab';
                
                // Re-enable transitions after drag completes
                element.style.transition = '';
                
                this.isDragging = false;

                // Hide tooltip after drag ends
                const tooltip = element.querySelector('.' + C.CSS_CLASSES.TOOLTIP);
                if (tooltip) {
                    tooltip.style.opacity = '0';
                }

                if (hasMoved) {
                    // Save new position to storage
                    const containerRect = container.getBoundingClientRect();
                    const left = parseFloat(element.style.left);
                    const top = parseFloat(element.style.top);
                    
                    const percentX = (left / containerRect.width) * 100;
                    const percentY = (top / containerRect.height) * 100;
                    
                    this.storage.setPositionWhiteboard(percentX, percentY, board.boardId);
                    
                    // Set flag to prevent click handler (cleared on next frame)
                    this.justDragged = true;
                    requestAnimationFrame(() => {
                        this.justDragged = false;
                    });
                } else {
                    // Click/tap detected (no movement past threshold)
                    // Only trigger click if not in middle of drag operation
                    if (!this.justDragged) {
                        this.handleBoardClick(board);
                    }
                }

                this.activeDragItem = null;
            };

            console.log('[LearnPad Board] Adding event listener:', startEvent, 'to element:', element);
            element.addEventListener(startEvent, handleStart, { passive: false });
            console.log('[LearnPad Board] Event listener added successfully');
        }

        /**
         * Get point from event (mouse or touch)
         * Uses pageX/pageY for better accuracy with pen/stylus on tablets
         * @param {Event} e - Mouse or Touch event
         * @returns {object} {x, y}
         */
        getEventPoint(e) {
            if (e.touches && e.touches.length > 0) {
                return {
                    x: e.touches[0].pageX,
                    y: e.touches[0].pageY
                };
            }
            return {
                x: e.pageX || e.clientX,
                y: e.pageY || e.clientY
            };
        }

        /**
         * Handle board click (not drag)
         * Dispatches event to open whiteboard
         * 
         * @param {object} board - Board data
         */
        handleBoardClick(board) {
            // Check if whiteboard is already active
            const inactiveState = this.storage.getInactiveWhiteboard();
            // If a different whiteboard is already active, ignore click
            if (inactiveState.isActive && inactiveState.boardId !== board.boardId) {
                console.warn('[LearnPad Board] Different whiteboard already active:', inactiveState.boardId, '- ignoring click');
                return;
            }
            
            // If the same board is already open, allow re-opening
            if (inactiveState.isActive && inactiveState.boardId === board.boardId) {
}
            
            // Set whiteboard active state
            this.storage.setInactiveWhiteboard({
                isActive: true,
                pageId: board.keyPage,
                boardId: board.boardId
            });
// Dispatch event for whiteboard module to handle
            const event = new CustomEvent(C.EVENTS.OPEN_WHITEBOARD, {
                detail: { board }
            });
window.dispatchEvent(event);
}

        // ==================== Event Handlers ====================

        /**
         * Handle board created event from storage
         * CRITICAL: Must check if container is ready before rendering
         * On iPad, container may take time to have valid dimensions
         * @param {object} board - Created board
         */
        onBoardCreated(board) {
            if (board.keyPage !== this.currentPage) {
                return; // Board not on current page
            }
            
            const container = this.getActiveSlideContainer();
            if (container) {
                // Container ready, render immediately
                this.renderBoard(board, container);
            } else {
                // Container not ready, wait for it (with retry)
                console.log('[LearnPad Board] Container not ready for new board, retrying...');
                this.retryRenderBoard(board, 0);
            }
        }
        
        /**
         * Retry rendering board with exponential backoff
         * Used when container is not ready for onBoardCreated event
         * @param {object} board - Board to render
         * @param {number} retryCount - Current retry count
         */
        retryRenderBoard(board, retryCount) {
            if (retryCount >= 3) {
                console.warn('[LearnPad Board] Failed to render board after 3 retries, starting polling...');
                this.pollRenderBoard(board);
                return;
            }
            
            const delay = 300 * Math.pow(2, retryCount); // 300ms, 600ms, 1200ms
            setTimeout(() => {
                const container = this.getActiveSlideContainer();
                if (container) {
                    console.log('[LearnPad Board] Container ready after retry', retryCount + 1);
                    this.renderBoard(board, container);
                } else {
                    this.retryRenderBoard(board, retryCount + 1);
                }
            }, delay);
        }
        
        /**
         * Poll for container and render board when ready
         * @param {object} board - Board to render
         */
        pollRenderBoard(board) {
            const startTime = Date.now();
            const timeout = 10000;
            const pollInterval = 200;
            
            const checkContainer = () => {
                const container = this.getActiveSlideContainer();
                
                if (container) {
                    console.log('[LearnPad Board] Container ready after polling (waited', Date.now() - startTime + 'ms)');
                    // Render with explicit container parameter
                    this.renderBoard(board, container);
                } else if (Date.now() - startTime > timeout) {
                    console.error('[LearnPad Board] Container never ready after 10s, giving up on board:', board.boardId);
                } else {
                    setTimeout(checkContainer, pollInterval);
                }
            };
            
            setTimeout(checkContainer, pollInterval);
        }

        /**
         * Handle board removed event from storage
         * @param {object} board - Removed board
         */
        onBoardRemoved(board) {
            const element = this.boards.get(board.boardId);
            if (element && element.parentNode) {
                element.parentNode.removeChild(element);
            }
            this.boards.delete(board.boardId);
        }

        /**
         * Handle board moved event from storage
         * @param {object} board - Moved board
         */
        onBoardMoved(board) {
            // Only update if not currently being dragged
            if (this.activeDragItem && this.activeDragItem.board.boardId === board.boardId) {
                return;
            }
            
            const element = this.boards.get(board.boardId);
            if (element) {
                const container = this.getActiveSlideContainer();
                if (container) {
                    const containerRect = container.getBoundingClientRect();
                    element.style.left = (board.position.x / 100) * containerRect.width + 'px';
                    element.style.top = (board.position.y / 100) * containerRect.height + 'px';
                }
            }
        }

        /**
         * Update cursor states for all board pins based on inactive state
         * Called when whiteboard is opened/closed
         */
        updateBoardCursors() {
            const inactiveState = this.storage.getInactiveWhiteboard();
            
            this.boards.forEach((element, boardId) => {
                // Don't update if currently dragging this element
                if (this.activeDragItem && this.activeDragItem.board.boardId === boardId) {
                    return;
                }
                
                const isBlocked = inactiveState.isActive && inactiveState.boardId !== boardId;
                element.style.cursor = isBlocked ? 'not-allowed' : 'grab';
            });
        }

        /**
         * Handle whiteboard state changed event from storage
         * Updates cursor states when inactive state changes
         * @param {object} inactiveState - New inactive state
         */
        onWhiteboardStateChanged(inactiveState) {
            this.updateBoardCursors();
        }
        
        // ==================== Loading Skeleton ====================
        
        /**
         * Show skeleton loaders for expected board positions
         * Helps user know boards are loading (especially on slow devices)
         * @param {string} pageKey - Page key
         */
        showSkeletonForPage(pageKey) {
            const container = this.getActiveSlideContainer();
            if (!container) return;
            
            // Get boards for this page from storage
            const boards = this.storage.getBoardsByPage(pageKey);
            if (boards.length === 0) return; // No boards to show skeleton for
            
            // Remove old skeletons
            this.hideSkeletonForPage(pageKey);
            
            const containerRect = container.getBoundingClientRect();
            const skeletonElements = [];
            
            // Create skeleton for each board
            boards.forEach(board => {
                const skeleton = document.createElement('div');
                skeleton.className = 'learnpad-board-skeleton';
                skeleton.setAttribute('data-skeleton-page', pageKey);
                skeleton.setAttribute('data-skeleton-board', board.boardId);
                
                // Position skeleton at board position
                const left = (board.position.x / 100) * containerRect.width;
                const top = (board.position.y / 100) * containerRect.height;
                
                skeleton.style.left = left + 'px';
                skeleton.style.top = top + 'px';
                
                container.appendChild(skeleton);
                skeletonElements.push(skeleton);
            });
            
            this.skeletons.set(pageKey, skeletonElements);
        }
        
        /**
         * Hide skeleton loaders for page
         * @param {string} pageKey - Page key
         */
        hideSkeletonForPage(pageKey) {
            const skeletonElements = this.skeletons.get(pageKey);
            if (!skeletonElements) return;
            
            // Remove from DOM
            skeletonElements.forEach(el => {
                if (el && el.parentNode) {
                    el.parentNode.removeChild(el);
                }
            });
            
            this.skeletons.delete(pageKey);
        }

        // ==================== Cleanup ====================

        /**
         * Destroy board manager
         * Remove all board elements
         */
        destroy() {
            this.boards.forEach(element => {
                if (element && element.parentNode) {
                    element.parentNode.removeChild(element);
                }
            });
            this.boards.clear();
            this.currentPage = null;
}
    }

    // Export to global
    window.LearnpadBoardManager = LearnpadBoardManager;
})(window);
