/**
 * LearnPad Helper UI Utilities - Phase 19
 * UI Creation + UI Updates + Canvas/Modal Helpers
 * 
 * Dependencies:
 * - window.LearnpadConstants (C)
 * - window.LearnpadLabels
 * - window.LearnpadAuth
 * - window.LearnpadFileIO
 * - this.storage
 * - this.labels
 * - this.activeBoard
 * - this.modal
 * - this.canvas
 * - this.currentColor
 * - this.currentTool
 * - this.headerElements
 * - this.isTouchDevice
 * - this.isDraggingModal
 * - this.modalDragStart
 * - this.modalPosition
 */

(function(window) {
    'use strict';

    const C = window.LearnpadConstants;

    window.LearnpadHelperUIUtils = {

        // ==================== UI Creation Helpers ====================

        /**
         * Create vertical divider for header
         * @returns {HTMLElement} Divider element
         */
        createDivider() {
            const divider = document.createElement('div');
            divider.className = 'learnpad-wb-header-divider';
            return divider;
        },

        /**
         * Create last saved channel badge
         * @returns {HTMLElement|null} Badge element or null if no last save
         */
        createLastSavedBadge() {
            // Get last export provider from fileIO
            const fileIO = window.LearnpadFileIO;
            if (!fileIO) return null;
            
            const lastProvider = fileIO.getLastExportProvider();
            if (!lastProvider) return null;
            
            // Map provider to icon and label
            const providerMap = {
                'local': {
                    icon: './learnpad/images/assets-this-pc.svg',
                    label: this.labels.localDevice
                },
                'google-drive': {
                    icon: './learnpad/images/assets-google-drive.svg',
                    label: this.labels.googleDrive
                },
                'onedrive': {
                    icon: './learnpad/images/assets-one-drive.svg',
                    label: this.labels.oneDrive
                }
            };
            
            const provider = providerMap[lastProvider];
            if (!provider) return null;
            
            // Create badge
            const badge = document.createElement('div');
            badge.className = 'learnpad-wb-last-saved-badge';
            badge.style.cssText = `
                display: inline-flex;
                align-items: center;
                gap: 8px;
                padding: 0px 12px;
                height: 30px;
                border-radius: 999px;
                border: 2px solid rgb(0, 153, 219);
                background: rgb(255, 255, 255);
                color: rgb(46, 47, 56);
                user-select: none;
                cursor: default;
            `;
            
            // Icon
            const icon = document.createElement('img');
            icon.src = provider.icon;
            icon.alt = provider.label;
            icon.width = 18;
            icon.height = 18;
            icon.style.cssText = 'display: block; flex-shrink: 0;';
            icon.draggable = false;
            icon.loading = 'lazy';
            
            // Label
            const label = document.createElement('span');
            label.className = 'learnpad-wb-badge-label';
            label.textContent = provider.label;
            label.style.cssText = 'font-size: 14px; line-height: 1; white-space: nowrap;';
            
            badge.appendChild(icon);
            badge.appendChild(label);
            
            return badge;
        },

        /**
         * Populate board name and LearnPad ID badge in the same div
         * @param {HTMLElement} boardNameDiv - The div to populate
         */
        populateBoardNameAndLearnPadId(boardNameDiv) {
            // Clear existing content
            boardNameDiv.innerHTML = '';
            
            // Add LearnPad ID badge if current page has originalRefCode
            const currentPage = this.activeBoard?.pages?.[this.activeBoard?.currentPageId];
            if (currentPage?.originalRefCode) {
                // Create LearnPad ID badge wrapper
                const badgeWrapper = document.createElement('span');
                badgeWrapper.style.cssText = `
                    color: #5C5E70;
                    font-size: 12px;
                    font-weight: 500;
                    line-height: 1;
                    text-overflow: ellipsis;
                    white-space: nowrap;
                    display: inline-flex;
                    align-items: center;
                    vertical-align: middle;
                `;
                
                const badge = document.createElement('span');
                badge.className = 'cancel-drag';
                badge.style.cssText = `
                    display: inline-flex;
                    align-items: center;
                    background: #F8F9FA;
                    border: 1px solid #E5E7EB;
                    border-radius: 8px;
                    padding: 2px 10px;
                    margin: 0 2px;
                    font-size: 12px;
                `;
                
                // Label
                badge.appendChild(document.createTextNode('LearnPad ID : '));
                
                // Clickable code with copy icon
                const codeSpan = document.createElement('span');
                codeSpan.className = 'cancel-drag';
                codeSpan.title = 'คัดลอก LearnPad ID';
                codeSpan.style.cssText = `
                    cursor: pointer;
                    display: inline-flex;
                    align-items: center;
                    font-size: 12px;
                `;
                
                codeSpan.appendChild(document.createTextNode(currentPage.originalRefCode));
                
                // Copy icon SVG
                const copyIcon = this.createCopyIconSVG();
                codeSpan.appendChild(copyIcon);
                
                // Click handler
                codeSpan.addEventListener('click', async () => {
                    await this.copyLearnPadIdToClipboard(currentPage.originalRefCode);
                });
                
                badge.appendChild(codeSpan);
                badgeWrapper.appendChild(badge);
                boardNameDiv.appendChild(badgeWrapper);
            }
            
            // Add saved filename if available (matches Aksorn Tool)
            const fileIO = window.LearnpadFileIO;
            const lastFileName = fileIO?.getLastFileName?.();
            
            // Show filename if exists (even if lastProvider is null)
            if (lastFileName) {
                const fileNameContainer = document.createElement('span');
                fileNameContainer.style.cssText = `
                    margin-left: 3px;
                    display: inline-flex;
                    align-items: center;
                    vertical-align: middle;
                `;
                
                // Book icon SVG (matches Aksorn Tool icon)
                const bookIcon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
                bookIcon.setAttribute('width', '12');
                bookIcon.setAttribute('height', '12');
                bookIcon.setAttribute('viewBox', '0 0 12 12');
                bookIcon.setAttribute('fill', 'none');
                bookIcon.style.cssText = 'margin-right: 5px; margin-bottom: 3px; vertical-align: middle;';
                
                const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
                g.setAttribute('clip-path', 'url(#clip0_8042_26234)');
                
                const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
                path.setAttribute('d', 'M11.6001 8.4375V0.5625C11.6001 0.250781 11.3374 0 11.0108 0H2.95724C1.6559 0 0.600098 1.00781 0.600098 2.25V9.75C0.600098 10.9922 1.6559 12 2.95724 12H11.0108C11.3374 12 11.6001 11.7492 11.6001 11.4375V11.0625C11.6001 10.8867 11.5142 10.7273 11.3816 10.6242C11.2784 10.2633 11.2784 9.23438 11.3816 8.87344C11.5142 8.77266 11.6001 8.61328 11.6001 8.4375ZM3.74295 3.14062C3.74295 3.06328 3.80925 3 3.89028 3H9.09563C9.17666 3 9.24295 3.06328 9.24295 3.14062V3.60938C9.24295 3.68672 9.17666 3.75 9.09563 3.75H3.89028C3.80925 3.75 3.74295 3.68672 3.74295 3.60938V3.14062ZM3.74295 4.64062C3.74295 4.56328 3.80925 4.5 3.89028 4.5H9.09563C9.17666 4.5 9.24295 4.56328 9.24295 4.64062V5.10938C9.24295 5.18672 9.17666 5.25 9.09563 5.25H3.89028C3.80925 5.25 3.74295 5.18672 3.74295 5.10938V4.64062ZM9.96483 10.5H2.95724C2.52264 10.5 2.17153 10.1648 2.17153 9.75C2.17153 9.3375 2.5251 9 2.95724 9H9.96483C9.91818 9.40078 9.91818 10.0992 9.96483 10.5Z');
                path.setAttribute('fill', '#5C5E70');
                
                g.appendChild(path);
                bookIcon.appendChild(g);
                
                const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
                const clipPath = document.createElementNS('http://www.w3.org/2000/svg', 'clipPath');
                clipPath.setAttribute('id', 'clip0_8042_26234');
                const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
                rect.setAttribute('width', '12');
                rect.setAttribute('height', '12');
                rect.setAttribute('fill', 'white');
                clipPath.appendChild(rect);
                defs.appendChild(clipPath);
                bookIcon.appendChild(defs);
                
                fileNameContainer.appendChild(bookIcon);
                
                // Label
                const label = document.createElement('span');
                label.textContent = this.labels.nameLabel;
                label.style.cssText = 'margin-left: 0px;';
                fileNameContainer.appendChild(label);
                
                // "LearnPad: " text
                fileNameContainer.appendChild(document.createTextNode(' LearnPad: '));
                
                // Filename with truncation
                const nameSpan = document.createElement('span');
                nameSpan.title = lastFileName; // Tooltip shows full name
                nameSpan.style.cssText = `
                    max-width: 250px;
                    margin-left: 4px;
                    overflow: hidden;
                    text-overflow: ellipsis;
                    white-space: nowrap;
                    display: inline-block;
                `;
                
                // Truncate filename based on length
                const maxLen = 55; // Default max length
                const truncatedName = lastFileName.length > maxLen 
                    ? lastFileName.slice(0, maxLen) + '...' 
                    : lastFileName;
                nameSpan.textContent = truncatedName;
                
                fileNameContainer.appendChild(nameSpan);
                boardNameDiv.appendChild(fileNameContainer);
            }
        },

        /**
         * Copy LearnPad ID to clipboard with fallback
         * @param {string} learnPadId - The LearnPad ID to copy
         */
        async copyLearnPadIdToClipboard(learnPadId) {
            if (!learnPadId) return;
            
            // Modern clipboard API
            if (navigator.clipboard && window.isSecureContext) {
                try {
                    await navigator.clipboard.writeText(learnPadId);
                    this.showToast('คัดลอก LearnPad ID สำเร็จ', 'success');
                    return;
                } catch (e) {
                    // Fallback to execCommand
                }
            }
            
            // Fallback: execCommand
            try {
                const textarea = document.createElement('textarea');
                textarea.value = learnPadId;
                textarea.setAttribute('readonly', '');
                textarea.style.position = 'fixed';
                textarea.style.top = '-9999px';
                document.body.appendChild(textarea);
                textarea.select();
                document.execCommand('copy');
                document.body.removeChild(textarea);
                this.showToast('คัดลอก LearnPad ID สำเร็จ', 'success');
            } catch (err) {
                console.error('[LearnPad] Failed to copy LearnPad ID:', err);
                this.showToast('ไม่สามารถคัดลอกได้', 'error');
            }
        },

        /**
         * Create header button with dynamic state
         * @param {string} iconSrc - Icon path
         * @param {string} label - Button label
         * @param {Function} onClick - Click handler
         * @param {Function} isDisabledFn - Function to check disabled state
         * @returns {HTMLElement} Button element
         */
        createHeaderButton(iconSrc, label, onClick, isDisabledFn) {
            const btn = document.createElement('div');
            btn.className = 'learnpad-wb-header-btn';
            
            const updateState = () => {
                const disabled = isDisabledFn ? isDisabledFn() : false;
                btn.style.cursor = disabled ? 'not-allowed' : 'pointer';
                btn.style.opacity = disabled ? '0.5' : '1';
                if (disabled) {
                    btn.setAttribute('disabled', 'true');
                } else {
                    btn.removeAttribute('disabled');
                }
            };
            
            btn.innerHTML = `
                <img src="${iconSrc}" alt="${label}" />
                <span class="learnpad-wb-btn-text">${label}</span>
            `;
            
            btn.addEventListener('click', (e) => {
                const disabled = btn.hasAttribute('disabled');
                if (!disabled && onClick) {
                    onClick(e);
                }
            });
            
            // Update initial state
            updateState();
            
            // Store update function for later use
            btn.updateState = updateState;
            
            return btn;
        },

        /**
         * Create language switcher dropdown (TH/EN)
         * @returns {HTMLElement} Language selector container
         */
        createLanguageSwitcher() {
            // Main container - ant-select style
            const selectContainer = document.createElement('div');
            selectContainer.className = 'learnpad-wb-lang-select';
            selectContainer.style.cssText = `
                position: relative;
                width: 100px;
                cursor: pointer;
                user-select: none;
            `;

            // Selector (the visible button part)
            const selector = document.createElement('div');
            selector.className = 'learnpad-wb-lang-selector';
            selector.style.cssText = `
                display: flex;
                align-items: center;
                justify-content: space-between;
                padding: 4px 11px;
                border: 1px solid transparent;
                border-radius: 6px;
                background: transparent;
                transition: all 0.2s;
                height: 32px;
            `;

            // Selection display (flag + text)
            const selectionWrap = document.createElement('div');
            selectionWrap.className = 'learnpad-wb-lang-selection';
            selectionWrap.style.cssText = `
                display: flex;
                align-items: center;
                gap: 8px;
            `;

            // Flag icon
            const flagIcon = document.createElement('img');
            flagIcon.className = 'learnpad-wb-lang-flag';
            // Set flag based on current language
            const currentLang = this.currentLanguage || 'th';
            flagIcon.alt = currentLang === 'th' ? 'TH' : 'EN';
            flagIcon.width = 20;
            flagIcon.height = 20;
            flagIcon.src = currentLang === 'th' ? 'learnpad/images/th.svg' : 'learnpad/images/en.svg';
            flagIcon.style.cssText = `
                border-radius: 4px;
                object-fit: cover;
            `;

            // Text label
            const textLabel = document.createElement('span');
            textLabel.className = 'learnpad-wb-lang-text';
            textLabel.textContent = currentLang === 'th' ? 'TH' : 'EN';
            textLabel.style.cssText = `
                font-size: 14px;
                color: #5C5E70;
                font-weight: 400;
            `;

            selectionWrap.appendChild(flagIcon);
            selectionWrap.appendChild(textLabel);

            // Dropdown arrow
            const arrowIcon = document.createElement('span');
            arrowIcon.className = 'learnpad-wb-lang-arrow';
            arrowIcon.innerHTML = `
                <svg viewBox="64 64 896 896" width="13" height="13" fill="#5C5E70">
                    <path d="M884 256h-75c-5.1 0-9.9 2.5-12.9 6.6L512 654.2 227.9 262.6c-3-4.1-7.8-6.6-12.9-6.6h-75c-6.5 0-10.3 7.4-6.5 12.7l352.6 486.1c12.8 17.6 39 17.6 51.7 0l352.6-486.1c3.9-5.3.1-12.7-6.4-12.7z"></path>
                </svg>
            `;
            arrowIcon.style.cssText = `
                display: flex;
                align-items: center;
                transition: transform 0.2s;
            `;

            selector.appendChild(selectionWrap);
            selector.appendChild(arrowIcon);

            // Dropdown menu
            const dropdown = document.createElement('div');
            dropdown.className = 'learnpad-wb-lang-dropdown';
            dropdown.style.cssText = `
                position: absolute;
                top: 100%;
                left: 0;
                right: 0;
                margin-top: 4px;
                background: white;
                border-radius: 6px;
                box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
                display: none;
                z-index: 999999;
                overflow: hidden;
            `;

            // Language options
            const languages = [
                { code: 'th', label: 'TH', name: 'ไทย', flag: 'learnpad/images/th.svg' },
                { code: 'en', label: 'EN', name: 'English', flag: 'learnpad/images/en.svg' }
            ];

            languages.forEach(lang => {
                const option = document.createElement('div');
                option.className = 'learnpad-wb-lang-option';
                option.dataset.lang = lang.code;
                option.style.cssText = `
                    display: flex;
                    align-items: center;
                    gap: 8px;
                    padding: 8px 12px;
                    cursor: pointer;
                    transition: background 0.2s;
                `;

                const optionFlag = document.createElement('img');
                optionFlag.src = lang.flag;
                optionFlag.alt = lang.label;
                optionFlag.width = 20;
                optionFlag.height = 20;
                optionFlag.style.cssText = `
                    border-radius: 4px;
                    object-fit: cover;
                `;

                const optionText = document.createElement('span');
                optionText.textContent = lang.label;
                optionText.style.cssText = `
                    font-size: 14px;
                    color: #5C5E70;
                `;

                option.appendChild(optionFlag);
                option.appendChild(optionText);

                // Hover effect
                option.addEventListener('mouseenter', () => {
                    option.style.background = '#F3F4F6';
                });
                option.addEventListener('mouseleave', () => {
                    option.style.background = 'transparent';
                });

                // Click to select
                option.addEventListener('click', (e) => {
                    e.stopPropagation();
                    this.setLanguage(lang.code);
                    
                    // Update display
                    flagIcon.src = lang.flag;
                    flagIcon.alt = lang.label;
                    textLabel.textContent = lang.label;
                    
                    // Close dropdown
                    dropdown.style.display = 'none';
                    arrowIcon.style.transform = 'rotate(0deg)';
                });

                dropdown.appendChild(option);
            });

            // Toggle dropdown
            selector.addEventListener('click', (e) => {
                e.stopPropagation();
                const isOpen = dropdown.style.display === 'block';
                dropdown.style.display = isOpen ? 'none' : 'block';
                arrowIcon.style.transform = isOpen ? 'rotate(0deg)' : 'rotate(180deg)';
            });

            // Hover effect on selector
            selector.addEventListener('mouseenter', () => {
                selector.style.background = '#F3F4F6';
            });
            selector.addEventListener('mouseleave', () => {
                selector.style.background = 'transparent';
            });

            // Close dropdown when clicking outside
            document.addEventListener('click', () => {
                dropdown.style.display = 'none';
                arrowIcon.style.transform = 'rotate(0deg)';
            });

            selectContainer.appendChild(selector);
            selectContainer.appendChild(dropdown);

            return selectContainer;
        },

        /**
         * Create toolbar icon button
         * @param {string} iconSrc - Icon path
         * @param {string} title - Button title/tooltip
         * @param {Function} onClick - Click handler
         * @param {string} toolId - Tool identifier for highlighting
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
         * Get emoji fallback for tools
         * @param {string} tool - Tool name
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
         * @returns {HTMLElement} Button with file input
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

        // ==================== UI Update Methods ====================

        /**
         * Setup listener for save success events
         * Updates last saved badge when file is exported
         */
        setupSaveSuccessListener() {
            // Remove existing listener if any
            if (this._saveSuccessHandler) {
                window.removeEventListener('learnpad:save:success', this._saveSuccessHandler);
            }
            
            // Create new listener
            this._saveSuccessHandler = () => {
                this.updateLastSavedBadge();
            };
            
            window.addEventListener('learnpad:save:success', this._saveSuccessHandler);
        },

        /**
         * Update last saved badge in header
         * Shows channel where data was last exported
         */
        updateLastSavedBadge() {
            if (!this.modal) return;
            
            const header = this.modal.querySelector('.learnpad-wb-header');
            if (!header) return;
            
            // Find existing badge
            const oldBadge = header.querySelector('.learnpad-wb-last-saved-badge');
            
            // Create new badge
            const newBadge = this.createLastSavedBadge();
            
            if (newBadge) {
                if (oldBadge) {
                    // Replace existing badge
                    oldBadge.replaceWith(newBadge);
                } else {
                    // Insert badge before Add Page button
                    const rightSide = header.querySelector('.learnpad-wb-header-right');
                    const addPageBtn = rightSide?.querySelector('.learnpad-wb-header-btn');
                    if (rightSide && addPageBtn) {
                        rightSide.insertBefore(newBadge, addPageBtn);
                    }
                }
            } else if (oldBadge) {
                // Remove badge if no provider
                oldBadge.remove();
            }
            
            // Update filename display in board name div after save
            if (this.headerElements?.boardNameDiv) {
                this.populateBoardNameAndLearnPadId(this.headerElements.boardNameDiv);
            }
        },

        /**
         * Update header UI elements
         * Refreshes page name, board name, LearnPad ID, button states
         */
        updateHeaderUI() {
            if (!this.headerElements) return;
            
            const currentPageName = this.getCurrentPageName();
            
            // Update current page name in dropdown button
            this.headerElements.currentPageName.textContent = currentPageName;
            this.headerElements.currentPageName.title = currentPageName; // Update tooltip
            
            // Update board name and LearnPad ID badge together
            this.populateBoardNameAndLearnPadId(this.headerElements.boardNameDiv);
            
            // Update add page button state (check 100 pages limit)
            if (this.headerElements.addPageBtn && this.headerElements.addPageBtn.updateState) {
                this.headerElements.addPageBtn.updateState();
            }
            if (this.headerElements.addPageBtn && this.headerElements.addPageBtn.updateTitle) {
                this.headerElements.addPageBtn.updateTitle();
            }
            
            // Update delete button state
            if (this.headerElements.deletePageBtn && this.headerElements.deletePageBtn.updateState) {
                this.headerElements.deletePageBtn.updateState();
            }
        },

        /**
         * Update LearnPad ID badge in header
         * @deprecated Use populateBoardNameAndLearnPadId() instead
         */
        updateLearnPadIdBadge() {
            // This method is deprecated, functionality moved to populateBoardNameAndLearnPadId()
            // Kept for backward compatibility
            if (!this.headerElements || !this.headerElements.boardNameDiv) return;
            this.populateBoardNameAndLearnPadId(this.headerElements.boardNameDiv);
        },

        /**
         * Update tool button active states
         * Highlights current tool, updates color panel visibility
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
                // Reset cursor for other tools and hide eraser cursor overlay
                if (this.canvas) {
                    this.canvas.style.cursor = '';
                }
                if (this.eraserCursorOverlay) {
                    this.eraserCursorOverlay.style.display = 'none';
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

        // ==================== Canvas & Modal Helpers ====================

        /**
         * Resize canvas to match container dimensions
         * Redraws shapes and video iframes after resize
         */
        resizeCanvas() {
            if (!this.canvas) return;
            
            const area = this.canvas.parentElement;
            if (!area) return;
            
            const rect = area.getBoundingClientRect();
            
            // Set canvas size
            this.canvas.width = rect.width;
            this.canvas.height = rect.height;
            
            // Redraw from shapes array (percentage-based)
            // This ensures correct positioning and background opacity
            this.redrawCanvas();
            
            // Render video iframes after canvas redraw
            this.renderVideoIframe();
        },

        /**
         * Attach modal drag handlers to header
         * Supports both mouse and touch events
         * @param {HTMLElement} header - Header element to drag
         */
        attachModalDrag(header) {
            const startEvent = this.isTouchDevice ? 'touchstart' : 'mousedown';
            const moveEvent = this.isTouchDevice ? 'touchmove' : 'mousemove';
            const endEvent = this.isTouchDevice ? 'touchend' : 'mouseup';
            
            header.addEventListener(startEvent, (e) => {
                this.isDraggingModal = true;
                const point = this.getEventPoint(e);
                this.modalDragStart = {
                    x: point.x - this.modalPosition.x,
                    y: point.y - this.modalPosition.y
                };
                header.style.cursor = 'grabbing';
            });
            
            document.addEventListener(moveEvent, (e) => {
                if (!this.isDraggingModal) return;
                
                const point = this.getEventPoint(e);
                this.modalPosition = {
                    x: point.x - this.modalDragStart.x,
                    y: point.y - this.modalDragStart.y
                };
                
                // Bounds checking
                const vw = window.innerWidth;
                const vh = window.innerHeight;
                const modalW = this.modal.offsetWidth;
                const modalH = this.modal.offsetHeight;
                
                this.modalPosition.x = Math.max(0, Math.min(this.modalPosition.x, vw - modalW));
                this.modalPosition.y = Math.max(0, Math.min(this.modalPosition.y, vh - modalH));
                
                this.modal.style.left = this.modalPosition.x + 'px';
                this.modal.style.top = this.modalPosition.y + 'px';
            });
            
            document.addEventListener(endEvent, () => {
                if (this.isDraggingModal) {
                    this.isDraggingModal = false;
                    header.style.cursor = 'grab';
                }
            });
        }

    };

})(window);
