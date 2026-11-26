/**
 * LearnPad Disclaimer & Copyright Mixin
 * 
 * Contains all disclaimer and copyright related functionality extracted from
 * WhiteboardManager and BoardManager for better code organization.
 * 
 * Features:
 * - Copyright registration for boards and pages
 * - Copyright inactivation for deleted pages
 * - Complaint status checking and page locking
 * - LearnPad ID display and copy functionality
 * - Board name display with copyright badge
 * 
 * Usage:
 * Object.assign(LearnpadWhiteboardManager.prototype, LearnpadDisclaimerCopyright);
 * Object.assign(LearnpadBoardManager.prototype, LearnpadDisclaimerCopyright);
 */

(function(window) {
    'use strict';

    const LearnpadDisclaimerCopyright = {
        /**
         * Check complaint status for current page
         * Checks if page is locked due to copyright complaints
         * Updates this.isPageLocked state
         * 
         * Called on:
         * - openWhiteboard() - Check when opening board
         * - selectPage() - Check when switching pages
         * 
         * Graceful fallbacks:
         * - No disclaimer system → unlock
         * - No config/userId → unlock
         * - No originalRefCode → unlock (page not registered)
         * - API error → unlock (don't block user)
         * - Status 0 → unlock (no complaint)
         * - Status 3 → unlock (unknown status)
         * - Status 1 + Data.isLocked → lock
         */
        async checkComplaintStatus() {
            // Prevent concurrent checks
            if (this.isCheckingComplaint) return;
            
            const auth = window.LearnpadAuth;
            const disclaimerService = window.LearnpadDisclaimer;
            
            if (!auth || !disclaimerService) {
                // No disclaimer system = not locked
                this.isPageLocked = false;
                return;
            }
            
            const config = auth.getDisclaimerConfig();
            const userId = auth.getUserId();
            
            // No config or userId = not locked (graceful fallback)
            if (!config || !userId) {
                this.isPageLocked = false;
                return;
            }
            
            const currentPageId = this.activeBoard?.currentPageId;
            const currentPage = currentPageId ? this.activeBoard?.pages?.[currentPageId] : null;
            const originalRefCode = currentPage?.originalRefCode;
            const mediaName = currentPage?.name || '';
            
            // No originalRefCode = page not registered = not locked
            if (!originalRefCode) {
                this.isPageLocked = false;
                return;
            }
            
            try {
                this.isCheckingComplaint = true;
                
                const response = await disclaimerService.getComplaintStatus({
                    copyrightRefCode: originalRefCode,
                    userId: userId,
                    mediaName: mediaName
                });
                
                const status = response.Result.status;
                
                // Status 0 = No complaint (unlock)
                if (status === 0) {
                    this.isPageLocked = false;
                    this.isCheckingComplaint = false;
                    return;
                }
                
                // Status 3 = Unknown (unlock)
                if (status === 3) {
                    this.isPageLocked = false;
                    this.isCheckingComplaint = false;
                    return;
                }
                
                // Status 1 = Has complaint (check isLocked flag)
                if (status === 1 && response.Data) {
                    const { isLocked, warningMessage } = response.Data;
                    this.isPageLocked = isLocked;
                    
                    // Show warning message if needed
                    if (isLocked && warningMessage) {
                        this.showComplaintWarning(warningMessage);
                    }
                    
                    this.isCheckingComplaint = false;
                    return;
                }
                
                // Unknown status = unlock (graceful fallback)
                this.isPageLocked = false;
                this.isCheckingComplaint = false;
                
            } catch (error) {
                console.error('[LearnPad Disclaimer] checkComplaintStatus error:', error);
                // Error = unlock (graceful fallback)
                this.isPageLocked = false;
                this.isCheckingComplaint = false;
            }
        },

        /**
         * Show complaint warning message
         * Displays localized warning when page is locked
         * 
         * @param {Object} warningMessage - { th: {...}, en: {...} }
         * Format: { th: { title, description }, en: { title, description } }
         */
        showComplaintWarning(warningMessage) {
            const currentLang = this.currentLanguage;
            const message = warningMessage[currentLang] || warningMessage.th;
            
            if (!message) return;
            
            const title = message.title || 'แจ้งเตือน';
            const description = message.description || 'หน้านี้ถูกล็อกเนื่องจากมีการร้องเรียน';
            
            // Show toast notification
            this.showToast(`${title}: ${description}`, 'warning');
        },

        /**
         * Register copyright for newly created board
         * Called when board is created with initial page
         * Saves copyrightRefCode as page.originalRefCode
         * 
         * @param {Object} board - Board object with pages
         * 
         * API: POST /api/copyright-risk-media/register
         * Response: { Data: { copyrightRefCode, mediaRefCode } }
         * 
         * Used in:
         * - BoardManager.createBoard() - Register first page copyright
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

                    console.warn('[LearnPad Copyright] Board copyright registered:', {
                        pageId: firstPageId,
                        originalRefCode: response.Data.copyrightRefCode
                    });
                } else {
                    console.warn('[LearnPad Copyright] Board copyright registration failed:', response);
                }
            } catch (error) {
                console.error('[LearnPad Copyright] Failed to register board copyright:', error);
                // Don't block board creation on copyright registration failure
            }
        },

        /**
         * Register copyright for newly created page
         * Called when user adds new page to existing board
         * Saves copyrightRefCode as page.originalRefCode
         * 
         * @param {string} boardId - Board ID
         * @param {string} pageId - Page ID
         * @param {string} pageName - Page name
         * 
         * API: POST /api/copyright-risk-media/register
         * Response: { Data: { copyrightRefCode, mediaRefCode } }
         * 
         * Used in:
         * - WhiteboardManager.addPage() - Register new page copyright
         */
        async registerPageCopyright(boardId, pageId, pageName) {
            const auth = window.LearnpadAuth;
            const disclaimerService = window.LearnpadDisclaimer;

            if (!auth || !disclaimerService) return;

            const config = auth.getDisclaimerConfig();
            const userId = auth.getUserId();

            if (!config.consentType || !config.clientId || !config.bookName || !userId) {
                return;
            }

            try {
                const response = await disclaimerService.registerCopyrightRiskMedia({
                    consentType: config.consentType,
                    clientId: config.clientId,
                    userId: userId,
                    bookName: config.bookName,
                    mediaName: pageName,
                    mediaRefCode: pageId,
                    originalRefCode: null
                });

                if (response.Result?.status === 0 && response.Data?.copyrightRefCode) {
                    // Update page's originalRefCode
                    const board = this.storage.getBoardById(boardId);
                    if (board?.pages?.[pageId]) {
                        board.pages[pageId].originalRefCode = response.Data.copyrightRefCode;
                        this.storage.saveToLocalStorage();
                        
                        // Update activeBoard reference
                        this.activeBoard = board;
                        
                        // Update header to show new LearnPad ID
                        this.updateHeaderUI();

                        console.warn('[LearnPad Copyright] Page copyright registered:', {
                            pageId: pageId,
                            originalRefCode: response.Data.copyrightRefCode
                        });
                    }
                } else {
                    console.warn('[LearnPad Copyright] Page copyright registration failed:', response);
                }
            } catch (error) {
                console.error('[LearnPad Copyright] Failed to register page copyright:', error);
            }
        },

        /**
         * Inactive copyright for deleted pages
         * Called when user deletes page(s) from board
         * Marks copyright as inactive in backend system
         * 
         * @param {Array<string>} copyrightRefCodes - Array of originalRefCodes to inactive
         * 
         * API: DELETE /api/copyright-risk-media/bulk-inactive
         * Request: { userId, copyrightRefCode: [...] }
         * Response: { Result: { status: 0 } }
         * 
         * Used in:
         * - WhiteboardManager.deletePage() - Inactive single page copyright
         * - Storage.bulkDeletePages() - Inactive multiple pages copyright
         */
        async inactivePageCopyright(copyrightRefCodes) {
            const auth = window.LearnpadAuth;
            const disclaimerService = window.LearnpadDisclaimer;

            if (!auth || !disclaimerService) return;
            if (!copyrightRefCodes || copyrightRefCodes.length === 0) return;

            const userId = auth.getUserId();
            if (!userId) return;

            try {
                const response = await disclaimerService.bulkInactiveCopyright({
                    userId: userId,
                    copyrightRefCode: copyrightRefCodes
                });

                if (response.Result?.status === 0) {
                    console.warn('[LearnPad Copyright] Copyright inactivated:', copyrightRefCodes);
                } else {
                    console.warn('[LearnPad Copyright] Copyright inactivation failed:', response);
                }
            } catch (error) {
                console.error('[LearnPad Copyright] Failed to inactive copyright:', error);
            }
        },

        /**
         * Populate board name and LearnPad ID badge in header
         * Creates badge with originalRefCode (if exists) and board name
         * Badge replaces board name when originalRefCode is present
         * 
         * @param {HTMLElement} boardNameDiv - Container element for board name display
         * 
         * Structure:
         * <div class="learnpad-wb-board-name">
         *   <!-- LearnPad ID badge (if originalRefCode exists) -->
         *   <div>
         *     <span>LearnPad ID : <span (click)>ABC123 [copy icon]</span></span>
         *   </div>
         *   <!-- Board name (from postMessage bookName) -->
         *   <span>[file icon] ชื่อ LearnPad: Board Name</span>
         * </div>
         * 
         * Features:
         * - Shows LearnPad ID badge for registered pages
         * - Click to copy LearnPad ID to clipboard
         * - Shows board name from postMessage bookName
         * - Truncates long board names with tooltip
         * - Updates when switching pages
         */
        populateBoardNameAndLearnPadId(boardNameDiv) {
            // Clear existing content
            boardNameDiv.innerHTML = '';
            
            // Add LearnPad ID badge if current page has originalRefCode
            const currentPage = this.activeBoard?.pages?.[this.activeBoard?.currentPageId];
            if (currentPage?.originalRefCode) {
                // Create LearnPad ID badge wrapper
                const badgeWrapper = document.createElement('div');
                badgeWrapper.style.cssText = `
                    color: #5C5E70;
                    font-size: 12px;
                    font-weight: 500;
                    line-height: 1;
                    text-overflow: ellipsis;
                    white-space: nowrap;
                    padding-bottom: 12px;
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
            
            // Add board name (from bookName in postMessage)
            const auth = window.LearnpadAuth;
            const bookName = auth?.getConfig?.()?.bookName;
            
            if (bookName) {
                const boardNameContainer = document.createElement('span');
                boardNameContainer.style.cssText = `
                    margin-left: 3px;
                    display: inline-flex;
                    align-items: center;
                `;
                
                // File icon SVG
                const fileIcon = this.createFileIconSVG();
                boardNameContainer.appendChild(fileIcon);
                
                // Label ("ชื่อ LearnPad:")
                const label = document.createElement('span');
                label.textContent = this.labels.boardNameLabel + ': ';
                label.style.cssText = 'margin-left: 5px; margin-right: 4px;';
                boardNameContainer.appendChild(label);
                
                // Board name with truncation and tooltip
                const nameSpan = document.createElement('span');
                nameSpan.title = bookName; // Tooltip shows full name
                nameSpan.style.cssText = `
                    max-width: 250px;
                    overflow: hidden;
                    text-overflow: ellipsis;
                    white-space: nowrap;
                    display: inline-block;
                `;
                
                // Truncate name based on length
                const maxLen = 55; // Default max length
                const truncatedName = bookName.length > maxLen 
                    ? bookName.slice(0, maxLen) + '...' 
                    : bookName;
                nameSpan.textContent = truncatedName;
                
                boardNameContainer.appendChild(nameSpan);
                boardNameDiv.appendChild(boardNameContainer);
            }
        },

        /**
         * Create file icon SVG element
         * Used in board name display
         * 
         * @returns {SVGElement} File icon SVG
         */
        createFileIconSVG() {
            const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
            svg.setAttribute('width', '12');
            svg.setAttribute('height', '12');
            svg.setAttribute('viewBox', '0 0 12 12');
            svg.setAttribute('fill', 'none');
            svg.style.cssText = 'margin-right: 5px; margin-bottom: 3px; vertical-align: middle;';
            
            const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
            g.setAttribute('clip-path', 'url(#clip0_8042_26234)');
            
            const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            path.setAttribute('d', 'M11.6001 8.4375V0.5625C11.6001 0.250781 11.3374 0 11.0108 0H2.95724C1.6559 0 0.600098 1.00781 0.600098 2.25V9.75C0.600098 10.9922 1.6559 12 2.95724 12H11.0108C11.3374 12 11.6001 11.7492 11.6001 11.4375V11.0625C11.6001 10.8867 11.5142 10.7273 11.3816 10.6242C11.2784 10.2633 11.2784 9.23438 11.3816 8.87344C11.5142 8.77266 11.6001 8.61328 11.6001 8.4375ZM3.74295 3.14062C3.74295 3.06328 3.80925 3 3.89028 3H9.09563C9.17666 3 9.24295 3.06328 9.24295 3.14062V3.60938C9.24295 3.68672 9.17666 3.75 9.09563 3.75H3.89028C3.80925 3.75 3.74295 3.68672 3.74295 3.60938V3.14062ZM3.74295 4.64062C3.74295 4.56328 3.80925 4.5 3.89028 4.5H9.09563C9.17666 4.5 9.24295 4.56328 9.24295 4.64062V5.10938C9.24295 5.18672 9.17666 5.25 9.09563 5.25H3.89028C3.80925 5.25 3.74295 5.18672 3.74295 5.10938V4.64062ZM9.96483 10.5H2.95724C2.52264 10.5 2.17153 10.1648 2.17153 9.75C2.17153 9.3375 2.5251 9 2.95724 9H9.96483C9.91818 9.40078 9.91818 10.0992 9.96483 10.5Z');
            path.setAttribute('fill', '#5C5E70');
            
            g.appendChild(path);
            
            const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
            const clipPath = document.createElementNS('http://www.w3.org/2000/svg', 'clipPath');
            clipPath.setAttribute('id', 'clip0_8042_26234');
            const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
            rect.setAttribute('width', '12');
            rect.setAttribute('height', '12');
            rect.setAttribute('fill', 'white');
            clipPath.appendChild(rect);
            defs.appendChild(clipPath);
            
            svg.appendChild(g);
            svg.appendChild(defs);
            
            return svg;
        },
        
        /**
         * Create copy icon SVG element
         * Used in LearnPad ID badge
         * 
         * @returns {SVGElement} Copy icon SVG
         */
        createCopyIconSVG() {
            const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
            svg.setAttribute('width', '12');
            svg.setAttribute('height', '12');
            svg.setAttribute('viewBox', '0 0 12 12');
            svg.setAttribute('fill', 'none');
            svg.style.cssText = 'margin-left: 4px; vertical-align: middle;';
            
            const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
            g.setAttribute('clip-path', 'url(#clip0_8042_26232)');
            
            const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            path.setAttribute('d', 'M7.5 0.5H2C1.45 0.5 1 0.95 1 1.5V8C1 8.275 1.225 8.5 1.5 8.5C1.775 8.5 2 8.275 2 8V2C2 1.725 2.225 1.5 2.5 1.5H7.5C7.775 1.5 8 1.275 8 1C8 0.725 7.775 0.5 7.5 0.5ZM7.795 2.795L10.21 5.21C10.395 5.395 10.5 5.65 10.5 5.915V10.5C10.5 11.05 10.05 11.5 9.5 11.5H3.995C3.445 11.5 3 11.05 3 10.5L3.005 3.5C3.005 2.95 3.45 2.5 4 2.5H7.085C7.35 2.5 7.605 2.605 7.795 2.795ZM7.5 6H9.75L7 3.25V5.5C7 5.775 7.225 6 7.5 6Z');
            path.setAttribute('fill', '#5C5E70');
            
            g.appendChild(path);
            
            const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
            const clipPath = document.createElementNS('http://www.w3.org/2000/svg', 'clipPath');
            clipPath.setAttribute('id', 'clip0_8042_26232');
            const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
            rect.setAttribute('width', '12');
            rect.setAttribute('height', '12');
            rect.setAttribute('fill', 'white');
            clipPath.appendChild(rect);
            defs.appendChild(clipPath);
            
            svg.appendChild(g);
            svg.appendChild(defs);
            
            return svg;
        },

        /**
         * Copy LearnPad ID to clipboard with fallback
         * Uses modern Clipboard API with execCommand fallback for older browsers
         * Shows success/error toast notification
         * 
         * @param {string} learnPadId - The LearnPad ID (originalRefCode) to copy
         * 
         * Browser Compatibility:
         * - Modern: navigator.clipboard.writeText() (requires secure context)
         * - Fallback: document.execCommand('copy') (deprecated but widely supported)
         * 
         * Used in:
         * - LearnPad ID badge click handler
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
                console.error('[LearnPad Disclaimer] Failed to copy LearnPad ID:', err);
                this.showToast('ไม่สามารถคัดลอกได้', 'error');
            }
        }
    };

    // Export to global scope
    window.LearnpadDisclaimerCopyright = LearnpadDisclaimerCopyright;
})(window);
