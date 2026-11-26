/**
 * LearnPad Complaint Warning Modal
 * 
 * Displays warning modal when page has complaint or is locked.
 * Exact UI match to Aksorn Tool warningModal component.
 * 
 * Features:
 * - Warning icon (64x64)
 * - Title and description (HTML content support)
 * - Complaint code pill with copy button
 * - Language selector (Thai/English)
 * - Close button (120px min-width, 48px height)
 * 
 * Following copilot-instructions.md:
 * - Vanilla JavaScript only
 * - Browser compatibility (Chrome, Firefox, Edge, Safari, Huawei Browser)
 * - Device support (Desktop, iPad, Android tablets, Huawei tablets)
 * - Touch event support (iPad/Tablet)
 */

(function(window) {
    'use strict';

    class LearnpadComplaintWarningModal {
        constructor() {
            this.overlay = null;
            this.modal = null;
            this.currentLang = window.LearnpadAuth?.getLanguage?.() || 'th';
            this.warningData = null;
            this.isLocked = false;
        }

        /**
         * Show warning modal
         * @param {Object} warningMessage - { th: {...}, en: {...} }
         * @param {boolean} isLocked - Whether page is locked
         * @param {string} currentLanguage - Optional language override
         * @param {string} copyrightRefCode - Copyright reference code from API
         */
        show(warningMessage, isLocked = false, currentLanguage = null, copyrightRefCode = null) {
            if (!warningMessage) {
                console.error('[LearnPad Warning Modal] No warning message provided');
                return;
            }

            // Store data
            this.warningData = warningMessage;
            this.isLocked = isLocked;
            this.copyrightRefCode = copyrightRefCode;
            
            // Use system language from parameter (postMessage), NOT localStorage preference
            // Modal should always start with system language, user can change via dropdown
            if (currentLanguage) {
                this.currentLang = currentLanguage;
            }
            
            // Reset selectedLang to null on show
            // This ensures modal starts with system language (currentLang)
            // User can manually change via dropdown, which will set selectedLang
            this.selectedLang = null;

            this.render();
        }

        /**
         * Hide warning modal
         */
        hide() {
            if (this.overlay) {
                this.overlay.remove();
                this.overlay = null;
            }
            if (this.modal) {
                this.modal.remove();
                this.modal = null;
            }
            this.warningData = null;
        }

        /**
         * Get labels for current language
         */
        getLabels() {
            const labels = window.LearnpadLabels?.[this.currentLang];
            if (!labels) {
                console.warn('[LearnPad Warning Modal] Labels not found for language:', this.currentLang);
                return {
                    copySuccess: this.currentLang === 'th' ? 'คัดลอกสำเร็จ' : 'Copy success',
                    copyFailed: this.currentLang === 'th' ? 'คัดลอกไม่สำเร็จ' : 'Copy failed'
                };
            }
            return labels;
        }

        /**
         * Switch language
         * CRITICAL: Use selectedLang (not currentLang) and update content only (don't replace modal)
         */
        switchLanguage(newLang) {
            if (newLang !== 'th' && newLang !== 'en') {
                console.error('[LearnPad Warning Modal] Invalid language:', newLang);
                return;
            }

            // Set selectedLang only, do NOT override system currentLang
            this.selectedLang = newLang;
            
            // Save to localStorage
            localStorage.setItem('learnpad_smartppt_preferred_language', newLang);

            // Update content only (don't replace modal to prevent dropdown closing)
            this.updateModalContent();
        }

        /**
         * Update modal content without re-rendering entire modal
         * Used when language changes to avoid closing dropdown
         */
        updateModalContent() {
            if (!this.modal) return;

            // Get current language data (use selectedLang if user changed, otherwise system language)
            const displayLang = this.selectedLang || this.currentLang;
            const langData = this.warningData[displayLang] || this.warningData.th || {};

            // Update title
            const title = this.modal.querySelector('[data-complaint-title]');
            if (title) {
                title.textContent = langData.title || '';
            }

            // Update complaint code pill (if exists)
            const pill = this.modal.querySelector('[data-complaint-pill]');
            if (pill) {
                const codeText = pill.querySelector('[data-complaint-code]');
                if (codeText) {
                    // Use complaintText if available, otherwise format copyrightRefCode
                    if (langData.complaintText) {
                        codeText.textContent = langData.complaintText;
                    } else if (this.copyrightRefCode) {
                        const label = displayLang === 'th' ? 'เลขที่ร้องเรียน : ' : 'Complaint Reference Number : ';
                        codeText.textContent = label + this.copyrightRefCode;
                    }
                }
            }

            // Update description
            const description = this.modal.querySelector('[data-complaint-description]');
            if (description) {
                description.innerHTML = langData.description || '';
            }

            // Update button text
            const button = this.modal.querySelector('[data-complaint-button]');
            if (button) {
                button.textContent = langData.buttonName || 'Close';
            }
        }

        /**
         * Extract complaint code from text
         * @param {string} text - Text containing code (e.g., "รหัส: AB123456")
         * @returns {string|null} - Extracted code or null
         */
        extractComplaintCode(text) {
            if (!text) return null;
            
            // Match pattern: 2 uppercase letters + 6 digits
            const match = text.match(/[A-Z]{2}\d{6}/);
            return match ? match[0] : null;
        }

        /**
         * Copy complaint code to clipboard
         * @param {string} code - Code to copy
         */
        async copyComplaintCode(code) {
            if (!code) {
                console.warn('[LearnPad Warning Modal] Copy failed: No code provided');
                return;
            }

            const labels = this.getLabels();

            try {
                // Modern clipboard API (works in secure contexts)
                if (navigator.clipboard && window.isSecureContext) {
                    await navigator.clipboard.writeText(code);
                    window.LearnpadToastUtils.showToast(labels.copySuccess || 'คัดลอกสำเร็จ', 'success');
                } else {
                    // Fallback for iframe/WebView (use setSelectionRange for better compatibility)
                    const textarea = document.createElement('textarea');
                    textarea.value = code;
                    textarea.style.position = 'fixed';
                    textarea.style.left = '-9999px';
                    textarea.style.top = '0';
                    textarea.setAttribute('readonly', '');
                    document.body.appendChild(textarea);
                    
                    // iOS compatibility
                    textarea.focus();
                    textarea.select();
                    if (textarea.setSelectionRange) {
                        textarea.setSelectionRange(0, code.length);
                    }
                    
                    const success = document.execCommand('copy');
                    document.body.removeChild(textarea);
                    
                    if (success) {
                        window.LearnpadToastUtils.showToast(labels.copySuccess || 'คัดลอกสำเร็จ', 'success');
                    } else {
                        console.warn('[LearnPad Warning Modal] execCommand copy failed');
                        window.LearnpadToastUtils.showToast(labels.copyFailed || 'คัดลอกไม่สำเร็จ', 'error');
                    }
                }
            } catch (error) {
                console.error('[LearnPad Warning Modal] Copy failed:', error);
                // Try one more fallback: create temporary input
                try {
                    const input = document.createElement('input');
                    input.value = code;
                    input.style.position = 'fixed';
                    input.style.left = '-9999px';
                    document.body.appendChild(input);
                    input.select();
                    document.execCommand('copy');
                    document.body.removeChild(input);
                    window.LearnpadToastUtils.showToast(labels.copySuccess || 'คัดลอกสำเร็จ', 'success');
                } catch (fallbackError) {
                    console.error('[LearnPad Warning Modal] All copy methods failed:', fallbackError);
                    window.LearnpadToastUtils.showToast(labels.copyFailed || 'คัดลอกไม่สำเร็จ', 'error');
                }
            }
        }

        /**
         * Create language selector dropdown
         * CRITICAL: Match disclaimer-modal.js style exactly
         */
        createLanguageSelector() {
            const container = document.createElement('div');
            container.style.cssText = `
                position: absolute;
                top: 16px;
                right: 20px;
                z-index: 10;
            `;

            const select = document.createElement('select');
            select.style.cssText = `
                padding: 6px 12px;
                border: 1px solid #D1D5DB;
                border-radius: 6px;
                font-size: 14px;
                cursor: pointer;
                background: white;
                color: #374151;
                outline: none;
                -webkit-appearance: none;
                -moz-appearance: none;
                appearance: none;
            `;

            // Show current display language (selectedLang if user changed, otherwise system language)
            const displayLang = this.selectedLang || this.currentLang;
            
            // Options
            const options = [
                { value: 'th', label: 'ไทย' },
                { value: 'en', label: 'English' }
            ];

            options.forEach(opt => {
                const option = document.createElement('option');
                option.value = opt.value;
                option.textContent = opt.label;
                if (opt.value === displayLang) {
                    option.selected = true;
                }
                select.appendChild(option);
            });

            // Change event
            select.addEventListener('change', (e) => {
                this.switchLanguage(e.target.value);
            });

            container.appendChild(select);
            return container;
        }

        /**
         * Create modal content
         */
        createModalContent() {
            const modal = document.createElement('div');
            modal.style.cssText = `
                position: relative;
                width: 380px;
                max-width: 90vw;
                background: white;
                border-radius: 12px;
                padding: 24px 28px 20px;
                box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
                animation: learnpad-modal-slide-in 0.3s ease;
            `;

            // Get current language data (use selectedLang if user changed, otherwise system language)
            const displayLang = this.selectedLang || this.currentLang;
            const langData = this.warningData[displayLang] || this.warningData.th || {};
            
            // Language selector
            modal.appendChild(this.createLanguageSelector());

            // Warning icon
            const iconWrapper = document.createElement('div');
            iconWrapper.style.cssText = `
                display: flex;
                justify-content: center;
                margin-bottom: 24px;
            `;

            const icon = document.createElement('img');
            icon.src = './learnpad/images/assets/icon/alertIcon.svg';
            icon.alt = 'Warning';
            icon.style.cssText = `
                width: 64px;
                height: 64px;
            `;
            icon.onerror = () => {
                // Fallback to emoji if icon not found
                icon.style.display = 'none';
                const emoji = document.createElement('div');
                emoji.textContent = '⚠️';
                emoji.style.cssText = `
                    font-size: 64px;
                    line-height: 64px;
                `;
                iconWrapper.appendChild(emoji);
            };
            iconWrapper.appendChild(icon);
            modal.appendChild(iconWrapper);

            // Title
            const title = document.createElement('div');
            title.setAttribute('data-complaint-title', 'true'); // For updateModalContent selector
            title.style.cssText = `
                font-size: 20px;
                font-weight: 600;
                color: #2E2F38;
                text-align: center;
                margin-bottom: 16px;
                line-height: 1.4;
            `;
            title.textContent = langData.title || '';
            modal.appendChild(title);

            // Complaint code pill (if complaintText exists OR copyrightRefCode provided)
            // Display complaintText (full text with label) or format copyrightRefCode with label
            if (langData.complaintText || this.copyrightRefCode) {
                const pillWrapper = document.createElement('div');
                pillWrapper.style.cssText = `
                    display: flex;
                    justify-content: center;
                    margin-bottom: 16px;
                `;

                const pill = document.createElement('div');
                pill.setAttribute('data-complaint-pill', 'true');
                pill.style.cssText = `
                    display: inline-flex;
                    align-items: center;
                    gap: 8px;
                    padding: 8px 20px;
                    background: #F6F6F6;
                    border-radius: 20px;
                    font-size: 12px;
                    font-weight: 700;
                    color: #5C5E70;
                    cursor: pointer;
                    transition: background 0.2s;
                `;

                const codeText = document.createElement('span');
                codeText.setAttribute('data-complaint-code', 'true');
                // Display full complaintText including label, or format copyrightRefCode with label
                if (langData.complaintText) {
                    codeText.textContent = langData.complaintText;
                } else if (this.copyrightRefCode) {
                    const label = displayLang === 'th' ? 'เลขที่ร้องเรียน : ' : 'Complaint Reference Number : ';
                    codeText.textContent = label + this.copyrightRefCode;
                }

                // Copy icon
                const copyIcon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
                copyIcon.setAttribute('width', '16');
                copyIcon.setAttribute('height', '16');
                copyIcon.setAttribute('viewBox', '0 0 16 16');
                copyIcon.setAttribute('fill', 'none');
                copyIcon.innerHTML = `
                    <path d="M13.3333 6H7.33333C6.59695 6 6 6.59695 6 7.33333V13.3333C6 14.0697 6.59695 14.6667 7.33333 14.6667H13.3333C14.0697 14.6667 14.6667 14.0697 14.6667 13.3333V7.33333C14.6667 6.59695 14.0697 6 13.3333 6Z" stroke="#5C5E70" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>
                    <path d="M3.33337 10H2.66671C2.31309 10 1.97395 9.85952 1.72395 9.60947C1.47385 9.35943 1.33337 9.02029 1.33337 8.66667V2.66667C1.33337 2.31304 1.47385 1.97391 1.72395 1.72386C1.97395 1.47381 2.31309 1.33333 2.66671 1.33333H8.66671C9.02033 1.33333 9.35947 1.47381 9.60952 1.72386C9.85956 1.97391 10 2.31304 10 2.66667V3.33333" stroke="#5C5E70" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>
                `;

                pill.appendChild(codeText);
                pill.appendChild(copyIcon);

                // Extract code for copy operation (regex: 2 uppercase letters + 6 digits)
                const code = langData.complaintText 
                    ? this.extractComplaintCode(langData.complaintText)
                    : this.copyrightRefCode;

                // Click to copy (copy extracted code, copyrightRefCode, or full text)
                pill.addEventListener('click', () => {
                    this.copyComplaintCode(code || langData.complaintText || this.copyrightRefCode);
                });

                // Hover effect
                pill.addEventListener('mouseenter', () => {
                    pill.style.background = '#E8E8E8';
                });
                pill.addEventListener('mouseleave', () => {
                    pill.style.background = '#F6F6F6';
                });

                pillWrapper.appendChild(pill);
                modal.appendChild(pillWrapper);
            }

            // Description (HTML content support)
            if (langData.description) {
                const description = document.createElement('div');
                description.setAttribute('data-complaint-description', 'true'); // For updateModalContent selector
                description.style.cssText = `
                    font-size: 14px;
                    color: #5C5E70;
                    text-align: center;
                    line-height: 1.6;
                    margin-bottom: 24px;
                `;
                description.innerHTML = langData.description;
                modal.appendChild(description);
            }

            // Close button
            const buttonWrapper = document.createElement('div');
            buttonWrapper.style.cssText = `
                display: flex;
                justify-content: center;
            `;

            const closeButton = document.createElement('button');
            closeButton.setAttribute('data-complaint-button', 'true'); // For updateModalContent selector
            closeButton.style.cssText = `
                min-width: 120px;
                height: 48px;
                background: #ED1C24;
                color: white;
                border: none;
                border-radius: 8px;
                font-size: 16px;
                font-weight: 500;
                cursor: pointer;
                transition: background 0.2s;
                outline: none;
            `;
            closeButton.textContent = langData.buttonName || (this.currentLang === 'th' ? 'ปิด' : 'Close');

            // Hover effect
            closeButton.addEventListener('mouseenter', () => {
                closeButton.style.background = '#D01820';
            });
            closeButton.addEventListener('mouseleave', () => {
                closeButton.style.background = '#ED1C24';
            });

            // Touch support (iPad/Tablet)
            closeButton.addEventListener('touchend', (e) => {
                e.preventDefault();
                this.hide();
            });

            closeButton.addEventListener('click', () => {
                this.hide();
            });

            buttonWrapper.appendChild(closeButton);
            modal.appendChild(buttonWrapper);

            return modal;
        }

        /**
         * Render modal
         */
        render() {
            if (this.overlay) {
                this.hide();
            }

            // Create overlay
            this.overlay = document.createElement('div');
            this.overlay.style.cssText = `
                position: fixed;
                top: 0;
                left: 0;
                width: 100%;
                height: 100%;
                background: rgba(0, 0, 0, 0.5);
                backdrop-filter: blur(2px);
                -webkit-backdrop-filter: blur(2px);
                z-index: 100001;
                display: flex;
                justify-content: center;
                align-items: center;
                animation: learnpad-overlay-fade-in 0.3s ease;
            `;

            // Create modal
            this.modal = this.createModalContent();

            // Add to DOM
            this.overlay.appendChild(this.modal);
            document.body.appendChild(this.overlay);

            // Add CSS animations if not already added
            this.addAnimations();
        }

        /**
         * Add CSS animations
         */
        addAnimations() {
            if (document.getElementById('learnpad-warning-modal-animations')) {
                return;
            }

            const style = document.createElement('style');
            style.id = 'learnpad-warning-modal-animations';
            style.textContent = `
                @keyframes learnpad-overlay-fade-in {
                    from { opacity: 0; }
                    to { opacity: 1; }
                }

                @keyframes learnpad-modal-slide-in {
                    from {
                        opacity: 0;
                        transform: translateY(-20px);
                    }
                    to {
                        opacity: 1;
                        transform: translateY(0);
                    }
                }

                @keyframes learnpad-toast-fade-in {
                    from {
                        opacity: 0;
                        transform: translateX(-50%) translateY(-10px);
                    }
                    to {
                        opacity: 1;
                        transform: translateX(-50%) translateY(0);
                    }
                }

                @keyframes learnpad-toast-fade-out {
                    from {
                        opacity: 1;
                        transform: translateX(-50%) translateY(0);
                    }
                    to {
                        opacity: 0;
                        transform: translateX(-50%) translateY(-10px);
                    }
                }
            `;
            document.head.appendChild(style);
        }
    }

    // Export
    window.LearnpadComplaintWarningModal = LearnpadComplaintWarningModal;

    // Create global instance
    window.learnpadComplaintModal = new LearnpadComplaintWarningModal();

})(window);
