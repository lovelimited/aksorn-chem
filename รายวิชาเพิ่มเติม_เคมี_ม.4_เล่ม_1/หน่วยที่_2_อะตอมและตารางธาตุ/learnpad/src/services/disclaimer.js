/**
 * LearnPad Disclaimer Service
 * Handles disclaimer consent API calls
 * 
 * Reference: aksorn-tool/frontend/aksorn-render-web/src/service/disclaimer
 */

(function(window) {
    'use strict';

    /**
     * Disclaimer Service API
     * 
     * API Flow:
     * 1. checkDisclaimerConsent() - GET /api/disclaimer/user-consent
     *    - Check if user has accepted disclaimer
     *    - Returns consentId, disclaimerMessage, recheckConsentDay
     * 
     * 2. saveDisclaimerConsent() - POST /api/disclaimer/save-user-consent
     *    - Save user's consent acceptance
     *    - Required after user clicks "Accept" button
     * 
     * 3. registerCopyrightRiskMedia() - POST /api/copyright-risk-media/register
     *    - Register single page/board
     *    - Required when creating new board
     * 
     * 4. bulkRegisterCopyrightRiskMedia() - POST /api/copyright-risk-media/bulk-register
     *    - Register multiple pages at once
     *    - Required when importing boards
     */
    class DisclaimerService {
        constructor() {
            this.baseURL = null;  // Set from postMessage
            this.apiKey = null;   // Set from postMessage
        }

        /**
         * Configure service with disclaimer config from postMessage
         * @param {object} config - { serviceUrl, apiKey }
         */
        configure(config) {
            if (!config) return;
            
            this.baseURL = config.serviceUrl || null;
            this.apiKey = config.apiKey || null;
            
            console.warn('[LearnPad Disclaimer] Service configured:', {
                hasBaseURL: !!this.baseURL,
                hasApiKey: !!this.apiKey
            });
        }

        /**
         * Check disclaimer consent status
         * GET /api/disclaimer/user-consent
         * 
         * @param {object} params - { consentType, userId }
         * @returns {Promise<object>} Response with status and disclaimerMessage
         */
        async checkDisclaimerConsent(params) {
            if (!this.baseURL) {
                console.error('[LearnPad Disclaimer] No serviceUrl configured');
                return this._mockResponse(1, 'Service not configured');
            }

            if (!params.consentType || !params.userId) {
                console.error('[LearnPad Disclaimer] Missing required params:', params);
                return this._mockResponse(1, 'Missing parameters');
            }

            try {
                const url = new URL(`${this.baseURL}/api/disclaimer/user-consent`);
                url.searchParams.append('consentType', params.consentType);
                url.searchParams.append('userId', params.userId);

                const response = await fetch(url.toString(), {
                    method: 'GET',
                    headers: this._getHeaders()
                });

                if (!response.ok) {
                    throw new Error(`HTTP ${response.status}: ${response.statusText}`);
                }

                const data = await response.json();
                return data;
            } catch (error) {
                console.error('[LearnPad Disclaimer] checkDisclaimerConsent error:', error);
                return this._mockResponse(1, error.message);
            }
        }

        /**
         * Save disclaimer consent (after user accepts)
         * POST /api/disclaimer/save-user-consent
         * 
         * @param {object} params - { consentId, clientId, userId }
         * @returns {Promise<object>} Response with status
         */
        async saveDisclaimerConsent(params) {
            if (!this.baseURL) {
                console.error('[LearnPad Disclaimer] No serviceUrl configured');
                return this._mockResponse(1, 'Service not configured');
            }

            if (!params.consentId || !params.clientId || !params.userId) {
                console.error('[LearnPad Disclaimer] Missing required params:', params);
                return this._mockResponse(1, 'Missing parameters');
            }

            try {
                const url = `${this.baseURL}/api/disclaimer/save-user-consent`;

                const response = await fetch(url, {
                    method: 'POST',
                    headers: this._getHeaders(),
                    body: JSON.stringify({
                        consentId: params.consentId,
                        clientId: params.clientId,
                        userId: params.userId
                    })
                });

                if (!response.ok) {
                    throw new Error(`HTTP ${response.status}: ${response.statusText}`);
                }

                const data = await response.json();
                return data;
            } catch (error) {
                console.error('[LearnPad Disclaimer] saveDisclaimerConsent error:', error);
                return this._mockResponse(1, error.message);
            }
        }

        /**
         * Register copyright for single page/board
         * POST /api/copyright-risk-media/register
         * 
         * @param {Object} params
         * @param {string} params.consentType - Type of consent
         * @param {string} params.clientId - Client ID
         * @param {string} params.userId - User ID
         * @param {string} params.bookName - Book/presentation name
         * @param {string} params.mediaName - Page/board name
         * @param {string} params.mediaRefCode - Page/board ID (boardId or pageId)
         * @param {string} [params.originalRefCode] - Original reference code (if already exists)
         * @returns {Promise<Object>} Response with copyrightRefCode
         */
        async registerCopyrightRiskMedia(params) {
            if (!this.baseURL) {
                console.error('[LearnPad Disclaimer] No serviceUrl configured');
                return this._mockResponse(1, 'Service not configured');
            }

            try {
                const response = await fetch(`${this.baseURL}/api/copyright-risk-media/register`, {
                    method: 'POST',
                    headers: this._getHeaders(),
                    body: JSON.stringify({
                        consentType: params.consentType,
                        clientId: params.clientId,
                        userId: params.userId,
                        bookName: params.bookName,
                        mediaName: params.mediaName,
                        mediaRefCode: params.mediaRefCode,
                        originalRefCode: params.originalRefCode || null
                    })
                });

                if (!response.ok) {
                    throw new Error(`HTTP ${response.status}: ${response.statusText}`);
                }

                const data = await response.json();
                return data;
            } catch (error) {
                console.error('[LearnPad Disclaimer] registerCopyrightRiskMedia error:', error);
                return this._mockResponse(1, error.message);
            }
        }

        /**
         * Register copyright for multiple pages at once (bulk import)
         * POST /api/copyright-risk-media/bulk-register
         * 
         * @param {Object} params
         * @param {string} params.consentType - Type of consent
         * @param {string} params.clientId - Client ID
         * @param {string} params.userId - User ID
         * @param {string} params.bookName - Book/presentation name
         * @param {Array} params.media - Array of media items
         * @param {string} params.media[].mediaName - Page/board name
         * @param {string} params.media[].mediaRefCode - Page/board ID
         * @param {string} [params.media[].originalRefCode] - Original reference code
         * @returns {Promise<Object>} Response with array of registered media
         */
        async bulkRegisterCopyrightRiskMedia(params) {
            if (!this.baseURL) {
                console.error('[LearnPad Disclaimer] No serviceUrl configured');
                return this._mockResponse(1, 'Service not configured');
            }

            try {
                const response = await fetch(`${this.baseURL}/api/copyright-risk-media/bulk-register`, {
                    method: 'POST',
                    headers: this._getHeaders(),
                    body: JSON.stringify({
                        consentType: params.consentType,
                        clientId: params.clientId,
                        userId: params.userId,
                        bookName: params.bookName,
                        media: params.media || []
                    })
                });

                if (!response.ok) {
                    throw new Error(`HTTP ${response.status}: ${response.statusText}`);
                }

                const data = await response.json();
                return data;
            } catch (error) {
                console.error('[LearnPad Disclaimer] bulkRegisterCopyrightRiskMedia error:', error);
                return this._mockResponse(1, error.message);
            }
        }

        /**
         * Get complaint status for a board/page
         * GET /api/copyright-risk-media/complaint-status
         * 
         * Response statuses:
         * - status: 0 = No complaint (not locked)
         * - status: 1 = Has complaint (check isLocked flag)
         * - status: 3 = Unknown status (not locked)
         * 
         * @param {Object} params
         * @param {string} params.copyrightRefCode - originalRefCode of the page
         * @param {string} params.userId - User ID
         * @param {string} params.mediaName - Page name
         * @returns {Promise<Object>} Response with complaint status and lock state
         */
        async getComplaintStatus(params) {
            if (!this.baseURL) {
                console.error('[LearnPad Disclaimer] No serviceUrl configured');
                return this._mockResponse(0, 'Service not configured (unlocked)');
            }

            if (!params.copyrightRefCode || !params.userId || !params.mediaName) {
                console.error('[LearnPad Disclaimer] Missing required params for getComplaintStatus:', params);
                return this._mockResponse(0, 'Missing parameters (unlocked by default)');
            }

            try {
                const url = new URL(`${this.baseURL}/api/copyright-risk-media/complaint-status`);
                url.searchParams.append('copyrightRefCode', params.copyrightRefCode);
                url.searchParams.append('userId', params.userId);
                url.searchParams.append('mediaName', params.mediaName);

                const response = await fetch(url.toString(), {
                    method: 'GET',
                    headers: this._getHeaders()
                });

                if (!response.ok) {
                    throw new Error(`HTTP ${response.status}: ${response.statusText}`);
                }

                const data = await response.json();
                return data;
            } catch (error) {
                console.error('[LearnPad Disclaimer] getComplaintStatus error:', error);
                // Graceful fallback: return unlocked status on error
                return this._mockResponse(0, 'API error (unlocked by default)');
            }
        }

        /**
         * Bulk inactive copyright (when deleting pages)
         * DELETE /api/copyright-risk-media/bulk-inactive
         * 
         * @param {Object} params
         * @param {string} params.userId - User ID
         * @param {Array<string>} params.copyrightRefCode - Array of originalRefCode to inactive
         * @returns {Promise<Object>} Response with status
         */
        async bulkInactiveCopyright(params) {
            if (!this.baseURL) {
                console.error('[LearnPad Disclaimer] No serviceUrl configured');
                return this._mockResponse(1, 'Service not configured');
            }

            try {
                const url = `${this.baseURL}/api/copyright-risk-media/bulk-inactive`;
                const payload = {
                    userId: params.userId,
                    copyrightRefCode: params.copyrightRefCode || []
                };
                
                console.warn('[LearnPad Disclaimer] 🗑️ Bulk Inactive Request:', {
                    url: url,
                    method: 'DELETE',
                    payload: payload,
                    itemCount: payload.copyrightRefCode.length
                });
                
                const response = await fetch(url, {
                    method: 'DELETE',
                    headers: this._getHeaders(),
                    body: JSON.stringify(payload)
                });

                console.warn('[LearnPad Disclaimer] 🗑️ Bulk Inactive Response:', {
                    status: response.status,
                    ok: response.ok
                });

                if (!response.ok) {
                    throw new Error(`HTTP ${response.status}: ${response.statusText}`);
                }

                const data = await response.json();
                return data;
            } catch (error) {
                console.error('[LearnPad Disclaimer] bulkInactiveCopyright error:', error);
                return this._mockResponse(1, error.message);
            }
        }

        /**
         * Get common request headers
         * @private
         */
        _getHeaders() {
            const headers = {
                'Content-Type': 'application/json'
            };

            if (this.apiKey) {
                headers['x-api-key'] = this.apiKey;
            }

            return headers;
        }

        /**
         * Mock error response
         * @private
         */
        _mockResponse(status, message) {
            return {
                HTTP: {
                    timestamp: new Date().toISOString(),
                    status: status === 0 ? 200 : 400,
                    message: message || 'Error'
                },
                Result: {
                    status: status,
                    description: message || 'Error',
                    descriptionTh: message || 'เกิดข้อผิดพลาด'
                },
                Data: null
            };
        }
    }

    // Export global instance
    window.LearnpadDisclaimer = new DisclaimerService();

})(window);
