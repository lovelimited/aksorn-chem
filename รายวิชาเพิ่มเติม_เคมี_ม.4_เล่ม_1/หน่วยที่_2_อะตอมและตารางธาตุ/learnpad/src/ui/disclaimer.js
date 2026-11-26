/**
 * LearnPad Disclaimer Module
 * Handles external integrations and consent management (FUTURE FEATURE)
 * 
 * Following copilot-instructions.md architecture guidelines:
 * - Placeholder for disclaimer/consent hooks
 * - Privacy policy integration
 * - Terms of service
 * - Data sharing consent
 */

(function(window) {
    'use strict';

    // Import constants
    const C = window.LearnpadConstants;
    if (!C) {
        console.error('[LearnPad Disclaimer] Constants not loaded!');
        return;
    }

    /**
     * LearnPad Disclaimer Manager
     * Manages disclaimers and consent
     */
    class LearnpadDisclaimerManager {
        constructor() {
            this.enabled = C.FEATURES.ENABLE_DISCLAIMER;
            this.consentGiven = false;
            this.disclaimerShown = false;
        }

        /**
         * Check if user has given consent
         * @returns {boolean}
         */
        hasConsent() {
            if (!this.enabled) {
                return true; // Skip if disabled
            }
            
            // Check localStorage for saved consent
            try {
                const consent = localStorage.getItem('learnpad_user_consent');
                return consent === 'true';
            } catch (e) {
                return false;
            }
        }

        /**
         * Show disclaimer modal (future implementation)
         * @returns {Promise<boolean>} Resolves when user accepts/rejects
         */
        showDisclaimer() {
            if (!this.enabled) {
                return Promise.resolve(true);
            }

            return new Promise((resolve) => {
                // TODO: Implement disclaimer modal UI
// For now, auto-accept
                this.giveConsent();
                resolve(true);
            });
        }

        /**
         * Record user consent
         */
        giveConsent() {
            this.consentGiven = true;
            this.disclaimerShown = true;
            
            try {
                localStorage.setItem('learnpad_user_consent', 'true');
                localStorage.setItem('learnpad_consent_date', new Date().toISOString());
            } catch (e) {
                console.error('[LearnPad Disclaimer] Failed to save consent:', e);
            }
}

        /**
         * Revoke user consent
         */
        revokeConsent() {
            this.consentGiven = false;
            
            try {
                localStorage.removeItem('learnpad_user_consent');
                localStorage.removeItem('learnpad_consent_date');
            } catch (e) {
                console.error('[LearnPad Disclaimer] Failed to revoke consent:', e);
            }
}

        /**
         * Get consent details
         * @returns {object}
         */
        getConsentDetails() {
            try {
                const consentDate = localStorage.getItem('learnpad_consent_date');
                return {
                    hasConsent: this.hasConsent(),
                    consentDate: consentDate ? new Date(consentDate) : null,
                    enabled: this.enabled
                };
            } catch (e) {
                return {
                    hasConsent: false,
                    consentDate: null,
                    enabled: this.enabled
                };
            }
        }

        /**
         * TODO: Show privacy policy (future feature)
         */
        showPrivacyPolicy() {
            console.warn('[LearnPad Disclaimer] Privacy policy not yet implemented');
            // Future: Show privacy policy modal or link
        }

        /**
         * TODO: Show terms of service (future feature)
         */
        showTermsOfService() {
            console.warn('[LearnPad Disclaimer] Terms of service not yet implemented');
            // Future: Show terms of service modal or link
        }
    }

    // Export to global
    window.LearnpadDisclaimerManager = LearnpadDisclaimerManager;

    console.log('[LearnPad Disclaimer] Module loaded (feature enabled:', C.FEATURES.ENABLE_DISCLAIMER, ')');

})(window);
