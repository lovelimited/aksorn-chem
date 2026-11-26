/**
 * LearnPad Disclaimer Modal
 * 
 * Displays copyright consent modal matching Aksorn Tool design:
 * - Warning icon (orange circle)
 * - Title and description
 * - Custom checkbox with displayName
 * - Language selector (TH/EN)
 * - Submit button (disabled until checkbox)
 * 
 * Features:
 * - Renders in fullscreen element if exists (prevent exit fullscreen)
 * - maskClosable: false (must accept or close explicitly)
 * - Call saveDisclaimerConsent API on submit
 * - Save consent to localStorage on success
 */

(function(window) {
    'use strict';

    const LANG_STORAGE_KEY = 'learnpad_disclaimer_language';

    class DisclaimerModalManager {
        constructor() {
            this.modal = null;
            this.modalBackdrop = null;
            this.isOpen = false;
            this.isChecked = false;
            this.isSubmitting = false;
            this.disclaimerData = null;
            this.currentLang = window.LearnpadAuth?.getLanguage?.() || 'th'; // LOCKED to initial system language
            this.selectedLang = null; // Separate property for dropdown selection (do NOT override currentLang)
            this.onAcceptCallback = null;
            
            // Save initial language to localStorage (for language selector UI initialization)
            this.saveLanguagePreference(this.currentLang);
        }

        // ==================== Language Management ====================

        loadLanguagePreference() {
            try {
                const saved = localStorage.getItem(LANG_STORAGE_KEY);
                if (saved === 'th' || saved === 'en') {
                    this.currentLang = saved;
                }
            } catch (err) {
                console.error('[DisclaimerModal] Failed to load language preference:', err);
            }
        }

        saveLanguagePreference(lang) {
            try {
                localStorage.setItem(LANG_STORAGE_KEY, lang);
                this.currentLang = lang;
            } catch (err) {
                console.error('[DisclaimerModal] Failed to save language preference:', err);
            }
        }

        // ==================== Modal Lifecycle ====================

        /**
         * Show disclaimer modal
         * @param {Object} disclaimerData - { consentId, th: {...}, en: {...} }
         * @param {Function} onAccept - Callback when user accepts
         */
        show(disclaimerData, onAccept) {
            if (!disclaimerData || !disclaimerData.consentId) {
                console.error('[DisclaimerModal] Invalid disclaimerData:', disclaimerData);
                return;
            }

            this.disclaimerData = disclaimerData;
            this.onAcceptCallback = onAccept;
            
            // Always read system language from LearnpadAuth
            // selectedLang is separate for dropdown selection
            this.currentLang = window.LearnpadAuth?.getLanguage?.() || 'th';
            
            // Don't reset isChecked - it's managed by click handlers
            // Only reset if first time (isOpen is false and isChecked is undefined)
            if (!this.isOpen && typeof this.isChecked === 'undefined') {
                this.isChecked = false;
            }
            
            this.isSubmitting = false;
            
            this.render();
            this.isOpen = true;
        }

        /**
         * Hide modal
         */
        hide() {
            if (!this.isOpen) return;

            if (this.modal) {
                this.modal.remove();
                this.modal = null;
            }
            if (this.modalBackdrop) {
                this.modalBackdrop.remove();
                this.modalBackdrop = null;
            }

            this.isOpen = false;
            this.isChecked = false;
            this.disclaimerData = null;
            this.selectedLang = null; // Clear manual selection
        }

        // ==================== Rendering ====================

        render() {
            // Create backdrop
            this.modalBackdrop = document.createElement('div');
            this.modalBackdrop.className = 'learnpad-disclaimer-backdrop';
            this.modalBackdrop.style.cssText = `
                position: fixed;
                top: 0;
                left: 0;
                width: 100%;
                height: 100%;
                background-color: rgba(0, 0, 0, 0.45);
                z-index: 2147483646;
                display: flex;
                align-items: center;
                justify-content: center;
            `;

            // Create modal container
            this.modal = document.createElement('div');
            this.modal.className = 'learnpad-disclaimer-modal';
            this.modal.style.cssText = `
                width: 380px;
                max-width: 90vw;
                max-height: 70vh;
                background: #fff;
                border-radius: 8px;
                box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
                overflow: hidden;
                display: flex;
                flex-direction: column;
                position: relative;
            `;

            // Modal body
            const modalBody = document.createElement('div');
            modalBody.style.cssText = `
                padding: 24px 28px 20px;
                overflow-y: auto;
                position: relative;
                pointer-events: auto;
            `;

            // Get current language data (use selectedLang if user manually changed, otherwise system language)
            const displayLang = this.selectedLang || this.currentLang;
            const langData = this.disclaimerData[displayLang];
            if (!langData) {
                console.error('[DisclaimerModal] Missing language data:', displayLang);
                return;
            }

            // Language selector (top right)
            const langSelector = this.createLanguageSelector();
            modalBody.appendChild(langSelector);

            // Warning icon
            const iconContainer = document.createElement('div');
            iconContainer.style.cssText = `
                display: flex;
                justify-content: center;
                margin-bottom: 24px;
            `;
            iconContainer.innerHTML = `
                <svg width="64" height="64" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <circle cx="32" cy="32" r="32" fill="#FF6B00"/>
                    <path d="M32 18V38" stroke="white" stroke-width="4" stroke-linecap="round"/>
                    <circle cx="32" cy="46" r="2" fill="white"/>
                </svg>
            `;
            modalBody.appendChild(iconContainer);

            // Title
            const title = document.createElement('h2');
            title.style.cssText = `
                font-size: 20px;
                font-weight: 600;
                color: #2E2F38;
                margin: 0 0 16px 0;
                text-align: center;
                line-height: 1.4;
            `;
            title.textContent = langData.title;
            modalBody.appendChild(title);

            // Description
            const description = document.createElement('p');
            description.style.cssText = `
                font-size: 14px;
                color: #5C5E70;
                line-height: 1.6;
                margin: 0 0 24px 0;
                text-align: center;
            `;
            description.textContent = langData.description;
            modalBody.appendChild(description);

            // Checkbox container
            const checkboxContainer = this.createCheckbox(langData.displayName);
            modalBody.appendChild(checkboxContainer);

            // Submit button
            const submitButton = this.createSubmitButton(langData.buttonName);
            modalBody.appendChild(submitButton);

            this.modal.appendChild(modalBody);
            this.modalBackdrop.appendChild(this.modal);

            // Append to fullscreen element or body
            const container = this.getContainer();
            container.appendChild(this.modalBackdrop);

            // Prevent backdrop click from closing
            this.modalBackdrop.addEventListener('click', (e) => {
                if (e.target === this.modalBackdrop) {
                    // Do nothing (maskClosable: false)
                }
            });
        }

        /**
         * Create language selector dropdown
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
                padding: 6px 10px;
                border: 1px solid #D1D5DB;
                border-radius: 6px;
                font-size: 14px;
                cursor: pointer;
                background: white;
                color: #374151;
            `;

            // Show current display language (selectedLang if set, otherwise system language)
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
                const newLang = e.target.value;
                
                // Set selectedLang only, do NOT override system currentLang
                this.selectedLang = newLang;
                this.saveLanguagePreference(newLang);
                
                // Update content only, don't hide/show to prevent dropdown closing
                this.updateModalContent();
            });

            container.appendChild(select);
            return container;
        }

        /**
         * Update modal content without re-rendering entire modal
         * Used when language changes to avoid closing dropdown
         */
        updateModalContent() {
            if (!this.modal) return;

            const modalBody = this.modal.querySelector('div[style*="padding: 24px"]');
            if (!modalBody) return;

            // Get current language data
            const displayLang = this.selectedLang || this.currentLang;
            const langData = this.disclaimerData[displayLang];
            if (!langData) {
                console.error('[DisclaimerModal] Missing language data:', displayLang);
                return;
            }

            // Update title
            const title = modalBody.querySelector('h2');
            if (title) {
                title.textContent = langData.title;
            }

            // Update description
            const description = modalBody.querySelector('p');
            if (description) {
                description.innerHTML = langData.description;
            }

            // Update checkbox label
            const checkboxLabel = modalBody.querySelector('label span');
            if (checkboxLabel) {
                checkboxLabel.innerHTML = langData.displayName;
            }

            // Update button text
            const submitBtn = modalBody.querySelector('.learnpad-disclaimer-submit-btn');
            if (submitBtn) {
                submitBtn.textContent = langData.buttonText || 'Accept';
            }
        }

        /**
         * Create custom checkbox with label
         */
        createCheckbox(displayName) {
            const container = document.createElement('div');
            container.style.cssText = `
                border: 1px solid #E5E7EB;
                border-radius: 8px;
                padding: 16px;
                margin-bottom: 24px;
            `;

            const label = document.createElement('label');
            label.style.cssText = `
                display: flex;
                align-items: flex-start;
                gap: 12px;
                cursor: pointer;
                pointer-events: auto;
            `;

            // Custom checkbox
            const checkbox = document.createElement('div');
            checkbox.className = 'learnpad-disclaimer-checkbox';
            checkbox.style.cssText = `
                width: 16px;
                height: 16px;
                min-width: 16px;
                border-radius: 4px;
                border: 2px solid ${this.isChecked ? '#ED1C24' : '#D1D5DB'};
                background-color: ${this.isChecked ? '#ED1C24' : '#fff'};
                display: flex;
                align-items: center;
                justify-content: center;
                margin-top: 2px;
                transition: all 0.2s ease;
            `;

            if (this.isChecked) {
                checkbox.innerHTML = `
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
                        <polyline points="20 6 9 17 4 12" />
                    </svg>
                `;
            }

            // Label text
            const labelText = document.createElement('span');
            labelText.style.cssText = `
                flex: 1;
                font-size: 14px;
                color: #374151;
                line-height: 1.5;
            `;
            labelText.innerHTML = displayName; // Support HTML (like <b>, <a>)

            // Click handler
            label.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                
                this.isChecked = !this.isChecked;
                
                // Update checkbox UI
                this.updateCheckboxUI(checkbox);
                
                // Update button UI
                this.updateButtonUI();
            });

            label.appendChild(checkbox);
            label.appendChild(labelText);
            container.appendChild(label);

            return container;
        }

        /**
         * Create submit button
         */
        createSubmitButton(buttonName) {
            const container = document.createElement('div');
            container.style.cssText = `
                display: flex;
                justify-content: center;
            `;

            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = buttonName;
            button.className = 'learnpad-disclaimer-submit-btn';
            button.disabled = !this.isChecked || this.isSubmitting;
            button.style.cssText = `
                min-width: 120px;
                height: 48px;
                border-radius: 8px;
                border: none;
                font-size: 16px;
                font-weight: 500;
                color: #fff;
                background-color: ${this.isChecked ? '#ED1C24' : '#D1D5DB'};
                cursor: ${this.isChecked && !this.isSubmitting ? 'pointer' : 'not-allowed'};
                pointer-events: auto;
                transition: background-color 0.2s ease;
            `;

            // Hover effect
            button.addEventListener('mouseenter', () => {
                if (this.isChecked && !this.isSubmitting) {
                    button.style.backgroundColor = '#C01119';
                }
            });
            button.addEventListener('mouseleave', () => {
                if (this.isChecked && !this.isSubmitting) {
                    button.style.backgroundColor = '#ED1C24';
                }
            });

            // Click handler
            button.addEventListener('click', async () => {
                if (!this.isChecked || this.isSubmitting) return;
                await this.handleAccept();
            });

            container.appendChild(button);
            return container;
        }

        /**
         * Update checkbox UI (called after toggle)
         */
        updateCheckboxUI(checkboxElement) {
            checkboxElement.style.borderColor = this.isChecked ? '#ED1C24' : '#D1D5DB';
            checkboxElement.style.backgroundColor = this.isChecked ? '#ED1C24' : '#fff';
            
            if (this.isChecked) {
                checkboxElement.innerHTML = `
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
                        <polyline points="20 6 9 17 4 12" />
                    </svg>
                `;
            } else {
                checkboxElement.innerHTML = '';
            }
        }

        /**
         * Update button UI (called after checkbox toggle)
         */
        updateButtonUI() {
            const button = this.modal?.querySelector('.learnpad-disclaimer-submit-btn');
            if (!button) return;
            
            button.disabled = !this.isChecked || this.isSubmitting;
            button.style.backgroundColor = this.isChecked ? '#ED1C24' : '#D1D5DB';
            button.style.cursor = (this.isChecked && !this.isSubmitting) ? 'pointer' : 'not-allowed';
        }

        /**
         * Get container for modal (fullscreen element or body)
         */
        getContainer() {
            // Try to find fullscreen element
            const fullscreenElement =
                document.fullscreenElement ||
                document.webkitFullscreenElement ||
                document.mozFullScreenElement ||
                document.msFullscreenElement;

            return fullscreenElement || document.body;
        }

        // ==================== Event Handlers ====================

        /**
         * Handle accept button click
         */
        async handleAccept() {
            if (!this.isChecked) return;

            const auth = window.LearnpadAuth;
            const disclaimerService = window.LearnpadDisclaimer;

            if (!auth || !disclaimerService) {
                console.error('[DisclaimerModal] Missing LearnpadAuth or LearnpadDisclaimer');
                return;
            }

            const config = auth.getDisclaimerConfig();
            const userId = auth.getUserId();

            if (!config.clientId || !userId || !this.disclaimerData.consentId) {
                console.error('[DisclaimerModal] Missing required data:', {
                    clientId: config.clientId,
                    userId: userId,
                    consentId: this.disclaimerData.consentId
                });
                return;
            }

            this.isSubmitting = true;

            try {
                // Call API to save consent
                const response = await disclaimerService.saveDisclaimerConsent({
                    consentId: this.disclaimerData.consentId,
                    clientId: config.clientId,
                    userId: userId
                });

                console.warn('[DisclaimerModal] API Response:', response);
                console.warn('[DisclaimerModal] Response check:', {
                    hasResponse: !!response,
                    hasResult: !!(response && response.Result),
                    resultStatus: response && response.Result ? response.Result.status : 'undefined',
                    isStatusZero: response && response.Result && response.Result.status === 0
                });

                // Check if response has Result property and status
                if (response && response.Result && response.Result.status === 0) {
                    console.warn('[DisclaimerModal] Success! Saving to localStorage and closing modal...');
                    
                    // Success - save to localStorage
                    if (window.learnpadStorage) {
                        window.learnpadStorage.saveDisclaimerConsent(
                            this.disclaimerData.consentId,
                            userId,
                            config.recheckConsentDay || 14
                        );
                    }

                    // Call success callback
                    if (this.onAcceptCallback) {
                        this.onAcceptCallback();
                    }

                    // Hide modal
                    this.hide();
                } else {
                    console.error('[DisclaimerModal] Failed to save consent:', response);
                    alert(this.currentLang === 'th' 
                        ? 'ไม่สามารถบันทึกการยินยอมได้ กรุณาลองใหม่อีกครั้ง' 
                        : 'Failed to save consent. Please try again.');
                }
            } catch (error) {
                console.error('[DisclaimerModal] Error saving consent:', error);
                alert(this.currentLang === 'th' 
                    ? 'เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง' 
                    : 'An error occurred. Please try again.');
            } finally {
                this.isSubmitting = false;
            }
        }
    }

    // ==================== Global API ====================

    window.LearnpadDisclaimerModal = new DisclaimerModalManager();

})(window);
