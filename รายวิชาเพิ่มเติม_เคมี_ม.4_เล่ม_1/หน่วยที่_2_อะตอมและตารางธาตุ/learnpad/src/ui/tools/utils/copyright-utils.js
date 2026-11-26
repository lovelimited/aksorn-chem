/**
 * Copyright & Disclaimer Utilities
 * Handles copyright registration, complaint status checking, and page inactivation
 */

(function() {
    'use strict';

    window.LearnpadCopyrightUtils = {
        
        /**
         * Register copyright for newly created page
         * Calls registerCopyrightRiskMedia API and saves originalRefCode
         * 
         * @param {string} boardId - Board ID
         * @param {string} pageId - Page ID
         * @param {string} pageName - Page name
         * @returns {Promise<void>}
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

                        console.warn('[LearnPad Whiteboard] Page copyright registered:', {
                            pageId: pageId,
                            originalRefCode: response.Data.copyrightRefCode
                        });
                    }
                } else {
                    console.warn('[LearnPad Whiteboard] Page copyright registration failed:', response);
                }
            } catch (error) {
                console.error('[LearnPad Whiteboard] Failed to register page copyright:', error);
            }
        },

        /**
         * Inactive copyright for deleted pages
         * Calls bulkInactiveCopyright API
         * 
         * @param {string[]} copyrightRefCodes - Array of copyright reference codes
         * @returns {Promise<void>}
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
                    console.warn('[LearnPad Whiteboard] Copyright inactivated:', copyrightRefCodes);
                } else {
                    console.warn('[LearnPad Whiteboard] Copyright inactivation failed:', response);
                }
            } catch (error) {
                console.error('[LearnPad Whiteboard] Failed to inactive copyright:', error);
            }
        },

        /**
         * Check complaint status for current page
         * Updates this.isPageLocked flag based on API response
         * 
         * @returns {Promise<void>}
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
                    this.updateLockOverlay();
                    this.updateHeaderUI(); // Update delete button state
                    this.isCheckingComplaint = false;
                    return;
                }
                
                // Status 3 = Unknown (unlock)
                if (status === 3) {
                    this.isPageLocked = false;
                    this.updateLockOverlay();
                    this.updateHeaderUI(); // Update delete button state
                    this.isCheckingComplaint = false;
                    return;
                }
                
                // Status 1 = Has complaint (check isLocked flag)
                if (status === 1 && response.Data) {
                    const { isLocked, isWarning, warningMessage, copyrightRefCode } = response.Data;
                    this.isPageLocked = isLocked;
                    this.updateLockOverlay();
                    this.updateHeaderUI(); // Update delete button state
                    
                    // Show warning message if warning or locked
                    // isWarning: true = Show modal but allow editing
                    // isLocked: true = Show modal and lock page
                    if ((isWarning || isLocked) && warningMessage) {
                        this.showComplaintWarning(warningMessage, copyrightRefCode);
                    }
                    
                    this.isCheckingComplaint = false;
                    return;
                }
                
                // Unknown status = unlock (graceful fallback)
                this.isPageLocked = false;
                this.updateLockOverlay();
                this.updateHeaderUI(); // Update delete button state
                this.isCheckingComplaint = false;
                
            } catch (error) {
                console.error('[LearnPad Whiteboard] checkComplaintStatus error:', error);
                // Error = unlock (graceful fallback)
                this.isPageLocked = false;
                this.updateLockOverlay();
                this.updateHeaderUI(); // Update delete button state
                this.isCheckingComplaint = false;
            }
        },

        /**
         * Show complaint warning message
         * Opens modal UI matching Aksorn Tool exactly
         * @param {Object} warningMessage - { th: {...}, en: {...} }
         * @param {string} copyrightRefCode - Copyright reference code from API
         */
        showComplaintWarning(warningMessage, copyrightRefCode) {
            if (!warningMessage) return;
            
            // Check if modal is available
            if (!window.learnpadComplaintModal) {
                console.warn('[LearnPad Copyright] Warning modal not loaded, showing toast fallback');
                const currentLang = this.currentLanguage;
                const message = warningMessage[currentLang] || warningMessage.th;
                if (message) {
                    const title = message.title || 'แจ้งเตือน';
                    const description = message.description || 'หน้านี้ถูกล็อกเนื่องจากมีการร้องเรียน';
                    this.showToast(`${title}: ${description}`, 'warning');
                }
                return;
            }
            
            // Use system language from postMessage (LearnpadAuth), NOT whiteboard language
            // Modal should always show in system language, not user's whiteboard preference
            const systemLanguage = window.LearnpadAuth?.getLanguage?.() || 'th';
            
            // Show modal (isLocked = this.isPageLocked)
            window.learnpadComplaintModal.show(warningMessage, this.isPageLocked, systemLanguage, copyrightRefCode);
        }
        
    };
    
})();
