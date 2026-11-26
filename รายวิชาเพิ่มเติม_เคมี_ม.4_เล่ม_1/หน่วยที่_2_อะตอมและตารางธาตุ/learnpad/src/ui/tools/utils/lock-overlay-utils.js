/**
 * LearnPad Lock Overlay Utilities
 * 
 * Handles lock overlay on canvas and toolbar when page is locked due to complaint status.
 * Exact UI match to Aksorn Tool WhiteboardCanvas and FloatingToolbar components.
 * 
 * Features:
 * - Canvas overlay: Semi-transparent white with backdrop blur, lock icon, blocks all interactions
 * - Toolbar overlay: Semi-transparent white, blocks all interactions
 * - Cursor: not-allowed
 * 
 * Following copilot-instructions.md:
 * - Vanilla JavaScript only
 * - Browser compatibility (Chrome, Firefox, Edge, Safari, Huawei Browser)
 * - Device support (Desktop, iPad, Android tablets, Huawei tablets)
 */

(function(window) {
    'use strict';

    window.LearnpadLockOverlayUtils = {

        /**
         * Show lock overlay on canvas
         * Called when this.isPageLocked === true
         */
        showLockOverlay() {
            // Remove existing overlay if any
            this.hideLockOverlay();

            const canvasArea = document.querySelector('.learnpad-wb-canvas-area');
            if (!canvasArea) {
                console.warn('[LearnPad Lock Overlay] Canvas area not found');
                return;
            }

            // Create overlay
            const overlay = document.createElement('div');
            overlay.className = 'learnpad-wb-lock-overlay';
            overlay.style.cssText = `
                position: absolute;
                top: 0;
                left: 0;
                right: 0;
                bottom: 0;
                background: rgba(255, 255, 255, 0.5);
                backdrop-filter: blur(12px);
                -webkit-backdrop-filter: blur(12px);
                z-index: 10;
                cursor: not-allowed;
                pointer-events: all;
                display: flex;
                align-items: center;
                justify-content: center;
            `;

            // Icon wrapper
            const iconWrapper = document.createElement('div');
            iconWrapper.style.cssText = `
                display: flex;
                flex-direction: column;
                align-items: center;
                gap: 12px;
            `;

            // Lock icon
            const iconContainer = document.createElement('div');
            iconContainer.style.cssText = `
                width: 64px;
                height: 64px;
                border-radius: 50%;
                display: flex;
                align-items: center;
                justify-content: center;
            `;

            const lockIcon = document.createElement('img');
            lockIcon.src = './learnpad/images/assets-lock.svg';
            lockIcon.alt = 'locked';
            lockIcon.style.cssText = `
                width: 32px;
                height: 32px;
            `;
            lockIcon.onerror = () => {
                // Fallback to emoji if icon not found
                lockIcon.style.display = 'none';
                const emoji = document.createElement('span');
                emoji.textContent = '🔒';
                emoji.style.cssText = `
                    font-size: 32px;
                    line-height: 32px;
                `;
                iconContainer.appendChild(emoji);
            };

            iconContainer.appendChild(lockIcon);
            iconWrapper.appendChild(iconContainer);

            // Lock message (ตาม Aksorn tool)
            const message = document.createElement('div');
            message.style.cssText = `
                font-size: 14px;
                font-weight: 500;
                color: #5C5E70;
                text-align: center;
                max-width: 200px;
            `;
            message.textContent = this.currentLanguage === 'th' 
                ? 'LearnPad นี้ถูกล็อค ไม่สามารถแก้ไขได้' 
                : 'This LearnPad is locked and cannot be edited';
            iconWrapper.appendChild(message);

            overlay.appendChild(iconWrapper);

            // Add to canvas area
            canvasArea.appendChild(overlay);

            // Store reference
            this.lockOverlay = overlay;
        },

        /**
         * Hide lock overlay from canvas
         * Called when this.isPageLocked === false
         */
        hideLockOverlay() {
            if (this.lockOverlay) {
                this.lockOverlay.remove();
                this.lockOverlay = null;
            }

            // Also remove by class (safety fallback)
            const existingOverlay = document.querySelector('.learnpad-wb-lock-overlay');
            if (existingOverlay) {
                existingOverlay.remove();
            }
        },

        /**
         * Show toolbar overlay
         * Called when this.isPageLocked === true
         */
        showToolbarOverlay() {
            // Remove existing overlay if any
            this.hideToolbarOverlay();

            const toolbarWrapper = document.querySelector('.learnpad-wb-toolbar-wrapper');
            if (!toolbarWrapper) {
                console.warn('[LearnPad Lock Overlay] Toolbar wrapper not found');
                return;
            }

            // Create overlay
            const overlay = document.createElement('div');
            overlay.className = 'learnpad-wb-toolbar-lock-overlay';
            overlay.style.cssText = `
                position: absolute;
                top: 0;
                left: 0;
                right: 0;
                bottom: 0;
                background: rgba(255, 255, 255, 0.6);
                z-index: 10;
                cursor: not-allowed;
                border-radius: 8px;
                pointer-events: all;
            `;
            overlay.setAttribute('title', this.currentLanguage === 'th' 
                ? 'LearnPad นี้ถูกล็อค ไม่สามารถแก้ไขได้' 
                : 'This LearnPad is locked and cannot be edited');

            // Add to toolbar wrapper
            toolbarWrapper.appendChild(overlay);

            // Store reference
            this.toolbarLockOverlay = overlay;
        },

        /**
         * Hide toolbar overlay
         * Called when this.isPageLocked === false
         */
        hideToolbarOverlay() {
            if (this.toolbarLockOverlay) {
                this.toolbarLockOverlay.remove();
                this.toolbarLockOverlay = null;
            }

            // Also remove by class (safety fallback)
            const existingOverlay = document.querySelector('.learnpad-wb-toolbar-lock-overlay');
            if (existingOverlay) {
                existingOverlay.remove();
            }
        },

        /**
         * Update lock overlay based on isPageLocked state
         * Called from checkComplaintStatus() and selectPage()
         */
        updateLockOverlay() {
            if (this.isPageLocked) {
                this.showLockOverlay();
                this.showToolbarOverlay();
            } else {
                this.hideLockOverlay();
                this.hideToolbarOverlay();
            }
        },

        /**
         * Update lock overlay language when user changes language in whiteboard
         * Called from setLanguage() in whiteboard.js
         */
        updateLockOverlayLanguage() {
            if (!this.isPageLocked || !this.lockOverlay) {
                return; // No overlay to update
            }

            // Find the message element
            const message = this.lockOverlay.querySelector('div[style*="font-size: 14px"]');
            if (message) {
                message.textContent = this.currentLanguage === 'th' 
                    ? 'LearnPad นี้ถูกล็อค ไม่สามารถแก้ไขได้' 
                    : 'This LearnPad is locked and cannot be edited';
            }

            // Update toolbar overlay tooltip
            if (this.toolbarLockOverlay) {
                this.toolbarLockOverlay.setAttribute('title', this.currentLanguage === 'th' 
                    ? 'LearnPad นี้ถูกล็อค ไม่สามารถแก้ไขได้' 
                    : 'This LearnPad is locked and cannot be edited');
            }
        }

    };

})(window);
