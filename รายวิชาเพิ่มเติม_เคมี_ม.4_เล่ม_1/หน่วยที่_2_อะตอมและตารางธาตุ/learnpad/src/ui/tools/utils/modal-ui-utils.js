/**
 * LearnPad Modal & UI Management Utilities
 * 
 * This mixin provides modal creation and UI management methods:
 * - createModal(): Main modal overlay and container setup
 * - createHeader(): Header with page dropdown, board name, action buttons
 * - createFloatingToolbar(): Expandable toolbar with all tools
 * - createCanvasArea(): Canvas element and wrapper creation
 * 
 * Usage:
 *   Object.assign(this, window.LearnpadModalUIUtils);
 * 
 * All methods have access to:
 *   this.overlay, this.modal, this.canvas, this.ctx
 *   this.currentTool, this.toolbarExpanded, this.lineWidth, this.alpha
 *   this.activeBoard, this.storage, this.labels
 *   this.createHeader(), this.createCanvasArea(), this.createFloatingToolbar()
 *   this.resizeCanvas(), this.loadCanvasData(), this.updateToolButtons()
 *   this.closeWhiteboard(), this.deselectText(), this.undo(), this.redo()
 *   this.getCurrentPageName(), this.getPageCount(), this.populateBoardNameAndLearnPadId()
 *   this.showAddPageModal(), this.showDeletePageModal()
 *   this.createHeaderButton(), this.createLanguageSwitcher(), this.createLastSavedBadge()
 *   this.createDivider(), this.attachModalDrag()
 *   this.renderPageList()
 *   this.createToolbarIconBtn(), this.createColorPickerPanel(), this.createToolbarSeparator()
 *   this.toggleStrokeDropdown(), this.updateColorPanelVisibility()
 *   this.createTextShape(), this.createLinkShape(), this.createVideoShape()
 *   this.createImageUploadBtnForToolbar()
 *   this.clearCanvas(), this.redrawCanvas()
 *   window.LearnpadConstants (C), window.learnpadExport
 * 
 * Phase: 17
 * Total lines extracted: 740 lines
 */

window.LearnpadModalUIUtils = {

    /**
     * Create main modal overlay and container
     * Sets up fullscreen modal with header, canvas area, toolbar
     * Attaches keyboard shortcuts and resize handlers
     * Lines: 109 (291-399)
     */
    createModal() {
        // Overlay
        const overlay = document.createElement('div');
        overlay.className = 'learnpad-wb-overlay';
        overlay.id = 'learnpad-whiteboard-overlay';
        this.overlay = overlay;
        
        // Container
        const container = document.createElement('div');
        container.className = 'learnpad-wb-container';
        this.modal = container;
        
        // Fullscreen modal
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        this.modalPosition = { x: 0, y: 0 };
        
        Object.assign(container.style, {
            left: '0',
            top: '0',
            width: '100vw',
            height: '100vh'
        });
        
        // Header
        const header = this.createHeader();
        container.appendChild(header);
        
        // Canvas area (full height, toolbar will overlay)
        const canvasArea = this.createCanvasArea();
        container.appendChild(canvasArea);
        
        // Video overlay container (for iframe overlays)
        const videoOverlay = document.createElement('div');
        videoOverlay.className = 'learnpad-video-overlay-container';
        videoOverlay.style.cssText = `
            position: absolute;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            pointer-events: none;
            z-index: 10;
        `;
        this.videoOverlayContainer = videoOverlay;
        canvasArea.appendChild(videoOverlay);
        
        // Floating Toolbar (overlay on canvas)
        const toolbar = this.createFloatingToolbar();
        container.appendChild(toolbar);
        
        overlay.appendChild(container);
        document.body.appendChild(overlay);
        
        // Prevent body scroll
        document.body.style.overflow = 'hidden';
        
        // Close on overlay click
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) {
                this.closeWhiteboard();
            }
        });
        
        // Close context menu on Escape key
        // Add keyboard shortcuts for Undo/Redo
        document.addEventListener('keydown', (e) => {
            // Check if whiteboard is open and visible
            if (!this.modal || !document.body.contains(this.modal)) {
                return;
            }
            
            if (e.key === 'Escape') {
                this.deselectText();
            }
            
            // Ctrl+Z = Undo, Ctrl+Y = Redo
            if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z') {
                e.preventDefault();
                if (this.canUndo()) {
                    this.undo();
                }
            }
            
            if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'y') {
                e.preventDefault();
                if (this.canRedo()) {
                    this.redo();
                }
            }
        });
        
        // Resize canvas
        requestAnimationFrame(() => {
            this.resizeCanvas();
            // Update UI to show default pen tool as active
            this.updateToolButtons();
            this.updateColorPanelVisibility();
            
            // Load canvas data after resize is complete
            // This ensures shapes are rendered with correct canvas dimensions
            if (this.activeBoard) {
                this.loadCanvasData();
            }
        });
        
        window.addEventListener('resize', () => this.resizeCanvas());
    },

    /**
     * Create header with page dropdown, board name, action buttons
     * Includes page navigation, add/delete page, language switcher, close button
     * Lines: 248 (400-647)
     */
    createHeader() {
        const header = document.createElement('div');
        header.className = 'learnpad-wb-header draggable-handle';
        
        // Left side: Page dropdown + Board name
        const leftSide = document.createElement('div');
        leftSide.className = 'learnpad-wb-header-left';
        
        // Page dropdown container
        const dropdownContainer = document.createElement('div');
        dropdownContainer.className = 'learnpad-wb-dropdown-container';
        
        // Dropdown button (shows current page)
        const dropdownBtn = document.createElement('button');
        dropdownBtn.type = 'button';
        dropdownBtn.className = 'learnpad-wb-dropdown-btn cancel-drag';
        
        // Board icon
        const boardIcon = document.createElement('img');
        boardIcon.src = './learnpad/images/assets-board-red.svg';
        boardIcon.alt = 'board';
        boardIcon.width = 16;
        boardIcon.height = 16;
        boardIcon.style.flexShrink = '0';
        dropdownBtn.appendChild(boardIcon);
        
        // Current page name
        const currentPageName = document.createElement('span');
        currentPageName.className = 'learnpad-wb-current-page-name';
        currentPageName.textContent = this.getCurrentPageName();
        currentPageName.title = this.getCurrentPageName(); // Tooltip
        dropdownBtn.appendChild(currentPageName);
        
        // Double-click/Double-tap on page name to rename current page
        // Support for desktop (dblclick) and touch devices (double-tap)
        let lastTapTime = 0;
        const doubleTapDelay = 300; // ms
        
        // TODO: Double-click to rename page (TEMPORARILY DISABLED)
        // currentPageName.addEventListener('dblclick', (e) => {
        //     e.stopPropagation();
        //     e.preventDefault();
        //     
        //     // Close dropdown before starting rename
        //     if (this._pageDropdownMenu) {
        //         this._pageDropdownMenu.style.display = 'none';
        //     }
        //     if (this._pageDropdownArrow) {
        //         this._pageDropdownArrow.style.transform = 'rotate(0deg)';
        //     }
        //     if (this._pageDropdownState) {
        //         this._pageDropdownState.isOpen = false;
        //     }
        //     isDropdownOpen = false;
        //     
        //     const pageId = this.activeBoard.currentPageId;
        //     const pageName = this.getCurrentPageName();
        //     this.startInlinePageRename(currentPageName, pageId, pageName);
        // });
        
        // TODO: Touch support for tablets (iPad, Huawei, etc.) - TEMPORARILY DISABLED
        // currentPageName.addEventListener('touchend', (e) => {
        //     const currentTime = new Date().getTime();
        //     const tapGap = currentTime - lastTapTime;
        //     
        //     if (tapGap < doubleTapDelay && tapGap > 0) {
        //         e.preventDefault();
        //         e.stopPropagation();
        //         
        //         // Close dropdown before starting rename
        //         if (this._pageDropdownMenu) {
        //             this._pageDropdownMenu.style.display = 'none';
        //         }
        //         if (this._pageDropdownArrow) {
        //             this._pageDropdownArrow.style.transform = 'rotate(0deg)';
        //         }
        //         if (this._pageDropdownState) {
        //             this._pageDropdownState.isOpen = false;
        //         }
        //         isDropdownOpen = false;
        //         
        //         const pageId = this.activeBoard.currentPageId;
        //         const pageName = this.getCurrentPageName();
        //         this.startInlinePageRename(currentPageName, pageId, pageName);
        //         lastTapTime = 0; // Reset
        //     } else {
        //         lastTapTime = currentTime;
        //     }
        // });
        
        // Dropdown arrow
        const arrow = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        arrow.setAttribute('width', '20');
        arrow.setAttribute('height', '20');
        arrow.setAttribute('viewBox', '0 0 24 24');
        arrow.setAttribute('fill', 'none');
        arrow.style.flexShrink = '0';
        arrow.style.transition = 'transform 0.2s';
        const arrowPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        arrowPath.setAttribute('d', 'M7 10L12 15L17 10');
        arrowPath.setAttribute('stroke', '#E63946');
        arrowPath.setAttribute('stroke-width', '2');
        arrowPath.setAttribute('stroke-linecap', 'round');
        arrowPath.setAttribute('stroke-linejoin', 'round');
        arrow.appendChild(arrowPath);
        dropdownBtn.appendChild(arrow);
        
        // Dropdown menu (hidden by default)
        const dropdownMenu = document.createElement('div');
        dropdownMenu.className = 'learnpad-wb-dropdown-menu';
        dropdownMenu.style.display = 'none';
        
        // Store references for page selection to close dropdown
        let isDropdownOpen = false;
        this._pageDropdownArrow = arrow;
        this._pageDropdownMenu = dropdownMenu;
        this._pageDropdownState = { isOpen: false };
        
        // Toggle dropdown
        dropdownBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            isDropdownOpen = !isDropdownOpen;
            this._pageDropdownState.isOpen = isDropdownOpen;
            dropdownMenu.style.display = isDropdownOpen ? 'block' : 'none';
            arrow.style.transform = isDropdownOpen ? 'rotate(180deg)' : 'rotate(0deg)';
            if (isDropdownOpen) {
                this.renderPageList(dropdownMenu);
            }
        });
        
        // Close dropdown when clicking outside
        const closeDropdown = (e) => {
            if (!dropdownContainer.contains(e.target)) {
                isDropdownOpen = false;
                dropdownMenu.style.display = 'none';
                arrow.style.transform = 'rotate(0deg)';
            }
        };
        document.addEventListener('click', closeDropdown);
        
        dropdownContainer.appendChild(dropdownBtn);
        dropdownContainer.appendChild(dropdownMenu);
        
        // Board name below dropdown
        const boardNameDiv = document.createElement('div');
        boardNameDiv.className = 'learnpad-wb-board-name';
        
        // TODO: FUTURE FEATURE - Enable Board Name Editing
        // Add double-click listener here to allow board name editing
        // Example implementation:
        /*
        boardNameDiv.addEventListener('dblclick', (e) => {
            if (e.target.closest('.learnpad-wb-board-name') && !e.target.closest('[title="คัดลอก LearnPad ID"]')) {
                // Create inline input similar to startInlinePageRename()
                // Call this.storage.updateBoardName(this.activeBoard.boardId, newName)
                // Update UI with this.updateHeaderUI()
            }
        });
        */
        
        // Populate board name and LearnPad ID (if exists)
        this.populateBoardNameAndLearnPadId(boardNameDiv);
        
        leftSide.appendChild(dropdownContainer);
        leftSide.appendChild(boardNameDiv);
        
        // Right side: Action buttons
        const rightSide = document.createElement('div');
        rightSide.className = 'learnpad-wb-header-right cancel-drag';
        
        // Last saved channel badge (before Add Page button)
        const lastSavedBadge = this.createLastSavedBadge();
        if (lastSavedBadge) {
            rightSide.appendChild(lastSavedBadge);
            
            // Divider after badge
            const divider1 = this.createDivider();
            rightSide.appendChild(divider1);
        }
        
        // Add page button (max pages per board)
        const C = window.LearnpadConstants;
        const addPageBtn = this.createHeaderButton(
            './learnpad/images/assets-plus-black.svg',
            this.labels.addPage,
            () => this.showAddPageModal(),
            () => this.getPageCount() >= C.WHITEBOARD.MAX_PAGES_PER_BOARD // disabled when >= max pages
        );
        // Update title attribute with dynamic message
        const updateAddPageTitle = () => {
            const pageCount = this.getPageCount();
            if (pageCount >= C.WHITEBOARD.MAX_PAGES_PER_BOARD) {
                // Replace {0} placeholder with MAX_PAGES_PER_BOARD value
                addPageBtn.title = this.labels.maxPagesReached.replace('{0}', C.WHITEBOARD.MAX_PAGES_PER_BOARD);
            } else {
                addPageBtn.title = this.labels.addPage;
            }
        };
        updateAddPageTitle();
        addPageBtn.updateTitle = updateAddPageTitle; // Store for later updates
        rightSide.appendChild(addPageBtn);
        
        // Divider
        const divider2 = this.createDivider();
        rightSide.appendChild(divider2);
        
        // Delete page button
        const deletePageBtn = this.createHeaderButton(
            './learnpad/images/assets-trash-whiteboard.svg',
            this.labels.deletePage,
            () => this.showDeletePageModal(),
            () => this.getPageCount() <= 1 || this.isPageLocked // disabled if last page OR locked
        );
        rightSide.appendChild(deletePageBtn);
        
        // Divider
        const divider3 = this.createDivider();
        rightSide.appendChild(divider3);
        
        // Language switcher
        const langSwitcher = this.createLanguageSwitcher();
        rightSide.appendChild(langSwitcher);
        
        // TODO: Fullscreen toggle - Hidden until user confirmation
        // const divider3 = this.createDivider();
        // rightSide.appendChild(divider3);
        // 
        // const fullscreenBtn = document.createElement('div');
        // fullscreenBtn.className = 'learnpad-wb-header-btn cancel-drag';
        // fullscreenBtn.innerHTML = '<img src="./learnpad/images/assets-expand-whiteboard.svg" alt="fullscreen" />';
        // fullscreenBtn.title = 'Toggle Fullscreen';
        // fullscreenBtn.addEventListener('click', () => {
        //     // Fullscreen toggle logic (if needed)
        // });
        // rightSide.appendChild(fullscreenBtn);
        
        // Close button
        const closeBtn = document.createElement('button');
        closeBtn.className = 'learnpad-wb-close-btn';
        closeBtn.innerHTML = '<img src="./learnpad/images/close.svg" alt="Close" style="width: 16px; height: 16px; pointer-events: none;">';
        closeBtn.title = 'Close';
        closeBtn.addEventListener('click', () => this.closeWhiteboard());
        rightSide.appendChild(closeBtn);
        
        header.appendChild(leftSide);
        header.appendChild(rightSide);
        
        // Store references for updates
        this.headerElements = {
            currentPageName,
            dropdownMenu,
            boardNameDiv,
            addPageBtn,  // Store for updateHeaderUI() to call updateState() and updateTitle()
            deletePageBtn,
            leftSide  // Store leftSide reference for LearnPad ID badge updates
        };
        
        // Attach drag handlers
        this.attachModalDrag(header);
        
        return header;
    },

    /**
     * Create floating toolbar with toggle and all tools
     * Includes collapsed view (2x2 grid) and expanded view (4 column grid)
     * Contains color picker, stroke selector, opacity slider
     * Lines: 367 (2120-2486)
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
            try {
                console.warn('[LearnPad Save] 🔵 Quick Save button clicked');
                
                // Quick Save: Check if has lastProvider + fileName
                const fileIO = window.LearnpadFileIO;
                if (!fileIO) {
                    console.error('[LearnPad Save] ❌ FileIO not available');
                    return;
                }
                
                const lastProvider = fileIO.getLastExportProvider();
                const lastFileName = fileIO.getLastFileName();
                
                console.warn('[LearnPad Save] 📋 lastProvider:', lastProvider, 'lastFileName:', lastFileName);
                
                // If no provider or no filename, open modal
                if (!lastProvider || !lastFileName) {
                    console.warn('[LearnPad Save] ⚠️ No provider or filename, opening modal');
                    window.learnpadExport?.openSaveModal('save');
                    return;
                }
                
                // Check authentication for cloud providers
                if (lastProvider === 'google-drive' && !window.LearnpadAuth?.google?.isLoggedIn()) {
                    console.warn('[LearnPad Save] ⚠️ Google Drive not logged in, opening modal');
                    window.learnpadExport?.openSaveModal('save');
                    return;
                }
                
                if (lastProvider === 'onedrive' && !window.LearnpadAuth?.onedrive?.isLoggedIn()) {
                    console.warn('[LearnPad Save] ⚠️ OneDrive not logged in, opening modal');
                    window.learnpadExport?.openSaveModal('save');
                    return;
                }
                
                // Quick Save: Save silently (no modal, but show progress)
                const exportManager = window.learnpadExport;
                if (!exportManager) {
                    console.error('[LearnPad Save] ❌ ExportManager not available');
                    return;
                }
                
                console.warn('[LearnPad Save] 🚀 Starting Quick Save...');
                
                // Set filename and channel
                exportManager.fileName = lastFileName;
                
                if (lastProvider === 'local') {
                    exportManager.selectedChannel = 0; // SaveChannels.LOCAL
                } else if (lastProvider === 'google-drive') {
                    exportManager.selectedChannel = 1; // SaveChannels.GDRIVE
                } else if (lastProvider === 'onedrive') {
                    exportManager.selectedChannel = 2; // SaveChannels.ONEDRIVE
                }
                
                console.warn('[LearnPad Save] 📞 Calling handleQuickSave()');
                
                // Call Quick Save handler (progress + toast only)
                await exportManager.handleQuickSave();
                
                console.warn('[LearnPad Save] ✅ Quick Save completed');
                
            } catch (err) {
                console.error('[LearnPad Save] ❌ Quick Save error:', err);
                // Show error toast
                if (window.LearnpadToastUtils) {
                    window.LearnpadToastUtils.showToast('เกิดข้อผิดพลาดในการบันทึก', 'error');
                }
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
        const C = window.LearnpadConstants;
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
     * Create canvas area with canvas element
     * Attaches drawing events
     * Lines: 16 (2843-2858)
     */
    createCanvasArea() {
        const area = document.createElement('div');
        area.className = 'learnpad-wb-canvas-area';
        
        this.canvas = document.createElement('canvas');
        this.canvas.className = 'learnpad-wb-canvas';
        this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
        
        area.appendChild(this.canvas);
        
        this.attachDrawingEvents();
        // Note: Keyboard shortcuts removed to prevent interference with text editor
        
        return area;
    }

};
